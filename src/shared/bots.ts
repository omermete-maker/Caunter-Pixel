import { BotDifficulty } from './types.ts';

export interface BotDifficultyProfile {
  id: BotDifficulty;
  label: string;
  shortLabel: string;
  desc: string;
  colorClass: string;
  accentHex: string;
  speed: number;
  turnRate: number;
  sightRange: number;
  fireIntervalMult: number;
  damageMult: number;
  baseInaccuracy: number;
  distInaccuracy: number;
  aimErrorAngle: number;
  burstPauseChance: number;
  burstPauseMin: number;
  burstPauseMax: number;
  headAimChance: number;
  crouchPeekChance: number;
  armor: number;
  strafeMult: number;
  strafeSwitchMin: number;
  strafeSwitchMax: number;
}

export const BOT_DIFFICULTY_ORDER: BotDifficulty[] = ['easy', 'normal', 'hard', 'expert'];

export const BOT_DIFFICULTY_PROFILES: Record<BotDifficulty, BotDifficultyProfile> = {
  easy: {
    id: 'easy',
    label: 'Acemi',
    shortLabel: 'Acemi',
    desc: 'Yavaş tepki, geniş dağılma',
    colorClass: 'text-emerald-300',
    accentHex: '#34d399',
    speed: 3.55,
    turnRate: 3.2,
    sightRange: 44,
    fireIntervalMult: 3.1,
    damageMult: 0.24,
    baseInaccuracy: 0.125,
    distInaccuracy: 0.095,
    aimErrorAngle: 0.34,
    burstPauseChance: 0.28,
    burstPauseMin: 0.85,
    burstPauseMax: 1.45,
    headAimChance: 0.03,
    crouchPeekChance: 0.05,
    armor: 30,
    strafeMult: 0.55,
    strafeSwitchMin: 1.2,
    strafeSwitchMax: 2.3,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    shortLabel: 'Normal',
    desc: 'Dengeli refleks ve nişan',
    colorClass: 'text-sky-300',
    accentHex: '#38bdf8',
    speed: 4.35,
    turnRate: 5.2,
    sightRange: 58,
    fireIntervalMult: 2.1,
    damageMult: 0.38,
    baseInaccuracy: 0.072,
    distInaccuracy: 0.055,
    aimErrorAngle: 0.24,
    burstPauseChance: 0.16,
    burstPauseMin: 0.55,
    burstPauseMax: 0.95,
    headAimChance: 0.12,
    crouchPeekChance: 0.12,
    armor: 60,
    strafeMult: 0.78,
    strafeSwitchMin: 0.8,
    strafeSwitchMax: 1.6,
  },
  hard: {
    id: 'hard',
    label: 'Zor',
    shortLabel: 'Zor',
    desc: 'Hızlı dönüş, seri ateş',
    colorClass: 'text-amber-300',
    accentHex: '#fbbf24',
    speed: 5.05,
    turnRate: 7.4,
    sightRange: 72,
    fireIntervalMult: 1.48,
    damageMult: 0.56,
    baseInaccuracy: 0.042,
    distInaccuracy: 0.034,
    aimErrorAngle: 0.17,
    burstPauseChance: 0.1,
    burstPauseMin: 0.32,
    burstPauseMax: 0.62,
    headAimChance: 0.28,
    crouchPeekChance: 0.24,
    armor: 85,
    strafeMult: 0.92,
    strafeSwitchMin: 0.55,
    strafeSwitchMax: 1.25,
  },
  expert: {
    id: 'expert',
    label: 'Uzman',
    shortLabel: 'Uzman',
    desc: 'Keskin kafa vuruşu, agresif baskı',
    colorClass: 'text-red-300',
    accentHex: '#f87171',
    speed: 5.65,
    turnRate: 10.5,
    sightRange: 86,
    fireIntervalMult: 1.12,
    damageMult: 0.76,
    baseInaccuracy: 0.021,
    distInaccuracy: 0.02,
    aimErrorAngle: 0.11,
    burstPauseChance: 0.06,
    burstPauseMin: 0.18,
    burstPauseMax: 0.38,
    headAimChance: 0.48,
    crouchPeekChance: 0.34,
    armor: 100,
    strafeMult: 1.0,
    strafeSwitchMin: 0.4,
    strafeSwitchMax: 0.95,
  },
};

export function sanitizeBotDifficulty(raw: unknown): BotDifficulty {
  if (raw === 'easy' || raw === 'normal' || raw === 'hard' || raw === 'expert') {
    return raw;
  }
  return 'normal';
}
