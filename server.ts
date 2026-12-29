import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { registerGamePassRoutes, registerStripeWebhookRoute } from './src/server/gamePass.ts';
import {
  BotDifficulty,
  ChatMessage,
  ClientMessage,
  GameMode,
  GrenadeState,
  KillFeedEntry,
  LobbyPlayer,
  LobbyState,
  MapId,
  MatchState,
  PlayerSnapshot,
  RoomSummary,
  ServerMessage,
  TeamId,
  WeaponId,
} from './src/shared/types.ts';
import { MAP_ORDER, MAPS } from './src/shared/maps.ts';
import { CHARACTER_ORDER, CharacterId, sanitizeCharacterId } from './src/shared/characters.ts';
import { WEAPON_ORDER, WEAPONS, createInitialAmmo } from './src/shared/weapons.ts';
import {
  PLAYER_CROUCH_HEIGHT,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  getCeilingHeightAt,
  getFloorHeightAt,
  hasLineOfSight,
  moveWithCollision,
  raycastMap,
  raycastPlayerHitbox,
  resolveActorOverlap,
  resolveHorizontalCollision,
} from './src/shared/physics.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const VALID_MAPS = new Set<MapId>(MAP_ORDER);
const VALID_WEAPONS = new Set<WeaponId>(WEAPON_ORDER);
const VALID_TEAMS = new Set<TeamId>(['alpha', 'bravo']);
const MATCH_DURATION_SEC = 300;
const RESPAWN_SECONDS = 3.2;
const INTERMISSION_SECONDS = 7;

interface ServerPlayer {
  id: string;
  name: string;
  team: TeamId;
  isBot: boolean;
  ws: WebSocket | null;
  roomId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
  grounded: boolean;
  weapon: WeaponId;
  characterId: CharacterId;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  respawnAt: number;
  kills: number;
  deaths: number;
  headshots: number;
  ping: number;
  lastShotAt: number;
  lastReloadEndAt: number;
  reloading: boolean;
  hitFlashAt: number;
  lastChatAt: number;
  lastGrenadeAt: number;
  ammo: Record<WeaponId, { mag: number; reserve: number }>;
  grenadeCount: number;
  isAliveConn: boolean;
  inLobby: boolean;
  ready: boolean;
  // Bot AI steering state
  botStrafeDir: number;
  botStrafeTimer: number;
  botWaypointX: number;
  botWaypointZ: number;
  botTargetTimer: number;
  botBurstCooldown: number;
}

interface RoomState {
  id: string;
  name: string;
  mapId: MapId;
  mode: GameMode;
  botDifficulty: BotDifficulty;
  maxPlayers: number;
  password: string;
  hostId: string | null;
  phase: 'waiting' | 'playing';
  players: Map<string, ServerPlayer>;
  grenades: Map<string, GrenadeState>;
  chat: ChatMessage[];
  killFeed: KillFeedEntry[];
  scoreAlpha: number;
  scoreBravo: number;
  targetScore: number;
  timeLeftSec: number;
  roundOver: boolean;
  winner: TeamId | 'draw' | string | null;
  intermissionSec: number;
  persistent: boolean;
}

const rooms = new Map<string, RoomState>();
const socketToClient = new Map<WebSocket, { playerId: string; roomId: string }>();

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function sanitizeRoomId(raw: unknown): string {
  if (typeof raw !== 'string') return 'col-1';
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 20);
  return cleaned || 'col-1';
}

function sanitizeMapId(raw: unknown): MapId {
  return typeof raw === 'string' && VALID_MAPS.has(raw as MapId) ? (raw as MapId) : 'col_kalesi';
}

function sanitizeMode(raw: unknown): GameMode {
  return raw === 'ffa' ? 'ffa' : 'tdm';
}

function sanitizeWeapon(raw: unknown): WeaponId {
  return typeof raw === 'string' && VALID_WEAPONS.has(raw as WeaponId) ? (raw as WeaponId) : 'ak47';
}

function sanitizeTeam(raw: unknown): TeamId {
  return typeof raw === 'string' && VALID_TEAMS.has(raw as TeamId) ? (raw as TeamId) : 'alpha';
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function createRoom(
  id: string,
  name: string,
  mapId: MapId,
  mode: GameMode,
  persistent = false,
  opts?: { maxPlayers?: number; targetScore?: number; password?: string; phase?: 'waiting' | 'playing' }
): RoomState {
  const room: RoomState = {
    id,
    name,
    mapId,
    mode,
    botDifficulty: 'normal',
    maxPlayers: clamp(Math.round(opts?.maxPlayers ?? 16), 2, 16),
    password: opts?.password ?? '',
    hostId: null,
    phase: opts?.phase ?? 'playing',
    players: new Map(),
    grenades: new Map(),
    chat: [],
    killFeed: [],
    scoreAlpha: 0,
    scoreBravo: 0,
    targetScore: clamp(Math.round(opts?.targetScore ?? (mode === 'tdm' ? 30 : 20)), 10, 100),
    timeLeftSec: MATCH_DURATION_SEC,
    roundOver: false,
    winner: null,
    intermissionSec: 0,
    persistent,
  };
  rooms.set(id, room);
  return room;
}

// Preset real public rooms (0 bots by default so online player counts are honest)
createRoom('col-1', 'Çöl Kalesi #1', 'col_kalesi', 'tdm', true, { phase: 'playing', targetScore: 30 });
createRoom('liman-1', 'Liman Deposu #1', 'liman_deposu', 'tdm', true, { phase: 'playing', targetScore: 30 });
createRoom('kutup-1', 'Kutup Üssü FFA', 'kutup_ussu', 'ffa', true, { phase: 'playing', targetScore: 20 });
createRoom('liman-ffa', 'Liman Herkes Tek', 'liman_deposu', 'ffa', true, { phase: 'playing', targetScore: 25 });
createRoom('tapinak-1', 'Antik Tapınak #1', 'antik_tapinak', 'tdm', true, { phase: 'playing', targetScore: 40 });
createRoom('fabrika-1', 'Kızıl Fabrika #1', 'kizil_fabrika', 'tdm', true, { phase: 'playing', targetScore: 40 });
createRoom('vaha-1', 'Mavi Vaha #1', 'mavi_vaha', 'tdm', true, { phase: 'playing', targetScore: 40 });
createRoom('buzul-1', 'Buzul Kanyonu #1', 'buzul_kanyon', 'tdm', true, { phase: 'playing', targetScore: 45 });
createRoom('sehir-1', 'Yüksek Şehir #1', 'yuksek_sehir', 'tdm', true, { phase: 'playing', targetScore: 40 });
createRoom('kanyon-1', 'Kanyon Üssü FFA', 'kanyon_ussu', 'ffa', true, { phase: 'playing', targetScore: 30 });

function getOrCreateRoom(roomId: string, mapId: MapId, mode: GameMode): RoomState {
  const existing = rooms.get(roomId);
  if (existing) return existing;
  return createRoom(roomId, `Oda: ${roomId.toUpperCase()}`, mapId, mode, false, { phase: 'playing' });
}

function toSnapshot(p: ServerPlayer, now: number): PlayerSnapshot {
  return {
    id: p.id,
    name: p.name,
    team: p.team,
    isBot: p.isBot,
    x: p.x,
    y: p.y,
    z: p.z,
    vx: p.vx,
    vz: p.vz,
    yaw: p.yaw,
    pitch: p.pitch,
    crouching: p.crouching,
    grounded: p.grounded,
    weapon: p.weapon,
    characterId: p.characterId,
    hp: p.hp,
    maxHp: p.maxHp,
    armor: p.armor,
    alive: p.alive,
    respawnIn: p.alive ? 0 : Math.max(0, (p.respawnAt - now) / 1000),
    kills: p.kills,
    deaths: p.deaths,
    headshots: p.headshots,
    ping: p.ping,
    lastShotAt: p.lastShotAt,
    reloading: p.reloading,
    hitFlashAt: p.hitFlashAt,
  };
}

function toMatchState(room: RoomState): MatchState {
  return {
    roomId: room.id,
    mapId: room.mapId,
    mode: room.mode,
    botDifficulty: room.botDifficulty,
    scoreAlpha: room.scoreAlpha,
    scoreBravo: room.scoreBravo,
    targetScore: room.targetScore,
    timeLeftSec: Math.ceil(room.timeLeftSec),
    roundOver: room.roundOver,
    winner: room.winner,
    intermissionSec: Math.ceil(room.intermissionSec),
  };
}

function getRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    let humanCount = 0;
    let botCount = 0;
    for (const p of room.players.values()) {
      if (p.isBot) botCount++;
      else humanCount++;
    }
    if (room.persistent || humanCount > 0) {
      const host = room.hostId ? room.players.get(room.hostId) : null;
      list.push({
        id: room.id,
        name: room.name,
        mapId: room.mapId,
        mode: room.mode,
        humanCount,
        botCount,
        botDifficulty: room.botDifficulty,
        maxPlayers: room.maxPlayers,
        targetScore: room.targetScore,
        phase: room.phase,
        hasPassword: Boolean(room.password),
        hostName: host?.name ?? 'Sunucu',
      });
    }
  }
  return list;
}

