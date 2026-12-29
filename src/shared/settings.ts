export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type GyroMode = 'always' | 'ads';
export type CrosshairColor =
  | '#22c55e'
  | '#f8fafc'
  | '#38bdf8'
  | '#facc15'
  | '#ef4444'
  | '#e879f9';

export type TouchButtonId =
  | 'joystick'
  | 'fire'
  | 'fireLeft'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'grenade'
  | 'weaponStrip'
  | 'scoreboard'
  | 'chat'
  | 'pause';

export interface TouchButtonLayout {
  x: number; // viewport width % (0..100), center anchor
  y: number; // viewport height % (0..100), center anchor
  scale: number; // 0.6..1.6
  opacity: number; // 0.25..1.0
  visible: boolean;
}

export type TouchLayoutMap = Record<TouchButtonId, TouchButtonLayout>;
export type TouchLayoutPresetId = 'default' | 'claw3' | 'claw4' | 'lefty';

export const TOUCH_BUTTON_META: Record<
  TouchButtonId,
  { label: string; shortLabel: string; baseW: number; baseH: number; shape: 'circle' | 'pill' | 'square' }
> = {
  joystick: { label: 'Hareket Joystick', shortLabel: 'HAREKET', baseW: 108, baseH: 108, shape: 'circle' },
  fire: { label: 'Ana Ateş', shortLabel: 'ATEŞ', baseW: 76, baseH: 76, shape: 'circle' },
  fireLeft: { label: 'Sol Claw Ateş', shortLabel: 'SOL ATEŞ', baseW: 58, baseH: 58, shape: 'circle' },
  ads: { label: 'Nişan / Dürbün', shortLabel: 'NİŞAN', baseW: 56, baseH: 56, shape: 'circle' },
  jump: { label: 'Zıpla', shortLabel: 'ZIPLA', baseW: 56, baseH: 56, shape: 'circle' },
  crouch: { label: 'Eğil / Kayma', shortLabel: 'EĞİL', baseW: 50, baseH: 50, shape: 'circle' },
  reload: { label: 'Şarjör', shortLabel: 'ŞARJÖR', baseW: 50, baseH: 50, shape: 'circle' },
  grenade: { label: 'Bomba', shortLabel: 'BOMBA', baseW: 46, baseH: 46, shape: 'circle' },
  weaponStrip: { label: 'Silah Çubuğu', shortLabel: 'SİLAHLAR', baseW: 250, baseH: 34, shape: 'pill' },
  scoreboard: { label: 'Skor Tablosu', shortLabel: 'SKOR', baseW: 40, baseH: 40, shape: 'square' },
  chat: { label: 'Sohbet', shortLabel: 'SOHBET', baseW: 40, baseH: 40, shape: 'square' },
  pause: { label: 'Oyun Menüsü', shortLabel: 'MENÜ', baseW: 40, baseH: 40, shape: 'square' },
};

export const TOUCH_BUTTON_ORDER: TouchButtonId[] = [
  'joystick',
  'fire',
  'fireLeft',
  'ads',
  'jump',
  'crouch',
  'reload',
  'grenade',
  'weaponStrip',
  'scoreboard',
  'chat',
  'pause',
];

export function createDefaultTouchLayout(): TouchLayoutMap {
  return {
    joystick: { x: 14, y: 74, scale: 1.0, opacity: 0.85, visible: true },
    fire: { x: 89, y: 72, scale: 1.0, opacity: 0.92, visible: true },
    fireLeft: { x: 10, y: 40, scale: 1.0, opacity: 0.85, visible: true },
    ads: { x: 76, y: 75, scale: 1.0, opacity: 0.88, visible: true },
    jump: { x: 89, y: 50, scale: 1.0, opacity: 0.88, visible: true },
    crouch: { x: 80, y: 55, scale: 1.0, opacity: 0.86, visible: true },
    reload: { x: 70, y: 60, scale: 1.0, opacity: 0.86, visible: true },
    grenade: { x: 66, y: 77, scale: 1.0, opacity: 0.88, visible: true },
    weaponStrip: { x: 50, y: 92, scale: 1.0, opacity: 0.92, visible: true },
    scoreboard: { x: 84, y: 8, scale: 1.0, opacity: 0.88, visible: true },
    chat: { x: 90, y: 8, scale: 1.0, opacity: 0.88, visible: true },
    pause: { x: 96, y: 8, scale: 1.0, opacity: 0.92, visible: true },
  };
}

