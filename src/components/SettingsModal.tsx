import React, { useEffect, useRef, useState } from 'react';
import {
  SlidersHorizontal,
  Compass,
  Monitor,
  Volume2,
  Crosshair,
  RotateCcw,
  X,
  Check,
  Move,
} from 'lucide-react';
import { GameEngine, GyroStatus } from '../game/GameEngine.ts';
import {
  CROSSHAIR_COLORS,
  GRAPHICS_PRESETS,
  GameSettings,
  GraphicsQuality,
  TOUCH_LAYOUT_PRESETS,
  TouchLayoutPresetId,
  createDefaultSettings,
  createDefaultTouchLayout,
} from '../shared/settings.ts';

export type SettingsTab = 'controls' | 'layout' | 'gyro' | 'graphics' | 'audio' | 'crosshair';

interface SettingsModalProps {
  settings: GameSettings;
  engineRef: React.MutableRefObject<GameEngine | null>;
  initialTab?: SettingsTab;
  gyroStatus: GyroStatus;
  onChange: (patch: Partial<GameSettings>) => void;
  onReplaceAll: (next: GameSettings) => void;
  onOpenHudEditor: () => void;
  onClose: () => void;
}

const TABS: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'controls', label: 'Kontroller', icon: SlidersHorizontal },
  { id: 'layout', label: 'Tuş Düzeni', icon: Move },
  { id: 'gyro', label: 'Jiroskop', icon: Compass },
  { id: 'graphics', label: 'Grafik', icon: Monitor },
  { id: 'audio', label: 'Ses', icon: Volume2 },
  { id: 'crosshair', label: 'Nişangâh', icon: Crosshair },
];

const QUALITY_LABELS: { id: GraphicsQuality; label: string }[] = [
  { id: 'low', label: 'Düşük' },
  { id: 'medium', label: 'Orta' },
  { id: 'high', label: 'Yüksek' },
  { id: 'ultra', label: 'Ultra' },
];

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono-num text-white font-medium">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-red-500 h-1.5 cursor-pointer"
      />
    </div>
  );
}

function ToggleRow({
  label,
  sublabel,
  checked,
  onToggle,
}: {
  label: string;
  sublabel?: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex items-center justify-between gap-2 px-2.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-left cursor-pointer"
    >
      <div className="min-w-0">
        <div className="text-xs text-slate-200 font-medium leading-tight">{label}</div>
        {sublabel && <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{sublabel}</div>}
      </div>
      <span
        className={`shrink-0 w-9 h-5 p-0.5 flex items-center transition-colors border ${
          checked ? 'bg-emerald-500/85 border-emerald-300 justify-end' : 'bg-slate-800 border-white/20 justify-start'
        }`}
      >
        <span className="w-3.5 h-3.5 bg-white block" />
      </span>
    </button>
  );
}

