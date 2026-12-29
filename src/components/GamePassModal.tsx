import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CreditCard,
  Crown,
  ExternalLink,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCircle2,
  X,
  Zap,
} from 'lucide-react';
import {
  GAME_PASS_PLANS,
  GAME_PASS_PLAN_ORDER,
  GamePassPlanId,
  formatTryPrice,
  setGamePassCache,
} from '../shared/gamePass.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import {
  isGooglePlayBillingAvailable,
  listExistingGooglePlayPurchases,
  purchaseWithGooglePlay,
} from '../game/googlePlayBilling.ts';

type PaymentMethod = 'google_play' | 'card';

interface GamePassModalProps {
  onClose: () => void;
}

export const GamePassModal: React.FC<GamePassModalProps> = ({ onClose }) => {
  const {
    user,
    gamePass,
    gamePassLoading,
    signInWithGoogle,
    getIdToken,
    refreshGamePass,
    claimGamePassRewards,
  } = useAuth();

  const [selectedPlan, setSelectedPlan] = useState<GamePassPlanId>('monthly');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('google_play');
  const [playAvailable, setPlayAvailable] = useState<boolean>(false);
  const [checkingPlay, setCheckingPlay] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);

  useEffect(() => {
    void refreshGamePass();
  }, [refreshGamePass]);

  useEffect(() => {
    let alive = true;
    void isGooglePlayBillingAvailable().then((available) => {
      if (!alive) return;
      setPlayAvailable(available);
      setPaymentMethod(available ? 'google_play' : 'card');
      setCheckingPlay(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  const verifyGooglePlayTokenOnServer = async (
    purchaseToken: string,
    opts: { planId?: GamePassPlanId; productId?: string }
  ): Promise<{ ok: boolean; message?: string }> => {
    const token = await getIdToken();
    if (!token) {
      return { ok: false, message: 'Hesap doğrulaması başarısız oldu. Lütfen tekrar giriş yapın.' };
    }

    const res = await fetch('/api/gamepass/google-play/verify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        purchaseToken,
        planId: opts.planId,
        productId: opts.productId,
      }),
    });

    const data = (await res.json()) as {
      verified?: boolean;
      status?: typeof gamePass;
      error?: string;
    };
    if (!res.ok || !data.verified || !data.status) {
      return { ok: false, message: data.error || 'Google Play ödemesi doğrulanamadı.' };
    }

    setGamePassCache(data.status);
    const rewards = await claimGamePassRewards();
    await refreshGamePass();
    const bonusText =
      rewards && rewards.grantedCash > 0
        ? ` +${rewards.grantedCash.toLocaleString('tr-TR')} Kredi ve 3 özel desen hesabınıza eklendi!`
        : ' 2x XP ve özel desenler aktif!';
    return { ok: true, message: `Game Pass Google Play ile etkinleştirildi!${bonusText}` };
  };

  const handleBuyWithGooglePlay = async (planId: GamePassPlanId) => {
    setError(null);
    setSuccessMsg(null);
    setCheckoutUrl(null);

    if (!user) {
      const ok = await signInWithGoogle();
      if (!ok) return;
    }

    if (!playAvailable) {
      setError(
        'Google Play ödeme ekranı yalnızca Google Play Store üzerinden yüklenen Android uygulaması (TWA) içinde açılır. Web tarayıcıda satın almak için Kredi / Banka Kartı seçeneğini kullanabilirsiniz.'
      );
      return;
    }

    if (!gamePass.googlePlayConfigured) {
      setError(
        'Google Play doğrulama servisi henüz yapılandırılmadı. Settings → Secrets panelinden GOOGLE_PLAY_PACKAGE_NAME ve GOOGLE_PLAY_SERVICE_ACCOUNT_JSON değerlerini ekleyin.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await purchaseWithGooglePlay(planId);
      if (!result.ok) {
        if (!result.cancelled) setError(result.error);
        return;
      }

      const verify = await verifyGooglePlayTokenOnServer(result.purchaseToken, {
        planId,
        productId: result.productId,
      });
      if (!verify.ok) {
        setError(verify.message || 'Ödeme doğrulanamadı.');
        return;
      }
      setSuccessMsg(verify.message || 'Game Pass etkinleştirildi!');
    } catch {
      setError('Google Play ödeme işlemi sırasında bir hata oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreGooglePlay = async () => {
    setError(null);
    setSuccessMsg(null);
    if (!user) {
      const ok = await signInWithGoogle();
      if (!ok) return;
    }
    setRestoring(true);
    try {
      const purchases = await listExistingGooglePlayPurchases();
      if (purchases.length === 0) {
        setError('Bu Google Play hesabında geri yüklenecek aktif Game Pass satın alımı bulunamadı.');
        return;
      }
      let restored = 0;
      for (const p of purchases) {
        const res = await verifyGooglePlayTokenOnServer(p.purchaseToken, { productId: p.itemId });
        if (res.ok) restored++;
      }
      if (restored > 0) {
        setSuccessMsg(`${restored} adet Google Play satın alımı doğrulandı ve geri yüklendi.`);
      } else {
        setError('Satın alımlar doğrulanamadı. Lütfen daha sonra tekrar deneyin.');
      }
    } finally {
      setRestoring(false);
    }
  };

  const handleBuyWithCard = async (planId: GamePassPlanId) => {
    setError(null);
    setSuccessMsg(null);
    setCheckoutUrl(null);

    if (!user) {
      const ok = await signInWithGoogle();
      if (!ok) return;
    }

    if (!gamePass.stripeConfigured) {
      setError(
        'Gerçek kart ödemesi henüz yapılandırılmadı. Yönetici Settings → Secrets panelinden STRIPE_SECRET_KEY anahtarını eklediğinde Visa / Mastercard ile ödeme aktif olur.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Hesap doğrulaması başarısız oldu. Lütfen tekrar giriş yapın.');
        return;
      }

      const res = await fetch('/api/gamepass/create-checkout-session', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ planId }),
      });

      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || 'Ödeme sayfası başlatılamadı. Lütfen tekrar deneyin.');
        return;
      }

      // Only permit HTTPS Stripe Checkout redirect URLs
      const parsed = new URL(data.url);
      if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('stripe.com')) {
        setError('Güvenli ödeme bağlantısı doğrulanamadı.');
        return;
      }

      setCheckoutUrl(parsed.toString());
      window.location.assign(parsed.toString());
    } catch {
      setError('Ödeme sunucusuna ulaşılamadı. İnternet bağlantınızı kontrol edin.');
    } finally {
      setSubmitting(false);
    }
  };

  const activePlan = gamePass.active && gamePass.planId ? GAME_PASS_PLANS[gamePass.planId] : null;
  const expiryLabel = gamePass.expiresAt
    ? new Date(gamePass.expiresAt).toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : '';

  const plan = GAME_PASS_PLANS[selectedPlan];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-neutral-900 border border-amber-500/40 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800 bg-neutral-950/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-display font-bold tracking-wide text-white">
                  KIZIL HAT GAME PASS
                </h2>
                {gamePass.paymentMode === 'test' && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-sky-500/20 border border-sky-400/50 text-sky-300 rounded">
                    Stripe Test Modu
                  </span>
                )}
              </div>
              <p className="text-xs text-neutral-400">
                Google Play veya kredi/banka kartı ile güvenli ödeme · 2x XP ve özel elit desenler
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Active Pass Banner */}
          {gamePass.active && activePlan && (
            <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-400/50 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Crown className="w-7 h-7 text-amber-300 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-amber-200 flex items-center gap-2">
                    <span>{activePlan.name} Aktif</span>
                    <span className="text-[11px] font-mono-num text-emerald-300">
                      {gamePass.daysLeft} gün kaldı
                    </span>
                  </div>
                  <p className="text-xs text-neutral-300">
                    Bitiş tarihi: {expiryLabel} · 2x XP hızlandırması ve özel desenler açık.
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-amber-200">
                Süre uzatmak için paket seçebilirsiniz
              </span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/50 flex items-center justify-between gap-2 text-xs text-emerald-200">
              <span>{successMsg}</span>
              <button type="button" onClick={() => setSuccessMsg(null)} className="cursor-pointer shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 flex items-center justify-between gap-2 text-xs text-red-200">
              <span>{error}</span>
              <button type="button" onClick={() => setError(null)} className="cursor-pointer shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {checkoutUrl && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/50 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
              <span>Güvenli Stripe ödeme sayfası hazır. Otomatik açılmazsa bağlantıya dokunun:</span>
              <a
                href={checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Ödeme Sayfasını Aç</span>
              </a>
            </div>
          )}

          {/* Plan Selection Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GAME_PASS_PLAN_ORDER.map((id) => {
              const p = GAME_PASS_PLANS[id];
              const isSelected = selectedPlan === id;
              const isSeason = id === 'season';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedPlan(id)}
                  className={`relative text-left p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                    isSelected
                      ? 'bg-neutral-950 border-amber-400 shadow-lg shadow-amber-500/15'
                      : 'bg-neutral-950/60 border-neutral-800 hover:border-neutral-600'
                  }`}
                >
                  {p.badge && (
                    <span className="absolute -top-2.5 right-4 px-2.5 py-0.5 rounded bg-amber-400 text-neutral-950 text-[10px] font-black tracking-wide">
                      {p.badge}
                    </span>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-display font-bold text-white">{p.name}</h3>
                        <p className="text-[11px] text-neutral-400">{p.durationDays} gün süreyle geçerli</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-2xl font-display font-black font-mono-num text-amber-300 leading-none">
                          {formatTryPrice(p.priceKurus)}
                        </div>
                        <div className="text-[10px] text-neutral-400 mt-1">Tek seferlik ödeme</div>
                      </div>
                    </div>

                    <ul className="space-y-2 pt-2 border-t border-neutral-800">
                      {p.perks.map((perk) => (
                        <li key={perk} className="flex items-start gap-2 text-xs text-neutral-200">
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isSeason ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-neutral-800/80 text-[11px]">
                    <span className="flex items-center gap-1 text-amber-300 font-semibold">
                      <Zap className="w-3.5 h-3.5" /> 2x XP Aktif
                    </span>
                    <span className="flex items-center gap-1 text-sky-300 font-semibold">
                      <Sparkles className="w-3.5 h-3.5" /> +{p.bonusCash.toLocaleString('tr-TR')} Kredi
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Payment Method Selector */}
          <div className="p-4 rounded-2xl bg-neutral-950/90 border border-neutral-800 space-y-3">
            <div className="text-xs font-semibold text-neutral-300">Ödeme Yöntemi</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('google_play');
                  setError(null);
                }}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                  paymentMethod === 'google_play'
                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                    : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-600'
                }`}
              >
                <Smartphone className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <span>Google Play</span>
                    {playAvailable && (
                      <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-emerald-500/25 text-emerald-200">
                        HAZIR
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-neutral-400 truncate">
                    Play bakiyesi, mobil ödeme veya kayıtlı kart
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('card');
                  setError(null);
                }}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-600'
                }`}
              >
                <CreditCard className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold">Kredi / Banka Kartı</div>
                  <div className="text-[10px] text-neutral-400 truncate">
                    Visa / Mastercard · 3D Secure (Stripe)
                  </div>
                </div>
              </button>
            </div>

            {/* Honest configuration / availability status notices */}
            {paymentMethod === 'google_play' && !checkingPlay && (!playAvailable || !gamePass.googlePlayConfigured) && (
              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/35 flex items-start gap-2 text-[11px] text-emerald-100/90 leading-relaxed">
                <AlertCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {!playAvailable && (
                    <p>
                      Google Play ödeme ekranı, oyun <strong>Google Play Store Android uygulaması (TWA)</strong>{' '}
                      olarak açıldığında aktif olur. Ürün kodu:{' '}
                      <code className="px-1 py-0.5 bg-black/40 rounded font-mono text-[10px]">
                        {plan.googlePlayProductId}
                      </code>
                    </p>
                  )}
                  {!gamePass.googlePlayConfigured && (
                    <p className="text-amber-200">
                      Sunucu doğrulaması için <strong>Settings → Secrets</strong> bölümüne{' '}
                      <code className="px-1 py-0.5 bg-black/40 rounded font-mono text-[10px]">
                        GOOGLE_PLAY_PACKAGE_NAME
                      </code>{' '}
                      ve{' '}
                      <code className="px-1 py-0.5 bg-black/40 rounded font-mono text-[10px]">
                        GOOGLE_PLAY_SERVICE_ACCOUNT_JSON
                      </code>{' '}
                      eklenmelidir.
                    </p>
                  )}
                </div>
              </div>
            )}

            {paymentMethod === 'card' && !gamePass.stripeConfigured && (
              <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/35 flex items-start gap-2 text-[11px] text-amber-100/90 leading-relaxed">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p>
                  Kart ödemesini açmak için <strong>Settings → Secrets</strong> paneline{' '}
                  <code className="px-1 py-0.5 bg-black/40 rounded font-mono text-[10px]">STRIPE_SECRET_KEY</code>{' '}
                  ve{' '}
                  <code className="px-1 py-0.5 bg-black/40 rounded font-mono text-[10px]">
                    STRIPE_WEBHOOK_SECRET
                  </code>{' '}
                  eklenmelidir. Doğrulanmış ödeme olmadan hak tanımlanmaz.
                </p>
              </div>
            )}

            {/* Primary Action */}
            {!user ? (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="w-full py-3.5 rounded-xl bg-white hover:bg-neutral-100 text-neutral-950 font-bold text-sm flex items-center justify-center gap-2.5 cursor-pointer transition"
              >
                <UserCircle2 className="w-5 h-5 text-sky-600" />
                <span>Satın Almak İçin Önce Google Hesabını Bağla</span>
              </button>
            ) : paymentMethod === 'google_play' ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={submitting || gamePassLoading || !playAvailable || !gamePass.googlePlayConfigured}
                  onClick={() => void handleBuyWithGooglePlay(selectedPlan)}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:from-neutral-700 disabled:to-neutral-700 disabled:text-neutral-400 disabled:cursor-not-allowed text-neutral-950 font-black text-sm flex items-center justify-center gap-2.5 shadow-lg cursor-pointer transition"
                >
                  {submitting || gamePassLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Smartphone className="w-5 h-5" />
                  )}
                  <span>
                    {plan.name} · {formatTryPrice(plan.priceKurus)} — Google Play ile Öde
                  </span>
                </button>
                {playAvailable && gamePass.googlePlayConfigured && (
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => void handleRestoreGooglePlay()}
                    className="w-full py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-semibold text-neutral-300 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${restoring ? 'animate-spin' : ''}`} />
                    <span>Satın Alımları Geri Yükle</span>
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={submitting || gamePassLoading || !gamePass.stripeConfigured}
                onClick={() => void handleBuyWithCard(selectedPlan)}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 disabled:from-neutral-700 disabled:to-neutral-700 disabled:text-neutral-400 disabled:cursor-not-allowed text-neutral-950 font-black text-sm flex items-center justify-center gap-2.5 shadow-lg cursor-pointer transition"
              >
                {submitting || gamePassLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CreditCard className="w-5 h-5" />
                )}
                <span>
                  {plan.name} · {formatTryPrice(plan.priceKurus)} — Kart ile Öde
                </span>
              </button>
            )}

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-neutral-400">
              <span className="flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-400" />
                <span>256-bit SSL & 3D Secure</span>
              </span>
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-sky-400" />
                <span>Google Play & Stripe Sunucu Doğrulaması</span>
              </span>
              <span>Kart bilgileriniz sunucularımızda saklanmaz</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
