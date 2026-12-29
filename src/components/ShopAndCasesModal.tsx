import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Package,
  Sparkles,
  Coins,
  Shield,
  Check,
  Award,
  Gift,
  X,
  Lock,
  Crown,
  CreditCard,
  RotateCw,
  Filter,
} from 'lucide-react';
import {
  CASES,
  ALL_SKINS,
  CaseDef,
  WeaponSkinDef,
  SKIN_RARITIES,
  PATTERN_LABELS,
  DUPLICATE_REFUND,
  getSkinSwatchCss,
  getPlayerCash,
  setPlayerCash,
  getPlayerInventory,
  addSkinToInventory,
  getEquippedSkins,
  equipSkin,
  rollCaseDrop,
  SkinRarity,
} from '../shared/skins.ts';
import { WEAPONS, WEAPON_ORDER, WEAPON_CATEGORIES } from '../shared/weapons.ts';
import { WeaponCategoryKey, WeaponId } from '../shared/types.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { notifyWeaponCustomization } from '../shared/weaponCustomization.ts';
import { soundEngine } from '../game/audio.ts';

interface ShopModalProps {
  onClose: () => void;
  onOpenGamePass?: () => void;
}

const CARD_W = 148;
const CARD_GAP = 10;
const STEP = CARD_W + CARD_GAP;
const TOTAL_SLOTS = 48;
const WIN_INDEX = 36;
const SPIN_DURATION_MS = 4800;

