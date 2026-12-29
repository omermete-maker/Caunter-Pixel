import React, { useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Crown,
  Crosshair,
  Gamepad2,
  Lock,
  LogOut,
  Package,
  Play,
  Plus,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  GameMode,
  LobbyState,
  MapId,
  RoomSummary,
  TeamId,
  WeaponCategoryKey,
  WeaponId,
} from '../shared/types.ts';
import { MAP_ORDER, MAPS } from '../shared/maps.ts';
import { WEAPON_CATEGORIES, WEAPON_ORDER, WEAPONS } from '../shared/weapons.ts';
import { CHARACTER_ORDER, CHARACTERS, CharacterId } from '../shared/characters.ts';
import { CharacterPreview } from './CharacterPreview.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { ShopAndCasesModal } from './ShopAndCasesModal.tsx';
import { AccountModal } from './AccountModal.tsx';
import { WeaponStudioModal } from './WeaponStudioModal.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { LevelBadge } from './LevelBadge.tsx';
import { GamePassModal } from './GamePassModal.tsx';

type LobbyTab = 'quick' | 'rooms' | 'arsenal' | 'characters';

interface LobbyScreenProps {
  connected: boolean;
  playerId: string;
  name: string;
  setName: (v: string) => void;
  selectedMap: MapId;
  onSelectMap: (m: MapId) => void;
  selectedMode: GameMode;
  setSelectedMode: (m: GameMode) => void;
  selectedTeam: TeamId;
  setSelectedTeam: (t: TeamId) => void;
  selectedCharacter: CharacterId;
  onSelectCharacter: (c: CharacterId) => void;
  selectedWeapon: WeaponId;
  onSelectWeapon: (w: WeaponId) => void;
  loadout: WeaponId[];
  onEquipSlot: (slotIndex: number, weaponId: WeaponId) => void;
  rooms: RoomSummary[];
  lobby: LobbyState | null;
  lobbyError: string | null;
  onClearError: () => void;
  isShortScreen: boolean;
  touchControls: boolean;
  onToggleTouch: () => void;
  gyroEnabled: boolean;
  onOpenGyroSettings: () => void;
  onQuickJoin: (opts?: {
    withBots?: boolean;
    overrideRoom?: string;
    overrideMap?: MapId;
    overrideMode?: GameMode;
    password?: string;
  }) => void;
  onCreateRoom: (opts: {
    roomName: string;
    mapId: MapId;
    mode: GameMode;
    maxPlayers: number;
    targetScore: number;
    password?: string;
    withBots?: boolean;
  }) => void;
  onJoinLobby: (roomId: string, password?: string) => void;
  onLeaveLobby: () => void;
  onSetLobbyReady: (ready: boolean) => void;
  onSetLobbyTeam: (team: TeamId) => void;
  onSetLobbyWeapon: (weapon: WeaponId) => void;
  onSetLobbyCharacter: (characterId: CharacterId) => void;
  onUpdateLobbySettings: (opts: {
    mapId: MapId;
    mode: GameMode;
    targetScore: number;
    maxPlayers: number;
  }) => void;
  onSetLobbyBots: (count: number) => void;
  onStartLobbyMatch: () => void;
  onSendChat: (text: string) => void;
}

function getDetailedStats(id: WeaponId): { label: string; pct: number; raw: string; color: string }[] {
  const w = WEAPONS[id];
  const totalDmg = w.damage * (w.pellets ?? 1);
  const dmgPct = Math.min(100, Math.max(12, Math.round((totalDmg / 135) * 100)));
  const rpm = Math.round(60000 / w.fireRateMs);
  const rpmPct = Math.min(100, Math.max(10, Math.round((rpm / 1200) * 100)));
  const accPct = Math.min(100, Math.max(15, Math.round((1 - Math.min(0.014, w.spreadAds) / 0.014) * 100)));
  const mobPct = Math.min(100, Math.max(14, Math.round(((w.moveSpeedMult - 0.78) / 0.38) * 100)));
  const rngPct = Math.min(100, Math.max(14, Math.round((w.range / 250) * 100)));
  const magPct = Math.min(100, Math.max(12, Math.round((w.magSize / 100) * 100)));
  return [
    { label: 'Hasar', pct: dmgPct, raw: w.pellets ? `${w.damage}×${w.pellets}` : `${w.damage}`, color: 'bg-red-500' },
    { label: 'Atış Hızı', pct: rpmPct, raw: `${rpm}`, color: 'bg-amber-400' },
    { label: 'İsabet', pct: accPct, raw: `${accPct}`, color: 'bg-sky-400' },
    { label: 'Çeviklik', pct: mobPct, raw: `${Math.round(w.moveSpeedMult * 100)}%`, color: 'bg-emerald-400' },
    { label: 'Menzil', pct: rngPct, raw: `${w.range}m`, color: 'bg-indigo-400' },
    { label: 'Şarjör', pct: magPct, raw: `${w.magSize}`, color: 'bg-slate-300' },
  ];
}

