import { WeaponId } from './types.ts';
import { WEAPON_ORDER, WEAPONS } from './weapons.ts';
import { ALL_SKINS, WeaponSkinDef, getEquippedSkins } from './skins.ts';

export type WeaponFinishId =
  | 'factory'
  | 'matte'
  | 'brushed'
  | 'cerakote_tan'
  | 'cerakote_od'
  | 'blued'
  | 'titanium'
  | 'gold_inlay';

export type WeaponWearId = 'fn' | 'mw' | 'ft' | 'bs';

export type OpticAttachmentId = 'iron' | 'red_dot' | 'holo' | 'acog' | 'sniper_scope';

export type MuzzleAttachmentId = 'standard' | 'suppressor' | 'compensator' | 'brake';

export type GripAttachmentId = 'none' | 'vertical' | 'angled' | 'stubby';

export type MagazineAttachmentId = 'standard' | 'extended' | 'drum' | 'taped';

export interface WeaponCustomization {
  finish: WeaponFinishId;
  wear: WeaponWearId;
  optic: OpticAttachmentId;
  muzzle: MuzzleAttachmentId;
  grip: GripAttachmentId;
  magazine: MagazineAttachmentId;
}

export interface FinishDef {
  id: WeaponFinishId;
  label: string;
  swatch: string;
  metalTint: number | null;
  polymerTint: number | null;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  anisotropy: number;
}

export interface WearDef {
  id: WeaponWearId;
  label: string;
  value: number; // 0..1 scratch/wear intensity
}

export const WEAPON_FINISHES: FinishDef[] = [
  {
    id: 'factory',
    label: 'Fabrika',
    swatch: '#3a4350',
    metalTint: null,
    polymerTint: null,
    metalness: 0.9,
    roughness: 0.28,
    clearcoat: 0.35,
    clearcoatRoughness: 0.26,
    anisotropy: 0.4,
  },
  {
    id: 'matte',
    label: 'Mat Taktik',
    swatch: '#22262c',
    metalTint: 0x262a30,
    polymerTint: 0x16191d,
    metalness: 0.65,
    roughness: 0.52,
    clearcoat: 0.08,
    clearcoatRoughness: 0.65,
    anisotropy: 0.15,
  },
  {
    id: 'brushed',
    label: 'Fırçalanmış Çelik',
    swatch: '#94a3b8',
    metalTint: 0x8e9aab,
    polymerTint: 0x1e2228,
    metalness: 0.96,
    roughness: 0.2,
    clearcoat: 0.5,
    clearcoatRoughness: 0.18,
    anisotropy: 0.85,
  },
  {
    id: 'cerakote_tan',
    label: 'Çöl Serakot',
    swatch: '#a68b67',
    metalTint: 0x9c825e,
    polymerTint: 0x735e44,
    metalness: 0.38,
    roughness: 0.54,
    clearcoat: 0.12,
    clearcoatRoughness: 0.5,
    anisotropy: 0.1,
  },
  {
    id: 'cerakote_od',
    label: 'Zeytin Yeşili',
    swatch: '#526146',
    metalTint: 0x4b5b41,
    polymerTint: 0x323d2b,
    metalness: 0.42,
    roughness: 0.5,
    clearcoat: 0.12,
    clearcoatRoughness: 0.48,
    anisotropy: 0.1,
  },
  {
    id: 'blued',
    label: 'Mavi Çelik',
    swatch: '#2e4a6e',
    metalTint: 0x2c486b,
    polymerTint: 0x1a202c,
    metalness: 0.94,
    roughness: 0.22,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
    anisotropy: 0.65,
  },
  {
    id: 'titanium',
    label: 'Titanyum',
    swatch: '#64748b',
    metalTint: 0x677586,
    polymerTint: 0x252c36,
    metalness: 0.95,
    roughness: 0.25,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    anisotropy: 0.9,
  },
  {
    id: 'gold_inlay',
    label: 'Altın Alaşım',
    swatch: '#eab308',
    metalTint: 0xd4a024,
    polymerTint: 0x1c1712,
    metalness: 0.98,
    roughness: 0.17,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    anisotropy: 0.75,
  },
];

export const WEAPON_FINISH_MAP: Record<WeaponFinishId, FinishDef> = WEAPON_FINISHES.reduce(
  (acc, f) => {
    acc[f.id] = f;
    return acc;
  },
  {} as Record<WeaponFinishId, FinishDef>
);

export const WEAPON_WEARS: WearDef[] = [
  { id: 'fn', label: 'Fabrika Yeni', value: 0.05 },
  { id: 'mw', label: 'Az Aşınmış', value: 0.18 },
  { id: 'ft', label: 'Saha İzli', value: 0.36 },
  { id: 'bs', label: 'Savaş Yıpranmış', value: 0.58 },
];

export const WEAPON_WEAR_MAP: Record<WeaponWearId, WearDef> = WEAPON_WEARS.reduce(
  (acc, w) => {
    acc[w.id] = w;
    return acc;
  },
  {} as Record<WeaponWearId, WearDef>
);