function toLobbyState(room: RoomState): LobbyState {
  const players: LobbyPlayer[] = [];
  for (const p of room.players.values()) {
    players.push({
      id: p.id,
      name: p.name,
      team: p.team,
      ready: p.isBot ? true : p.ready,
      isHost: room.hostId === p.id,
      isBot: p.isBot,
      weapon: p.weapon,
      characterId: p.characterId,
      ping: p.ping,
    });
  }
  return {
    roomId: room.id,
    name: room.name,
    mapId: room.mapId,
    mode: room.mode,
    botDifficulty: room.botDifficulty,
    maxPlayers: room.maxPlayers,
    targetScore: room.targetScore,
    phase: room.phase,
    hasPassword: Boolean(room.password),
    hostId: room.hostId,
    players,
    chat: room.chat.slice(-25),
  };
}

function broadcastLobbyState(room: RoomState): void {
  const lobby = toLobbyState(room);
  for (const p of room.players.values()) {
    if (p.ws && p.inLobby && p.ws.readyState === WebSocket.OPEN) {
      send(p.ws, { type: 'lobby:state', playerId: p.id, lobby });
    }
  }
}

function ensureRoomHost(room: RoomState): void {
  if (room.hostId) {
    const existing = room.players.get(room.hostId);
    if (existing && !existing.isBot) return;
  }
  room.hostId = null;
  for (const p of room.players.values()) {
    if (!p.isBot) {
      room.hostId = p.id;
      break;
    }
  }
}

function send(ws: WebSocket | null, msg: ServerMessage): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room: RoomState, msg: ServerMessage, excludeId?: string): void {
  const raw = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.ws && p.id !== excludeId && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  }
}

function broadcastRoomsList(): void {
  const msg: ServerMessage = { type: 'rooms:list', rooms: getRoomSummaries() };
  const raw = JSON.stringify(msg);
  for (const client of wssClients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(raw);
    }
  }
}

const wssClients = new Set<WebSocket>();

function addChat(room: RoomState, message: ChatMessage): void {
  room.chat.push(message);
  if (room.chat.length > 40) room.chat.shift();
  broadcastRoom(room, { type: 'chat:message', message });
}

