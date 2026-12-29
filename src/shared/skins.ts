import { WeaponId } from './types.ts';

export type SkinRarity = 'mil_spec' | 'restricted' | 'classified' | 'covert';

export type SkinPattern =
  | 'solid'
  | 'camo'
  | 'carbon'
  | 'neon'
  | 'gold'
  | 'galaxy'
  | 'magma'
  | 'tiger'
  | 'fade'
  | 'damascus'
  | 'arctic'
  | 'hex'
  | 'asiimov'
  | 'marble'
  | 'dragon';

export interface WeaponSkinDef {
  id: string;
  name: string;
  weaponId: WeaponId;
  rarity: SkinRarity;
  colorPrimary: string;
  colorSecondary: string;
  accentColor: string;
  pattern: SkinPattern;
  wear: number; // 0.01 (Factory New) to 0.50 (Battle-Scarred)
  exclusive?: 'gamepass';
}

export interface CaseDef {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  color: string;
  iconType: 'military' | 'elite' | 'legendary' | 'cyber' | 'royal';
  dropWeights: Record<SkinRarity, number>;
  possibleSkins: WeaponSkinDef[];
}

export const PATTERN_LABELS: Record<SkinPattern, string> = {
  solid: 'Mat',
  camo: 'Kamuflaj',
  carbon: 'Karbon',
  neon: 'Neon',
  gold: 'Altın',
  galaxy: 'Galaksi',
  magma: 'Magma',
  tiger: 'Kaplan',
  fade: 'Renk Geçişi',
  damascus: 'Şam Çeliği',
  arctic: 'Buzul',
  hex: 'Altıgen',
  asiimov: 'Fütüristik',
  marble: 'Mermer',
  dragon: 'Ejderha Pulu',
};

export const DUPLICATE_REFUND: Record<SkinRarity, number> = {
  mil_spec: 60,
  restricted: 160,
  classified: 400,
  covert: 1100,
};

export const SKIN_RARITIES: Record<
  SkinRarity,
  { label: string; short: string; color: string; hex: string; bg: string; border: string; glow: string; dropRate: number }
> = {
  mil_spec: {
    label: 'Standart (Mil-Spec)',
    short: 'Standart',
    color: 'text-sky-400',
    hex: '#38bdf8',
    bg: 'bg-sky-500/12',
    border: 'border-sky-500/40',
    glow: 'shadow-sky-500/25',
    dropRate: 0.65,
  },
  restricted: {
    label: 'Seçkin (Restricted)',
    short: 'Seçkin',
    color: 'text-purple-400',
    hex: '#c084fc',
    bg: 'bg-purple-500/12',
    border: 'border-purple-500/45',
    glow: 'shadow-purple-500/30',
    dropRate: 0.22,
  },
  classified: {
    label: 'Gizli (Classified)',
    short: 'Gizli',
    color: 'text-pink-400',
    hex: '#f472b6',
    bg: 'bg-pink-500/14',
    border: 'border-pink-500/50',
    glow: 'shadow-pink-500/35',
    dropRate: 0.10,
  },
  covert: {
    label: 'Efsanevi (Covert)',
    short: 'Efsanevi',
    color: 'text-amber-400',
    hex: '#fbbf24',
    bg: 'bg-amber-500/18',
    border: 'border-amber-400/65',
    glow: 'shadow-amber-400/45',
    dropRate: 0.03,
  },
};

export function getSkinSwatchCss(skin: WeaponSkinDef): {
  backgroundColor: string;
  backgroundImage: string;
  backgroundSize?: string;
} {
  const { colorPrimary: p, colorSecondary: s, accentColor: a, pattern } = skin;
  switch (pattern) {
    case 'fade':
      return {
        backgroundColor: p,
        backgroundImage: `linear-gradient(125deg, ${p} 0%, ${s} 48%, ${a} 100%)`,
      };
    case 'tiger':
      return {
        backgroundColor: p,
        backgroundImage: `repeating-linear-gradient(115deg, ${p} 0px, ${p} 9px, ${s} 9px, ${s} 13px, ${a} 13px, ${a} 15px)`,
      };
    case 'carbon':
      return {
        backgroundColor: s,
        backgroundImage: `repeating-linear-gradient(45deg, ${p} 0px, ${p} 4px, ${s} 4px, ${s} 8px), linear-gradient(135deg, transparent 70%, ${a}55 100%)`,
        backgroundSize: '10px 10px, 100% 100%',
      };
    case 'neon':
      return {
        backgroundColor: p,
        backgroundImage: `repeating-linear-gradient(135deg, transparent 0px, transparent 10px, ${a}aa 10px, ${a}aa 12px), linear-gradient(160deg, ${p}, ${s})`,
      };
    case 'hex':
      return {
        backgroundColor: p,
        backgroundImage: `radial-gradient(circle at 25% 25%, ${a}55 0%, transparent 45%), radial-gradient(circle at 75% 75%, ${a}40 0%, transparent 45%), linear-gradient(135deg, ${p}, ${s})`,
      };
    case 'asiimov':
      return {
        backgroundColor: p,
        backgroundImage: `linear-gradient(125deg, ${p} 0%, ${p} 42%, ${s} 42%, ${s} 58%, ${a} 58%, ${a} 72%, ${p} 72%, ${p} 100%)`,
      };
    case 'gold':
      return {
        backgroundColor: s,
        backgroundImage: `linear-gradient(135deg, ${p} 0%, ${a} 36%, ${s} 60%, ${a} 100%)`,
      };
    case 'damascus':
      return {
        backgroundColor: s,
        backgroundImage: `repeating-linear-gradient(160deg, ${p} 0px, ${a} 5px, ${s} 10px, ${p} 15px)`,
      };
    case 'galaxy':
      return {
        backgroundColor: s,
        backgroundImage: `radial-gradient(circle at 30% 35%, ${a} 0%, ${p} 48%, ${s} 100%)`,
      };
    case 'magma':
      return {
        backgroundColor: p,
        backgroundImage: `linear-gradient(140deg, ${p} 15%, ${a} 48%, ${s} 66%, ${a} 88%)`,
      };
    case 'arctic':
      return {
        backgroundColor: p,
        backgroundImage: `linear-gradient(125deg, ${p} 0%, ${p} 36%, ${s} 36%, ${s} 62%, ${a} 62%, ${a} 78%, ${p} 78%)`,
      };
    case 'marble':
      return {
        backgroundColor: p,
        backgroundImage: `radial-gradient(circle at 20% 80%, ${a} 0%, transparent 55%), radial-gradient(circle at 80% 20%, ${s} 0%, transparent 60%), linear-gradient(120deg, ${p}, ${s})`,
      };
    case 'dragon':
      return {
        backgroundColor: p,
        backgroundImage: `radial-gradient(circle at 50% 100%, ${a}66 0%, transparent 55%), repeating-radial-gradient(circle at 50% 0%, ${p} 0px, ${p} 6px, ${s} 6px, ${s} 10px)`,
      };
    case 'camo':
      return {
        backgroundColor: p,
        backgroundImage: `radial-gradient(ellipse at 25% 30%, ${s} 0%, transparent 55%), radial-gradient(ellipse at 75% 70%, ${a}88 0%, transparent 50%), linear-gradient(135deg, ${p}, ${s})`,
      };
    default:
      return {
        backgroundColor: p,
        backgroundImage: `linear-gradient(135deg, ${p} 0%, ${s} 62%, ${a}66 100%)`,
      };
  }
}

