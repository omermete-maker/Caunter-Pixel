import { getPlayerCash, setPlayerCash } from './skins.ts';
import { isGamePassActiveLocally } from './gamePass.ts';

export const MAX_LEVEL = 100;
const STORAGE_KEY = 'kh_progression_v1';

export interface ProgressionStats {
  kills: number;
  headshots: number;
  matchesPlayed: number;
  wins: number;
}

export interface ProgressionState {
  totalXp: number;
  stats: ProgressionStats;
}

export interface RankInfo {
  minLevel: number;
  title: string;
  color: string;
  bg: string;
  border: string;
}

export const RANKS: RankInfo[] = [
  { minLevel: 1, title: 'Acemi Er', color: '#cbd5e1', bg: 'rgba(148,163,184,0.16)', border: 'rgba(148,163,184,0.4)' },
  { minLevel: 5, title: 'Onbaşı', color: '#6ee7b7', bg: 'rgba(16,185,129,0.16)', border: 'rgba(52,211,153,0.45)' },
  { minLevel: 10, title: 'Çavuş', color: '#7dd3fc', bg: 'rgba(14,165,233,0.16)', border: 'rgba(56,189,248,0.45)' },
  { minLevel: 15, title: 'Teğmen', color: '#a5b4fc', bg: 'rgba(99,102,241,0.18)', border: 'rgba(129,140,248,0.45)' },
  { minLevel: 25, title: 'Yüzbaşı', color: '#fcd34d', bg: 'rgba(245,158,11,0.18)', border: 'rgba(251,191,36,0.5)' },
  { minLevel: 40, title: 'Binbaşı', color: '#fdba74', bg: 'rgba(249,115,22,0.18)', border: 'rgba(251,146,60,0.5)' },
  { minLevel: 60, title: 'Albay', color: '#fda4af', bg: 'rgba(244,63,94,0.18)', border: 'rgba(251,113,133,0.5)' },
  { minLevel: 80, title: 'General', color: '#fca5a5', bg: 'rgba(239,68,68,0.2)', border: 'rgba(248,113,113,0.55)' },
  { minLevel: 100, title: 'Mareşal', color: '#fde047', bg: 'rgba(234,179,8,0.22)', border: 'rgba(250,204,21,0.65)' },
];

export const XP_REWARDS = {
  kill: 100,
  headshot: 50,
  doubleKill: 40,
  tripleKill: 80,
  quadKill: 150,
  streak5: 60,
  streak7: 120,
  playtimeTick: 25,
  matchComplete: 150,
  matchWin: 200,
} as const;

export function xpRequiredForLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return 250 + (clamped - 1) * 150;
}

export function getRankForLevel(level: number): RankInfo {
  let chosen = RANKS[0];
  for (const r of RANKS) {
    if (level >= r.minLevel) chosen = r;
  }
  return chosen;
}

export interface LevelProgress {
  level: number;
  totalXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progress: number; // 0..1
  rank: RankInfo;
  isMaxLevel: boolean;
}

export function getLevelProgress(totalXpRaw: number): LevelProgress {
  const totalXp = Math.max(0, Math.min(100_000_000, Math.floor(Number.isFinite(totalXpRaw) ? totalXpRaw : 0)));
  let level = 1;
  let remaining = totalXp;
  while (level < MAX_LEVEL) {
    const req = xpRequiredForLevel(level);
    if (remaining >= req) {
      remaining -= req;
      level += 1;
    } else {
      break;
    }
  }
  const isMaxLevel = level >= MAX_LEVEL;
  const xpForNextLevel = xpRequiredForLevel(level);
  const xpIntoLevel = isMaxLevel ? xpForNextLevel : remaining;
  const progress = isMaxLevel ? 1 : Math.max(0, Math.min(1, xpIntoLevel / xpForNextLevel));
  return {
    level,
    totalXp,
    xpIntoLevel,
    xpForNextLevel,
    progress,
    rank: getRankForLevel(level),
    isMaxLevel,
  };
}