function pickSpawn(room: RoomState, player: ServerPlayer): { x: number; y: number; z: number; yaw: number } {
  const map = MAPS[room.mapId];
  const teamSpawns =
    room.mode === 'tdm'
      ? map.spawns.filter((s) => s.team === player.team)
      : map.spawns;
  const candidates = teamSpawns.length > 0 ? teamSpawns : map.spawns;

  let best = candidates[0];
  let bestScore = -1e9;
  for (const s of candidates) {
    let minEnemyDist = 999;
    let minAllyDist = 999;
    for (const other of room.players.values()) {
      if (!other.alive || other.id === player.id) continue;
      const d = Math.hypot(other.x - s.x, other.z - s.z);
      if (room.mode === 'ffa' || other.team !== player.team) {
        if (d < minEnemyDist) minEnemyDist = d;
      } else {
        if (d < minAllyDist) minAllyDist = d;
      }
    }
    const score = Math.min(minEnemyDist, 32) + Math.min(minAllyDist, 6) * 0.4 + Math.random() * 4;
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return {
    x: best.x + (Math.random() - 0.5) * 1.4,
    y: best.y,
    z: best.z + (Math.random() - 0.5) * 1.4,
    yaw: best.yaw,
  };
}

function respawnPlayer(room: RoomState, p: ServerPlayer, now: number): void {
  const sp = pickSpawn(room, p);
  p.x = sp.x;
  p.y = sp.y;
  p.z = sp.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.yaw = sp.yaw;
  p.pitch = 0;
  p.crouching = false;
  p.grounded = true;
  p.hp = 100;
  p.armor = 100;
  p.alive = true;
  p.respawnAt = 0;
  p.reloading = false;
  p.ammo = createInitialAmmo();
  p.grenadeCount = 2;

  send(p.ws, {
    type: 'player:respawned',
    player: toSnapshot(p, now),
    ammo: p.ammo,
    grenadeCount: p.grenadeCount,
  });
}

function balanceBotTeam(room: RoomState): TeamId {
  let alpha = 0;
  let bravo = 0;
  for (const p of room.players.values()) {
    if (p.team === 'alpha') alpha++;
    else bravo++;
  }
  return alpha <= bravo ? 'alpha' : 'bravo';
}

const BOT_NAMES = ['Talim-1', 'Talim-2', 'Talim-3', 'Talim-4', 'Talim-5', 'Talim-6', 'Talim-7', 'Talim-8'];
const BOT_WEAPONS: WeaponId[] = ['ak47', 'm4a1s', 'mp9', 'scar_h', 'famas', 'p90', 'm870', 'deagle', 'scout'];

function setRoomBotCount(room: RoomState, desiredCount: number): void {
  const target = Math.max(0, Math.min(8, Math.round(desiredCount)));
  const bots: ServerPlayer[] = [];
  for (const p of room.players.values()) {
    if (p.isBot) bots.push(p);
  }
  const now = Date.now();
  while (bots.length > target) {
    const bot = bots.pop()!;
    room.players.delete(bot.id);
    broadcastRoom(room, { type: 'player:left', playerId: bot.id });
  }
  while (bots.length < target) {
    const id = `bot-${crypto.randomBytes(4).toString('hex')}`;
    const idx = bots.length;
    const team = balanceBotTeam(room);
    const bot: ServerPlayer = {
      id,
      name: BOT_NAMES[idx % BOT_NAMES.length],
      team,
      isBot: true,
      ws: null,
      roomId: room.id,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      crouching: false,
      grounded: true,
      weapon: BOT_WEAPONS[idx % BOT_WEAPONS.length],
      characterId: CHARACTER_ORDER[idx % CHARACTER_ORDER.length],
      hp: 100,
      maxHp: 100,
      armor: 60,
      alive: true,
      respawnAt: 0,
      kills: 0,
      deaths: 0,
      headshots: 0,
      ping: 0,
      lastShotAt: 0,
      lastReloadEndAt: 0,
      reloading: false,
      hitFlashAt: 0,
      lastChatAt: 0,
      lastGrenadeAt: 0,
      ammo: createInitialAmmo(),
      grenadeCount: 0,
      isAliveConn: true,
      inLobby: false,
      ready: true,
      botStrafeDir: Math.random() > 0.5 ? 1 : -1,
      botStrafeTimer: 1.5,
      botWaypointX: (Math.random() - 0.5) * 32,
      botWaypointZ: (Math.random() - 0.5) * 32,
      botTargetTimer: 0,
      botBurstCooldown: 0,
    };
    const sp = pickSpawn(room, bot);
    bot.x = sp.x;
    bot.y = sp.y;
    bot.z = sp.z;
    bot.yaw = sp.yaw;
    room.players.set(id, bot);
    bots.push(bot);
    broadcastRoom(room, { type: 'player:joined', player: toSnapshot(bot, now) });
  }
  broadcastRoomsList();
}

function checkWinCondition(room: RoomState): void {
  if (room.roundOver) return;
  if (room.mode === 'tdm') {
    if (room.scoreAlpha >= room.targetScore) {
      room.roundOver = true;
      room.winner = 'alpha';
      room.intermissionSec = INTERMISSION_SECONDS;
    } else if (room.scoreBravo >= room.targetScore) {
      room.roundOver = true;
      room.winner = 'bravo';
      room.intermissionSec = INTERMISSION_SECONDS;
    }
  } else {
    for (const p of room.players.values()) {
      if (p.kills >= room.targetScore) {
        room.roundOver = true;
        room.winner = p.name;
        room.intermissionSec = INTERMISSION_SECONDS;
        break;
      }
    }
  }
}

function resetRound(room: RoomState): void {
  const now = Date.now();
  room.scoreAlpha = 0;
  room.scoreBravo = 0;
  room.targetScore = room.mode === 'tdm' ? 30 : 20;
  room.timeLeftSec = MATCH_DURATION_SEC;
  room.roundOver = false;
  room.winner = null;
  room.intermissionSec = 0;
  room.grenades.clear();
  room.killFeed = [];
  for (const p of room.players.values()) {
    p.kills = 0;
    p.deaths = 0;
    p.headshots = 0;
    respawnPlayer(room, p, now);
  }
  broadcastRoom(room, {
    type: 'match:changed',
    match: toMatchState(room),
    players: Array.from(room.players.values()).map((pl) => toSnapshot(pl, now)),
    grenades: [],
  });
}

function applyDamage(
  room: RoomState,
  attacker: ServerPlayer,
  victim: ServerPlayer,
  rawDamage: number,
  weapon: WeaponId | 'grenade',
  headshot: boolean,
  now: number
): boolean {
  if (!victim.alive || room.roundOver) return false;
  if (room.mode === 'tdm' && attacker.id !== victim.id && attacker.team === victim.team) {
    return false;
  }

  let dmg = Math.max(1, Math.round(rawDamage));
  // Armor absorbs 38% of damage
  if (victim.armor > 0) {
    const absorbed = Math.min(victim.armor, Math.round(dmg * 0.38));
    victim.armor -= absorbed;
    dmg -= Math.round(absorbed * 0.65);
  }

  victim.hp = Math.max(0, victim.hp - dmg);
  victim.hitFlashAt = now;

  send(victim.ws, {
    type: 'player:damaged',
    attackerId: attacker.id,
    ax: attacker.x,
    ay: attacker.y + 1.4,
    az: attacker.z,
    damage: dmg,
    hp: victim.hp,
    armor: victim.armor,
    headshot,
  });

  if (victim.hp <= 0) {
    victim.alive = false;
    victim.deaths += 1;
    victim.respawnAt = now + RESPAWN_SECONDS * 1000;

    if (attacker.id !== victim.id) {
      attacker.kills += 1;
      if (headshot) attacker.headshots += 1;
      if (room.mode === 'tdm') {
        if (attacker.team === 'alpha') room.scoreAlpha += 1;
        else room.scoreBravo += 1;
      }
    }

    const entry: KillFeedEntry = {
      id: crypto.randomBytes(5).toString('hex'),
      killerId: attacker.id,
      killerName: attacker.name,
      killerTeam: attacker.team,
      victimId: victim.id,
      victimName: victim.name,
      victimTeam: victim.team,
      weapon,
      headshot,
      timestamp: now,
    };
    room.killFeed.push(entry);
    if (room.killFeed.length > 6) room.killFeed.shift();
    broadcastRoom(room, { type: 'player:killed', entry });
    checkWinCondition(room);
    return true;
  }
  return false;
}

function handleShot(
  room: RoomState,
  shooter: ServerPlayer,
  weaponId: WeaponId,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  seq: number,
  now: number
): void {
  if (!shooter.alive || room.roundOver) return;
  const weapon = WEAPONS[weaponId];
  const minInterval = shooter.isBot ? weapon.fireRateMs * 2.2 : weapon.fireRateMs * 0.8;
  if (now - shooter.lastShotAt < minInterval) return;

  const ammo = shooter.ammo[weaponId];
  if (!shooter.isBot) {
    if (shooter.reloading && now < shooter.lastReloadEndAt) return;
    if (ammo.mag <= 0) return;
    ammo.mag -= 1;
    send(shooter.ws, {
      type: 'ammo:sync',
      weapon: weaponId,
      mag: ammo.mag,
      reserve: ammo.reserve,
      grenadeCount: shooter.grenadeCount,
    });
  }

  shooter.lastShotAt = now;
  shooter.weapon = weaponId;

  // Normalize ray direction
  const len = Math.hypot(dx, dy, dz);
  if (!Number.isFinite(len) || len < 0.001) return;
  const ndx = dx / len;
  const ndy = dy / len;
  const ndz = dz / len;

  // Keep ray origin close to shooter's eye to prevent wall-peek spoofing
  const eyeY = shooter.y + (shooter.crouching ? 1.04 : PLAYER_EYE_HEIGHT);
  let rOx = Number.isFinite(ox) ? ox : shooter.x;
  let rOy = Number.isFinite(oy) ? oy : eyeY;
  let rOz = Number.isFinite(oz) ? oz : shooter.z;
  const drift = Math.hypot(rOx - shooter.x, rOy - eyeY, rOz - shooter.z);
  if (drift > 1.8) {
    rOx = shooter.x;
    rOy = eyeY;
    rOz = shooter.z;
  }

  const map = MAPS[room.mapId];
  const pellets = weapon.pellets ?? 1;
  const pelletSpread = weapon.pelletSpread ?? 0;

  let totalHitDamage = 0;
  let anyHeadshot = false;
  let anyKilled = false;
  let primaryVictim: ServerPlayer | null = null;

  for (let pi = 0; pi < pellets; pi++) {
    let pdx = ndx;
    let pdy = ndy;
    let pdz = ndz;
    if (pellets > 1 && pelletSpread > 0) {
      pdx += (Math.random() - 0.5) * pelletSpread * 2;
      pdy += (Math.random() - 0.5) * pelletSpread * 2;
      pdz += (Math.random() - 0.5) * pelletSpread * 2;
      const plen = Math.hypot(pdx, pdy, pdz) || 1;
      pdx /= plen;
      pdy /= plen;
      pdz /= plen;
    }

    const worldHit = raycastMap(map, rOx, rOy, rOz, pdx, pdy, pdz, weapon.range);
    const maxDist = worldHit ? worldHit.dist : weapon.range;

    let hitPlayer: ServerPlayer | null = null;
    let hitZone: 'head' | 'body' | 'legs' = 'body';
    let hitDist = maxDist;

    for (const other of room.players.values()) {
      if (!other.alive || other.inLobby || other.id === shooter.id) continue;
      if (room.mode === 'tdm' && other.team === shooter.team) continue;

      const ph = raycastPlayerHitbox(
        rOx,
        rOy,
        rOz,
        pdx,
        pdy,
        pdz,
        other.x,
        other.y,
        other.z,
        other.crouching,
        hitDist
      );
      if (ph && ph.dist < hitDist) {
        hitDist = ph.dist;
        hitPlayer = other;
        hitZone = ph.zone;
      }
    }

    let hx = rOx + pdx * weapon.range;
    let hy = rOy + pdy * weapon.range;
    let hz = rOz + pdz * weapon.range;
    let nx = -pdx;
    let ny = -pdy;
    let nz = -pdz;
    let hitSurface: 'world' | 'player' | 'none' = 'none';
    let headshot = false;

    if (hitPlayer) {
      hx = rOx + pdx * hitDist;
      hy = rOy + pdy * hitDist;
      hz = rOz + pdz * hitDist;
      hitSurface = 'player';
      headshot = hitZone === 'head';

      let mult = 1;
      if (hitDist > weapon.falloffStart) {
        const t = Math.min(1, (hitDist - weapon.falloffStart) / Math.max(1, weapon.range - weapon.falloffStart));
        mult = 1 - t * (1 - weapon.minDamageMult);
      }
      const zoneMult =
        hitZone === 'head' ? weapon.headMultiplier : hitZone === 'legs' ? weapon.legMultiplier : 1;
      const botNerf = shooter.isBot ? 0.34 : 1;
      const dmg = weapon.damage * zoneMult * mult * botNerf;
      const killed = applyDamage(room, shooter, hitPlayer, dmg, weaponId, headshot, now);
      totalHitDamage += dmg;
      if (headshot) anyHeadshot = true;
      if (killed) anyKilled = true;
      primaryVictim = hitPlayer;
    } else if (worldHit) {
      hx = worldHit.x;
      hy = worldHit.y;
      hz = worldHit.z;
      nx = worldHit.nx;
      ny = worldHit.ny;
      nz = worldHit.nz;
      hitSurface = 'world';
    }

    broadcastRoom(
      room,
      {
        type: 'shot:event',
        shooterId: shooter.id,
        weapon: weaponId,
        ox: rOx,
        oy: rOy,
        oz: rOz,
        hx,
        hy,
        hz,
        nx,
        ny,
        nz,
        hitSurface,
        headshot,
      },
      shooter.isBot ? undefined : shooter.id
    );
  }

  if (primaryVictim) {
    send(shooter.ws, {
      type: 'hit:confirm',
      seq,
      victimId: primaryVictim.id,
      damage: Math.round(totalHitDamage),
      headshot: anyHeadshot,
      killed: anyKilled,
      victimHp: primaryVictim.hp,
    });
  }
}

function updateBots(room: RoomState, dt: number, now: number): void {
  const map = MAPS[room.mapId];
  for (const bot of room.players.values()) {
    if (!bot.isBot || !bot.alive) continue;

    // Find nearest visible enemy
    let target: ServerPlayer | null = null;
    let targetDist = 999;
    let visible = false;

    for (const other of room.players.values()) {
      if (!other.alive || other.id === bot.id) continue;
      if (room.mode === 'tdm' && other.team === bot.team) continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      const canSee =
        d < 46 && hasLineOfSight(map, bot.x, bot.y + 1.5, bot.z, other.x, other.y + 1.35, other.z);
      if (canSee && (!visible || d < targetDist)) {
        target = other;
        targetDist = d;
        visible = true;
      } else if (!visible && d < targetDist) {
        target = other;
        targetDist = d;
      }
    }

    bot.botStrafeTimer -= dt;
    if (bot.botStrafeTimer <= 0) {
      bot.botStrafeDir = Math.random() > 0.5 ? 1 : -1;
      bot.botStrafeTimer = 0.8 + Math.random() * 1.4;
    }

    let moveX = 0;
    let moveZ = 0;
    const speed = 4.2;

    if (target && visible) {
      const toX = target.x - bot.x;
      const toZ = target.z - bot.z;
      const desiredYaw = Math.atan2(-toX, -toZ);
      let diff = desiredYaw - bot.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      bot.yaw += clamp(diff, -dt * 5.2, dt * 5.2);

      const toY = target.y + 1.25 - (bot.y + 1.5);
      bot.pitch = clamp(Math.atan2(toY, Math.max(0.5, targetDist)), -0.7, 0.7);

      // Strafe laterally + maintain mid-range distance
      const rightX = Math.cos(bot.yaw);
      const rightZ = -Math.sin(bot.yaw);
      moveX += rightX * bot.botStrafeDir * speed * 0.78;
      moveZ += rightZ * bot.botStrafeDir * speed * 0.78;
      if (targetDist > 18) {
        moveX += (-Math.sin(bot.yaw)) * speed * 0.55;
        moveZ += (-Math.cos(bot.yaw)) * speed * 0.55;
      } else if (targetDist < 7) {
        moveX += Math.sin(bot.yaw) * speed * 0.55;
        moveZ += Math.cos(bot.yaw) * speed * 0.55;
      }

      bot.botBurstCooldown -= dt;
      if (Math.abs(diff) < 0.24 && bot.botBurstCooldown <= 0 && !room.roundOver) {
        const inaccuracy = 0.068 + (targetDist / 45) * 0.05;
        const aimDx = -Math.sin(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * inaccuracy;
        const aimDy = Math.sin(bot.pitch) + (Math.random() - 0.5) * inaccuracy * 0.7;
        const aimDz = -Math.cos(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * inaccuracy;
        handleShot(room, bot, bot.weapon, bot.x, bot.y + 1.52, bot.z, aimDx, aimDy, aimDz, 0, now);
        if (Math.random() < 0.14) bot.botBurstCooldown = 0.55 + Math.random() * 0.45;
      }
    } else {
      bot.botTargetTimer -= dt;
      if (bot.botTargetTimer <= 0 || Math.hypot(bot.botWaypointX - bot.x, bot.botWaypointZ - bot.z) < 2.2) {
        bot.botTargetTimer = 3 + Math.random() * 3.5;
        if (target && Math.random() < 0.65) {
          bot.botWaypointX = clamp(target.x + (Math.random() - 0.5) * 10, -24, 24);
          bot.botWaypointZ = clamp(target.z + (Math.random() - 0.5) * 10, -24, 24);
        } else {
          bot.botWaypointX = (Math.random() - 0.5) * 44;
          bot.botWaypointZ = (Math.random() - 0.5) * 44;
        }
      }
      const dx = bot.botWaypointX - bot.x;
      const dz = bot.botWaypointZ - bot.z;
      const len = Math.hypot(dx, dz) || 1;
      moveX = (dx / len) * speed;
      moveZ = (dz / len) * speed;
      bot.yaw = Math.atan2(-dx, -dz);
      bot.pitch = 0;
    }

    const oldX = bot.x;
    const oldZ = bot.z;
    const moved = moveWithCollision(map, bot.x, bot.y, bot.z, bot.x + moveX * dt, bot.z + moveZ * dt, PLAYER_HEIGHT);
    const separated = resolveActorOverlap(moved.x, bot.y, moved.z, Array.from(room.players.values()), bot.id);
    const finalCol = resolveHorizontalCollision(map, separated.x, bot.y, separated.z, PLAYER_HEIGHT);
    bot.x = finalCol.x;
    bot.z = finalCol.z;
    const floor = getFloorHeightAt(map, bot.x, bot.z, bot.y);
    if (floor > bot.y + 0.05) {
      bot.y = floor;
      bot.vy = 0;
    } else if (bot.y > floor) {
      bot.vy -= 22 * dt;
      bot.y = Math.max(floor, bot.y + bot.vy * dt);
      if (bot.y <= floor) bot.vy = 0;
    }
    bot.grounded = bot.y <= floor + 0.08;
    bot.vx = (bot.x - oldX) / Math.max(dt, 0.001);
    bot.vz = (bot.z - oldZ) / Math.max(dt, 0.001);

    // Pick new waypoint if stuck
    if (Math.hypot(bot.vx, bot.vz) < 0.7 && !visible) {
      bot.botTargetTimer = 0;
    }
  }
}

function updateGrenades(room: RoomState, dt: number, now: number): void {
  const map = MAPS[room.mapId];
  const GRAVITY = 21;

  for (const [gid, g] of room.grenades.entries()) {
    g.vy -= GRAVITY * dt;
    const nextX = g.x + g.vx * dt;
    const nextY = g.y + g.vy * dt;
    const nextZ = g.z + g.vz * dt;

    // Simple wall reflection
    const colX = resolveHorizontalCollision(map, nextX, g.y, g.z, 0.35, 0.2);
    if (Math.abs(colX.x - nextX) > 0.01) {
      g.vx = -g.vx * 0.55;
      g.x = colX.x;
    } else {
      g.x = nextX;
    }

    const colZ = resolveHorizontalCollision(map, g.x, g.y, nextZ, 0.35, 0.2);
    if (Math.abs(colZ.z - nextZ) > 0.01) {
      g.vz = -g.vz * 0.55;
      g.z = colZ.z;
    } else {
      g.z = nextZ;
    }

    const floorY = getFloorHeightAt(map, g.x, g.z, g.y) + 0.14;
    if (nextY < floorY) {
      g.y = floorY;
      g.vy = Math.abs(g.vy) > 1.2 ? -g.vy * 0.42 : 0;
      g.vx *= 0.78;
      g.vz *= 0.78;
    } else {
      g.y = nextY;
    }

    if (now >= g.explodeAt) {
      room.grenades.delete(gid);
      broadcastRoom(room, { type: 'grenade:explode', id: gid, x: g.x, y: g.y, z: g.z });

      const owner = room.players.get(g.ownerId);
      const radius = 8.2;
      for (const p of room.players.values()) {
        if (!p.alive) continue;
        const dist = Math.hypot(p.x - g.x, p.y + 1.0 - g.y, p.z - g.z);
        if (dist > radius) continue;
        if (room.mode === 'tdm' && p.team === g.team && p.id !== g.ownerId) continue;
        if (!hasLineOfSight(map, g.x, g.y + 0.25, g.z, p.x, p.y + 1.0, p.z)) continue;
        const falloff = 1 - dist / radius;
        const dmg = 115 * falloff * falloff + 18;
        const attacker = owner ?? p;
        applyDamage(room, attacker, p, dmg, 'grenade', false, now);
      }
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  // Stripe webhook MUST receive raw unparsed JSON bytes for signature verification
  registerStripeWebhookRoute(app);
  app.use(express.json());
  registerGamePassRoutes(app);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: getRoomSummaries() });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getRoomSummaries() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });

  wss.on('connection', (ws) => {
    const playerId = crypto.randomBytes(6).toString('hex');
    wssClients.add(ws);
    // Immediately send live room directory so lobby shows real counts before joining
    send(ws, { type: 'rooms:list', rooms: getRoomSummaries() });

    let currentRoom: RoomState | null = null;
    let currentPlayer: ServerPlayer | null = null;

    const leaveCurrentRoom = (announce = true): void => {
      if (!currentRoom || !currentPlayer) return;
      const room = currentRoom;
      const leaving = currentPlayer;
      room.players.delete(leaving.id);
      socketToClient.delete(ws);
      currentRoom = null;
      currentPlayer = null;
      ensureRoomHost(room);

      if (!leaving.inLobby) {
        broadcastRoom(room, { type: 'player:left', playerId: leaving.id });
      }
      if (announce) {
        addChat(room, {
          id: crypto.randomBytes(5).toString('hex'),
          playerId: 'system',
          playerName: 'Sistem',
          team: 'alpha',
          text: `${leaving.name} odadan ayrıldı.`,
          timestamp: Date.now(),
          system: true,
        });
      }
      broadcastLobbyState(room);

      let humansLeft = 0;
      for (const pl of room.players.values()) if (!pl.isBot) humansLeft++;
      if (humansLeft === 0) {
        setRoomBotCount(room, 0);
        if (!room.persistent) {
          rooms.delete(room.id);
        }
      }
      broadcastRoomsList();
    };

    const makePlayer = (
      room: RoomState,
      name: string,
      team: TeamId,
      weapon: WeaponId,
      inLobby: boolean,
      characterId: CharacterId = 'vanguard'
    ): ServerPlayer => ({
      id: playerId,
      name,
      team,
      isBot: false,
      ws,
      roomId: room.id,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      crouching: false,
      grounded: true,
      weapon,
      characterId,
      hp: 100,
      maxHp: 100,
      armor: 100,
      alive: true,
      respawnAt: 0,
      kills: 0,
      deaths: 0,
      headshots: 0,
      ping: 15,
      lastShotAt: 0,
      lastReloadEndAt: 0,
      reloading: false,
      hitFlashAt: 0,
      lastChatAt: 0,
      lastGrenadeAt: 0,
      ammo: createInitialAmmo(),
      grenadeCount: 2,
      isAliveConn: true,
      inLobby,
      ready: false,
      botStrafeDir: 1,
      botStrafeTimer: 1,
      botWaypointX: 0,
      botWaypointZ: 0,
      botTargetTimer: 0,
      botBurstCooldown: 0,
    });

    const enterMatch = (room: RoomState, player: ServerPlayer, now: number): void => {
      player.inLobby = false;
      player.ready = true;
      player.alive = true;
      player.hp = 100;
      player.armor = 100;
      player.reloading = false;
      player.ammo = createInitialAmmo();
      player.grenadeCount = 2;
      const sp = pickSpawn(room, player);
      player.x = sp.x;
      player.y = sp.y;
      player.z = sp.z;
      player.yaw = sp.yaw;

      send(player.ws, {
        type: 'init',
        playerId: player.id,
        match: toMatchState(room),
        players: Array.from(room.players.values())
          .filter((pl) => !pl.inLobby)
          .map((pl) => toSnapshot(pl, now)),
        chat: room.chat,
        killFeed: room.killFeed,
        rooms: getRoomSummaries(),
        grenades: Array.from(room.grenades.values()),
        ammo: player.ammo,
        grenadeCount: player.grenadeCount,
      });

      broadcastRoom(room, { type: 'player:joined', player: toSnapshot(player, now) }, player.id);
    };

    ws.on('pong', () => {
      if (currentPlayer) currentPlayer.isAliveConn = true;
    });

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      const now = Date.now();

      if (msg.type === 'ping') {
        if (currentPlayer && typeof msg.t === 'number') {
          const rtt = Math.max(1, Math.min(999, now - msg.t));
          currentPlayer.ping = Math.round(currentPlayer.ping * 0.7 + rtt * 0.3);
        }
        send(ws, { type: 'pong', t: msg.t });
        return;
      }

      if (msg.type === 'create_room') {
        leaveCurrentRoom(false);
        const roomId = `r-${crypto.randomBytes(3).toString('hex')}`;
        const roomName = sanitizeText(msg.roomName, 26) || `Oda ${roomId.slice(2).toUpperCase()}`;
        const mapId = sanitizeMapId(msg.mapId);
        const mode = sanitizeMode(msg.mode);
        const maxPlayers = clamp(Math.round(Number(msg.maxPlayers) || 12), 2, 16);
        const targetScore = clamp(Math.round(Number(msg.targetScore) || (mode === 'tdm' ? 30 : 20)), 10, 100);
        const password = sanitizeText(msg.password, 20);
        const name = sanitizeText(msg.name, 16) || `Oyuncu-${playerId.slice(0, 4).toUpperCase()}`;
        const weapon = sanitizeWeapon(msg.weapon);
        const characterId = sanitizeCharacterId(msg.characterId);

        const room = createRoom(roomId, roomName, mapId, mode, false, {
          maxPlayers,
          targetScore,
          password,
          phase: 'waiting',
        });
        const team = mode === 'tdm' ? sanitizeTeam(msg.team) : 'alpha';
        const player = makePlayer(room, name, team, weapon, true, characterId);
        player.ready = true;
        room.players.set(playerId, player);
        room.hostId = playerId;
        currentRoom = room;
        currentPlayer = player;
        socketToClient.set(ws, { playerId, roomId: room.id });

        if (msg.withBots) {
          setRoomBotCount(room, 4);
        }

        addChat(room, {
          id: crypto.randomBytes(5).toString('hex'),
          playerId: 'system',
          playerName: 'Sistem',
          team: 'alpha',
          text: `${player.name} lobiyi oluşturdu.`,
          timestamp: now,
          system: true,
        });
        broadcastLobbyState(room);
        broadcastRoomsList();
        return;
      }

      if (msg.type === 'join_lobby') {
        const room = rooms.get(sanitizeRoomId(msg.roomId));
        if (!room) {
          send(ws, { type: 'lobby:error', message: 'Oda bulunamadı.' });
          return;
        }
        if (room.password && room.password !== sanitizeText(msg.password, 20)) {
          send(ws, { type: 'lobby:error', message: 'Oda şifresi hatalı.' });
          return;
        }
        let humans = 0;
        for (const p of room.players.values()) if (!p.isBot) humans++;
        if (humans >= room.maxPlayers) {
          send(ws, { type: 'lobby:error', message: 'Oda dolu.' });
          return;
        }

        leaveCurrentRoom(false);
        const name = sanitizeText(msg.name, 16) || `Oyuncu-${playerId.slice(0, 4).toUpperCase()}`;
        const weapon = sanitizeWeapon(msg.weapon);
        const characterId = sanitizeCharacterId(msg.characterId);
        const team = room.mode === 'tdm' ? sanitizeTeam(msg.team) : 'alpha';
        const player = makePlayer(room, name, team, weapon, true, characterId);
        room.players.set(playerId, player);
        ensureRoomHost(room);
        currentRoom = room;
        currentPlayer = player;
        socketToClient.set(ws, { playerId, roomId: room.id });

        addChat(room, {
          id: crypto.randomBytes(5).toString('hex'),
          playerId: 'system',
          playerName: 'Sistem',
          team: 'alpha',
          text: `${player.name} lobiye katıldı.`,
          timestamp: now,
          system: true,
        });
        broadcastLobbyState(room);
        broadcastRoomsList();
        return;
      }

      if (msg.type === 'leave_lobby') {
        leaveCurrentRoom(true);
        send(ws, { type: 'lobby:left' });
        return;
      }

      if (msg.type === 'leave_match') {
        leaveCurrentRoom(true);
        send(ws, { type: 'lobby:left' });
        return;
      }

      if (msg.type === 'join') {
        const roomId = sanitizeRoomId(msg.roomId);
        const mapId = sanitizeMapId(msg.mapId);
        const mode = sanitizeMode(msg.mode);
        const name = sanitizeText(msg.name, 16) || `Oyuncu-${playerId.slice(0, 4).toUpperCase()}`;
        const weapon = sanitizeWeapon(msg.weapon);

        leaveCurrentRoom(false);

        const room = getOrCreateRoom(roomId, mapId, mode);
        if (room.password && room.password !== sanitizeText(msg.password, 20)) {
          send(ws, { type: 'lobby:error', message: 'Oda şifresi hatalı.' });
          return;
        }
        let humans = 0;
        for (const p of room.players.values()) if (!p.isBot) humans++;
        if (humans >= room.maxPlayers) {
          send(ws, { type: 'lobby:error', message: 'Oda dolu.' });
          return;
        }
        if (humans === 0 && !room.persistent) {
          room.mapId = mapId;
          room.mode = mode;
          room.targetScore = mode === 'tdm' ? 30 : 20;
        }
        room.phase = 'playing';

        const team = room.mode === 'tdm' ? sanitizeTeam(msg.team) : 'alpha';
        const characterId = sanitizeCharacterId(msg.characterId);
        const player = makePlayer(room, name, team, weapon, false, characterId);
        room.players.set(playerId, player);
        ensureRoomHost(room);
        currentRoom = room;
        currentPlayer = player;
        socketToClient.set(ws, { playerId, roomId: room.id });

        if (msg.withBots) {
          let existingBots = 0;
          for (const pl of room.players.values()) if (pl.isBot) existingBots++;
          if (existingBots === 0) setRoomBotCount(room, 5);
        }

        enterMatch(room, player, now);
        addChat(room, {
          id: crypto.randomBytes(5).toString('hex'),
          playerId: 'system',
          playerName: 'Sistem',
          team: 'alpha',
          text: `${player.name} oyuna katıldı.`,
          timestamp: now,
          system: true,
        });
        broadcastLobbyState(room);
        broadcastRoomsList();
        return;
      }

      if (!currentRoom || !currentPlayer) return;

      if (msg.type === 'lobby_ready') {
        currentPlayer.ready = Boolean(msg.ready);
        broadcastLobbyState(currentRoom);
        return;
      }

      if (msg.type === 'lobby_team') {
        currentPlayer.team = sanitizeTeam(msg.team);
        broadcastLobbyState(currentRoom);
        return;
      }

      if (msg.type === 'lobby_weapon') {
        currentPlayer.weapon = sanitizeWeapon(msg.weapon);
        broadcastLobbyState(currentRoom);
        return;
      }

      if (msg.type === 'lobby_character') {
        currentPlayer.characterId = sanitizeCharacterId(msg.characterId);
        broadcastLobbyState(currentRoom);
        return;
      }

      if (msg.type === 'lobby_settings') {
        if (currentRoom.hostId !== currentPlayer.id) return;
        currentRoom.mapId = sanitizeMapId(msg.mapId);
        currentRoom.mode = sanitizeMode(msg.mode);
        currentRoom.targetScore = clamp(Math.round(Number(msg.targetScore) || 30), 10, 100);
        currentRoom.maxPlayers = clamp(Math.round(Number(msg.maxPlayers) || 12), 2, 16);
        broadcastLobbyState(currentRoom);
        broadcastRoomsList();
        return;
      }

      if (msg.type === 'lobby_set_bots') {
        if (currentRoom.hostId !== currentPlayer.id) return;
        setRoomBotCount(currentRoom, Number(msg.count) || 0);
        broadcastLobbyState(currentRoom);
        return;
      }

      if (msg.type === 'lobby_start') {
        // Host starts the waiting room; or any player enters immediately if already playing
        if (currentRoom.phase === 'waiting' && currentRoom.hostId !== currentPlayer.id) {
          send(ws, { type: 'lobby:error', message: 'Sadece oda kurucusu maçı başlatabilir.' });
          return;
        }
        const room = currentRoom;
        if (room.phase === 'waiting') {
          room.phase = 'playing';
          room.scoreAlpha = 0;
          room.scoreBravo = 0;
          room.timeLeftSec = MATCH_DURATION_SEC;
          room.roundOver = false;
          room.winner = null;
          room.intermissionSec = 0;
          room.grenades.clear();
          room.killFeed = [];
          for (const pl of room.players.values()) {
            pl.kills = 0;
            pl.deaths = 0;
            pl.headshots = 0;
            if (!pl.isBot && pl.inLobby) {
              enterMatch(room, pl, now);
            }
          }
          broadcastRoomsList();
        } else if (currentPlayer.inLobby) {
          enterMatch(room, currentPlayer, now);
        }
        return;
      }

      if (msg.type === 'chat') {
        if (now - currentPlayer.lastChatAt < 450) return;
        const text = sanitizeText(msg.text, 140);
        if (!text) return;
        currentPlayer.lastChatAt = now;
        addChat(currentRoom, {
          id: crypto.randomBytes(5).toString('hex'),
          playerId: currentPlayer.id,
          playerName: currentPlayer.name,
          team: currentPlayer.team,
          text,
          timestamp: now,
        });
        broadcastLobbyState(currentRoom);
        return;
      }

      if (msg.type === 'state') {
        if (!currentPlayer.alive || currentPlayer.inLobby) return;
        const map = MAPS[currentRoom.mapId];
        const limit = map.size;
        const rawX = clamp(Number(msg.x) || 0, -limit, limit);
        const rawY = clamp(Number(msg.y) || 0, -2, 18);
        const rawZ = clamp(Number(msg.z) || 0, -limit, limit);
        const crouching = Boolean(msg.crouching);
        const pHeight = crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;

        // Enforce server-side collision so players cannot pass through walls, ramps, or props
        const jumpDist = Math.hypot(rawX - currentPlayer.x, rawZ - currentPlayer.z);
        const resolved =
          jumpDist < 4.5
            ? moveWithCollision(map, currentPlayer.x, rawY, currentPlayer.z, rawX, rawZ, pHeight)
            : resolveHorizontalCollision(map, rawX, rawY, rawZ, pHeight);

        const floorY = getFloorHeightAt(map, resolved.x, resolved.z, Math.max(0, rawY));
        let finalY = Math.max(floorY - 0.15, rawY);
        const ceilY = getCeilingHeightAt(map, resolved.x, finalY, resolved.z);
        if (finalY + pHeight > ceilY) {
          finalY = Math.max(floorY, ceilY - pHeight);
        }

        currentPlayer.x = resolved.x;
        currentPlayer.y = clamp(finalY, -0.5, 18);
        currentPlayer.z = resolved.z;
        currentPlayer.vx = clamp(Number(msg.vx) || 0, -20, 20);
        currentPlayer.vz = clamp(Number(msg.vz) || 0, -20, 20);
        currentPlayer.yaw = Number.isFinite(msg.yaw) ? msg.yaw : currentPlayer.yaw;
        currentPlayer.pitch = clamp(Number(msg.pitch) || 0, -1.55, 1.55);
        currentPlayer.crouching = crouching;
        currentPlayer.grounded = Boolean(msg.grounded);
        currentPlayer.weapon = sanitizeWeapon(msg.weapon);
        currentPlayer.reloading = Boolean(msg.reloading) && now < currentPlayer.lastReloadEndAt;
        return;
      }

      if (msg.type === 'switch_weapon') {
        currentPlayer.weapon = sanitizeWeapon(msg.weapon);
        currentPlayer.reloading = false;
        return;
      }

      if (msg.type === 'reload') {
        const w = sanitizeWeapon(msg.weapon);
        const def = WEAPONS[w];
        const a = currentPlayer.ammo[w];
        if (a.mag >= def.magSize || a.reserve <= 0) return;
        const need = def.magSize - a.mag;
        const take = Math.min(need, a.reserve);
        a.mag += take;
        a.reserve -= take;
        currentPlayer.reloading = true;
        currentPlayer.lastReloadEndAt = now + def.reloadMs;
        send(ws, {
          type: 'ammo:sync',
          weapon: w,
          mag: a.mag,
          reserve: a.reserve,
          grenadeCount: currentPlayer.grenadeCount,
        });
        return;
      }

      if (msg.type === 'shoot') {
        if (currentPlayer.inLobby) return;
        handleShot(
          currentRoom,
          currentPlayer,
          sanitizeWeapon(msg.weapon),
          Number(msg.ox),
          Number(msg.oy),
          Number(msg.oz),
          Number(msg.dx),
          Number(msg.dy),
          Number(msg.dz),
          Number(msg.seq) || 0,
          now
        );
        return;
      }

      if (msg.type === 'throw_grenade') {
        if (!currentPlayer.alive || currentPlayer.inLobby || currentPlayer.grenadeCount <= 0) return;
        if (now - currentPlayer.lastGrenadeAt < 1000) return;
        currentPlayer.grenadeCount -= 1;
        currentPlayer.lastGrenadeAt = now;
        const len = Math.hypot(msg.dx, msg.dy, msg.dz) || 1;
        const speed = 17.5;
        const g: GrenadeState = {
          id: crypto.randomBytes(5).toString('hex'),
          ownerId: currentPlayer.id,
          team: currentPlayer.team,
          x: currentPlayer.x + (msg.dx / len) * 0.55,
          y: currentPlayer.y + (currentPlayer.crouching ? 1.0 : 1.48),
          z: currentPlayer.z + (msg.dz / len) * 0.55,
          vx: (msg.dx / len) * speed,
          vy: (msg.dy / len) * speed + 4.4,
          vz: (msg.dz / len) * speed,
          explodeAt: now + 2100,
        };
        currentRoom.grenades.set(g.id, g);
        broadcastRoom(currentRoom, { type: 'grenade:spawn', grenade: g });
        send(ws, {
          type: 'ammo:sync',
          weapon: currentPlayer.weapon,
          mag: currentPlayer.ammo[currentPlayer.weapon].mag,
          reserve: currentPlayer.ammo[currentPlayer.weapon].reserve,
          grenadeCount: currentPlayer.grenadeCount,
        });
        return;
      }

      if (msg.type === 'set_bots') {
        setRoomBotCount(currentRoom, Number(msg.count) || 0);
        broadcastLobbyState(currentRoom);
        return;
      }

      if (msg.type === 'switch_team') {
        const nextTeam = sanitizeTeam(msg.team);
        if (currentPlayer.team !== nextTeam) {
          currentPlayer.team = nextTeam;
          if (currentRoom.mode === 'tdm' && !currentPlayer.inLobby) {
            respawnPlayer(currentRoom, currentPlayer, now);
          }
          broadcastLobbyState(currentRoom);
        }
        return;
      }

      if (msg.type === 'change_map') {
        currentRoom.mapId = sanitizeMapId(msg.mapId);
        currentRoom.mode = sanitizeMode(msg.mode);
        resetRound(currentRoom);
        broadcastLobbyState(currentRoom);
        broadcastRoomsList();
        return;
      }

      if (msg.type === 'respawn_now') {
        if (!currentPlayer.alive && !currentPlayer.inLobby && now >= currentPlayer.respawnAt - 200) {
          respawnPlayer(currentRoom, currentPlayer, now);
        }
      }
    });

    ws.on('close', () => {
      wssClients.delete(ws);
      socketToClient.delete(ws);
      leaveCurrentRoom(true);
    });
  });

  // Authoritative 20 Hz game loop
  let lastTick = Date.now();
  const tickTimer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.1, (now - lastTick) / 1000);
    lastTick = now;

    for (const room of rooms.values()) {
      if (room.phase !== 'playing') continue;
      let hasActiveHumans = false;
      for (const p of room.players.values()) {
        if (!p.isBot && !p.inLobby) {
          hasActiveHumans = true;
          break;
        }
      }
      if (!hasActiveHumans) continue;

      if (room.roundOver) {
        room.intermissionSec -= dt;
        if (room.intermissionSec <= 0) {
          resetRound(room);
        }
      } else {
        room.timeLeftSec = Math.max(0, room.timeLeftSec - dt);
        if (room.timeLeftSec <= 0) {
          room.roundOver = true;
          if (room.mode === 'tdm') {
            room.winner =
              room.scoreAlpha > room.scoreBravo
                ? 'alpha'
                : room.scoreBravo > room.scoreAlpha
                  ? 'bravo'
                  : 'draw';
          } else {
            let top: ServerPlayer | null = null;
            for (const p of room.players.values()) {
              if (!p.inLobby && (!top || p.kills > top.kills)) top = p;
            }
            room.winner = top ? top.name : 'draw';
          }
          room.intermissionSec = INTERMISSION_SECONDS;
        }
      }

      // Respawn elapsed dead players
      for (const p of room.players.values()) {
        if (p.inLobby) continue;
        if (!p.alive && now >= p.respawnAt) {
          respawnPlayer(room, p, now);
        }
        if (p.reloading && now >= p.lastReloadEndAt) {
          p.reloading = false;
        }
      }

      updateBots(room, dt, now);
      updateGrenades(room, dt, now);

      const snap: ServerMessage = {
        type: 'snapshot',
        match: toMatchState(room),
        players: Array.from(room.players.values())
          .filter((pl) => !pl.inLobby)
          .map((pl) => toSnapshot(pl, now)),
        grenades: Array.from(room.grenades.values()),
      };
      broadcastRoom(room, snap);
    }
  }, 50);

  // Heartbeat every 25s
  const hbTimer = setInterval(() => {
    for (const [ws, info] of socketToClient.entries()) {
      const room = rooms.get(info.roomId);
      const pl = room?.players.get(info.playerId);
      if (!pl || !pl.isAliveConn) {
        ws.terminate();
        continue;
      }
      pl.isAliveConn = false;
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(tickTimer);
    clearInterval(hbTimer);
  });

  // Expose PLAYER_CROUCH_HEIGHT reference use so unused import check is clean
  void PLAYER_CROUCH_HEIGHT;

  if (!isProd && fs.existsSync(path.join(__dirname, 'vite.config.ts'))) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    // In Vite 8 middlewareMode with HMR disabled, /@vite/client still invokes
    // transport.connect() and logs a failing vite-hmr WebSocket error.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed) return next();
        const patched = transformed.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in middlewareMode */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          );
        res.setHeader('Cache-Control', 'no-store');
        res.type('application/javascript').send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`KIZIL HAT server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
