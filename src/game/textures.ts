import * as THREE from 'three';
import { MaterialKind } from '../shared/types.ts';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w = 512, h = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a Source 2-style tangent-space Normal Map from a grayscale height canvas using Sobel filtering.
 */
function heightToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const sctx = heightCanvas.getContext('2d')!;
  const src = sctx.getImageData(0, 0, w, h).data;

  const [out, octx] = makeCanvas(w, h);
  const dstImg = octx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  octx.putImageData(dstImg, 0, 0);
  return finishTexture(out, false, anisotropy, repeatX, repeatY);
}

function addNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
  rand: () => number,
  tint = 0
): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 2 * alpha;
    d[i] = Math.max(0, Math.min(255, d[i] + n + tint));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n - tint * 0.5));
  }
  ctx.putImageData(img, 0, 0);
}

function buildAshlar(
  base: string,
  mortar: string,
  alt: string[],
  roughVal: number,
  aniso: number,
  seed: number,
  normalStrength = 2.6
): THREE.MeshStandardMaterial {
  const rand = seededRand(seed);
  const [c, ctx] = makeCanvas(512, 512);
  const [hC, hctx] = makeCanvas(512, 512);
  const [rC, rctx] = makeCanvas(512, 512);

  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#282828';
  hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#f2f2f2'; // rough matte mortar
  rctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 64;
    const cols = 4;
    const bw = 512 / cols;
    for (let col = -1; col <= cols; col++) {
      const x = col * bw + offset + 3;
      const y = r * rowH + 3;
      const w = bw - 6;
      const h = rowH - 6;
      ctx.fillStyle = rand() < 0.42 ? alt[Math.floor(rand() * alt.length)] : base;
      ctx.fillRect(x, y, w, h);

      // Subtle inner stone variation / pores
      for (let s = 0; s < 5; s++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.08)' : 'rgba(30,22,14,0.07)';
        ctx.fillRect(x + rand() * (w - 18), y + rand() * (h - 10), 10 + rand() * 22, 4 + rand() * 10);
      }

      // Crisp Source 2 bevel highlights
      ctx.fillStyle = 'rgba(255,250,238,0.19)';
      ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = 'rgba(255,250,238,0.09)';
      ctx.fillRect(x, y, 3, h);
      ctx.fillStyle = 'rgba(28,18,10,0.18)';
      ctx.fillRect(x, y + h - 4, w, 4);

      const bv = Math.floor(175 + rand() * 55);
      hctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      hctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      hctx.fillStyle = `rgb(${Math.min(255, bv + 24)},${Math.min(255, bv + 24)},${Math.min(255, bv + 24)})`;
      hctx.fillRect(x + 3, y + 3, w - 6, h - 6);

      // Per-block roughness breakup so sunlight catches faces differently
      const rv = Math.max(135, Math.min(248, Math.floor((roughVal + (rand() - 0.5) * 0.22) * 255)));
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x, y, w, h);
    }
  }
  addNoise(ctx, 512, 512, 12, rand, 3);
  addNoise(hctx, 512, 512, 18, rand);
  addNoise(rctx, 512, 512, 14, rand);

  // Clean subtle CS2 ambient occlusion shadow band at base
  const grad = ctx.createLinearGradient(0, 360, 0, 512);
  grad.addColorStop(0, 'rgba(42,32,20,0)');
  grad.addColorStop(1, 'rgba(42,32,20,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 360, 512, 152);

  return new THREE.MeshStandardMaterial({
    map: finishTexture(c, true, aniso),
    normalMap: heightToNormalTexture(hC, normalStrength, aniso),
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: finishTexture(rC, false, aniso),
    roughness: 1.0,
    metalness: 0.03,
  });
}

