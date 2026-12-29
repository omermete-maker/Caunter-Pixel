import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CharacterId } from '../shared/characters.ts';
import { TeamId, WeaponId } from '../shared/types.ts';
import { OperatorRig, buildOperatorRig } from '../game/models.ts';

interface CharacterPreviewProps {
  characterId: CharacterId;
  team: TeamId;
  weapon: WeaponId;
  name: string;
}

export const CharacterPreview: React.FC<CharacterPreviewProps> = ({
  characterId,
  team,
  weapon,
  name,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<OperatorRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number; yaw: number }>({
    active: false,
    lastX: 0,
    yaw: Math.PI + 0.35,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(180, container.clientWidth);
    const height = Math.max(220, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 25);
    camera.position.set(0, 1.18, 3.65);
    camera.lookAt(0, 0.96, 0);

    // Warm/cool 3-point studio lighting rig
    const hemi = new THREE.HemisphereLight(0xa7d3ff, 0x2c2a27, 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe7c6, 2.75);
    key.position.set(2.8, 4.2, 3.2);
    key.castShadow = !isSoftwareGl;
    if (key.castShadow) {
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x60a5fa, 1.35);
    rim.position.set(-2.5, 2.6, -2.8);
    scene.add(rim);

    // Ground turntable pedestal
    const pedestalGeo = new THREE.CylinderGeometry(0.86, 0.96, 0.1, 32);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x161b22,
      roughness: 0.42,
      metalness: 0.65,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.05;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const ringGeo = new THREE.TorusGeometry(0.88, 0.015, 8, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: team === 'alpha' ? 0x38bdf8 : 0xef4444 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.002;
    scene.add(ring);

    const handleResize = () => {
      const w = Math.max(180, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let timerId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 80);
        }
      };
      timerId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      if (!dragRef.current.active) {
        dragRef.current.yaw += dt * 0.42;
      }
      const rig = rigRef.current;
      if (rig) {
        rig.root.rotation.y = dragRef.current.yaw;
        rig.torsoGroup.rotation.x = 0.03 + Math.sin(elapsed * 2.0) * 0.015;
        rig.bodyGroup.position.y = Math.sin(elapsed * 2.0) * 0.008;
        rig.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.14;
      }
      ringMat.color.setHex(team === 'alpha' ? 0x38bdf8 : 0xef4444);

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const initialRig = buildOperatorRig(name || 'OYUNCU', team, false, weapon, false, characterId);
    scene.add(initialRig.root);
    rigRef.current = initialRig;
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(timerId);
      window.removeEventListener('resize', handleResize);
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      pedestalGeo.dispose();
      pedestalMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envTex.dispose();
      scene.environment = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Mount WebGL canvas once per team change (swapping operator rig happens below without tearing down WebGL)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
    }
    const nextRig = buildOperatorRig(name || 'OYUNCU', team, false, weapon, false, characterId);
    nextRig.root.rotation.y = dragRef.current.yaw;
    scene.add(nextRig.root);
    rigRef.current = nextRig;
  }, [characterId, weapon, team, name]);

  return (
    <div
      ref={mountRef}
      onPointerDown={(e) => {
        dragRef.current.active = true;
        dragRef.current.lastX = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        dragRef.current.lastX = e.clientX;
        dragRef.current.yaw += dx * 0.012;
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerCancel={() => {
        dragRef.current.active = false;
      }}
      className="w-full h-full min-h-[210px] cursor-grab active:cursor-grabbing select-none"
      title="Sürükleyerek döndür"
    />
  );
};
