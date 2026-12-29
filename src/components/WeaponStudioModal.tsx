import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Flame,
  Hand,
  Layers,
  Palette,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { WeaponCategoryKey, WeaponId } from '../shared/types.ts';
import { WEAPONS, WEAPON_CATEGORIES, WEAPON_ORDER } from '../shared/weapons.ts';
import {
  ALL_SKINS,
  PATTERN_LABELS,
  SKIN_RARITIES,
  getSkinSwatchCss,
  WeaponSkinDef,
  equipSkin,
  getEquippedSkins,
  getPlayerInventory,
} from '../shared/skins.ts';
import {
  GRIP_OPTIONS,
  MAGAZINE_OPTIONS,
  MUZZLE_OPTIONS,
  OPTIC_OPTIONS,
  WEAPON_FINISHES,
  WEAPON_WEARS,
  WeaponCustomization,
  getWeaponCustomization,
  notifyWeaponCustomization,
  resetWeaponCustomization,
  saveWeaponCustomization,
} from '../shared/weaponCustomization.ts';
import { WeaponViewModel, buildWeaponModel } from '../game/models.ts';
import { setWeaponTextureAnisotropy } from '../game/weaponTextures.ts';
import { soundEngine } from '../game/audio.ts';

interface WeaponStudioModalProps {
  initialWeapon: WeaponId;
  onClose: () => void;
  onSelectWeapon?: (w: WeaponId) => void;
}

type StudioTab = 'weapons' | 'skins' | 'finish' | 'attachments';

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const r = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
      return /swiftshader|llvmpipe|software|mesa offscreen|angle.*swiftshader/.test(r);
    }
  } catch {
    // ignore
  }
  return false;
}