export const OPTIC_OPTIONS: { id: OpticAttachmentId; label: string; desc: string }[] = [
  { id: 'iron', label: 'Demir', desc: 'Klasik açık nişangah' },
  { id: 'red_dot', label: 'Red Dot', desc: 'Kompakt refleks nokta' },
  { id: 'holo', label: 'Holografik', desc: 'Geniş görüşlü EOTech tipi' },
  { id: 'acog', label: 'ACOG 2.5×', desc: 'Orta menzil prizma dürbün' },
  { id: 'sniper_scope', label: 'Dürbün', desc: 'Yüksek büyütmeli optik' },
];

export const MUZZLE_OPTIONS: { id: MuzzleAttachmentId; label: string; desc: string }[] = [
  { id: 'standard', label: 'Standart', desc: 'Fabrika alev gizleyen' },
  { id: 'suppressor', label: 'Susturucu', desc: 'Sessiz atış & düşük alev' },
  { id: 'compensator', label: 'Kompansatör', desc: 'Yatay gaz tahliyeli' },
  { id: 'brake', label: 'Namlu Freni', desc: 'Ağır geri tepme kesici' },
];

export const GRIP_OPTIONS: { id: GripAttachmentId; label: string; desc: string }[] = [
  { id: 'none', label: 'Yok', desc: 'Yalın el kundağı' },
  { id: 'vertical', label: 'Dikey', desc: 'Klasik taktik tutamak' },
  { id: 'angled', label: 'Açılı', desc: 'Hızlı omuzlama tutamağı' },
  { id: 'stubby', label: 'Kısa', desc: 'Kompakt yakın mesafe' },
];

export const MAGAZINE_OPTIONS: { id: MagazineAttachmentId; label: string; desc: string }[] = [
  { id: 'standard', label: 'Standart', desc: 'Orijinal gövde şarjör' },
  { id: 'extended', label: 'Uzatılmış', desc: 'Uzun taktik kapasite' },
  { id: 'drum', label: 'Tambur', desc: 'Çift tambur yüksek hacim' },
  { id: 'taped', label: 'Bantlı Çift', desc: 'Taktik bantlı yedek şarjör' },
];

export function getDefaultCustomization(weaponId: WeaponId): WeaponCustomization {
  const def = WEAPONS[weaponId];
  return {
    finish: 'factory',
    wear: 'mw',
    optic: def.hasScope ? 'sniper_scope' : 'iron',
    muzzle: def.suppressed ? 'suppressor' : 'standard',
    grip: 'none',
    magazine: 'standard',
  };
}

const STORAGE_KEY = 'kizilhat_weapon_custom_v1';

type Listener = (weaponId?: WeaponId) => void;
const listeners = new Set<Listener>();

export function subscribeWeaponCustomization(cb: Listener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function notifyWeaponCustomization(weaponId?: WeaponId): void {
  for (const cb of listeners) cb(weaponId);
}

export function loadAllWeaponCustomizations(): Partial<Record<WeaponId, WeaponCustomization>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Partial<Record<WeaponId, WeaponCustomization>>;
  } catch {
    return {};
  }
}

export function getWeaponCustomization(weaponId: WeaponId): WeaponCustomization {
  const all = loadAllWeaponCustomizations();
  const base = getDefaultCustomization(weaponId);
  const saved = all[weaponId];
  if (!saved) return base;
  return {
    finish: saved.finish && saved.finish in WEAPON_FINISH_MAP ? saved.finish : base.finish,
    wear: saved.wear && saved.wear in WEAPON_WEAR_MAP ? saved.wear : base.wear,
    optic: saved.optic && OPTIC_OPTIONS.some((o) => o.id === saved.optic) ? saved.optic : base.optic,
    muzzle: saved.muzzle && MUZZLE_OPTIONS.some((o) => o.id === saved.muzzle) ? saved.muzzle : base.muzzle,
    grip: saved.grip && GRIP_OPTIONS.some((o) => o.id === saved.grip) ? saved.grip : base.grip,
    magazine:
      saved.magazine && MAGAZINE_OPTIONS.some((o) => o.id === saved.magazine)
        ? saved.magazine
        : base.magazine,
  };
}

export function saveWeaponCustomization(weaponId: WeaponId, custom: WeaponCustomization): void {
  try {
    const all = loadAllWeaponCustomizations();
    all[weaponId] = custom;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // storage optional
  }
  notifyWeaponCustomization(weaponId);
}

export function resetWeaponCustomization(weaponId: WeaponId): WeaponCustomization {
  const def = getDefaultCustomization(weaponId);
  saveWeaponCustomization(weaponId, def);
  return def;
}

export function getEquippedSkinDef(weaponId: WeaponId): WeaponSkinDef | null {
  try {
    const equipped = getEquippedSkins();
    const sid = equipped[weaponId];
    if (!sid) return null;
    return ALL_SKINS.find((s) => s.id === sid && s.weaponId === weaponId) ?? null;
  } catch {
    return null;
  }
}

export function getAllWeaponIds(): WeaponId[] {
  return WEAPON_ORDER;
}

export function isWeaponSuppressedEffective(weaponId: WeaponId): boolean {
  const def = WEAPONS[weaponId];
  const custom = getWeaponCustomization(weaponId);
  if (custom.muzzle === 'suppressor') return true;
  if (custom.muzzle === 'brake' || custom.muzzle === 'compensator') return false;
  return Boolean(def.suppressed);
}