export type SkinKillGlyph =
  | 'flame'
  | 'zap'
  | 'sparkles'
  | 'crown'
  | 'snowflake'
  | 'skull'
  | 'crosshair'
  | 'gem'
  | 'star';

export interface SkinEffectTheme {
  muzzleHex: number;
  coreHex: number;
  tracerHex: number;
  smokeHex: number;
  sparkHex: number;
  killBadgeHex: string;
  killBadgeLabel: string;
  iconGlyph: SkinKillGlyph;
  vivid: boolean;
}

function hexStrToNum(hex: string, fallback: number): number {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return Number.isFinite(n) ? n : fallback;
}

export function getSkinEffectTheme(skin: WeaponSkinDef | null | undefined): SkinEffectTheme | null {
  if (!skin) return null;
  const accentNum = hexStrToNum(skin.accentColor, 0xffa838);
  const secondaryNum = hexStrToNum(skin.colorSecondary, 0xffd188);

  switch (skin.pattern) {
    case 'magma':
      return {
        muzzleHex: 0xff5a1f,
        coreHex: 0xffe4b5,
        tracerHex: 0xff6b2b,
        smokeHex: 0x7c2d12,
        sparkHex: 0xf97316,
        killBadgeHex: '#f97316',
        killBadgeLabel: 'Alev',
        iconGlyph: 'flame',
        vivid: true,
      };
    case 'neon':
      return {
        muzzleHex: accentNum,
        coreHex: 0xe0f2fe,
        tracerHex: accentNum,
        smokeHex: accentNum,
        sparkHex: accentNum,
        killBadgeHex: skin.accentColor,
        killBadgeLabel: 'Neon',
        iconGlyph: 'zap',
        vivid: true,
      };
    case 'gold':
      return {
        muzzleHex: 0xffd54f,
        coreHex: 0xfffde7,
        tracerHex: 0xfacc15,
        smokeHex: 0xfde68a,
        sparkHex: 0xfef08a,
        killBadgeHex: '#facc15',
        killBadgeLabel: 'Altın',
        iconGlyph: 'crown',
        vivid: true,
      };
    case 'galaxy':
      return {
        muzzleHex: accentNum,
        coreHex: 0xf3e8ff,
        tracerHex: accentNum,
        smokeHex: 0x6d28d9,
        sparkHex: 0xe879f9,
        killBadgeHex: skin.accentColor,
        killBadgeLabel: 'Galaksi',
        iconGlyph: 'sparkles',
        vivid: true,
      };
    case 'dragon':
      return {
        muzzleHex: 0xff7043,
        coreHex: 0xfff3c4,
        tracerHex: accentNum,
        smokeHex: 0x991b1b,
        sparkHex: 0xfbbf24,
        killBadgeHex: '#f59e0b',
        killBadgeLabel: 'Ejderha',
        iconGlyph: 'flame',
        vivid: true,
      };
    case 'fade':
      return {
        muzzleHex: secondaryNum,
        coreHex: 0xffffff,
        tracerHex: accentNum,
        smokeHex: secondaryNum,
        sparkHex: accentNum,
        killBadgeHex: skin.colorSecondary,
        killBadgeLabel: 'Prizma',
        iconGlyph: 'star',
        vivid: true,
      };
    case 'arctic':
      return {
        muzzleHex: 0x7dd3fc,
        coreHex: 0xf0f9ff,
        tracerHex: 0x38bdf8,
        smokeHex: 0xe0f2fe,
        sparkHex: 0xbae6fd,
        killBadgeHex: '#38bdf8',
        killBadgeLabel: 'Buzul',
        iconGlyph: 'snowflake',
        vivid: true,
      };
    case 'marble':
      return {
        muzzleHex: accentNum,
        coreHex: 0xfdf2f8,
        tracerHex: accentNum,
        smokeHex: secondaryNum,
        sparkHex: accentNum,
        killBadgeHex: skin.accentColor,
        killBadgeLabel: 'Mermer',
        iconGlyph: 'gem',
        vivid: true,
      };
    case 'damascus':
      return {
        muzzleHex: accentNum,
        coreHex: 0xf1f5f9,
        tracerHex: accentNum,
        smokeHex: 0x94a3b8,
        sparkHex: accentNum,
        killBadgeHex: skin.accentColor,
        killBadgeLabel: 'Şam Çeliği',
        iconGlyph: 'gem',
        vivid: false,
      };
    case 'asiimov':
      return {
        muzzleHex: accentNum,
        coreHex: 0xffffff,
        tracerHex: accentNum,
        smokeHex: 0xe2e8f0,
        sparkHex: accentNum,
        killBadgeHex: skin.accentColor,
        killBadgeLabel: 'Vektör',
        iconGlyph: 'crosshair',
        vivid: true,
      };
    case 'hex':
      return {
        muzzleHex: accentNum,
        coreHex: 0xffffff,
        tracerHex: accentNum,
        smokeHex: accentNum,
        sparkHex: accentNum,
        killBadgeHex: skin.accentColor,
        killBadgeLabel: 'Petek',
        iconGlyph: 'zap',
        vivid: true,
      };
    case 'tiger':
      return {
        muzzleHex: accentNum,
        coreHex: 0xfffbeb,
        tracerHex: accentNum,
        smokeHex: 0x9a3412,
        sparkHex: 0xfbbf24,
        killBadgeHex: skin.accentColor,
        killBadgeLabel: 'Kaplan',
        iconGlyph: 'skull',
        vivid: true,
      };
    case 'carbon':
      return {
        muzzleHex: 0xffb35c,
        coreHex: 0xfff5d4,
        tracerHex: accentNum,
        smokeHex: 0x64748b,
        sparkHex: accentNum,
        killBadgeHex: skin.accentColor,
        killBadgeLabel: 'Karbon',
        iconGlyph: 'crosshair',
        vivid: false,
      };
    case 'camo':
      return {
        muzzleHex: 0xffc86b,
        coreHex: 0xfff5d4,
        tracerHex: accentNum,
        smokeHex: 0xa8a29e,
        sparkHex: accentNum,
        killBadgeHex: skin.accentColor,
        killBadgeLabel: 'Taktik',
        iconGlyph: 'skull',
        vivid: false,
      };
    default:
      return {
        muzzleHex: 0xffa838,
        coreHex: 0xfff5d4,
        tracerHex: accentNum,
        smokeHex: 0xd8dde5,
        sparkHex: accentNum,
        killBadgeHex: skin.accentColor,
        killBadgeLabel: 'Özel',
        iconGlyph: 'skull',
        vivid: false,
      };
  }
}