export const TOUCH_LAYOUT_PRESETS: Record<
  TouchLayoutPresetId,
  { label: string; desc: string; build: () => TouchLayoutMap }
> = {
  default: {
    label: '2 Parmak',
    desc: 'Dengeli varsayılan yerleşim',
    build: createDefaultTouchLayout,
  },
  claw3: {
    label: '3 Parmak',
    desc: 'Sol işaret parmağı ateş, sağ başparmak hareket',
    build: () => ({
      ...createDefaultTouchLayout(),
      fireLeft: { x: 13, y: 27, scale: 1.25, opacity: 0.92, visible: true },
      fire: { x: 89, y: 73, scale: 0.92, opacity: 0.78, visible: true },
      ads: { x: 79, y: 67, scale: 1.08, opacity: 0.92, visible: true },
      jump: { x: 90, y: 47, scale: 1.08, opacity: 0.92, visible: true },
      crouch: { x: 82, y: 47, scale: 1.02, opacity: 0.9, visible: true },
      reload: { x: 72, y: 54, scale: 0.96, opacity: 0.88, visible: true },
      grenade: { x: 67, y: 76, scale: 0.96, opacity: 0.9, visible: true },
    }),
  },
  claw4: {
    label: '4 Parmak',
    desc: 'Üst köşelerde ateş ve dürbün, espor düzeni',
    build: () => ({
      ...createDefaultTouchLayout(),
      fireLeft: { x: 13, y: 26, scale: 1.28, opacity: 0.92, visible: true },
      fire: { x: 89, y: 76, scale: 0.88, opacity: 0.55, visible: false },
      ads: { x: 87, y: 26, scale: 1.22, opacity: 0.92, visible: true },
      jump: { x: 91, y: 53, scale: 1.12, opacity: 0.92, visible: true },
      crouch: { x: 81, y: 53, scale: 1.08, opacity: 0.92, visible: true },
      reload: { x: 73, y: 64, scale: 1.02, opacity: 0.9, visible: true },
      grenade: { x: 65, y: 76, scale: 1.0, opacity: 0.9, visible: true },
      scoreboard: { x: 68, y: 8, scale: 0.92, opacity: 0.85, visible: true },
      chat: { x: 74, y: 8, scale: 0.92, opacity: 0.85, visible: true },
      pause: { x: 80, y: 8, scale: 0.92, opacity: 0.9, visible: true },
    }),
  },
  lefty: {
    label: 'Solak',
    desc: 'Joystick sağda, ateş ve nişan solda',
    build: () => ({
      ...createDefaultTouchLayout(),
      joystick: { x: 86, y: 74, scale: 1.0, opacity: 0.85, visible: true },
      fire: { x: 11, y: 72, scale: 1.0, opacity: 0.92, visible: true },
      fireLeft: { x: 90, y: 40, scale: 1.0, opacity: 0.85, visible: true },
      ads: { x: 24, y: 75, scale: 1.0, opacity: 0.88, visible: true },
      jump: { x: 11, y: 50, scale: 1.0, opacity: 0.88, visible: true },
      crouch: { x: 20, y: 55, scale: 1.0, opacity: 0.86, visible: true },
      reload: { x: 30, y: 60, scale: 1.0, opacity: 0.86, visible: true },
      grenade: { x: 34, y: 77, scale: 1.0, opacity: 0.88, visible: true },
    }),
  },
};

export function clampTouchLayoutItem(item: TouchButtonLayout): TouchButtonLayout {
  return {
    x: Math.max(4, Math.min(96, Number.isFinite(item.x) ? item.x : 50)),
    y: Math.max(5, Math.min(95, Number.isFinite(item.y) ? item.y : 50)),
    scale: Math.max(0.6, Math.min(1.6, Number.isFinite(item.scale) ? item.scale : 1.0)),
    opacity: Math.max(0.25, Math.min(1.0, Number.isFinite(item.opacity) ? item.opacity : 0.9)),
    visible: Boolean(item.visible),
  };
}

export function mergeTouchLayout(partial?: Partial<TouchLayoutMap>): TouchLayoutMap {
  const base = createDefaultTouchLayout();
  if (!partial || typeof partial !== 'object') return base;
  for (const id of TOUCH_BUTTON_ORDER) {
    const raw = partial[id];
    if (raw && typeof raw === 'object') {
      base[id] = clampTouchLayoutItem({
        ...base[id],
        ...raw,
      });
    }
  }
  return base;
}

