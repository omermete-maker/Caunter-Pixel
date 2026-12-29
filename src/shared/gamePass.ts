export type GamePassPlanId = 'monthly' | 'season';

export interface GamePassPlan {
  id: GamePassPlanId;
  name: string;
  badge?: string;
  durationDays: number;
  priceKurus: number; // TRY minor units (100 kuruş = 1 ₺)
  currency: 'try';
  googlePlayProductId: string;
  bonusCash: number;
  xpMultiplier: number;
  exclusiveSkinIds: string[];
  description: string;
  perks: string[];
}

export const GAME_PASS_EXCLUSIVE_SKINS = [
  'ak47_pass_imperial',
  'm4_pass_obsidian',
  'awp_pass_royal',
] as const;

export const GAME_PASS_PLANS: Record<GamePassPlanId, GamePassPlan> = {
  monthly: {
    id: 'monthly',
    name: 'Aylık Game Pass',
    durationDays: 30,
    priceKurus: 10000, // 100,00 ₺
    currency: 'try',
    googlePlayProductId: 'gamepass_monthly_100',
    bonusCash: 2500,
    xpMultiplier: 2,
    exclusiveSkinIds: [...GAME_PASS_EXCLUSIVE_SKINS],
    description: '30 gün boyunca 2x XP, anında kredi ve özel elit silah desenleri.',
    perks: [
      'Tüm maçlarda ve leşlerde 2x XP hızlandırması',
      'Onaylı ödeme sonrası anında +2.500 Kredi',
      '3 adet Game Pass özel silah deseni (AK-47, M4A1-S, AWP)',
      'Lobi ve hesap profilinde altın PASS rozeti',
    ],
  },
  season: {
    id: 'season',
    name: 'Sezonluk Game Pass',
    badge: 'EN AVANTAJLI · %17 TASARRUF',
    durationDays: 90,
    priceKurus: 24900, // 249,00 ₺
    currency: 'try',
    googlePlayProductId: 'gamepass_season_90',
    bonusCash: 7500,
    xpMultiplier: 2,
    exclusiveSkinIds: [...GAME_PASS_EXCLUSIVE_SKINS],
    description: '90 gün boyunca tam sezon avantajları ve 3 kat daha fazla başlangıç kredisi.',
    perks: [
      '90 gün boyunca tüm maçlarda 2x XP hızlandırması',
      'Onaylı ödeme sonrası anında +7.500 Kredi',
      '3 adet Game Pass özel silah deseni (AK-47, M4A1-S, AWP)',
      'Lobi ve hesap profilinde altın PASS rozeti',
      'Aylık pakete göre %17 fiyat avantajı',
    ],
  },
};

export const GAME_PASS_PLAN_ORDER: GamePassPlanId[] = ['monthly', 'season'];

export type PaymentMode = 'live' | 'test' | 'unconfigured';

export interface GamePassStatus {
  active: boolean;
  planId: GamePassPlanId | null;
  expiresAt: number | null;
  daysLeft: number;
  bonusCashToClaim: number;
  unlockedSkins: string[];
  stripeConfigured: boolean;
  googlePlayConfigured: boolean;
  paymentMode: PaymentMode;
}

const CACHE_KEY = 'kh_gamepass_cache_v1';

const DEFAULT_STATUS: GamePassStatus = {
  active: false,
  planId: null,
  expiresAt: null,
  daysLeft: 0,
  bonusCashToClaim: 0,
  unlockedSkins: [],
  stripeConfigured: false,
  googlePlayConfigured: false,
  paymentMode: 'unconfigured',
};

type GamePassListener = (status: GamePassStatus) => void;
const listeners = new Set<GamePassListener>();

export function formatTryPrice(priceKurus: number): string {
  const lira = priceKurus / 100;
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(lira);
}

export function subscribeGamePass(cb: GamePassListener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getCachedGamePass(): GamePassStatus {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return { ...DEFAULT_STATUS };
    const parsed = JSON.parse(raw) as Partial<GamePassStatus>;
    const expiresAt = typeof parsed.expiresAt === 'number' && Number.isFinite(parsed.expiresAt) ? parsed.expiresAt : null;
    const stillActive = Boolean(parsed.active && expiresAt && expiresAt > Date.now());
    const daysLeft = stillActive && expiresAt ? Math.max(1, Math.ceil((expiresAt - Date.now()) / 86_400_000)) : 0;
    return {
      active: stillActive,
      planId: stillActive && (parsed.planId === 'monthly' || parsed.planId === 'season') ? parsed.planId : null,
      expiresAt: stillActive ? expiresAt : null,
      daysLeft,
      bonusCashToClaim: Math.max(0, Math.floor(Number(parsed.bonusCashToClaim ?? 0) || 0)),
      unlockedSkins: Array.isArray(parsed.unlockedSkins) ? parsed.unlockedSkins.filter((s): s is string => typeof s === 'string') : [],
      stripeConfigured: Boolean(parsed.stripeConfigured),
      googlePlayConfigured: Boolean(parsed.googlePlayConfigured),
      paymentMode: parsed.paymentMode === 'live' || parsed.paymentMode === 'test' ? parsed.paymentMode : 'unconfigured',
    };
  } catch {
    return { ...DEFAULT_STATUS };
  }
}

export function setGamePassCache(status: GamePassStatus): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(status));
  } catch {
    // storage optional
  }
  for (const cb of listeners) cb(status);
}

export function clearGamePassCache(): void {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // storage optional
  }
  for (const cb of listeners) cb({ ...DEFAULT_STATUS });
}

export function isGamePassActiveLocally(): boolean {
  const s = getCachedGamePass();
  return Boolean(s.active && s.expiresAt && s.expiresAt > Date.now());
}