export const ALL_SKINS: WeaponSkinDef[] = [
  // ==================== AK-47M ====================
  { id: 'ak47_carbon', name: 'Karbon Lif', weaponId: 'ak47', rarity: 'mil_spec', colorPrimary: '#222730', colorSecondary: '#111418', accentColor: '#4f46e5', pattern: 'carbon', wear: 0.05 },
  { id: 'ak47_urban', name: 'Urban Kamuflaj', weaponId: 'ak47', rarity: 'mil_spec', colorPrimary: '#64748b', colorSecondary: '#334155', accentColor: '#94a3b8', pattern: 'camo', wear: 0.12 },
  { id: 'ak47_arctic', name: 'Buzul Çizgisi', weaponId: 'ak47', rarity: 'mil_spec', colorPrimary: '#dbeafe', colorSecondary: '#475569', accentColor: '#38bdf8', pattern: 'arctic', wear: 0.09 },
  { id: 'ak47_neon', name: 'Neon Izgara', weaponId: 'ak47', rarity: 'restricted', colorPrimary: '#0f172a', colorSecondary: '#1e293b', accentColor: '#38bdf8', pattern: 'neon', wear: 0.08 },
  { id: 'ak47_tiger', name: 'Kızıl Kaplan', weaponId: 'ak47', rarity: 'restricted', colorPrimary: '#b91c1c', colorSecondary: '#18181b', accentColor: '#f97316', pattern: 'tiger', wear: 0.06 },
  { id: 'ak47_asiimov', name: 'Vektör-X', weaponId: 'ak47', rarity: 'classified', colorPrimary: '#f1f5f9', colorSecondary: '#0f172a', accentColor: '#f97316', pattern: 'asiimov', wear: 0.04 },
  { id: 'ak47_magma', name: 'Magma Çatlağı', weaponId: 'ak47', rarity: 'classified', colorPrimary: '#1c1010', colorSecondary: '#451a03', accentColor: '#f97316', pattern: 'magma', wear: 0.04 },
  { id: 'ak47_fade', name: 'Gün Batımı Geçişi', weaponId: 'ak47', rarity: 'covert', colorPrimary: '#facc15', colorSecondary: '#ec4899', accentColor: '#6366f1', pattern: 'fade', wear: 0.02 },
  { id: 'ak47_gold', name: 'Altın İmparator', weaponId: 'ak47', rarity: 'covert', colorPrimary: '#78350f', colorSecondary: '#b45309', accentColor: '#fde047', pattern: 'gold', wear: 0.01 },
  { id: 'ak47_pass_imperial', name: 'İmparatorluk (PASS)', weaponId: 'ak47', rarity: 'covert', colorPrimary: '#1e1b4b', colorSecondary: '#78350f', accentColor: '#facc15', pattern: 'gold', wear: 0.01, exclusive: 'gamepass' },

  // ==================== M4A1-S ====================
  { id: 'm4_night', name: 'Gece Operasyonu', weaponId: 'm4a1s', rarity: 'mil_spec', colorPrimary: '#1e293b', colorSecondary: '#0f172a', accentColor: '#64748b', pattern: 'solid', wear: 0.06 },
  { id: 'm4_desert', name: 'Çöl Fırtınası', weaponId: 'm4a1s', rarity: 'mil_spec', colorPrimary: '#78350f', colorSecondary: '#92400e', accentColor: '#d97706', pattern: 'camo', wear: 0.15 },
  { id: 'm4_hex', name: 'Taktik Altıgen', weaponId: 'm4a1s', rarity: 'mil_spec', colorPrimary: '#1f2937', colorSecondary: '#111827', accentColor: '#10b981', pattern: 'hex', wear: 0.08 },
  { id: 'm4_acid', name: 'Asit Yağmuru', weaponId: 'm4a1s', rarity: 'restricted', colorPrimary: '#064e3b', colorSecondary: '#022c22', accentColor: '#34d399', pattern: 'neon', wear: 0.07 },
  { id: 'm4_damascus', name: 'Mavi Şam Çeliği', weaponId: 'm4a1s', rarity: 'restricted', colorPrimary: '#1e3a5f', colorSecondary: '#0f172a', accentColor: '#93c5fd', pattern: 'damascus', wear: 0.05 },
  { id: 'm4_galaxy', name: 'Sonsuz Galaksi', weaponId: 'm4a1s', rarity: 'classified', colorPrimary: '#311052', colorSecondary: '#1e1b4b', accentColor: '#a855f7', pattern: 'galaxy', wear: 0.03 },
  { id: 'm4_marble', name: 'Kraliyet Mermeri', weaponId: 'm4a1s', rarity: 'classified', colorPrimary: '#0f172a', colorSecondary: '#0284c7', accentColor: '#f43f5e', pattern: 'marble', wear: 0.03 },
  { id: 'm4_dragon', name: 'Ejderha Nefesi', weaponId: 'm4a1s', rarity: 'covert', colorPrimary: '#581c87', colorSecondary: '#7f1d1d', accentColor: '#ef4444', pattern: 'magma', wear: 0.02 },
  { id: 'm4_printstream', name: 'Buz Prizması', weaponId: 'm4a1s', rarity: 'covert', colorPrimary: '#f8fafc', colorSecondary: '#0f172a', accentColor: '#38bdf8', pattern: 'asiimov', wear: 0.01 },
  { id: 'm4_pass_obsidian', name: 'Obsidyen Elit (PASS)', weaponId: 'm4a1s', rarity: 'covert', colorPrimary: '#090d16', colorSecondary: '#312e81', accentColor: '#fbbf24', pattern: 'galaxy', wear: 0.01, exclusive: 'gamepass' },

  // ==================== SCAR-H ====================
  { id: 'scar_dune', name: 'Kumul Avcısı', weaponId: 'scar_h', rarity: 'mil_spec', colorPrimary: '#a16207', colorSecondary: '#713f12', accentColor: '#fde68a', pattern: 'camo', wear: 0.14 },
  { id: 'scar_slate', name: 'Çelik Zırh', weaponId: 'scar_h', rarity: 'mil_spec', colorPrimary: '#334155', colorSecondary: '#1e293b', accentColor: '#cbd5e1', pattern: 'carbon', wear: 0.09 },
  { id: 'scar_hex_amber', name: 'Kehribar Petek', weaponId: 'scar_h', rarity: 'restricted', colorPrimary: '#1c1917', colorSecondary: '#451a03', accentColor: '#f59e0b', pattern: 'hex', wear: 0.06 },
  { id: 'scar_tiger', name: 'Altın Kaplan', weaponId: 'scar_h', rarity: 'restricted', colorPrimary: '#d97706', colorSecondary: '#18181b', accentColor: '#fef08a', pattern: 'tiger', wear: 0.05 },
  { id: 'scar_cyrex', name: 'Kızıl Protokol', weaponId: 'scar_h', rarity: 'classified', colorPrimary: '#f8fafc', colorSecondary: '#111827', accentColor: '#ef4444', pattern: 'asiimov', wear: 0.04 },
  { id: 'scar_dragon_scale', name: 'Zümrüt Ejder', weaponId: 'scar_h', rarity: 'covert', colorPrimary: '#064e3b', colorSecondary: '#022c22', accentColor: '#fbbf24', pattern: 'dragon', wear: 0.02 },

  // ==================== FAMAS ====================
  { id: 'famas_olive', name: 'Yeşil Siper', weaponId: 'famas', rarity: 'mil_spec', colorPrimary: '#3f6212', colorSecondary: '#1a2e05', accentColor: '#84cc16', pattern: 'camo', wear: 0.12 },
  { id: 'famas_arctic', name: 'Kutup Rüzgarı', weaponId: 'famas', rarity: 'mil_spec', colorPrimary: '#e2e8f0', colorSecondary: '#64748b', accentColor: '#0ea5e9', pattern: 'arctic', wear: 0.08 },
  { id: 'famas_neon_rose', name: 'Pembe Şimşek', weaponId: 'famas', rarity: 'restricted', colorPrimary: '#1e1b4b', colorSecondary: '#312e81', accentColor: '#f472b6', pattern: 'neon', wear: 0.05 },
  { id: 'famas_damascus', name: 'Gümüş Şam', weaponId: 'famas', rarity: 'restricted', colorPrimary: '#475569', colorSecondary: '#1e293b', accentColor: '#e2e8f0', pattern: 'damascus', wear: 0.06 },
  { id: 'famas_fade', name: 'Kuzey Işığı', weaponId: 'famas', rarity: 'classified', colorPrimary: '#22d3ee', colorSecondary: '#818cf8', accentColor: '#e879f9', pattern: 'fade', wear: 0.03 },
  { id: 'famas_crimson_dragon', name: 'Ateş Ejderi', weaponId: 'famas', rarity: 'covert', colorPrimary: '#7f1d1d', colorSecondary: '#1c1010', accentColor: '#fb923c', pattern: 'dragon', wear: 0.02 },

  // ==================== MP9 ====================
  { id: 'mp9_steel', name: 'Mat Çelik', weaponId: 'mp9', rarity: 'mil_spec', colorPrimary: '#334155', colorSecondary: '#1e293b', accentColor: '#94a3b8', pattern: 'carbon', wear: 0.09 },
  { id: 'mp9_sand', name: 'Kızıl Kum', weaponId: 'mp9', rarity: 'mil_spec', colorPrimary: '#9a3412', colorSecondary: '#431407', accentColor: '#fdba74', pattern: 'camo', wear: 0.12 },
  { id: 'mp9_pulse', name: 'Neon Nabız', weaponId: 'mp9', rarity: 'restricted', colorPrimary: '#18181b', colorSecondary: '#27272a', accentColor: '#ec4899', pattern: 'neon', wear: 0.06 },
  { id: 'mp9_hex_ice', name: 'Kriyo Petek', weaponId: 'mp9', rarity: 'restricted', colorPrimary: '#082f49', colorSecondary: '#0c4a6e', accentColor: '#38bdf8', pattern: 'hex', wear: 0.05 },
  { id: 'mp9_titanium', name: 'Titanyum Alaşım', weaponId: 'mp9', rarity: 'classified', colorPrimary: '#0284c7', colorSecondary: '#0369a1', accentColor: '#38bdf8', pattern: 'galaxy', wear: 0.02 },
  { id: 'mp9_tiger', name: 'Siber Kaplan', weaponId: 'mp9', rarity: 'classified', colorPrimary: '#06b6d4', colorSecondary: '#0f172a', accentColor: '#f472b6', pattern: 'tiger', wear: 0.04 },
  { id: 'mp9_fade', name: 'Prizma Geçişi', weaponId: 'mp9', rarity: 'covert', colorPrimary: '#38bdf8', colorSecondary: '#a855f7', accentColor: '#fde047', pattern: 'fade', wear: 0.01 },

  // ==================== P90 ====================
  { id: 'p90_cobalt', name: 'Kobalt Gövde', weaponId: 'p90', rarity: 'mil_spec', colorPrimary: '#1e3a8a', colorSecondary: '#172554', accentColor: '#60a5fa', pattern: 'solid', wear: 0.09 },
  { id: 'p90_arctic', name: 'Buz P90', weaponId: 'p90', rarity: 'mil_spec', colorPrimary: '#f1f5f9', colorSecondary: '#334155', accentColor: '#7dd3fc', pattern: 'arctic', wear: 0.08 },
  { id: 'p90_hex_neon', name: 'Zehirli Petek', weaponId: 'p90', rarity: 'restricted', colorPrimary: '#052e16', colorSecondary: '#14532d', accentColor: '#4ade80', pattern: 'hex', wear: 0.06 },
  { id: 'p90_asiimov', name: 'Hiper Şerit', weaponId: 'p90', rarity: 'classified', colorPrimary: '#f8fafc', colorSecondary: '#1e293b', accentColor: '#fb923c', pattern: 'asiimov', wear: 0.04 },
  { id: 'p90_marble', name: 'Nebula Mermer', weaponId: 'p90', rarity: 'classified', colorPrimary: '#3b0764', colorSecondary: '#1d4ed8', accentColor: '#f43f5e', pattern: 'marble', wear: 0.03 },
  { id: 'p90_gold', name: 'Firavun Altını', weaponId: 'p90', rarity: 'covert', colorPrimary: '#713f12', colorSecondary: '#ca8a04', accentColor: '#fef08a', pattern: 'gold', wear: 0.01 },

  // ==================== VECTOR ====================
  { id: 'vec_stealth', name: 'Gölge Karbon', weaponId: 'vector', rarity: 'mil_spec', colorPrimary: '#18181b', colorSecondary: '#09090b', accentColor: '#a1a1aa', pattern: 'carbon', wear: 0.07 },
  { id: 'vec_tiger', name: 'Çöl Kaplanı', weaponId: 'vector', rarity: 'mil_spec', colorPrimary: '#ca8a04', colorSecondary: '#292524', accentColor: '#fef08a', pattern: 'tiger', wear: 0.1 },
  { id: 'vec_cyber', name: 'Elektro Şok', weaponId: 'vector', rarity: 'restricted', colorPrimary: '#0f172a', colorSecondary: '#083344', accentColor: '#22d3ee', pattern: 'neon', wear: 0.05 },
  { id: 'vec_asiimov', name: 'Kıyamet Beyazı', weaponId: 'vector', rarity: 'classified', colorPrimary: '#e2e8f0', colorSecondary: '#020617', accentColor: '#06b6d4', pattern: 'asiimov', wear: 0.03 },
  { id: 'vec_magma', name: 'Lav Akışı', weaponId: 'vector', rarity: 'classified', colorPrimary: '#1c1010', colorSecondary: '#7c2d12', accentColor: '#facc15', pattern: 'magma', wear: 0.04 },
  { id: 'vec_fade', name: 'Neon Şafak', weaponId: 'vector', rarity: 'covert', colorPrimary: '#fb7185', colorSecondary: '#c084fc', accentColor: '#2dd4bf', pattern: 'fade', wear: 0.01 },

  // ==================== AWP ====================
  { id: 'awp_forest', name: 'Orman Avcısı', weaponId: 'awp', rarity: 'mil_spec', colorPrimary: '#14532d', colorSecondary: '#065f46', accentColor: '#22c55e', pattern: 'camo', wear: 0.1 },
  { id: 'awp_arctic', name: 'Beyaz Panter', weaponId: 'awp', rarity: 'mil_spec', colorPrimary: '#f1f5f9', colorSecondary: '#475569', accentColor: '#94a3b8', pattern: 'arctic', wear: 0.08 },
  { id: 'awp_cyber', name: 'Siber Punk', weaponId: 'awp', rarity: 'restricted', colorPrimary: '#090d16', colorSecondary: '#111827', accentColor: '#06b6d4', pattern: 'neon', wear: 0.05 },
  { id: 'awp_damascus', name: 'Buzul Şamı', weaponId: 'awp', rarity: 'restricted', colorPrimary: '#334155', colorSecondary: '#0f172a', accentColor: '#bae6fd', pattern: 'damascus', wear: 0.04 },
  { id: 'awp_blood', name: 'Kan Kırmızı', weaponId: 'awp', rarity: 'classified', colorPrimary: '#450a0a', colorSecondary: '#7f1d1d', accentColor: '#dc2626', pattern: 'solid', wear: 0.04 },
  { id: 'awp_asiimov', name: 'Kozmik Nişancı', weaponId: 'awp', rarity: 'classified', colorPrimary: '#f8fafc', colorSecondary: '#09090b', accentColor: '#ea580c', pattern: 'asiimov', wear: 0.03 },
  { id: 'awp_marble', name: 'Okyanus Mermeri', weaponId: 'awp', rarity: 'covert', colorPrimary: '#0c4a6e', colorSecondary: '#4c1d95', accentColor: '#22d3ee', pattern: 'marble', wear: 0.02 },
  { id: 'awp_dragon_lore', name: 'Ejderha Efsanesi', weaponId: 'awp', rarity: 'covert', colorPrimary: '#78350f', colorSecondary: '#b45309', accentColor: '#f59e0b', pattern: 'gold', wear: 0.01 },
  { id: 'awp_pass_royal', name: 'Kraliyet Zırhı (PASS)', weaponId: 'awp', rarity: 'covert', colorPrimary: '#450a0a', colorSecondary: '#b45309', accentColor: '#fde047', pattern: 'magma', wear: 0.01, exclusive: 'gamepass' },

  // ==================== BARRETT ====================
  { id: 'barrett_olive', name: 'Komando Yeşili', weaponId: 'barrett', rarity: 'mil_spec', colorPrimary: '#365314', colorSecondary: '#1a2e05', accentColor: '#a3e635', pattern: 'camo', wear: 0.13 },
  { id: 'barrett_carbon', name: 'Ağır Karbon', weaponId: 'barrett', rarity: 'mil_spec', colorPrimary: '#1f2937', colorSecondary: '#030712', accentColor: '#f59e0b', pattern: 'carbon', wear: 0.07 },
  { id: 'barrett_tiger', name: 'Bozkır Kaplanı', weaponId: 'barrett', rarity: 'restricted', colorPrimary: '#78350f', colorSecondary: '#0c0a09', accentColor: '#f59e0b', pattern: 'tiger', wear: 0.06 },
  { id: 'barrett_hex', name: 'Zırhlı Petek', weaponId: 'barrett', rarity: 'restricted', colorPrimary: '#1e293b', colorSecondary: '#0f172a', accentColor: '#f43f5e', pattern: 'hex', wear: 0.05 },
  { id: 'barrett_magma', name: 'Volkanik Top', weaponId: 'barrett', rarity: 'classified', colorPrimary: '#180c0c', colorSecondary: '#7f1d1d', accentColor: '#fb923c', pattern: 'magma', wear: 0.03 },
  { id: 'barrett_dragon', name: 'Titan Ejderhası', weaponId: 'barrett', rarity: 'covert', colorPrimary: '#1e1b4b', colorSecondary: '#450a0a', accentColor: '#fde047', pattern: 'dragon', wear: 0.01 },

  // ==================== SCOUT ====================
  { id: 'scout_night', name: 'Ay Işığı', weaponId: 'scout', rarity: 'mil_spec', colorPrimary: '#1e293b', colorSecondary: '#0f172a', accentColor: '#94a3b8', pattern: 'solid', wear: 0.09 },
  { id: 'scout_arctic', name: 'Kar Tilkisi', weaponId: 'scout', rarity: 'mil_spec', colorPrimary: '#e0f2fe', colorSecondary: '#334155', accentColor: '#0284c7', pattern: 'arctic', wear: 0.07 },
  { id: 'scout_neon', name: 'Lazer İz', weaponId: 'scout', rarity: 'restricted', colorPrimary: '#09090b', colorSecondary: '#18181b', accentColor: '#a3e635', pattern: 'neon', wear: 0.05 },
  { id: 'scout_damascus', name: 'Çelik Dalga', weaponId: 'scout', rarity: 'restricted', colorPrimary: '#475569', colorSecondary: '#0f172a', accentColor: '#cbd5e1', pattern: 'damascus', wear: 0.04 },
  { id: 'scout_galaxy', name: 'Kuyruklu Yıldız', weaponId: 'scout', rarity: 'classified', colorPrimary: '#1e1b4b', colorSecondary: '#090d16', accentColor: '#38bdf8', pattern: 'galaxy', wear: 0.03 },
  { id: 'scout_fade', name: 'Ufuk Çizgisi', weaponId: 'scout', rarity: 'covert', colorPrimary: '#f97316', colorSecondary: '#db2777', accentColor: '#6366f1', pattern: 'fade', wear: 0.01 },

  // ==================== MK14 ====================
  { id: 'mk14_desert', name: 'Vaha Nişancı', weaponId: 'mk14', rarity: 'mil_spec', colorPrimary: '#854d0e', colorSecondary: '#422006', accentColor: '#facc15', pattern: 'camo', wear: 0.12 },
  { id: 'mk14_carbon', name: 'Taktik Karbon', weaponId: 'mk14', rarity: 'mil_spec', colorPrimary: '#27272a', colorSecondary: '#09090b', accentColor: '#0ea5e9', pattern: 'carbon', wear: 0.08 },
  { id: 'mk14_hex', name: 'Gölge Ağı', weaponId: 'mk14', rarity: 'restricted', colorPrimary: '#111827', colorSecondary: '#1f2937', accentColor: '#818cf8', pattern: 'hex', wear: 0.05 },
  { id: 'mk14_damascus', name: 'Bronz Şam', weaponId: 'mk14', rarity: 'classified', colorPrimary: '#451a03', colorSecondary: '#1c1917', accentColor: '#fdba74', pattern: 'damascus', wear: 0.04 },
  { id: 'mk14_marble', name: 'Zümrüt Mermer', weaponId: 'mk14', rarity: 'classified', colorPrimary: '#064e3b', colorSecondary: '#0f172a', accentColor: '#34d399', pattern: 'marble', wear: 0.03 },
  { id: 'mk14_gold', name: 'Altın Şahin', weaponId: 'mk14', rarity: 'covert', colorPrimary: '#78350f', colorSecondary: '#d97706', accentColor: '#fef9c3', pattern: 'gold', wear: 0.01 },

  // ==================== M870 ====================
  { id: 'm870_rust', name: 'Demir Çekiç', weaponId: 'm870', rarity: 'mil_spec', colorPrimary: '#57534e', colorSecondary: '#292524', accentColor: '#d6d3d1', pattern: 'solid', wear: 0.16 },
  { id: 'm870_camo', name: 'Bataklık Avı', weaponId: 'm870', rarity: 'mil_spec', colorPrimary: '#3f6212', colorSecondary: '#1f2937', accentColor: '#65a30d', pattern: 'camo', wear: 0.11 },
  { id: 'm870_tiger', name: 'Alev Kaplanı', weaponId: 'm870', rarity: 'restricted', colorPrimary: '#ea580c', colorSecondary: '#1c1917', accentColor: '#fde047', pattern: 'tiger', wear: 0.06 },
  { id: 'm870_neon', name: 'Kıvılcım', weaponId: 'm870', rarity: 'restricted', colorPrimary: '#0f172a', colorSecondary: '#1e1b4b', accentColor: '#ef4444', pattern: 'neon', wear: 0.05 },
  { id: 'm870_magma', name: 'Kor Pompalı', weaponId: 'm870', rarity: 'classified', colorPrimary: '#2a0a0a', colorSecondary: '#7c2d12', accentColor: '#f97316', pattern: 'magma', wear: 0.04 },
  { id: 'm870_dragon', name: 'Kızıl Pul', weaponId: 'm870', rarity: 'covert', colorPrimary: '#450a0a', colorSecondary: '#1c1917', accentColor: '#fbbf24', pattern: 'dragon', wear: 0.02 },

  // ==================== AA12 ====================
  { id: 'aa12_slate', name: 'Endüstriyel Gri', weaponId: 'aa12', rarity: 'mil_spec', colorPrimary: '#334155', colorSecondary: '#0f172a', accentColor: '#94a3b8', pattern: 'carbon', wear: 0.1 },
  { id: 'aa12_arctic', name: 'Buz Fırtınası', weaponId: 'aa12', rarity: 'mil_spec', colorPrimary: '#e2e8f0', colorSecondary: '#475569', accentColor: '#22d3ee', pattern: 'arctic', wear: 0.08 },
  { id: 'aa12_hex', name: 'Turuncu Petek', weaponId: 'aa12', rarity: 'restricted', colorPrimary: '#18181b', colorSecondary: '#27272a', accentColor: '#f97316', pattern: 'hex', wear: 0.06 },
  { id: 'aa12_asiimov', name: 'Mecha-12', weaponId: 'aa12', rarity: 'classified', colorPrimary: '#f1f5f9', colorSecondary: '#1e293b', accentColor: '#ef4444', pattern: 'asiimov', wear: 0.04 },
  { id: 'aa12_galaxy', name: 'Karanlık Madde', weaponId: 'aa12', rarity: 'classified', colorPrimary: '#2e1065', colorSecondary: '#09090b', accentColor: '#e879f9', pattern: 'galaxy', wear: 0.03 },
  { id: 'aa12_marble', name: 'Yakut Mermer', weaponId: 'aa12', rarity: 'covert', colorPrimary: '#881337', colorSecondary: '#1e1b4b', accentColor: '#fda4af', pattern: 'marble', wear: 0.02 },

  // ==================== M249 ====================
  { id: 'm249_olive', name: 'Siper Makineli', weaponId: 'm249', rarity: 'mil_spec', colorPrimary: '#3f6212', colorSecondary: '#1a2e05', accentColor: '#a3e635', pattern: 'camo', wear: 0.14 },
  { id: 'm249_carbon', name: 'Kara Kale', weaponId: 'm249', rarity: 'mil_spec', colorPrimary: '#1f2937', colorSecondary: '#030712', accentColor: '#38bdf8', pattern: 'carbon', wear: 0.09 },
  { id: 'm249_tiger', name: 'Sarı Kaplan', weaponId: 'm249', rarity: 'restricted', colorPrimary: '#eab308', colorSecondary: '#18181b', accentColor: '#fef9c3', pattern: 'tiger', wear: 0.06 },
  { id: 'm249_damascus', name: 'Savaş Şamı', weaponId: 'm249', rarity: 'restricted', colorPrimary: '#334155', colorSecondary: '#0f172a', accentColor: '#94a3b8', pattern: 'damascus', wear: 0.05 },
  { id: 'm249_magma', name: 'Cehennem Ateşi', weaponId: 'm249', rarity: 'classified', colorPrimary: '#1c1010', colorSecondary: '#7c2d12', accentColor: '#ef4444', pattern: 'magma', wear: 0.03 },
  { id: 'm249_gold', name: 'Altın Ejderha', weaponId: 'm249', rarity: 'covert', colorPrimary: '#78350f', colorSecondary: '#b45309', accentColor: '#fde047', pattern: 'gold', wear: 0.01 },

  // ==================== P92 ====================
  { id: 'p92_stealth', name: 'Gizli Operasyon', weaponId: 'p92', rarity: 'mil_spec', colorPrimary: '#18181b', colorSecondary: '#09090b', accentColor: '#52525b', pattern: 'carbon', wear: 0.08 },
  { id: 'p92_arctic', name: 'Buzul Tabanca', weaponId: 'p92', rarity: 'mil_spec', colorPrimary: '#e2e8f0', colorSecondary: '#475569', accentColor: '#38bdf8', pattern: 'arctic', wear: 0.09 },
  { id: 'p92_neon', name: 'Siber Mavi', weaponId: 'p92', rarity: 'restricted', colorPrimary: '#0f172a', colorSecondary: '#172554', accentColor: '#38bdf8', pattern: 'neon', wear: 0.05 },
  { id: 'p92_damascus', name: 'İnce Şam', weaponId: 'p92', rarity: 'restricted', colorPrimary: '#475569', colorSecondary: '#1e293b', accentColor: '#e2e8f0', pattern: 'damascus', wear: 0.05 },
  { id: 'p92_marble', name: 'İnci Mermer', weaponId: 'p92', rarity: 'classified', colorPrimary: '#1e1b4b', colorSecondary: '#0f766e', accentColor: '#f472b6', pattern: 'marble', wear: 0.03 },
  { id: 'p92_fade', name: 'Gece Geçişi', weaponId: 'p92', rarity: 'covert', colorPrimary: '#38bdf8', colorSecondary: '#ec4899', accentColor: '#fde047', pattern: 'fade', wear: 0.01 },

  // ==================== DESERT EAGLE ====================
  { id: 'deagle_bronze', name: 'Bronz Muhafız', weaponId: 'deagle', rarity: 'mil_spec', colorPrimary: '#431407', colorSecondary: '#7c2d12', accentColor: '#ea580c', pattern: 'solid', wear: 0.11 },
  { id: 'deagle_arctic', name: 'Beyaz Kartal', weaponId: 'deagle', rarity: 'mil_spec', colorPrimary: '#f8fafc', colorSecondary: '#64748b', accentColor: '#94a3b8', pattern: 'arctic', wear: 0.07 },
  { id: 'deagle_tiger', name: 'Kral Kaplan', weaponId: 'deagle', rarity: 'restricted', colorPrimary: '#f59e0b', colorSecondary: '#1c1917', accentColor: '#fef08a', pattern: 'tiger', wear: 0.05 },
  { id: 'deagle_galaxy', name: 'Süpernova', weaponId: 'deagle', rarity: 'classified', colorPrimary: '#311052', colorSecondary: '#0f172a', accentColor: '#f472b6', pattern: 'galaxy', wear: 0.03 },
  { id: 'deagle_dragon', name: 'İmparator Pulu', weaponId: 'deagle', rarity: 'classified', colorPrimary: '#1e1b4b', colorSecondary: '#312e81', accentColor: '#facc15', pattern: 'dragon', wear: 0.02 },
  { id: 'deagle_gold', name: 'Altın Kartal', weaponId: 'deagle', rarity: 'covert', colorPrimary: '#78350f', colorSecondary: '#b45309', accentColor: '#fde047', pattern: 'gold', wear: 0.01 },
];