export function sanitizeTotalXp(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100_000_000, Math.floor(num)));
}

const DEFAULT_STATE: ProgressionState = {
  totalXp: 0,
  stats: { kills: 0, headshots: 0, matchesPlayed: 0, wins: 0 },
};

type Listener = (state: ProgressionState, progress: LevelProgress) => void;
const listeners = new Set<Listener>();

function emit(state: ProgressionState): void {
  const prog = getLevelProgress(state.totalXp);
  for (const cb of listeners) cb(state, prog);
}

export function subscribeProgression(cb: Listener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getProgressionState(): ProgressionState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { totalXp: 0, stats: { ...DEFAULT_STATE.stats } };
    const parsed = JSON.parse(raw) as Partial<ProgressionState>;
    return {
      totalXp: sanitizeTotalXp(parsed.totalXp),
      stats: {
        kills: Math.max(0, Math.floor(Number(parsed.stats?.kills ?? 0) || 0)),
        headshots: Math.max(0, Math.floor(Number(parsed.stats?.headshots ?? 0) || 0)),
        matchesPlayed: Math.max(0, Math.floor(Number(parsed.stats?.matchesPlayed ?? 0) || 0)),
        wins: Math.max(0, Math.floor(Number(parsed.stats?.wins ?? 0) || 0)),
      },
    };
  } catch {
    return { totalXp: 0, stats: { ...DEFAULT_STATE.stats } };
  }
}

function saveProgressionState(state: ProgressionState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage optional
  }
  emit(state);
}

export function mergeCloudTotalXp(cloudXpRaw: unknown): number {
  const cloudXp = sanitizeTotalXp(cloudXpRaw);
  const current = getProgressionState();
  const merged = Math.max(current.totalXp, cloudXp);
  if (merged !== current.totalXp) {
    saveProgressionState({ ...current, totalXp: merged });
  }
  return merged;
}

export interface XpAwardResult {
  addedXp: number;
  reason: string;
  oldLevel: number;
  newLevel: number;
  leveledUp: boolean;
  cashBonus: number;
  progress: LevelProgress;
}

export function awardXp(
  amount: number,
  reason: string,
  statPatch?: Partial<ProgressionStats>
): XpAwardResult {
  const baseAdd = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
  const passActive = baseAdd > 0 && isGamePassActiveLocally();
  const cleanAdd = passActive ? baseAdd * 2 : baseAdd;
  const finalReason = passActive ? `${reason} · 2x PASS` : reason;
  const current = getProgressionState();
  const oldProgress = getLevelProgress(current.totalXp);
  const nextTotalXp = sanitizeTotalXp(current.totalXp + cleanAdd);
  const nextStats: ProgressionStats = {
    kills: current.stats.kills + (statPatch?.kills ?? 0),
    headshots: current.stats.headshots + (statPatch?.headshots ?? 0),
    matchesPlayed: current.stats.matchesPlayed + (statPatch?.matchesPlayed ?? 0),
    wins: current.stats.wins + (statPatch?.wins ?? 0),
  };
  const nextState: ProgressionState = {
    totalXp: nextTotalXp,
    stats: nextStats,
  };
  const newProgress = getLevelProgress(nextTotalXp);

  let cashBonus = 0;
  if (newProgress.level > oldProgress.level) {
    for (let lv = oldProgress.level + 1; lv <= newProgress.level; lv++) {
      cashBonus += Math.min(5000, lv * 250);
    }
    setPlayerCash(getPlayerCash() + cashBonus);
  }

  saveProgressionState(nextState);
  return {
    addedXp: cleanAdd,
    reason: finalReason,
    oldLevel: oldProgress.level,
    newLevel: newProgress.level,
    leveledUp: newProgress.level > oldProgress.level,
    cashBonus,
    progress: newProgress,
  };
}
