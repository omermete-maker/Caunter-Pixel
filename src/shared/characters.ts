export type CharacterId =
  | 'vanguard'
  | 'ghost'
  | 'juggernaut'
  | 'medic'
  | 'breacher'
  | 'commander';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  role: string;
  desc: string;
  callsign: string;
  headgear: 'helmet_nvg' | 'hood_mask' | 'riot_eod' | 'cap_headset' | 'gasmask_beret' | 'officer_beret';
  packStyle: 'radio' | 'stealth' | 'heavy' | 'medkit' | 'breach' | 'command';
  suitColorAlpha: number;
  suitColorBravo: number;
  vestColor: number;
  gearColor: number;
  accentAlpha: number;
  accentBravo: number;
  skinTone: number;
  visorColorAlpha: number;
  visorColorBravo: number;
  shoulderScale: number;
  torsoScale: number;
  camoPattern: 'digital' | 'woodland' | 'urban' | 'arctic' | 'stripe' | 'solid';
  gloveColor: number;
  bootColor: number;
}

export const CHARACTER_ORDER: CharacterId[] = [
  'vanguard',
  'ghost',
  'juggernaut',
  'medic',
  'breacher',
  'commander',
];

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  vanguard: {
    id: 'vanguard',
    name: 'Öncü',
    role: 'Taarruz',
    callsign: 'VNG-01',
    desc: 'Gece görüşlü hızlı kask, tam plaka taşıyıcı ve taktik telsiz sırtlığı.',
    headgear: 'helmet_nvg',
    packStyle: 'radio',
    suitColorAlpha: 0x2e4054,
    suitColorBravo: 0x4b3532,
    vestColor: 0x242a31,
    gearColor: 0x3b3d37,
    accentAlpha: 0x2898e8,
    accentBravo: 0xd93636,
    skinTone: 0xd4a482,
    visorColorAlpha: 0x67e8f9,
    visorColorBravo: 0xfca5a5,
    shoulderScale: 1.04,
    torsoScale: 1.02,
    camoPattern: 'digital',
    gloveColor: 0x1d2025,
    bootColor: 0x1a1714,
  },
  ghost: {
    id: 'ghost',
    name: 'Hayalet',
    role: 'Keşif & Nişancı',
    callsign: 'GHST-7',
    desc: 'Kapüşonlu gizlilik pelerini, kurukafa balaklava ve tek göz gece görüş.',
    headgear: 'hood_mask',
    packStyle: 'stealth',
    suitColorAlpha: 0x283238,
    suitColorBravo: 0x3a2a2d,
    vestColor: 0x1b1f23,
    gearColor: 0x2f353b,
    accentAlpha: 0x38bdf8,
    accentBravo: 0xef4444,
    skinTone: 0xc29374,
    visorColorAlpha: 0x34d399,
    visorColorBravo: 0xf87171,
    shoulderScale: 0.94,
    torsoScale: 0.95,
    camoPattern: 'urban',
    gloveColor: 0x16191d,
    bootColor: 0x141518,
  },
  juggernaut: {
    id: 'juggernaut',
    name: 'Zırhlı',
    role: 'Ağır Destek',
    callsign: 'HVY-99',
    desc: 'İndirilmiş çelik vizörlü ağır EOD kaskı, geniş omuzluk ve balistik önlük.',
    headgear: 'riot_eod',
    packStyle: 'heavy',
    suitColorAlpha: 0x323d4b,
    suitColorBravo: 0x473332,
    vestColor: 0x1f252c,
    gearColor: 0x3e464f,
    accentAlpha: 0x3b82f6,
    accentBravo: 0xdc2626,
    skinTone: 0xb98566,
    visorColorAlpha: 0x93c5fd,
    visorColorBravo: 0xfda4af,
    shoulderScale: 1.24,
    torsoScale: 1.14,
    camoPattern: 'solid',
    gloveColor: 0x1b1e23,
    bootColor: 0x18181b,
  },
  medic: {
    id: 'medic',
    name: 'Sıhhiye',
    role: 'Destek',
    callsign: 'MED-04',
    desc: 'Taktik kep, iletişim kulaklığı, balistik gözlük ve travma çantası.',
    headgear: 'cap_headset',
    packStyle: 'medkit',
    suitColorAlpha: 0x3d4d5c,
    suitColorBravo: 0x573b3a,
    vestColor: 0x2a313a,
    gearColor: 0xdce3ec,
    accentAlpha: 0x22d3ee,
    accentBravo: 0xf43f5e,
    skinTone: 0xdcb08e,
    visorColorAlpha: 0xbae6fd,
    visorColorBravo: 0xfecdd3,
    shoulderScale: 0.96,
    torsoScale: 0.98,
    camoPattern: 'arctic',
    gloveColor: 0x232931,
    bootColor: 0x27201a,
  },
  breacher: {
    id: 'breacher',
    name: 'Baskıncı',
    role: 'Yakın Çatışma',
    callsign: 'BRC-12',
    desc: 'Çift filtreli gaz maskesi, korumalı bere-kask ve çapraz fişeklik kemeri.',
    headgear: 'gasmask_beret',
    packStyle: 'breach',
    suitColorAlpha: 0x2c3c42,
    suitColorBravo: 0x45312c,
    vestColor: 0x1d2326,
    gearColor: 0x4a4336,
    accentAlpha: 0x0ea5e9,
    accentBravo: 0xe11d48,
    skinTone: 0xc99672,
    visorColorAlpha: 0xfbbf24,
    visorColorBravo: 0xfb923c,
    shoulderScale: 1.08,
    torsoScale: 1.05,
    camoPattern: 'woodland',
    gloveColor: 0x1a1c1e,
    bootColor: 0x1e1915,
  },
  commander: {
    id: 'commander',
    name: 'Komutan',
    role: 'Taktik Lider',
    callsign: 'CMD-00',
    desc: 'Nişanlı komutan beresi, polarize gözlük, çöl şalı ve uzun taktik yaka.',
    headgear: 'officer_beret',
    packStyle: 'command',
    suitColorAlpha: 0x263547,
    suitColorBravo: 0x492a2e,
    vestColor: 0x1c2128,
    gearColor: 0x7c6a52,
    accentAlpha: 0x38bdf8,
    accentBravo: 0xf59e0b,
    skinTone: 0xc89572,
    visorColorAlpha: 0x0f172a,
    visorColorBravo: 0x1e1b18,
    shoulderScale: 1.06,
    torsoScale: 1.03,
    camoPattern: 'stripe',
    gloveColor: 0x261d17,
    bootColor: 0x161412,
  },
};

export function sanitizeCharacterId(raw: unknown): CharacterId {
  if (typeof raw === 'string' && raw in CHARACTERS) {
    return raw as CharacterId;
  }
  return 'vanguard';
}

const STORAGE_KEY = 'kh_character';

export function loadCharacter(): CharacterId {
  try {
    return sanitizeCharacterId(localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'vanguard';
  }
}

export function saveCharacter(id: CharacterId): void {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}
