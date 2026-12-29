import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase.ts';
import {
  addSkinToInventory,
  getEquippedSkins,
  getPlayerCash,
  getPlayerInventory,
  setPlayerCash,
} from '../shared/skins.ts';
import { DEFAULT_LOADOUT, loadLoadout, saveLoadout } from '../shared/weapons.ts';
import { WeaponId } from '../shared/types.ts';
import { getProgressionState, mergeCloudTotalXp, sanitizeTotalXp } from '../shared/progression.ts';
import {
  GamePassStatus,
  clearGamePassCache,
  getCachedGamePass,
  setGamePassCache,
} from '../shared/gamePass.ts';

export interface CloudPlayerProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  cash: number;
  totalXp: number;
  inventory: string[];
  equippedSkins: Record<string, string>;
  loadout: string[];
}

interface SaveEconomyPayload {
  displayName?: string;
  cash?: number;
  totalXp?: number;
  inventory?: string[];
  equippedSkins?: Record<string, string>;
  loadout?: WeaponId[];
}

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: CloudPlayerProfile | null;
  syncing: boolean;
  lastSyncedAt: number | null;
  accountError: string | null;
  profileVersion: number;
  gamePass: GamePassStatus;
  gamePassLoading: boolean;
  gamePassNotice: { tone: 'success' | 'error' | 'info'; text: string } | null;
  clearGamePassNotice: () => void;
  clearAccountError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signOutAccount: () => Promise<void>;
  syncNow: () => Promise<void>;
  saveEconomyToCloud: (patch?: SaveEconomyPayload) => Promise<void>;
  getIdToken: () => Promise<string | null>;
  refreshGamePass: () => Promise<GamePassStatus | null>;
  claimGamePassRewards: () => Promise<{ grantedCash: number; unlockedSkins: string[] } | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeDisplayName(raw: string | null | undefined, fallback = 'Asker'): string {
  const cleaned = (raw ?? '').trim().slice(0, 40);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeCash(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(10_000_000, Math.round(raw)));
}

function sanitizeInventory(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const clean = item.trim().slice(0, 64);
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
        if (out.length >= 100) break;
      }
    }
  }
  return out;
}

function sanitizeEquipped(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim() && Object.keys(out).length < 20) {
        out[k.slice(0, 32)] = v.trim().slice(0, 64);
      }
    }
  }
  return out;
}

function sanitizeLoadout(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    : [];
  const out = list.slice(0, 5).map((v) => v.trim().slice(0, 64));
  let idx = 0;
  while (out.length < 5) {
    out.push(DEFAULT_LOADOUT[idx % DEFAULT_LOADOUT.length]);
    idx++;
  }
  return out;
}