const NON_EXCLUSIVE = ALL_SKINS.filter((s) => !s.exclusive);

export const CASES: CaseDef[] = [
  {
    id: 'military_case',
    name: 'Askeri Kasa',
    subtitle: 'Kamuflaj, karbon ve klasik taktik desenler',
    price: 150,
    color: 'from-sky-600 to-blue-900',
    iconType: 'military',
    dropWeights: { mil_spec: 0.68, restricted: 0.25, classified: 0.06, covert: 0.01 },
    possibleSkins: NON_EXCLUSIVE.filter((s) =>
      ['solid', 'camo', 'carbon', 'arctic'].includes(s.pattern)
    ),
  },
  {
    id: 'cyber_case',
    name: 'Siber Kasa',
    subtitle: 'Neon, altıgen, fütüristik ve galaksi desenleri',
    price: 300,
    color: 'from-cyan-500 via-blue-700 to-indigo-950',
    iconType: 'cyber',
    dropWeights: { mil_spec: 0.42, restricted: 0.36, classified: 0.16, covert: 0.06 },
    possibleSkins: NON_EXCLUSIVE.filter((s) =>
      ['neon', 'hex', 'asiimov', 'galaxy', 'fade', 'carbon'].includes(s.pattern)
    ),
  },
  {
    id: 'elite_case',
    name: 'Seçkin Kasa',
    subtitle: 'Tüm silahlardan gizli ve seçkin desen koleksiyonu',
    price: 450,
    color: 'from-purple-600 to-indigo-950',
    iconType: 'elite',
    dropWeights: { mil_spec: 0.22, restricted: 0.44, classified: 0.26, covert: 0.08 },
    possibleSkins: NON_EXCLUSIVE.filter((s) =>
      s.rarity === 'restricted' || s.rarity === 'classified' || s.rarity === 'covert'
    ),
  },
  {
    id: 'royal_case',
    name: 'Kraliyet & Ejder Kasası',
    subtitle: 'Şam çeliği, ejderha pulu, kaplan ve mermer serisi',
    price: 750,
    color: 'from-rose-600 via-purple-700 to-amber-950',
    iconType: 'royal',
    dropWeights: { mil_spec: 0.05, restricted: 0.35, classified: 0.40, covert: 0.20 },
    possibleSkins: NON_EXCLUSIVE.filter((s) =>
      ['damascus', 'dragon', 'marble', 'tiger', 'gold', 'magma'].includes(s.pattern)
    ),
  },
  {
    id: 'legendary_case',
    name: 'Efsanevi Kasa',
    subtitle: 'Altın, geçişli ve efsanevi yüksek seviye desenler',
    price: 1000,
    color: 'from-amber-500 via-red-600 to-amber-950',
    iconType: 'legendary',
    dropWeights: { mil_spec: 0, restricted: 0.15, classified: 0.55, covert: 0.30 },
    possibleSkins: NON_EXCLUSIVE.filter((s) =>
      s.rarity === 'classified' || s.rarity === 'covert'
    ),
  },
];