export const ShopAndCasesModal: React.FC<ShopModalProps> = ({ onClose, onOpenGamePass }) => {
  const { user, profileVersion, saveEconomyToCloud, gamePass } = useAuth();
  const [cash, setCash] = useState<number>(() => getPlayerCash());
  const [inventory, setInventory] = useState<string[]>(() => getPlayerInventory());
  const [equipped, setEquipped] = useState<Record<WeaponId, string>>(() => getEquippedSkins());
  const [activeTab, setActiveTab] = useState<'cases' | 'inventory' | 'shop'>('cases');
  const [invCategory, setInvCategory] = useState<WeaponCategoryKey | 'all'>('all');
  const [ownedOnly, setOwnedOnly] = useState(false);

  // Case Opening Roulette State
  const [openingCase, setOpeningCase] = useState<CaseDef | null>(null);
  const [rollingSkins, setRollingSkins] = useState<WeaponSkinDef[]>([]);
  const [wonSkin, setWonSkin] = useState<WeaponSkinDef | null>(null);
  const [wasDuplicate, setWasDuplicate] = useState(false);
  const [refundAmount, setRefundAmount] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [spinProgress, setSpinProgress] = useState(0);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const spinGenRef = useRef(0);

  // Inspect Modal
  const [inspectCase, setInspectCase] = useState<CaseDef | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const showNotice = (text: string, tone: 'success' | 'error' = 'success') => {
    setNotice({ text, tone });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  };

  const refreshEconomy = () => {
    setCash(getPlayerCash());
    setInventory(getPlayerInventory());
    setEquipped(getEquippedSkins());
  };

  useEffect(() => {
    refreshEconomy();
  }, [profileVersion]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      spinGenRef.current += 1;
    };
  }, []);

  const handleClaimDaily = () => {
    const newCash = cash + 500;
    setPlayerCash(newCash);
    refreshEconomy();
    if (user) {
      void saveEconomyToCloud({ cash: newCash });
    }
    showNotice('Günlük 500 Kredi başarıyla hesabınıza eklendi!', 'success');
  };

  const cancelSpin = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    spinGenRef.current += 1;
  };

  const buildStrip = (c: CaseDef, winner: WeaponSkinDef): WeaponSkinDef[] => {
    const pool = c.possibleSkins;
    const strip: WeaponSkinDef[] = [];
    for (let i = 0; i < TOTAL_SLOTS; i++) {
      if (i === WIN_INDEX) {
        strip.push(winner);
      } else {
        // Weighted mix so near-misses feel thrilling (with occasional teaser covert/classified cards!)
        const pick = Math.random();
        let candidate: WeaponSkinDef | undefined;
        if (pick < 0.14) {
          const rare = pool.filter((s) => s.rarity === 'covert' || s.rarity === 'classified');
          if (rare.length > 0) candidate = rare[Math.floor(Math.random() * rare.length)];
        }
        strip.push(candidate ?? pool[Math.floor(Math.random() * pool.length)]);
      }
    }
    return strip;
  };

  const startRoulette = (c: CaseDef) => {
    if (cash < c.price) {
      showNotice('Yetersiz Kredi! Günlük Ödül alabilir veya maç oynayabilirsiniz.', 'error');
      return;
    }
    soundEngine.unlock();
    cancelSpin();
    const myGen = spinGenRef.current;

    // Deduct price upfront
    const afterPurchase = cash - c.price;
    setPlayerCash(afterPurchase);
    setCash(afterPurchase);
    if (user) {
      void saveEconomyToCloud({ cash: afterPurchase });
    }

    const winner = rollCaseDrop(c);
    const strip = buildStrip(c, winner);

    setOpeningCase(c);
    setRollingSkins(strip);
    setWonSkin(null);
    setWasDuplicate(false);
    setRefundAmount(0);
    setIsSpinning(true);
    setActiveCardIdx(0);
    setSpinProgress(0);

    // Random landing jitter inside the winning card so it never looks robotic
    const jitterPx = (Math.random() - 0.5) * (CARD_W * 0.56);

    // Start animation on the next frame so viewport width is measured reliably
    rafRef.current = requestAnimationFrame(() => {
      if (spinGenRef.current !== myGen) return;
      const startTime = performance.now();
      let lastTickIndex = -1;

      const frame = (now: number) => {
        if (spinGenRef.current !== myGen) return;
        const viewportW = viewportRef.current?.clientWidth || 600;
        const centerOffset = viewportW / 2 - CARD_W / 2;

        const startX = centerOffset - 1.5 * STEP;
        const targetX = centerOffset - (WIN_INDEX * STEP + jitterPx);

        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / SPIN_DURATION_MS);
        // Smooth CS:GO-style fast launch + long tense deceleration tail
        const ease = 1 - Math.pow(1 - t, 4.15);
        const currentX = startX + (targetX - startX) * ease;

        if (trackRef.current) {
          trackRef.current.style.transform = `translate3d(${currentX}px, 0, 0)`;
        }

        // Compute which card is currently passing beneath the center needle
        const needleWorldX = viewportW / 2 - currentX;
        const idx = Math.max(0, Math.min(TOTAL_SLOTS - 1, Math.floor(needleWorldX / STEP)));
        if (idx !== lastTickIndex) {
          lastTickIndex = idx;
          setActiveCardIdx(idx);
          soundEngine.playCaseTick(t);
        }
        setSpinProgress(t);

        if (t < 1) {
          rafRef.current = requestAnimationFrame(frame);
        } else {
          rafRef.current = null;
          setActiveCardIdx(WIN_INDEX);

          // Settle gently to exact center of the winning card
          if (trackRef.current) {
            trackRef.current.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
            trackRef.current.style.transform = `translate3d(${centerOffset - WIN_INDEX * STEP}px, 0, 0)`;
          }

          const isNew = addSkinToInventory(winner.id);
          let finalCash = afterPurchase;
          let refund = 0;
          if (!isNew) {
            refund = DUPLICATE_REFUND[winner.rarity];
            finalCash = afterPurchase + refund;
            setPlayerCash(finalCash);
            setWasDuplicate(true);
            setRefundAmount(refund);
          }

          setIsSpinning(false);
          setWonSkin(winner);
          refreshEconomy();
          soundEngine.playCaseReveal(winner.rarity);

          if (user) {
            void saveEconomyToCloud({
              cash: finalCash,
              inventory: getPlayerInventory(),
            });
          }
        }
      };

      // Clear any previous settle transition before spinning
      if (trackRef.current) {
        trackRef.current.style.transition = 'none';
      }
      rafRef.current = requestAnimationFrame(frame);
    });
  };

  const handleCloseRoulette = () => {
    if (isSpinning) return;
    cancelSpin();
    setOpeningCase(null);
    setWonSkin(null);
  };

  const handleEquip = (weaponId: WeaponId, skinId: string) => {
    equipSkin(weaponId, skinId);
    notifyWeaponCustomization(weaponId);
    refreshEconomy();
    if (user) {
      void saveEconomyToCloud({ equippedSkins: getEquippedSkins() });
    }
    const skin = ALL_SKINS.find((s) => s.id === skinId);
    if (skin) showNotice(`${WEAPONS[weaponId].name} → ${skin.name} kuşanıldı!`, 'success');
  };

  const filteredWeapons = useMemo(
    () =>
      WEAPON_ORDER.filter((id) => {
        if (invCategory !== 'all' && WEAPONS[id].categoryKey !== invCategory) return false;
        if (ownedOnly) {
          return ALL_SKINS.some((s) => s.weaponId === id && inventory.includes(s.id));
        }
        return true;
      }),
    [invCategory, ownedOnly, inventory]
  );

  const renderOddsBadges = (weights: Record<SkinRarity, number>) => {
    const order: SkinRarity[] = ['mil_spec', 'restricted', 'classified', 'covert'];
    return (
      <div className="flex flex-wrap items-center gap-1">
        {order.map((r) => {
          const pct = Math.round(weights[r] * 100);
          if (pct <= 0) return null;
          const info = SKIN_RARITIES[r];
          return (
            <span
              key={r}
              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${info.bg} ${info.border} ${info.color}`}
            >
              {info.short} %{pct}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-neutral-900 border border-neutral-700/80 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800 bg-neutral-950/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/25 border border-amber-500/40 text-amber-400">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-display font-bold tracking-wide">
                KASA & SİLAH DESENLERİ DÜKKANI
              </h2>
              <p className="text-xs text-neutral-400">
                16 silah için {ALL_SKINS.length} benzersiz desen ve 5 temalı kasa!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neutral-800 border border-neutral-700 text-amber-400 font-mono-num font-bold text-sm shadow-inner">
              <Coins className="w-4 h-4" />
              <span>{cash.toLocaleString()}</span>
            </div>

            <button
              onClick={handleClaimDaily}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition shadow-lg cursor-pointer"
            >
              <Gift className="w-4 h-4" />
              <span>+500 Kredi</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-5 py-3 border-b border-neutral-800 bg-neutral-950/30 shrink-0 overflow-x-auto">
          {[
            { id: 'cases', label: `Silah Kasaları (${CASES.length})`, icon: Package },
            { id: 'inventory', label: `Envanterim (${inventory.length}/${ALL_SKINS.length})`, icon: Shield },
            { id: 'shop', label: 'Mağaza & Bonus', icon: Coins },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id as 'cases' | 'inventory' | 'shop')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === id
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                  : 'bg-neutral-800/60 text-neutral-300 hover:bg-neutral-800 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Notice Banner */}
        {notice && (
          <div
            className={`mx-5 mt-3 px-4 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between shrink-0 ${
              notice.tone === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/40 text-red-300'
            }`}
          >
            <span>{notice.text}</span>
            <button onClick={() => setNotice(null)} className="ml-3 opacity-70 hover:opacity-100 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* TAB 1: CASES */}
          {activeTab === 'cases' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {CASES.map((c) => (
                <div
                  key={c.id}
                  className="group relative rounded-2xl bg-neutral-950/85 border border-neutral-800 p-4 flex flex-col justify-between hover:border-amber-500/60 transition duration-300 shadow-xl overflow-hidden"
                >
                  <div
                    className={`absolute -top-12 -right-12 w-36 h-36 rounded-full bg-gradient-to-br ${c.color} opacity-25 blur-2xl group-hover:opacity-50 transition`}
                  />

                  <div className="space-y-3 z-10">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-neutral-800 text-neutral-200 border border-neutral-700">
                        {c.possibleSkins.length} Desen
                      </span>
                      <div className={`p-2 rounded-xl bg-gradient-to-br ${c.color} shadow-lg`}>
                        <Package className="w-5 h-5 text-white" />
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-white font-display">{c.name}</h3>
                      <p className="text-xs text-neutral-400 mt-0.5">{c.subtitle}</p>
                    </div>

                    {renderOddsBadges(c.dropWeights)}

                    {/* Pattern Swatch Preview Strip */}
                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                      {c.possibleSkins.slice(0, 5).map((s) => {
                        const rarity = SKIN_RARITIES[s.rarity];
                        return (
                          <div
                            key={s.id}
                            className={`h-7 rounded-md border ${rarity.border} shadow-sm`}
                            style={getSkinSwatchCss(s)}
                            title={`${WEAPONS[s.weaponId]?.name} · ${s.name}`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-neutral-800/80 flex items-center justify-between gap-2.5 z-10">
                    <button
                      onClick={() => setInspectCase(c)}
                      className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-300 hover:text-white transition cursor-pointer"
                    >
                      İçerik
                    </button>
                    <button
                      onClick={() => startRoulette(c)}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-red-600 hover:from-amber-500 hover:to-red-500 text-xs font-bold text-white shadow-lg shadow-amber-600/20 transition cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>{c.price} Kredi · Döndür</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 2: INVENTORY & SKINS */}
          {activeTab === 'inventory' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-950/60 border border-neutral-800 rounded-xl p-3">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {WEAPON_CATEGORIES.map((cat) => (
                    <button
                      key={cat.key}
                      onClick={() => setInvCategory(cat.key)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                        invCategory === cat.key
                          ? 'bg-amber-500 text-neutral-950'
                          : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setOwnedOnly((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    ownedOnly
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                      : 'bg-neutral-800 border-neutral-700 text-neutral-300 hover:text-white'
                  }`}
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>{ownedOnly ? 'Sadece Sahip Olduklarım' : 'Tüm Desenler'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredWeapons.map((weaponId) => {
                  const weaponDef = WEAPONS[weaponId];
                  const weaponSkins = ALL_SKINS.filter(
                    (s) => s.weaponId === weaponId && (!ownedOnly || inventory.includes(s.id))
                  );
                  const currentEquipped = equipped[weaponId];

                  return (
                    <div
                      key={weaponId}
                      className="rounded-2xl bg-neutral-950/70 border border-neutral-800 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
                        <span className="text-sm font-bold font-display text-white">{weaponDef.name}</span>
                        <span className="text-[10px] text-neutral-400">
                          {weaponSkins.filter((s) => inventory.includes(s.id)).length}/{ALL_SKINS.filter((s) => s.weaponId === weaponId).length}
                        </span>
                      </div>

                      <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-0.5">
                        {weaponSkins.map((skin) => {
                          const isOwned = inventory.includes(skin.id);
                          const isEquipped = currentEquipped === skin.id;
                          const rarity = SKIN_RARITIES[skin.rarity];

                          return (
                            <div
                              key={skin.id}
                              className={`flex items-center justify-between gap-2 p-2 rounded-xl border transition ${
                                isEquipped
                                  ? 'bg-amber-500/15 border-amber-500/60 text-white'
                                  : isOwned
                                    ? 'bg-neutral-900 border-neutral-700 text-neutral-200'
                                    : 'bg-neutral-950/40 border-neutral-800/50 opacity-50'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-8 h-8 rounded-lg shrink-0 border ${rarity.border} shadow-sm`}
                                  style={getSkinSwatchCss(skin)}
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate">{skin.name}</div>
                                  <div className="flex items-center gap-1.5 text-[10px]">
                                    <span className={`font-semibold ${rarity.color}`}>{rarity.short}</span>
                                    <span className="text-neutral-500">· {PATTERN_LABELS[skin.pattern]}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="shrink-0">
                                {isEquipped ? (
                                  <span className="px-2 py-1 rounded-lg bg-amber-500/25 text-amber-300 text-[10px] font-bold flex items-center gap-1">
                                    <Check className="w-3 h-3" /> Takılı
                                  </span>
                                ) : isOwned ? (
                                  <button
                                    onClick={() => handleEquip(weaponId, skin.id)}
                                    className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-[11px] font-bold text-neutral-200 hover:text-white transition cursor-pointer"
                                  >
                                    Kuşan
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-neutral-500 flex items-center gap-1">
                                    <Lock className="w-3 h-3" />
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: SHOP & BONUS */}
          {activeTab === 'shop' && (
            <div className="space-y-4">
              {onOpenGamePass && (
                <div className="rounded-2xl bg-gradient-to-r from-amber-950/70 via-neutral-950 to-orange-950/50 border border-amber-400/50 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="p-3 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 shrink-0">
                      <Crown className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base font-display font-bold text-amber-200 flex items-center gap-2">
                        <span>Kızıl Hat Game Pass</span>
                        {gamePass.active && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[10px] font-bold">
                            AKTİF ({gamePass.daysLeft}g)
                          </span>
                        )}
                      </h4>
                      <p className="text-xs text-neutral-300">
                        2x XP, +2.500 / +7.500 Kredi ve 3 özel elit silah deseni açın.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenGamePass}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-neutral-950 font-black text-xs cursor-pointer shadow-lg shrink-0"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{gamePass.active ? 'Detay / Süre Uzat' : 'Satın Al'}</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-neutral-950/80 border border-neutral-800 p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-emerald-500/20 text-emerald-400">
                      <Gift className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-white">Günlük Ücretsiz Kredi</h4>
                      <p className="text-xs text-neutral-400">Her gün hesabınıza 500 Kredi yükleyin.</p>
                    </div>
                  </div>
                  <button
                    onClick={handleClaimDaily}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 transition cursor-pointer"
                  >
                    500 Kredi Al
                  </button>
                </div>

                <div className="rounded-2xl bg-neutral-950/80 border border-neutral-800 p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-amber-500/20 text-amber-400">
                      <Award className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-white">Aynı Desen İadesi</h4>
                      <p className="text-xs text-neutral-400">
                        Zaten sahip olduğunuz bir desen çıkarsa otomatik kredi iade edilir!
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold">
                    {(['mil_spec', 'restricted', 'classified', 'covert'] as SkinRarity[]).map((r) => (
                      <div key={r} className={`px-3 py-2 rounded-lg border ${SKIN_RARITIES[r].bg} ${SKIN_RARITIES[r].border} ${SKIN_RARITIES[r].color}`}>
                        {SKIN_RARITIES[r].short}: +{DUPLICATE_REFUND[r]} Kredi
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* INSPECT CASE MODAL */}
      {inspectCase && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-neutral-900 border border-neutral-700 p-6 space-y-4 shadow-2xl text-white">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div>
                <h3 className="text-lg font-bold font-display">{inspectCase.name} İçeriği</h3>
                <p className="text-xs text-neutral-400">{inspectCase.subtitle}</p>
              </div>
              <button
                onClick={() => setInspectCase(null)}
                className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderOddsBadges(inspectCase.dropWeights)}

            <div className="max-h-[340px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {inspectCase.possibleSkins.map((skin) => {
                const rarity = SKIN_RARITIES[skin.rarity];
                const weaponDef = WEAPONS[skin.weaponId];
                const owned = inventory.includes(skin.id);
                return (
                  <div
                    key={skin.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl bg-neutral-950 border ${rarity.border}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg shrink-0 border ${rarity.border}`}
                        style={getSkinSwatchCss(skin)}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{skin.name}</div>
                        <div className="text-[10px] text-neutral-400 truncate">
                          {weaponDef?.name} · {PATTERN_LABELS[skin.pattern]}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span className={`text-[10px] font-bold ${rarity.color}`}>{rarity.short}</span>
                      {owned && <span className="text-[9px] text-emerald-400 font-semibold">Sende Var</span>}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => {
                const c = inspectCase;
                setInspectCase(null);
                startRoulette(c);
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-600 to-red-600 hover:from-amber-500 hover:to-red-500 font-bold text-sm text-white shadow-lg shadow-amber-600/20 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCw className="w-4 h-4" />
              <span>{inspectCase.price} Kredi ile Döndür</span>
            </button>
          </div>
        </div>
      )}

      {/* CASE OPENING ROULETTE ANIMATION MODAL */}
      {openingCase && (
        <div className="fixed inset-0 z-75 flex items-center justify-center bg-black/92 backdrop-blur-lg p-3 sm:p-6">
          <div className="w-full max-w-3xl rounded-3xl bg-neutral-900 border border-neutral-700/90 p-5 sm:p-8 flex flex-col items-center text-center space-y-5 shadow-2xl relative overflow-hidden">
            {/* Ambient Rarity Glow once landed */}
            {!isSpinning && wonSkin && (
              <div
                className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[480px] h-[240px] rounded-full blur-3xl opacity-35"
                style={{ backgroundColor: SKIN_RARITIES[wonSkin.rarity].hex }}
              />
            )}

            <div className="space-y-1 z-10">
              <div className="flex items-center justify-center gap-2 text-amber-400">
                <RotateCw className={`w-5 h-5 ${isSpinning ? 'animate-spin' : ''}`} />
                <h3 className="text-xl sm:text-2xl font-display font-black tracking-wider">
                  {isSpinning ? 'SANDIK DÖNÜYOR...' : 'KAZANILAN DESEN!'}
                </h3>
              </div>
              <p className="text-xs text-neutral-400">{openingCase.name}</p>
            </div>

            {/* Roulette Viewport */}
            <div
              ref={viewportRef}
              className="relative w-full h-[156px] bg-neutral-950 rounded-2xl border border-neutral-700/80 overflow-hidden flex items-center shadow-[inset_0_0_40px_rgba(0,0,0,0.85)] z-10"
            >
              {/* Side vignette fade */}
              <div className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-24 bg-gradient-to-r from-neutral-950 via-neutral-950/80 to-transparent z-20" />
              <div className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-24 bg-gradient-to-l from-neutral-950 via-neutral-950/80 to-transparent z-20" />

              {/* Center Needle Indicator */}
              <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[3px] bg-amber-400 z-30 shadow-[0_0_16px_#fbbf24]" />
              <div
                className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-30"
                style={{
                  width: 0,
                  height: 0,
                  borderLeft: '9px solid transparent',
                  borderRight: '9px solid transparent',
                  borderTop: '11px solid #fbbf24',
                }}
              />
              <div
                className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 z-30"
                style={{
                  width: 0,
                  height: 0,
                  borderLeft: '9px solid transparent',
                  borderRight: '9px solid transparent',
                  borderBottom: '11px solid #fbbf24',
                }}
              />

              {/* Spinning Track */}
              <div
                ref={trackRef}
                className="flex items-center absolute left-0 will-change-transform"
                style={{ gap: `${CARD_GAP}px` }}
              >
                {rollingSkins.map((skin, idx) => {
                  const rarity = SKIN_RARITIES[skin.rarity];
                  const isHighlighted = !isSpinning && idx === WIN_INDEX;
                  const isUnderNeedle = isSpinning && idx === activeCardIdx;
                  return (
                    <div
                      key={`${skin.id}_${idx}`}
                      className={`shrink-0 rounded-xl border-2 flex flex-col justify-between overflow-hidden transition-transform duration-150 ${
                        isHighlighted
                          ? 'scale-105 shadow-[0_0_28px_rgba(251,191,36,0.55)] z-10'
                          : isUnderNeedle
                            ? 'scale-[1.03]'
                            : ''
                      } ${rarity.border} bg-neutral-900`}
                      style={{
                        width: `${CARD_W}px`,
                        height: '124px',
                        boxShadow: isHighlighted ? `0 0 28px ${rarity.hex}88` : undefined,
                      }}
                    >
                      {/* Pattern Swatch Hero */}
                      <div
                        className="relative flex-1 w-full border-b border-white/10"
                        style={getSkinSwatchCss(skin)}
                      >
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/55 backdrop-blur-xs text-[9px] font-bold text-white/95">
                          {WEAPONS[skin.weaponId]?.name}
                        </span>
                      </div>
                      {/* Card Footer */}
                      <div
                        className="px-2 py-1.5 text-left"
                        style={{
                          background: `linear-gradient(180deg, rgba(15,15,20,0.95), ${rarity.hex}24)`,
                        }}
                      >
                        <div className="text-[11px] font-bold text-white truncate">{skin.name}</div>
                        <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wide">
                          <span className={rarity.color}>{rarity.short}</span>
                          <span className="text-neutral-400 normal-case">{PATTERN_LABELS[skin.pattern]}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Spin Progress Bar */}
            {isSpinning && (
              <div className="w-full max-w-md space-y-2 z-10">
                <div className="h-1.5 w-full rounded-full bg-neutral-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 via-yellow-300 to-red-500 transition-[width] duration-75"
                    style={{ width: `${Math.round(spinProgress * 100)}%` }}
                  />
                </div>
                <div className="text-xs text-neutral-400">
                  Şanslı desen belirleniyor… {rollingSkins[activeCardIdx]?.name}
                </div>
              </div>
            )}

            {/* Win Reveal Card */}
            {!isSpinning && wonSkin && (
              <div className="w-full max-w-lg space-y-4 z-10">
                <div
                  className="p-4 rounded-2xl bg-neutral-950/90 border-2 space-y-3"
                  style={{
                    borderColor: SKIN_RARITIES[wonSkin.rarity].hex,
                    boxShadow: `0 0 36px ${SKIN_RARITIES[wonSkin.rarity].hex}40`,
                  }}
                >
                  <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold uppercase tracking-widest" style={{ color: SKIN_RARITIES[wonSkin.rarity].hex }}>
                    <Sparkles className="w-4 h-4" />
                    <span>{SKIN_RARITIES[wonSkin.rarity].label}</span>
                    <Sparkles className="w-4 h-4" />
                  </div>

                  <div className="flex items-center gap-4 text-left bg-neutral-900/90 border border-white/10 rounded-xl p-3">
                    <div
                      className="w-20 h-16 rounded-xl border border-white/20 shrink-0 shadow-lg"
                      style={getSkinSwatchCss(wonSkin)}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-neutral-400 font-semibold">
                        {WEAPONS[wonSkin.weaponId]?.name} · {PATTERN_LABELS[wonSkin.pattern]}
                      </div>
                      <div className="text-xl font-display font-black text-white truncate">
                        {wonSkin.name}
                      </div>
                      {wasDuplicate ? (
                        <div className="text-[11px] font-bold text-emerald-400 mt-0.5">
                          Sende zaten vardı → +{refundAmount} Kredi iade edildi!
                        </div>
                      ) : (
                        <div className="text-[11px] font-bold text-sky-300 mt-0.5">
                          Envantere eklendi!
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    onClick={() => {
                      handleEquip(wonSkin.weaponId, wonSkin.id);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Hemen Kuşan</span>
                  </button>

                  {cash >= openingCase.price && (
                    <button
                      onClick={() => startRoulette(openingCase)}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-red-600 hover:from-amber-500 hover:to-red-500 font-bold text-xs text-white shadow-lg transition cursor-pointer flex items-center gap-1.5"
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>Tekrar Döndür ({openingCase.price})</span>
                    </button>
                  )}

                  <button
                    onClick={handleCloseRoulette}
                    className="px-5 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 font-bold text-xs text-neutral-200 transition cursor-pointer"
                  >
                    Kapat
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
