import * as THREE from 'three';
import { MapDef, PropDef, RampDef } from '../shared/types.ts';
import { MaterialLibrary } from './textures.ts';

export interface BuiltMap {
  group: THREE.Group;
  skyMesh: THREE.Mesh;
  skyTimeUniform: { value: number };
  waterTimeUniform: { value: number } | null;
  animatedRadars: THREE.Object3D[];
  animatedPalms: THREE.Object3D[];
  animatedBeacons: THREE.Mesh[];
  waterMesh: THREE.Mesh | null;
  ambientParticles: THREE.Points;
  lights: THREE.Light[];
  dispose: () => void;
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createAnimatedOcean(
  sunDir: [number, number, number],
  arenaHalfSize: number
): { mesh: THREE.Mesh; timeUniform: { value: number } } {
  const planeSpan = Math.max(460, arenaHalfSize * 11);
  const geo = new THREE.PlaneGeometry(planeSpan, planeSpan, 48, 48);
  geo.rotateX(-Math.PI / 2);
  const timeUniform = { value: 0 };
  const s = new THREE.Vector3(...sunDir).normalize();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uSunDir: { value: s },
      uArenaHalfSize: { value: arenaHalfSize + 3.0 },
      uDeep: { value: new THREE.Color(0x0d3a59) },
      uShallow: { value: new THREE.Color(0x1f7ca1) },
      uSky: { value: new THREE.Color(0xa6cde8) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.08 + uTime * 1.15) * cos(p.z * 0.06 + uTime * 0.72) * 0.24;
        float w2 = sin(p.x * 0.16 - p.z * 0.14 + uTime * 1.65) * 0.11;
        p.y += w1 + w2;
        vWave = w1 + w2;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSky;
      uniform float uArenaHalfSize;
      varying vec3 vWorldPos;
      varying float vWave;

      float waveHeight(vec2 p) {
        return sin(p.x * 0.35 + uTime * 1.5) * cos(p.y * 0.28 - uTime * 1.1) * 0.5
             + sin(p.x * 0.72 - p.y * 0.61 + uTime * 2.1) * 0.25;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float e = 0.4;
        float hL = waveHeight(p - vec2(e, 0.0));
        float hR = waveHeight(p + vec2(e, 0.0));
        float hD = waveHeight(p - vec2(0.0, e));
        float hU = waveHeight(p + vec2(0.0, e));
        vec3 n = normalize(vec3((hL - hR) * 0.28, 1.0, (hD - hU) * 0.28));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.2);

        vec3 baseCol = mix(uDeep, uShallow, clamp(vWave * 1.4 + 0.5, 0.0, 1.0));
        vec3 col = mix(baseCol, uSky, fresnel * 0.68);

        // Warm sunset specular sun glint path on water
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0), 72.0);
        col += vec3(1.0, 0.85, 0.6) * spec * 1.45;

        // Subtle dock perimeter shoreline foam scaled to arena size
        float distBox = max(abs(vWorldPos.x), abs(vWorldPos.z));
        float foam = smoothstep(uArenaHalfSize + 3.5, uArenaHalfSize, distBox) * (0.45 + 0.55 * sin(uTime * 2.4 + distBox * 1.8));
        col = mix(col, vec3(0.86, 0.93, 0.97), clamp(foam, 0.0, 0.75));

        // Distance horizon fog blend matched to crisp CS2 maritime sky
        float dist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(dist * 0.0056, 2.0));
        col = mix(col, vec3(0.73, 0.82, 0.89), clamp(fogAmt, 0.0, 0.92));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, mat), timeUniform };
}