export function getPlayerCash(): number {
  const saved = localStorage.getItem('kh_cash');
  if (saved !== null) {
    const num = parseInt(saved, 10);
    if (!isNaN(num)) return num;
  }
  localStorage.setItem('kh_cash', '1500');
  return 1500;
}

export function setPlayerCash(amount: number): void {
  localStorage.setItem('kh_cash', Math.max(0, amount).toString());
}

export function getPlayerInventory(): string[] {
  const saved = localStorage.getItem('kh_inventory');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fallback
    }
  }
  const defaultSkins = ['ak47_carbon', 'm4_night', 'p92_stealth'];
  localStorage.setItem('kh_inventory', JSON.stringify(defaultSkins));
  return defaultSkins;
}

export function addSkinToInventory(skinId: string): boolean {
  const inv = getPlayerInventory();
  if (inv.includes(skinId)) return false;
  inv.push(skinId);
  localStorage.setItem('kh_inventory', JSON.stringify(inv));
  return true;
}

export function getEquippedSkins(): Record<WeaponId, string> {
  const saved = localStorage.getItem('kh_equipped_skins');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // fallback
    }
  }
  const defaults: Record<string, string> = {
    ak47: 'ak47_carbon',
    m4a1s: 'm4_night',
    p92: 'p92_stealth',
  };
  localStorage.setItem('kh_equipped_skins', JSON.stringify(defaults));
  return defaults;
}

export function equipSkin(weaponId: WeaponId, skinId: string): void {
  const equipped = getEquippedSkins();
  equipped[weaponId] = skinId;
  localStorage.setItem('kh_equipped_skins', JSON.stringify(equipped));
}

export function rollCaseDrop(caseDef: CaseDef): WeaponSkinDef {
  const pool = caseDef.possibleSkins;
  if (pool.length === 0) return ALL_SKINS[0];

  const order: SkinRarity[] = ['covert', 'classified', 'restricted', 'mil_spec'];
  const totalWeight = order.reduce((acc, r) => acc + (pool.some((s) => s.rarity === r) ? caseDef.dropWeights[r] : 0), 0);

  let targetRarity: SkinRarity = pool[0].rarity;
  if (totalWeight > 0) {
    let pick = Math.random() * totalWeight;
    for (const r of order) {
      if (!pool.some((s) => s.rarity === r)) continue;
      const w = caseDef.dropWeights[r];
      if (pick <= w) {
        targetRarity = r;
        break;
      }
      pick -= w;
    }
  }

  const matchingSkins = pool.filter((s) => s.rarity === targetRarity);
  const candidates = matchingSkins.length > 0 ? matchingSkins : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
