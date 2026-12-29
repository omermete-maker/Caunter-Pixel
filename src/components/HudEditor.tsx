import React, { useRef, useState } from 'react';
import {
  Crosshair,
  Flame,
  ArrowUp,
  ArrowDown,
  RotateCw,
  MessageSquare,
  List,
  Settings,
  RotateCcw,
  Check,
  X,
  Eye,
  EyeOff,
  Grid3x3,
  Move,
} from 'lucide-react';
import {
  TOUCH_BUTTON_META,
  TOUCH_BUTTON_ORDER,
  TOUCH_LAYOUT_PRESETS,
  TouchButtonId,
  TouchLayoutMap,
  TouchLayoutPresetId,
  clampTouchLayoutItem,
  createDefaultTouchLayout,
} from '../shared/settings.ts';

interface HudEditorProps {
  layout: TouchLayoutMap;
  onSave: (next: TouchLayoutMap) => void;
  onClose: () => void;
}

const PRESET_ORDER: TouchLayoutPresetId[] = ['default', 'claw3', 'claw4', 'lefty'];

function renderButtonGlyph(id: TouchButtonId) {
  switch (id) {
    case 'joystick':
      return (
        <div className="w-10 h-10 rounded-full border border-white/60 bg-white/20 flex items-center justify-center">
          <Move className="w-4 h-4 text-white/90" />
        </div>
      );
    case 'fire':
      return (
        <>
          <Flame className="w-6 h-6" />
          <span className="text-[9px] font-bold leading-none mt-0.5">ATEŞ</span>
        </>
      );
    case 'fireLeft':
      return <Flame className="w-5 h-5" />;
    case 'ads':
      return (
        <>
          <Crosshair className="w-5 h-5" />
          <span className="text-[8px] font-semibold leading-none mt-0.5">NİŞAN</span>
        </>
      );
    case 'jump':
      return (
        <>
          <ArrowUp className="w-5 h-5" />
          <span className="text-[8px] font-semibold leading-none">ZIPLA</span>
        </>
      );
    case 'crouch':
      return (
        <>
          <ArrowDown className="w-4 h-4" />
          <span className="text-[8px] font-semibold leading-none">EĞİL</span>
        </>
      );
    case 'reload':
      return (
        <>
          <RotateCw className="w-4 h-4" />
          <span className="text-[8px] font-semibold leading-none mt-0.5">ŞARJÖR</span>
        </>
      );
    case 'grenade':
      return (
        <>
          <span className="text-[11px] font-mono-num font-bold leading-none text-amber-300">2</span>
          <span className="text-[8px] font-semibold leading-none mt-0.5">BOMBA</span>
        </>
      );
    case 'weaponStrip':
      return (
        <div className="flex items-center gap-1 px-2 text-[9px] font-display font-bold tracking-wide text-slate-100 whitespace-nowrap">
          <span className="px-1.5 py-0.5 bg-white text-slate-950">AK-47</span>
          <span className="px-1 py-0.5 bg-white/10">M4A1</span>
          <span className="px-1 py-0.5 bg-white/10">AWP</span>
          <span className="px-1 py-0.5 bg-white/10">MP9</span>
          <span className="px-1 py-0.5 bg-amber-500/30 text-amber-200">+16</span>
        </div>
      );
    case 'scoreboard':
      return <List className="w-4 h-4" />;
    case 'chat':
      return <MessageSquare className="w-4 h-4" />;
    case 'pause':
      return <Settings className="w-4 h-4" />;
  }
}