function buildContainer(
  color: string,
  dark: string,
  stencil: string,
  aniso: number,
  seed: number
): THREE.MeshStandardMaterial {
  const rand = seededRand(seed);
  const [c, ctx] = makeCanvas(512, 512);
  const [hC, hctx] = makeCanvas(512, 512);
  const [rC, rctx] = makeCanvas(512, 512);

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#6c6c6c'; // Source 2 satin enamel paint
  rctx.fillRect(0, 0, 512, 512);

  // Deep vertical corrugated steel ribs
  for (let x = 0; x < 512; x += 24) {
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(x, 22, 6, 468);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 6, 22, 6, 468);

    hctx.fillStyle = '#181818';
    hctx.fillRect(x, 22, 7, 468);
    hctx.fillStyle = '#f2f2f2';
    hctx.fillRect(x + 7, 22, 10, 468);

    rctx.fillStyle = '#929292';
    rctx.fillRect(x, 22, 6, 468);
    rctx.fillStyle = '#525252';
    rctx.fillRect(x + 6, 22, 10, 468);
  }

  // Heavy structural frame rails
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillRect(0, 486, 512, 26);
  ctx.fillRect(0, 0, 22, 512);
  ctx.fillRect(490, 0, 22, 512);
  hctx.fillStyle = '#fcfcfc';
  hctx.fillRect(0, 0, 512, 24);
  hctx.fillRect(0, 488, 512, 24);
  hctx.fillRect(0, 0, 22, 512);
  hctx.fillRect(490, 0, 22, 512);

  // Corner twist-lock castings
  ctx.fillStyle = '#1e2630';
  for (const [cx, cy] of [
    [0, 0],
    [474, 0],
    [0, 474],
    [474, 474],
  ]) {
    ctx.fillRect(cx, cy, 38, 38);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(cx + 11, cy + 11, 16, 16);
    ctx.fillStyle = '#1e2630';
  }

  // Crisp industrial stencil & safety stripe
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(stencil, 48, 96);
  ctx.fillRect(48, 108, 132, 5);
  ctx.fillStyle = 'rgba(250,204,21,0.75)';
  ctx.fillRect(48, 456, 86, 10);

  // Realistic edge scratches & weathered rust patches (higher roughness!)
  for (let i = 0; i < 42; i++) {
    const rx = rand() * 485;
    const ry = 380 + rand() * 124;
    const rw = 10 + rand() * 34;
    const rh = 4 + rand() * 16;
    ctx.fillStyle = rand() < 0.6 ? 'rgba(84,44,22,0.22)' : 'rgba(15,20,28,0.16)';
    ctx.fillRect(rx, ry, rw, rh);
    rctx.fillStyle = '#e0e0e0';
    rctx.fillRect(rx, ry, rw, rh);
  }
  addNoise(ctx, 512, 512, 8, rand);

  return new THREE.MeshStandardMaterial({
    map: finishTexture(c, true, aniso),
    normalMap: heightToNormalTexture(hC, 3.6, aniso),
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: finishTexture(rC, false, aniso),
    roughness: 1.0,
    metalness: 0.56,
  });
}