function createSkyDome(
  top: number,
  mid: number,
  horizon: number,
  sunDir: [number, number, number]
): { mesh: THREE.Mesh; timeUniform: { value: number } } {
  const geo = new THREE.SphereGeometry(380, 36, 22);
  const s = new THREE.Vector3(...sunDir).normalize();
  const timeUniform = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uMid: { value: new THREE.Color(mid) },
      uHorizon: { value: new THREE.Color(horizon) },
      uSunDir: { value: s },
      uTime: timeUniform,
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.24, 0.9, h));

        // Atmospheric horizon Mie scattering glow (crisp CS2 daylight sun)
        float sunAmt = max(dot(dir, uSunDir), 0.0);
        float horizonGlow = exp(-h * 4.2) * pow(sunAmt, 2.0);
        col += vec3(1.0, 0.82, 0.56) * horizonGlow * 0.42;
        col += vec3(1.0, 0.92, 0.76) * pow(sunAmt, 14.0) * 0.48;
        col += vec3(1.0, 0.98, 0.92) * smoothstep(0.996, 0.9992, sunAmt) * 2.35;

        // Crisp sunlit drifting volumetric fBM cumulus clouds
        if (dir.y > 0.02) {
          vec2 uv = dir.xz / (dir.y + 0.16) * 1.4;
          uv += vec2(uTime * 0.011, uTime * 0.0045);
          float c = fbm(uv);
          float cloudAlpha = smoothstep(0.46, 0.76, c) * smoothstep(0.03, 0.22, h) * (1.0 - smoothstep(0.7, 0.96, h));
          vec3 cloudDark = mix(uHorizon, uMid, 0.45) * 0.92;
          vec3 cloudLit = mix(vec3(1.0, 0.99, 0.97), vec3(1.0, 0.92, 0.78), pow(sunAmt, 2.8) * 0.58);
          float rim = smoothstep(0.45, 0.72, fbm(uv - uSunDir.xz * 0.12));
          vec3 cloudCol = mix(cloudDark, cloudLit, 0.5 + 0.5 * (1.0 - rim));
          col = mix(col, cloudCol, cloudAlpha * 0.68);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, mat), timeUniform };
}

