import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Flame,
  ArrowUp,
  RotateCw,
  ArrowDown,
  MessageSquare,
  List,
  Settings,
  Eye,
} from 'lucide-react';
import { GameEngine } from '../game/GameEngine.ts';
import { WeaponId } from '../shared/types.ts';
import { WEAPONS } from '../shared/weapons.ts';
import { TOUCH_BUTTON_META, TouchLayoutMap } from '../shared/settings.ts';

interface TouchControlsProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  grenadeCount: number;
  weapon: WeaponId;
  adsActive: boolean;
  reloading: boolean;
  alive: boolean;
  layout: TouchLayoutMap;
  onOpenPause: () => void;
  onOpenChat: () => void;
  onToggleScoreboard: () => void;
}

const JOY_MAX_R = 46;

export const TouchControls: React.FC<TouchControlsProps> = ({
  engineRef,
  grenadeCount,
  weapon,
  adsActive,
  reloading,
  alive,
  layout,
  onOpenPause,
  onOpenChat,
  onToggleScoreboard,
}) => {
  const movePointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const firePointerId = useRef<number | null>(null);
  const fireLeftPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const fireLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const fireLeftLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [joyActive, setJoyActive] = useState(false);
  const [joyBase, setJoyBase] = useState<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [crouched, setCrouched] = useState(false);
  const [firing, setFiring] = useState(false);
  const [firingLeft, setFiringLeft] = useState(false);

  // Determine whether joystick sits on right side (Lefty preset)
  const joyOnRight = layout.joystick.x > 50;

  const resetAllControls = useCallback(() => {
    movePointerId.current = null;
    lookPointerId.current = null;
    firePointerId.current = null;
    fireLeftPointerId.current = null;
    setJoyActive(false);
    setJoyBase(null);
    setJoyKnob({ x: 0, y: 0 });
    setCrouched(false);
    setFiring(false);
    setFiringLeft(false);
    engineRef.current?.resetTouchInputs();
  }, [engineRef]);

  // Clear stuck touch pointers & button visuals whenever player dies, respawns, or loses focus
  useEffect(() => {
    resetAllControls();
  }, [alive, resetAllControls]);

  useEffect(() => {
    const onBlur = () => resetAllControls();
    const onVisibility = () => {
      if (document.hidden) resetAllControls();
    };
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      resetAllControls();
    };
  }, [resetAllControls]);

  // Dynamic thumb joystick
  const onMoveDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!alive) return;
    if (movePointerId.current !== null) return;
    movePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ox = e.clientX;
    const oy = e.clientY;
    joyOrigin.current = { x: ox, y: oy };
    setJoyBase({ x: ox, y: oy });
    setJoyKnob({ x: 0, y: 0 });
    setJoyActive(true);
    engineRef.current?.setTouchMove(0, 0);
  };

  const onMoveMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerId.current !== e.pointerId) return;
    const dx = e.clientX - joyOrigin.current.x;
    const dy = e.clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, JOY_MAX_R);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    setJoyKnob({ x: kx, y: ky });
    engineRef.current?.setTouchMove(kx / JOY_MAX_R, -ky / JOY_MAX_R);
  };

  const onMoveUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerId.current !== e.pointerId) return;
    movePointerId.current = null;
    setJoyActive(false);
    setJoyBase(null);
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setTouchMove(0, 0);
  };

  // Look / aim drag surface
  const onLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!alive) return;
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    engineRef.current?.addTouchLook(dx, dy);
  };

  const onLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const onFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!alive) return;
    if (firePointerId.current !== null) return;
    firePointerId.current = e.pointerId;
    fireLast.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    setFiring(true);
    engineRef.current?.setTouchFire(true);
  };

  const onFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    const dx = e.clientX - fireLast.current.x;
    const dy = e.clientY - fireLast.current.y;
    fireLast.current = { x: e.clientX, y: e.clientY };
    engineRef.current?.addTouchLook(dx * 0.9, dy * 0.9);
  };

  const onFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (firePointerId.current !== e.pointerId) return;
    firePointerId.current = null;
    setFiring(false);
    engineRef.current?.setTouchFire(fireLeftPointerId.current !== null);
  };

  const onFireLeftDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!alive) return;
    if (fireLeftPointerId.current !== null) return;
    fireLeftPointerId.current = e.pointerId;
    fireLeftLast.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    setFiringLeft(true);
    engineRef.current?.setTouchFire(true);
  };

  const onFireLeftMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (fireLeftPointerId.current !== e.pointerId) return;
    const dx = e.clientX - fireLeftLast.current.x;
    const dy = e.clientY - fireLeftLast.current.y;
    fireLeftLast.current = { x: e.clientX, y: e.clientY };
    engineRef.current?.addTouchLook(dx * 0.9, dy * 0.9);
  };

  const onFireLeftUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (fireLeftPointerId.current !== e.pointerId) return;
    fireLeftPointerId.current = null;
    setFiringLeft(false);
    engineRef.current?.setTouchFire(firePointerId.current !== null);
  };

  const posStyle = (id: keyof TouchLayoutMap): React.CSSProperties => {
    const cfg = layout[id];
    const meta = TOUCH_BUTTON_META[id];
    return {
      left: `${cfg.x}%`,
      top: `${cfg.y}%`,
      width: meta.baseW,
      height: meta.baseH,
      transform: `translate(-50%, -50%) scale(${cfg.scale})`,
      opacity: cfg.opacity,
      touchAction: 'none',
    };
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none" style={{ touchAction: 'none' }}>
      {/* Customizable top utility buttons */}
      {layout.scoreboard.visible && (
        <button
          type="button"
          onClick={onToggleScoreboard}
          className="fixed touch-btn flex items-center justify-center text-slate-200 rounded-md pointer-events-auto"
          style={posStyle('scoreboard')}
          aria-label="Skor Tablosu"
        >
          <List className="w-4 h-4" />
        </button>
      )}
      {layout.chat.visible && (
        <button
          type="button"
          onClick={onOpenChat}
          className="fixed touch-btn flex items-center justify-center text-slate-200 rounded-md pointer-events-auto"
          style={posStyle('chat')}
          aria-label="Sohbet"
        >
          <MessageSquare className="w-4 h-4" />
        </button>
      )}
      {layout.pause.visible && (
        <button
          type="button"
          onClick={onOpenPause}
          className="fixed touch-btn flex items-center justify-center text-slate-200 rounded-md pointer-events-auto"
          style={posStyle('pause')}
          aria-label="Ayarlar"
        >
          <Settings className="w-4 h-4" />
        </button>
      )}

      {alive && (
        <>
          {/* Movement touch zone (swaps side automatically for Lefty preset) */}
          <div
            onPointerDown={onMoveDown}
            onPointerMove={onMoveMove}
            onPointerUp={onMoveUp}
            onPointerCancel={onMoveUp}
            onLostPointerCapture={onMoveUp}
            className={`absolute bottom-0 w-[42%] h-[68%] pointer-events-auto ${
              joyOnRight ? 'right-0' : 'left-0'
            }`}
            style={{ touchAction: 'none' }}
          />

          {/* Aim / Look drag touch zone */}
          <div
            onPointerDown={onLookDown}
            onPointerMove={onLookMove}
            onPointerUp={onLookUp}
            onPointerCancel={onLookUp}
            onLostPointerCapture={onLookUp}
            className={`absolute top-[14%] bottom-0 w-[56%] pointer-events-auto ${
              joyOnRight ? 'left-0' : 'right-0'
            }`}
            style={{ touchAction: 'none' }}
          />

          {/* Floating virtual joystick (or resting indicator at custom position) */}
          {joyActive && joyBase ? (
            <div
              className="fixed -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border border-white/40 bg-black/25 pointer-events-none flex items-center justify-center"
              style={{ left: joyBase.x, top: joyBase.y }}
            >
              <div
                className="w-12 h-12 rounded-full bg-white/75 border border-white"
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              />
            </div>
          ) : (
            layout.joystick.visible && (
              <div
                className="fixed rounded-full border border-white/25 bg-black/22 flex items-center justify-center pointer-events-none"
                style={posStyle('joystick')}
              >
                <div className="w-11 h-11 rounded-full border border-white/40 bg-white/15" />
              </div>
            )
          )}

          {/* Secondary / Claw Fire button */}
          {layout.fireLeft.visible && (
            <button
              type="button"
              onPointerDown={onFireLeftDown}
              onPointerMove={onFireLeftMove}
              onPointerUp={onFireLeftUp}
              onPointerCancel={onFireLeftUp}
              onLostPointerCapture={onFireLeftUp}
              className={`fixed rounded-full flex items-center justify-center pointer-events-auto ${
                firingLeft ? 'touch-btn touch-btn-active text-white' : 'touch-btn text-white/90'
              }`}
              style={posStyle('fireLeft')}
              aria-label="Sol Ateş"
            >
              <Flame className="w-6 h-6" />
            </button>
          )}

          {/* Primary Large Fire + Drag-Aim Button */}
          {layout.fire.visible && (
            <button
              type="button"
              onPointerDown={onFireDown}
              onPointerMove={onFireMove}
              onPointerUp={onFireUp}
              onPointerCancel={onFireUp}
              onLostPointerCapture={onFireUp}
              className={`fixed rounded-full flex flex-col items-center justify-center pointer-events-auto ${
                firing ? 'bg-red-600 border-2 border-red-200 text-white' : 'bg-red-600/80 border-2 border-white/45 text-white'
              }`}
              style={posStyle('fire')}
              aria-label="Ateş Et"
            >
              <Flame className="w-7 h-7" />
              <span className="text-[9px] font-bold leading-none mt-0.5">ATEŞ</span>
            </button>
          )}

          {/* ADS / Scope Toggle */}
          {layout.ads.visible && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.toggleTouchAds();
              }}
              className={`fixed rounded-full flex flex-col items-center justify-center pointer-events-auto ${
                adsActive ? 'bg-sky-500/90 border border-sky-200 text-white' : 'touch-btn text-slate-100'
              }`}
              style={posStyle('ads')}
              aria-label={WEAPONS[weapon].hasScope ? 'Dürbün' : 'Nişan Al'}
            >
              <Crosshair className="w-5 h-5" />
              <span className="text-[9px] font-semibold leading-none mt-0.5">
                {WEAPONS[weapon].hasScope ? 'DÜRBÜN' : 'NİŞAN'}
              </span>
            </button>
          )}

          {/* Jump */}
          {layout.jump.visible && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerTouchJump();
              }}
              className="fixed touch-btn rounded-full flex flex-col items-center justify-center text-slate-100 pointer-events-auto"
              style={posStyle('jump')}
              aria-label="Zıpla"
            >
              <ArrowUp className="w-5 h-5" />
              <span className="text-[9px] font-semibold leading-none">ZIPLA</span>
            </button>
          )}

          {/* Crouch / Slide */}
          {layout.crouch.visible && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                const next = engineRef.current?.toggleTouchCrouch() ?? false;
                setCrouched(next);
              }}
              className={`fixed rounded-full flex flex-col items-center justify-center pointer-events-auto ${
                crouched ? 'bg-amber-500/90 border border-amber-200 text-slate-950' : 'touch-btn text-slate-100'
              }`}
              style={posStyle('crouch')}
              aria-label="Eğil"
            >
              <ArrowDown className="w-4 h-4" />
              <span className="text-[8px] font-semibold leading-none">EĞİL</span>
            </button>
          )}

          {/* Reload */}
          {layout.reload.visible && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerTouchReload();
              }}
              className={`fixed touch-btn rounded-full flex flex-col items-center justify-center pointer-events-auto ${
                reloading ? 'border-amber-400 text-amber-300' : 'text-slate-100'
              }`}
              style={posStyle('reload')}
              aria-label="Şarjör"
            >
              <RotateCw className={`w-4 h-4 ${reloading ? 'animate-spin' : ''}`} />
              <span className="text-[8px] font-semibold leading-none mt-0.5">ŞARJÖR</span>
            </button>
          )}

          {/* Frag Grenade */}
          {layout.grenade.visible && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerTouchGrenade();
              }}
              disabled={grenadeCount <= 0}
              className="fixed touch-btn rounded-full flex flex-col items-center justify-center text-amber-300 disabled:opacity-35 pointer-events-auto"
              style={posStyle('grenade')}
              aria-label="Bomba"
            >
              <span className="text-[11px] font-mono-num font-bold leading-none">{grenadeCount}</span>
              <span className="text-[8px] font-semibold leading-none mt-0.5">BOMBA</span>
            </button>
          )}

          {/* Weapon Inspect */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              engineRef.current?.triggerTouchInspect();
            }}
            className="fixed top-14 right-3 w-10 h-10 touch-btn rounded-full flex flex-col items-center justify-center text-sky-200 pointer-events-auto"
            aria-label="Silahı İncele"
            title="Silahı İncele"
          >
            <Eye className="w-4 h-4" />
            <span className="text-[6px] font-bold leading-none mt-0.5">İNCELE</span>
          </button>
        </>
      )}
    </div>
  );
};