function weaponTags(id: WeaponId): string[] {
  const w = WEAPONS[id];
  const tags: string[] = [];
  if (w.suppressed) tags.push('Susturucu');
  if (w.hasScope) tags.push('Dürbün');
  if (w.boltAction) tags.push('Sürgülü');
  if (w.pellets && w.pellets > 1) tags.push(`${w.pellets} Saçma`);
  if (w.auto) tags.push('Oto');
  if (w.magSize >= 50) tags.push(`${w.magSize} Mermi`);
  return tags.slice(0, 3);
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  connected,
  playerId,
  name,
  setName,
  selectedMap,
  onSelectMap,
  selectedMode,
  setSelectedMode,
  selectedTeam,
  setSelectedTeam,
  selectedCharacter,
  onSelectCharacter,
  selectedWeapon,
  onSelectWeapon,
  loadout,
  onEquipSlot,
  rooms,
  lobby,
  lobbyError,
  onClearError,
  isShortScreen,
  touchControls,
  onToggleTouch,
  gyroEnabled,
  onOpenGyroSettings,
  onQuickJoin,
  onCreateRoom,
  onJoinLobby,
  onLeaveLobby,
  onSetLobbyReady,
  onSetLobbyTeam,
  onSetLobbyWeapon,
  onSetLobbyCharacter,
  onUpdateLobbySettings,
  onSetLobbyBots,
  onStartLobbyMatch,
  onSendChat,
}) => {
  const [tab, setTab] = useState<LobbyTab>('quick');
  const [modeFilter, setModeFilter] = useState<'all' | GameMode>('all');
  const [roomSearch, setRoomSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Create room form state
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomMap, setNewRoomMap] = useState<MapId>(selectedMap);
  const [newRoomMode, setNewRoomMode] = useState<GameMode>(selectedMode);
  const [newRoomMax, setNewRoomMax] = useState(12);
  const [newRoomTarget, setNewRoomTarget] = useState(30);
  const [newRoomPassword, setNewRoomPassword] = useState('');
  const [newRoomBots, setNewRoomBots] = useState(false);

  // Password prompt modal for locked room
  const [pwPrompt, setPwPrompt] = useState<{ room: RoomSummary; mode: 'lobby' | 'play' } | null>(null);
  const [pwInput, setPwInput] = useState('');

  // Arsenal browser state
  const [catFilter, setCatFilter] = useState<WeaponCategoryKey | 'all'>('all');
  const [inspectWeapon, setInspectWeapon] = useState<WeaponId>(selectedWeapon);
  const [lobbyChatDraft, setLobbyChatDraft] = useState('');
  const [shopOpen, setShopOpen] = useState(false);
  const [passOpen, setPassOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const {
    user: authUser,
    profile: authProfile,
    syncing: authSyncing,
    gamePass,
    gamePassNotice,
    clearGamePassNotice,
  } = useAuth();

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return rooms.filter((r) => {
      if (modeFilter !== 'all' && r.mode !== modeFilter) return false;
      if (q && !r.name.toLowerCase().includes(q) && !MAPS[r.mapId].name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rooms, modeFilter, roomSearch]);

  const filteredWeapons = useMemo(() => {
    if (catFilter === 'all') return WEAPON_ORDER;
    return WEAPON_ORDER.filter((id) => WEAPONS[id].categoryKey === catFilter);
  }, [catFilter]);

  const totalOnline = rooms.reduce((acc, r) => acc + r.humanCount, 0);

  const submitCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateRoom({
      roomName: newRoomName.trim() || `${name.trim() || 'Kızıl'} Odası`,
      mapId: newRoomMap,
      mode: newRoomMode,
      maxPlayers: newRoomMax,
      targetScore: newRoomTarget,
      password: newRoomPassword.trim() || undefined,
      withBots: newRoomBots,
    });
    setShowCreate(false);
    setNewRoomPassword('');
  };

  const handleRoomAction = (room: RoomSummary, action: 'lobby' | 'play') => {
    if (room.hasPassword) {
      setPwPrompt({ room, mode: action });
      setPwInput('');
      return;
    }
    if (action === 'lobby') onJoinLobby(room.id);
    else onQuickJoin({ overrideRoom: room.id, overrideMap: room.mapId, overrideMode: room.mode });
  };

  const submitPasswordJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwPrompt) return;
    const { room, mode } = pwPrompt;
    if (mode === 'lobby') {
      onJoinLobby(room.id, pwInput);
    } else {
      onQuickJoin({
        overrideRoom: room.id,
        overrideMap: room.mapId,
        overrideMode: room.mode,
        password: pwInput,
      });
    }
    setPwPrompt(null);
    setPwInput('');
  };

  // ==================== WAITING ROOM VIEW ====================
  if (lobby) {
    const me = lobby.players.find((p) => p.id === playerId);
    const isHost = lobby.hostId === playerId;
    const alphaTeam = lobby.players.filter((p) => p.team === 'alpha');
    const bravoTeam = lobby.players.filter((p) => p.team === 'bravo');
    const botCount = lobby.players.filter((p) => p.isBot).length;
    const readyCount = lobby.players.filter((p) => p.ready).length;

    const sendLobbyChat = (e: React.FormEvent) => {
      e.preventDefault();
      const t = lobbyChatDraft.trim();
      if (!t) return;
      onSendChat(t);
      setLobbyChatDraft('');
    };

    return (
      <div className={`pointer-events-auto fps-panel w-full max-w-[920px] flex flex-col gap-3 ${isShortScreen ? 'p-3 max-h-[82dvh]' : 'p-4 sm:p-5 max-h-[84dvh]'} overflow-hidden`}>
        {/* Room Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className={`font-display font-bold text-white leading-none truncate ${isShortScreen ? 'text-xl' : 'text-2xl'}`}>
                {lobby.name}
              </h2>
              {lobby.hasPassword && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
              <span className={`px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                lobby.phase === 'playing' ? 'bg-red-600/30 text-red-300 border border-red-500/40' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              }`}>
                {lobby.phase === 'playing' ? 'Maçta' : 'Bekliyor'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {MAPS[lobby.mapId].name} · {lobby.mode === 'tdm' ? 'Takım Çatışması' : 'Herkes Tek'} · Hedef {lobby.targetScore} Skor · {lobby.players.filter((p) => !p.isBot).length}/{lobby.maxPlayers} Oyuncu
              {botCount > 0 ? ` · ${botCount} Bot` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onLeaveLobby}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-white/5 hover:bg-red-600/25 border border-white/15 text-slate-200 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Ayrıl</span>
          </button>
        </div>

        {lobbyError && (
          <div className="flex items-center justify-between px-3 py-1.5 bg-red-600/25 border border-red-500/50 text-xs text-red-200 shrink-0">
            <span>{lobbyError}</span>
            <button type="button" onClick={onClearError} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-3 overflow-y-auto fps-scroll">
          {/* Player Roster (7 cols) */}
          <div className="md:col-span-7 flex flex-col gap-2 min-h-0">
            {lobby.mode === 'tdm' ? (
              <div className="grid grid-cols-2 gap-2">
                {(['alpha', 'bravo'] as TeamId[]).map((tid) => {
                  const list = tid === 'alpha' ? alphaTeam : bravoTeam;
                  const isBlue = tid === 'alpha';
                  return (
                    <div key={tid} className="bg-white/[0.03] border border-white/10 p-2 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between border-b border-white/10 pb-1">
                        <span className={`text-xs font-bold ${isBlue ? 'text-sky-400' : 'text-red-400'}`}>
                          {isBlue ? 'MAVİ TAKIM' : 'KIRMIZI TAKIM'} ({list.length})
                        </span>
                        {me?.team !== tid && (
                          <button
                            type="button"
                            onClick={() => onSetLobbyTeam(tid)}
                            className="text-[10px] px-1.5 py-0.5 bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                          >
                            Geç
                          </button>
                        )}
                      </div>
                      <div className="flex flex-col gap-1 max-h-[170px] overflow-y-auto fps-scroll">
                        {list.length === 0 ? (
                          <span className="text-[11px] text-slate-500 py-2 text-center">Oyuncu bekleniyor</span>
                        ) : (
                          list.map((p) => (
                            <div
                              key={p.id}
                              className={`flex items-center justify-between px-2 py-1 text-xs border ${
                                p.id === playerId ? 'bg-white/10 border-white/25' : 'bg-white/[0.03] border-white/5'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                {p.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                                <span className="truncate text-slate-100 font-medium">{p.name}</span>
                                {p.isBot && <span className="text-[9px] text-slate-400">BOT</span>}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0 ml-1">
                                <span className="text-[10px] text-slate-400 hidden sm:inline">{WEAPONS[p.weapon].name}</span>
                                {p.ready ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <span className="text-[9px] text-slate-500">...</span>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white/[0.03] border border-white/10 p-2 flex flex-col gap-1.5">
                <span className="text-xs font-bold text-amber-300 border-b border-white/10 pb-1">
                  HERKES TEK · OYUNCULAR ({lobby.players.length})
                </span>
                <div className="grid grid-cols-2 gap-1 max-h-[180px] overflow-y-auto fps-scroll">
                  {lobby.players.map((p) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between px-2 py-1 text-xs border ${
                        p.id === playerId ? 'bg-white/10 border-white/25' : 'bg-white/[0.03] border-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {p.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                        <span className="truncate text-slate-100">{p.name}</span>
                        {p.isBot && <span className="text-[9px] text-slate-400">BOT</span>}
                      </div>
                      <span className="text-[10px] text-slate-400 ml-1 shrink-0">{WEAPONS[p.weapon].name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quick weapon pick inside waiting room */}
            <div className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-400">Lobi Silahı ({WEAPONS[selectedWeapon].name})</span>
              <div className="grid grid-cols-5 gap-1">
                {loadout.map((wid, idx) => (
                  <button
                    key={`${wid}-${idx}`}
                    type="button"
                    onClick={() => {
                      onSelectWeapon(wid);
                      onSetLobbyWeapon(wid);
                    }}
                    className={`px-1.5 py-1.5 text-[10px] font-display font-semibold border truncate cursor-pointer ${
                      selectedWeapon === wid
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {idx + 1}. {WEAPONS[wid].name}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick operator pick inside waiting room */}
            <div className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-400">
                Karakter ({CHARACTERS[selectedCharacter].name} · {CHARACTERS[selectedCharacter].role})
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                {CHARACTER_ORDER.map((cid) => {
                  const ch = CHARACTERS[cid];
                  const active = selectedCharacter === cid;
                  const accentHex = (me?.team ?? selectedTeam) === 'alpha' ? ch.accentAlpha : ch.accentBravo;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onSetLobbyCharacter(cid)}
                      className={`px-1.5 py-1 text-[10px] font-display font-semibold border truncate cursor-pointer flex items-center justify-center gap-1 ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                      title={ch.desc}
                    >
                      <span
                        className="w-1.5 h-1.5 shrink-0"
                        style={{ backgroundColor: `#${accentHex.toString(16).padStart(6, '0')}` }}
                      />
                      <span className="truncate">{ch.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Host Controls */}
            {isHost && (
              <div className="bg-white/[0.03] border border-white/10 p-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-slate-400">Harita</span>
                  <select
                    value={lobby.mapId}
                    onChange={(e) =>
                      onUpdateLobbySettings({
                        mapId: e.target.value as MapId,
                        mode: lobby.mode,
                        targetScore: lobby.targetScore,
                        maxPlayers: lobby.maxPlayers,
                      })
                    }
                    className="bg-black/60 border border-white/15 px-1.5 py-1 text-[11px] text-white"
                  >
                    {MAP_ORDER.map((id) => (
                      <option key={id} value={id}>{MAPS[id].name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-slate-400">Mod</span>
                  <select
                    value={lobby.mode}
                    onChange={(e) =>
                      onUpdateLobbySettings({
                        mapId: lobby.mapId,
                        mode: e.target.value as GameMode,
                        targetScore: lobby.targetScore,
                        maxPlayers: lobby.maxPlayers,
                      })
                    }
                    className="bg-black/60 border border-white/15 px-1.5 py-1 text-[11px] text-white"
                  >
                    <option value="tdm">Takım</option>
                    <option value="ffa">Herkes Tek</option>
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-slate-400">Hedef Skor</span>
                  <select
                    value={lobby.targetScore}
                    onChange={(e) =>
                      onUpdateLobbySettings({
                        mapId: lobby.mapId,
                        mode: lobby.mode,
                        targetScore: Number(e.target.value),
                        maxPlayers: lobby.maxPlayers,
                      })
                    }
                    className="bg-black/60 border border-white/15 px-1.5 py-1 text-[11px] text-white"
                  >
                    {[15, 20, 30, 50, 75].map((s) => (
                      <option key={s} value={s}>{s} Skor</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-slate-400">Bot ({botCount})</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSetLobbyBots(Math.max(0, botCount - 1))}
                      className="flex-1 py-1 bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    >-</button>
                    <button
                      type="button"
                      onClick={() => onSetLobbyBots(Math.min(8, botCount + 1))}
                      className="flex-1 py-1 bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    >+</button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right side: Lobby Chat (5 cols) */}
          <div className="md:col-span-5 flex flex-col bg-white/[0.03] border border-white/10 p-2 min-h-[140px]">
            <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-white/10 pb-1 mb-1.5">
              <span>Lobi Sohbeti</span>
              <span className="font-mono-num">{readyCount}/{lobby.players.length} hazır</span>
            </div>
            <div className="flex-1 min-h-0 max-h-[180px] overflow-y-auto fps-scroll flex flex-col gap-1 text-xs">
              {lobby.chat.length === 0 ? (
                <span className="text-slate-500 text-[11px]">Henüz mesaj yok.</span>
              ) : (
                lobby.chat.map((c) => (
                  <div key={c.id} className={c.system ? 'text-amber-300/90 text-[11px]' : 'text-slate-200 text-[11px]'}>
                    {!c.system && (
                      <span className={c.team === 'alpha' ? 'text-sky-400 font-semibold mr-1' : 'text-red-400 font-semibold mr-1'}>
                        {c.playerName}:
                      </span>
                    )}
                    <span>{c.text}</span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={sendLobbyChat} className="flex gap-1 mt-1.5 pt-1.5 border-t border-white/10">
              <input
                value={lobbyChatDraft}
                onChange={(e) => setLobbyChatDraft(e.target.value)}
                maxLength={140}
                placeholder="Mesaj yaz..."
                className="flex-1 px-2 py-1 text-xs bg-black/50 border border-white/15 text-white focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="px-2.5 bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Gönder"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => onSetLobbyReady(!me?.ready)}
            className={`px-4 py-2 text-xs font-bold border cursor-pointer flex items-center gap-1.5 ${
              me?.ready
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-white/5 border-white/20 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            <span>{me?.ready ? 'Hazırsın' : 'Hazır Ol'}</span>
          </button>

          {lobby.phase === 'playing' || isHost ? (
            <button
              type="button"
              onClick={onStartLobbyMatch}
              className="px-6 py-2.5 bg-red-600 hover:bg-red-500 text-white font-display font-bold text-base tracking-wide flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{lobby.phase === 'playing' ? 'Maça Katıl' : 'Maçı Başlat'}</span>
            </button>
          ) : (
            <span className="text-xs text-slate-400">Oda kurucusu başlatmayı bekliyor...</span>
          )}
        </div>
      </div>
    );
  }

  // ==================== MAIN MULTI-TAB LOBBY ====================
  return (
    <div
      className={`pointer-events-auto fps-panel w-full flex flex-col gap-2.5 ${
        tab === 'quick'
          ? isShortScreen
            ? 'max-w-[780px] p-3'
            : 'max-w-[520px] p-5'
          : 'max-w-[920px] p-3.5 sm:p-4 max-h-[84dvh]'
      }`}
    >
      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'quick', label: 'Hızlı Oyna', icon: Play },
              { id: 'rooms', label: `Odalar (${rooms.length})`, icon: Users },
              { id: 'characters', label: `Karakterler (${CHARACTER_ORDER.length})`, icon: Shield },
              { id: 'arsenal', label: `Cephanelik (${WEAPON_ORDER.length})`, icon: Crosshair },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                tab === id
                  ? 'bg-red-600 border-red-500 text-white'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setStudioOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold border border-sky-500/40 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30 cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5 shrink-0 text-sky-300" />
            <span>Silah Özelleştir</span>
          </button>
          <button
            type="button"
            onClick={() => setShopOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold border border-amber-500/40 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 cursor-pointer whitespace-nowrap"
          >
            <Package className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span>Dükkan & Sandıklar</span>
          </button>
          <button
            type="button"
            onClick={() => setPassOpen(true)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-black border cursor-pointer whitespace-nowrap transition-colors ${
              gamePass.active
                ? 'border-amber-300/70 bg-amber-400/25 text-amber-200 hover:bg-amber-400/35'
                : 'border-amber-400/70 bg-gradient-to-r from-amber-500/30 to-orange-500/30 text-amber-200 hover:from-amber-500/45 hover:to-orange-500/45'
            }`}
          >
            <Crown className="w-3.5 h-3.5 shrink-0 text-amber-300" />
            <span>{gamePass.active ? `PASS AKTİF (${gamePass.daysLeft}g)` : 'GAME PASS'}</span>
          </button>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <LevelBadge compact />
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold border cursor-pointer whitespace-nowrap transition-colors ${
              authUser
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                : 'border-white/20 bg-white/5 text-slate-200 hover:bg-white/15'
            }`}
            title={authUser ? `Bağlı: ${authUser.email}` : 'Google Hesabını Bağla'}
          >
            {authUser?.photoURL ? (
              <img
                src={authUser.photoURL}
                alt=""
                className="w-4 h-4 rounded-full object-cover shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : authUser ? (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <UserCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            )}
            <span>
              {authUser
                ? authSyncing
                  ? 'Eşitleniyor...'
                  : (authProfile?.displayName || authUser.displayName || 'Hesap').slice(0, 14)
                : 'Hesap Bağla'}
            </span>
          </button>
          <PWAInstallButton />
          <span className="hidden sm:inline font-mono-num text-[11px] text-slate-400">
            {totalOnline} çevrimiçi
          </span>
        </div>
      </div>

      {lobbyError && (
        <div className="flex items-center justify-between px-3 py-1.5 bg-red-600/25 border border-red-500/50 text-xs text-red-200 shrink-0">
          <span>{lobbyError}</span>
          <button type="button" onClick={onClearError} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {gamePassNotice && (
        <div
          className={`flex items-center justify-between gap-2 px-3 py-1.5 border text-xs shrink-0 ${
            gamePassNotice.tone === 'success'
              ? 'bg-emerald-600/25 border-emerald-400/60 text-emerald-100'
              : gamePassNotice.tone === 'error'
                ? 'bg-red-600/25 border-red-400/60 text-red-100'
                : 'bg-sky-600/25 border-sky-400/60 text-sky-100'
          }`}
        >
          <span>{gamePassNotice.text}</span>
          <button type="button" onClick={clearGamePassNotice} className="cursor-pointer shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: QUICK PLAY */}
      {tab === 'quick' && (
        <div className={isShortScreen ? 'grid grid-cols-2 gap-3 items-start' : 'flex flex-col gap-3'}>
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-1">
              <label htmlFor="player-name" className="text-xs font-medium text-slate-300">
                Oyuncu Adı
              </label>
              <input
                id="player-name"
                type="text"
                maxLength={16}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: Poyraz"
                className={`w-full px-3 bg-white/5 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-400 ${
                  isShortScreen ? 'py-1.5' : 'py-2'
                }`}
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">Harita</span>
                <span className="text-[10px] text-slate-400">{MAP_ORDER.length} harita · {MAPS[selectedMap].size * 2}×{MAPS[selectedMap].size * 2}m</span>
              </div>
              <div className={`grid grid-cols-3 gap-1.5 overflow-y-auto pr-0.5 ${isShortScreen ? 'max-h-[104px]' : 'max-h-[172px]'}`}>
                {MAP_ORDER.map((id) => {
                  const m = MAPS[id];
                  const active = selectedMap === id;
                  const dim = `${m.size * 2}×${m.size * 2}m`;
                  const isBig = m.size >= 45;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectMap(id)}
                      className={`px-2 text-left transition-colors cursor-pointer border ${
                        isShortScreen ? 'py-1' : 'py-1.5'
                      } ${
                        active
                          ? 'bg-red-600/20 border-red-500 text-white'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <div className="font-display text-[12px] font-semibold leading-tight truncate">{m.name}</div>
                      {!isShortScreen && (
                        <div className={`text-[10px] truncate mt-0.5 ${isBig ? 'text-amber-300/90' : 'text-slate-400'}`}>
                          {dim}{isBig ? ' · Büyük' : ''}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-300">Mod</span>
                <div className="grid grid-cols-2 bg-white/5 border border-white/10 p-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedMode('tdm')}
                    className={`py-1.5 text-xs font-semibold cursor-pointer ${
                      selectedMode === 'tdm' ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Takım
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMode('ffa')}
                    className={`py-1.5 text-xs font-semibold cursor-pointer ${
                      selectedMode === 'ffa' ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    FFA
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-300">Takım</span>
                <div className="grid grid-cols-2 bg-white/5 border border-white/10 p-0.5">
                  <button
                    type="button"
                    disabled={selectedMode === 'ffa'}
                    onClick={() => setSelectedTeam('alpha')}
                    className={`py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                      selectedTeam === 'alpha' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Mavi
                  </button>
                  <button
                    type="button"
                    disabled={selectedMode === 'ffa'}
                    onClick={() => setSelectedTeam('bravo')}
                    className={`py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                      selectedTeam === 'bravo' ? 'bg-red-500 text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Kırmızı
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {/* Active 5-slot Loadout */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Kuşanılan Silahlar (1–5)</span>
                <button
                  type="button"
                  onClick={() => setTab('arsenal')}
                  className="text-[11px] text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  Tüm 16 Silah →
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {loadout.map((wid, idx) => {
                  const active = selectedWeapon === wid;
                  return (
                    <button
                      key={`${wid}-${idx}`}
                      type="button"
                      onClick={() => onSelectWeapon(wid)}
                      className={`px-1 py-1.5 text-[10px] font-display font-semibold border cursor-pointer truncate ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                      title={WEAPONS[wid].name}
                    >
                      {idx + 1}. {WEAPONS[wid].name}
                    </button>
                  );
                })}
              </div>
              {!isShortScreen && (
                <div className="grid grid-cols-3 gap-x-3 gap-y-1 pt-1.5 px-2 pb-1.5 bg-white/[0.03] border border-white/10">
                  {getDetailedStats(selectedWeapon).slice(0, 6).map((stat) => (
                    <div key={stat.label} className="flex flex-col gap-0.5">
                      <div className="flex items-center justify-between text-[10px] leading-none">
                        <span className="text-slate-400">{stat.label}</span>
                        <span className="font-mono-num text-slate-200 font-semibold">{stat.raw}</span>
                      </div>
                      <div className="h-1 bg-white/10 overflow-hidden">
                        <div className={`h-full ${stat.color} transition-all duration-200`} style={{ width: `${stat.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Compact Operator Selector */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">
                  Karakter: <span className="text-white">{CHARACTERS[selectedCharacter].name}</span>
                  <span className="text-slate-400 text-[10px] ml-1.5">{CHARACTERS[selectedCharacter].role}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setTab('characters')}
                  className="text-[11px] text-sky-300 hover:text-sky-200 cursor-pointer"
                >
                  3D İncele →
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                {CHARACTER_ORDER.map((cid) => {
                  const ch = CHARACTERS[cid];
                  const active = selectedCharacter === cid;
                  const accentHex = selectedTeam === 'alpha' ? ch.accentAlpha : ch.accentBravo;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onSelectCharacter(cid)}
                      className={`px-1 py-1.5 text-[10px] font-display font-semibold border cursor-pointer truncate flex items-center justify-center gap-1 ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                      title={`${ch.name} (${ch.role}): ${ch.desc}`}
                    >
                      <span
                        className="w-1.5 h-1.5 shrink-0"
                        style={{ backgroundColor: `#${accentHex.toString(16).padStart(6, '0')}` }}
                      />
                      <span className="truncate">{ch.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onQuickJoin()}
                disabled={!connected}
                className={`flex-1 px-4 bg-red-600 hover:bg-red-500 disabled:bg-slate-700 text-white font-display font-bold tracking-wide cursor-pointer whitespace-nowrap ${
                  isShortScreen ? 'py-2 text-base' : 'py-2.5 text-lg'
                }`}
              >
                {connected ? 'Oyuna Gir' : 'Bağlanıyor...'}
              </button>
              <button
                type="button"
                onClick={() => onQuickJoin({ withBots: true })}
                disabled={!connected}
                className="px-3 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white text-xs font-semibold border border-white/15 cursor-pointer whitespace-nowrap"
              >
                Botlarla Talim
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onToggleTouch}
                className="flex items-center justify-between px-2.5 py-1.5 text-xs bg-white/5 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Dokunmatik</span>
                </span>
                <span className={touchControls ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                  {touchControls ? 'Açık' : 'Kapalı'}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenGyroSettings}
                className="flex items-center justify-between px-2.5 py-1.5 text-xs bg-white/5 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Compass className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Jiroskop</span>
                </span>
                <span className={gyroEnabled ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                  {gyroEnabled ? 'Açık' : 'Ayarla'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ROOM BROWSER & CREATE ROOM */}
      {tab === 'rooms' && (
        <div className="flex flex-col gap-2.5 flex-1 min-h-0">
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                placeholder="Oda veya harita ara..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white/5 border border-white/15 text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div className="flex bg-white/5 border border-white/10 p-0.5 text-xs">
              {(['all', 'tdm', 'ffa'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModeFilter(m)}
                  className={`px-2.5 py-1 font-semibold cursor-pointer ${
                    modeFilter === m ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m === 'all' ? 'Tümü' : m === 'tdm' ? 'Takım' : 'FFA'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Oda Oluştur</span>
            </button>
          </div>

          {showCreate && (
            <form onSubmit={submitCreateRoom} className="bg-white/[0.04] border border-emerald-500/35 p-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs shrink-0">
              <div className="flex flex-col gap-0.5 col-span-2 sm:col-span-1">
                <span className="text-[10px] text-slate-400">Oda Adı</span>
                <input
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  maxLength={26}
                  placeholder="Örn: Turnuva Odası"
                  className="px-2 py-1.5 bg-black/50 border border-white/15 text-white"
                />
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-slate-400">Harita</span>
                <select
                  value={newRoomMap}
                  onChange={(e) => setNewRoomMap(e.target.value as MapId)}
                  className="px-2 py-1.5 bg-black/50 border border-white/15 text-white"
                >
                  {MAP_ORDER.map((id) => (
                    <option key={id} value={id}>{MAPS[id].name}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-slate-400">Mod</span>
                <select
                  value={newRoomMode}
                  onChange={(e) => setNewRoomMode(e.target.value as GameMode)}
                  className="px-2 py-1.5 bg-black/50 border border-white/15 text-white"
                >
                  <option value="tdm">Takım Çatışması</option>
                  <option value="ffa">Herkes Tek (FFA)</option>
                </select>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-slate-400">Kapasite</span>
                <select
                  value={newRoomMax}
                  onChange={(e) => setNewRoomMax(Number(e.target.value))}
                  className="px-2 py-1.5 bg-black/50 border border-white/15 text-white"
                >
                  {[4, 8, 12, 16].map((n) => (
                    <option key={n} value={n}>{n} Oyuncu</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-slate-400">Hedef Skor</span>
                <select
                  value={newRoomTarget}
                  onChange={(e) => setNewRoomTarget(Number(e.target.value))}
                  className="px-2 py-1.5 bg-black/50 border border-white/15 text-white"
                >
                  {[15, 25, 30, 50, 75].map((s) => (
                    <option key={s} value={s}>{s} Skor</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-slate-400">Şifre (İsteğe Bağlı)</span>
                <input
                  value={newRoomPassword}
                  onChange={(e) => setNewRoomPassword(e.target.value)}
                  maxLength={20}
                  placeholder="Boş bırakılabilir"
                  className="px-2 py-1.5 bg-black/50 border border-white/15 text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-slate-300 col-span-2 sm:col-span-2 cursor-pointer">
                <input type="checkbox" checked={newRoomBots} onChange={(e) => setNewRoomBots(e.target.checked)} />
                <span>4 adet talim botu ile başlat</span>
              </label>
              <div className="flex justify-end gap-2 col-span-2 sm:col-span-1">
                <button type="button" onClick={() => setShowCreate(false)} className="px-2.5 py-1.5 bg-white/10 text-slate-300 cursor-pointer">
                  İptal
                </button>
                <button type="submit" disabled={!connected} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">
                  Oluştur
                </button>
              </div>
            </form>
          )}

          {/* Room Table */}
          <div className="flex-1 min-h-[140px] max-h-[340px] overflow-y-auto fps-scroll flex flex-col gap-1.5">
            {filteredRooms.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 border border-white/10 bg-white/[0.02]">
                Aramaya uygun oda bulunamadı. Yeni bir oda oluşturabilirsin.
              </div>
            ) : (
              filteredRooms.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {r.hasPassword && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      <span className="font-display font-bold text-sm sm:text-base text-white truncate">{r.name}</span>
                      <span className={`px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                        r.phase === 'waiting' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                      }`}>
                        {r.phase === 'waiting' ? 'Lobi' : 'Maçta'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                      <span>{MAPS[r.mapId].name}</span>
                      <span>·</span>
                      <span>{r.mode === 'tdm' ? 'Takım' : 'FFA'}</span>
                      <span>·</span>
                      <span>Hedef {r.targetScore}</span>
                      <span className="hidden sm:inline">· Kurucu: {r.hostName}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right font-mono-num text-xs">
                      <div className="text-white font-bold">{r.humanCount}/{r.maxPlayers}</div>
                      {r.botCount > 0 && <div className="text-[10px] text-slate-400">+{r.botCount} bot</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRoomAction(r, 'lobby')}
                      disabled={!connected}
                      className="px-2.5 py-1.5 text-[11px] font-semibold bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 cursor-pointer"
                    >
                      Lobi
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRoomAction(r, 'play')}
                      disabled={!connected}
                      className="px-2.5 py-1.5 text-[11px] font-bold bg-red-600 hover:bg-red-500 text-white cursor-pointer"
                    >
                      Gir
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {pwPrompt && (
            <form onSubmit={submitPasswordJoin} className="flex items-center gap-2 p-2.5 bg-amber-500/10 border border-amber-400/40 shrink-0">
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs text-amber-100 truncate">{pwPrompt.room.name} şifresi:</span>
              <input
                type="password"
                autoFocus
                value={pwInput}
                onChange={(e) => setPwInput(e.target.value)}
                className="flex-1 min-w-[100px] px-2 py-1 text-xs bg-black/60 border border-white/20 text-white"
              />
              <button type="submit" className="px-3 py-1 text-xs font-bold bg-amber-500 text-slate-950 cursor-pointer">
                Katıl
              </button>
              <button type="button" onClick={() => setPwPrompt(null)} className="px-2 py-1 text-xs text-slate-300 cursor-pointer">
                İptal
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: 16-WEAPON ARSENAL */}
      {tab === 'arsenal' && (
        <div className="flex flex-col gap-2.5 flex-1 min-h-0">
          {/* Category Filter */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 shrink-0">
            {WEAPON_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCatFilter(cat.key)}
                className={`px-2.5 py-1 text-[11px] font-semibold border whitespace-nowrap cursor-pointer ${
                  catFilter === cat.key
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-3 overflow-y-auto fps-scroll">
            {/* Weapon Grid */}
            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-1.5 content-start max-h-[300px] md:max-h-[360px] overflow-y-auto fps-scroll pr-0.5">
              {filteredWeapons.map((wid) => {
                const w = WEAPONS[wid];
                const equippedSlot = loadout.indexOf(wid);
                const active = inspectWeapon === wid;
                return (
                  <button
                    key={wid}
                    type="button"
                    onClick={() => setInspectWeapon(wid)}
                    className={`p-2 text-left border cursor-pointer flex flex-col gap-1 transition-colors ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-white/[0.04] border-white/10 text-slate-200 hover:bg-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display font-bold text-sm leading-tight truncate">{w.name}</span>
                      {equippedSlot >= 0 && (
                        <span className="px-1 bg-sky-500/30 border border-sky-400/50 text-[9px] font-mono-num text-sky-200 shrink-0">
                          {equippedSlot + 1}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 truncate">{w.category}</span>
                    <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-300 pt-0.5">
                      <span>DMG {w.pellets ? `${w.damage}×${w.pellets}` : w.damage}</span>
                      <span>{w.magSize}/{w.reserveAmmo}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Detail Inspector & Slot Assignment */}
            <div className="md:col-span-5 bg-white/[0.03] border border-white/10 p-3 flex flex-col gap-2.5 h-fit">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-bold text-white leading-none">
                    {WEAPONS[inspectWeapon].name}
                  </h3>
                  <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                </div>
                <p className="text-xs text-slate-400 mt-1">{WEAPONS[inspectWeapon].desc}</p>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {weaponTags(inspectWeapon).map((t) => (
                    <span key={t} className="px-1.5 py-0.5 text-[10px] bg-white/10 text-slate-200">
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                {getDetailedStats(inspectWeapon).map((stat) => (
                  <div key={stat.label} className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">{stat.label}</span>
                      <span className="font-mono-num text-slate-100 font-semibold">{stat.raw}</span>
                    </div>
                    <div className="h-1.5 bg-white/10 overflow-hidden">
                      <div className={`h-full ${stat.color} transition-all duration-200`} style={{ width: `${stat.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-white/10 pt-2 flex flex-col gap-1.5">
                <span className="text-[11px] text-slate-400">Hangi slota kuşanılsın?</span>
                <div className="grid grid-cols-5 gap-1">
                  {loadout.map((sw, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        onEquipSlot(idx, inspectWeapon);
                        onSelectWeapon(inspectWeapon);
                      }}
                      className={`py-1.5 px-1 text-[10px] font-bold border cursor-pointer truncate ${
                        sw === inspectWeapon
                          ? 'bg-sky-500/30 border-sky-400 text-sky-200'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:bg-amber-500/20 hover:border-amber-400'
                      }`}
                      title={`Slot ${idx + 1}: ${WEAPONS[sw].name}`}
                    >
                      S{idx + 1}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setStudioOpen(true)}
                  className="w-full mt-2 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 cursor-pointer transition-colors"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>3D Silah Stüdyosunda Özelleştir</span>
                </button>
              </div>
            </div>
          </div>

          {/* Current Loadout Footer Bar */}
          <div className="grid grid-cols-5 gap-1.5 pt-2 border-t border-white/10 shrink-0">
            {loadout.map((wid, idx) => (
              <button
                key={`${wid}-${idx}`}
                type="button"
                onClick={() => {
                  setInspectWeapon(wid);
                  onSelectWeapon(wid);
                }}
                className={`px-2 py-1 text-[10px] font-display font-semibold border truncate cursor-pointer ${
                  selectedWeapon === wid
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-white/[0.03] border-white/10 text-slate-300'
                }`}
              >
                {idx + 1}. {WEAPONS[wid].name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: CHARACTERS (6 tactical operators + live 3D preview) */}
      {tab === 'characters' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-3 overflow-y-auto md:overflow-hidden fps-scroll">
          {/* Live 3D Operator Preview (5 cols) — solid gradient backdrop (no backdrop-blur over WebGL) */}
          <div className="md:col-span-5 flex flex-col bg-[#111722] border border-white/10 overflow-hidden min-h-[260px] md:min-h-0">
            <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 shrink-0">
              <div>
                <div className="font-display text-lg font-bold text-white leading-tight">
                  {CHARACTERS[selectedCharacter].name}
                </div>
                <div className="text-[11px] text-slate-400">
                  {CHARACTERS[selectedCharacter].role} · {CHARACTERS[selectedCharacter].callsign}
                </div>
              </div>
              <div className="grid grid-cols-2 border border-white/15 bg-black/40 p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedTeam('alpha')}
                  className={`px-2 py-1 text-[10px] font-bold cursor-pointer ${
                    selectedTeam === 'alpha' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Mavi
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTeam('bravo')}
                  className={`px-2 py-1 text-[10px] font-bold cursor-pointer ${
                    selectedTeam === 'bravo' ? 'bg-red-500 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Kırmızı
                </button>
              </div>
            </div>

            <div className="flex-1 relative min-h-[210px] bg-gradient-to-b from-[#1a2433] via-[#121822] to-[#0b0f16]">
              <CharacterPreview
                characterId={selectedCharacter}
                team={selectedTeam}
                weapon={selectedWeapon}
                name={name}
              />
              <span className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-[10px] text-slate-400">
                Sürükleyerek döndür
              </span>
            </div>

            <div className="px-3 py-2 border-t border-white/10 bg-black/30 shrink-0">
              <p className="text-xs text-slate-300 leading-snug">
                {CHARACTERS[selectedCharacter].desc}
              </p>
            </div>
          </div>

          {/* Operator Roster Grid (7 cols) */}
          <div className="md:col-span-7 flex flex-col gap-2 min-h-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto fps-scroll pr-0.5 flex-1">
              {CHARACTER_ORDER.map((cid) => {
                const ch = CHARACTERS[cid];
                const active = selectedCharacter === cid;
                const accentHex = selectedTeam === 'alpha' ? ch.accentAlpha : ch.accentBravo;
                const suitHex = selectedTeam === 'alpha' ? ch.suitColorAlpha : ch.suitColorBravo;
                const visorHex = selectedTeam === 'alpha' ? ch.visorColorAlpha : ch.visorColorBravo;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onSelectCharacter(cid)}
                    className={`p-3 text-left border transition-colors cursor-pointer flex flex-col gap-2 ${
                      active
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-200 hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold leading-none">{ch.name}</span>
                          <span className="font-mono-num text-[10px] text-slate-400">{ch.callsign}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{ch.role}</div>
                      </div>
                      {active && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
                    </div>

                    <p className="text-[11px] text-slate-300 leading-snug">{ch.desc}</p>

                    <div className="flex items-center justify-between pt-1 border-t border-white/10 mt-auto">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 border border-white/25"
                          title="Kamuflaj"
                          style={{ backgroundColor: `#${suitHex.toString(16).padStart(6, '0')}` }}
                        />
                        <span
                          className="w-3.5 h-3.5 border border-white/25"
                          title="Takım Şeridi"
                          style={{ backgroundColor: `#${accentHex.toString(16).padStart(6, '0')}` }}
                        />
                        <span
                          className="w-3.5 h-3.5 border border-white/25"
                          title="Vizör"
                          style={{ backgroundColor: `#${visorHex.toString(16).padStart(6, '0')}` }}
                        />
                      </div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">
                        {ch.camoPattern === 'digital'
                          ? 'Dijital'
                          : ch.camoPattern === 'woodland'
                            ? 'Orman'
                            : ch.camoPattern === 'urban'
                              ? 'Şehir'
                              : ch.camoPattern === 'arctic'
                                ? 'Kutup'
                                : ch.camoPattern === 'stripe'
                                  ? 'Şerit'
                                  : 'Düz'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 shrink-0">
              <span className="text-xs text-slate-400 truncate">
                Seçili: <strong className="text-white">{CHARACTERS[selectedCharacter].name}</strong> · Silah: <strong className="text-amber-300">{WEAPONS[selectedWeapon].name}</strong>
              </span>
              <button
                type="button"
                onClick={() => onQuickJoin()}
                disabled={!connected}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 disabled:bg-slate-700 text-white font-display font-bold text-sm tracking-wide cursor-pointer whitespace-nowrap"
              >
                {connected ? 'Bu Karakterle Gir' : 'Bağlanıyor...'}
              </button>
            </div>
          </div>
        </div>
      )}
      {shopOpen && <ShopAndCasesModal onClose={() => setShopOpen(false)} onOpenGamePass={() => { setShopOpen(false); setPassOpen(true); }} />}
      {passOpen && <GamePassModal onClose={() => setPassOpen(false)} />}
      {studioOpen && (
        <WeaponStudioModal
          initialWeapon={tab === 'arsenal' ? inspectWeapon : selectedWeapon}
          onSelectWeapon={(w) => {
            setInspectWeapon(w);
            onSelectWeapon(w);
          }}
          onClose={() => setStudioOpen(false)}
        />
      )}
      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
    </div>
  );
};
