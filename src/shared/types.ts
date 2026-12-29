import { CharacterId } from './characters.ts';

export type MapId =
  | 'col_kalesi'
  | 'liman_deposu'
  | 'kutup_ussu'
  | 'antik_tapinak'
  | 'kizil_fabrika'
  | 'mavi_vaha'
  | 'buzul_kanyon'
  | 'yuksek_sehir'
  | 'kanyon_ussu';
export type BotDifficulty = 'easy' | 'normal' | 'hard' | 'expert';
export type GameMode = 'tdm' | 'ffa';
export type TeamId = 'alpha' | 'bravo';
export type WeaponId =
  | 'ak47'
  | 'm4a1s'
  | 'scar_h'
  | 'famas'
  | 'mp9'
  | 'p90'
  | 'vector'
  | 'awp'
  | 'barrett'
  | 'scout'
  | 'mk14'
  | 'm870'
  | 'aa12'
  | 'm249'
  | 'p92'
  | 'deagle';

export type WeaponCategoryKey = 'ar' | 'smg' | 'sniper' | 'shotgun' | 'lmg' | 'pistol';

export type WeaponSoundProfile =
  | 'ak'
  | 'suppressed'
  | 'rifle_heavy'
  | 'rifle_fast'
  | 'smg'
  | 'smg_fast'
  | 'sniper'
  | 'sniper_heavy'
  | 'dmr'
  | 'shotgun'
  | 'shotgun_auto'
  | 'lmg'
  | 'pistol'
  | 'magnum';

export type MaterialKind =
  | 'sandstone'
  | 'sandstone_dark'
  | 'terracotta'
  | 'plaster'
  | 'wood_crate'
  | 'desert_floor'
  | 'concrete'
  | 'asphalt'
  | 'container_red'
  | 'container_blue'
  | 'container_amber'
  | 'container_olive'
  | 'steel'
  | 'steel_dark'
  | 'hazard'
  | 'snow'
  | 'ice_concrete'
  | 'bunker'
  | 'glass_tint'
  | 'moss_stone'
  | 'temple_gold'
  | 'brick_red'
  | 'industrial_floor'
  | 'tile_blue';

export interface BoxDef {
  id?: string;
  x: number;
  y: number; // bottom Y
  z: number;
  w: number; // width along X
  h: number; // height along Y
  d: number; // depth along Z
  mat: MaterialKind;
  collidable?: boolean; // default true
  castShadow?: boolean; // default true
  receiveShadow?: boolean; // default true
  accent?: boolean; // subtle trim bar
}

export interface RampDef {
  x: number; // center X
  z: number; // center Z
  w: number; // width along X (or Z depending on dir)
  d: number; // depth along Z
  yLow: number;
  yHigh: number;
  dir: '+x' | '-x' | '+z' | '-z'; // direction going UP
  mat: MaterialKind;
}

export interface PropDef {
  kind: 'palm' | 'barrel' | 'pine' | 'lamp' | 'arch' | 'radar' | 'crane' | 'fountain' | 'sandbag';
  x: number;
  y: number;
  z: number;
  rotY?: number;
  scale?: number;
}

export interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  yaw: number;
  team?: TeamId;
}

export interface MapTheme {
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  sunColor: number;
  sunIntensity: number;
  sunDir: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fillColor: number;
  fillIntensity: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  groundMat: MaterialKind;
  outerKind: 'desert' | 'harbor' | 'arctic' | 'jungle' | 'industrial';
  ambientParticles: 'dust' | 'mist' | 'snow';
  footstepSurface: 'sand' | 'concrete' | 'snow';
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  size: number; // playable half-extent
  theme: MapTheme;
  boxes: BoxDef[];
  ramps: RampDef[];
  props: PropDef[];
  spawns: SpawnPoint[];
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  category: string;
  categoryKey: WeaponCategoryKey;
  slot: number; // default slot 1..5
  damage: number;
  headMultiplier: number;
  legMultiplier: number;
  fireRateMs: number;
  magSize: number;
  reserveAmmo: number;
  reloadMs: number;
  auto: boolean;
  spreadHip: number;
  spreadAds: number;
  spreadMove: number;
  recoilPitch: number;
  recoilYaw: number;
  moveSpeedMult: number;
  adsFov: number;
  scopeZoom2Fov?: number;
  hasScope?: boolean;
  boltAction?: boolean;
  pellets?: number;
  pelletSpread?: number;
  range: number;
  falloffStart: number;
  minDamageMult: number;
  suppressed?: boolean;
  soundProfile: WeaponSoundProfile;
  tracerColor: number;
  muzzleScale: number;
  desc: string;
}

export interface PlayerSnapshot {
  id: string;
  name: string;
  team: TeamId;
  isBot: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
  grounded: boolean;
  weapon: WeaponId;
  characterId?: CharacterId;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  respawnIn: number;
  kills: number;
  deaths: number;
  headshots: number;
  ping: number;
  lastShotAt: number;
  reloading: boolean;
  hitFlashAt: number;
}

export interface GrenadeState {
  id: string;
  ownerId: string;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  explodeAt: number;
}