function gyroStatusLabel(status: GyroStatus): { text: string; color: string } {
  switch (status) {
    case 'active':
      return { text: 'Aktif · Sensör okunuyor', color: 'text-emerald-400' };
    case 'listening':
      return { text: 'Dinleniyor · Cihazı hafifçe oynat', color: 'text-amber-300' };
    case 'needs_permission':
      return { text: 'İzin gerekiyor (iOS)', color: 'text-amber-300' };
    case 'denied':
      return { text: 'Sensör izni reddedildi', color: 'text-red-400' };
    case 'unsupported':
      return { text: 'Bu cihazda jiroskop bulunamadı', color: 'text-slate-400' };
    default:
      return { text: 'Kapalı', color: 'text-slate-400' };
  }
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  engineRef,
  initialTab = 'controls',
  gyroStatus,
  onChange,
  onReplaceAll,
  onOpenHudEditor,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [calibrating, setCalibrating] = useState(false);
  const [gyroSourceText, setGyroSourceText] = useState<string>('');
  const [liveStatus, setLiveStatus] = useState<GyroStatus>(gyroStatus);
  const [hasSignal, setHasSignal] = useState(false);
  const [showNoSignalHint, setShowNoSignalHint] = useState(false);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const targetBoxRef = useRef<HTMLDivElement | null>(null);
  const rateTextRef = useRef<HTMLSpanElement | null>(null);
  const metaTextRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    setLiveStatus(gyroStatus);
  }, [gyroStatus]);

  // Show troubleshooting hint only if listening with zero sensor events for ~1.5s
  useEffect(() => {
    if (tab !== 'gyro' || !settings.gyroEnabled || liveStatus !== 'listening' || hasSignal) {
      setShowNoSignalHint(false);
      return;
    }
    const timer = setTimeout(() => setShowNoSignalHint(true), 1500);
    return () => clearTimeout(timer);
  }, [tab, settings.gyroEnabled, liveStatus, hasSignal]);

  // Direct DOM animation for smooth zero-overhead live gyroscope aim-test target
  useEffect(() => {
    if (tab !== 'gyro') return;
    let raf = 0;
    const loop = () => {
      const t = engineRef.current?.getGyroTelemetry();
      if (t) {
        setLiveStatus((prev) => (prev === t.status ? prev : t.status));
        setHasSignal((prev) => (prev === t.hasSignal ? prev : t.hasSignal));
        const src =
          t.source === 'motion'
            ? 'Oyuncu Uzayı 3D'
            : t.source === 'orientation'
              ? 'Yönelim Kuaterniyon'
              : '';
        setGyroSourceText((prev) => (prev === src ? prev : src));
        if (dotRef.current && targetBoxRef.current) {
          const halfW = Math.max(24, targetBoxRef.current.clientWidth * 0.5 - 10);
          const halfH = Math.max(18, targetBoxRef.current.clientHeight * 0.5 - 10);
          const px = t.testX * halfW;
          const py = t.testY * halfH;
          dotRef.current.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
        }
        if (rateTextRef.current) {
          rateTextRef.current.textContent = `Sağ/Sol ${t.rawX.toFixed(1)}°/s · Yuk/Aş ${(-t.rawY).toFixed(1)}°/s`;
        }
        if (metaTextRef.current) {
          const orientLabel = t.screenAngle === 90 || t.screenAngle === 270 ? 'Yatay' : 'Dikey';
          metaTextRef.current.textContent = `${t.hz > 0 ? `${t.hz} Hz` : '— Hz'} · ${orientLabel} ${t.screenAngle}°`;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [tab, engineRef]);

  const handleToggleGyro = async () => {
    if (!settings.gyroEnabled) {
      onChange({ gyroEnabled: true });
      const engine = engineRef.current;
      if (engine) {
        await engine.requestGyroPermission();
        const t = engine.getGyroTelemetry();
        setLiveStatus(t.status);
        setHasSignal(t.hasSignal);
      }
    } else {
      onChange({ gyroEnabled: false });
      setLiveStatus('off');
      setHasSignal(false);
    }
  };

  const handleRequestGyro = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!settings.gyroEnabled) onChange({ gyroEnabled: true });
    await engine.requestGyroPermission();
    const t = engine.getGyroTelemetry();
    setLiveStatus(t.status);
    setHasSignal(t.hasSignal);
  };

  const handleCalibrate = () => {
    setCalibrating(true);
    engineRef.current?.recalibrateGyro();
    setTimeout(() => setCalibrating(false), 500);
  };

  const handleRecenter = () => {
    engineRef.current?.resetGyroTest();
  };

  const handlePreset = (q: GraphicsQuality) => {
    onChange({
      graphicsQuality: q,
      ...GRAPHICS_PRESETS[q],
    });
  };

  const handleReset = () => {
    const defaults = createDefaultSettings();
    onReplaceAll(defaults);
  };

  const st = gyroStatusLabel(liveStatus);
  const previewOutline = settings.crosshairOutline ? '0 0 0 1px rgba(0,0,0,0.85)' : 'none';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-2.5 sm:p-4 pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="fps-panel w-full max-w-[680px] max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-red-400" />
            <h3 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">
              Detaylı Ayarlar
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-1 px-3 py-2 border-b border-white/10 overflow-x-auto shrink-0">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                  active
                    ? 'bg-red-600/25 border-red-500 text-white'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto fps-scroll p-3.5 sm:p-4">
          {/* CONTROLS TAB */}
          {tab === 'controls' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-3">
                <SliderRow
                  label="Fare Hassasiyeti"
                  value={settings.sensitivity}
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  display={settings.sensitivity.toFixed(2)}
                  onChange={(v) => onChange({ sensitivity: v })}
                />
                <SliderRow
                  label="Dokunmatik Hassasiyet"
                  value={settings.touchSensitivity}
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  display={settings.touchSensitivity.toFixed(2)}
                  onChange={(v) => onChange({ touchSensitivity: v })}
                />
                <SliderRow
                  label="Nişan (ADS) Çarpanı"
                  value={settings.adsSensMult}
                  min={0.2}
                  max={1.5}
                  step={0.05}
                  display={`${Math.round(settings.adsSensMult * 100)}%`}
                  onChange={(v) => onChange({ adsSensMult: v })}
                />
                <SliderRow
                  label="Dürbün (4X / 8X) Çarpanı"
                  value={settings.scopeSensMult}
                  min={0.15}
                  max={1.2}
                  step={0.05}
                  display={`${Math.round(settings.scopeSensMult * 100)}%`}
                  onChange={(v) => onChange({ scopeSensMult: v })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <ToggleRow
                  label="Dokunmatik Kontroller"
                  sublabel="Mobil sanal joystick ve tuşlar"
                  checked={settings.touchControls}
                  onToggle={() => onChange({ touchControls: !settings.touchControls })}
                />
                <ToggleRow
                  label="Dikey Ekseni Ters Çevir"
                  sublabel="Yukarı/aşağı bakışı ters çevirir"
                  checked={settings.invertY}
                  onToggle={() => onChange({ invertY: !settings.invertY })}
                />
                <ToggleRow
                  label="Otomatik Koşu"
                  sublabel="Joystick tamamen ileri itilince koş"
                  checked={settings.autoSprint}
                  onToggle={() => onChange({ autoSprint: !settings.autoSprint })}
                />
                <ToggleRow
                  label="FPS Göstergesi"
                  sublabel="Sol üstte canlı kare hızını göster"
                  checked={settings.showFps}
                  onToggle={() => onChange({ showFps: !settings.showFps })}
                />
                <button
                  type="button"
                  onClick={onOpenHudEditor}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 text-xs font-semibold cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Move className="w-3.5 h-3.5" />
                    <span>Tuşları Özelleştir (Sürükle-Bırak)</span>
                  </span>
                  <span>→</span>
                </button>
              </div>
            </div>
          )}

          {/* BUTTON LAYOUT CUSTOMIZATION TAB */}
          {tab === 'layout' && (
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-500/10 border border-amber-400/35 p-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-white">Görsel Tuş Özelleştirme</span>
                  <span className="text-xs text-slate-300">
                    Tüm dokunmatik tuşları sürükleyerek taşı, boyutlandır, saydamlığını değiştir veya gizle.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenHudEditor}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-base font-bold tracking-wide cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5"
                >
                  <Move className="w-4 h-4" />
                  <span>Düzenleyiciyi Aç</span>
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-slate-300">Hazır Tuş Düzenleri</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['default', 'claw3', 'claw4', 'lefty'] as TouchLayoutPresetId[]).map((pid) => {
                    const p = TOUCH_LAYOUT_PRESETS[pid];
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => onChange({ touchLayout: p.build() })}
                        className="p-2.5 text-left bg-white/5 hover:bg-white/10 border border-white/15 hover:border-amber-400/60 cursor-pointer flex flex-col gap-0.5"
                      >
                        <span className="font-display text-base font-bold text-white leading-tight">{p.label}</span>
                        <span className="text-[10px] text-slate-400 leading-snug">{p.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ToggleRow
                  label="Sol Claw Ateş Tuşu"
                  sublabel="Üst sol ekstra ateş düğmesi"
                  checked={settings.touchLayout.fireLeft.visible}
                  onToggle={() =>
                    onChange({
                      touchLayout: {
                        ...settings.touchLayout,
                        fireLeft: { ...settings.touchLayout.fireLeft, visible: !settings.touchLayout.fireLeft.visible },
                      },
                    })
                  }
                />
                <ToggleRow
                  label="Silah Çubuğu"
                  sublabel="Hızlı silah değiştirme şeridi"
                  checked={settings.touchLayout.weaponStrip.visible}
                  onToggle={() =>
                    onChange({
                      touchLayout: {
                        ...settings.touchLayout,
                        weaponStrip: {
                          ...settings.touchLayout.weaponStrip,
                          visible: !settings.touchLayout.weaponStrip.visible,
                        },
                      },
                    })
                  }
                />
                <ToggleRow
                  label="Bomba Tuşu"
                  sublabel="Hızlı el bombası atma düğmesi"
                  checked={settings.touchLayout.grenade.visible}
                  onToggle={() =>
                    onChange({
                      touchLayout: {
                        ...settings.touchLayout,
                        grenade: { ...settings.touchLayout.grenade, visible: !settings.touchLayout.grenade.visible },
                      },
                    })
                  }
                />
                <button
                  type="button"
                  onClick={() => onChange({ touchLayout: createDefaultTouchLayout() })}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Tuş Düzenini Sıfırla</span>
                </button>
              </div>
            </div>
          )}

          {/* GYROSCOPE TAB */}
          {tab === 'gyro' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-2.5">
                <ToggleRow
                  label="Jiroskop Nişanı"
                  sublabel="Her tutuş açısında 3D eksen hizalamalı nişan"
                  checked={settings.gyroEnabled}
                  onToggle={() => void handleToggleGyro()}
                />

                {/* Mode selector */}
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-slate-300">Çalışma Modu</span>
                  <div className="grid grid-cols-2 bg-white/5 border border-white/10 p-0.5">
                    <button
                      type="button"
                      onClick={() => onChange({ gyroMode: 'always' })}
                      className={`py-1.5 text-xs font-semibold cursor-pointer ${
                        settings.gyroMode === 'always' ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Her Zaman
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange({ gyroMode: 'ads' })}
                      className={`py-1.5 text-xs font-semibold cursor-pointer ${
                        settings.gyroMode === 'ads' ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Sadece Nişanda
                    </button>
                  </div>
                </div>

                {/* Live Aim Test Target & Telemetry */}
                <div className="bg-black/45 border border-white/10 p-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`font-medium truncate ${st.color}`}>{st.text}</span>
                    {gyroSourceText && (
                      <span className="text-[10px] text-slate-400 shrink-0">{gyroSourceText}</span>
                    )}
                  </div>
                  <div
                    ref={targetBoxRef}
                    className="relative h-24 bg-[#10161f] border border-white/15 flex items-center justify-center overflow-hidden"
                  >
                    <div className="absolute inset-x-0 top-1/2 h-[1px] bg-white/10" />
                    <div className="absolute inset-y-0 left-1/2 w-[1px] bg-white/10" />
                    <div className="absolute w-10 h-10 rounded-full border border-white/15" />
                    <div className="absolute w-4 h-4 rounded-full border border-emerald-400/35" />
                    <span className="absolute top-1 left-1.5 text-[9px] text-slate-400 tracking-wide">
                      Cihazı eğerek test et
                    </span>
                    <span
                      ref={metaTextRef}
                      className="absolute top-1 right-1.5 text-[9px] text-slate-400 font-mono-num"
                    >
                      — Hz · 0°
                    </span>
                    <div
                      ref={dotRef}
                      className={`relative w-3.5 h-3.5 flex items-center justify-center pointer-events-none ${
                        liveStatus === 'active' ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      <span className="absolute w-3.5 h-[2px] bg-current" />
                      <span className="absolute h-3.5 w-[2px] bg-current" />
                      <span className="w-1.5 h-1.5 rounded-full bg-white border border-black/80" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 text-[10px] text-slate-400 font-mono-num">
                    <span ref={rateTextRef} className="truncate">X 0.0°/s · Y 0.0°/s</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {(liveStatus === 'needs_permission' || liveStatus === 'denied') && (
                        <button
                          type="button"
                          onClick={() => void handleRequestGyro()}
                          className="px-2 py-1 text-[10px] font-sans font-semibold bg-amber-500/20 border border-amber-400 text-amber-200 cursor-pointer"
                        >
                          İzin Ver
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleRecenter}
                        disabled={!settings.gyroEnabled}
                        className="px-2 py-1 text-[10px] font-sans font-semibold bg-white/10 hover:bg-white/20 disabled:opacity-40 border border-white/15 text-slate-200 cursor-pointer"
                      >
                        Ortala
                      </button>
                      <button
                        type="button"
                        onClick={handleCalibrate}
                        disabled={!settings.gyroEnabled}
                        className="px-2 py-1 text-[10px] font-sans font-semibold bg-white/10 hover:bg-white/20 disabled:opacity-40 border border-white/15 text-slate-100 cursor-pointer flex items-center gap-1"
                      >
                        {calibrating ? <Check className="w-3 h-3 text-emerald-400" /> : null}
                        <span>{calibrating ? 'Sıfırlandı' : 'Kalibre Et'}</span>
                      </button>
                    </div>
                  </div>
                  {showNoSignalHint && (
                    <div className="text-[10px] leading-snug text-amber-200 bg-amber-500/10 border border-amber-400/30 px-2 py-1.5">
                      Sensör verisi gelmiyor. Sayfanın HTTPS üzerinde olduğundan, tarayıcıda hareket sensörü izninin açık olduğundan ve gömülü önizleme yerine tam sayfada açıldığından emin olun.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <SliderRow
                  label="Genel Jiroskop Hassasiyeti"
                  value={settings.gyroSens}
                  min={0.2}
                  max={5.0}
                  step={0.05}
                  display={settings.gyroSens.toFixed(2)}
                  onChange={(v) => onChange({ gyroSens: v })}
                />
                <SliderRow
                  label="Dikey (Y) Eksen Oranı"
                  value={settings.gyroPitchMult}
                  min={0.3}
                  max={1.8}
                  step={0.05}
                  display={`${Math.round(settings.gyroPitchMult * 100)}%`}
                  onChange={(v) => onChange({ gyroPitchMult: v })}
                />
                <SliderRow
                  label="Nişan (ADS) Jiroskop Çarpanı"
                  value={settings.gyroAdsMult}
                  min={0.2}
                  max={1.5}
                  step={0.05}
                  display={`${Math.round(settings.gyroAdsMult * 100)}%`}
                  onChange={(v) => onChange({ gyroAdsMult: v })}
                />
                <SliderRow
                  label="Yumuşatma"
                  value={settings.gyroSmoothing}
                  min={0}
                  max={0.85}
                  step={0.05}
                  display={`${Math.round(settings.gyroSmoothing * 100)}%`}
                  onChange={(v) => onChange({ gyroSmoothing: v })}
                />
                <SliderRow
                  label="Ölü Bölge"
                  value={settings.gyroDeadzone}
                  min={0}
                  max={2.5}
                  step={0.02}
                  display={`${settings.gyroDeadzone.toFixed(2)}°/s`}
                  onChange={(v) => onChange({ gyroDeadzone: v })}
                />
                <div className="grid grid-cols-1 gap-1.5 pt-0.5">
                  <ToggleRow
                    label="Yatay Ekseni Ters Çevir (X)"
                    sublabel="Sağa/sola dönüş yönünü değiştir"
                    checked={settings.gyroInvertX}
                    onToggle={() => onChange({ gyroInvertX: !settings.gyroInvertX })}
                  />
                  <ToggleRow
                    label="Dikey Ekseni Ters Çevir (Y)"
                    sublabel="Yukarı/aşağı eğim yönünü değiştir"
                    checked={settings.gyroInvertY}
                    onToggle={() => onChange({ gyroInvertY: !settings.gyroInvertY })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* GRAPHICS TAB */}
          {tab === 'graphics' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-slate-300">Kalite Ön Ayarı</span>
                  <div className="grid grid-cols-4 gap-1">
                    {QUALITY_LABELS.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handlePreset(q.id)}
                        className={`py-1.5 text-xs font-semibold border cursor-pointer ${
                          settings.graphicsQuality === q.id
                            ? 'bg-red-600/25 border-red-500 text-white'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
                <SliderRow
                  label="Çözünürlük Ölçeği"
                  value={settings.resolutionScale}
                  min={0.5}
                  max={1.0}
                  step={0.05}
                  display={`${Math.round(settings.resolutionScale * 100)}%`}
                  onChange={(v) => onChange({ resolutionScale: v })}
                />
                <SliderRow
                  label="Görüş Açısı (FOV)"
                  value={settings.fov}
                  min={60}
                  max={100}
                  step={1}
                  display={`${settings.fov}°`}
                  onChange={(v) => onChange({ fov: v })}
                />
                <SliderRow
                  label="Parlaklık / Pozlama"
                  value={settings.exposureOffset}
                  min={-0.3}
                  max={0.4}
                  step={0.05}
                  display={`${settings.exposureOffset >= 0 ? '+' : ''}${settings.exposureOffset.toFixed(2)}`}
                  onChange={(v) => onChange({ exposureOffset: v })}
                />
              </div>

              <div className="flex flex-col gap-2">
                <ToggleRow
                  label="Gerçek Zamanlı Gölgeler"
                  sublabel="Kapatmak mobilde FPS artırır"
                  checked={settings.shadows}
                  onToggle={() => onChange({ shadows: !settings.shadows })}
                />
                <ToggleRow
                  label="Ortam Parçacıkları"
                  sublabel="Toz ve kar atmosfer efektleri"
                  checked={settings.ambientParticles}
                  onToggle={() => onChange({ ambientParticles: !settings.ambientParticles })}
                />
                <ToggleRow
                  label="Yürüme Sallantısı"
                  sublabel="Koşarken kamera ve silah hareketi"
                  checked={settings.headBob}
                  onToggle={() => onChange({ headBob: !settings.headBob })}
                />
                <ToggleRow
                  label="CS2 Netlik ve HDR Parlama"
                  sublabel="Source 2 renk, keskinlik ve yumuşak bloom"
                  checked={settings.cs2PostFx}
                  onToggle={() => onChange({ cs2PostFx: !settings.cs2PostFx })}
                />
                <ToggleRow
                  label="Ekran Sarsıntısı"
                  sublabel="Ateş, hasar ve patlama sarsıntısı"
                  checked={settings.screenShake}
                  onToggle={() => onChange({ screenShake: !settings.screenShake })}
                />
              </div>
            </div>
          )}

          {/* AUDIO TAB */}
          {tab === 'audio' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-3">
                <SliderRow
                  label="Ana Ses Düzeyi"
                  value={settings.masterVolume}
                  min={0}
                  max={1}
                  step={0.05}
                  display={`${Math.round(settings.masterVolume * 100)}%`}
                  onChange={(v) => onChange({ masterVolume: v })}
                />
                <SliderRow
                  label="Silah ve Patlamalar"
                  value={settings.sfxVolume}
                  min={0}
                  max={1}
                  step={0.05}
                  display={`${Math.round(settings.sfxVolume * 100)}%`}
                  onChange={(v) => onChange({ sfxVolume: v })}
                />
              </div>
              <div className="flex flex-col gap-3">
                <SliderRow
                  label="Ayak Sesleri"
                  value={settings.footstepVolume}
                  min={0}
                  max={1}
                  step={0.05}
                  display={`${Math.round(settings.footstepVolume * 100)}%`}
                  onChange={(v) => onChange({ footstepVolume: v })}
                />
                <SliderRow
                  label="Vuruş Onay Sesi"
                  value={settings.hitmarkerVolume}
                  min={0}
                  max={1}
                  step={0.05}
                  display={`${Math.round(settings.hitmarkerVolume * 100)}%`}
                  onChange={(v) => onChange({ hitmarkerVolume: v })}
                />
                <ToggleRow
                  label="Tüm Sesleri Sustur"
                  checked={settings.muted}
                  onToggle={() => onChange({ muted: !settings.muted })}
                />
              </div>
            </div>
          )}

          {/* CROSSHAIR TAB */}
          {tab === 'crosshair' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-2.5">
                {/* Live Crosshair Preview */}
                <div className="relative h-24 bg-[#1c232d] border border-white/15 flex items-center justify-center overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-b from-slate-700/35 via-slate-600/20 to-slate-900/50" />
                  <div className="relative flex items-center justify-center" style={{ opacity: settings.crosshairOpacity }}>
                    {settings.crosshairDot && (
                      <div
                        style={{
                          width: Math.max(2, settings.crosshairThickness),
                          height: Math.max(2, settings.crosshairThickness),
                          background: settings.crosshairColor,
                          boxShadow: previewOutline,
                        }}
                      />
                    )}
                    <div
                      className="absolute"
                      style={{
                        right: settings.crosshairGap,
                        width: settings.crosshairSize,
                        height: settings.crosshairThickness,
                        background: settings.crosshairColor,
                        boxShadow: previewOutline,
                      }}
                    />
                    <div
                      className="absolute"
                      style={{
                        left: settings.crosshairGap,
                        width: settings.crosshairSize,
                        height: settings.crosshairThickness,
                        background: settings.crosshairColor,
                        boxShadow: previewOutline,
                      }}
                    />
                    <div
                      className="absolute"
                      style={{
                        bottom: settings.crosshairGap,
                        width: settings.crosshairThickness,
                        height: settings.crosshairSize,
                        background: settings.crosshairColor,
                        boxShadow: previewOutline,
                      }}
                    />
                    <div
                      className="absolute"
                      style={{
                        top: settings.crosshairGap,
                        width: settings.crosshairThickness,
                        height: settings.crosshairSize,
                        background: settings.crosshairColor,
                        boxShadow: previewOutline,
                      }}
                    />
                  </div>
                </div>

                {/* Color swatches */}
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-slate-300">Renk</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {CROSSHAIR_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => onChange({ crosshairColor: c.value })}
                        title={c.label}
                        className={`w-7 h-7 border cursor-pointer ${
                          settings.crosshairColor === c.value
                            ? 'border-white scale-110'
                            : 'border-white/25 hover:border-white/60'
                        }`}
                        style={{ background: c.value }}
                        aria-label={c.label}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  <ToggleRow
                    label="Merkez Nokta"
                    checked={settings.crosshairDot}
                    onToggle={() => onChange({ crosshairDot: !settings.crosshairDot })}
                  />
                  <ToggleRow
                    label="Koyu Dış Çizgi"
                    checked={settings.crosshairOutline}
                    onToggle={() => onChange({ crosshairOutline: !settings.crosshairOutline })}
                  />
                  <ToggleRow
                    label="Dinamik Genişleme"
                    sublabel="Hareket ve ateşte açılır"
                    checked={settings.crosshairDynamic}
                    onToggle={() => onChange({ crosshairDynamic: !settings.crosshairDynamic })}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <SliderRow
                  label="Çizgi Uzunluğu"
                  value={settings.crosshairSize}
                  min={4}
                  max={18}
                  step={1}
                  display={`${settings.crosshairSize} px`}
                  onChange={(v) => onChange({ crosshairSize: v })}
                />
                <SliderRow
                  label="Kalınlık"
                  value={settings.crosshairThickness}
                  min={1}
                  max={4}
                  step={1}
                  display={`${settings.crosshairThickness} px`}
                  onChange={(v) => onChange({ crosshairThickness: v })}
                />
                <SliderRow
                  label="Merkez Boşluğu"
                  value={settings.crosshairGap}
                  min={2}
                  max={14}
                  step={1}
                  display={`${settings.crosshairGap} px`}
                  onChange={(v) => onChange({ crosshairGap: v })}
                />
                <SliderRow
                  label="Opaklık"
                  value={settings.crosshairOpacity}
                  min={0.3}
                  max={1.0}
                  step={0.05}
                  display={`${Math.round(settings.crosshairOpacity * 100)}%`}
                  onChange={(v) => onChange({ crosshairOpacity: v })}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-white/10 shrink-0 gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Varsayılana Dön</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 text-xs font-display text-base font-bold bg-red-600 hover:bg-red-500 text-white cursor-pointer"
          >
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
};