export interface GameSettings {
  // Controls
  sensitivity: number;
  touchSensitivity: number;
  adsSensMult: number;
  scopeSensMult: number;
  invertY: boolean;
  touchControls: boolean;
  autoSprint: boolean;
  showFps: boolean;
  touchLayout: TouchLayoutMap;

  // Gyroscope
  gyroEnabled: boolean;
  gyroMode: GyroMode;
  gyroSens: number;
  gyroPitchMult: number;
  gyroAdsMult: number;
  gyroSmoothing: number;
  gyroDeadzone: number;
  gyroInvertX: boolean;
  gyroInvertY: boolean;

  // Graphics
  graphicsQuality: GraphicsQuality;
  resolutionScale: number;
  fov: number;
  shadows: boolean;
  headBob: boolean;
  screenShake: boolean;
  exposureOffset: number;
  ambientParticles: boolean;
  cs2PostFx: boolean;

  // Audio
  muted: boolean;
  masterVolume: number;
  sfxVolume: number;
  footstepVolume: number;
  hitmarkerVolume: number;

  // Crosshair
  crosshairColor: CrosshairColor;
  crosshairSize: number;
  crosshairThickness: number;
  crosshairGap: number;
  crosshairDot: boolean;
  crosshairDynamic: boolean;
  crosshairOpacity: number;
  crosshairOutline: boolean;
}

export const CROSSHAIR_COLORS: { value: CrosshairColor; label: string }[] = [
  { value: '#22c55e', label: 'Yeşil' },
  { value: '#f8fafc', label: 'Beyaz' },
  { value: '#38bdf8', label: 'Camgöbeği' },
  { value: '#facc15', label: 'Sarı' },
  { value: '#ef4444', label: 'Kırmızı' },
  { value: '#e879f9', label: 'Eflatun' },
];

export const GRAPHICS_PRESETS: Record<
  GraphicsQuality,
  Pick<GameSettings, 'resolutionScale' | 'shadows' | 'ambientParticles' | 'cs2PostFx'>
> = {
  low: { resolutionScale: 0.65, shadows: false, ambientParticles: false, cs2PostFx: false },
  medium: { resolutionScale: 0.85, shadows: false, ambientParticles: true, cs2PostFx: false },
  high: { resolutionScale: 1.0, shadows: true, ambientParticles: true, cs2PostFx: true },
  ultra: { resolutionScale: 1.0, shadows: true, ambientParticles: true, cs2PostFx: true },
};

export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0 ||
    'ontouchstart' in window
  );
}

export function createDefaultSettings(): GameSettings {
  const isTouch = detectTouchDevice();
  return {
    sensitivity: 1.0,
    touchSensitivity: 1.15,
    adsSensMult: 0.72,
    scopeSensMult: 0.45,
    invertY: false,
    touchControls: isTouch,
    autoSprint: true,
    showFps: false,
    touchLayout: createDefaultTouchLayout(),

    gyroEnabled: false,
    gyroMode: 'always',
    gyroSens: 2.2,
    gyroPitchMult: 1.0,
    gyroAdsMult: 0.78,
    gyroSmoothing: 0.15,
    gyroDeadzone: 0.16,
    gyroInvertX: false,
    gyroInvertY: false,

    graphicsQuality: isTouch ? 'medium' : 'high',
    resolutionScale: isTouch ? 0.85 : 1.0,
    fov: 74,
    shadows: !isTouch,
    headBob: true,
    screenShake: true,
    exposureOffset: 0,
    ambientParticles: true,
    cs2PostFx: !isTouch,

    muted: false,
    masterVolume: 0.85,
    sfxVolume: 1.0,
    footstepVolume: 0.85,
    hitmarkerVolume: 1.0,

    crosshairColor: '#22c55e',
    crosshairSize: 10,
    crosshairThickness: 2,
    crosshairGap: 6,
    crosshairDot: true,
    crosshairDynamic: true,
    crosshairOpacity: 1.0,
    crosshairOutline: true,
  };
}

const STORAGE_KEY = 'kh_settings_v1';

export function loadSettings(): GameSettings {
  const defaults = createDefaultSettings();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        ...defaults,
        ...parsed,
        touchLayout: mergeTouchLayout(parsed.touchLayout),
      };
    }
    // Migrate legacy sensitivity if present
    const legacySens = Number(localStorage.getItem('kh_sens'));
    if (Number.isFinite(legacySens) && legacySens >= 0.2 && legacySens <= 3.5) {
      defaults.sensitivity = legacySens;
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    localStorage.setItem('kh_sens', String(settings.sensitivity));
  } catch {
    // ignore storage errors
  }
}
