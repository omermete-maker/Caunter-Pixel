import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Crosshair,
  Users,
  RotateCcw,
  Settings,
  Maximize,
  Smartphone,
  Gamepad2,
  Compass,
  SlidersHorizontal,
  Move,
  Flame,
  Zap,
  Sparkles,
  Crown,
  Snowflake,
  Skull,
  Gem,
  Star,
} from 'lucide-react';
import { GameEngine, HudSnapshot } from './game/GameEngine.ts';
import { Minimap } from './components/Minimap.tsx';
import { TouchControls } from './components/TouchControls.tsx';
import { SettingsModal, SettingsTab } from './components/SettingsModal.tsx';
import { HudEditor } from './components/HudEditor.tsx';
import { LobbyScreen } from './components/LobbyScreen.tsx';
import { MAP_ORDER, MAPS } from './shared/maps.ts';
import {
  WEAPON_CATEGORIES,
  WEAPON_ORDER,
  WEAPONS,
  loadLoadout,
  saveLoadout,
} from './shared/weapons.ts';
import { GameMode, MapId, TeamId, WeaponCategoryKey, WeaponId } from './shared/types.ts';
import { CharacterId, loadCharacter, saveCharacter } from './shared/characters.ts';
import {
  CROSSHAIR_COLORS,
  GameSettings,
  loadSettings,
  saveSettings,
} from './shared/settings.ts';
import { useAuth } from './contexts/AuthContext.tsx';
import { LevelBadge } from './components/LevelBadge.tsx';
import { getPlayerCash, getSkinEffectTheme, SkinKillGlyph } from './shared/skins.ts';
import { getEquippedSkinDef } from './shared/weaponCustomization.ts';

function KillGlyphIcon({ glyph, className, style }: { glyph: SkinKillGlyph; className?: string; style?: React.CSSProperties }) {
  switch (glyph) {
    case 'flame':
      return <Flame className={className} style={style} />;
    case 'zap':
      return <Zap className={className} style={style} />;
    case 'sparkles':
      return <Sparkles className={className} style={style} />;
    case 'crown':
      return <Crown className={className} style={style} />;
    case 'snowflake':
      return <Snowflake className={className} style={style} />;
    case 'gem':
      return <Gem className={className} style={style} />;
    case 'star':
      return <Star className={className} style={style} />;
    case 'crosshair':
      return <Crosshair className={className} style={style} />;
    default:
      return <Skull className={className} style={style} />;
  }
}

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

function headingToCardinal(deg: number): string {
  const dirs = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

async function enterLandscapeFullscreen(): Promise<void> {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen();
    }
  } catch {
    // Fullscreen optional depending on browser/iframe policy
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape');
    }
  } catch {
    // Orientation lock optional (iOS Safari ignores it gracefully)
  }
}