export interface KillFeedEntry {
  id: string;
  killerId: string;
  killerName: string;
  killerTeam: TeamId;
  victimId: string;
  victimName: string;
  victimTeam: TeamId;
  weapon: WeaponId | 'grenade';
  headshot: boolean;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  team: TeamId;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface LobbyPlayer {
  id: string;
  name: string;
  team: TeamId;
  ready: boolean;
  isHost: boolean;
  isBot: boolean;
  weapon: WeaponId;
  characterId?: CharacterId;
  ping: number;
}

export interface RoomSummary {
  id: string;
  name: string;
  mapId: MapId;
  mode: GameMode;
  humanCount: number;
  botCount: number;
  botDifficulty: BotDifficulty;
  maxPlayers: number;
  targetScore: number;
  phase: 'waiting' | 'playing';
  hasPassword: boolean;
  hostName: string;
}

export interface LobbyState {
  roomId: string;
  name: string;
  mapId: MapId;
  mode: GameMode;
  botDifficulty: BotDifficulty;
  maxPlayers: number;
  targetScore: number;
  phase: 'waiting' | 'playing';
  hasPassword: boolean;
  hostId: string | null;
  players: LobbyPlayer[];
  chat: ChatMessage[];
}

export interface MatchState {
  roomId: string;
  mapId: MapId;
  mode: GameMode;
  botDifficulty: BotDifficulty;
  scoreAlpha: number;
  scoreBravo: number;
  targetScore: number;
  timeLeftSec: number;
  roundOver: boolean;
  winner: TeamId | 'draw' | string | null;
  intermissionSec: number;
}

export type ClientMessage =
  | {
      type: 'create_room';
      roomName: string;
      mapId: MapId;
      mode: GameMode;
      maxPlayers: number;
      targetScore: number;
      password?: string;
      withBots?: boolean;
      botDifficulty?: BotDifficulty;
      name: string;
      team: TeamId;
      weapon: WeaponId;
      characterId?: CharacterId;
    }
  | {
      type: 'join_lobby';
      roomId: string;
      name: string;
      team: TeamId;
      weapon: WeaponId;
      characterId?: CharacterId;
      password?: string;
    }
  | { type: 'leave_lobby' }
  | { type: 'lobby_ready'; ready: boolean }
  | { type: 'lobby_team'; team: TeamId }
  | { type: 'lobby_weapon'; weapon: WeaponId }
  | { type: 'lobby_character'; characterId: CharacterId }
  | {
      type: 'lobby_settings';
      mapId: MapId;
      mode: GameMode;
      targetScore: number;
      maxPlayers: number;
      botDifficulty?: BotDifficulty;
    }
  | { type: 'lobby_set_bots'; count: number; difficulty?: BotDifficulty }
  | { type: 'lobby_start' }
  | {
      type: 'join';
      roomId: string;
      name: string;
      team: TeamId;
      mapId: MapId;
      mode: GameMode;
      weapon: WeaponId;
      characterId?: CharacterId;
      withBots?: boolean;
      botDifficulty?: BotDifficulty;
      password?: string;
    }
  | {
      type: 'state';
      x: number;
      y: number;
      z: number;
      vx: number;
      vz: number;
      yaw: number;
      pitch: number;
      crouching: boolean;
      grounded: boolean;
      weapon: WeaponId;
      reloading: boolean;
    }
  | {
      type: 'shoot';
      seq: number;
      weapon: WeaponId;
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
    }
  | { type: 'reload'; weapon: WeaponId }
  | { type: 'switch_weapon'; weapon: WeaponId }
  | { type: 'throw_grenade'; ox: number; oy: number; oz: number; dx: number; dy: number; dz: number }
  | { type: 'chat'; text: string }
  | { type: 'set_bots'; count: number; difficulty?: BotDifficulty }
  | { type: 'set_bot_difficulty'; difficulty: BotDifficulty }
  | { type: 'change_map'; mapId: MapId; mode: GameMode }
  | { type: 'switch_team'; team: TeamId }
  | { type: 'ping'; t: number }
  | { type: 'respawn_now' }
  | { type: 'leave_match' };

export type ServerMessage =
  | {
      type: 'lobby:state';
      playerId: string;
      lobby: LobbyState;
    }
  | {
      type: 'lobby:error';
      message: string;
    }
  | {
      type: 'lobby:left';
    }
  | {
      type: 'init';
      playerId: string;
      match: MatchState;
      players: PlayerSnapshot[];
      chat: ChatMessage[];
      killFeed: KillFeedEntry[];
      rooms: RoomSummary[];
      grenades: GrenadeState[];
      ammo: Record<WeaponId, { mag: number; reserve: number }>;
      grenadeCount: number;
    }
  | { type: 'snapshot'; match: MatchState; players: PlayerSnapshot[]; grenades: GrenadeState[] }
  | { type: 'player:joined'; player: PlayerSnapshot }
  | { type: 'player:left'; playerId: string }
  | { type: 'rooms:list'; rooms: RoomSummary[] }
  | { type: 'match:changed'; match: MatchState; players: PlayerSnapshot[]; grenades: GrenadeState[] }
  | {
      type: 'shot:event';
      shooterId: string;
      weapon: WeaponId;
      ox: number;
      oy: number;
      oz: number;
      hx: number;
      hy: number;
      hz: number;
      nx: number;
      ny: number;
      nz: number;
      hitSurface: 'world' | 'player' | 'none';
      headshot: boolean;
    }
  | {
      type: 'hit:confirm';
      seq: number;
      victimId: string;
      damage: number;
      headshot: boolean;
      killed: boolean;
      victimHp: number;
    }
  | {
      type: 'player:damaged';
      attackerId: string;
      ax: number;
      ay: number;
      az: number;
      damage: number;
      hp: number;
      armor: number;
      headshot: boolean;
    }
  | { type: 'player:killed'; entry: KillFeedEntry }
  | {
      type: 'player:respawned';
      player: PlayerSnapshot;
      ammo: Record<WeaponId, { mag: number; reserve: number }>;
      grenadeCount: number;
    }
  | { type: 'ammo:sync'; weapon: WeaponId; mag: number; reserve: number; grenadeCount: number }
  | { type: 'grenade:spawn'; grenade: GrenadeState }
  | { type: 'grenade:explode'; id: string; x: number; y: number; z: number }
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'pong'; t: number };