export const WeaponStudioModal: React.FC<WeaponStudioModalProps> = ({
  initialWeapon,
  onClose,
  onSelectWeapon,
}) => {
  const [weaponId, setWeaponId] = useState<WeaponId>(initialWeapon);
  const [catFilter, setCatFilter] = useState<WeaponCategoryKey | 'all'>('all');
  const [tab, setTab] = useState<StudioTab>('attachments');
  const [dockOpen, setDockOpen] = useState(true);
  const [showHands, setShowHands] = useState(false);

  const [custom, setCustom] = useState<WeaponCustomization>(() => getWeaponCustomization(initialWeapon));
  const [equippedMap, setEquippedMap] = useState<Record<string, string>>(() => getEquippedSkins());
  const [inventory] = useState<string[]>(() => getPlayerInventory());

  const mountRef = useRef<HTMLDivElement | null>(null);
  const vmRef = useRef<WeaponViewModel | null>(null);
  const weaponGroupRef = useRef<THREE.Group | null>(null);
  const flashLightRef = useRef<THREE.PointLight | null>(null);

  // Orbit & animation state kept in refs for zero React re-renders per frame
  const stateRef = useRef({
    yaw: -0.68,
    pitch: 0.14,
    dist: 1.05,
    targetYaw: -0.68,
    targetPitch: 0.14,
    targetDist: 1.05,
    dragging: false,
    lastX: 0,
    lastY: 0,
    autoInspect: 0,
    recoilZ: 0,
    recoilRot: 0,
    boltKick: 0,
    flashTimer: 0,
    reloadTimer: 0,
    reloadDur: 1.4,
    pinchDist: 0,
  });

  const activeSkin: WeaponSkinDef | null = useMemo(() => {
    const sid = equippedMap[weaponId];
    if (!sid) return null;
    return ALL_SKINS.find((s) => s.id === sid && s.weaponId === weaponId) ?? null;
  }, [equippedMap, weaponId]);

  const weaponSkins = useMemo(() => ALL_SKINS.filter((s) => s.weaponId === weaponId), [weaponId]);
  const filteredWeapons = useMemo(
    () =>
      catFilter === 'all'
        ? WEAPON_ORDER
        : WEAPON_ORDER.filter((id) => WEAPONS[id].categoryKey === catFilter),
    [catFilter]
  );

  // Initialize Three.js Studio scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1118);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.05, 30);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const isSoftware = detectSoftwareGl(renderer.getContext());
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftware ? 1 : 2));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    setWeaponTextureAnisotropy(renderer.capabilities.getMaxAnisotropy());

    // Crisp RoomEnvironment PMREM reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Three-point studio lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.95);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.3);
    keyLight.position.set(2.4, 3.2, 2.6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.45);
    rimLight.position.set(-2.6, 1.6, -2.2);
    scene.add(rimLight);
    const underFill = new THREE.DirectionalLight(0xfbbf24, 0.45);
    underFill.position.set(0.2, -1.6, 1.2);
    scene.add(underFill);

    const muzzleFlashLight = new THREE.PointLight(0xffcf7a, 0, 4, 2);
    scene.add(muzzleFlashLight);
    flashLightRef.current = muzzleFlashLight;

    // Subtle grounded studio turntable ring & dark stage
    const stageGeo = new THREE.CylinderGeometry(1.15, 1.22, 0.05, 48);
    const stageMat = new THREE.MeshStandardMaterial({
      color: 0x111824,
      roughness: 0.58,
      metalness: 0.62,
    });
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.position.set(0, -0.34, 0);
    scene.add(stage);

    const ringGeo = new THREE.TorusGeometry(0.92, 0.008, 8, 64);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.42 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, -0.312, 0);
    scene.add(ring);

    const weaponGroup = new THREE.Group();
    scene.add(weaponGroup);
    weaponGroupRef.current = weaponGroup;

    // Pointer/touch orbit + zoom handlers
    const dom = renderer.domElement;
    dom.style.touchAction = 'none';

    const onPointerDown = (e: PointerEvent) => {
      stateRef.current.dragging = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      dom.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return;
      const dx = e.clientX - stateRef.current.lastX;
      const dy = e.clientY - stateRef.current.lastY;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      stateRef.current.targetYaw -= dx * 0.0085;
      stateRef.current.targetPitch = Math.max(-0.65, Math.min(0.75, stateRef.current.targetPitch + dy * 0.0065));
      stateRef.current.autoInspect = 0;
    };
    const onPointerUp = (e: PointerEvent) => {
      stateRef.current.dragging = false;
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stateRef.current.targetDist = Math.max(0.55, Math.min(1.85, stateRef.current.targetDist + e.deltaY * 0.0008));
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const d = Math.hypot(dx, dy);
        if (stateRef.current.pinchDist > 0) {
          const delta = stateRef.current.pinchDist - d;
          stateRef.current.targetDist = Math.max(0.55, Math.min(1.85, stateRef.current.targetDist + delta * 0.003));
        }
        stateRef.current.pinchDist = d;
      }
    };
    const onTouchEnd = () => {
      stateRef.current.pinchDist = 0;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('touchmove', onTouchMove, { passive: true });
    dom.addEventListener('touchend', onTouchEnd, { passive: true });

    const onResize = () => {
      if (!container) return;
      const nw = Math.max(1, container.clientWidth);
      const nh = Math.max(1, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let frameId = 0;
    let lastT = performance.now();
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;

    const scheduleNext = () => {
      if (disposed) return;
      if (isSoftware) {
        frameId = window.setTimeout(() => requestAnimationFrame(render), 20);
      } else {
        frameId = requestAnimationFrame(render);
      }
    };

    const render = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      const st = stateRef.current;

      if (st.autoInspect > 0) {
        st.autoInspect = Math.max(0, st.autoInspect - dt);
        st.targetYaw += dt * 1.35;
        st.targetPitch = 0.14 + Math.sin(now * 0.002) * 0.08;
      }

      st.yaw = THREE.MathUtils.damp(st.yaw, st.targetYaw, 9, dt);
      st.pitch = THREE.MathUtils.damp(st.pitch, st.targetPitch, 9, dt);
      st.dist = THREE.MathUtils.damp(st.dist, st.targetDist, 9, dt);

      st.recoilZ = THREE.MathUtils.damp(st.recoilZ, 0, 14, dt);
      st.recoilRot = THREE.MathUtils.damp(st.recoilRot, 0, 14, dt);
      st.boltKick = THREE.MathUtils.damp(st.boltKick, 0, 18, dt);

      if (st.flashTimer > 0) {
        st.flashTimer -= dt;
        if (st.flashTimer <= 0) {
          muzzleFlashLight.intensity = 0;
          if (vmRef.current) vmRef.current.flashMesh.visible = false;
        }
      }

      // Reload animation inside Studio
      let magOffsetY = 0;
      let magRotX = 0;
      let boltPull = 0;
      let reloadTiltZ = 0;
      if (st.reloadTimer > 0) {
        st.reloadTimer = Math.max(0, st.reloadTimer - dt);
        const p = 1 - st.reloadTimer / Math.max(0.1, st.reloadDur);
        if (p < 0.25) {
          reloadTiltZ = (p / 0.25) * 0.28;
        } else if (p < 0.55) {
          const k = (p - 0.25) / 0.3;
          reloadTiltZ = 0.28;
          magOffsetY = -0.28 * k;
          magRotX = 0.24 * k;
        } else if (p < 0.8) {
          const k = (p - 0.55) / 0.25;
          reloadTiltZ = 0.28 * (1 - k * 0.4);
          magOffsetY = -0.28 * (1 - k);
          magRotX = 0.24 * (1 - k);
        } else {
          const k = (p - 0.8) / 0.2;
          reloadTiltZ = 0.17 * (1 - k);
          boltPull = Math.sin(k * Math.PI) * 0.07;
        }
      }

      const vm = vmRef.current;
      if (vm) {
        vm.magMesh.position.y = magOffsetY;
        vm.magMesh.rotation.x = magRotX;
        if (vm.boltMesh) {
          vm.boltMesh.position.z = vm.boltRestZ + st.boltKick + boltPull;
        }
      }

      weaponGroup.position.set(0, 0.02 + Math.sin(now * 0.0018) * 0.008, st.recoilZ);
      weaponGroup.rotation.set(st.recoilRot, 0, reloadTiltZ);

      const cx = Math.sin(st.yaw) * Math.cos(st.pitch) * st.dist;
      const cy = Math.sin(st.pitch) * st.dist + 0.04;
      const cz = Math.cos(st.yaw) * Math.cos(st.pitch) * st.dist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(0, 0, -0.06);

      renderer.render(scene, camera);

      if (isSoftware && isWebGL2) {
        try {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) {
            gl.flush();
            gl.deleteSync(sync);
          }
        } catch {
          // ignore
        }
      }
      scheduleNext();
    };
    scheduleNext();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      if (vmRef.current) {
        vmRef.current.dispose();
        vmRef.current = null;
      }
      stageGeo.dispose();
      stageMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (dom.parentElement === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  // Rebuild 3D weapon whenever weaponId, customization, skin, or showHands changes
  useEffect(() => {
    const group = weaponGroupRef.current;
    if (!group) return;
    if (vmRef.current) {
      group.remove(vmRef.current.group);
      vmRef.current.dispose();
      vmRef.current = null;
    }
    const vm = buildWeaponModel(weaponId, showHands, custom, activeSkin);
    // Center bounding box cleanly on turntable pivot
    const box = new THREE.Box3().setFromObject(vm.group);
    const center = new THREE.Vector3();
    box.getCenter(center);
    vm.group.position.set(-center.x, -center.y, -center.z);
    group.add(vm.group);
    vmRef.current = vm;

    // Auto-frame camera distance nicely for weapon length
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.35);
    const ideal = Math.max(0.68, Math.min(1.55, maxDim * 1.18));
    stateRef.current.targetDist = ideal;
  }, [weaponId, custom, activeSkin, showHands]);

  const handleSelectWeapon = (wid: WeaponId) => {
    setWeaponId(wid);
    setCustom(getWeaponCustomization(wid));
    onSelectWeapon?.(wid);
    soundEngine.unlock();
    soundEngine.playEquip(WEAPONS[wid].categoryKey);
  };

  const updateCustom = (patch: Partial<WeaponCustomization>) => {
    const next = { ...custom, ...patch };
    setCustom(next);
    saveWeaponCustomization(weaponId, next);
    soundEngine.unlock();
    soundEngine.playEquip(WEAPONS[weaponId].categoryKey);
  };

  const handleEquipSkin = (skinId: string) => {
    equipSkin(weaponId, skinId);
    setEquippedMap(getEquippedSkins());
    notifyWeaponCustomization(weaponId);
    soundEngine.unlock();
    soundEngine.playEquip(WEAPONS[weaponId].categoryKey);
  };

  const handleReset = () => {
    const def = resetWeaponCustomization(weaponId);
    setCustom(def);
    soundEngine.unlock();
    soundEngine.playEquip(WEAPONS[weaponId].categoryKey);
  };

  const handleTestFire = () => {
    soundEngine.unlock();
    const vm = vmRef.current;
    const isSup = vm ? vm.suppressed : false;
    stateRef.current.recoilZ = 0.085;
    stateRef.current.recoilRot = -0.075;
    stateRef.current.boltKick = 0.062;
    stateRef.current.flashTimer = isSup ? 0.04 : 0.065;
    if (vm) {
      vm.flashMesh.visible = true;
      vm.flashMesh.rotation.z = Math.random() * Math.PI * 2;
      if (flashLightRef.current) {
        const wp = new THREE.Vector3();
        vm.muzzlePoint.getWorldPosition(wp);
        flashLightRef.current.position.copy(wp);
        flashLightRef.current.intensity = isSup ? 2.2 : 8.5;
      }
    }
    soundEngine.playGunshot(weaponId, 1.0, 0, isSup, 0);
  };

  const handleTestReload = () => {
    soundEngine.unlock();
    const durMs = WEAPONS[weaponId].reloadMs;
    stateRef.current.reloadDur = Math.max(0.8, durMs / 1000);
    stateRef.current.reloadTimer = stateRef.current.reloadDur;
    soundEngine.playReload(weaponId, durMs);
  };

  const handleInspect = () => {
    soundEngine.unlock();
    stateRef.current.autoInspect = 2.8;
    soundEngine.playInspect();
  };

  const wDef = WEAPONS[weaponId];

  return (
    <div className="fixed inset-0 z-50 bg-[#07090d] text-white flex flex-col select-none">
      {/* 3D Studio WebGL Viewport — NO backdrop-blur over this layer */}
      <div ref={mountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />

      {/* Top HUD Bar */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-3 sm:px-5 pt-3 pb-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2.5 bg-[#0b0f17]/90 border border-white/10 rounded-lg px-3 py-2">
          <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="leading-tight">
            <div className="text-xs sm:text-sm font-black tracking-wide uppercase text-white">
              {wDef.name}
            </div>
            <div className="text-[10px] text-slate-400 font-semibold uppercase">
              {wDef.category} · Hasar {wDef.damage} · Atış {Math.round(60000 / wDef.fireRateMs)} RPM
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap justify-end">
          <button
            onClick={handleInspect}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold bg-[#0f1622]/90 border border-white/10 hover:border-amber-400/60 text-slate-100 transition cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">İncele</span>
          </button>
          <button
            onClick={handleTestFire}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold bg-amber-500/90 hover:bg-amber-400 text-black transition cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ateş Et</span>
          </button>
          <button
            onClick={handleTestReload}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold bg-[#0f1622]/90 border border-white/10 hover:border-sky-400/60 text-slate-100 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Şarjör</span>
          </button>
          <button
            onClick={() => setShowHands((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold border transition cursor-pointer ${
              showHands
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                : 'bg-[#0f1622]/90 border-white/10 text-slate-300 hover:text-white'
            }`}
            title="FPS Elleri Göster"
          >
            <Hand className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Eller</span>
          </button>
          <button
            onClick={handleReset}
            className="p-1.5 rounded-md bg-[#0f1622]/90 border border-white/10 hover:border-rose-400/50 text-slate-300 hover:text-rose-300 transition cursor-pointer"
            title="Varsayılana Sıfırla"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold bg-rose-600/90 hover:bg-rose-500 text-white transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Kapat</span>
          </button>
        </div>
      </div>

      {/* Unobstructed Center Hint */}
      <div className="flex-1 pointer-events-none flex items-end justify-center pb-2">
        {!dockOpen && (
          <div className="text-[10px] font-semibold text-slate-400 bg-[#0b0f17]/80 px-2.5 py-1 rounded border border-white/5">
            360° döndürmek için sürükle · Yakınlaştırmak için tekerlek/çimdik
          </div>
        )}
      </div>

      {/* Collapsible Bottom Customization Dock */}
      <div className="relative z-10 px-2 sm:px-4 pb-2 sm:pb-3">
        <div className="max-w-5xl mx-auto bg-[#0b0f17]/95 border border-white/10 rounded-xl overflow-hidden shadow-2xl">
          {/* Dock Header Tabs */}
          <div className="flex items-center justify-between gap-2 px-2 sm:px-3 py-1.5 border-b border-white/10 bg-[#090d14]">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {[
                { id: 'attachments' as StudioTab, label: 'Eklentiler', icon: SlidersHorizontal },
                { id: 'finish' as StudioTab, label: 'Kaplama', icon: Palette },
                { id: 'skins' as StudioTab, label: 'Desen', icon: Sparkles },
                { id: 'weapons' as StudioTab, label: 'Silah', icon: Layers },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setTab(item.id);
                      if (!dockOpen) setDockOpen(true);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-black'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setDockOpen((v) => !v)}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold text-slate-300 hover:bg-white/10 transition shrink-0 cursor-pointer"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Gizle</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Göster</span>
                </>
              )}
            </button>
          </div>

          {dockOpen && (
            <div className="p-2.5 sm:p-3 max-h-[34vh] overflow-y-auto">
              {/* TAB: ATTACHMENTS */}
              {tab === 'attachments' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Nişangah / Dürbün
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {OPTIC_OPTIONS.map((o) => {
                        const active = custom.optic === o.id;
                        return (
                          <button
                            key={o.id}
                            onClick={() => updateCustom({ optic: o.id })}
                            className={`px-2 py-1.5 rounded-md text-left border transition cursor-pointer ${
                              active
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <div className="text-[11px] font-bold leading-tight">{o.label}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Namlu Ucu
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {MUZZLE_OPTIONS.map((o) => {
                        const active = custom.muzzle === o.id;
                        return (
                          <button
                            key={o.id}
                            onClick={() => updateCustom({ muzzle: o.id })}
                            className={`px-2 py-1.5 rounded-md text-left border transition cursor-pointer ${
                              active
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <div className="text-[11px] font-bold leading-tight">{o.label}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Ön Tutamak
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {GRIP_OPTIONS.map((o) => {
                        const active = custom.grip === o.id;
                        return (
                          <button
                            key={o.id}
                            onClick={() => updateCustom({ grip: o.id })}
                            className={`px-2 py-1.5 rounded-md text-left border transition cursor-pointer ${
                              active
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <div className="text-[11px] font-bold leading-tight">{o.label}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Şarjör Tasarımı
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {MAGAZINE_OPTIONS.map((o) => {
                        const active = custom.magazine === o.id;
                        return (
                          <button
                            key={o.id}
                            onClick={() => updateCustom({ magazine: o.id })}
                            className={`px-2 py-1.5 rounded-md text-left border transition cursor-pointer ${
                              active
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <div className="text-[11px] font-bold leading-tight">{o.label}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: FINISH & WEAR */}
              {tab === 'finish' && (
                <div className="space-y-2.5">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                      Metal & Polimer Kaplama
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
                      {WEAPON_FINISHES.map((f) => {
                        const active = custom.finish === f.id;
                        return (
                          <button
                            key={f.id}
                            onClick={() => updateCustom({ finish: f.id })}
                            className={`flex items-center gap-2 px-2 py-1.5 rounded-md border transition cursor-pointer ${
                              active
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-sm border border-white/20 shrink-0"
                              style={{ backgroundColor: f.swatch }}
                            />
                            <span className="text-[10px] font-bold truncate">{f.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                      Yüzey Aşınma / Çizik Derecesi
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {WEAPON_WEARS.map((w) => {
                        const active = custom.wear === w.id;
                        return (
                          <button
                            key={w.id}
                            onClick={() => updateCustom({ wear: w.id })}
                            className={`px-2.5 py-1.5 rounded-md border text-[11px] font-bold transition cursor-pointer ${
                              active
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {w.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: SKINS */}
              {tab === 'skins' && (
                <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
                  <button
                    onClick={() => handleEquipSkin('')}
                    className={`shrink-0 w-36 p-2 rounded-lg border text-left transition cursor-pointer ${
                      !activeSkin
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="h-8 rounded mb-1.5 bg-gradient-to-r from-slate-700 via-slate-600 to-slate-800 border border-white/10" />
                    <div className="text-[11px] font-bold">Fabrika</div>
                    <div className="text-[9px] text-slate-400">Standart doku</div>
                  </button>

                  {weaponSkins.map((skin) => {
                    const owned = inventory.includes(skin.id);
                    const equipped = equippedMap[weaponId] === skin.id;
                    const rar = SKIN_RARITIES[skin.rarity];
                    return (
                      <button
                        key={skin.id}
                        disabled={!owned}
                        onClick={() => handleEquipSkin(skin.id)}
                        className={`shrink-0 w-40 p-2 rounded-lg border text-left transition ${
                          equipped
                            ? 'bg-amber-500/20 border-amber-400 text-white cursor-pointer'
                            : owned
                              ? 'bg-white/[0.03] border-white/15 text-slate-200 hover:border-white/35 cursor-pointer'
                              : 'bg-white/[0.015] border-white/5 text-slate-500 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div
                          className="h-8 rounded mb-1.5 border border-white/15"
                          style={getSkinSwatchCss(skin)}
                        />
                        <div className="text-[11px] font-bold truncate">{skin.name}</div>
                        <div className="text-[9px] font-semibold truncate" style={{ color: rar.hex }}>
                          {rar.short} · {PATTERN_LABELS[skin.pattern]} · {owned ? (equipped ? 'Takılı' : 'Kullan') : 'Kilitli'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* TAB: WEAPONS */}
              {tab === 'weapons' && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                    {WEAPON_CATEGORIES.map((c) => {
                      const active = catFilter === c.key;
                      return (
                        <button
                          key={c.key}
                          onClick={() => setCatFilter(c.key)}
                          className={`px-2.5 py-1 rounded text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${
                            active
                              ? 'bg-sky-500 text-black'
                              : 'bg-white/[0.04] text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {filteredWeapons.map((id) => {
                      const d = WEAPONS[id];
                      const active = id === weaponId;
                      return (
                        <button
                          key={id}
                          onClick={() => handleSelectWeapon(id)}
                          className={`shrink-0 px-3 py-1.5 rounded-lg border text-left transition cursor-pointer ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-white'
                              : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="text-[11px] font-bold whitespace-nowrap">{d.name}</div>
                          <div className="text-[9px] text-slate-400 whitespace-nowrap">{d.category}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