export function App(): React.ReactElement {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const [hud, setHud] = useState<HudSnapshot>({
    connected: false,
    inGame: false,
    pointerLocked: false,
    playerId: '',
    hp: 100,
    armor: 100,
    alive: true,
    respawnIn: 0,
    weapon: 'ak47',
    mag: 30,
    reserve: 120,
    grenadeCount: 2,
    reloading: false,
    reloadProgress: 0,
    adsLevel: 0,
    scopeStage: 0,
    spreadVisual: 0,
    hitmarkerKind: 'none',
    hitmarkerAlpha: 0,
    damageAngle: null,
    damageAlpha: 0,
    killToast: null,
    ping: 0,
    match: null,
    players: [],
    killFeed: [],
    chat: [],
    rooms: [],
    targetEnemy: false,
    grenadeIds: 0,
    fps: 60,
    gyroStatus: 'off',
    damagePopups: [],
    killStreak: 0,
    killFlashAlpha: 0,
    medal: null,
    killEmblem: null,
    killerInfo: null,
    sprinting: false,
    sliding: false,
    enemyBar: null,
    lobby: null,
    lobbyError: null,
    xpToast: null,
    levelUpBanner: null,
    matchXpEarned: 0,
  });
  const [ghostHp, setGhostHp] = useState(100);
  const compassRef = useRef<HTMLDivElement | null>(null);

  // Persistent detailed settings & button layout editor
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('controls');
  const [hudEditorOpen, setHudEditorOpen] = useState(false);

  // Loadout (5 custom slots from 16 weapons) & mid-match arsenal drawer
  const [loadout, setLoadout] = useState<WeaponId[]>(() => loadLoadout());
  const [arsenalOpen, setArsenalOpen] = useState(false);
  const [arsenalCat, setArsenalCat] = useState<WeaponCategoryKey | 'all'>('all');

  // Lobby & UI state
  const [name, setName] = useState<string>(() => localStorage.getItem('kh_name') || '');
  const [selectedMap, setSelectedMap] = useState<MapId>('col_kalesi');
  const [selectedMode, setSelectedMode] = useState<GameMode>('tdm');
  const [selectedTeam, setSelectedTeam] = useState<TeamId>('alpha');
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>(() => loadCharacter());
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>(() => loadLoadout()[0] ?? 'ak47');
  const [roomId, setRoomId] = useState<string>('col-1');

  useEffect(() => {
    saveCharacter(selectedCharacter);
  }, [selectedCharacter]);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [paused, setPaused] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState('');

  const touchControls = settings.touchControls;
  const muted = settings.muted;

  // Mobile / landscape state
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [isShortScreen, setIsShortScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 540 : false
  );
  const [dismissRotatePrompt, setDismissRotatePrompt] = useState(false);

  useEffect(() => {
    const updateViewport = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
      setIsShortScreen(window.innerHeight <= 540);
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new GameEngine(mountRef.current, (snap) => setHud(snap));
    engine.onProgressionSync = (totalXp, cashBonus) => {
      progressionSyncRef.current(totalXp, cashBonus);
    };
    engine.applySettings(settings);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL canvas once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    saveSettings(settings);
    engineRef.current?.applySettings(settings);
  }, [settings]);

  const { user: authUser, profile: authProfile, profileVersion, saveEconomyToCloud } = useAuth();
  const progressionSyncRef = useRef<(totalXp: number, cashBonus: number) => void>(() => {});

  useEffect(() => {
    progressionSyncRef.current = (totalXp: number, cashBonus: number) => {
      if (!authUser) return;
      void saveEconomyToCloud({
        totalXp,
        ...(cashBonus > 0 ? { cash: getPlayerCash() } : {}),
      });
    };
  }, [authUser, saveEconomyToCloud]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.onProgressionSync = (totalXp, cashBonus) => {
        progressionSyncRef.current(totalXp, cashBonus);
      };
    }
  }, [authUser, saveEconomyToCloud]);

  useEffect(() => {
    if (profileVersion > 0 && authProfile) {
      setLoadout(authProfile.loadout as WeaponId[]);
      if (authProfile.displayName) {
        setName(authProfile.displayName);
      }
    }
    // Sync local UI when cloud profile is fetched/merged after sign-in
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileVersion]);

  useEffect(() => {
    saveLoadout(loadout);
    engineRef.current?.setLoadout(loadout);
  }, [loadout]);

  const handleEquipSlot = (slotIdx: number, weaponId: WeaponId) => {
    setLoadout((prev) => {
      const next = [...prev];
      const existing = next.indexOf(weaponId);
      if (existing >= 0 && existing !== slotIdx) {
        next[existing] = next[slotIdx];
      }
      next[slotIdx] = weaponId;
      if (authUser) {
        void saveEconomyToCloud({ loadout: next });
      }
      return next;
    });
  };

  // Smooth lagging damage ghost bar on player HP
  useEffect(() => {
    if (hud.hp >= ghostHp) {
      setGhostHp(hud.hp);
      return;
    }
    const timer = window.setTimeout(() => {
      setGhostHp(hud.hp);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [hud.hp, ghostHp]);

  // Zero-overhead live tactical compass heading strip (direct DOM update)
  useEffect(() => {
    if (!hud.inGame) return;
    let raf = 0;
    const loop = () => {
      const el = compassRef.current;
      const eng = engineRef.current;
      if (el && eng) {
        const deg = eng.getHeadingDeg();
        const card = headingToCardinal(deg);
        el.textContent = `${card} · ${String(Math.round(deg) % 360).padStart(3, '0')}°`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [hud.inGame]);

  const updateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const openDetailedSettings = (tab: SettingsTab = 'controls') => {
    setSettingsInitialTab(tab);
    setSettingsOpen(true);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && hudEditorOpen) {
        setHudEditorOpen(false);
        if (hud.inGame) engineRef.current?.setPaused(false);
        return;
      }
      if (e.code === 'Escape' && settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (e.code === 'Escape' && arsenalOpen) {
        setArsenalOpen(false);
        engineRef.current?.setPaused(false);
        return;
      }
      if (!hud.inGame) return;
      if (e.code === 'KeyB' && !chatOpen && !settingsOpen) {
        e.preventDefault();
        setArsenalOpen((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          if (!next && !touchControls) engineRef.current?.requestLock();
          return next;
        });
        return;
      }
      if (e.code === 'Tab') {
        e.preventDefault();
        setShowScoreboard(true);
      }
      if (e.code === 'Escape' && !chatOpen) {
        setPaused((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
      }
      if (e.code === 'Enter' && !chatOpen && !paused && !settingsOpen && !arsenalOpen) {
        e.preventDefault();
        setChatOpen(true);
        engineRef.current?.setChatOpen(true);
        setTimeout(() => chatInputRef.current?.focus(), 20);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') setShowScoreboard(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [hud.inGame, chatOpen, paused, settingsOpen, hudEditorOpen, arsenalOpen, touchControls]);

  const ensureName = (): string => {
    const cleanName = name.trim() || `Asker-${Math.floor(100 + Math.random() * 899)}`;
    localStorage.setItem('kh_name', cleanName);
    setName(cleanName);
    return cleanName;
  };

  const handleJoin = (opts?: {
    overrideRoom?: string;
    overrideMap?: MapId;
    overrideMode?: GameMode;
    withBots?: boolean;
    password?: string;
  }) => {
    const cleanName = ensureName();
    const targetMap = opts?.overrideMap ?? selectedMap;
    const targetMode = opts?.overrideMode ?? selectedMode;
    const targetRoom = opts?.overrideRoom ?? (opts?.withBots ? `talim-${targetMap.slice(0, 4)}` : roomId);
    setPaused(false);
    setChatOpen(false);
    setSettingsOpen(false);
    setArsenalOpen(false);
    if (touchControls) {
      void enterLandscapeFullscreen();
    }
    if (settings.gyroEnabled) {
      void engineRef.current?.requestGyroPermission();
    }
    engineRef.current?.setLoadout(loadout);
    engineRef.current?.joinMatch({
      roomId: targetRoom,
      name: cleanName,
      team: selectedTeam,
      mapId: targetMap,
      mode: targetMode,
      weapon: selectedWeapon,
      characterId: selectedCharacter,
      withBots: opts?.withBots,
      password: opts?.password,
    });
  };

  const handleMapSelect = (id: MapId) => {
    setSelectedMap(id);
    const presetRooms: Record<MapId, string> = {
      col_kalesi: 'col-1',
      liman_deposu: 'liman-1',
      kutup_ussu: 'kutup-1',
      antik_tapinak: 'tapinak-1',
      kizil_fabrika: 'fabrika-1',
      mavi_vaha: 'vaha-1',
      buzul_kanyon: 'buzul-1',
      yuksek_sehir: 'sehir-1',
      kanyon_ussu: 'kanyon-1',
    };
    setRoomId(presetRooms[id]);
    engineRef.current?.previewMap(id);
  };

  const submitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (chatDraft.trim()) {
      engineRef.current?.sendChat(chatDraft);
    }
    setChatDraft('');
    setChatOpen(false);
    engineRef.current?.setChatOpen(false);
    if (!touchControls) engineRef.current?.requestLock();
  };

  const toggleMute = () => {
    updateSettings({ muted: !settings.muted });
  };

  const togglePause = () => {
    setPaused((prev) => {
      const next = !prev;
      engineRef.current?.setPaused(next);
      return next;
    });
  };

  const botCount = hud.players.filter((p) => p.isBot).length;
  const sortedPlayers = [...hud.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const gapPx = Math.round(
    settings.crosshairGap + (settings.crosshairDynamic ? hud.spreadVisual * 14 : 0)
  );
  const chOutline = settings.crosshairOutline ? '0 0 0 1px rgba(0,0,0,0.85)' : 'none';
  const chColor = hud.targetEnemy ? '#ef4444' : settings.crosshairColor;
  const activeWeaponDef = WEAPONS[hud.weapon];
  const hideCrosshair = Boolean(activeWeaponDef.hasScope) && hud.scopeStage > 0;
  const currentMap = hud.match ? MAPS[hud.match.mapId] : MAPS[selectedMap];
  const compactHud = isShortScreen || touchControls;
  const showRotateOverlay = touchControls && isPortrait && !dismissRotatePrompt;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0e14] text-slate-100">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* PORTRAIT -> LANDSCAPE ROTATE PROMPT (Mobile only) */}
      {showRotateOverlay && (
        <div className="fixed inset-0 z-50 bg-[#0a0e14]/96 flex flex-col items-center justify-center p-6 text-center gap-5">
          <div className="w-16 h-16 border border-white/20 flex items-center justify-center bg-white/5">
            <Smartphone className="w-8 h-8 text-amber-400 -rotate-90" />
          </div>
          <div className="flex flex-col gap-1.5 max-w-xs">
            <h2 className="font-display text-3xl font-bold text-white">Yatay Moda Çevir</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              En iyi mobil FPS kontrolü ve geniş görüş açısı için telefonunu yatay tut.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 w-full max-w-[260px]">
            <button
              type="button"
              onClick={() => void enterLandscapeFullscreen()}
              className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-display text-lg font-bold tracking-wide cursor-pointer flex items-center justify-center gap-2"
            >
              <Maximize className="w-4 h-4" />
              <span>Yatay ve Tam Ekran</span>
            </button>
            <button
              type="button"
              onClick={() => setDismissRotatePrompt(true)}
              className="w-full py-2.5 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Dikey devam et
            </button>
          </div>
        </div>
      )}

      {/* LOBBY OVERLAY (over live rotating 3D arena) */}
      {!hud.inGame && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none safe-area-hud">
          {/* Subtle scrim for crisp legibility */}
          <div className="absolute inset-0 bg-gradient-to-r from-black/82 via-black/48 to-transparent pointer-events-none" />

          {/* Clean single-row top header */}
          <header
            className={`relative z-10 flex items-center justify-between gap-4 pointer-events-auto ${
              isShortScreen ? 'px-5 py-2.5' : 'px-8 py-5'
            }`}
          >
            <h1
              className={`font-display font-bold tracking-wider text-white whitespace-nowrap shrink-0 ${
                isShortScreen ? 'text-2xl' : 'text-3xl'
              }`}
            >
              KIZIL HAT
            </h1>
            <div className="flex items-center gap-3 text-xs text-slate-300 font-medium">
              <span className="hidden sm:inline">{currentMap.name}</span>
              <span className="hidden md:inline" aria-hidden="true">·</span>
              <span className="hidden md:inline">{currentMap.subtitle}</span>
              <button
                type="button"
                onClick={() => openDetailedSettings('controls')}
                className="flex items-center gap-1.5 px-2.5 py-1 text-slate-200 hover:text-white bg-white/10 border border-white/15 cursor-pointer whitespace-nowrap shrink-0"
                title="Detaylı Ayarlar"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ayarlar</span>
              </button>
              <button
                type="button"
                onClick={() => void enterLandscapeFullscreen()}
                className="flex items-center gap-1.5 px-2 py-1 text-slate-200 hover:text-white bg-white/10 border border-white/15 cursor-pointer whitespace-nowrap shrink-0"
                title="Yatay Tam Ekran"
              >
                <Maximize className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tam Ekran</span>
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="flex items-center justify-center w-8 h-8 text-slate-200 hover:text-white cursor-pointer shrink-0"
                title="Sesi Aç / Kapat"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </header>

          {/* Multi-tab Lobby, Server Browser, Waiting Room & 16-Weapon Arsenal */}
          <main
            className={`relative z-10 flex-1 flex items-center overflow-y-auto fps-scroll ${
              isShortScreen ? 'px-3 pb-2' : 'px-4 sm:px-8 pb-4 sm:pb-6'
            }`}
          >
            <LobbyScreen
              connected={hud.connected}
              playerId={hud.playerId}
              name={name}
              setName={setName}
              selectedMap={selectedMap}
              onSelectMap={handleMapSelect}
              selectedMode={selectedMode}
              setSelectedMode={setSelectedMode}
              selectedTeam={selectedTeam}
              setSelectedTeam={setSelectedTeam}
              selectedCharacter={selectedCharacter}
              onSelectCharacter={setSelectedCharacter}
              selectedWeapon={selectedWeapon}
              onSelectWeapon={setSelectedWeapon}
              loadout={loadout}
              onEquipSlot={handleEquipSlot}
              rooms={hud.rooms}
              lobby={hud.lobby}
              lobbyError={hud.lobbyError}
              onClearError={() => engineRef.current?.clearLobbyError()}
              isShortScreen={isShortScreen}
              touchControls={touchControls}
              onToggleTouch={() => updateSettings({ touchControls: !touchControls })}
              gyroEnabled={settings.gyroEnabled}
              onOpenGyroSettings={() => openDetailedSettings('gyro')}
              onQuickJoin={handleJoin}
              onCreateRoom={(opts) => {
                const cleanName = ensureName();
                engineRef.current?.createRoom({
                  ...opts,
                  name: cleanName,
                  team: selectedTeam,
                  weapon: selectedWeapon,
                  characterId: selectedCharacter,
                });
              }}
              onJoinLobby={(rid, pw) => {
                const cleanName = ensureName();
                engineRef.current?.joinLobby({
                  roomId: rid,
                  name: cleanName,
                  team: selectedTeam,
                  weapon: selectedWeapon,
                  characterId: selectedCharacter,
                  password: pw,
                });
              }}
              onLeaveLobby={() => engineRef.current?.leaveLobby()}
              onSetLobbyReady={(r) => engineRef.current?.setLobbyReady(r)}
              onSetLobbyTeam={(t) => {
                setSelectedTeam(t);
                engineRef.current?.setLobbyTeam(t);
              }}
              onSetLobbyWeapon={(w) => engineRef.current?.setLobbyWeapon(w)}
              onSetLobbyCharacter={(c) => {
                setSelectedCharacter(c);
                engineRef.current?.setLobbyCharacter(c);
              }}
              onUpdateLobbySettings={(opts) => engineRef.current?.updateLobbySettings(opts)}
              onSetLobbyBots={(c) => engineRef.current?.setLobbyBots(c)}
              onStartLobbyMatch={() => {
                if (touchControls) void enterLandscapeFullscreen();
                if (settings.gyroEnabled) void engineRef.current?.requestGyroPermission();
                engineRef.current?.setLoadout(loadout);
                engineRef.current?.startLobbyMatch();
              }}
              onSendChat={(text) => engineRef.current?.sendChat(text)}
            />
          </main>

          {/* Quiet controls line at bottom (hidden on short landscape phone screens) */}
          {!isShortScreen && (
            <footer className="relative z-10 px-8 py-3 flex items-center gap-4 text-xs text-slate-400 flex-wrap">
              {touchControls ? (
                <>
                  <span>Sol Joystick Hareket</span>
                  <span aria-hidden="true">·</span>
                  <span>Sağ Alan Sürükle Nişan</span>
                  <span aria-hidden="true">·</span>
                  <span>Tam Ekran Yatay Destekli</span>
                </>
              ) : (
                <>
                  <span>WASD Hareket</span>
                  <span aria-hidden="true">·</span>
                  <span>Shift Koşu</span>
                  <span aria-hidden="true">·</span>
                  <span>C Eğilme / Kayma</span>
                  <span aria-hidden="true">·</span>
                  <span>Sağ Tık Nişan</span>
                  <span aria-hidden="true">·</span>
                  <span>1–5 Silah</span>
                  <span aria-hidden="true">·</span>
                  <span>B Cephanelik</span>
                  <span aria-hidden="true">·</span>
                  <span>G Bomba</span>
                </>
              )}
            </footer>
          )}
        </div>
      )}

      {/* IN-GAME HUD */}
      {hud.inGame && (
        <div className="absolute inset-0 z-10 pointer-events-none">
          {/* Sniper Scope Fullscreen Mil-Dot Tactical Overlay (all scoped weapons) */}
          {Boolean(activeWeaponDef.hasScope) && hud.scopeStage > 0 && hud.alive && (
            <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
              <div
                className="w-full h-full"
                style={{
                  background:
                    'radial-gradient(circle at center, transparent 27%, rgba(0,0,0,0.94) 34%, #000 100%)',
                }}
              />
              <div className="absolute w-[62vh] h-[62vh] rounded-full border border-white/15" />
              <div className="absolute w-[64vh] h-[1px] bg-black/95" />
              <div className="absolute h-[64vh] w-[1px] bg-black/95" />
              {/* Mil-dot rangefinder ticks */}
              {[-18, -12, -6, 6, 12, 18].map((pct) => (
                <React.Fragment key={pct}>
                  <div
                    className="absolute w-[1px] h-2 bg-black/90"
                    style={{ transform: `translateX(${pct}vh)` }}
                  />
                  <div
                    className="absolute h-[1px] w-2 bg-black/90"
                    style={{ transform: `translateY(${pct}vh)` }}
                  />
                </React.Fragment>
              ))}
              <div className="absolute w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.95)]" />
              <div className="absolute bottom-[34%] flex items-center gap-3 text-[11px] font-mono-num text-amber-300/90">
                <span>{hud.scopeStage === 1 ? '4X' : '8X'}</span>
                <span aria-hidden="true" className="opacity-50">|</span>
                <span className="text-slate-300/80">MIL-DOT</span>
              </div>
            </div>
          )}

          {/* Directional Damage Arc */}
          {hud.damageAlpha > 0.02 && hud.damageAngle !== null && (
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              style={{ opacity: hud.damageAlpha }}
            >
              <div
                className="w-48 h-48 sm:w-56 sm:h-56 rounded-full border-t-4 border-red-500"
                style={{
                  transform: `rotate(${(-hud.damageAngle * 180) / Math.PI}deg)`,
                  borderRightColor: 'transparent',
                  borderBottomColor: 'transparent',
                  borderLeftColor: 'transparent',
                }}
              />
            </div>
          )}

          {/* Subtle red screen edge vignette when low HP or taking hit */}
          {(hud.damageAlpha > 0.05 || (hud.alive && hud.hp < 35)) && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                boxShadow: `inset 0 0 100px rgba(220, 38, 38, ${Math.min(
                  0.65,
                  hud.damageAlpha * 0.45 + (hud.hp < 35 ? (35 - hud.hp) / 65 : 0)
                )})`,
              }}
            />
          )}

          {/* Crisp golden edge flash on kill confirmation */}
          {hud.killFlashAlpha > 0.03 && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                boxShadow: `inset 0 0 85px rgba(251, 191, 36, ${hud.killFlashAlpha * 0.36})`,
              }}
            />
          )}

          {/* Subtle sprint / slide speed edge vignette */}
          {(hud.sprinting || hud.sliding) && hud.alive && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                boxShadow: hud.sliding
                  ? 'inset 0 0 120px rgba(56, 189, 248, 0.22)'
                  : 'inset 0 0 110px rgba(0, 0, 0, 0.38)',
              }}
            />
          )}

          {/* Floating 3D-Projected Damage Popups */}
          {hud.damagePopups.length > 0 && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {hud.damagePopups.map((dp) => (
                <div
                  key={dp.id}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 font-display font-bold font-mono-num leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
                    dp.headshot ? 'text-2xl text-amber-300' : 'text-lg text-white'
                  }`}
                  style={{ left: `${dp.x}%`, top: `${dp.y}%`, opacity: dp.alpha }}
                >
                  -{dp.damage}
                </div>
              ))}
            </div>
          )}

          {/* Diegetic Floating Enemy Health Bar (visible on aim / recent hit) */}
          {hud.enemyBar && hud.alive && (
            <div
              className="absolute -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center gap-0.5"
              style={{ left: `${hud.enemyBar.x}%`, top: `${hud.enemyBar.y}%` }}
            >
              <span className="text-[10px] font-semibold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] whitespace-nowrap">
                {hud.enemyBar.isBot ? `[BOT] ${hud.enemyBar.name}` : hud.enemyBar.name}
              </span>
              <div className="w-16 h-1.5 bg-black/80 border border-white/25 overflow-hidden">
                <div
                  className="h-full bg-red-500 transition-[width] duration-75"
                  style={{ width: `${Math.min(100, hud.enemyBar.hp)}%` }}
                />
              </div>
            </div>
          )}

          {/* Dynamic Crosshair + Hitmarker */}
          {hud.alive && !paused && !chatOpen && (
            <div className="absolute inset-0 flex items-center justify-center">
              {!hideCrosshair && (
                <div className="relative flex items-center justify-center" style={{ opacity: settings.crosshairOpacity }}>
                  {settings.crosshairDot && (
                    <div
                      style={{
                        width: Math.max(2, settings.crosshairThickness),
                        height: Math.max(2, settings.crosshairThickness),
                        background: chColor,
                        boxShadow: chOutline,
                      }}
                    />
                  )}
                  <div
                    className="absolute"
                    style={{
                      right: gapPx,
                      width: settings.crosshairSize,
                      height: settings.crosshairThickness,
                      background: chColor,
                      boxShadow: chOutline,
                    }}
                  />
                  <div
                    className="absolute"
                    style={{
                      left: gapPx,
                      width: settings.crosshairSize,
                      height: settings.crosshairThickness,
                      background: chColor,
                      boxShadow: chOutline,
                    }}
                  />
                  <div
                    className="absolute"
                    style={{
                      bottom: gapPx,
                      width: settings.crosshairThickness,
                      height: settings.crosshairSize,
                      background: chColor,
                      boxShadow: chOutline,
                    }}
                  />
                  <div
                    className="absolute"
                    style={{
                      top: gapPx,
                      width: settings.crosshairThickness,
                      height: settings.crosshairSize,
                      background: chColor,
                      boxShadow: chOutline,
                    }}
                  />
                </div>
              )}

              {hud.hitmarkerAlpha > 0.02 && (
                <div className="absolute w-7 h-7" style={{ opacity: hud.hitmarkerAlpha }}>
                  <svg viewBox="0 0 32 32" className="w-full h-full">
                    <path
                      d="M6 6 L12 12 M26 6 L20 12 M6 26 L12 20 M26 26 L20 20"
                      stroke={
                        hud.hitmarkerKind === 'kill'
                          ? '#f59e0b'
                          : hud.hitmarkerKind === 'head'
                            ? '#ef4444'
                            : '#f8fafc'
                      }
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              )}
            </div>
          )}

          {/* Top-Left: Rotating Tactical Radar */}
          <div
            className="absolute flex flex-col gap-1"
            style={{
              top: 'max(10px, env(safe-area-inset-top, 10px))',
              left: 'max(10px, env(safe-area-inset-left, 10px))',
            }}
          >
            <Minimap engineRef={engineRef} compact={compactHud} />
            <div className="flex items-center gap-1.5 text-[10px] text-slate-300 px-0.5 font-mono-num">
              <span>{currentMap.name}</span>
              <span aria-hidden="true">·</span>
              <span>{hud.ping} ms</span>
              {settings.showFps && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-400">{hud.fps} FPS</span>
                </>
              )}
              {settings.gyroEnabled && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={hud.gyroStatus === 'active' ? 'text-sky-300' : 'text-amber-300'}>
                    GYRO
                  </span>
                </>
              )}
              {hud.killStreak >= 2 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-semibold">{hud.killStreak} SERİ</span>
                </>
              )}
            </div>
          </div>

          {/* Top-Center: Scoreboard Bar + Tactical Heading Compass */}
          {hud.match && (
            <div
              className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1"
              style={{ top: 'max(10px, env(safe-area-inset-top, 10px))' }}
            >
              <div
                className={`fps-panel flex items-center ${
                  compactHud ? 'px-3 py-1 gap-3' : 'px-4 py-1.5 gap-5'
                }`}
              >
                {hud.match.mode === 'tdm' ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-sky-400">Mavi</span>
                      <span className={`font-display font-bold font-mono-num text-white leading-none ${compactHud ? 'text-xl' : 'text-2xl'}`}>
                        {hud.match.scoreAlpha}
                      </span>
                    </div>
                    <div className="flex flex-col items-center px-2.5 border-x border-white/10">
                      <span className="font-mono-num text-xs font-semibold text-white leading-tight">
                        {formatClock(hud.match.timeLeftSec)}
                      </span>
                      <span className="text-[9px] text-slate-400 leading-none">
                        Hedef {hud.match.targetScore}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`font-display font-bold font-mono-num text-white leading-none ${compactHud ? 'text-xl' : 'text-2xl'}`}>
                        {hud.match.scoreBravo}
                      </span>
                      <span className="text-[11px] font-medium text-red-400">Kırmızı</span>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] text-slate-300">FFA</span>
                    <span className="font-mono-num text-xs font-semibold text-white">
                      {formatClock(hud.match.timeLeftSec)}
                    </span>
                    <span className="text-[11px] text-amber-300 font-mono-num">
                      Hedef {hud.match.targetScore}
                    </span>
                  </>
                )}
              </div>
              <div
                ref={compassRef}
                className="px-2.5 py-0.5 text-[10px] font-mono-num tracking-wider text-slate-200 bg-black/50 border border-white/10 leading-none"
              >
                K · 000°
              </div>
            </div>
          )}

          {/* Top-Right: Kill Feed */}
          <div
            className="absolute flex flex-col items-end gap-1 max-w-[260px]"
            style={{
              top: touchControls ? '58px' : 'max(14px, env(safe-area-inset-top, 14px))',
              right: 'max(12px, env(safe-area-inset-right, 12px))',
            }}
          >
            {hud.killFeed.slice(compactHud ? -2 : -4).map((entry) => {
              const isMyKill = entry.killerName === (hud.players.find((p) => p.id === hud.playerId)?.name ?? '');
              const mySkinFx =
                isMyKill && entry.weapon !== 'grenade'
                  ? getSkinEffectTheme(getEquippedSkinDef(entry.weapon))
                  : null;
              return (
                <div
                  key={entry.id}
                  className="fps-panel-soft px-2 py-0.5 text-[11px] flex items-center gap-1.5 whitespace-nowrap"
                  style={mySkinFx ? { borderColor: `${mySkinFx.killBadgeHex}80` } : undefined}
                >
                  <span className={entry.killerTeam === 'alpha' ? 'text-sky-400 font-semibold' : 'text-red-400 font-semibold'}>
                    {entry.killerName}
                  </span>
                  {mySkinFx && (
                    <KillGlyphIcon
                      glyph={mySkinFx.iconGlyph}
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: mySkinFx.killBadgeHex }}
                    />
                  )}
                  <span className="text-slate-400 text-[10px]">
                    {entry.weapon === 'grenade' ? 'Bomba' : WEAPONS[entry.weapon].name}
                    {entry.headshot ? ' · Kafa' : ''}
                  </span>
                  <span className={entry.victimTeam === 'alpha' ? 'text-sky-300' : 'text-red-300'}>
                    {entry.victimName}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Killstreak / Multi-Kill Medal Banner */}
          {hud.medal && hud.alive && (
            <div
              key={`${hud.medal.title}-${hud.medal.subtitle}`}
              className={`medal-pop absolute left-1/2 flex flex-col items-center pointer-events-none ${
                compactHud ? 'top-[19%]' : 'top-[16%]'
              }`}
            >
              <div
                className="font-display font-bold tracking-widest leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]"
                style={{ color: hud.medal.color, fontSize: compactHud ? 26 : 36 }}
              >
                {hud.medal.title}
              </div>
              <div className="text-[11px] font-semibold tracking-wider text-white/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] mt-0.5">
                {hud.medal.subtitle}
              </div>
            </div>
          )}

          {/* Skin-Themed Kill Icon Emblem */}
          {hud.killEmblem && hud.alive && (
            <div
              key={`emblem-${hud.killEmblem.id}`}
              className={`medal-pop absolute left-1/2 pointer-events-none flex flex-col items-center gap-1 ${
                compactHud ? 'bottom-16' : 'bottom-28'
              }`}
            >
              <div
                className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border-2 flex items-center justify-center shadow-2xl overflow-hidden"
                style={{
                  borderColor: hud.killEmblem.hex,
                  boxShadow: `0 0 26px ${hud.killEmblem.hex}aa, inset 0 0 18px ${hud.killEmblem.hex}44`,
                  ...(hud.killEmblem.swatch ?? { backgroundColor: '#0f172a' }),
                }}
              >
                <div className="absolute inset-0 bg-black/45" />
                <KillGlyphIcon
                  glyph={hud.killEmblem.glyph}
                  className="relative z-10 w-6 h-6 sm:w-7 sm:h-7 drop-shadow-[0_0_8px_rgba(0,0,0,0.9)]"
                  style={{ color: hud.killEmblem.headshot ? '#fde047' : hud.killEmblem.hex }}
                />
              </div>
              <div
                className="px-2.5 py-0.5 rounded-full bg-slate-950/90 border text-[10px] font-extrabold tracking-wider uppercase whitespace-nowrap shadow-lg"
                style={{ borderColor: `${hud.killEmblem.hex}99`, color: hud.killEmblem.hex }}
              >
                {hud.killEmblem.skinName ? `${hud.killEmblem.label} · ` : ''}
                {hud.killEmblem.headshot ? 'Kafa · ' : ''}
                {hud.killEmblem.victimName}
              </div>
            </div>
          )}

          {/* Kill Toast (fallback when no emblem) */}
          {hud.killToast && !hud.medal && !hud.killEmblem && (
            <div className={`absolute left-1/2 -translate-x-1/2 fps-panel px-3.5 py-1 text-sm font-display font-semibold tracking-wide whitespace-nowrap ${compactHud ? 'top-[22%]' : 'bottom-36'}`}>
              <span className={hud.killToast.headshot ? 'text-amber-400' : 'text-white'}>
                {hud.killToast.text}
              </span>
            </div>
          )}

          {/* Live +XP Gain Toast */}
          {hud.xpToast && !hud.levelUpBanner && (
            <div
              className={`absolute left-1/2 -translate-x-1/2 pointer-events-none flex items-center gap-1.5 px-3 py-1 bg-slate-950/85 border border-emerald-400/50 text-xs whitespace-nowrap ${
                compactHud ? 'top-[28%]' : hud.medal ? 'top-[25%]' : 'bottom-28'
              }`}
            >
              <span className="font-mono-num font-black text-emerald-400">
                +{hud.xpToast.amount} XP
              </span>
              <span className="text-slate-200 font-medium">{hud.xpToast.reason}</span>
            </div>
          )}

          {/* Level Up Celebration Banner */}
          {hud.levelUpBanner && (
            <div
              key={`lvl-${hud.levelUpBanner.level}`}
              className={`medal-pop absolute left-1/2 pointer-events-none flex flex-col items-center px-6 py-2.5 bg-slate-950/90 border-2 shadow-2xl ${
                compactHud ? 'top-[13%]' : 'top-[12%]'
              }`}
              style={{ borderColor: hud.levelUpBanner.rankColor, animationDuration: '3.6s' }}
            >
              <span className="text-[10px] font-bold tracking-[0.22em] uppercase text-amber-300">
                SEVİYE ATLADIN!
              </span>
              <div
                className="font-display font-black tracking-wide leading-tight flex items-center gap-2"
                style={{ color: hud.levelUpBanner.rankColor, fontSize: compactHud ? 22 : 30 }}
              >
                <span>SV. {hud.levelUpBanner.level}</span>
                <span className="text-white/40">·</span>
                <span>{hud.levelUpBanner.rankTitle}</span>
              </div>
              {hud.levelUpBanner.cashBonus > 0 && (
                <span className="text-[11px] font-mono-num font-bold text-amber-300 mt-0.5">
                  +{hud.levelUpBanner.cashBonus.toLocaleString('tr-TR')} Kredi Ödülü
                </span>
              )}
            </div>
          )}

          {/* Reload Bar */}
          {hud.reloading && hud.alive && (
            <div className="absolute top-[58%] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
              <span className="text-[11px] font-medium text-slate-200">Şarjör Değiştiriliyor</span>
              <div className="w-28 h-1 bg-white/15 overflow-hidden">
                <div className="h-full bg-amber-400" style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }} />
              </div>
            </div>
          )}

          {/* Respawn Overlay + Killer Info Card */}
          {!hud.alive && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/48 p-4">
              <div className="fps-panel px-6 py-4 flex flex-col items-center gap-2 min-w-[260px] max-w-[340px]">
                <span className="font-display text-2xl sm:text-3xl font-bold text-red-400 leading-none">
                  Etkisiz Hale Getirildin
                </span>
                {hud.killerInfo && (
                  <div className="w-full border-y border-white/10 py-2 flex flex-col gap-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Öldüren</span>
                      <span className="font-semibold text-white">{hud.killerInfo.name}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Silah</span>
                      <span className="text-amber-300 font-medium">
                        {hud.killerInfo.weapon === 'grenade' ? 'El Bombası' : WEAPONS[hud.killerInfo.weapon].name}
                        {hud.killerInfo.headshot ? ' · Kafa' : ''}
                      </span>
                    </div>
                    {hud.killerInfo.hpLeft > 0 && (
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-slate-400 text-[10px] whitespace-nowrap">Kalan Can</span>
                        <div className="flex-1 h-1.5 bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-red-500"
                            style={{ width: `${Math.min(100, hud.killerInfo.hpLeft)}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-[11px] text-white">{hud.killerInfo.hpLeft}</span>
                      </div>
                    )}
                  </div>
                )}
                <span className="text-xs sm:text-sm text-slate-300 font-mono-num">
                  Yeniden doğma: {hud.respawnIn.toFixed(1)} sn
                </span>
              </div>
            </div>
          )}

          {/* Round Over Overlay */}
          {hud.match?.roundOver && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/55 p-4">
              <div className="fps-panel px-8 py-5 flex flex-col items-center gap-3 min-w-[290px] max-w-[380px] w-full">
                <span className="text-xs text-slate-400">Maç Sona Erdi</span>
                <span className="font-display text-3xl sm:text-4xl font-bold text-white text-center">
                  {hud.match.winner === 'alpha'
                    ? 'Mavi Ekip Kazandı'
                    : hud.match.winner === 'bravo'
                      ? 'Kırmızı Ekip Kazandı'
                      : hud.match.winner === 'draw'
                        ? 'Berabere'
                        : `${hud.match.winner} Kazandı`}
                </span>
                <div className="w-full space-y-2 pt-1">
                  <div className="flex items-center justify-center gap-1.5 text-sm font-bold text-emerald-400 font-mono-num">
                    <span>+{hud.matchXpEarned.toLocaleString('tr-TR')} XP Kazanıldı</span>
                  </div>
                  <LevelBadge />
                </div>
                <span className="text-xs text-slate-300 font-mono-num">
                  Yeni tur: {hud.match.intermissionSec} sn
                </span>
              </div>
            </div>
          )}

          {/* Click to Lock Prompt (Desktop only) */}
          {!touchControls && !hud.pointerLocked && !paused && !chatOpen && hud.alive && (
            <div className="absolute top-[70px] left-1/2 -translate-x-1/2 fps-panel-soft px-3 py-1 text-[11px] text-slate-300 whitespace-nowrap">
              Fareyi kilitlemek ve ateş etmek için ekrana tıkla · Esc ayarlar
            </div>
          )}

          {/* Bottom-Left: HP & Armor (+ Desktop Chat) */}
          <div
            className="absolute flex flex-col gap-2"
            style={{
              bottom: 'max(10px, env(safe-area-inset-bottom, 10px))',
              left: 'max(10px, env(safe-area-inset-left, 10px))',
              width: compactHud ? 156 : 256,
            }}
          >
            {!compactHud && (
              <div className="flex flex-col gap-1 max-h-28 overflow-hidden pointer-events-none">
                {hud.chat.slice(-4).map((m) => (
                  <div key={m.id} className="text-xs leading-snug drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    {m.system ? (
                      <span className="text-slate-400 italic">{m.text}</span>
                    ) : (
                      <>
                        <span className={m.team === 'alpha' ? 'text-sky-400 font-semibold' : 'text-red-400 font-semibold'}>
                          {m.playerName}:{' '}
                        </span>
                        <span className="text-slate-100">{m.text}</span>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className={`fps-panel flex flex-col ${compactHud ? 'px-2.5 py-1.5 gap-1' : 'p-3 gap-2'}`}>
              <div className="flex items-end justify-between">
                <div className="flex items-baseline gap-1">
                  <span className={`font-display font-bold font-mono-num leading-none text-white ${compactHud ? 'text-2xl' : 'text-4xl'}`}>
                    {hud.hp}
                  </span>
                  <span className="text-[10px] text-slate-400">CAN</span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className={`font-display font-semibold font-mono-num leading-none text-sky-300 ${compactHud ? 'text-lg' : 'text-2xl'}`}>
                    {hud.armor}
                  </span>
                  <span className="text-[10px] text-slate-400">ZIRH</span>
                </div>
              </div>
              <div className="relative w-full h-1.5 bg-white/10 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-amber-300/80 transition-[width] duration-300 ease-out"
                  style={{ width: `${Math.max(0, Math.min(100, ghostHp))}%` }}
                />
                <div
                  className={`relative h-full ${hud.hp < 35 ? 'bg-red-500' : 'bg-emerald-400'}`}
                  style={{ width: `${Math.max(0, Math.min(100, hud.hp))}%` }}
                />
              </div>
              <div className="w-full h-1 bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-sky-400"
                  style={{ width: `${Math.max(0, Math.min(100, hud.armor))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Mobile Chat Input Drawer */}
          {chatOpen && (
            <form
              onSubmit={submitChat}
              className="fixed left-1/2 -translate-x-1/2 z-40 w-[min(360px,86vw)] pointer-events-auto"
              style={{ top: 'max(54px, env(safe-area-inset-top, 54px))' }}
            >
              <input
                ref={chatInputRef}
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setChatOpen(false);
                    engineRef.current?.setChatOpen(false);
                  }
                }}
                maxLength={140}
                placeholder="Mesaj yaz (Enter gönder)"
                className="w-full px-3 py-2 text-xs bg-black/90 border border-white/25 text-white focus:outline-none focus:border-sky-400"
              />
            </form>
          )}

          {/* Bottom-Center Weapon Strip (customizable on mobile/landscape touch) */}
          {touchControls && settings.touchLayout.weaponStrip.visible ? (
            <div
              className="fixed z-30 flex items-center gap-1 pointer-events-auto"
              style={{
                left: `${settings.touchLayout.weaponStrip.x}%`,
                top: `${settings.touchLayout.weaponStrip.y}%`,
                transform: `translate(-50%, -50%) scale(${settings.touchLayout.weaponStrip.scale})`,
                opacity: settings.touchLayout.weaponStrip.opacity,
              }}
            >
              {loadout.map((wid, idx) => {
                const active = hud.weapon === wid;
                return (
                  <button
                    key={`${wid}-${idx}`}
                    type="button"
                    onClick={() => engineRef.current?.selectWeapon(wid)}
                    className={`px-1.5 py-1.5 text-[10px] font-display font-bold border whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-950 border-white'
                        : 'fps-panel-soft text-slate-200'
                    }`}
                  >
                    {WEAPONS[wid].name}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setArsenalOpen(true);
                  engineRef.current?.setPaused(true);
                }}
                className="px-2 py-1.5 text-[10px] font-bold border border-amber-400/50 bg-amber-500/20 text-amber-200 whitespace-nowrap"
              >
                +16
              </button>
            </div>
          ) : null}

          {/* Bottom-Right: Ammo Counter */}
          <div
            className="absolute flex flex-col items-end gap-2"
            style={{
              bottom: 'max(10px, env(safe-area-inset-bottom, 10px))',
              right: 'max(10px, env(safe-area-inset-right, 10px))',
            }}
          >
            <div className={`fps-panel flex flex-col gap-1 ${compactHud ? 'px-2.5 py-1.5' : 'px-4 py-2.5'}`}>
              <div className="flex items-baseline gap-2.5">
                <div className="flex flex-col items-end">
                  {!compactHud && (
                    <span className="text-[11px] text-slate-400 leading-none">{activeWeaponDef.category}</span>
                  )}
                  <span className={`font-display font-bold text-white leading-tight ${compactHud ? 'text-base' : 'text-xl'}`}>
                    {activeWeaponDef.name}
                  </span>
                </div>
                <div className={`${compactHud ? 'h-5' : 'h-8'} w-[1px] bg-white/15`} />
                <div className="flex items-baseline gap-1 font-mono-num">
                  <span
                    className={`font-display font-bold leading-none ${
                      hud.mag <= Math.ceil(activeWeaponDef.magSize * 0.25) ? 'text-red-400' : 'text-white'
                    } ${compactHud ? 'text-2xl' : 'text-4xl'}`}
                  >
                    {hud.mag}
                  </span>
                  <span className={`text-slate-400 ${compactHud ? 'text-xs' : 'text-sm'}`}>/ {hud.reserve}</span>
                </div>
              </div>
              <div className="w-full h-1 bg-white/10 overflow-hidden">
                <div
                  className={hud.mag <= Math.ceil(activeWeaponDef.magSize * 0.25) ? 'h-full bg-red-500' : 'h-full bg-amber-400'}
                  style={{ width: `${Math.max(0, Math.min(100, (hud.mag / Math.max(1, activeWeaponDef.magSize)) * 100))}%` }}
                />
              </div>
            </div>

            {!touchControls && (
              <div className="flex items-center gap-1 pointer-events-auto">
                {loadout.map((wid, idx) => {
                  const active = hud.weapon === wid;
                  return (
                    <button
                      key={`${wid}-${idx}`}
                      type="button"
                      onClick={() => engineRef.current?.selectWeapon(wid)}
                      className={`px-2 py-1 text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white text-slate-950 border-white'
                          : 'fps-panel-soft text-slate-300 hover:text-white'
                      }`}
                    >
                      <span className="font-mono-num opacity-70 mr-1">{idx + 1}</span>
                      {WEAPONS[wid].name}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setArsenalOpen(true);
                    engineRef.current?.setPaused(true);
                  }}
                  className="px-2 py-1 text-[11px] font-semibold border border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 cursor-pointer whitespace-nowrap"
                >
                  B · Silahlar
                </button>
                <div className="fps-panel-soft px-2 py-1 text-[11px] text-amber-300 font-mono-num whitespace-nowrap">
                  G · {hud.grenadeCount}
                </div>
              </div>
            )}
          </div>

          {/* Mobile Multi-Touch Overlay */}
          {touchControls && !paused && !chatOpen && !settingsOpen && !hudEditorOpen && (
            <TouchControls
              engineRef={engineRef}
              grenadeCount={hud.grenadeCount}
              weapon={hud.weapon}
              adsActive={hud.adsLevel > 0.4 || hud.scopeStage > 0}
              reloading={hud.reloading}
              alive={hud.alive}
              layout={settings.touchLayout}
              onOpenPause={togglePause}
              onOpenChat={() => {
                setChatOpen(true);
                engineRef.current?.setChatOpen(true);
                setTimeout(() => chatInputRef.current?.focus(), 20);
              }}
              onToggleScoreboard={() => setShowScoreboard((v) => !v)}
            />
          )}

          {/* Scoreboard Overlay */}
          {showScoreboard && (
            <div
              className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 pointer-events-auto"
              onClick={() => setShowScoreboard(false)}
            >
              <div
                className="fps-panel w-full max-w-[600px] max-h-[82dvh] overflow-y-auto fps-scroll p-4 sm:p-5 flex flex-col gap-3"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-white">{currentMap.name}</h3>
                    <p className="text-xs text-slate-400">
                      {hud.match?.mode === 'tdm' ? 'Takım Çatışması' : 'Herkes Tek'} · {hud.players.length} katılımcı
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowScoreboard(false)}
                    className="text-xs text-slate-300 hover:text-white px-2 py-1 border border-white/15 cursor-pointer"
                  >
                    Kapat
                  </button>
                </div>
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/10">
                      <th className="py-1.5 font-medium">Oyuncu</th>
                      <th className="py-1.5 font-medium">Takım</th>
                      <th className="py-1.5 font-medium text-right">Leş</th>
                      <th className="py-1.5 font-medium text-right">Ölüm</th>
                      <th className="py-1.5 font-medium text-right">Kafa</th>
                      <th className="py-1.5 font-medium text-right">Ping</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num">
                    {sortedPlayers.map((p) => (
                      <tr
                        key={p.id}
                        className={`border-b border-white/5 ${p.id === hud.playerId ? 'bg-white/10' : ''}`}
                      >
                        <td className="py-1.5 font-sans font-medium text-white">
                          {p.name}
                          {p.isBot && <span className="ml-1.5 text-[10px] text-amber-300">BOT</span>}
                        </td>
                        <td className={`py-1.5 font-sans ${p.team === 'alpha' ? 'text-sky-400' : 'text-red-400'}`}>
                          {p.team === 'alpha' ? 'Mavi' : 'Kırmızı'}
                        </td>
                        <td className="py-1.5 text-right text-white">{p.kills}</td>
                        <td className="py-1.5 text-right text-slate-300">{p.deaths}</td>
                        <td className="py-1.5 text-right text-amber-300">{p.headshots}</td>
                        <td className="py-1.5 text-right text-slate-400">{p.isBot ? '—' : `${p.ping} ms`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Mid-Match 16-Weapon Arsenal Quick-Swap Drawer (B key) */}
          {arsenalOpen && (
            <div
              className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4 pointer-events-auto"
              onClick={() => {
                setArsenalOpen(false);
                engineRef.current?.setPaused(false);
                if (!touchControls) engineRef.current?.requestLock();
              }}
            >
              <div
                className="fps-panel w-full max-w-[680px] max-h-[84dvh] flex flex-col gap-3 p-4 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <Crosshair className="w-4 h-4 text-amber-400" />
                    <h3 className="font-display text-2xl font-bold text-white">Cephanelik ({WEAPON_ORDER.length} Silah)</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setArsenalOpen(false);
                      engineRef.current?.setPaused(false);
                      if (!touchControls) engineRef.current?.requestLock();
                    }}
                    className="px-2.5 py-1 text-xs text-slate-300 border border-white/15 hover:text-white cursor-pointer"
                  >
                    Kapat (ESC)
                  </button>
                </div>
                <div className="flex items-center gap-1 overflow-x-auto pb-1 shrink-0">
                  {WEAPON_CATEGORIES.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setArsenalCat(c.key)}
                      className={`px-2.5 py-1 text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                        arsenalCat === c.key
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 overflow-y-auto fps-scroll pr-1">
                  {WEAPON_ORDER.filter((id) => arsenalCat === 'all' || WEAPONS[id].categoryKey === arsenalCat).map((wid) => {
                    const w = WEAPONS[wid];
                    const active = hud.weapon === wid;
                    return (
                      <button
                        key={wid}
                        type="button"
                        onClick={() => {
                          engineRef.current?.selectWeapon(wid);
                          setSelectedWeapon(wid);
                          setArsenalOpen(false);
                          engineRef.current?.setPaused(false);
                          if (!touchControls) engineRef.current?.requestLock();
                        }}
                        className={`p-2 text-left border cursor-pointer flex flex-col gap-0.5 ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                            : 'bg-white/[0.04] border-white/10 text-slate-200 hover:bg-white/[0.1]'
                        }`}
                      >
                        <span className="font-display font-bold text-sm leading-tight truncate">{w.name}</span>
                        <span className="text-[10px] text-slate-400 truncate">{w.category}</span>
                        <div className="flex justify-between text-[10px] font-mono-num text-slate-300 pt-0.5">
                          <span>{w.pellets ? `${w.damage}×${w.pellets}` : w.damage} DMG</span>
                          <span>{w.magSize}/{w.reserveAmmo}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Pause & Settings Menu */}
          {paused && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/68 p-4 pointer-events-auto">
              <div className="fps-panel w-full max-w-[440px] max-h-[88dvh] overflow-y-auto fps-scroll p-4 sm:p-6 flex flex-col gap-3.5">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Settings className="w-4 h-4 text-slate-300" />
                    <h3 className="font-display text-2xl font-bold text-white">Oyun Menüsü</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void enterLandscapeFullscreen()}
                      className="flex items-center gap-1 px-2 py-1 text-xs text-slate-200 border border-white/15 bg-white/5 cursor-pointer"
                    >
                      <Maximize className="w-3.5 h-3.5" />
                      <span>Tam Ekran</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="flex items-center gap-1 text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Quick Touch + Gyro Toggles & Detailed Settings Launcher */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateSettings({ touchControls: !touchControls })}
                    className="flex items-center justify-between px-2.5 py-2 text-xs bg-white/5 border border-white/10 text-slate-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <Gamepad2 className="w-3.5 h-3.5 shrink-0" /> Dokunmatik
                    </span>
                    <span className={touchControls ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                      {touchControls ? 'Açık' : 'Kapalı'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextGyro = !settings.gyroEnabled;
                      updateSettings({ gyroEnabled: nextGyro });
                      if (nextGyro) void engineRef.current?.requestGyroPermission();
                    }}
                    className="flex items-center justify-between px-2.5 py-2 text-xs bg-white/5 border border-white/10 text-slate-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <Compass className="w-3.5 h-3.5 shrink-0" /> Jiroskop
                    </span>
                    <span className={settings.gyroEnabled ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                      {settings.gyroEnabled ? 'Açık' : 'Kapalı'}
                    </span>
                  </button>
                </div>

                {/* Open Detailed Settings Modal */}
                <button
                  type="button"
                  onClick={() => openDetailedSettings(touchControls ? 'gyro' : 'controls')}
                  className="flex items-center justify-between px-3 py-2 text-xs bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" />
                    Detaylı Ayarlar (Jiroskop, Grafik, Ses, Nişangâh)
                  </span>
                  <span className="text-slate-300">→</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaused(false);
                    setHudEditorOpen(true);
                    engineRef.current?.setPaused(true);
                  }}
                  className="flex items-center justify-between px-3 py-2 text-xs bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Move className="w-3.5 h-3.5 text-sky-300" />
                    Tuş Düzenini Özelleştir (Sürükle-Bırak)
                  </span>
                  <span className="text-slate-300">→</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaused(false);
                    setArsenalOpen(true);
                  }}
                  className="flex items-center justify-between px-3 py-2 text-xs bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 font-semibold cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5 text-amber-300" />
                    Cephanelik — 16 Silah Seç (B)
                  </span>
                  <span>→</span>
                </button>

                {/* Quick Sensitivity */}
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>{touchControls ? 'Dokunmatik Hassasiyet' : 'Fare Hassasiyeti'}</span>
                    <span className="font-mono-num">
                      {(touchControls ? settings.touchSensitivity : settings.sensitivity).toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="3.0"
                    step="0.05"
                    value={touchControls ? settings.touchSensitivity : settings.sensitivity}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateSettings(touchControls ? { touchSensitivity: val } : { sensitivity: val });
                    }}
                    className="w-full accent-red-500"
                  />
                </div>

                {/* Quick Crosshair Color */}
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5" /> Nişangâh Rengi
                  </span>
                  <div className="flex gap-1.5">
                    {CROSSHAIR_COLORS.slice(0, 4).map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => updateSettings({ crosshairColor: c.value })}
                        className={`w-6 h-6 border cursor-pointer ${
                          settings.crosshairColor === c.value ? 'border-white scale-110' : 'border-white/25'
                        }`}
                        style={{ background: c.value }}
                        aria-label={c.label}
                      />
                    ))}
                  </div>
                </div>

                {/* Switch map live */}
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-slate-300 flex items-center gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5" /> Harita Değiştir
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MAP_ORDER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          engineRef.current?.switchMapInGame(id, hud.match?.mode ?? 'tdm');
                          setPaused(false);
                          engineRef.current?.setPaused(false);
                          if (!touchControls) engineRef.current?.requestLock();
                        }}
                        className={`py-2 text-xs font-medium border cursor-pointer whitespace-nowrap ${
                          hud.match?.mapId === id
                            ? 'bg-red-600/25 border-red-500 text-white'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {MAPS[id].name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional Training Bots */}
                <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
                  <span className="text-xs text-slate-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> Eğitim Botları (AI)
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[0, 3, 5, 7].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => engineRef.current?.setBotCount(cnt)}
                        className={`px-2.5 py-1 text-xs font-mono-num border cursor-pointer ${
                          botCount === cnt
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPaused(false);
                      engineRef.current?.setPaused(false);
                      if (!touchControls) engineRef.current?.requestLock();
                    }}
                    className="flex-1 py-2.5 bg-red-600 hover:bg-red-500 text-white font-display text-lg font-bold cursor-pointer whitespace-nowrap"
                  >
                    Devam Et
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaused(false);
                      engineRef.current?.leaveMatch();
                    }}
                    className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 cursor-pointer whitespace-nowrap"
                  >
                    Ana Menü
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DETAILED SETTINGS MODAL (accessible from both Lobby and Pause Menu) */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          engineRef={engineRef}
          initialTab={settingsInitialTab}
          gyroStatus={hud.gyroStatus}
          onChange={updateSettings}
          onReplaceAll={(next) => setSettings(next)}
          onOpenHudEditor={() => {
            setSettingsOpen(false);
            setPaused(false);
            setHudEditorOpen(true);
            if (hud.inGame) engineRef.current?.setPaused(true);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* INTERACTIVE TOUCH BUTTON LAYOUT EDITOR */}
      {hudEditorOpen && (
        <HudEditor
          layout={settings.touchLayout}
          onSave={(nextLayout) => {
            updateSettings({ touchLayout: nextLayout });
            if (hud.inGame) engineRef.current?.setPaused(false);
          }}
          onClose={() => {
            setHudEditorOpen(false);
            if (hud.inGame) engineRef.current?.setPaused(false);
          }}
        />
      )}
    </div>
  );
}

export default App;
