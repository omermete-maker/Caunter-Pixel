import React from 'react';
import {
  CheckCircle2,
  Cloud,
  Coins,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { getPlayerCash, getPlayerInventory } from '../shared/skins.ts';
import { LevelBadge } from './LevelBadge.tsx';

interface AccountModalProps {
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ onClose }) => {
  const {
    user,
    profile,
    syncing,
    lastSyncedAt,
    accountError,
    clearAccountError,
    signInWithGoogle,
    signOutAccount,
    syncNow,
  } = useAuth();

  const localCash = profile?.cash ?? getPlayerCash();
  const localInvCount = profile?.inventory.length ?? getPlayerInventory().length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="w-full max-w-md rounded-2xl bg-neutral-900 border border-neutral-700/80 shadow-2xl text-white overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800 bg-neutral-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide leading-none">
                GOOGLE / PLAY HESABI
              </h2>
              <p className="text-[11px] text-neutral-400 mt-1">
                Kredi, envanter ve desenler bulutta saklanır
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {accountError && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-red-500/15 border border-red-500/40 text-xs text-red-300">
              <span>{accountError}</span>
              <button type="button" onClick={clearAccountError} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <LevelBadge showStats />

          {user ? (
            <div className="space-y-4">
              {/* Linked Account Card */}
              <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-neutral-950/80 border border-emerald-500/30">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={profile?.displayName || user.displayName || 'Oyuncu'}
                    className="w-12 h-12 rounded-full border border-emerald-400/50 object-cover shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-emerald-600/30 border border-emerald-400/40 flex items-center justify-center font-display text-xl font-bold text-emerald-300 shrink-0">
                    {(profile?.displayName || user.displayName || 'A')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-white truncate">
                      {profile?.displayName || user.displayName || 'Oyuncu'}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>
                  <p className="text-[11px] text-neutral-400 truncate">{user.email}</p>
                  <div className="flex items-center gap-1.5 mt-1 text-[10px] text-emerald-300">
                    <Cloud className="w-3 h-3" />
                    <span>
                      {syncing
                        ? 'Eşitleniyor...'
                        : lastSyncedAt
                        ? `Eşitlendi · ${new Date(lastSyncedAt).toLocaleTimeString('tr-TR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'Bağlı'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Synced Stats */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800 flex items-center gap-2.5">
                  <Coins className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-neutral-400 uppercase">Kredi</div>
                    <div className="font-mono-num text-sm font-bold text-amber-300">
                      {localCash.toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800 flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-sky-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-neutral-400 uppercase">Desen</div>
                    <div className="font-mono-num text-sm font-bold text-sky-300">
                      {localInvCount} Adet
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  disabled={syncing}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                  <span>Buluta Şimdi Eşitle</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutAccount()}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-neutral-800 hover:bg-red-600/30 border border-neutral-700 hover:border-red-500/40 text-xs font-bold text-neutral-200 hover:text-red-200 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Çıkış</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-2 text-xs text-neutral-300 leading-relaxed">
                <p className="font-semibold text-white">
                  Google hesabınızı bağlayarak ilerlemenizi güvenceye alın:
                </p>
                <ul className="space-y-1 text-[11px] text-neutral-400">
                  <li>• Mevcut {localCash.toLocaleString()} Kredi ve {localInvCount} silah deseni otomatik aktarılır.</li>
                  <li>• Telefon, tablet ve bilgisayarda aynı hesapla devam edersiniz.</li>
                  <li>• Android TWA / Play Store sürümünde bulut kaydı korunur.</li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={syncing}
                className="w-full flex items-center justify-center gap-3 py-3 rounded-xl bg-white hover:bg-neutral-100 disabled:opacity-50 text-neutral-900 font-bold text-sm shadow-lg transition cursor-pointer"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>{syncing ? 'Bağlanıyor...' : 'Google Hesabı ile Bağlan'}</span>
              </button>

              <p className="text-[10px] text-neutral-500 text-center leading-relaxed">
                Not: Tarayıcı ve PWA sürümünde Google ile giriş kullanılır; yerel Google Play Games
                başarımları için uygulamanın Android (APK/AAB) paketine bağlanması gerekir.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
