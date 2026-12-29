import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  ChatMessage,
  ClientMessage,
  GameMode,
  GrenadeState,
  KillFeedEntry,
  LobbyState,
  MapId,
  MatchState,
  PlayerSnapshot,
  RoomSummary,
  ServerMessage,
  TeamId,
  WeaponId,
} from '../shared/types.ts';
import { MAPS } from '../shared/maps.ts';
import { CharacterId, sanitizeCharacterId } from '../shared/characters.ts';
import { DEFAULT_LOADOUT, WEAPONS, WEAPON_ORDER, createInitialAmmo } from '../shared/weapons.ts';
import { getEquippedSkinDef } from '../shared/weaponCustomization.ts';
import { SkinKillGlyph, WeaponSkinDef, getSkinEffectTheme, getSkinSwatchCss } from '../shared/skins.ts';
import {
  PLAYER_CROUCH_EYE_HEIGHT,
  PLAYER_CROUCH_HEIGHT,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  getCeilingHeightAt,
  getFloorHeightAt,
  moveWithCollision,
  raycastMap,
  raycastPlayerHitbox,
  resolveActorOverlap,
  resolveHorizontalCollision,
} from '../shared/physics.ts';
import { MaterialLibrary, createBulletHoleTexture, createContactShadowTexture } from './textures.ts';
import { BuiltMap, buildMapScene } from './mapBuilder.ts';
import { OperatorRig, WeaponViewModel, buildOperatorRig, buildWeaponModel } from './models.ts';
import { soundEngine } from './audio.ts';
import { GameSettings, createDefaultSettings } from '../shared/settings.ts';
import {
  ImpactSurface,
  getSmokeSpriteTexture,
  getSurfaceDecalTexture,
  setWeaponTextureAnisotropy,
} from './weaponTextures.ts';
import { subscribeWeaponCustomization } from '../shared/weaponCustomization.ts';
import {
  ProgressionStats,
  XP_REWARDS,
  awardXp,
} from '../shared/progression.ts';

export type GyroStatus = 'off' | 'needs_permission' | 'listening' | 'active' | 'denied' | 'unsupported';

export interface GyroTelemetry {
  status: GyroStatus;
  rawX: number; // smoothed deg/s (yaw axis)
  rawY: number; // smoothed deg/s (pitch axis)
  active: boolean;
  source: 'motion' | 'orientation' | 'none';
  hz: number;
  screenAngle: number;
  testX: number; // normalized [-1, 1] live aim test cursor
  testY: number; // normalized [-1, 1] live aim test cursor
  hasSignal: boolean;
}

export interface HudSnapshot {
  connected: boolean;
  inGame: boolean;
  pointerLocked: boolean;
  playerId: string;
  hp: number;
  armor: number;
  alive: boolean;
  respawnIn: number;
  weapon: WeaponId;
  mag: number;
  reserve: number;
  grenadeCount: number;
  reloading: boolean;
  reloadProgress: number;
  adsLevel: number;
  scopeStage: 0 | 1 | 2;
  spreadVisual: number;
  hitmarkerKind: 'none' | 'body' | 'head' | 'kill';
  hitmarkerAlpha: number;
  damageAngle: number | null;
  damageAlpha: number;
  killToast: { text: string; headshot: boolean } | null;
  ping: number;
  match: MatchState | null;
  players: PlayerSnapshot[];
  killFeed: KillFeedEntry[];
  chat: ChatMessage[];
  rooms: RoomSummary[];
  targetEnemy: boolean;
  grenadeIds: number;
  fps: number;
  gyroStatus: GyroStatus;
  damagePopups: DamagePopup[];
  killStreak: number;
  killFlashAlpha: number;
  medal: { title: string; subtitle: string; color: string } | null;
  killerInfo: { name: string; weapon: WeaponId | 'grenade'; headshot: boolean; hpLeft: number } | null;
  sprinting: boolean;
  sliding: boolean;
  enemyBar: EnemyBarHud | null;
  lobby: LobbyState | null;
  lobbyError: string | null;
  killEmblem: {
    id: number;
    victimName: string;
    weaponName: string;
    skinName: string | null;
    label: string;
    hex: string;
    glyph: SkinKillGlyph;
    headshot: boolean;
    swatch: { backgroundColor: string; backgroundImage: string; backgroundSize?: string } | null;
  } | null;
  xpToast: { amount: number; reason: string } | null;
  levelUpBanner: { level: number; rankTitle: string; rankColor: string; cashBonus: number } | null;
  matchXpEarned: number;
}

export interface EnemyBarHud {
  name: string;
  hp: number;
  armor: number;
  x: number; // viewport %
  y: number; // viewport %
  isBot: boolean;
}

export interface DamagePopup {
  id: number;
  damage: number;
  headshot: boolean;
  x: number; // viewport %
  y: number; // viewport %
  alpha: number;
}

interface TracerFX {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
}

interface ShockwaveFX {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface WorldDamagePopup {
  id: number;
  damage: number;
  headshot: boolean;
  wx: number;
  wy: number;
  wz: number;
  life: number;
  maxLife: number;
}

interface ParticleFX {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  grow: number;
  isSmoke?: boolean;
  isShell?: boolean;
}

interface RemoteVisual {
  rig: OperatorRig;
  shadow: THREE.Mesh;
  tx: number;
  ty: number;
  tz: number;
  tyaw: number;
  tpitch: number;
  walkPhase: number;
  crouching: boolean;
  crouchBlend: number;
  team: TeamId;
  characterId: CharacterId;
  alive: boolean;
  deathTimer: number;
  isBot: boolean;
  lastSeenShot: number;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _tracerStart = new THREE.Vector3();
const _tracerEnd = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _gyroEuler = new THREE.Euler(0, 0, 0, 'ZXY');
const _gyroQCurr = new THREE.Quaternion();
const _gyroQPrev = new THREE.Quaternion();
const _gyroQDelta = new THREE.Quaternion();
const _gyroUpVec = new THREE.Vector3();

const CS2GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uSharpness: { value: 0.24 },
    uVibrance: { value: 0.14 },
    uContrast: { value: 1.055 },
    uVignette: { value: 0.14 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uSharpness;
    uniform float uVibrance;
    uniform float uContrast;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec3 c = texture2D(tDiffuse, vUv).rgb;

      // Subtle competitive unsharp-mask clarity sharpening (Source 2 crispness)
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
      vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
      vec3 w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
      vec3 blur = (n + s + e + w) * 0.25;
      c = max(vec3(0.0), c + (c - blur) * uSharpness);

      // Gentle S-curve midtone contrast
      c = (c - 0.18) * uContrast + 0.18;
      c = max(vec3(0.0), c);

      // Subtle cool-shadow / warm-highlight CS2 daylight split-tone
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.95, 0.985, 1.03);
      vec3 hiTint = vec3(1.03, 1.005, 0.965);
      c *= mix(shadowTint, hiTint, smoothstep(0.08, 0.72, lum));

      // Smart vibrance (boosts muted hues without clipping skin/reds)
      float maxC = max(c.r, max(c.g, c.b));
      float minC = min(c.r, min(c.g, c.b));
      float sat = maxC - minC;
      c = mix(vec3(lum), c, 1.0 + uVibrance * (1.0 - sat));

      // Ultra-light edge vignette for natural focus
      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * uVignette * 2.2;
      c *= clamp(vig, 0.78, 1.0);