function buildRampMesh(r: RampDef, mats: MaterialLibrary): THREE.Mesh {
  const hw = r.w / 2;
  const hd = r.d / 2;
  const shape = new THREE.Shape();

  if (r.dir === '+x' || r.dir === '-x') {
    if (r.dir === '+x') {
      shape.moveTo(-hw, r.yLow);
      shape.lineTo(hw, r.yLow);
      shape.lineTo(hw, r.yHigh);
    } else {
      shape.moveTo(-hw, r.yLow);
      shape.lineTo(hw, r.yLow);
      shape.lineTo(-hw, r.yHigh);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: r.d, bevelEnabled: false });
    geo.translate(0, 0, -hd);
    const mesh = new THREE.Mesh(geo, mats.get(r.mat));
    mesh.position.set(r.x, 0, r.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  } else {
    if (r.dir === '+z') {
      shape.moveTo(-hd, r.yLow);
      shape.lineTo(hd, r.yLow);
      shape.lineTo(hd, r.yHigh);
    } else {
      shape.moveTo(-hd, r.yLow);
      shape.lineTo(hd, r.yLow);
      shape.lineTo(-hd, r.yHigh);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: r.w, bevelEnabled: false });
    geo.translate(0, 0, -hw);
    geo.rotateY(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mats.get(r.mat));
    mesh.position.set(r.x, 0, r.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

function buildProp(p: PropDef, mats: MaterialLibrary): { group: THREE.Group; radar?: THREE.Object3D; palmCrown?: THREE.Object3D } {
  const g = new THREE.Group();
  g.position.set(p.x, p.y, p.z);
  if (p.rotY) g.rotation.y = p.rotY;
  if (p.scale) g.scale.setScalar(p.scale);

  if (p.kind === 'palm') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5b3e, roughness: 0.92, metalness: 0.0 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4c7c3b, roughness: 0.78, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.18 - i * 0.015, 0.22 - i * 0.015, 1.0, 8), trunkMat);
      seg.position.set(Math.sin(i * 0.25) * 0.25, 0.5 + i * 0.92, 0);
      seg.rotation.z = -i * 0.04;
      seg.castShadow = true;
      g.add(seg);
    }
    const crown = new THREE.Group();
    crown.position.set(0.28, 5.8, 0);
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.0, 4), leafMat);
      frond.scale.set(1, 1, 0.16);
      frond.position.set(Math.cos(ang) * 1.2, -0.15, Math.sin(ang) * 1.2);
      frond.rotation.z = -Math.PI / 2 - 0.35;
      frond.rotation.y = -ang;
      frond.castShadow = true;
      crown.add(frond);
    }
    g.add(crown);
    return { group: g, palmCrown: crown };
  }

  if (p.kind === 'pine') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.32, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x523928, roughness: 0.92 })
    );
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    g.add(trunk);
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x264b3b, roughness: 0.85 });
    const snowCap = new THREE.MeshStandardMaterial({ color: 0xe6eff7, roughness: 0.72 });
    for (let i = 0; i < 4; i++) {
      const r = 2.1 - i * 0.4;
      const tier = new THREE.Mesh(new THREE.ConeGeometry(r, 2.2, 7), pineMat);
      tier.position.y = 2.4 + i * 1.3;
      tier.castShadow = true;
      g.add(tier);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, 0.75, 7), snowCap);
      cap.position.y = 3.15 + i * 1.3;
      g.add(cap);
    }
    return { group: g };
  }

  if (p.kind === 'barrel') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 1.05, 14),
      new THREE.MeshStandardMaterial({ color: 0x9b2c2c, roughness: 0.46, metalness: 0.6 })
    );
    body.position.y = 0.525;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    for (const ry of [0.22, 0.82]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.365, 0.025, 6, 16),
        new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.35, metalness: 0.8 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      g.add(ring);
    }
    return { group: g };
  }

  if (p.kind === 'lamp') {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a313b, roughness: 0.42, metalness: 0.78 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 6.2, 8), poleMat);
    pole.position.y = 3.1;
    pole.castShadow = true;
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.16), poleMat);
    arm.position.set(0.48, 6.15, 0);
    g.add(arm);
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.1, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xffdfb0 })
    );
    bulb.position.set(0.85, 6.04, 0);
    g.add(bulb);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 8, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffca7a,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.position.set(0.85, 5.98, 0);
    g.add(halo);
    return { group: g };
  }

  if (p.kind === 'fountain') {
    const stone = mats.get('sandstone_dark');
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.65, 10), stone);
    base.position.y = 0.325;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(1.85, 1.85, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b8ea5, roughness: 0.1, metalness: 0.25 })
    );
    water.position.y = 0.62;
    g.add(water);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 1.45, 8), mats.get('plaster'));
    spout.position.y = 1.05;
    spout.castShadow = true;
    g.add(spout);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.28, 0.28, 10), mats.get('terracotta'));
    bowl.position.y = 1.75;
    g.add(bowl);
    return { group: g };
  }

  if (p.kind === 'arch') {
    const pillarMat = mats.get('sandstone_dark');
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.4, 1.65), pillarMat);
    l.position.set(-3.1, 2.2, 0);
    l.castShadow = true;
    g.add(l);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.4, 1.65), pillarMat);
    r.position.set(3.1, 2.2, 0);
    r.castShadow = true;
    g.add(r);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 1.85), mats.get('terracotta'));
    lintel.position.set(0, 4.55, 0);
    lintel.castShadow = true;
    g.add(lintel);
    return { group: g };
  }

  if (p.kind === 'sandbag') {
    const bagMat = new THREE.MeshStandardMaterial({ color: 0xa6916a, roughness: 0.95 });
    for (let row = 0; row < 2; row++) {
      for (let i = -2; i <= 2; i++) {
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.42), bagMat);
        bag.position.set(i * 0.66 + (row === 1 ? 0.3 : 0), 0.14 + row * 0.26, 0);
        bag.castShadow = true;
        bag.receiveShadow = true;
        g.add(bag);
      }
    }
    return { group: g };
  }

  if (p.kind === 'radar') {
    const mastMat = mats.get('steel_dark');
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 3.2, 8), mastMat);
    base.position.y = 1.6;
    base.castShadow = true;
    g.add(base);
    const spinner = new THREE.Group();
    spinner.position.y = 3.5;
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 0.4, 0.75, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.55, side: THREE.DoubleSide })
    );
    dish.rotation.x = Math.PI / 2 - 0.35;
    spinner.add(dish);
    const feed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.6 })
    );
    feed.rotation.x = Math.PI / 2 - 0.35;
    feed.position.set(0, 0.25, 0.55);
    spinner.add(feed);
    g.add(spinner);
    return { group: g, radar: spinner };
  }

  // Harbor Crane gantry silhouette
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.58, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.7 });
  for (const sx of [-3, 3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 22, 1.2), craneMat);
    leg.position.set(sx, 11, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.8, 1.8), craneMat);
  cross.position.set(0, 18.5, 0);
  g.add(cross);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(26, 1.4, 1.4), darkMat);
  boom.position.set(7, 21.5, 0);
  g.add(boom);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 2.2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
  cab.position.set(4, 17, 1.6);
  g.add(cab);
  return { group: g };
}