function buildWoodCrate(aniso: number, seed: number): THREE.MeshStandardMaterial {
  const rand = seededRand(seed);
  const [c, ctx] = makeCanvas(512, 512);
  const [hC, hctx] = makeCanvas(512, 512);
  const [rC, rctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#b48756';
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#a0a0a0';
  hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, 512, 512);

  // Warm sunlit wooden planks
  for (let i = 0; i < 8; i++) {
    const y = i * 64;
    ctx.fillStyle = i % 2 === 0 ? '#af8252' : '#be905d';
    ctx.fillRect(0, y, 512, 62);
    ctx.fillStyle = '#53371e';
    ctx.fillRect(0, y + 61, 512, 3);
    hctx.fillStyle = '#1d1d1d';
    hctx.fillRect(0, y + 60, 512, 4);
    for (let g = 0; g < 22; g++) {
      const gy = y + rand() * 58;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(65,40,18,0.14)' : 'rgba(240,205,155,0.11)';
      ctx.fillRect(0, gy, 512, 2);
      hctx.fillStyle = rand() > 0.5 ? 'rgba(130,130,130,0.4)' : 'rgba(185,185,185,0.4)';
      hctx.fillRect(0, gy, 512, 2);
    }
  }

  // Outer bracing frame + diagonal cross brace
  ctx.strokeStyle = '#7e5732';
  ctx.lineWidth = 42;
  ctx.strokeRect(21, 21, 470, 470);
  hctx.strokeStyle = '#ffffff';
  hctx.lineWidth = 42;
  hctx.strokeRect(21, 21, 470, 470);
  rctx.strokeStyle = '#b4b4b4';
  rctx.lineWidth = 42;
  rctx.strokeRect(21, 21, 470, 470);

  ctx.beginPath();
  ctx.moveTo(42, 42);
  ctx.lineTo(470, 470);
  ctx.lineWidth = 34;
  ctx.strokeStyle = '#875f37';
  ctx.stroke();

  hctx.beginPath();
  hctx.moveTo(42, 42);
  hctx.lineTo(470, 470);
  hctx.lineWidth = 34;
  hctx.strokeStyle = '#f2f2f2';
  hctx.stroke();

  // Nail rivets
  ctx.fillStyle = '#2c2520';
  for (const [nx, ny] of [
    [22, 22], [490, 22], [22, 490], [490, 490],
    [256, 22], [256, 490], [22, 256], [490, 256],
  ]) {
    ctx.beginPath();
    ctx.arc(nx, ny, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tactical CS2 crate stencil
  ctx.fillStyle = 'rgba(28,22,16,0.62)';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('KH-04', 72, 118);

  addNoise(ctx, 512, 512, 10, rand);

  return new THREE.MeshStandardMaterial({
    map: finishTexture(c, true, aniso),
    normalMap: heightToNormalTexture(hC, 2.5, aniso),
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: finishTexture(rC, false, aniso),
    roughness: 1.0,
    metalness: 0.03,
  });
}

function buildGroundDesert(aniso: number): THREE.MeshStandardMaterial {
  const rand = seededRand(404);
  const [c, ctx] = makeCanvas(512, 512);
  const [hC, hctx] = makeCanvas(512, 512);
  const [rC, rctx] = makeCanvas(512, 512);

  // Bright warm CS2 Mirage/Dust2 sunlit sandstone pavers
  ctx.fillStyle = '#d9be94';
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#d6d6d6';
  rctx.fillRect(0, 0, 512, 512);

  const s = 128;
  for (let y = 0; y < 512; y += s) {
    for (let x = 0; x < 512; x += s) {
      const shade = Math.floor((rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${216 + shade},${191 + shade},${152 + shade})`;
      ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
      ctx.fillStyle = 'rgba(130,102,68,0.28)';
      ctx.fillRect(x, y, s, 2);
      ctx.fillRect(x, y, 2, s);

      hctx.fillStyle = '#383838';
      hctx.fillRect(x, y, s, 3);
      hctx.fillRect(x, y, 3, s);
      const rv = Math.floor(175 + rand() * 55);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x + 2, y + 2, s - 4, s - 4);
    }
  }
  // Golden sand drift sweeps
  for (let i = 0; i < 18; i++) {
    const gx = rand() * 512;
    const gy = rand() * 512;
    const g = ctx.createRadialGradient(gx, gy, 8, gx, gy, 80 + rand() * 64);
    g.addColorStop(0, 'rgba(235,208,162,0.36)');
    g.addColorStop(1, 'rgba(235,208,162,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
  }
  addNoise(ctx, 512, 512, 13, rand, 4);
  addNoise(hctx, 512, 512, 20, rand);

  return new THREE.MeshStandardMaterial({
    map: finishTexture(c, true, aniso, 14, 14),
    normalMap: heightToNormalTexture(hC, 1.9, aniso, 14, 14),
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: finishTexture(rC, false, aniso, 14, 14),
    roughness: 1.0,
    metalness: 0.0,
  });
}

function buildAsphalt(aniso: number): THREE.MeshStandardMaterial {
  const rand = seededRand(808);
  const [c, ctx] = makeCanvas(512, 512);
  const [hC, hctx] = makeCanvas(512, 512);
  const [rC, rctx] = makeCanvas(512, 512);

  // Clean sunlit CS2 industrial concrete/asphalt deck
  ctx.fillStyle = '#4e5864';
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#8a8a8a';
  hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, 512, 512);

  // Architectural slab joints
  ctx.strokeStyle = 'rgba(20,26,34,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1, 1, 510, 510);
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.stroke();

  hctx.strokeStyle = '#303030';
  hctx.lineWidth = 4;
  hctx.strokeRect(1, 1, 510, 510);
  hctx.beginPath();
  hctx.moveTo(0, 256);
  hctx.lineTo(512, 256);
  hctx.moveTo(256, 0);
  hctx.lineTo(256, 512);
  hctx.stroke();

  // Subtle painted dock lane stripe (classic CS2 Nuke/Overpass readability)
  ctx.fillStyle = 'rgba(234,179,8,0.28)';
  ctx.fillRect(24, 248, 84, 14);
  ctx.fillRect(148, 248, 84, 14);

  // Glossy damp coastal puddles reflecting CS2 sky!
  for (let i = 0; i < 6; i++) {
    const px = 60 + rand() * 390;
    const py = 60 + rand() * 390;
    const rad = 38 + rand() * 68;
    const cg = ctx.createRadialGradient(px, py, 4, px, py, rad);
    cg.addColorStop(0, 'rgba(30,42,56,0.52)');
    cg.addColorStop(1, 'rgba(30,42,56,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();

    const rg = rctx.createRadialGradient(px, py, 4, px, py, rad);
    rg.addColorStop(0, '#141414'); // mirror-like specular puddle reflection
    rg.addColorStop(0.65, '#343434');
    rg.addColorStop(1, '#c8c8c8');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.arc(px, py, rad, 0, Math.PI * 2);
    rctx.fill();
  }
  addNoise(ctx, 512, 512, 13, rand);
  addNoise(hctx, 512, 512, 16, rand);
  addNoise(rctx, 512, 512, 14, rand);

  return new THREE.MeshStandardMaterial({
    map: finishTexture(c, true, aniso, 10, 10),
    normalMap: heightToNormalTexture(hC, 1.8, aniso, 10, 10),
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: finishTexture(rC, false, aniso, 10, 10),
    roughness: 1.0,
    metalness: 0.14,
  });
}

function buildSnow(aniso: number): THREE.MeshStandardMaterial {
  const rand = seededRand(909);
  const [c, ctx] = makeCanvas(512, 512);
  const [hC, hctx] = makeCanvas(512, 512);
  const [rC, rctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#e6eff8';
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#888888';
  hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, 512, 512);

  // Crisp wind-swept snow drifts & sunlit ice sparkle patches
  for (let i = 0; i < 24; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const rx = 50 + rand() * 90;
    const g = ctx.createRadialGradient(px, py, 4, px, py, rx);
    g.addColorStop(0, rand() > 0.45 ? 'rgba(255,255,255,0.55)' : 'rgba(182,210,236,0.38)');
    g.addColorStop(1, 'rgba(230,239,248,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    const bg = hctx.createRadialGradient(px, py, 4, px, py, rx);
    bg.addColorStop(0, rand() > 0.5 ? 'rgba(220,220,220,0.45)' : 'rgba(65,65,65,0.38)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    hctx.fillStyle = bg;
    hctx.fillRect(0, 0, 512, 512);

    const rg = rctx.createRadialGradient(px, py, 4, px, py, rx * 0.65);
    rg.addColorStop(0, rand() > 0.5 ? '#707070' : '#d2d2d2');
    rg.addColorStop(1, '#b4b4b4');
    rctx.fillStyle = rg;
    rctx.fillRect(0, 0, 512, 512);
  }
  addNoise(ctx, 512, 512, 7, rand);

  return new THREE.MeshStandardMaterial({
    map: finishTexture(c, true, aniso, 12, 12),
    normalMap: heightToNormalTexture(hC, 1.5, aniso, 12, 12),
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: finishTexture(rC, false, aniso, 12, 12),
    roughness: 1.0,
    metalness: 0.04,
  });
}

function buildSteelPanel(
  base: string,
  seam: string,
  rough: number,
  metal: number,
  aniso: number,
  seed: number
): THREE.MeshStandardMaterial {
  const rand = seededRand(seed);
  const [c, ctx] = makeCanvas(512, 512);
  const [hC, hctx] = makeCanvas(512, 512);
  const [rC, rctx] = makeCanvas(512, 512);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, 512, 512);
  const baseR = Math.round(rough * 255);
  rctx.fillStyle = `rgb(${baseR},${baseR},${baseR})`;
  rctx.fillRect(0, 0, 512, 512);

  // Brushed anisotropic streaks
  for (let y = 0; y < 512; y += 2) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(0, y, 512, 1);
    const rv = Math.max(40, Math.min(240, baseR + Math.round((rand() - 0.5) * 32)));
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(0, y, 512, 1);
  }
  // Panel seams + recessed rivets
  ctx.strokeStyle = seam;
  ctx.lineWidth = 4;
  hctx.strokeStyle = '#262626';
  hctx.lineWidth = 5;
  for (let x = 0; x < 512; x += 128) {
    ctx.strokeRect(x, 0, 128, 256);
    ctx.strokeRect(x, 256, 128, 256);
    hctx.strokeRect(x, 0, 128, 256);
    hctx.strokeRect(x, 256, 128, 256);
    for (const ry of [14, 242, 270, 498]) {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.arc(x + 14, ry, 3, 0, Math.PI * 2);
      ctx.arc(x + 114, ry, 3, 0, Math.PI * 2);
      ctx.fill();
      hctx.fillStyle = '#e8e8e8';
      hctx.beginPath();
      hctx.arc(x + 14, ry, 3.5, 0, Math.PI * 2);
      hctx.arc(x + 114, ry, 3.5, 0, Math.PI * 2);
      hctx.fill();
    }
  }
  addNoise(ctx, 512, 512, 6, rand);

  return new THREE.MeshStandardMaterial({
    map: finishTexture(c, true, aniso),
    normalMap: heightToNormalTexture(hC, 2.4, aniso),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: finishTexture(rC, false, aniso),
    roughness: 1.0,
    metalness: metal,
  });
}

function buildHazard(aniso: number): THREE.MeshStandardMaterial {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#18181b';
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 32 - 256, 256);
    ctx.lineTo(i - 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  return new THREE.MeshStandardMaterial({
    map: finishTexture(c, true, aniso, 4, 1),
    roughness: 0.46,
    metalness: 0.18,
  });
}

function buildIndustrialFloor(aniso: number): THREE.MeshStandardMaterial {
  const rand = seededRand(121);
  const [c, ctx] = makeCanvas(512, 512);
  const [hC, hctx] = makeCanvas(512, 512);
  const [rC, rctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#adb6be';
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, 512, 512);

  // Subtle concrete slab grid
  ctx.strokeStyle = '#6c7782';
  ctx.lineWidth = 4;
  hctx.strokeStyle = '#303030';
  hctx.lineWidth = 5;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();

    hctx.beginPath();
    hctx.moveTo(i, 0);
    hctx.lineTo(i, 512);
    hctx.moveTo(0, i);
    hctx.lineTo(512, i);
    hctx.stroke();
  }

  // Painted CS2 Nuke directional bay stripe
  ctx.fillStyle = 'rgba(217, 162, 34, 0.34)';
  ctx.fillRect(0, 246, 512, 20);
  rctx.fillStyle = '#848484';
  rctx.fillRect(0, 246, 512, 20);

  // Subtle wear marks
  for (let i = 0; i < 42; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 14 + rand() * 44;
    const h = 10 + rand() * 34;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(40,50,60,0.06)';
    ctx.fillRect(x, y, w, h);
    const rv = Math.floor(145 + rand() * 75);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, w, h);
  }
  addNoise(ctx, 512, 512, 9, rand);
  addNoise(hctx, 512, 512, 12, rand);

  return new THREE.MeshStandardMaterial({
    map: finishTexture(c, true, aniso, 16, 16),
    normalMap: heightToNormalTexture(hC, 1.8, aniso, 16, 16),
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: finishTexture(rC, false, aniso, 16, 16),
    roughness: 1.0,
    metalness: 0.06,
  });
}

function buildMossStone(aniso: number, seed: number): THREE.MeshStandardMaterial {
  const rand = seededRand(seed);
  const [c, ctx] = makeCanvas(512, 512);
  const [hC, hctx] = makeCanvas(512, 512);
  const [rC, rctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#3b4a36';
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#242424';
  hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#ececec';
  rctx.fillRect(0, 0, 512, 512);

  const stonePalette = ['#8c907b', '#7b806d', '#989a84', '#6e7562'];
  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : 64;
    for (let col = -1; col <= 4; col++) {
      const x = col * 128 + off + 3;
      const y = r * rowH + 3;
      const w = 122;
      const h = rowH - 6;
      ctx.fillStyle = stonePalette[Math.floor(rand() * stonePalette.length)];
      ctx.fillRect(x, y, w, h);

      // Soft mossy corner growth
      if (rand() < 0.62) {
        ctx.fillStyle = 'rgba(64, 98, 48, 0.52)';
        ctx.fillRect(x, y + h - 10 - rand() * 8, w * (0.4 + rand() * 0.6), 10 + rand() * 8);
      }
      ctx.fillStyle = 'rgba(240,244,224,0.14)';
      ctx.fillRect(x, y, w, 3);
      ctx.fillStyle = 'rgba(20,26,18,0.22)';
      ctx.fillRect(x, y + h - 4, w, 4);

      const bv = Math.floor(170 + rand() * 62);
      hctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      hctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      const rv = Math.floor(185 + rand() * 55);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x, y, w, h);
    }
  }
  addNoise(ctx, 512, 512, 13, rand);
  addNoise(hctx, 512, 512, 19, rand);

  return new THREE.MeshStandardMaterial({
    map: finishTexture(c, true, aniso),
    normalMap: heightToNormalTexture(hC, 3.1, aniso),
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: finishTexture(rC, false, aniso),
    roughness: 1.0,
    metalness: 0.02,
  });
}

export class MaterialLibrary {
  private cache = new Map<MaterialKind, THREE.MeshStandardMaterial>();
  private aniso: number;

  constructor(renderer: THREE.WebGLRenderer) {
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  get(kind: MaterialKind): THREE.MeshStandardMaterial {
    const existing = this.cache.get(kind);
    if (existing) return existing;
    const mat = this.create(kind);
    this.cache.set(kind, mat);
    return mat;
  }

  private create(kind: MaterialKind): THREE.MeshStandardMaterial {
    switch (kind) {
      case 'sandstone':
        return buildAshlar('#deb986', '#9a784e', ['#d4ae7a', '#e6c596', '#cda471'], 0.82, this.aniso, 11, 2.7);
      case 'sandstone_dark':
        return buildAshlar('#ae885c', '#6c5032', ['#a37e54', '#b99366'], 0.85, this.aniso, 22, 2.9);
      case 'plaster':
        return buildAshlar('#efe4cf', '#bcab8e', ['#e7dac2', '#f4ebda'], 0.86, this.aniso, 33, 1.9);
      case 'terracotta':
        return buildAshlar('#c26846', '#7b3e28', ['#ce724f', '#b25d3d'], 0.72, this.aniso, 44, 2.8);
      case 'brick_red':
        return buildAshlar('#a8503c', '#5e3226', ['#b65c47', '#964533', '#c0684f'], 0.78, this.aniso, 107, 3.0);
      case 'moss_stone':
        return buildMossStone(this.aniso, 113);
      case 'temple_gold':
        return buildAshlar('#b6924a', '#634d22', ['#c4a056', '#a4813e'], 0.44, this.aniso, 119, 2.4);
      case 'industrial_floor':
        return buildIndustrialFloor(this.aniso);
      case 'tile_blue':
        return buildSteelPanel('#326799', '#1d4061', 0.24, 0.46, this.aniso, 127);
      case 'wood_crate':
        return buildWoodCrate(this.aniso, 55);
      case 'desert_floor':
        return buildGroundDesert(this.aniso);
      case 'concrete':
        return buildAshlar('#949ea8', '#5c646e', ['#8a949e', '#9fa9b3'], 0.8, this.aniso, 66, 2.2);
      case 'asphalt':
        return buildAsphalt(this.aniso);
      case 'container_red':
        return buildContainer('#b8342c', '#741e18', 'KH-21', this.aniso, 71);
      case 'container_blue':
        return buildContainer('#266094', '#163a5c', 'NR-08', this.aniso, 72);
      case 'container_amber':
        return buildContainer('#d48622', '#8c5412', 'TR-44', this.aniso, 73);
      case 'container_olive':
        return buildContainer('#51704d', '#31452e', 'BL-17', this.aniso, 74);
      case 'steel':
        return buildSteelPanel('#a6b2be', '#566270', 0.3, 0.84, this.aniso, 81);
      case 'steel_dark':
        return buildSteelPanel('#404a56', '#1e252d', 0.36, 0.86, this.aniso, 82);
      case 'hazard':
        return buildHazard(this.aniso);
      case 'snow':
        return buildSnow(this.aniso);
      case 'ice_concrete':
        return buildAshlar('#a6b8ca', '#667a8e', ['#9ab0c4', '#b4c6d8'], 0.72, this.aniso, 91, 2.0);
      case 'bunker':
        return buildSteelPanel('#606d7a', '#2e3640', 0.52, 0.58, this.aniso, 92);
      case 'glass_tint':
        return new THREE.MeshPhysicalMaterial({
          color: 0x9ad8f5,
          transparent: true,
          opacity: 0.44,
          roughness: 0.05,
          metalness: 0.55,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          depthWrite: false,
        });
    }
  }

  dispose(): void {
    for (const mat of this.cache.values()) {
      mat.map?.dispose();
      mat.normalMap?.dispose();
      mat.bumpMap?.dispose();
      mat.roughnessMap?.dispose();
      mat.dispose();
    }
    this.cache.clear();
  }
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.56)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.24)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createBulletHoleTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 24);
  g.addColorStop(0, 'rgba(10,10,12,0.96)');
  g.addColorStop(0.32, 'rgba(28,26,24,0.86)');
  g.addColorStop(0.65, 'rgba(60,55,48,0.28)');
  g.addColorStop(1, 'rgba(60,55,48,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