      gl_FragColor = vec4(max(vec3(0.0), c), 1.0);
    }
  `,
};

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private viewCamera: THREE.PerspectiveCamera;
  private viewScene: THREE.Scene;
  private viewHemi: THREE.HemisphereLight;
  private viewKey: THREE.DirectionalLight;
  private viewRim: THREE.DirectionalLight;
  private composer: EffectComposer | null = null;
  private viewRenderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private isSoftwareGl: boolean;
  private mats: MaterialLibrary;
  private contactTex: THREE.CanvasTexture;
  private bulletHoleTex: THREE.CanvasTexture;

  private builtMap: BuiltMap | null = null;
  private activeMapId: MapId = 'col_kalesi';
  private decals: THREE.Mesh[] = [];
  private decalCursor = 0;
  private decalMats = new Map<ImpactSurface, THREE.MeshBasicMaterial>();
  private tracers: TracerFX[] = [];
  private tracerCursor = 0;
  private tracerGeo = new THREE.CylinderGeometry(0.015, 0.007, 1, 5, 1, true);
  private shockwaves: ShockwaveFX[] = [];
  private particles: ParticleFX[] = [];
  private sparkPool: ParticleFX[] = [];
  private sparkCursor = 0;
  private smokePool: ParticleFX[] = [];
  private smokeCursor = 0;
  private smokeGeo = new THREE.PlaneGeometry(0.28, 0.28);
  private smokeTex: THREE.CanvasTexture | null = null;
  private wallTuck = 0;
  private envCheckTimer = 0;
  private unsubWeaponCustom: (() => void) | null = null;
  private worldPopups: WorldDamagePopup[] = [];
  private nextPopupId = 1;
  private grenadeMeshes = new Map<string, { body: THREE.Mesh; ring: THREE.Mesh }>();
  private remoteVisuals = new Map<string, RemoteVisual>();
  private muzzleLight: THREE.PointLight;
  private viewMuzzleLight: THREE.PointLight;
  private muzzleFlashTimer = 0;

  private viewModels = new Map<WeaponId, WeaponViewModel>();
  private activeViewModel: WeaponViewModel | null = null;
  private weaponPivot = new THREE.Group();

  // Shared geometries for pooled FX
  private sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
  private shellGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.032, 6);
  private decalGeo = new THREE.PlaneGeometry(0.16, 0.16);
  private grenadeGeo = new THREE.SphereGeometry(0.12, 10, 10);
  private grenadeRingGeo = new THREE.RingGeometry(0.45, 0.62, 24);
  private shellMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.22, metalness: 0.94 });
  private grenadeMat = new THREE.MeshStandardMaterial({ color: 0x3f4f3c, roughness: 0.55, metalness: 0.4 });
  private grenadeRingMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // WebSocket & game state
  private ws: WebSocket | null = null;
  private connected = false;
  private inGame = false;
  private playerId = '';
  private match: MatchState | null = null;
  private players: PlayerSnapshot[] = [];
  private killFeed: KillFeedEntry[] = [];
  private chat: ChatMessage[] = [];
  private rooms: RoomSummary[] = [];
  private lobby: LobbyState | null = null;
  private lobbyError: string | null = null;
  private loadout: WeaponId[] = [...DEFAULT_LOADOUT];
  private grenades: GrenadeState[] = [];
  private lastShotSeq = 0;

  // Local player physics
  private px = 0;
  private py = 0;
  private pz = 20;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private yaw = 0;
  private pitch = 0;
  private eyeHeight = PLAYER_EYE_HEIGHT;
  private grounded = true;
  private crouching = false;
  private sprinting = false;
  private slideTimer = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private bobPhase = 0;
  private stepDistAccum = 0;
  private screenShake = 0;
  private recoilKickPitch = 0;
  private recoilKickYaw = 0;
  private viewRecoilZ = 0;
  private viewRecoilRotX = 0;
  private boltKick = 0;
  private swayX = 0;
  private swayY = 0;
  private inspectTimer = 0;
  private drawTimer = 0;
  private strafeRoll = 0;
  private landDip = 0;
  private lastHeartbeatAt = 0;
  private lastDamagedEnemyId: string | null = null;
  private lastDamagedEnemyUntil = 0;
  private aimedEnemyId: string | null = null;
  private hp = 100;
  private armor = 100;
  private alive = true;
  private respawnIn = 0;
  private ping = 15;
  private myTeam: TeamId = 'alpha';
  private weapon: WeaponId = 'ak47';
  private ammo = createInitialAmmo();
  private grenadeCount = 2;
  private lastShotTime = 0;
  private reloadStartAt = 0;
  private reloadDurationMs = 0;
  private isReloading = false;
  private adsLevel = 0;
  private adsHeld = false;
  private scopeStage: 0 | 1 | 2 = 0;
  private fireHeld = false;
  private pointerLocked = false;
  private sensitivity = 1.0;
  private settings: GameSettings = createDefaultSettings();

  // Gyroscope state (3D Player-Space DeviceMotion primary, quaternion-delta DeviceOrientation fallback)
  private gyroStatus: GyroStatus = 'off';
  private gyroSource: 'motion' | 'orientation' | 'none' = 'none';
  private gyroBiasYaw = 0;
  private gyroBiasPitch = 0;
  private gyroSmoothYawRate = 0;
  private gyroSmoothPitchRate = 0;
  private gyroCalibSamples: Array<{ yaw: number; pitch: number }> = [];
  private gyroCalibrating = false;
  private gyroCalibTimer: ReturnType<typeof setTimeout> | null = null;
  private gyroListenerAttached = false;
  private gyroQPrevValid = false;
  private lastMotionTimestamp = 0;
  private lastOrientTimestamp = 0;
  private gyroSeenMotionNonZero = false;
  private lastMotionNonZeroAt = 0;
  private gyroSeenOrientNonZero = false;
  private gyroHasSignal = false;
  private gyroGravX = 0;
  private gyroGravY = 0;
  private gyroGravZ = 0;
  private gyroGravValid = false;
  private gyroOrientUpX = 0;
  private gyroOrientUpY = 0;
  private gyroOrientUpZ = 0;
  private gyroOrientUpTime = 0;
  private gyroGravitySign =
    typeof navigator !== 'undefined' &&
    (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1))
      ? -1
      : 1;
  private gyroEventCount = 0;
  private gyroHzWindowStart = 0;
  private gyroHz = 0;
  private gyroTestX = 0;
  private gyroTestY = 0;

  // FPS counter
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  // Feedback
  private hitmarkerKind: 'none' | 'body' | 'head' | 'kill' = 'none';
  private hitmarkerAlpha = 0;
  private damageAngle: number | null = null;
  private damageAlpha = 0;
  private killToast: { text: string; headshot: boolean; until: number } | null = null;
  private killStreak = 0;
  private multiKillCount = 0;
  private lastKillAt = 0;
  private killFlashAlpha = 0;
  private medal: { title: string; subtitle: string; color: string; until: number } | null = null;
  private killEmblem: {
    id: number;
    victimName: string;
    weaponName: string;
    skinName: string | null;
    label: string;
    hex: string;
    glyph: SkinKillGlyph;
    headshot: boolean;
    swatch: { backgroundColor: string; backgroundImage: string; backgroundSize?: string } | null;
    until: number;
  } | null = null;
  private killEmblemSeq = 0;
  private xpToast: { amount: number; reason: string; until: number } | null = null;
  private levelUpBanner: {
    level: number;
    rankTitle: string;
    rankColor: string;
    cashBonus: number;
    until: number;
  } | null = null;
  private matchXpEarned = 0;
  private playtimeXpAccum = 0;
  private lastRoundOver = false;
  private killerInfo: { name: string; weapon: WeaponId | 'grenade'; headshot: boolean; hpLeft: number } | null = null;
  private spreadVisual = 0;
  private targetEnemy = false;
  private lobbyAngle = 0;

  // Inputs
  private keys = new Set<string>();
  private draggingLook = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchCrouch = false;
  private touchFireHeld = false;
  private touchMode = false;

  // Loop timers
  private frameId = 0;
  private lastTime = performance.now();
  private lastNetSend = 0;
  private lastHudEmit = 0;
  private lastPingSend = 0;
  private disposed = false;
  private chatOpen = false;
  private paused = false;

  private onHudUpdate: (snap: HudSnapshot) => void;
  public onProgressionSync?: (totalXp: number, cashBonus: number) => void;
  private onRadarDraw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

  // Exposed for Minimap component
  public getRadarData(): {
    mapId: MapId;
    px: number;
    pz: number;
    yaw: number;
    myTeam: TeamId;
    mode: GameMode;
    players: PlayerSnapshot[];
    playerId: string;
    grenades: GrenadeState[];
  } {
    return {
      mapId: this.activeMapId,
      px: this.px,
      pz: this.pz,
      yaw: this.yaw,
      myTeam: this.myTeam,
      mode: this.match?.mode ?? 'tdm',
      players: this.players,
      playerId: this.playerId,
      grenades: this.grenades,
    };
  }

  public getHeadingDeg(): number {
    // Convert camera yaw (0 = -Z North) into compass degrees [0, 360)
    return (((-this.yaw * 180) / Math.PI) % 360 + 360) % 360;
  }

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // Detect software WebGL by renderer string only
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(74, aspect, 0.1, 420);

    // Separate viewmodel scene so weapons never clip into walls
    this.viewScene = new THREE.Scene();
    this.viewCamera = new THREE.PerspectiveCamera(62, aspect, 0.02, 10);
    this.viewHemi = new THREE.HemisphereLight(0xdbeafe, 0x64748b, 1.45);
    this.viewKey = new THREE.DirectionalLight(0xfff1d6, 2.55);
    this.viewKey.position.set(2.4, 4.2, 3.0);
    this.viewRim = new THREE.DirectionalLight(0x8cc8ff, 1.25);
    this.viewRim.position.set(-2.2, 1.2, -2.0);
    this.viewScene.add(this.viewHemi, this.viewKey, this.viewRim);
    this.viewScene.add(this.weaponPivot);

    // CS2 Source 2 HDR Post-Processing (GPU only — software WebGL uses direct render)
    if (!this.isSoftwareGl) {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      const rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: 2,
      });
      this.composer = new EffectComposer(this.renderer, rt);
      const worldPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(worldPass);

      this.viewRenderPass = new RenderPass(this.viewScene, this.viewCamera);
      this.viewRenderPass.clear = false;
      this.viewRenderPass.clearDepth = true;
      this.composer.addPass(this.viewRenderPass);

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
        0.16,
        0.32,
        1.05
      );
      this.composer.addPass(this.bloomPass);

      this.gradePass = new ShaderPass(CS2GradeShader);
      this.gradePass.uniforms.uResolution.value.set(w, h);
      this.composer.addPass(this.gradePass);

      this.composer.addPass(new OutputPass());
    }

    // Procedural RoomEnvironment for crisp metallic reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.viewScene.environment = envTex;
    pmrem.dispose();

    this.mats = new MaterialLibrary(this.renderer);
    this.contactTex = createContactShadowTexture();
    this.bulletHoleTex = createBulletHoleTexture();
    setWeaponTextureAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    this.initFxPools();

    this.grenadeRingGeo.rotateX(-Math.PI / 2);

    this.muzzleLight = new THREE.PointLight(0xffcf7a, 0, 12, 2);
    this.scene.add(this.muzzleLight);
    this.viewMuzzleLight = new THREE.PointLight(0xffd28a, 0, 4, 2);
    this.viewMuzzleLight.position.set(0.18, -0.05, -0.85);
    this.viewScene.add(this.viewMuzzleLight);

    // Pre-build all 16 viewmodels with active customization & PBR materials
    for (const wid of WEAPON_ORDER) {
      const vm = buildWeaponModel(wid, true);
      vm.group.visible = false;
      this.viewModels.set(wid, vm);
      this.weaponPivot.add(vm.group);
    }
    this.unsubWeaponCustom = subscribeWeaponCustomization((wid) => {
      if (wid) {
        this.rebuildViewModel(wid);
      } else {
        for (const id of WEAPON_ORDER) this.rebuildViewModel(id);
      }
    });
    this.equipWeaponLocal('ak47', false);

    // Load default lobby map immediately
    this.loadMap('col_kalesi');

    this.attachEvents();
    this.connectSocket();
    this.emitHud();
    this.tick();
  }

  public setSensitivity(s: number): void {
    this.sensitivity = Math.max(0.2, Math.min(3.5, s));
    this.settings.sensitivity = this.sensitivity;
  }

  public applySettings(next: GameSettings): void {
    const prevGyro = this.settings.gyroEnabled;
    const prevRes = this.settings.resolutionScale;
    const prevShadows = this.settings.shadows;
    this.settings = { ...next };
    this.sensitivity = Math.max(0.2, Math.min(3.5, next.sensitivity));
    this.setTouchMode(next.touchControls);

    // Apply audio volumes live
    soundEngine.setVolumes({
      muted: next.muted,
      master: next.masterVolume,
      sfx: next.sfxVolume,
      footstep: next.footstepVolume,
      hitmarker: next.hitmarkerVolume,
    });

    // Apply graphics quality live
    if (prevRes !== next.resolutionScale) {
      this.updateRendererPixelRatio();
    }
    if (prevShadows !== next.shadows) {
      this.applyShadowsSetting();
    }
    if (this.builtMap) {
      this.builtMap.ambientParticles.visible = next.ambientParticles;
      this.renderer.toneMappingExposure = Math.max(
        0.55,
        Math.min(1.8, MAPS[this.activeMapId].theme.exposure + next.exposureOffset)
      );
    }

    // Apply gyroscope enable/disable
    if (next.gyroEnabled && !prevGyro) {
      this.startGyroIfPermitted();
    } else if (!next.gyroEnabled && prevGyro) {
      this.stopGyro();
    }
  }

  private updateRendererPixelRatio(): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
    } else {
      const base = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.max(0.5, Math.min(1.0, this.settings.resolutionScale));
      this.renderer.setPixelRatio(Math.max(0.6, base * scale));
    }
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.handleResize();
  }

  private applyShadowsSetting(): void {
    const want = this.settings.shadows && !this.isSoftwareGl;
    this.renderer.shadowMap.enabled = want;
    this.scene.traverse((obj) => {
      if ((obj as THREE.DirectionalLight).isDirectionalLight) {
        obj.castShadow = want;
      }
    });
    this.renderer.shadowMap.needsUpdate = true;
  }

  public getGyroTelemetry(): GyroTelemetry {
    return {
      status: this.gyroStatus,
      rawX: this.gyroSmoothYawRate,
      rawY: this.gyroSmoothPitchRate,
      active: this.gyroStatus === 'active',
      source: this.gyroSource,
      hz: this.gyroHz,
      screenAngle: this.getScreenAngle(),
      testX: this.gyroTestX,
      testY: this.gyroTestY,
      hasSignal: this.gyroHasSignal,
    };
  }

  public resetGyroTest(): void {
    this.gyroTestX = 0;
    this.gyroTestY = 0;
  }

  public async requestGyroPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
    if (typeof window === 'undefined' || (!('DeviceMotionEvent' in window) && !('DeviceOrientationEvent' in window))) {
      this.gyroStatus = 'unsupported';
      this.emitHud();
      return 'unsupported';
    }

    const dm = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    const dor = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    try {
      const promises: Promise<'granted' | 'denied'>[] = [];
      // Invoke both iOS permission requests synchronously in the same user-gesture tick
      if (typeof dm?.requestPermission === 'function') {
        promises.push(dm.requestPermission());
      }
      if (typeof dor?.requestPermission === 'function') {
        promises.push(dor.requestPermission());
      }

      if (promises.length > 0) {
        const results = await Promise.allSettled(promises);
        const anyGranted = results.some((r) => r.status === 'fulfilled' && r.value === 'granted');
        if (!anyGranted) {
          this.gyroStatus = 'denied';
          this.emitHud();
          return 'denied';
        }
      }

      this.attachGyroListeners();
      this.recalibrateGyro();
      this.emitHud();
      return 'granted';
    } catch {
      // Fallback: still attempt attaching listeners on Android/WebViews where requestPermission throws unexpectedly
      try {
        if (typeof dm?.requestPermission !== 'function' && typeof dor?.requestPermission !== 'function') {
          this.attachGyroListeners();
          this.recalibrateGyro();
          this.emitHud();
          return 'granted';
        }
      } catch {
        // fall through to denied
      }
      this.gyroStatus = 'denied';
      this.emitHud();
      return 'denied';
    }
  }

  public recalibrateGyro(): void {
    if (this.gyroCalibTimer !== null) {
      clearTimeout(this.gyroCalibTimer);
      this.gyroCalibTimer = null;
    }
    this.gyroCalibSamples = [];
    this.gyroCalibrating = true;
    this.gyroQPrevValid = false;
    this.lastMotionTimestamp = 0;
    this.lastOrientTimestamp = 0;
    this.gyroSmoothYawRate = 0;
    this.gyroSmoothPitchRate = 0;
    this.gyroTestX = 0;
    this.gyroTestY = 0;
    this.gyroCalibTimer = setTimeout(() => {
      this.gyroCalibTimer = null;
      if (this.gyroCalibSamples.length >= 3) {
        let sumY = 0;
        let sumP = 0;
        for (const s of this.gyroCalibSamples) {
          sumY += s.yaw;
          sumP += s.pitch;
        }
        // Clamp bias so moving the phone during calibration never causes runaway drift
        this.gyroBiasYaw = THREE.MathUtils.clamp(sumY / this.gyroCalibSamples.length, -1.5, 1.5);
        this.gyroBiasPitch = THREE.MathUtils.clamp(sumP / this.gyroCalibSamples.length, -1.5, 1.5);
      } else {
        this.gyroBiasYaw = 0;
        this.gyroBiasPitch = 0;
      }
      this.gyroCalibrating = false;
    }, 360);
  }

  private resetGyroTiming(): void {
    this.lastMotionTimestamp = 0;
    this.lastOrientTimestamp = 0;
    this.gyroQPrevValid = false;
    this.gyroSmoothYawRate = 0;
    this.gyroSmoothPitchRate = 0;
  }

  private startGyroIfPermitted(): void {
    if (this.gyroListenerAttached || this.gyroStatus === 'denied' || this.gyroStatus === 'unsupported') {
      return;
    }
    if (typeof window === 'undefined' || (!('DeviceMotionEvent' in window) && !('DeviceOrientationEvent' in window))) {
      this.gyroStatus = 'unsupported';
      this.emitHud();
      return;
    }
    const dm = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    const dor = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof dm?.requestPermission === 'function' || typeof dor?.requestPermission === 'function') {
      // iOS 13+ requires user gesture — keep hint so user can tap permission button
      this.gyroStatus = 'needs_permission';
      this.emitHud();
      return;
    }
    this.attachGyroListeners();
    this.recalibrateGyro();
    this.emitHud();
  }

  private handleGyroOrientationChange = (): void => {
    this.resetGyroTiming();
    this.emitHud();
  };

  private attachGyroListeners(): void {
    if (this.gyroListenerAttached) return;
    this.gyroListenerAttached = true;
    this.gyroSeenMotionNonZero = false;
    this.lastMotionNonZeroAt = 0;
    this.gyroSeenOrientNonZero = false;
    this.gyroHasSignal = false;
    this.gyroGravValid = false;
    this.gyroSource = 'none';
    this.gyroStatus = 'listening';
    this.gyroEventCount = 0;
    this.gyroHzWindowStart = performance.now();
    this.gyroHz = 0;
    this.resetGyroTiming();
    window.addEventListener('devicemotion', this.handleDeviceMotion);
    window.addEventListener('deviceorientation', this.handleDeviceOrientation);
    window.addEventListener('orientationchange', this.handleGyroOrientationChange);
    try {
      screen.orientation?.addEventListener?.('change', this.handleGyroOrientationChange);
    } catch {
      // ignore on older WebViews
    }
  }

  private stopGyro(): void {
    if (this.gyroCalibTimer !== null) {
      clearTimeout(this.gyroCalibTimer);
      this.gyroCalibTimer = null;
    }
    if (this.gyroListenerAttached) {
      window.removeEventListener('devicemotion', this.handleDeviceMotion);
      window.removeEventListener('deviceorientation', this.handleDeviceOrientation);
      window.removeEventListener('orientationchange', this.handleGyroOrientationChange);
      try {
        screen.orientation?.removeEventListener?.('change', this.handleGyroOrientationChange);
      } catch {
        // ignore on older WebViews
      }
      this.gyroListenerAttached = false;
    }
    this.gyroStatus = 'off';
    this.gyroSource = 'none';
    this.gyroHasSignal = false;
    this.gyroSeenMotionNonZero = false;
    this.lastMotionNonZeroAt = 0;
    this.gyroSeenOrientNonZero = false;
    this.gyroGravValid = false;
    this.gyroOrientUpTime = 0;
    this.gyroHz = 0;
    this.gyroEventCount = 0;
    this.gyroTestX = 0;
    this.gyroTestY = 0;
    this.resetGyroTiming();
    this.emitHud();
  }

  private getScreenAngle(): number {
    let angle = 0;
    const so = typeof screen !== 'undefined' ? screen.orientation : undefined;
    if (so && typeof so.angle === 'number') {
      angle = so.angle;
    } else {
      const legacy = (window as unknown as { orientation?: number }).orientation;
      if (typeof legacy === 'number') angle = legacy;
    }
    const norm = ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
    if (norm !== 0) return norm;

    // Fallback for WebViews/iframes that report angle === 0 while actually in landscape
    if (so?.type === 'landscape-primary') return 90;
    if (so?.type === 'landscape-secondary') return 270;
    if (so?.type === 'portrait-secondary') return 180;

    if (typeof window !== 'undefined' && window.innerWidth > window.innerHeight * 1.15) {
      // Pick 90 vs 270 using gravity/up axis when available so camera rotation never flips upside-down
      if (this.gyroOrientUpTime > 0 && performance.now() - this.gyroOrientUpTime < 1500) {
        return this.gyroOrientUpX < -0.25 ? 270 : 90;
      }
      if (this.gyroGravValid) {
        return this.gyroGravX < -0.8 ? 270 : 90;
      }
      return 90;
    }
    return 0;
  }

  private getScreenBasis(angle: number): { suX: number; suY: number; srX: number; srY: number } {
    if (angle === 90) {
      // Landscape-primary (top/camera on left): device +X is screen-up, device -Y is screen-right
      return { suX: 1, suY: 0, srX: 0, srY: -1 };
    }
    if (angle === 270) {
      // Landscape-secondary (top/camera on right): device -X is screen-up, device +Y is screen-right
      return { suX: -1, suY: 0, srX: 0, srY: 1 };
    }
    if (angle === 180) {
      // Portrait upside-down
      return { suX: 0, suY: -1, srX: -1, srY: 0 };
    }
    // Portrait upright (0 deg)
    return { suX: 0, suY: 1, srX: 1, srY: 0 };
  }

  private recordGyroSampleRate(now: number): void {
    this.gyroEventCount += 1;
    const elapsed = now - this.gyroHzWindowStart;
    if (elapsed >= 500) {
      this.gyroHz = Math.round((this.gyroEventCount * 1000) / elapsed);
      this.gyroEventCount = 0;
      this.gyroHzWindowStart = now;
    } else if (this.gyroHz === 0 && this.gyroEventCount >= 4 && elapsed >= 40) {
      this.gyroHz = Math.round((this.gyroEventCount * 1000) / elapsed);
    }
  }

  /**
   * 3D Player-Space projection (gold-standard FPS gyro):
   * - Yaw rotates around gravity-aligned worldUp (works at flat, 45°, or upright grips).
   * - Pitch rotates around screenRight (tilting top of screen away/toward face aims up/down).
   */
  private projectPlayerSpace(
    wx: number,
    wy: number,
    wz: number,
    upX: number | null,
    upY: number | null,
    upZ: number | null,
  ): { yawRate: number; pitchRate: number } {
    const angle = this.getScreenAngle();
    const { suX, suY, srX, srY } = this.getScreenBasis(angle);

    let ux = suX;
    let uy = suY;
    let uz = 0;

    if (upX !== null && upY !== null && upZ !== null) {
      const mag = Math.hypot(upX, upY, upZ);
      if (mag > 0.1) {
        ux = upX / mag;
        uy = upY / mag;
        uz = upZ / mag;
      }
    } else if (this.gyroOrientUpTime > 0 && performance.now() - this.gyroOrientUpTime < 1200) {
      // Sign-unambiguous, drift-free gravity vector derived from orientation quaternion
      ux = this.gyroOrientUpX;
      uy = this.gyroOrientUpY;
      uz = this.gyroOrientUpZ;
    } else if (this.gyroGravValid) {
      const mag = Math.hypot(this.gyroGravX, this.gyroGravY, this.gyroGravZ);
      if (mag > 0.5) {
        ux = this.gyroGravX / mag;
        uy = this.gyroGravY / mag;
        uz = this.gyroGravZ / mag;
      }
    }

    const yawRate = wx * ux + wy * uy + wz * uz;

    // Orthogonalize screenRight against worldUp so tilted/sideways grips keep yaw & pitch decoupled
    const srDotUp = srX * ux + srY * uy;
    let rx = srX - srDotUp * ux;
    let ry = srY - srDotUp * uy;
    let rz = -srDotUp * uz;
    const rLen = Math.hypot(rx, ry, rz);
    if (rLen > 0.25) {
      rx /= rLen;
      ry /= rLen;
      rz /= rLen;
    } else {
      rx = srX;
      ry = srY;
      rz = 0;
    }
    const pitchRate = wx * rx + wy * ry + wz * rz;
    return { yawRate, pitchRate };
  }

  private applyGyroRates(rawYawDegPerSec: number, rawPitchDegPerSec: number, dtSec: number): void {
    // Guard against NaN/Infinity or hardware MEMS glitch spikes
    if (!Number.isFinite(rawYawDegPerSec) || !Number.isFinite(rawPitchDegPerSec)) return;
    const clampedYaw = THREE.MathUtils.clamp(rawYawDegPerSec, -600, 600);
    const clampedPitch = THREE.MathUtils.clamp(rawPitchDegPerSec, -600, 600);

    if (this.gyroCalibrating) {
      // Only sample stationary noise during calibration window
      if (Math.hypot(clampedYaw, clampedPitch) < 3.0) {
        this.gyroCalibSamples.push({ yaw: clampedYaw, pitch: clampedPitch });
      }
    } else if (Math.hypot(clampedYaw - this.gyroBiasYaw, clampedPitch - this.gyroBiasPitch) < 0.22) {
      // Gentle thermal-drift cancellation that preserves slow sniper micro-tracking
      this.gyroBiasYaw = THREE.MathUtils.clamp(this.gyroBiasYaw * 0.996 + clampedYaw * 0.004, -1.2, 1.2);
      this.gyroBiasPitch = THREE.MathUtils.clamp(this.gyroBiasPitch * 0.996 + clampedPitch * 0.004, -1.2, 1.2);
    }

    let yawRate = clampedYaw - this.gyroBiasYaw;
    let pitchRate = clampedPitch - this.gyroBiasPitch;

    // Continuous soft deadzone prevents jitter without abrupt micro-aim snapping
    const dz = Math.max(0, Math.min(2.5, this.settings.gyroDeadzone ?? 0.16));
    if (dz > 0.001) {
      yawRate = Math.abs(yawRate) <= dz ? 0 : yawRate > 0 ? yawRate - dz : yawRate + dz;
      pitchRate = Math.abs(pitchRate) <= dz ? 0 : pitchRate > 0 ? pitchRate - dz : pitchRate + dz;
    }

    // Frame-rate independent exponential smoothing (matches 60Hz baseline on 120Hz phones)
    const smooth = Math.min(0.9, Math.max(0, this.settings.gyroSmoothing ?? 0.15));
    const alpha = smooth <= 0.001 ? 1.0 : 1 - Math.pow(smooth, dtSec * 60);
    this.gyroSmoothYawRate += (yawRate - this.gyroSmoothYawRate) * alpha;
    this.gyroSmoothPitchRate += (pitchRate - this.gyroSmoothPitchRate) * alpha;

    if (!this.settings.gyroEnabled) return;

    const pitchMult = Math.max(0.3, Math.min(1.8, this.settings.gyroPitchMult ?? 1.0));
    const signX = this.settings.gyroInvertX ? -1 : 1;
    const signY = this.settings.gyroInvertY ? -1 : 1;

    // W3C right-hand rule unified direction:
    // +yawRate (turning phone LEFT) -> +dyaw (camera LEFT in Three.js)
    // -pitchRate (tilting top of screen AWAY from face) -> +dpitch (camera UP in Three.js)
    const dyawDir = this.gyroSmoothYawRate * signX;
    const dpitchDir = -this.gyroSmoothPitchRate * pitchMult * signY;

    // Keep live Settings aim-test reticle 100% identical to in-game camera direction
    const testGain = 0.022 * this.settings.gyroSens;
    this.gyroTestX = THREE.MathUtils.clamp(
      this.gyroTestX - dyawDir * dtSec * testGain,
      -1,
      1,
    );
    this.gyroTestY = THREE.MathUtils.clamp(
      this.gyroTestY - dpitchDir * dtSec * testGain,
      -1,
      1,
    );

    if (!this.inGame || this.paused || this.chatOpen || !this.alive) return;
    if (this.settings.gyroMode === 'ads' && !this.adsHeld && this.scopeStage === 0) return;

    const zoomScale =
      this.scopeStage === 2
        ? this.settings.scopeSensMult * 0.55
        : this.scopeStage === 1
          ? this.settings.scopeSensMult
          : this.adsHeld
            ? this.settings.gyroAdsMult
            : 1.0;

    const radPerDeg = Math.PI / 180;
    const gain = this.settings.gyroSens * zoomScale * radPerDeg;

    const dyaw = dyawDir * dtSec * gain;
    const dpitch = dpitchDir * dtSec * gain;

    this.yaw += dyaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dpitch, -1.48, 1.48);
    this.swayX = THREE.MathUtils.clamp(this.swayX + dyaw * 0.45, -0.055, 0.055);
    this.swayY = THREE.MathUtils.clamp(this.swayY - dpitch * 0.45, -0.045, 0.045);
  }

  private handleDeviceMotion = (e: DeviceMotionEvent): void => {
    const rr = e.rotationRate;
    if (!rr || (rr.alpha === null && rr.beta === null && rr.gamma === null)) return;

    const now = performance.now();
    const measuredDt = this.lastMotionTimestamp > 0 ? (now - this.lastMotionTimestamp) / 1000 : 1 / 60;
    const eventDt = e.interval && e.interval > 0 ? (e.interval > 1 ? e.interval / 1000 : e.interval) : measuredDt;
    const dtSec = Math.min(0.05, Math.max(0.004, measuredDt > 0.003 && measuredDt < 0.06 ? measuredDt : eventDt));
    this.lastMotionTimestamp = now;

    // W3C rotationRate vector in device frame (deg/s): X=beta, Y=gamma, Z=alpha
    const wx = rr.beta ?? 0;
    const wy = rr.gamma ?? 0;
    const wz = rr.alpha ?? 0;

    const mag = Math.abs(wx) + Math.abs(wy) + Math.abs(wz);
    if (mag > 0.05) {
      this.gyroSeenMotionNonZero = true;
      this.lastMotionNonZeroAt = now;
    }

    // Fallback gravity vector (auto-align sign against DeviceOrientation whenever both are live!)
    const acc = e.accelerationIncludingGravity;
    if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
      const amag = Math.hypot(acc.x, acc.y, acc.z);
      if (amag > 4.0 && amag < 18.0) {
        if (this.gyroOrientUpTime > 0 && now - this.gyroOrientUpTime < 1200) {
          const dot =
            (acc.x / amag) * this.gyroOrientUpX +
            (acc.y / amag) * this.gyroOrientUpY +
            (acc.z / amag) * this.gyroOrientUpZ;
          if (Math.abs(dot) > 0.65) {
            this.gyroGravitySign = dot >= 0 ? 1 : -1;
          }
        }
        const gSign = this.gyroGravitySign;
        const gx = acc.x * gSign;
        const gy = acc.y * gSign;
        const gz = acc.z * gSign;
        if (!this.gyroGravValid) {
          this.gyroGravX = gx;
          this.gyroGravY = gy;
          this.gyroGravZ = gz;
          this.gyroGravValid = true;
        } else {
          this.gyroGravX = this.gyroGravX * 0.9 + gx * 0.1;
          this.gyroGravY = this.gyroGravY * 0.9 + gy * 0.1;
          this.gyroGravZ = this.gyroGravZ * 0.9 + gz * 0.1;
        }
      }
    }

    // If devicemotion only sends literal zeros while orientation delivers live movement, defer to orientation
    if (!this.gyroSeenMotionNonZero && this.gyroSeenOrientNonZero) return;

    this.gyroHasSignal = true;
    this.gyroSource = 'motion';
    if (this.gyroStatus !== 'active') this.gyroStatus = 'active';
    this.recordGyroSampleRate(now);

    const { yawRate, pitchRate } = this.projectPlayerSpace(wx, wy, wz, null, null, null);
    this.applyGyroRates(yawRate, pitchRate, dtSec);
  };

  private handleDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (e.alpha === null && e.beta === null && e.gamma === null) return;

    const now = performance.now();
    const d2r = Math.PI / 180;
    // W3C DeviceOrientation intrinsic Z-X'-Y'' -> Three.js Euler(beta, gamma, alpha, 'ZXY')
    _gyroEuler.set((e.beta ?? 0) * d2r, (e.gamma ?? 0) * d2r, (e.alpha ?? 0) * d2r, 'ZXY');
    _gyroQCurr.setFromEuler(_gyroEuler);

    // ALWAYS cache the pure, sign-unambiguous world-up vector in device frame for devicemotion!
    _gyroUpVec.set(0, 0, 1).applyQuaternion(_gyroQDelta.copy(_gyroQCurr).invert());
    const uMag = _gyroUpVec.length();
    if (uMag > 0.1) {
      this.gyroOrientUpX = _gyroUpVec.x / uMag;
      this.gyroOrientUpY = _gyroUpVec.y / uMag;
      this.gyroOrientUpZ = _gyroUpVec.z / uMag;
      this.gyroOrientUpTime = now;
    }

    // Prefer hardware devicemotion gyroscope rates whenever actively reporting; auto-failover if silent > 350ms
    if (this.gyroSeenMotionNonZero && now - this.lastMotionNonZeroAt < 350) return;

    const dtSec =
      this.lastOrientTimestamp > 0
        ? Math.min(0.06, Math.max(0.008, (now - this.lastOrientTimestamp) / 1000))
        : 1 / 60;
    this.lastOrientTimestamp = now;

    if (!this.gyroQPrevValid) {
      _gyroQPrev.copy(_gyroQCurr);
      this.gyroQPrevValid = true;
      return;
    }

    // Local device rotation delta: qDelta = qPrev^-1 * qCurr
    _gyroQDelta.copy(_gyroQPrev).invert().multiply(_gyroQCurr);
    _gyroQPrev.copy(_gyroQCurr);

    // Ensure shortest-arc quaternion representation
    if (_gyroQDelta.w < 0) {
      _gyroQDelta.set(-_gyroQDelta.x, -_gyroQDelta.y, -_gyroQDelta.z, -_gyroQDelta.w);
    }

    const wClamped = Math.min(1, _gyroQDelta.w);
    const sinHalf = Math.sqrt(Math.max(0, 1 - wClamped * wClamped));
    let wx = 0;
    let wy = 0;
    let wz = 0;
    if (sinHalf > 1e-6) {
      const angleDegPerSec = (2 * Math.acos(wClamped) * (180 / Math.PI)) / dtSec;
      wx = (_gyroQDelta.x / sinHalf) * angleDegPerSec;
      wy = (_gyroQDelta.y / sinHalf) * angleDegPerSec;
      wz = (_gyroQDelta.z / sinHalf) * angleDegPerSec;
    }

    if (Math.abs(wx) + Math.abs(wy) + Math.abs(wz) > 0.25) {
      this.gyroSeenOrientNonZero = true;
    }

    this.gyroHasSignal = true;
    this.gyroSource = 'orientation';
    if (this.gyroStatus !== 'active') this.gyroStatus = 'active';
    this.recordGyroSampleRate(now);

    // Reuse cached world-up vector in local device coords (already computed above)
    const { yawRate, pitchRate } = this.projectPlayerSpace(
      wx,
      wy,
      wz,
      this.gyroOrientUpX,
      this.gyroOrientUpY,
      this.gyroOrientUpZ,
    );
    this.applyGyroRates(yawRate, pitchRate, dtSec);
  };

  public setTouchMode(enabled: boolean): void {
    this.touchMode = enabled;
    if (!enabled) {
      this.resetTouchInputs();
    }
  }

  public resetTouchInputs(): void {
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchCrouch = false;
    this.touchFireHeld = false;
  }

  public resetAllInputs(): void {
    this.keys.clear();
    this.fireHeld = false;
    this.adsHeld = false;
    this.draggingLook = false;
    this.scopeStage = 0;
    this.jumpBufferTimer = 0;
    this.crouching = false;
    this.sprinting = false;
    this.slideTimer = 0;
    this.resetTouchInputs();
  }

  public setTouchMove(x: number, y: number): void {
    if (!this.alive) {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      return;
    }
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public addTouchLook(dx: number, dy: number): void {
    if (!this.inGame || this.paused || this.chatOpen) return;
    soundEngine.unlock();
    const zoomScale =
      this.scopeStage === 2
        ? this.settings.scopeSensMult * 0.58
        : this.scopeStage === 1
          ? this.settings.scopeSensMult
          : this.adsHeld
            ? this.settings.adsSensMult
            : 1.0;
    const sens = 0.0044 * this.settings.touchSensitivity * zoomScale;
    const ySign = this.settings.invertY ? -1 : 1;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * ySign, -1.48, 1.48);
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.0009, -0.055, 0.055);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.0009, -0.045, 0.045);
  }

  public setTouchFire(down: boolean): void {
    if (!this.alive && down) {
      this.touchFireHeld = false;
      return;
    }
    soundEngine.unlock();
    this.touchFireHeld = down;
    if (down) this.tryFire();
  }

  public triggerTouchJump(): void {
    if (!this.inGame || this.paused || this.chatOpen) return;
    soundEngine.unlock();
    this.jumpBufferTimer = 0.14;
  }

  public toggleTouchCrouch(): boolean {
    if (!this.inGame || this.paused || this.chatOpen) return this.touchCrouch;
    this.touchCrouch = !this.touchCrouch;
    return this.touchCrouch;
  }

  public toggleTouchAds(): void {
    if (!this.inGame || this.paused || this.chatOpen) return;
    soundEngine.unlock();
    if (WEAPONS[this.weapon].hasScope) {
      this.scopeStage = this.scopeStage === 0 ? 1 : this.scopeStage === 1 ? 2 : 0;
      this.adsHeld = this.scopeStage > 0;
    } else {
      this.adsHeld = !this.adsHeld;
    }
  }

  public triggerTouchReload(): void {
    soundEngine.unlock();
    this.startReload();
  }

  public triggerTouchGrenade(): void {
    soundEngine.unlock();
    this.throwGrenade();
  }

  public triggerTouchInspect(): void {
    if (!this.inGame || !this.alive) return;
    soundEngine.unlock();
    this.inspectTimer = 2.4;
    soundEngine.playInspect();
  }

  public setChatOpen(open: boolean): void {
    this.chatOpen = open;
    if (open) {
      this.resetAllInputs();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    this.resetGyroTiming();
    if (p) {
      this.resetAllInputs();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
  }

  public requestLock(): void {
    soundEngine.unlock();
    if (this.touchMode || !this.inGame || this.paused || this.chatOpen) return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Fallback drag-look works seamlessly
    }
  }

  public previewMap(mapId: MapId): void {
    if (!this.inGame && mapId !== this.activeMapId) {
      this.loadMap(mapId);
    }
  }

  public setLoadout(list: WeaponId[]): void {
    if (list.length === 5) {
      this.loadout = [...list];
    }
  }

  public clearLobbyError(): void {
    this.lobbyError = null;
    this.emitHud();
  }

  public createRoom(opts: {
    roomName: string;
    mapId: MapId;
    mode: GameMode;
    maxPlayers: number;
    targetScore: number;
    password?: string;
    withBots?: boolean;
    name: string;
    team: TeamId;
    weapon: WeaponId;
    characterId?: CharacterId;
  }): void {
    soundEngine.unlock();
    this.lobbyError = null;
    this.send({ type: 'create_room', ...opts });
  }

  public joinLobby(opts: {
    roomId: string;
    name: string;
    team: TeamId;
    weapon: WeaponId;
    characterId?: CharacterId;
    password?: string;
  }): void {
    soundEngine.unlock();
    this.lobbyError = null;
    this.send({ type: 'join_lobby', ...opts });
  }

  public leaveLobby(): void {
    this.send({ type: 'leave_lobby' });
    this.lobby = null;
    this.lobbyError = null;
    this.emitHud();
  }

  public setLobbyReady(ready: boolean): void {
    this.send({ type: 'lobby_ready', ready });
  }

  public setLobbyTeam(team: TeamId): void {
    this.myTeam = team;
    this.send({ type: 'lobby_team', team });
  }

  public setLobbyWeapon(weapon: WeaponId): void {
    this.send({ type: 'lobby_weapon', weapon });
  }

  public setLobbyCharacter(characterId: CharacterId): void {
    this.send({ type: 'lobby_character', characterId });
  }

  public updateLobbySettings(opts: {
    mapId: MapId;
    mode: GameMode;
    targetScore: number;
    maxPlayers: number;
  }): void {
    this.send({ type: 'lobby_settings', ...opts });
  }

  public setLobbyBots(count: number): void {
    this.send({ type: 'lobby_set_bots', count });
  }

  public startLobbyMatch(): void {
    soundEngine.unlock();
    this.send({ type: 'lobby_start' });
  }

  public joinMatch(opts: {
    roomId: string;
    name: string;
    team: TeamId;
    mapId: MapId;
    mode: GameMode;
    weapon: WeaponId;
    characterId?: CharacterId;
    withBots?: boolean;
    password?: string;
  }): void {
    soundEngine.unlock();
    this.lobbyError = null;
    this.myTeam = opts.team;
    this.equipWeaponLocal(opts.weapon, false);
    this.send({
      type: 'join',
      roomId: opts.roomId,
      name: opts.name,
      team: opts.team,
      mapId: opts.mapId,
      mode: opts.mode,
      weapon: opts.weapon,
      characterId: opts.characterId,
      withBots: opts.withBots,
      password: opts.password,
    });
    this.inGame = true;
    this.paused = false;
    this.chatOpen = false;
    this.emitHud();
    setTimeout(() => this.requestLock(), 80);
  }

  public leaveMatch(): void {
    this.send({ type: 'leave_match' });
    this.inGame = false;
    this.paused = false;
    this.chatOpen = false;
    this.lobby = null;
    this.clearRemotePlayers();
    this.clearDecals();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  public sendChat(text: string): void {
    const t = text.trim();
    if (!t) return;
    this.send({ type: 'chat', text: t });
  }

  public setBotCount(count: number): void {
    this.send({ type: 'set_bots', count });
  }

  public switchMapInGame(mapId: MapId, mode: GameMode): void {
    this.send({ type: 'change_map', mapId, mode });
  }

  public switchTeam(team: TeamId): void {
    this.myTeam = team;
    this.send({ type: 'switch_team', team });
  }

  public selectWeapon(w: WeaponId): void {
    if (!this.inGame || !this.alive) return;
    if (this.weapon === w) return;
    this.equipWeaponLocal(w, true);
  }

  public toggleMute(): boolean {
    soundEngine.muted = !soundEngine.muted;
    return soundEngine.muted;
  }

  private equipWeaponLocal(w: WeaponId, notify: boolean): void {
    this.weapon = w;
    this.isReloading = false;
    this.scopeStage = 0;
    this.adsHeld = false;
    this.inspectTimer = 0;
    this.drawTimer = notify ? 0.34 : 0;
    this.viewModels.forEach((vm, id) => {
      vm.group.visible = id === w;
      if (id === w) this.activeViewModel = vm;
    });
    if (notify) {
      soundEngine.playEquip(WEAPONS[w].categoryKey);
      this.send({ type: 'switch_weapon', weapon: w });
    }
  }

  private rebuildViewModel(w: WeaponId): void {
    const prev = this.viewModels.get(w);
    const wasVisible = prev ? prev.group.visible : w === this.weapon;
    if (prev) {
      this.weaponPivot.remove(prev.group);
      prev.dispose();
    }
    const next = buildWeaponModel(w, true);
    next.group.visible = wasVisible;
    this.viewModels.set(w, next);
    this.weaponPivot.add(next.group);
    if (this.weapon === w) {
      this.activeViewModel = next;
    }
  }

  private loadMap(mapId: MapId): void {
    if (this.builtMap) {
      this.scene.remove(this.builtMap.group);
      this.builtMap.dispose();
      this.builtMap = null;
    }
    this.clearDecals();
    this.activeMapId = mapId;
    const def = MAPS[mapId];
    this.builtMap = buildMapScene(def, this.mats, this.isSoftwareGl || !this.settings.shadows);
    this.builtMap.ambientParticles.visible = this.settings.ambientParticles;
    this.scene.add(this.builtMap.group);
    this.scene.background = new THREE.Color(def.theme.skyHorizon);
    this.scene.fog = new THREE.FogExp2(def.theme.fogColor, def.theme.fogDensity);
    this.renderer.toneMappingExposure = Math.max(0.55, Math.min(1.8, def.theme.exposure + this.settings.exposureOffset));
    // Sync viewmodel 3-point lighting with active map's sun & sky bounce
    this.viewHemi.color.setHex(def.theme.hemiSky);
    this.viewHemi.groundColor.setHex(def.theme.hemiGround);
    this.viewKey.color.setHex(def.theme.sunColor);
    this.viewRim.color.setHex(def.theme.fillColor);
    this.applyShadowsSetting();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private clearDecals(): void {
    for (const d of this.decals) {
      d.visible = false;
    }
    this.decalCursor = 0;
  }

  private clearRemotePlayers(): void {
    for (const rv of this.remoteVisuals.values()) {
      this.scene.remove(rv.rig.root);
      this.scene.remove(rv.shadow);
      rv.rig.dispose();
    }
    this.remoteVisuals.clear();
  }

  private connectSocket(): void {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.emitHud();
    };

    ws.onclose = () => {
      this.connected = false;
      this.emitHud();
      if (!this.disposed) {
        setTimeout(() => this.connectSocket(), 2000);
      }
    };

    ws.onmessage = (ev) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(ev.data as string) as ServerMessage;
      } catch {
        return;
      }
      this.handleServerMessage(msg);
    };
  }

  private send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private handleServerMessage(msg: ServerMessage): void {
    if (msg.type === 'pong') {
      if (typeof msg.t === 'number') {
        const rtt = Math.max(1, Math.min(999, Date.now() - msg.t));
        this.ping = Math.round(this.ping * 0.65 + rtt * 0.35);
      }
      return;
    }

    if (msg.type === 'rooms:list') {
      this.rooms = msg.rooms;
      this.emitHud();
      return;
    }

    if (msg.type === 'lobby:state') {
      this.playerId = msg.playerId;
      this.lobby = msg.lobby;
      this.lobbyError = null;
      if (!this.inGame && msg.lobby.mapId !== this.activeMapId) {
        this.loadMap(msg.lobby.mapId);
      }
      this.emitHud();
      return;
    }

    if (msg.type === 'lobby:error') {
      this.lobbyError = msg.message;
      this.emitHud();
      return;
    }

    if (msg.type === 'lobby:left') {
      this.lobby = null;
      this.lobbyError = null;
      this.emitHud();
      return;
    }

    if (msg.type === 'init') {
      this.playerId = msg.playerId;
      this.lobby = null;
      this.lobbyError = null;
      this.inGame = true;
      this.paused = false;
      this.chatOpen = false;
      this.match = msg.match;
      this.players = msg.players;
      this.chat = msg.chat;
      this.killFeed = msg.killFeed;
      this.rooms = msg.rooms;
      this.grenades = msg.grenades;
      this.ammo = msg.ammo;
      this.grenadeCount = msg.grenadeCount;
      const mySnap = msg.players.find((p) => p.id === msg.playerId);
      if (mySnap) {
        this.myTeam = mySnap.team;
        this.equipWeaponLocal(mySnap.weapon, false);
      }

      if (msg.match.mapId !== this.activeMapId) {
        this.loadMap(msg.match.mapId);
      }
      const me = msg.players.find((p) => p.id === this.playerId);
      if (me) {
        this.px = me.x;
        this.py = me.y;
        this.pz = me.z;
        this.yaw = me.yaw;
        this.pitch = me.pitch;
        this.hp = me.hp;
        this.armor = me.armor;
        this.alive = me.alive;
        this.myTeam = me.team;
      }
      this.matchXpEarned = 0;
      this.playtimeXpAccum = 0;
      this.lastRoundOver = Boolean(msg.match.roundOver);
      this.clearRemotePlayers();
      this.syncRemoteVisuals(msg.players);
      this.emitHud();
      return;
    }

    if (msg.type === 'match:changed') {
      this.match = msg.match;
      this.players = msg.players;
      this.grenades = msg.grenades;
      this.matchXpEarned = 0;
      this.playtimeXpAccum = 0;
      this.lastRoundOver = Boolean(msg.match.roundOver);
      if (msg.match.mapId !== this.activeMapId) {
        this.loadMap(msg.match.mapId);
      }
      this.clearRemotePlayers();
      this.syncRemoteVisuals(msg.players);
      this.emitHud();
      return;
    }

    if (msg.type === 'snapshot') {
      const wasRoundOver = this.lastRoundOver;
      this.match = msg.match;
      this.players = msg.players;
      this.grenades = msg.grenades;
      this.lastRoundOver = Boolean(msg.match.roundOver);
      const me = msg.players.find((p) => p.id === this.playerId);
      if (me) {
        const wasAlive = this.alive;
        this.hp = me.hp;
        this.armor = me.armor;
        this.alive = me.alive;
        this.respawnIn = me.respawnIn;
        this.myTeam = me.team;
        if (wasAlive && !me.alive) {
          this.resetAllInputs();
        }
      }
      if (!wasRoundOver && msg.match.roundOver && this.inGame) {
        const won =
          msg.match.mode === 'tdm'
            ? msg.match.winner === this.myTeam
            : msg.match.winner === me?.name || msg.match.winner === this.playerId;
        const reward = XP_REWARDS.matchComplete + (won ? XP_REWARDS.matchWin : 0);
        this.grantXp(
          reward,
          won ? 'Zafer! · Maç Tamamlandı' : 'Maç Tamamlandı',
          { matchesPlayed: 1, wins: won ? 1 : 0 },
          true
        );
      }
      this.syncRemoteVisuals(msg.players);
      this.syncGrenades(msg.grenades);
      return;
    }

    if (msg.type === 'player:joined') {
      const exists = this.players.some((p) => p.id === msg.player.id);
      if (!exists) this.players.push(msg.player);
      this.syncRemoteVisuals(this.players);
      return;
    }

    if (msg.type === 'player:left') {
      this.players = this.players.filter((p) => p.id !== msg.playerId);
      const rv = this.remoteVisuals.get(msg.playerId);
      if (rv) {
        this.scene.remove(rv.rig.root);
        this.scene.remove(rv.shadow);
        this.remoteVisuals.delete(msg.playerId);
      }
      return;
    }

    if (msg.type === 'player:respawned') {
      const p = msg.player;
      this.px = p.x;
      this.py = p.y;
      this.pz = p.z;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.yaw = p.yaw;
      this.pitch = 0;
      this.hp = p.hp;
      this.armor = p.armor;
      this.alive = true;
      this.ammo = msg.ammo;
      this.grenadeCount = msg.grenadeCount;
      this.isReloading = false;
      this.resetAllInputs();
      this.emitHud();
      return;
    }

    if (msg.type === 'ammo:sync') {
      this.ammo[msg.weapon] = { mag: msg.mag, reserve: msg.reserve };
      this.grenadeCount = msg.grenadeCount;
      return;
    }

    if (msg.type === 'shot:event') {
      if (msg.shooterId !== this.playerId) {
        this.spawnTracer(msg.ox, msg.oy - 0.12, msg.oz, msg.hx, msg.hy, msg.hz, WEAPONS[msg.weapon].tracerColor);
        const rv = this.remoteVisuals.get(msg.shooterId);
        if (rv) rv.rig.triggerMuzzleFlash();
        if (msg.hitSurface === 'world') {
          this.spawnImpact(msg.hx, msg.hy, msg.hz, msg.nx, msg.ny, msg.nz, true);
        } else if (msg.hitSurface === 'player') {
          this.spawnBloodBurst(msg.hx, msg.hy, msg.hz, msg.headshot);
        }
        // Spatialized audio for remote gunshots with distance air-absorption filtering
        const dist = Math.hypot(msg.ox - this.px, msg.oz - this.pz);
        const vol = Math.max(0, 1 - dist / 72) * 0.82;
        const rightX = Math.cos(this.yaw);
        const rightZ = -Math.sin(this.yaw);
        const dirLen = Math.max(0.5, dist);
        const pan = ((msg.ox - this.px) * rightX + (msg.oz - this.pz) * rightZ) / dirLen;
        soundEngine.playGunshot(msg.weapon, vol, pan, undefined, dist);
      }
      return;
    }

    if (msg.type === 'hit:confirm') {
      this.hitmarkerAlpha = 1.0;
      this.hitmarkerKind = msg.killed ? 'kill' : msg.headshot ? 'head' : 'body';
      soundEngine.playHitmarker(msg.headshot, msg.killed);
      const victim = this.players.find((p) => p.id === msg.victimId);
      if (victim) {
        this.lastDamagedEnemyId = victim.id;
        this.lastDamagedEnemyUntil = performance.now() + 2600;
        this.worldPopups.push({
          id: this.nextPopupId++,
          damage: Math.round(msg.damage),
          headshot: msg.headshot,
          wx: victim.x + (Math.random() - 0.5) * 0.35,
          wy: victim.y + (msg.headshot ? 1.85 : 1.38),
          wz: victim.z + (Math.random() - 0.5) * 0.35,
          life: 0.78,
          maxLife: 0.78,
        });
      }
      if (msg.killed) {
        const now = performance.now();
        this.killStreak += 1;
        this.killFlashAlpha = 0.85;
        if (now - this.lastKillAt < 5000) {
          this.multiKillCount += 1;
        } else {
          this.multiKillCount = 1;
        }
        this.lastKillAt = now;

        let medalTitle = '';
        let medalSub = '';
        let medalColor = '#f8fafc';
        let chimeTier = 1;
        if (this.multiKillCount >= 4) {
          medalTitle = 'KATLİAM';
          medalSub = `${this.multiKillCount}x Seri`;
          medalColor = '#f59e0b';
          chimeTier = 4;
        } else if (this.multiKillCount === 3) {
          medalTitle = 'ÜÇLÜ LEŞ';
          medalSub = 'Üst Üste 3';
          medalColor = '#fbbf24';
          chimeTier = 3;
        } else if (this.multiKillCount === 2) {
          medalTitle = 'ÇİFTE LEŞ';
          medalSub = 'Üst Üste 2';
          medalColor = '#38bdf8';
          chimeTier = 2;
        } else if (this.killStreak >= 7) {
          medalTitle = 'EFSANE';
          medalSub = `${this.killStreak} Leş Serisi`;
          medalColor = '#f43f5e';
          chimeTier = 4;
        } else if (this.killStreak >= 5) {
          medalTitle = 'DURDURULAMAZ';
          medalSub = `${this.killStreak} Leş Serisi`;
          medalColor = '#f59e0b';
          chimeTier = 3;
        } else if (msg.headshot) {
          medalTitle = 'KAFADAN VURUŞ';
          medalSub = victim?.name ?? 'Rakip';
          medalColor = '#fbbf24';
          chimeTier = 2;
        } else if (WEAPONS[this.weapon].hasScope) {
          medalTitle = 'KESKİN NİŞANCI';
          medalSub = victim?.name ?? 'Rakip';
          medalColor = '#38bdf8';
          chimeTier = 2;
        }
        if (medalTitle) {
          this.medal = { title: medalTitle, subtitle: medalSub, color: medalColor, until: now + 2200 };
          soundEngine.playKillStreak(chimeTier);
        }

        const activeSkin: WeaponSkinDef | null =
          this.activeViewModel?.skin ?? getEquippedSkinDef(this.weapon);
        const fx = getSkinEffectTheme(activeSkin);
        this.killEmblemSeq += 1;
        this.killEmblem = {
          id: this.killEmblemSeq,
          victimName: victim?.name ?? 'Rakip',
          weaponName: WEAPONS[this.weapon].name,
          skinName: activeSkin?.name ?? null,
          label: fx?.killBadgeLabel ?? (msg.headshot ? 'Kafadan' : 'Leş'),
          hex: fx?.killBadgeHex ?? (msg.headshot ? '#fbbf24' : '#f87171'),
          glyph: fx?.iconGlyph ?? 'skull',
          headshot: msg.headshot,
          swatch: activeSkin ? getSkinSwatchCss(activeSkin) : null,
          until: now + 2200,
        };

        this.killToast = {
          text: msg.headshot
            ? `Kafadan Vuruş · ${victim?.name ?? 'Rakip'}`
            : `Öldürüldü · ${victim?.name ?? 'Rakip'}`,
          headshot: msg.headshot,
          until: now + 2100,
        };

        let killXp: number = XP_REWARDS.kill;
        const reasons: string[] = ['Leş'];
        if (msg.headshot) {
          killXp += XP_REWARDS.headshot;
          reasons.push('Kafadan Vuruş');
        }
        if (this.multiKillCount >= 4) {
          killXp += XP_REWARDS.quadKill;
          reasons.push('Katliam');
        } else if (this.multiKillCount === 3) {
          killXp += XP_REWARDS.tripleKill;
          reasons.push('Üçlü Leş');
        } else if (this.multiKillCount === 2) {
          killXp += XP_REWARDS.doubleKill;
          reasons.push('Çifte Leş');
        }
        if (this.killStreak === 7) {
          killXp += XP_REWARDS.streak7;
          reasons.push('7x Seri');
        } else if (this.killStreak === 5) {
          killXp += XP_REWARDS.streak5;
          reasons.push('5x Seri');
        }
        this.grantXp(killXp, reasons.join(' · '), {
          kills: 1,
          headshots: msg.headshot ? 1 : 0,
        });
      }
      return;
    }

    if (msg.type === 'player:damaged') {
      this.hp = msg.hp;
      this.armor = msg.armor;
      this.damageAlpha = 0.95;
      this.screenShake = Math.min(0.18, this.screenShake + 0.08);
      // Calculate damage angle relative to player facing direction
      const toX = msg.ax - this.px;
      const toZ = msg.az - this.pz;
      const worldAng = Math.atan2(-toX, -toZ);
      this.damageAngle = worldAng - this.yaw;
      soundEngine.playDamageTaken();
      return;
    }

    if (msg.type === 'player:killed') {
      this.killFeed.push(msg.entry);
      if (this.killFeed.length > 5) this.killFeed.shift();
      // Track killer info when local player is eliminated
      if (
        msg.entry.victimId === this.playerId ||
        msg.entry.victimName === (this.players.find((p) => p.id === this.playerId)?.name ?? '')
      ) {
        this.alive = false;
        this.resetAllInputs();
        this.killStreak = 0;
        this.multiKillCount = 0;
        const killerSnap = this.players.find((p) => p.name === msg.entry.killerName);
        this.killerInfo = {
          name: msg.entry.killerName,
          weapon: msg.entry.weapon,
          headshot: msg.entry.headshot,
          hpLeft: killerSnap ? Math.max(0, Math.round(killerSnap.hp)) : 0,
        };
      }
      this.emitHud();
      return;
    }

    if (msg.type === 'grenade:explode') {
      this.spawnExplosion(msg.x, msg.y, msg.z);
      const dist = Math.hypot(msg.x - this.px, msg.z - this.pz);
      const vol = Math.max(0.12, 1 - dist / 55);
      soundEngine.playExplosion(vol);
      if (dist < 18) {
        this.screenShake = Math.min(0.42, this.screenShake + (1 - dist / 18) * 0.35);
      }
      return;
    }

    if (msg.type === 'chat:message') {
      this.chat.push(msg.message);
      if (this.chat.length > 35) this.chat.shift();
      this.emitHud();
    }
  }

  private syncRemoteVisuals(players: PlayerSnapshot[]): void {
    const seen = new Set<string>();
    const isTdm = this.match?.mode === 'tdm';

    for (const p of players) {
      if (p.id === this.playerId) continue;
      seen.add(p.id);

      let rv = this.remoteVisuals.get(p.id);
      const charId = sanitizeCharacterId(p.characterId);
      if (!rv || rv.team !== p.team || rv.characterId !== charId) {
        if (rv) {
          this.scene.remove(rv.rig.root);
          this.scene.remove(rv.shadow);
          rv.rig.dispose();
        }
        const showLabel = (isTdm && p.team === this.myTeam) || p.isBot;
        const rig = buildOperatorRig(p.name, p.team, p.isBot, p.weapon, showLabel, charId);
        const shadow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 1.15),
          new THREE.MeshBasicMaterial({ map: this.contactTex, transparent: true, depthWrite: false, opacity: 0.48 })
        );
        shadow.rotation.x = -Math.PI / 2;
        this.scene.add(rig.root);
        this.scene.add(shadow);
        rv = {
          rig,
          shadow,
          tx: p.x,
          ty: p.y,
          tz: p.z,
          tyaw: p.yaw,
          tpitch: p.pitch,
          walkPhase: 0,
          crouching: p.crouching,
          crouchBlend: p.crouching ? 1 : 0,
          team: p.team,
          characterId: charId,
          alive: p.alive,
          deathTimer: 0,
          isBot: p.isBot,
          lastSeenShot: p.lastShotAt,
        };
        rv.rig.root.position.set(p.x, p.y, p.z);
        this.remoteVisuals.set(p.id, rv);
      }

      if (rv.alive && !p.alive) {
        rv.deathTimer = 0.68;
      } else if (!rv.alive && p.alive) {
        rv.deathTimer = 0;
        rv.rig.root.rotation.x = 0;
        rv.rig.root.rotation.z = 0;
      }
      rv.alive = p.alive;
      rv.tx = p.x;
      rv.ty = p.y;
      rv.tz = p.z;
      rv.tyaw = p.yaw;
      rv.tpitch = p.pitch;
      rv.crouching = p.crouching;
      rv.rig.setWeapon(p.weapon);
      rv.rig.root.visible = p.alive || rv.deathTimer > 0;
      rv.shadow.visible = p.alive;
      rv.rig.setFlash(Date.now() - p.hitFlashAt < 95);
    }

    for (const [id, rv] of this.remoteVisuals.entries()) {
      if (!seen.has(id)) {
        this.scene.remove(rv.rig.root);
        this.scene.remove(rv.shadow);
        rv.rig.dispose();
        this.remoteVisuals.delete(id);
      }
    }
  }

  private syncGrenades(list: GrenadeState[]): void {
    const aliveIds = new Set<string>();
    const pulse = 1 + Math.sin(performance.now() * 0.018) * 0.25;
    for (const g of list) {
      aliveIds.add(g.id);
      let entry = this.grenadeMeshes.get(g.id);
      if (!entry) {
        const body = new THREE.Mesh(this.grenadeGeo, this.grenadeMat);
        body.castShadow = true;
        const ring = new THREE.Mesh(this.grenadeRingGeo, this.grenadeRingMat);
        this.scene.add(body);
        this.scene.add(ring);
        entry = { body, ring };
        this.grenadeMeshes.set(g.id, entry);
      }
      entry.body.position.set(g.x, g.y, g.z);
      entry.body.rotation.x += 0.2;
      entry.body.rotation.z += 0.14;
      entry.ring.position.set(g.x, 0.05, g.z);
      entry.ring.scale.setScalar(pulse);
    }
    for (const [id, entry] of this.grenadeMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.body);
        this.scene.remove(entry.ring);
        this.grenadeMeshes.delete(id);
      }
    }
  }

  private initFxPools(): void {
    this.tracerGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.tracerGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracers.push({ mesh, active: false, life: 0, maxLife: 0.085 });
    }

    const surfaces: ImpactSurface[] = ['concrete', 'metal', 'wood', 'glass'];
    for (const s of surfaces) {
      this.decalMats.set(
        s,
        new THREE.MeshBasicMaterial({
          map: getSurfaceDecalTexture(s),
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      );
    }
    const defaultDecalMat = this.decalMats.get('concrete')!;
    for (let i = 0; i < 56; i++) {
      const d = new THREE.Mesh(this.decalGeo, defaultDecalMat);
      d.visible = false;
      this.scene.add(d);
      this.decals.push(d);
    }

    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xf5d08a, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparkPool.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.35,
        gravity: 12,
        grow: -1.5,
      });
    }

    this.smokeTex = getSmokeSpriteTexture();
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.smokeTex,
        color: 0xd8dde5,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.smokeGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.smokePool.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.48,
        gravity: -0.5,
        grow: 2.0,
        isSmoke: true,
      });
    }
  }

  private classifyHitMaterial(x: number, y: number, z: number): ImpactSurface {
    const map = MAPS[this.activeMapId];
    if (!map) return 'concrete';
    const eps = 0.28;
    for (let i = 0; i < map.boxes.length; i++) {
      const b = map.boxes[i];
      if (b.collidable === false) continue;
      if (
        x >= b.x - b.w / 2 - eps &&
        x <= b.x + b.w / 2 + eps &&
        z >= b.z - b.d / 2 - eps &&
        z <= b.z + b.d / 2 + eps &&
        y >= b.y - eps &&
        y <= b.y + b.h + eps
      ) {
        const m = b.mat;
        if (m === 'wood_crate') return 'wood';
        if (m === 'glass_tint' || m === 'ice_concrete') return 'glass';
        if (
          m === 'steel' ||
          m === 'steel_dark' ||
          m === 'container_red' ||
          m === 'container_blue' ||
          m === 'container_amber' ||
          m === 'container_olive' ||
          m === 'hazard' ||
          m === 'temple_gold'
        ) {
          return 'metal';
        }
        return 'concrete';
      }
    }
    for (let i = 0; i < map.props.length; i++) {
      const p = map.props[i];
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < 1.25 && y >= p.y - 0.3 && y <= p.y + 4.5) {
        if (p.kind === 'palm' || p.kind === 'pine') return 'wood';
        if (p.kind === 'barrel' || p.kind === 'radar' || p.kind === 'crane' || p.kind === 'lamp') return 'metal';
      }
    }
    return this.activeMapId === 'kutup_ussu' || this.activeMapId === 'buzul_kanyon' ? 'glass' : 'concrete';
  }

  private spawnSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number,
    scale: number,
    life: number,
    gravity: number,
    grow: number
  ): void {
    const p = this.sparkPool[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % this.sparkPool.length;
    p.active = true;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.gravity = gravity;
    p.grow = grow;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(scale);
    p.mesh.visible = true;
    const mat = p.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(color);
    mat.opacity = 1;
  }

  private spawnTracer(ox: number, oy: number, oz: number, hx: number, hy: number, hz: number, color: number): void {
    _tracerStart.set(ox, oy, oz);
    _tracerEnd.set(hx, hy, hz);
    const dist = _tracerStart.distanceTo(_tracerEnd);
    if (dist < 0.25) return;
    const beamLen = Math.min(dist, 24);
    const t = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracers.length;
    t.active = true;
    t.life = 0.085;
    t.maxLife = 0.085;
    t.mesh.position.set(ox + (hx - ox) * 0.5, oy + (hy - oy) * 0.5, oz + (hz - oz) * 0.5);
    t.mesh.scale.set(1, 1, beamLen);
    t.mesh.lookAt(_tracerEnd);
    t.mesh.visible = true;
    const mat = t.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(color);
    mat.opacity = 0.92;
  }

  private spawnMuzzleSmoke(x: number, y: number, z: number, colorHex = 0xd8dde5, opacity = 0.34): void {
    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
    p.active = true;
    p.vx = (Math.random() - 0.5) * 0.35;
    p.vy = 0.65 + Math.random() * 0.55;
    p.vz = (Math.random() - 0.5) * 0.35;
    p.life = 0.42;
    p.maxLife = 0.42;
    p.gravity = -0.35;
    p.grow = 2.2;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(0.55);
    p.mesh.visible = true;
    const mat = p.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = opacity;
  }

  private spawnImpact(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    addDecal: boolean,
    accentHex?: number
  ): void {
    const surface = this.classifyHitMaterial(x, y, z);
    if (addDecal && this.decals.length > 0) {
      const decal = this.decals[this.decalCursor];
      this.decalCursor = (this.decalCursor + 1) % this.decals.length;
      const mat = this.decalMats.get(surface);
      if (mat) decal.material = mat;
      decal.position.set(x + nx * 0.015, y + ny * 0.015, z + nz * 0.015);
      _v1.set(x + nx, y + ny, z + nz);
      decal.lookAt(_v1);
      decal.rotateZ(Math.random() * Math.PI * 2);
      const ds = surface === 'glass' ? 1.45 : surface === 'metal' ? 0.85 : 1.05;
      decal.scale.setScalar(ds);
      decal.visible = true;
    }

    // Play positional material-specific impact sound
    const dist = Math.hypot(x - this.px, z - this.pz);
    if (dist < 42) {
      const vol = Math.max(0, 1 - dist / 42) * 0.68;
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      const pan = ((x - this.px) * rightX + (z - this.pz) * rightZ) / Math.max(0.5, dist);
      soundEngine.playSurfaceImpact(surface, vol, pan);
    }

    // Surface-specific pooled particles
    const primary =
      surface === 'metal'
        ? 0xffd27a
        : surface === 'wood'
          ? 0x9c6f44
          : surface === 'glass'
            ? 0xbae6fd
            : this.activeMapId === 'kutup_ussu' || this.activeMapId === 'buzul_kanyon'
              ? 0xdbeafe
              : 0xd6cfc2;
    const secondary = surface === 'metal' ? 0xffffff : surface === 'glass' ? 0xe0f2fe : surface === 'wood' ? 0xc29563 : 0x9ca3af;
    const count = surface === 'metal' ? 8 : surface === 'glass' ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const speed = surface === 'metal' ? 4.2 : surface === 'glass' ? 3.5 : 2.6;
      this.spawnSpark(
        x,
        y,
        z,
        (nx + (Math.random() - 0.5) * 1.45) * (speed + Math.random() * 2.8),
        (ny + Math.random() * 1.15) * (speed + Math.random() * 2.6),
        (nz + (Math.random() - 0.5) * 1.45) * (speed + Math.random() * 2.8),
        i % 2 === 0 ? (accentHex !== undefined && i % 4 === 0 ? accentHex : primary) : accentHex !== undefined ? accentHex : secondary,
        surface === 'glass' ? 0.55 + Math.random() * 0.65 : 0.45 + Math.random() * 0.55,
        0.22 + Math.random() * 0.16,
        surface === 'metal' ? 14 : 11,
        -1.35
      );
    }
    // Dust puff on concrete/wood impacts
    if ((surface === 'concrete' || surface === 'wood') && this.smokePool.length > 0) {
      const p = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
      p.active = true;
      p.vx = nx * 0.9 + (Math.random() - 0.5) * 0.4;
      p.vy = ny * 0.6 + 0.4;
      p.vz = nz * 0.9 + (Math.random() - 0.5) * 0.4;
      p.life = 0.34;
      p.maxLife = 0.34;
      p.gravity = 0.2;
      p.grow = 2.4;
      p.mesh.position.set(x + nx * 0.08, y + ny * 0.08, z + nz * 0.08);
      p.mesh.scale.setScalar(0.5);
      p.mesh.visible = true;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(surface === 'wood' ? 0xb48a62 : 0xcbd5e1);
      mat.opacity = 0.32;
    }
  }

  private spawnBloodBurst(x: number, y: number, z: number, headshot: boolean): void {
    const count = headshot ? 12 : 7;
    for (let i = 0; i < count; i++) {
      this.spawnSpark(
        x,
        y,
        z,
        (Math.random() - 0.5) * 4.2,
        1.5 + Math.random() * 3.2,
        (Math.random() - 0.5) * 4.2,
        headshot && i < 4 ? 0xfbbf24 : 0xdc2626,
        headshot ? 1.15 : 0.85,
        0.28 + Math.random() * 0.18,
        14,
        -1.2
      );
    }
  }

  private spawnShellCasing(): void {
    if (!this.activeViewModel) return;
    const mat = this.shellMat;
    const m = new THREE.Mesh(this.shellGeo, mat);
    _v1.set(0.18, -0.1, -0.25).applyQuaternion(this.camera.quaternion).add(this.camera.position);
    m.position.copy(_v1);
    const right = _v2.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const up = _v3.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.scene.add(m);
    this.particles.push({
      mesh: m,
      active: true,
      vx: this.vx * 0.55 + right.x * (2.6 + Math.random()) + up.x * 1.4,
      vy: right.y * 2.5 + up.y * 1.9 + 0.8,
      vz: this.vz * 0.55 + right.z * (2.6 + Math.random()) + up.z * 1.4,
      life: 0.7,
      maxLife: 0.7,
      gravity: 16,
      grow: 0,
      isShell: true,
    });
    if (Math.random() < 0.35) {
      setTimeout(() => soundEngine.playShellClink(), 290 + Math.random() * 140);
    }
  }

  private spawnExplosion(x: number, y: number, z: number): void {
    // Expanding fiery shockwave ring on ground
    const ringGeo = new THREE.RingGeometry(0.4, 0.95, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffc86b,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(x, y + 0.08, z);
    this.scene.add(ring);
    this.shockwaves.push({ mesh: ring, life: 0.42, maxLife: 0.42, maxScale: 10.5 });

    // Ground scorch decal
    const scorch = new THREE.Mesh(
      new THREE.CircleGeometry(2.4, 16),
      new THREE.MeshBasicMaterial({
        map: this.bulletHoleTex,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      })
    );
    scorch.rotation.x = -Math.PI / 2;
    scorch.position.set(x, y + 0.025, z);
    this.scene.add(scorch);
    this.decals.push(scorch);

    // Fiery core + glowing sparks + dark billowing smoke
    for (let i = 0; i < 32; i++) {
      const isFire = i < 14;
      const isSpark = i >= 14 && i < 20;
      const mat = new THREE.MeshBasicMaterial({
        color: isSpark ? 0xfff3c4 : isFire ? (i % 2 === 0 ? 0xffa733 : 0xef4444) : 0x262930,
        transparent: true,
        opacity: isFire || isSpark ? 0.95 : 0.72,
      });
      const m = new THREE.Mesh(
        isSpark ? this.sparkGeo : new THREE.SphereGeometry(isFire ? 0.45 : 0.68, 8, 8),
        mat
      );
      m.position.set(x, y + 0.3, z);
      if (isSpark) m.scale.setScalar(1.4);
      this.scene.add(m);
      const speed = isSpark ? 10 + Math.random() * 8 : isFire ? 5 + Math.random() * 8 : 2 + Math.random() * 4.5;
      const ang = Math.random() * Math.PI * 2;
      this.particles.push({
        mesh: m,
        active: true,
        vx: Math.cos(ang) * speed,
        vy: (isSpark ? 6 : isFire ? 3 : 2) + Math.random() * 6,
        vz: Math.sin(ang) * speed,
        life: isSpark ? 0.48 : isFire ? 0.38 + Math.random() * 0.2 : 1.0 + Math.random() * 0.5,
        maxLife: isSpark ? 0.48 : isFire ? 0.58 : 1.5,
        gravity: isSpark ? 14 : isFire ? 6 : -1.6,
        grow: isSpark ? -1.4 : isFire ? 1.8 : 2.8,
      });
    }
  }

  private tryFire(): void {
    if (!this.inGame || !this.alive || this.paused || this.chatOpen || this.match?.roundOver) return;
    const def = WEAPONS[this.weapon];
    const now = performance.now();
    if (now - this.lastShotTime < def.fireRateMs) return;
    if (this.isReloading) return;

    const ammo = this.ammo[this.weapon];
    if (ammo.mag <= 0) {
      this.lastShotTime = now;
      soundEngine.playDryFire();
      this.startReload();
      return;
    }

    this.lastShotTime = now;
    ammo.mag -= 1;

    // Calculate live spread
    const speed = Math.hypot(this.vx, this.vz);
    const isAds = this.adsLevel > 0.65;
    let spread = isAds ? def.spreadAds : def.spreadHip;
    if (speed > 1.2) spread += def.spreadMove * Math.min(1, speed / 6.5);
    if (this.crouching) spread *= 0.65;
    if (!this.grounded) spread *= 2.2;
    this.spreadVisual = Math.min(1.6, this.spreadVisual + 0.38);

    // Direction vector from camera
    _euler.set(this.pitch + this.recoilKickPitch, this.yaw + this.recoilKickYaw, 0, 'YXZ');
    _v1.set(0, 0, -1).applyEuler(_euler).normalize();
    _v1.x += (Math.random() - 0.5) * spread * 2;
    _v1.y += (Math.random() - 0.5) * spread * 2;
    _v1.z += (Math.random() - 0.5) * spread * 2;
    _v1.normalize();

    const dirX = _v1.x;
    const dirY = _v1.y;
    const dirZ = _v1.z;

    const ox = this.px;
    const oy = this.py + this.eyeHeight;
    const oz = this.pz;

    // Client-side immediate visual tracer & impact prediction
    const map = MAPS[this.activeMapId];
    const worldHit = raycastMap(map, ox, oy, oz, dirX, dirY, dirZ, def.range);
    let endX = ox + dirX * def.range;
    let endY = oy + dirY * def.range;
    let endZ = oz + dirZ * def.range;
    if (worldHit) {
      endX = worldHit.x;
      endY = worldHit.y;
      endZ = worldHit.z;
    }

    // Muzzle start point slightly down-right from eye (saved in locals before FX reuse scratch vectors)
    _v2.set(isAds ? 0 : 0.16, isAds ? -0.05 : -0.11, -0.45).applyEuler(_euler);
    const mx = ox + _v2.x;
    const my = oy + _v2.y;
    const mz = oz + _v2.z;
    const pellets = def.pellets ?? 1;
    const pelletSpread = def.pelletSpread ?? 0;
    const fx = this.activeViewModel?.fxTheme ?? getSkinEffectTheme(getEquippedSkinDef(this.weapon));
    const tracerColor = fx ? fx.tracerHex : def.tracerColor;
    const muzzleColor = fx ? fx.muzzleHex : 0xffb35c;
    const smokeColor = fx ? fx.smokeHex : 0xd8dde5;
    const impactAccent = fx?.vivid ? fx.sparkHex : undefined;

    if (pellets > 1) {
      for (let pi = 0; pi < pellets; pi++) {
        let pdx = dirX + (Math.random() - 0.5) * pelletSpread * 2;
        let pdy = dirY + (Math.random() - 0.5) * pelletSpread * 2;
        let pdz = dirZ + (Math.random() - 0.5) * pelletSpread * 2;
        const pl = Math.hypot(pdx, pdy, pdz) || 1;
        pdx /= pl; pdy /= pl; pdz /= pl;
        const ph = raycastMap(map, ox, oy, oz, pdx, pdy, pdz, def.range);
        const pxEnd = ph ? ph.x : ox + pdx * def.range;
        const pyEnd = ph ? ph.y : oy + pdy * def.range;
        const pzEnd = ph ? ph.z : oz + pdz * def.range;
        this.spawnTracer(mx, my, mz, pxEnd, pyEnd, pzEnd, tracerColor);
        if (ph && pi % 2 === 0) {
          this.spawnImpact(ph.x, ph.y, ph.z, ph.nx, ph.ny, ph.nz, true, impactAccent);
        }
      }
    } else {
      this.spawnTracer(mx, my, mz, endX, endY, endZ, tracerColor);
      if (worldHit) {
        this.spawnImpact(worldHit.x, worldHit.y, worldHit.z, worldHit.nx, worldHit.ny, worldHit.nz, true, impactAccent);
      }
    }

    // Muzzle flash & light (suppressor & skin-theme aware!)
    const isSuppressed = this.activeViewModel ? this.activeViewModel.suppressed : Boolean(def.suppressed);
    if (this.activeViewModel && this.scopeStage === 0) {
      this.activeViewModel.flashMesh.visible = true;
      this.activeViewModel.flashMesh.rotation.z = Math.random() * Math.PI * 2;
    }
    this.muzzleLight.color.setHex(muzzleColor);
    this.viewMuzzleLight.color.setHex(muzzleColor);
    this.muzzleLight.position.set(mx, my, mz);
    this.muzzleLight.intensity = isSuppressed ? (fx?.vivid ? 3.2 : 1.9) : fx?.vivid ? 11.2 : 9.2;
    this.viewMuzzleLight.intensity = isSuppressed ? (fx?.vivid ? 2.6 : 1.5) : fx?.vivid ? 8.2 : 6.8;
    this.muzzleFlashTimer = isSuppressed ? 0.042 : fx?.vivid ? 0.072 : 0.058;

    // Skin-themed muzzle spark burst flying forward from the barrel
    if (fx) {
      const burstCount = fx.vivid ? (isSuppressed ? 3 : 6) : 2;
      for (let i = 0; i < burstCount; i++) {
        this.spawnSpark(
          mx,
          my,
          mz,
          dirX * (5.2 + Math.random() * 4.5) + (Math.random() - 0.5) * 2.4,
          dirY * (5.2 + Math.random() * 4.5) + (Math.random() - 0.5) * 2.0 + 0.4,
          dirZ * (5.2 + Math.random() * 4.5) + (Math.random() - 0.5) * 2.4,
          i % 2 === 0 ? fx.sparkHex : fx.coreHex,
          fx.vivid ? 0.55 + Math.random() * 0.45 : 0.38,
          0.16 + Math.random() * 0.14,
          4.5,
          -1.8
        );
      }
    }

    this.spawnShellCasing();
    if (!isSuppressed && Math.random() < 0.85) {
      this.spawnMuzzleSmoke(mx, my, mz, smokeColor, fx?.vivid ? 0.42 : 0.34);
    } else if (isSuppressed && Math.random() < 0.45) {
      this.spawnMuzzleSmoke(mx, my, mz, smokeColor, fx?.vivid ? 0.3 : 0.24);
    }
    soundEngine.playGunshot(this.weapon, 1.0, 0, isSuppressed, 0);

    // Recoil kick + bolt snap + recovery
    const heavyKick = def.boltAction || def.soundProfile === 'sniper_heavy' || def.soundProfile === 'shotgun' || def.soundProfile === 'magnum';
    this.recoilKickPitch += def.recoilPitch * (isAds ? 0.72 : 1.0);
    this.recoilKickYaw += (Math.random() - 0.5) * def.recoilYaw * 2;
    this.viewRecoilZ = Math.min(0.16, this.viewRecoilZ + (heavyKick ? 0.125 : 0.052));
    this.viewRecoilRotX = Math.min(0.26, this.viewRecoilRotX + (heavyKick ? 0.19 : 0.068));
    this.boltKick = heavyKick ? 0.068 : 0.048;
    this.screenShake = Math.min(0.14, this.screenShake + (def.soundProfile === 'sniper_heavy' ? 0.1 : heavyKick ? 0.068 : 0.018));

    // Unscope briefly after bolt-action sniper shot
    if (def.boltAction && this.scopeStage > 0) {
      this.scopeStage = 0;
      this.adsHeld = false;
    }

    this.lastShotSeq += 1;
    this.send({
      type: 'shoot',
      seq: this.lastShotSeq,
      weapon: this.weapon,
      ox,
      oy,
      oz,
      dx: dirX,
      dy: dirY,
      dz: dirZ,
    });

    if (ammo.mag === 0 && ammo.reserve > 0) {
      setTimeout(() => this.startReload(), 160);
    }
  }

  private startReload(): void {
    if (!this.alive || this.isReloading) return;
    const def = WEAPONS[this.weapon];
    const ammo = this.ammo[this.weapon];
    if (ammo.mag >= def.magSize || ammo.reserve <= 0) return;
    this.isReloading = true;
    this.reloadStartAt = performance.now();
    this.reloadDurationMs = def.reloadMs;
    this.scopeStage = 0;
    this.adsHeld = false;
    soundEngine.playReload(this.weapon, def.reloadMs);
    this.send({ type: 'reload', weapon: this.weapon });
  }

  private throwGrenade(): void {
    if (!this.inGame || !this.alive || this.paused || this.chatOpen || this.grenadeCount <= 0) return;
    soundEngine.playGrenadeThrow();
    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    _v1.set(0, 0, -1).applyEuler(_euler).normalize();
    this.send({
      type: 'throw_grenade',
      ox: this.px,
      oy: this.py + this.eyeHeight,
      oz: this.pz,
      dx: _v1.x,
      dy: _v1.y,
      dz: _v1.z,
    });
  }

  private updatePhysics(dt: number): void {
    if (!this.inGame || !this.alive || !this.builtMap) return;
    const map = MAPS[this.activeMapId];
    const wDef = WEAPONS[this.weapon];

    // Input direction (keyboard + touch virtual joystick combined)
    let f = 0;
    let r = 0;
    if (!this.paused && !this.chatOpen) {
      if (this.keys.has('KeyW')) f += 1;
      if (this.keys.has('KeyS')) f -= 1;
      if (this.keys.has('KeyD')) r += 1;
      if (this.keys.has('KeyA')) r -= 1;
      if (Math.abs(this.touchMoveX) > 0.08 || Math.abs(this.touchMoveY) > 0.08) {
        f += this.touchMoveY;
        r += this.touchMoveX;
      }
    }

    const wantCrouch =
      !this.paused &&
      !this.chatOpen &&
      (this.keys.has('KeyC') || this.keys.has('ControlLeft') || this.touchCrouch);
    const touchAutoSprint = this.settings.autoSprint && this.touchMoveY > 0.85 && Math.abs(this.touchMoveX) < 0.65;
    const wantSprint =
      !this.paused &&
      !this.chatOpen &&
      (this.keys.has('ShiftLeft') || touchAutoSprint) &&
      f > 0.2 &&
      !wantCrouch &&
      !this.adsHeld;

    // Sprint-slide burst with whoosh audio!
    if (wantCrouch && !this.crouching && this.sprinting && this.grounded && this.slideTimer <= 0) {
      this.slideTimer = 0.44;
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      this.vx -= sin * 4.8;
      this.vz -= cos * 4.8;
      soundEngine.playSlideWhoosh();
    }
    this.crouching = wantCrouch || this.slideTimer > 0;
    this.sprinting = wantSprint;
    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);

    const baseSpeed = 6.9 * wDef.moveSpeedMult;
    const maxSpeed = this.crouching
      ? (this.slideTimer > 0 ? 10.2 : 3.9)
      : this.adsHeld
        ? 4.2
        : this.sprinting
          ? baseSpeed * 1.32
          : baseSpeed;

    const len = Math.hypot(f, r);
    if (len > 0) {
      f /= len;
      r /= len;
    }
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wishX = (-sin * f + cos * r) * maxSpeed;
    const wishZ = (-cos * f - sin * r) * maxSpeed;

    const accel = this.grounded ? (this.slideTimer > 0 ? 3.5 : 14.5) : 5.2;
    this.vx = THREE.MathUtils.damp(this.vx, wishX, accel, dt);
    this.vz = THREE.MathUtils.damp(this.vz, wishZ, accel, dt);

    // Coyote time & jump buffering
    if (this.grounded) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = 7.9;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.slideTimer = 0;
    }

    this.vy -= 21.5 * dt;

    const nextX = this.px + this.vx * dt;
    const nextZ = this.pz + this.vz * dt;
    const h = this.crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;
    const moved = moveWithCollision(map, this.px, this.py, this.pz, nextX, nextZ, h);
    const separated = resolveActorOverlap(moved.x, this.py, moved.z, this.players, this.playerId);
    const finalPos = resolveHorizontalCollision(map, separated.x, this.py, separated.z, h);
    // Cancel velocity into solid walls so sliding feels crisp and never wedges
    if (Math.abs(finalPos.x - nextX) > 0.002 && Math.abs(this.vx) > 0) this.vx *= 0.25;
    if (Math.abs(finalPos.z - nextZ) > 0.002 && Math.abs(this.vz) > 0) this.vz *= 0.25;
    this.px = finalPos.x;
    this.pz = finalPos.z;

    const floorY = getFloorHeightAt(map, this.px, this.pz, this.py);
    const ceilingY = getCeilingHeightAt(map, this.px, this.py, this.pz);
    this.py += this.vy * dt;
    if (this.py + h > ceilingY) {
      this.py = Math.max(floorY, ceilingY - h);
      if (this.vy > 0) this.vy = 0;
    }
    if (this.py <= floorY) {
      if (!this.grounded && this.vy < -5) {
        soundEngine.playFootstep(map.theme.footstepSurface);
        this.screenShake = Math.min(0.08, this.screenShake + 0.028);
        this.landDip = Math.min(0.16, Math.abs(this.vy) * 0.014);
      }
      this.py = floorY;
      this.vy = 0;
      this.grounded = true;
    } else if (this.py <= floorY + 0.35 && this.vy <= 0 && this.grounded) {
      // Smooth ramp descent snapping
      this.py = floorY;
      this.vy = 0;
    } else {
      this.grounded = false;
    }

    // Eye height smooth crouch damping
    const targetEye = this.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 14, dt);

    // Subtle strafe camera roll for responsive AAA movement feel
    const targetRoll = this.slideTimer > 0 ? -0.14 : -r * 0.026 * (this.adsHeld ? 0.3 : 1);
    this.strafeRoll = THREE.MathUtils.damp(this.strafeRoll, targetRoll, 11, dt);
    this.landDip = THREE.MathUtils.damp(this.landDip, 0, 12, dt);

    // Footsteps & head bob
    const moveSpeed = Math.hypot(this.vx, this.vz);
    if (this.grounded && moveSpeed > 1.2 && this.slideTimer <= 0) {
      this.bobPhase += dt * (moveSpeed * 1.45);
      this.stepDistAccum += moveSpeed * dt;
      if (this.stepDistAccum > (this.sprinting ? 2.4 : 2.1)) {
        this.stepDistAccum = 0;
        if (!this.crouching) soundEngine.playFootstep(map.theme.footstepSurface);
      }
    } else {
      this.bobPhase *= Math.max(0, 1 - dt * 5);
    }

    // Check enemy under crosshair for red crosshair tint & diegetic HP bar
    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    _v1.set(0, 0, -1).applyEuler(_euler).normalize();
    const wall = raycastMap(map, this.px, this.py + this.eyeHeight, this.pz, _v1.x, _v1.y, _v1.z, 90);
    const maxD = wall ? wall.dist : 90;
    let foundEnemy = false;
    let foundId: string | null = null;
    for (const p of this.players) {
      if (p.id === this.playerId || !p.alive) continue;
      if (this.match?.mode === 'tdm' && p.team === this.myTeam) continue;
      if (raycastPlayerHitbox(this.px, this.py + this.eyeHeight, this.pz, _v1.x, _v1.y, _v1.z, p.x, p.y, p.z, p.crouching, maxD)) {
        foundEnemy = true;
        foundId = p.id;
        break;
      }
    }
    this.targetEnemy = foundEnemy;
    this.aimedEnemyId = foundId;

    // Low-HP critical heartbeat tension audio
    if (this.hp > 0 && this.hp < 32 && performance.now() - this.lastHeartbeatAt > 1050) {
      this.lastHeartbeatAt = performance.now();
      soundEngine.playHeartbeat();
    }
  }

  private updateCameraAndWeapon(dt: number, elapsed: number): void {
    if (!this.inGame) {
      // Live scenic orbiting camera in lobby!
      this.lobbyAngle += dt * 0.14;
      const rad = 28;
      this.camera.position.set(
        Math.sin(this.lobbyAngle) * rad,
        11.5 + Math.sin(this.lobbyAngle * 0.6) * 2.5,
        Math.cos(this.lobbyAngle) * rad
      );
      this.camera.lookAt(0, 2.5, 0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 64, 5, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    // Recover recoil & shake smoothly
    this.recoilKickPitch = THREE.MathUtils.damp(this.recoilKickPitch, 0, 11, dt);
    this.recoilKickYaw = THREE.MathUtils.damp(this.recoilKickYaw, 0, 11, dt);
    this.screenShake = THREE.MathUtils.damp(this.screenShake, 0, 12, dt);
    this.spreadVisual = THREE.MathUtils.damp(this.spreadVisual, 0, 8, dt);

    const shakeScale = this.settings.screenShake ? 1 : 0;
    const shakeX = (Math.random() - 0.5) * this.screenShake * shakeScale;
    const shakeY = (Math.random() - 0.5) * this.screenShake * shakeScale;

    const bobY = this.settings.headBob && this.grounded && !this.adsHeld ? Math.sin(this.bobPhase * 2) * 0.036 : 0;
    this.camera.position.set(this.px, this.py + this.eyeHeight + bobY - this.landDip, this.pz);
    _euler.set(this.pitch + this.recoilKickPitch + shakeY, this.yaw + this.recoilKickYaw + shakeX, this.strafeRoll, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    // Dynamic FOV for sprint / ADS / sniper zoom using user base FOV
    const baseFov = Math.max(60, Math.min(100, this.settings.fov));
    const wDef = WEAPONS[this.weapon];
    const targetAds = this.adsHeld && !this.isReloading ? 1 : 0;
    this.adsLevel = THREE.MathUtils.damp(this.adsLevel, targetAds, 14, dt);

    let targetFov = baseFov;
    if (wDef.hasScope && this.scopeStage === 1) targetFov = wDef.adsFov;
    else if (wDef.hasScope && this.scopeStage === 2) targetFov = wDef.scopeZoom2Fov ?? 14;
    else if (this.adsLevel > 0.01) targetFov = THREE.MathUtils.lerp(baseFov, Math.min(baseFov - 8, wDef.adsFov), this.adsLevel);
    else if (this.sprinting) targetFov = Math.min(108, baseFov + 7);

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
    this.camera.updateProjectionMatrix();

    // Weapon viewmodel positioning, figure-eight sway, bob, draw, multi-stage reload, cinematic inspect & anti-clip tuck
    this.envCheckTimer -= dt;
    if (this.envCheckTimer <= 0) {
      this.envCheckTimer = 0.35;
      const map = MAPS[this.activeMapId];
      if (map) {
        const ceil = getCeilingHeightAt(map, this.px, this.pz, this.py + this.eyeHeight);
        soundEngine.setEnvironment(ceil < 1e6 ? 'indoor' : 'outdoor');
      }
    }

    if (this.activeViewModel) {
      const vm = this.activeViewModel;
      const hideForScope = Boolean(wDef.hasScope) && this.scopeStage > 0;
      vm.group.visible = this.alive && !hideForScope;

      this.swayX = THREE.MathUtils.damp(this.swayX, 0, 10, dt);
      this.swayY = THREE.MathUtils.damp(this.swayY, 0, 10, dt);
      this.viewRecoilZ = THREE.MathUtils.damp(this.viewRecoilZ, 0, 14, dt);
      this.viewRecoilRotX = THREE.MathUtils.damp(this.viewRecoilRotX, 0, 14, dt);
      this.boltKick = THREE.MathUtils.damp(this.boltKick, 0, 18, dt);

      // Subtle anti-clip wall proximity tuck
      let targetTuck = 0;
      const activeMap = MAPS[this.activeMapId];
      if (activeMap && this.alive && this.adsLevel < 0.3) {
        _euler.set(this.pitch, this.yaw, 0, 'YXZ');
        _v1.set(0, 0, -1).applyEuler(_euler).normalize();
        const wallHit = raycastMap(
          activeMap,
          this.px,
          this.py + this.eyeHeight,
          this.pz,
          _v1.x,
          _v1.y,
          _v1.z,
          0.92
        );
        if (wallHit && wallHit.dist < 0.92) {
          targetTuck = (0.92 - wallHit.dist) * 0.28;
        }
      }
      this.wallTuck = THREE.MathUtils.damp(this.wallTuck, targetTuck, 12, dt);

      const wx = THREE.MathUtils.lerp(vm.basePos.x, vm.adsPos.x, this.adsLevel);
      const wy = THREE.MathUtils.lerp(vm.basePos.y, vm.adsPos.y, this.adsLevel);
      const wz = THREE.MathUtils.lerp(vm.basePos.z, vm.adsPos.z, this.adsLevel);

      // Idle figure-eight breathing sway
      const idleScale = this.adsLevel > 0.5 ? 0.22 : 1.0;
      const idleX = Math.sin(elapsed * 1.15) * 0.0022 * idleScale;
      const idleY = Math.sin(elapsed * 2.3) * 0.0018 * idleScale;

      const bobAmp = !this.settings.headBob ? 0 : this.adsLevel > 0.5 ? 0.0022 : this.sprinting ? 0.022 : 0.013;
      const moveBobX = Math.cos(this.bobPhase) * bobAmp;
      const moveBobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp * 1.15;

      // Smooth draw / weapon-switch animation with slight roll
      let drawOffsetY = 0;
      let drawRotX = 0;
      let drawRotZ = 0;
      if (this.drawTimer > 0) {
        this.drawTimer = Math.max(0, this.drawTimer - dt);
        const dp = this.drawTimer / 0.34;
        const ease = dp * dp;
        drawOffsetY = -ease * 0.26;
        drawRotX = -ease * 0.58;
        drawRotZ = ease * 0.34;
      }

      // Multi-stage AAA reload animation (tilt -> mag drop -> insert slap -> bolt rack)
      let reloadOffsetX = 0;
      let reloadOffsetY = 0;
      let reloadRotX = 0;
      let reloadRotZ = 0;
      let magOffsetY = 0;
      let magRotX = 0;
      let boltPullZ = 0;
      let lhTargetX = vm.leftHandRest.x;
      let lhTargetY = vm.leftHandRest.y;
      let lhTargetZ = vm.leftHandRest.z;

      if (this.isReloading) {
        const p = Math.min(1, (performance.now() - this.reloadStartAt) / Math.max(1, this.reloadDurationMs));
        if (p >= 1) {
          this.isReloading = false;
        } else {
          // Stage 1 (0..0.18): raise & tilt left to expose mag well
          // Stage 2 (0.18..0.46): left hand grabs & drops mag down
          // Stage 3 (0.46..0.72): insert new mag & firm slap upward
          // Stage 4 (0.72..0.90): left hand racks bolt/slide back
          // Stage 5 (0.90..1.00): settle back to rest
          const easeInOut = (t: number) => t * t * (3 - 2 * t);
          if (p < 0.18) {
            const k = easeInOut(p / 0.18);
            reloadOffsetX = -0.025 * k;
            reloadOffsetY = -0.06 * k;
            reloadRotZ = 0.44 * k;
            reloadRotX = 0.12 * k;
            lhTargetX = THREE.MathUtils.lerp(vm.leftHandRest.x, vm.leftHandMagTarget.x, k);
            lhTargetY = THREE.MathUtils.lerp(vm.leftHandRest.y, vm.leftHandMagTarget.y, k);
            lhTargetZ = THREE.MathUtils.lerp(vm.leftHandRest.z, vm.leftHandMagTarget.z, k);
          } else if (p < 0.46) {
            const k = easeInOut((p - 0.18) / 0.28);
            reloadOffsetX = -0.025;
            reloadOffsetY = -0.06 - 0.045 * k;
            reloadRotZ = 0.44 + 0.08 * k;
            reloadRotX = 0.12 + 0.06 * k;
            magOffsetY = -0.3 * k;
            magRotX = 0.28 * k;
            lhTargetX = vm.leftHandMagTarget.x;
            lhTargetY = vm.leftHandMagTarget.y - 0.24 * k;
            lhTargetZ = vm.leftHandMagTarget.z + 0.03 * k;
          } else if (p < 0.72) {
            const k = easeInOut((p - 0.46) / 0.26);
            reloadOffsetX = -0.025;
            reloadOffsetY = -0.105 + 0.055 * k;
            reloadRotZ = 0.52 - 0.1 * k;
            reloadRotX = 0.18 - 0.04 * k;
            magOffsetY = -0.3 * (1 - k);
            magRotX = 0.28 * (1 - k);
            // Tiny slap bounce at lock-in
            if (k > 0.85) {
              const bump = Math.sin(((k - 0.85) / 0.15) * Math.PI);
              reloadOffsetY += bump * 0.018;
            }
            lhTargetX = vm.leftHandMagTarget.x;
            lhTargetY = vm.leftHandMagTarget.y - 0.24 * (1 - k);
            lhTargetZ = vm.leftHandMagTarget.z + 0.03 * (1 - k);
          } else if (p < 0.9) {
            const k = easeInOut((p - 0.72) / 0.18);
            reloadOffsetX = -0.025 * (1 - k * 0.6);
            reloadOffsetY = -0.05 * (1 - k * 0.5);
            reloadRotZ = 0.42 - 0.22 * k;
            reloadRotX = 0.14 - 0.08 * k;
            const rack = Math.sin(k * Math.PI);
            boltPullZ = rack * 0.075;
            lhTargetX = THREE.MathUtils.lerp(vm.leftHandMagTarget.x, vm.leftHandBoltTarget.x, Math.min(1, k * 1.4));
            lhTargetY = THREE.MathUtils.lerp(vm.leftHandMagTarget.y, vm.leftHandBoltTarget.y, Math.min(1, k * 1.4));
            lhTargetZ = THREE.MathUtils.lerp(vm.leftHandMagTarget.z, vm.leftHandBoltTarget.z + rack * 0.06, Math.min(1, k * 1.4));
          } else {
            const k = easeInOut((p - 0.9) / 0.1);
            reloadOffsetX = -0.01 * (1 - k);
            reloadOffsetY = -0.025 * (1 - k);
            reloadRotZ = 0.2 * (1 - k);
            reloadRotX = 0.06 * (1 - k);
            lhTargetX = THREE.MathUtils.lerp(vm.leftHandBoltTarget.x, vm.leftHandRest.x, k);
            lhTargetY = THREE.MathUtils.lerp(vm.leftHandBoltTarget.y, vm.leftHandRest.y, k);
            lhTargetZ = THREE.MathUtils.lerp(vm.leftHandBoltTarget.z, vm.leftHandRest.z, k);
          }
        }
      }

      // Cinematic AAA weapon inspection (raises, turns left side, pauses, flips to ejection side, returns)
      let inspectX = 0;
      let inspectY = 0;
      let inspectZ = 0;
      let inspectRotX = 0;
      let inspectRotY = 0;
      let inspectRotZ = 0;
      if (this.inspectTimer > 0) {
        this.inspectTimer = Math.max(0, this.inspectTimer - dt);
        const t = 1 - this.inspectTimer / 2.4;
        const ease = (u: number) => u * u * (3 - 2 * u);
        if (t < 0.22) {
          const k = ease(t / 0.22);
          inspectX = -0.08 * k;
          inspectY = 0.045 * k;
          inspectZ = 0.08 * k;
          inspectRotY = 0.85 * k;
          inspectRotZ = -0.42 * k;
          inspectRotX = 0.14 * k;
        } else if (t < 0.45) {
          inspectX = -0.08;
          inspectY = 0.045 + Math.sin(t * 9) * 0.004;
          inspectZ = 0.08;
          inspectRotY = 0.85;
          inspectRotZ = -0.42;
          inspectRotX = 0.14;
        } else if (t < 0.68) {
          const k = ease((t - 0.45) / 0.23);
          inspectX = THREE.MathUtils.lerp(-0.08, -0.04, k);
          inspectY = 0.045;
          inspectZ = THREE.MathUtils.lerp(0.08, 0.06, k);
          inspectRotY = THREE.MathUtils.lerp(0.85, -0.78, k);
          inspectRotZ = THREE.MathUtils.lerp(-0.42, 0.56, k);
          inspectRotX = THREE.MathUtils.lerp(0.14, 0.08, k);
        } else if (t < 0.82) {
          inspectX = -0.04;
          inspectY = 0.045;
          inspectZ = 0.06;
          inspectRotY = -0.78;
          inspectRotZ = 0.56;
          inspectRotX = 0.08;
        } else {
          const k = ease((t - 0.82) / 0.18);
          inspectX = -0.04 * (1 - k);
          inspectY = 0.045 * (1 - k);
          inspectZ = 0.06 * (1 - k);
          inspectRotY = -0.78 * (1 - k);
          inspectRotZ = 0.56 * (1 - k);
          inspectRotX = 0.08 * (1 - k);
        }
      }

      this.weaponPivot.position.set(
        wx + moveBobX + idleX + reloadOffsetX + inspectX + this.swayX * 0.42,
        wy - moveBobY + idleY + drawOffsetY + reloadOffsetY + inspectY + this.swayY * 0.42 - this.landDip * 0.35,
        wz + this.viewRecoilZ + this.wallTuck + inspectZ
      );
      this.weaponPivot.rotation.set(
        this.viewRecoilRotX + drawRotX + reloadRotX + inspectRotX + (this.sprinting ? -0.18 : 0) - this.wallTuck * 0.65,
        (this.sprinting ? -0.34 : 0) + inspectRotY,
        reloadRotZ + drawRotZ + inspectRotZ + (this.slideTimer > 0 ? 0.24 : 0) + this.strafeRoll * 0.68
      );
      vm.magMesh.position.y = magOffsetY;
      vm.magMesh.rotation.x = magRotX;
      if (vm.boltMesh) {
        vm.boltMesh.position.z = vm.boltRestZ + this.boltKick + boltPullZ;
      }
      if (vm.leftHand) {
        vm.leftHand.position.set(lhTargetX, lhTargetY, lhTargetZ);
      }
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleLight.intensity = 0;
        this.viewMuzzleLight.intensity = 0;
        if (this.activeViewModel) this.activeViewModel.flashMesh.visible = false;
      }
    }
  }

  private updateEffectsAndWorld(dt: number, elapsed: number): void {
    // Interpolate remote players & animate legs, breathing, aim pitch, recoil, and death fall
    for (const rv of this.remoteVisuals.values()) {
      if (!rv.alive) {
        if (rv.deathTimer > 0) {
          rv.deathTimer = Math.max(0, rv.deathTimer - dt);
          const fall = 1 - rv.deathTimer / 0.68;
          const ease = Math.min(1, fall * 1.45);
          rv.rig.root.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.49, ease * ease);
          rv.rig.root.position.y = Math.max(rv.ty - 0.14, rv.ty - ease * 0.16);
          rv.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(0, 0.35, ease);
          rv.rig.leftShin.rotation.x = THREE.MathUtils.lerp(0, -0.55, ease);
          rv.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(0, 0.15, ease);
          rv.rig.rightShin.rotation.x = THREE.MathUtils.lerp(0, -0.25, ease);
          rv.rig.leftArm.rotation.x = THREE.MathUtils.lerp(0.75, 0.25, ease);
          rv.rig.rightArm.rotation.x = THREE.MathUtils.lerp(0.88, 0.18, ease);
          if (rv.deathTimer <= 0) rv.rig.root.visible = false;
        }
        continue;
      }

      const oldX = rv.rig.root.position.x;
      const oldZ = rv.rig.root.position.z;
      rv.rig.root.position.x = THREE.MathUtils.damp(oldX, rv.tx, 14, dt);
      rv.rig.root.position.y = THREE.MathUtils.damp(rv.rig.root.position.y, rv.ty, 14, dt);
      rv.rig.root.position.z = THREE.MathUtils.damp(oldZ, rv.tz, 14, dt);
      rv.rig.root.rotation.x = THREE.MathUtils.damp(rv.rig.root.rotation.x, 0, 12, dt);
      rv.shadow.position.set(rv.rig.root.position.x, rv.rig.root.position.y + 0.03, rv.rig.root.position.z);

      // Smooth yaw & aim pitch interpolation
      let dyaw = rv.tyaw - rv.rig.root.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      rv.rig.root.rotation.y += dyaw * Math.min(1, dt * 14);
      rv.rig.headGroup.rotation.x = THREE.MathUtils.damp(rv.rig.headGroup.rotation.x, rv.tpitch * 0.65, 12, dt);

      // True articulated crouch drop (pelvis lowers, knees bend — never flattens mesh)
      rv.crouchBlend = THREE.MathUtils.damp(rv.crouchBlend, rv.crouching ? 1 : 0, 12, dt);
      const cb = rv.crouchBlend;

      // Weapon recoil kick & aim elevation
      rv.rig.recoilKick = THREE.MathUtils.damp(rv.rig.recoilKick, 0, 16, dt);
      rv.rig.weaponMount.position.z = -0.26 + rv.rig.recoilKick;
      rv.rig.weaponMount.rotation.x = rv.tpitch * 0.62 - rv.rig.recoilKick * 1.4;

      const moveSpd = Math.hypot(rv.rig.root.position.x - oldX, rv.rig.root.position.z - oldZ) / Math.max(dt, 0.001);
      const moving = moveSpd > 0.45;
      if (moving) {
        rv.walkPhase += dt * Math.min(13, moveSpd * 1.55);
      }
      const stride = moving ? Math.min(1, moveSpd / 5.5) : 0;
      const sinP = Math.sin(rv.walkPhase);
      const cosP = Math.cos(rv.walkPhase);
      const bobY = moving ? Math.abs(sinP) * 0.042 * stride : Math.sin(elapsed * 2.2 + rv.walkPhase) * 0.012;
      rv.rig.bodyGroup.position.y = -0.26 * cb + bobY;

      // Upper torso lean, breathing, and counter-twist
      const targetTorsoPitch = 0.04 + 0.14 * cb + 0.09 * stride - rv.rig.recoilKick * 0.55;
      const targetTorsoYaw = moving ? sinP * 0.08 * stride : Math.sin(elapsed * 1.1) * 0.025;
      rv.rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rv.rig.torsoGroup.rotation.x, targetTorsoPitch, 10, dt);
      rv.rig.torsoGroup.rotation.y = THREE.MathUtils.damp(rv.rig.torsoGroup.rotation.y, targetTorsoYaw, 10, dt);

      // Articulated hips & knees
      const lHip = (moving ? sinP * 0.62 * stride : 0) + 0.62 * cb;
      const rHip = (moving ? -sinP * 0.62 * stride : 0) + 0.52 * cb;
      const lKnee = -(moving ? Math.max(0, cosP) * 0.78 * stride + 0.1 * stride : 0) - 0.92 * cb;
      const rKnee = -(moving ? Math.max(0, -cosP) * 0.78 * stride + 0.1 * stride : 0) - 0.85 * cb;
      rv.rig.leftLeg.rotation.x = THREE.MathUtils.damp(rv.rig.leftLeg.rotation.x, lHip, 12, dt);
      rv.rig.rightLeg.rotation.x = THREE.MathUtils.damp(rv.rig.rightLeg.rotation.x, rHip, 12, dt);
      rv.rig.leftShin.rotation.x = THREE.MathUtils.damp(rv.rig.leftShin.rotation.x, lKnee, 12, dt);
      rv.rig.rightShin.rotation.x = THREE.MathUtils.damp(rv.rig.rightShin.rotation.x, rKnee, 12, dt);

      // Arms track weapon aim pitch + recoil kick + subtle stride sway
      const armPitchBase = rv.tpitch * 0.52 - rv.rig.recoilKick * 1.1;
      rv.rig.leftArm.rotation.x = THREE.MathUtils.damp(
        rv.rig.leftArm.rotation.x,
        0.75 + armPitchBase + (moving ? cosP * 0.06 * stride : 0),
        14,
        dt
      );
      rv.rig.rightArm.rotation.x = THREE.MathUtils.damp(
        rv.rig.rightArm.rotation.x,
        0.88 + armPitchBase - (moving ? cosP * 0.04 * stride : 0),
        14,
        dt
      );
      rv.rig.leftForearm.rotation.x = THREE.MathUtils.damp(rv.rig.leftForearm.rotation.x, 1.05, 12, dt);
      rv.rig.rightForearm.rotation.x = THREE.MathUtils.damp(rv.rig.rightForearm.rotation.x, 0.68, 12, dt);
    }

    // Pooled glowing 3D beam tracers
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.mesh.visible = false;
      } else {
        const frac = t.life / t.maxLife;
        (t.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.92;
        t.mesh.scale.x = frac;
        t.mesh.scale.y = frac;
      }
    }

    // Expanding explosion shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const progress = 1 - s.life / s.maxLife;
        const ease = 1 - Math.pow(1 - progress, 3);
        s.mesh.scale.setScalar(1 + ease * s.maxScale);
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.9;
      }
    }

    // Float & expire world damage popups
    for (let i = this.worldPopups.length - 1; i >= 0; i--) {
      const wp = this.worldPopups[i];
      wp.life -= dt;
      wp.wy += dt * 1.1;
      if (wp.life <= 0) this.worldPopups.splice(i, 1);
    }

    // Pooled sparks & smoke sprites
    for (let i = 0; i < this.sparkPool.length; i++) {
      const p = this.sparkPool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
      } else {
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        if (p.mesh.position.y < 0.04) {
          p.mesh.position.y = 0.04;
          p.vy = -p.vy * 0.35;
          p.vx *= 0.7;
          p.vz *= 0.7;
        }
        p.mesh.rotation.x += dt * 10;
        if (p.grow !== 0) {
          p.mesh.scale.addScalar(p.grow * dt);
          if (p.mesh.scale.x < 0.05) p.mesh.scale.setScalar(0.05);
        }
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / p.maxLife);
      }
    }
    for (let i = 0; i < this.smokePool.length; i++) {
      const p = this.smokePool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
      } else {
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.quaternion.copy(this.camera.quaternion);
        p.mesh.scale.addScalar(p.grow * dt);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (p.life / p.maxLife) * 0.32);
      }
    }

    // Ejected brass shell casings
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (p.mesh.geometry !== this.sparkGeo && p.mesh.geometry !== this.shellGeo) {
          p.mesh.geometry.dispose();
        }
        if (p.mesh.material !== this.shellMat) {
          (p.mesh.material as THREE.Material).dispose();
        }
        this.particles.splice(i, 1);
      } else {
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        if (p.mesh.position.y < 0.04) {
          p.mesh.position.y = 0.04;
          p.vy = -p.vy * 0.35;
          p.vx *= 0.7;
          p.vz *= 0.7;
        }
        p.mesh.rotation.x += dt * 10;
        if (p.grow !== 0) {
          p.mesh.scale.addScalar(p.grow * dt);
          if (p.mesh.scale.x < 0.05) p.mesh.scale.setScalar(0.05);
        }
        const m = p.mesh.material as THREE.MeshBasicMaterial;
        if (m.transparent) m.opacity = Math.max(0, p.life / p.maxLife);
      }
    }

    // Map ambient animations, GLSL ocean waves, beacon glow & drifting clouds
    if (this.builtMap) {
      this.builtMap.skyTimeUniform.value = elapsed;
      if (this.builtMap.waterTimeUniform) {
        this.builtMap.waterTimeUniform.value = elapsed;
      }
      for (const r of this.builtMap.animatedRadars) r.rotation.y += dt * 0.9;
      for (let i = 0; i < this.builtMap.animatedPalms.length; i++) {
        this.builtMap.animatedPalms[i].rotation.z = Math.sin(elapsed * 1.1 + i) * 0.05;
      }
      for (let i = 0; i < this.builtMap.animatedBeacons.length; i++) {
        const sc = 0.88 + Math.sin(elapsed * 2.8 + i) * 0.22;
        this.builtMap.animatedBeacons[i].scale.setScalar(sc);
      }
      const attr = this.builtMap.ambientParticles.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const isSnow = MAPS[this.activeMapId].theme.ambientParticles === 'snow';
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= dt * (isSnow ? 1.8 : 0.25);
        arr[i] += Math.sin(elapsed * 0.5 + i) * dt * (isSnow ? 0.55 : 0.35);
        if (arr[i + 1] < 0) arr[i + 1] = 18;
      }
      attr.needsUpdate = true;
    }

    // Fade hitmarker, kill flash & damage indicators
    if (this.hitmarkerAlpha > 0) this.hitmarkerAlpha = Math.max(0, this.hitmarkerAlpha - dt * 4.5);
    if (this.damageAlpha > 0) this.damageAlpha = Math.max(0, this.damageAlpha - dt * 2.1);
    if (this.killFlashAlpha > 0) this.killFlashAlpha = Math.max(0, this.killFlashAlpha - dt * 3.0);
    if (this.killToast && performance.now() > this.killToast.until) this.killToast = null;
    if (this.medal && performance.now() > this.medal.until) this.medal = null;
    if (this.killEmblem && performance.now() > this.killEmblem.until) this.killEmblem = null;
    if (this.xpToast && performance.now() > this.xpToast.until) this.xpToast = null;
    if (this.levelUpBanner && performance.now() > this.levelUpBanner.until) this.levelUpBanner = null;
    if (this.alive && this.killerInfo) this.killerInfo = null;

    if (this.inGame && !this.paused && this.match && !this.match.roundOver) {
      this.playtimeXpAccum += dt;
      if (this.playtimeXpAccum >= 20) {
        this.playtimeXpAccum -= 20;
        this.grantXp(XP_REWARDS.playtimeTick, 'Oynama Süresi');
      }
    }
  }

  private grantXp(
    amount: number,
    reason: string,
    statPatch?: Partial<ProgressionStats>,
    forceSync = false
  ): void {
    const res = awardXp(amount, reason, statPatch);
    if (res.addedXp <= 0 && !forceSync) return;
    this.matchXpEarned += res.addedXp;
    const now = performance.now();
    this.xpToast = { amount: res.addedXp, reason: res.reason, until: now + 2200 };
    if (res.leveledUp) {
      this.levelUpBanner = {
        level: res.newLevel,
        rankTitle: res.progress.rank.title,
        rankColor: res.progress.rank.color,
        cashBonus: res.cashBonus,
        until: now + 3800,
      };
      soundEngine.playLevelUp();
      this.onProgressionSync?.(res.progress.totalXp, res.cashBonus);
    } else if (forceSync) {
      this.onProgressionSync?.(res.progress.totalXp, 0);
    }
    this.emitHud();
  }

  private emitHud(): void {
    const ammo = this.ammo[this.weapon];
    const reloadProgress = this.isReloading
      ? Math.min(1, (performance.now() - this.reloadStartAt) / Math.max(1, this.reloadDurationMs))
      : 0;
    // Project 3D world damage popups cleanly to screen percentage coordinates
    const projectedPopups: DamagePopup[] = [];
    for (const wp of this.worldPopups) {
      _v3.set(wp.wx, wp.wy, wp.wz).project(this.camera);
      if (_v3.z < 1 && _v3.x >= -1.1 && _v3.x <= 1.1 && _v3.y >= -1.1 && _v3.y <= 1.1) {
        projectedPopups.push({
          id: wp.id,
          damage: wp.damage,
          headshot: wp.headshot,
          x: (_v3.x * 0.5 + 0.5) * 100,
          y: (-_v3.y * 0.5 + 0.5) * 100,
          alpha: Math.min(1, (wp.life / wp.maxLife) * 1.4),
        });
      }
    }

    // Project diegetic floating enemy HP bar (only when aimed at or damaged within 2.6s)
    let enemyBar: EnemyBarHud | null = null;
    const focusId = this.aimedEnemyId || (performance.now() < this.lastDamagedEnemyUntil ? this.lastDamagedEnemyId : null);
    if (focusId && this.inGame && this.alive) {
      const target = this.players.find((p) => p.id === focusId && p.alive);
      if (target && !(this.match?.mode === 'tdm' && target.team === this.myTeam)) {
        _v3.set(target.x, target.y + (target.crouching ? 1.72 : 2.22), target.z).project(this.camera);
        if (_v3.z < 1 && _v3.x >= -0.95 && _v3.x <= 0.95 && _v3.y >= -0.95 && _v3.y <= 0.95) {
          enemyBar = {
            name: target.name,
            hp: Math.max(0, Math.round(target.hp)),
            armor: Math.max(0, Math.round(target.armor)),
            x: (_v3.x * 0.5 + 0.5) * 100,
            y: (-_v3.y * 0.5 + 0.5) * 100,
            isBot: target.isBot,
          };
        }
      }
    }

    this.onHudUpdate({
      connected: this.connected,
      inGame: this.inGame,
      pointerLocked: this.pointerLocked,
      playerId: this.playerId,
      hp: this.hp,
      armor: this.armor,
      alive: this.alive,
      respawnIn: this.respawnIn,
      weapon: this.weapon,
      mag: ammo.mag,
      reserve: ammo.reserve,
      grenadeCount: this.grenadeCount,
      reloading: this.isReloading,
      reloadProgress,
      adsLevel: this.adsLevel,
      scopeStage: this.scopeStage,
      spreadVisual: this.spreadVisual + (Math.hypot(this.vx, this.vz) > 1.5 ? 0.32 : 0),
      hitmarkerKind: this.hitmarkerKind,
      hitmarkerAlpha: this.hitmarkerAlpha,
      damageAngle: this.damageAngle,
      damageAlpha: this.damageAlpha,
      killToast: this.killToast ? { text: this.killToast.text, headshot: this.killToast.headshot } : null,
      ping: this.ping,
      match: this.match,
      players: this.players,
      killFeed: this.killFeed,
      chat: this.chat,
      rooms: this.rooms,
      targetEnemy: this.targetEnemy,
      grenadeIds: this.grenades.length,
      fps: this.currentFps,
      gyroStatus: this.gyroStatus,
      damagePopups: projectedPopups,
      killStreak: this.killStreak,
      killFlashAlpha: this.killFlashAlpha,
      medal: this.medal ? { title: this.medal.title, subtitle: this.medal.subtitle, color: this.medal.color } : null,
      killEmblem: this.killEmblem
        ? {
            id: this.killEmblem.id,
            victimName: this.killEmblem.victimName,
            weaponName: this.killEmblem.weaponName,
            skinName: this.killEmblem.skinName,
            label: this.killEmblem.label,
            hex: this.killEmblem.hex,
            glyph: this.killEmblem.glyph,
            headshot: this.killEmblem.headshot,
            swatch: this.killEmblem.swatch,
          }
        : null,
      killerInfo: this.killerInfo,
      sprinting: this.sprinting,
      sliding: this.slideTimer > 0,
      enemyBar,
      lobby: this.lobby,
      lobbyError: this.lobbyError,
      xpToast: this.xpToast ? { amount: this.xpToast.amount, reason: this.xpToast.reason } : null,
      levelUpBanner: this.levelUpBanner
        ? {
            level: this.levelUpBanner.level,
            rankTitle: this.levelUpBanner.rankTitle,
            rankColor: this.levelUpBanner.rankColor,
            cashBonus: this.levelUpBanner.cashBonus,
          }
        : null,
      matchXpEarned: this.matchXpEarned,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const elapsed = now / 1000;

    // Rolling FPS counter
    this.fpsFrames += 1;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.45) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    if (
      (this.fireHeld || this.touchFireHeld) &&
      (WEAPONS[this.weapon].auto || now - this.lastShotTime > WEAPONS[this.weapon].fireRateMs * 1.15)
    ) {
      this.tryFire();
    }

    this.updatePhysics(dt);
    this.updateCameraAndWeapon(dt, elapsed);
    this.updateEffectsAndWorld(dt, elapsed);

    // Send state @ 20 Hz
    if (this.inGame && now - this.lastNetSend >= 50) {
      this.lastNetSend = now;
      this.send({
        type: 'state',
        x: this.px,
        y: this.py,
        z: this.pz,
        vx: this.vx,
        vz: this.vz,
        yaw: this.yaw,
        pitch: this.pitch,
        crouching: this.crouching,
        grounded: this.grounded,
        weapon: this.weapon,
        reloading: this.isReloading,
      });
    }

    if (now - this.lastPingSend >= 2500 && this.connected) {
      this.lastPingSend = now;
      this.send({ type: 'ping', t: Date.now() });
    }

    if (now - this.lastHudEmit >= 65) {
      this.lastHudEmit = now;
      this.emitHud();
    }

    // Render world + separate viewmodel layer (CS2 HDR EffectComposer on GPU when enabled)
    const showView = this.inGame && this.alive;
    if (this.composer && this.settings.cs2PostFx) {
      if (this.viewRenderPass) this.viewRenderPass.enabled = showView;
      if (this.gradePass) {
        this.gradePass.uniforms.uVignette.value = this.scopeStage > 0 ? 0.0 : 0.14;
      }
      this.composer.render();
    } else {
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
      if (showView) {
        this.renderer.clearDepth();
        this.renderer.render(this.viewScene, this.viewCamera);
      }
    }

    // Silence unused quat reference
    void _quat;
    void this.onRadarDraw;

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.viewCamera.aspect = w / h;
    this.viewCamera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    }
    if (this.gradePass) {
      this.gradePass.uniforms.uResolution.value.set(w, h);
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.chatOpen || !this.inGame || this.paused) return;
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    if (!this.alive) return;
    this.keys.add(e.code);

    if (e.code === 'Space') this.jumpBufferTimer = 0.14;
    if (e.code === 'KeyR') this.startReload();
    if (e.code === 'KeyG') this.throwGrenade();
    if (e.code === 'KeyF') {
      this.inspectTimer = 2.4;
      soundEngine.playInspect();
    }
    if (e.code === 'KeyM') this.toggleMute();
    if (e.code === 'Digit1') this.equipWeaponLocal(this.loadout[0], true);
    if (e.code === 'Digit2') this.equipWeaponLocal(this.loadout[1], true);
    if (e.code === 'Digit3') this.equipWeaponLocal(this.loadout[2], true);
    if (e.code === 'Digit4') this.equipWeaponLocal(this.loadout[3], true);
    if (e.code === 'Digit5') this.equipWeaponLocal(this.loadout[4], true);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.inGame || this.paused || this.chatOpen) return;
    let dx = 0;
    let dy = 0;
    if (this.pointerLocked) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.draggingLook) {
      dx = e.clientX - this.lastMouseX;
      dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    } else {
      return;
    }
    const zoomScale =
      this.scopeStage === 2
        ? this.settings.scopeSensMult * 0.55
        : this.scopeStage === 1
          ? this.settings.scopeSensMult
          : this.adsHeld
            ? this.settings.adsSensMult
            : 1.0;
    const sens = 0.0022 * this.sensitivity * zoomScale;
    const ySign = this.settings.invertY ? -1 : 1;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * ySign, -1.48, 1.48);
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00075, -0.055, 0.055);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00075, -0.045, 0.045);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.touchMode || !this.inGame || this.paused || this.chatOpen || !this.alive) return;
    if (e.target !== this.renderer.domElement) return;
    soundEngine.unlock();
    if (!this.pointerLocked) {
      this.requestLock();
      this.draggingLook = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
    if (e.button === 0) {
      this.fireHeld = true;
      this.tryFire();
    } else if (e.button === 2) {
      if (WEAPONS[this.weapon].hasScope) {
        this.scopeStage = this.scopeStage === 0 ? 1 : this.scopeStage === 1 ? 2 : 0;
        this.adsHeld = this.scopeStage > 0;
      } else {
        this.adsHeld = true;
      }
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.fireHeld = false;
    if (e.button === 2 && !WEAPONS[this.weapon].hasScope) this.adsHeld = false;
    this.draggingLook = false;
  };

  private handleWheel = (e: WheelEvent): void => {
    if (!this.inGame || this.paused || this.chatOpen) return;
    const idx = this.loadout.indexOf(this.weapon);
    const cur = idx >= 0 ? idx : 0;
    const next = (cur + (e.deltaY > 0 ? 1 : -1) + this.loadout.length) % this.loadout.length;
    this.equipWeaponLocal(this.loadout[next], true);
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.inGame) e.preventDefault();
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleOrientationResize = (): void => {
    this.resetGyroTiming();
    this.handleResize();
    setTimeout(() => this.handleResize(), 120);
  };

  private handleWindowBlur = (): void => {
    this.resetAllInputs();
    this.resetGyroTiming();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.resetAllInputs();
    }
    this.resetGyroTiming();
  };

  private attachEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationResize);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('contextmenu', this.handleContextMenu);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationResize);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.stopGyro();
    this.ws?.close();
    this.unsubWeaponCustom?.();
    this.unsubWeaponCustom = null;
    this.viewModels.forEach((vm) => vm.dispose());
    this.viewModels.clear();
    this.tracers.forEach((t) => (t.mesh.material as THREE.Material).dispose());
    this.sparkPool.forEach((p) => (p.mesh.material as THREE.Material).dispose());
    this.smokePool.forEach((p) => (p.mesh.material as THREE.Material).dispose());
    this.decalMats.forEach((m) => m.dispose());
    this.tracerGeo.dispose();
    this.smokeGeo.dispose();
    this.smokeTex?.dispose();
    this.builtMap?.dispose();
    this.mats.dispose();
    this.contactTex.dispose();
    this.bulletHoleTex.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