function createAmbientParticles(kind: 'dust' | 'mist' | 'snow', arenaHalfSize: number): THREE.Points {
  const scaleFactor = Math.max(1, arenaHalfSize / 32);
  const count = Math.min(1100, Math.round((kind === 'snow' ? 680 : 320) * scaleFactor));
  const span = Math.max(76, arenaHalfSize * 2.4);
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * span;
    pos[i * 3 + 1] = Math.random() * 18;
    pos[i * 3 + 2] = (Math.random() - 0.5) * span;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: kind === 'snow' ? 0xf8fafc : kind === 'dust' ? 0xf5dcb0 : 0xc6d8e8,
    size: kind === 'snow' ? 0.28 : 0.2,
    map: createSoftParticleTexture(),
    transparent: true,
    opacity: kind === 'snow' ? 0.8 : 0.42,
    depthWrite: false,
  });
  return new THREE.Points(geo, mat);
}

export function buildMapScene(
  map: MapDef,
  mats: MaterialLibrary,
  isSoftwareGl: boolean
): BuiltMap {
  const group = new THREE.Group();
  const animatedRadars: THREE.Object3D[] = [];
  const animatedPalms: THREE.Object3D[] = [];
  const animatedBeacons: THREE.Mesh[] = [];
  let waterMesh: THREE.Mesh | null = null;
  let waterTimeUniform: { value: number } | null = null;
  const lights: THREE.Light[] = [];

  // Sky Dome with animated volumetric clouds
  const sky = createSkyDome(map.theme.skyTop, map.theme.skyMid, map.theme.skyHorizon, map.theme.sunDir);
  const skyMesh = sky.mesh;
  group.add(skyMesh);

  // Lighting rig (warm key + cool hemi bounce + gentle fill)
  const hemi = new THREE.HemisphereLight(map.theme.hemiSky, map.theme.hemiGround, map.theme.hemiIntensity);
  group.add(hemi);
  lights.push(hemi);

  const sun = new THREE.DirectionalLight(map.theme.sunColor, map.theme.sunIntensity);
  sun.position.set(...map.theme.sunDir);
  sun.castShadow = !isSoftwareGl;
  if (sun.castShadow) {
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 8;
    sun.shadow.camera.far = Math.max(180, map.size * 4.6);
    const d = Math.max(42, map.size + 12);
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.028;
    sun.shadow.radius = 2.4;
  }
  group.add(sun);
  lights.push(sun);

  const fill = new THREE.DirectionalLight(map.theme.fillColor, map.theme.fillIntensity);
  fill.position.set(-map.theme.sunDir[0] * 0.8, 24, -map.theme.sunDir[2] * 0.8);
  group.add(fill);
  lights.push(fill);

  // Main playable arena floor
  const floorGeo = new THREE.PlaneGeometry(map.size * 2.25, map.size * 2.25);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, mats.get(map.theme.groundMat));
  floor.receiveShadow = true;
  group.add(floor);

  // Natural outer terrain beyond walls so arena never floats in void
  const outerSpan = Math.max(480, map.size * 11);
  if (map.theme.outerKind === 'desert') {
    const outer = new THREE.Mesh(
      new THREE.PlaneGeometry(outerSpan, outerSpan),
      new THREE.MeshStandardMaterial({ color: 0xc29e6f, roughness: 0.96 })
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.08;
    group.add(outer);

    // Distant sandstone mesas around perimeter (always safely outside arena walls)
    const mesaMat = new THREE.MeshStandardMaterial({ color: 0xb18352, roughness: 0.94 });
    const mesaBaseDist = Math.max(78, map.size * 2.15);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = mesaBaseDist + (i % 3) * 24;
      const h = 16 + (i % 4) * 10;
      const r = 13 + (i % 3) * 8;
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.68, r * 1.15, h, 7), mesaMat);
      mesa.position.set(Math.cos(a) * dist, h / 2 - 0.5, Math.sin(a) * dist);
      mesa.rotation.y = a;
      group.add(mesa);
    }
  } else if (map.theme.outerKind === 'harbor') {
    const ocean = createAnimatedOcean(map.theme.sunDir, map.size);
    waterMesh = ocean.mesh;
    waterTimeUniform = ocean.timeUniform;
    waterMesh.position.y = -1.2;
    group.add(waterMesh);
  } else {
    const outerSnow = new THREE.Mesh(
      new THREE.PlaneGeometry(outerSpan, outerSpan),
      new THREE.MeshStandardMaterial({ color: 0xd6e4f0, roughness: 0.8 })
    );
    outerSnow.rotation.x = -Math.PI / 2;
    outerSnow.position.y = -0.08;
    group.add(outerSnow);

    // Distant alpine mountain peaks (always safely outside arena walls)
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x566573, roughness: 0.88 });
    const peakSnow = new THREE.MeshStandardMaterial({ color: 0xeef5fc, roughness: 0.72 });
    const peakBaseDist = Math.max(86, map.size * 2.25);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const dist = peakBaseDist + (i % 3) * 22;
      const h = 26 + (i % 4) * 15;
      const r = 16 + (i % 3) * 7;
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), rockMat);
      m.position.set(Math.cos(a) * dist, h / 2 - 1, Math.sin(a) * dist);
      group.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, h * 0.45, 6), peakSnow);
      cap.position.set(Math.cos(a) * dist, h * 0.74 - 1, Math.sin(a) * dist);
      group.add(cap);
    }
  }

  // Static boxes
  for (const b of map.boxes) {
    const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
    const mesh = new THREE.Mesh(geo, mats.get(b.mat));
    mesh.position.set(b.x, b.y + b.h / 2, b.z);
    mesh.castShadow = b.castShadow !== false;
    mesh.receiveShadow = b.receiveShadow !== false;
    group.add(mesh);
  }

  // Ramps
  for (const r of map.ramps) {
    group.add(buildRampMesh(r, mats));
  }

  // Props
  for (const p of map.props) {
    const built = buildProp(p, mats);
    group.add(built.group);
    if (built.radar) animatedRadars.push(built.radar);
    if (built.palmCrown) animatedPalms.push(built.palmCrown);
  }

  // Warm dock floodlights & atmospheric beacons per map
  if ((map.id === 'liman_deposu' || map.id === 'kizil_fabrika' || map.id === 'yuksek_sehir') && !isSoftwareGl) {
    const off = map.size > 40 ? 22 : 13;
    const zOff = map.size > 40 ? 26 : 17;
    const positions: [number, number, number][] = [
      [-off, 5.8, -zOff],
      [off, 5.8, -zOff],
      [-off, 5.8, zOff],
      [off, 5.8, zOff],
    ];
    for (const [lx, ly, lz] of positions) {
      const pl = new THREE.PointLight(0xffb86b, 22, 34, 1.6);
      pl.position.set(lx, ly, lz);
      group.add(pl);
      lights.push(pl);
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.35, 8, 8),
        new THREE.MeshBasicMaterial({
          color: 0xffd28a,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      glow.position.set(lx, ly, lz);
      group.add(glow);
      animatedBeacons.push(glow);
    }
  } else if ((map.id === 'kutup_ussu' || map.id === 'buzul_kanyon') && !isSoftwareGl) {
    const beacon = new THREE.PointLight(0x38bdf8, 22, 34, 1.6);
    beacon.position.set(0, 7.2, 0);
    group.add(beacon);
    lights.push(beacon);
    const bOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 10, 10),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    bOrb.position.set(0, 7.2, 0);
    group.add(bOrb);
    animatedBeacons.push(bOrb);
  } else if (map.id === 'antik_tapinak' && !isSoftwareGl) {
    const goldBeacon = new THREE.PointLight(0xfbbf24, 24, 34, 1.5);
    goldBeacon.position.set(0, 6.8, 0);
    group.add(goldBeacon);
    lights.push(goldBeacon);
  }

  // Ambient floating particles (dust / mist / snow) scaled to full map area
  const ambientParticles = createAmbientParticles(map.theme.ambientParticles, map.size);
  group.add(ambientParticles);

  return {
    group,
    skyMesh,
    skyTimeUniform: sky.timeUniform,
    waterTimeUniform,
    animatedRadars,
    animatedPalms,
    animatedBeacons,
    waterMesh,
    ambientParticles,
    lights,
    dispose() {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mat = m.material;
          if ((obj as THREE.Points).isPoints && (mat as THREE.PointsMaterial).map) {
            (mat as THREE.PointsMaterial).map?.dispose();
          }
          // Do not dispose shared MaterialLibrary textures/materials
          if (mat && !Array.isArray(mat) && (mat as THREE.ShaderMaterial).isShaderMaterial) {
            mat.dispose();
          }
        }
      });
    },
  };
}