export const HudEditor: React.FC<HudEditorProps> = ({ layout, onSave, onClose }) => {
  const [draft, setDraft] = useState<TouchLayoutMap>(() => ({ ...layout }));
  const [selected, setSelected] = useState<TouchButtonId>('fire');
  const [snapGrid, setSnapGrid] = useState(true);
  const [activePreset, setActivePreset] = useState<TouchLayoutPresetId | null>(null);
  const dragState = useRef<{
    id: TouchButtonId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const selItem = draft[selected];
  const selMeta = TOUCH_BUTTON_META[selected];
  // Put inspector toolbar at bottom if selected button is in upper third of screen
  const barAtBottom = selItem.y < 36;

  const updateItem = (id: TouchButtonId, patch: Partial<TouchLayoutMap[TouchButtonId]>) => {
    setActivePreset(null);
    setDraft((prev) => ({
      ...prev,
      [id]: clampTouchLayoutItem({
        ...prev[id],
        ...patch,
      }),
    }));
  };

  const applyPreset = (presetId: TouchLayoutPresetId) => {
    setActivePreset(presetId);
    setDraft(TOUCH_LAYOUT_PRESETS[presetId].build());
  };

  const onBtnPointerDown = (e: React.PointerEvent<HTMLButtonElement>, id: TouchButtonId) => {
    e.stopPropagation();
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const curX = (draft[id].x / 100) * w;
    const curY = (draft[id].y / 100) * h;
    dragState.current = {
      id,
      pointerId: e.pointerId,
      offsetX: e.clientX - curX,
      offsetY: e.clientY - curY,
    };
    setSelected(id);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onBtnPointerMove = (e: React.PointerEvent<HTMLButtonElement>, id: TouchButtonId) => {
    const ds = dragState.current;
    if (!ds || ds.id !== id || ds.pointerId !== e.pointerId) return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    let pctX = ((e.clientX - ds.offsetX) / w) * 100;
    let pctY = ((e.clientY - ds.offsetY) / h) * 100;
    if (snapGrid) {
      pctX = Math.round(pctX / 2) * 2;
      pctY = Math.round(pctY / 2) * 2;
    }
    updateItem(id, { x: pctX, y: pctY });
  };

  const onBtnPointerUp = (e: React.PointerEvent<HTMLButtonElement>, id: TouchButtonId) => {
    const ds = dragState.current;
    if (!ds || ds.id !== id || ds.pointerId !== e.pointerId) return;
    dragState.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-50 select-none overflow-hidden bg-black/48 pointer-events-auto"
      style={{ touchAction: 'none' }}
    >
      {/* Snap Grid Overlay */}
      {snapGrid && (
        <div
          className="absolute inset-0 pointer-events-none opacity-35"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.14) 1px, transparent 1px)',
            backgroundSize: '8% 10%',
          }}
        >
          <div className="absolute inset-y-0 left-1/2 w-[1px] bg-amber-400/60" />
          <div className="absolute inset-x-0 top-1/2 h-[1px] bg-amber-400/60" />
        </div>
      )}

      {/* Draggable Buttons Canvas */}
      {TOUCH_BUTTON_ORDER.map((id) => {
        const cfg = draft[id];
        const meta = TOUCH_BUTTON_META[id];
        const isSel = selected === id;
        const radiusClass =
          meta.shape === 'circle' ? 'rounded-full' : meta.shape === 'pill' ? 'rounded-sm' : 'rounded-md';
        const bgClass =
          id === 'fire'
            ? 'bg-red-600/80 border-red-200/70 text-white'
            : id === 'joystick'
              ? 'bg-black/40 border-white/40 text-white'
              : 'bg-[#0f1722]/85 border-white/30 text-slate-100';

        return (
          <button
            key={id}
            type="button"
            onPointerDown={(e) => onBtnPointerDown(e, id)}
            onPointerMove={(e) => onBtnPointerMove(e, id)}
            onPointerUp={(e) => onBtnPointerUp(e, id)}
            onPointerCancel={(e) => onBtnPointerUp(e, id)}
            className={`fixed -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center cursor-grab active:cursor-grabbing border transition-shadow ${radiusClass} ${bgClass} ${
              isSel ? 'ring-2 ring-amber-400 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.45)] z-30' : 'z-20'
            }`}
            style={{
              left: `${cfg.x}%`,
              top: `${cfg.y}%`,
              width: meta.baseW,
              height: meta.baseH,
              transform: `translate(-50%, -50%) scale(${cfg.scale})`,
              opacity: cfg.visible ? cfg.opacity : 0.22,
              borderStyle: cfg.visible ? 'solid' : 'dashed',
              touchAction: 'none',
            }}
            aria-label={meta.label}
          >
            {renderButtonGlyph(id)}
            {!cfg.visible && (
              <span className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-slate-900 border border-white/40 flex items-center justify-center">
                <EyeOff className="w-2.5 h-2.5 text-slate-300" />
              </span>
            )}
          </button>
        );
      })}

      {/* Floating Compact Inspector & Save Bar */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 z-40 w-[min(680px,95vw)] fps-panel px-3 py-2 flex flex-col gap-2 ${
          barAtBottom ? 'bottom-3' : 'top-3'
        }`}
      >
        {/* Row 1: Selected button name + Presets + Save/Cancel */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-base font-bold tracking-wide text-amber-300 whitespace-nowrap">
              TUŞ DÜZENİ
            </span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="text-xs font-semibold text-white truncate">{selMeta.label}</span>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {PRESET_ORDER.map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => applyPreset(pid)}
                className={`px-2 py-1 text-[10px] font-semibold border cursor-pointer whitespace-nowrap ${
                  activePreset === pid
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10'
                }`}
              >
                {TOUCH_LAYOUT_PRESETS[pid].label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSnapGrid((v) => !v)}
              className={`px-2 py-1 text-[10px] font-semibold border cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                snapGrid
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                  : 'bg-white/5 border-white/15 text-slate-300'
              }`}
              title="Izgara Hizalama"
            >
              <Grid3x3 className="w-3 h-3" />
              <span className="hidden sm:inline">Izgara</span>
            </button>
          </div>
        </div>

        {/* Row 2: Scale, Opacity, Visibility & Action buttons */}
        <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap border-t border-white/10 pt-1.5">
          <div className="flex items-center gap-2 flex-1 min-w-[125px]">
            <span className="text-[10px] text-slate-300 whitespace-nowrap">Boyut</span>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.05}
              value={selItem.scale}
              onChange={(e) => updateItem(selected, { scale: Number(e.target.value) })}
              className="flex-1 accent-amber-400 h-1.5 cursor-pointer"
            />
            <span className="text-[10px] font-mono-num text-white w-8 text-right">
              {Math.round(selItem.scale * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-2 flex-1 min-w-[125px]">
            <span className="text-[10px] text-slate-300 whitespace-nowrap">Opaklık</span>
            <input
              type="range"
              min={0.25}
              max={1.0}
              step={0.05}
              value={selItem.opacity}
              onChange={(e) => updateItem(selected, { opacity: Number(e.target.value) })}
              className="flex-1 accent-amber-400 h-1.5 cursor-pointer"
            />
            <span className="text-[10px] font-mono-num text-white w-8 text-right">
              {Math.round(selItem.opacity * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => updateItem(selected, { visible: !selItem.visible })}
              className={`px-2 py-1 text-[10px] font-semibold border cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                selItem.visible
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-slate-800 border-white/20 text-slate-400'
              }`}
            >
              {selItem.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>{selItem.visible ? 'Görünür' : 'Gizli'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePreset('default');
                setDraft(createDefaultTouchLayout());
              }}
              className="p-1.5 text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/15 cursor-pointer"
              title="Varsayılana Sıfırla"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2 py-1 text-[10px] font-semibold text-slate-200 bg-white/10 hover:bg-white/20 border border-white/15 cursor-pointer flex items-center gap-1 whitespace-nowrap"
            >
              <X className="w-3 h-3" />
              <span>İptal</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="px-3 py-1 text-[10px] font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 border border-amber-300 cursor-pointer flex items-center gap-1 whitespace-nowrap"
            >
              <Check className="w-3 h-3" />
              <span>Kaydet</span>
            </button>
          </div>
        </div>
      </div>

      {/* Subtle Bottom Hint */}
      {!barAtBottom && (
        <div className="fixed bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 bg-black/75 border border-white/15 text-[10px] text-slate-300 pointer-events-none whitespace-nowrap">
          Tuşları sürükleyerek konumlandır · Seçmek için dokun · Boyut ve opaklığı ayarla
        </div>
      )}
    </div>
  );
};