function persistLocalEconomy(profile: CloudPlayerProfile): void {
  setPlayerCash(profile.cash);
  localStorage.setItem('kh_inventory', JSON.stringify(profile.inventory));
  localStorage.setItem('kh_equipped_skins', JSON.stringify(profile.equippedSkins));
  saveLoadout(profile.loadout as WeaponId[]);
  if (profile.displayName) {
    localStorage.setItem('kh_name', profile.displayName);
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CloudPlayerProfile | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [profileVersion, setProfileVersion] = useState(0);
  const [gamePass, setGamePass] = useState<GamePassStatus>(() => getCachedGamePass());
  const [gamePassLoading, setGamePassLoading] = useState(false);
  const [gamePassNotice, setGamePassNotice] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const inFlightRef = React.useRef<{ uid: string; promise: Promise<void> } | null>(null);
  const handledSessionRef = React.useRef<string | null>(null);

  const loadOrCreateProfile = useCallback(async (u: User) => {
    if (inFlightRef.current && inFlightRef.current.uid === u.uid) {
      return inFlightRef.current.promise;
    }

    const run = (async () => {
      setSyncing(true);
      setAccountError(null);
      const userPath = `users/${u.uid}`;
      const privatePath = `users/${u.uid}/private/account`;
      let currentOp: OperationType = OperationType.GET;
      let currentPath: string = userPath;
      try {
        // Ensure the Auth ID token is ready for Firestore rules evaluation
        await u.getIdToken();

        const userRef = doc(db, 'users', u.uid);
        currentOp = OperationType.GET;
        currentPath = userPath;
        const snap = await getDoc(userRef);

        if (snap.exists()) {
          const data = snap.data();
          const mergedXp = mergeCloudTotalXp(data.totalXp ?? 0);
          const loaded: CloudPlayerProfile = {
            uid: u.uid,
            displayName: sanitizeDisplayName(data.displayName, u.displayName || 'Asker'),
            photoURL: typeof data.photoURL === 'string' ? data.photoURL : u.photoURL || undefined,
            cash: sanitizeCash(Number(data.cash ?? 0)),
            totalXp: mergedXp,
            inventory: sanitizeInventory(data.inventory),
            equippedSkins: sanitizeEquipped(data.equippedSkins),
            loadout: sanitizeLoadout(data.loadout),
          };
          persistLocalEconomy(loaded);
          setProfile(loaded);
          setProfileVersion((v) => v + 1);
          setLastSyncedAt(Date.now());
        } else {
          // First time linking this Google account: migrate localStorage state to cloud atomically
          const localName = localStorage.getItem('kh_name') || u.displayName || 'Asker';
          const localXp = sanitizeTotalXp(getProgressionState().totalXp);
          const initial: CloudPlayerProfile = {
            uid: u.uid,
            displayName: sanitizeDisplayName(localName),
            ...(u.photoURL ? { photoURL: u.photoURL.slice(0, 512) } : {}),
            cash: sanitizeCash(getPlayerCash()),
            totalXp: localXp,
            inventory: sanitizeInventory(getPlayerInventory()),
            equippedSkins: sanitizeEquipped(getEquippedSkins()),
            loadout: sanitizeLoadout(loadLoadout()),
          };

          const batch = writeBatch(db);
          const profilePayload: Record<string, unknown> = {
            uid: initial.uid,
            displayName: initial.displayName,
            cash: initial.cash,
            totalXp: initial.totalXp,
            inventory: initial.inventory,
            equippedSkins: initial.equippedSkins,
            loadout: initial.loadout,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (initial.photoURL) {
            profilePayload.photoURL = initial.photoURL;
          }
          batch.set(userRef, profilePayload);

          if (u.email) {
            const privRef = doc(db, 'users', u.uid, 'private', 'account');
            batch.set(privRef, {
              uid: u.uid,
              email: u.email.slice(0, 254),
              provider: 'google.com',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          currentOp = OperationType.CREATE;
          currentPath = `${userPath} | ${privatePath}`;
          await batch.commit();
          persistLocalEconomy(initial);
          setProfile(initial);
          setProfileVersion((v) => v + 1);
          setLastSyncedAt(Date.now());
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('permission') || msg.includes('PERMISSION_DENIED') || msg.includes('Missing or insufficient')) {
          try {
            handleFirestoreError(error, currentOp, currentPath);
          } catch (wrapped) {
            setAccountError('Hesap verileri eşitlenirken yetki hatası oluştu.');
            console.error(wrapped);
          }
        } else {
          setAccountError('Bulut hesabı eşitlenemedi. İnternet bağlantınızı kontrol edin.');
          console.error(error);
        }
      } finally {
        setSyncing(false);
        if (inFlightRef.current?.uid === u.uid) {
          inFlightRef.current = null;
        }
      }
    })();

    inFlightRef.current = { uid: u.uid, promise: run };
    return run;
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        void loadOrCreateProfile(currentUser);
      } else {
        setProfile(null);
      }
    });
    return unsub;
  }, [loadOrCreateProfile]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAccountError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await loadOrCreateProfile(result.user);
        return true;
      }
      return false;
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return false;
      }
      if (code === 'auth/popup-blocked') {
        setAccountError('Tarayıcı açılır pencereyi engelledi. Lütfen izin verip tekrar deneyin.');
      } else {
        setAccountError('Google hesabı bağlanamadı. Lütfen tekrar deneyin.');
      }
      console.error('Google sign-in error:', error);
      return false;
    }
  }, [loadOrCreateProfile]);

  const signOutAccount = useCallback(async () => {
    setAccountError(null);
    try {
      await signOut(auth);
      setProfile(null);
      setLastSyncedAt(null);
      clearGamePassCache();
      setGamePass(getCachedGamePass());
    } catch (error) {
      setAccountError('Çıkış yapılırken bir hata oluştu.');
      console.error(error);
    }
  }, []);

  const saveEconomyToCloud = useCallback(
    async (patch?: SaveEconomyPayload) => {
      const current = auth.currentUser;
      if (!current) return;
      const userPath = `users/${current.uid}`;
      setSyncing(true);
      try {
        const nextCash = sanitizeCash(patch?.cash ?? getPlayerCash());
        const nextXp = sanitizeTotalXp(
          Math.max(patch?.totalXp ?? 0, getProgressionState().totalXp, profile?.totalXp ?? 0)
        );
        const nextInventory = sanitizeInventory(patch?.inventory ?? getPlayerInventory());
        const nextEquipped = sanitizeEquipped(patch?.equippedSkins ?? getEquippedSkins());
        const nextLoadout = sanitizeLoadout(patch?.loadout ?? loadLoadout());
        const nextName = sanitizeDisplayName(
          patch?.displayName ?? profile?.displayName ?? localStorage.getItem('kh_name') ?? current.displayName
        );

        const updatePayload: Record<string, unknown> = {
          displayName: nextName,
          cash: nextCash,
          totalXp: nextXp,
          inventory: nextInventory,
          equippedSkins: nextEquipped,
          loadout: nextLoadout,
          updatedAt: serverTimestamp(),
        };
        if (current.photoURL) {
          updatePayload.photoURL = current.photoURL.slice(0, 512);
        }

        await updateDoc(doc(db, 'users', current.uid), updatePayload);
        setProfile({
          uid: current.uid,
          displayName: nextName,
          ...(current.photoURL ? { photoURL: current.photoURL.slice(0, 512) } : {}),
          cash: nextCash,
          totalXp: nextXp,
          inventory: nextInventory,
          equippedSkins: nextEquipped,
          loadout: nextLoadout,
        });
        setLastSyncedAt(Date.now());
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('permission') || msg.includes('PERMISSION_DENIED') || msg.includes('Missing or insufficient')) {
          try {
            handleFirestoreError(error, OperationType.UPDATE, userPath);
          } catch (wrapped) {
            setAccountError('Bulut kaydı güncellenemedi (yetki hatası).');
            console.error(wrapped);
          }
        } else {
          setAccountError('Bulut kaydı güncellenemedi.');
          console.error(error);
        }
      } finally {
        setSyncing(false);
      }
    },
    [profile?.displayName]
  );

  const syncNow = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    await saveEconomyToCloud();
  }, [saveEconomyToCloud]);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    const current = auth.currentUser;
    if (!current) return null;
    try {
      return await current.getIdToken();
    } catch {
      return null;
    }
  }, []);

  const applyRewardsLocally = useCallback(
    async (grantedCash: number, unlockedSkins: string[]) => {
      let changed = false;
      if (grantedCash > 0) {
        setPlayerCash(getPlayerCash() + grantedCash);
        changed = true;
      }
      if (Array.isArray(unlockedSkins) && unlockedSkins.length > 0) {
        const before = getPlayerInventory().length;
        for (const skinId of unlockedSkins) {
          addSkinToInventory(skinId);
        }
        if (getPlayerInventory().length > before) changed = true;
      }
      if (changed) {
        setProfileVersion((v) => v + 1);
        await saveEconomyToCloud({
          cash: getPlayerCash(),
          inventory: getPlayerInventory(),
        });
      }
    },
    [saveEconomyToCloud]
  );

  const claimGamePassRewards = useCallback(async (): Promise<{
    grantedCash: number;
    unlockedSkins: string[];
  } | null> => {
    const token = await getIdToken();
    if (!token) return null;
    try {
      const res = await fetch('/api/gamepass/claim-rewards', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        grantedCash?: number;
        unlockedSkins?: string[];
        status?: GamePassStatus;
      };
      if (data.status) {
        setGamePassCache(data.status);
        setGamePass(data.status);
      }
      const grantedCash = Math.max(0, Number(data.grantedCash ?? 0) || 0);
      const unlockedSkins = Array.isArray(data.unlockedSkins) ? data.unlockedSkins : [];
      if (grantedCash > 0 || unlockedSkins.length > 0) {
        await applyRewardsLocally(grantedCash, unlockedSkins);
      }
      return { grantedCash, unlockedSkins };
    } catch {
      return null;
    }
  }, [applyRewardsLocally, getIdToken]);

  const refreshGamePass = useCallback(async (): Promise<GamePassStatus | null> => {
    const token = await getIdToken();
    if (!token) {
      // Still query public config so UI knows if Stripe card checkout is configured
      try {
        const res = await fetch('/api/gamepass/config');
        if (res.ok) {
          const cfg = (await res.json()) as {
            stripeConfigured?: boolean;
            googlePlayConfigured?: boolean;
            paymentMode?: GamePassStatus['paymentMode'];
          };
          const guestStatus: GamePassStatus = {
            active: false,
            planId: null,
            expiresAt: null,
            daysLeft: 0,
            bonusCashToClaim: 0,
            unlockedSkins: [],
            stripeConfigured: Boolean(cfg.stripeConfigured),
            googlePlayConfigured: Boolean(cfg.googlePlayConfigured),
            paymentMode:
              cfg.paymentMode === 'live' || cfg.paymentMode === 'test'
                ? cfg.paymentMode
                : 'unconfigured',
          };
          setGamePassCache(guestStatus);
          setGamePass(guestStatus);
          return guestStatus;
        }
      } catch {
        // ignore network hiccup
      }
      return null;
    }

    setGamePassLoading(true);
    try {
      const res = await fetch('/api/gamepass/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      const status = (await res.json()) as GamePassStatus;
      setGamePassCache(status);
      setGamePass(status);
      if (status.active && (status.bonusCashToClaim > 0 || status.unlockedSkins.length > 0)) {
        const inv = getPlayerInventory();
        const missingSkin = status.unlockedSkins.some((s) => !inv.includes(s));
        if (status.bonusCashToClaim > 0 || missingSkin) {
          await claimGamePassRewards();
        }
      }
      return status;
    } catch {
      return null;
    } finally {
      setGamePassLoading(false);
    }
  }, [claimGamePassRewards, getIdToken]);

  // Keep Game Pass state synced on auth change
  useEffect(() => {
    if (!authReady) return;
    void refreshGamePass();
  }, [authReady, user?.uid, refreshGamePass]);

  // Handle return from Stripe Checkout (?gamepass=success&session_id=... or ?gamepass=cancel)
  useEffect(() => {
    if (!authReady) return;
    const params = new URLSearchParams(window.location.search);
    const outcome = params.get('gamepass');
    if (!outcome) return;

    const cleanUrl = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete('gamepass');
      url.searchParams.delete('session_id');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    };

    if (outcome === 'cancel') {
      cleanUrl();
      setGamePassNotice({ tone: 'info', text: 'Kart ödeme işlemi iptal edildi. Ücret alınmadı.' });
      return;
    }

    if (outcome === 'success') {
      const sessionId = params.get('session_id') || '';
      if (!user) {
        setGamePassNotice({
          tone: 'info',
          text: 'Ödemenizi doğrulamak ve Game Pass avantajlarını tanımlamak için Google hesabınızla giriş yapın.',
        });
        return;
      }
      if (!sessionId || handledSessionRef.current === sessionId) return;
      handledSessionRef.current = sessionId;

      void (async () => {
        setGamePassLoading(true);
        try {
          const token = await getIdToken();
          if (!token) return;
          const res = await fetch('/api/gamepass/verify-session', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ sessionId }),
          });
          const data = (await res.json()) as {
            verified?: boolean;
            status?: GamePassStatus;
            error?: string;
          };
          if (res.ok && data.verified && data.status) {
            setGamePassCache(data.status);
            setGamePass(data.status);
            const rewards = await claimGamePassRewards();
            const bonusText =
              rewards && rewards.grantedCash > 0
                ? ` +${rewards.grantedCash.toLocaleString('tr-TR')} Kredi ve 3 özel desen hesabınıza eklendi!`
                : ' 2x XP ve özel desenler aktif!';
            setGamePassNotice({
              tone: 'success',
              text: `Game Pass başarıyla etkinleştirildi!${bonusText}`,
            });
            cleanUrl();
          } else {
            setGamePassNotice({
              tone: 'error',
              text: data.error || 'Ödeme doğrulanamadı. Lütfen birkaç saniye sonra tekrar deneyin.',
            });
          }
        } catch {
          setGamePassNotice({
            tone: 'error',
            text: 'Ödeme doğrulaması sırasında bağlantı hatası oluştu.',
          });
        } finally {
          setGamePassLoading(false);
        }
      })();
    }
  }, [authReady, claimGamePassRewards, getIdToken, user]);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        syncing,
        lastSyncedAt,
        accountError,
        profileVersion,
        gamePass,
        gamePassLoading,
        gamePassNotice,
        clearGamePassNotice: () => setGamePassNotice(null),
        clearAccountError: () => setAccountError(null),
        signInWithGoogle,
        signOutAccount,
        syncNow,
        saveEconomyToCloud,
        getIdToken,
        refreshGamePass,
        claimGamePassRewards,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
