import * as THREE from 'three';
import { WeaponSkinDef } from '../shared/skins.ts';

export type ImpactSurface = 'concrete' | 'metal' | 'wood' | 'glass';

interface TexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const pairCache = new Map<string, TexturePair>();
const skinCache = new Map<string, THREE.CanvasTexture>();
const decalCache = new Map<ImpactSurface, THREE.CanvasTexture>();
let smokeSpriteTex: THREE.CanvasTexture | null = null;
let flashSpriteTex: THREE.CanvasTexture | null = null;
let maxAniso = 4;

export function setWeaponTextureAnisotropy(aniso: number): void {
  maxAniso = Math.max(1, Math.min(8, aniso));
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTex(canvas: HTMLCanvasElement, isColor: boolean, repeat = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAniso;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function drawScratches(
  ctx: CanvasRenderingContext2D,
  size: number,
  wear: number,
  rng: () => number,
  brightAlpha: number,
  darkAlpha: number
): void {
  const scratchCount = Math.floor(14 + wear * 95);
  ctx.lineCap = 'round';
  for (let i = 0; i < scratchCount; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 8 + rng() * (22 + wear * 52);
    const ang = (rng() - 0.5) * 0.9 + (rng() < 0.25 ? Math.PI * 0.5 : 0);
    ctx.strokeStyle =
      rng() < 0.72
        ? `rgba(215, 222, 232, ${brightAlpha * (0.35 + rng() * 0.65)})`
        : `rgba(12, 14, 18, ${darkAlpha * (0.4 + rng() * 0.6)})`;
    ctx.lineWidth = 0.5 + rng() * (0.9 + wear * 0.9);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Subtle edge chipping patches when wear is higher
  if (wear > 0.14) {
    const patchCount = Math.floor(wear * 24);
    for (let i = 0; i < patchCount; i++) {
      const px = rng() * size;
      const py = rng() * size;
      const rx = 4 + rng() * (14 * wear);
      const ry = 2 + rng() * (7 * wear);
      ctx.fillStyle = `rgba(185, 194, 206, ${Math.min(0.45, wear * 0.55)})`;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function getBrushedMetalTextures(baseHex: number, wear = 0.18): TexturePair {
  const wBucket = Math.round(wear * 10);
  const key = `metal_${baseHex.toString(16)}_${wBucket}`;
  const cached = pairCache.get(key);
  if (cached) return cached;

  const size = 256;
  const rng = seededRand(baseHex ^ (wBucket * 7919));
  const c = new THREE.Color(baseHex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);

  const alb = document.createElement('canvas');
  alb.width = alb.height = size;
  const ax = alb.getContext('2d')!;
  ax.fillStyle = `rgb(${r},${g},${b})`;
  ax.fillRect(0, 0, size, size);

  const bump = document.createElement('canvas');
  bump.width = bump.height = size;
  const bx = bump.getContext('2d')!;
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);

  const rough = document.createElement('canvas');
  rough.width = rough.height = size;
  const rx = rough.getContext('2d')!;
  rx.fillStyle = '#5a5a5a';
  rx.fillRect(0, 0, size, size);

  // Fine machined brushed grain
  for (let y = 0; y < size; y++) {
    const shade = (rng() - 0.5) * 26;
    const lum = Math.max(0, Math.min(255, Math.round(128 + shade * 1.4)));
    ax.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 260})` : `rgba(0,0,0,${-shade / 230})`;
    ax.fillRect(0, y, size, 1);
    bx.fillStyle = `rgb(${lum},${lum},${lum})`;
    bx.fillRect(0, y, size, 1);
    const rv = Math.max(40, Math.min(180, Math.round(88 + shade * 1.5)));
    rx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rx.fillRect(0, y, size, 1);
  }

  // Micro-oil grime mottling
  for (let i = 0; i < 48; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 8 + rng() * 26;
    const grad = ax.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(0,0,0,${0.04 + wear * 0.08})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ax.fillStyle = grad;
    ax.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Realistic edge scratches & wear
  drawScratches(ax, size, wear, rng, 0.28 + wear * 0.4, 0.35);
  drawScratches(bx, size, wear, rng, 0.35, 0.45);
  drawScratches(rx, size, wear, rng, 0.55, 0.25);

  // Subtle machined rivets / panel seam hint
  ax.strokeStyle = 'rgba(0,0,0,0.22)';
  ax.lineWidth = 1;
  ax.beginPath();
  ax.moveTo(0, size * 0.5);
  ax.lineTo(size, size * 0.5);
  ax.stroke();

  const pair: TexturePair = {
    map: configureTex(alb, true, 1.5),
    bumpMap: configureTex(bump, false, 1.5),
    roughnessMap: configureTex(rough, false, 1.5),
  };
  pairCache.set(key, pair);
  return pair;
}

export function getPolymerTextures(baseHex: number, wear = 0.14): TexturePair {
  const wBucket = Math.round(wear * 10);
  const key = `poly_${baseHex.toString(16)}_${wBucket}`;
  const cached = pairCache.get(key);
  if (cached) return cached;

  const size = 256;
  const rng = seededRand(baseHex ^ 0x51a7 ^ wBucket);
  const c = new THREE.Color(baseHex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);

  const alb = document.createElement('canvas');
  alb.width = alb.height = size;
  const ax = alb.getContext('2d')!;
  ax.fillStyle = `rgb(${r},${g},${b})`;
  ax.fillRect(0, 0, size, size);

  const bump = document.createElement('canvas');
  bump.width = bump.height = size;
  const bx = bump.getContext('2d')!;
  bx.fillStyle = '#707070';
  bx.fillRect(0, 0, size, size);

  const rough = document.createElement('canvas');
  rough.width = rough.height = size;
  const rx = rough.getContext('2d')!;
  rx.fillStyle = '#c8c8c8';
  rx.fillRect(0, 0, size, size);

  // Fine tactical stipple / diamond grip dots
  const step = 8;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const off = (y / step) % 2 === 0 ? 0 : step * 0.5;
      const dx = (x + off) % size;
      const j = (rng() - 0.5) * 18;
      ax.fillStyle = j > 0 ? `rgba(255,255,255,${j / 260})` : `rgba(0,0,0,${-j / 190})`;
      ax.fillRect(dx, y, 4, 4);
      const bv = Math.max(40, Math.min(220, Math.round(145 + j * 2)));
      bx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bx.fillRect(dx, y, 3, 3);
      const rv = Math.max(150, Math.min(245, Math.round(205 - j)));
      rx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rx.fillRect(dx, y, 4, 4);
    }
  }

  // Scuffing wear marks
  drawScratches(ax, size, wear * 0.65, rng, 0.14 + wear * 0.18, 0.25);

  const pair: TexturePair = {
    map: configureTex(alb, true, 2),
    bumpMap: configureTex(bump, false, 2),
    roughnessMap: configureTex(rough, false, 2),
  };
  pairCache.set(key, pair);
  return pair;
}

export function getWoodTextures(baseHex: number, wear = 0.15): TexturePair {
  const wBucket = Math.round(wear * 10);
  const key = `wood_${baseHex.toString(16)}_${wBucket}`;
  const cached = pairCache.get(key);
  if (cached) return cached;

  const size = 256;
  const rng = seededRand(baseHex ^ 0x9931 ^ wBucket);
  const c = new THREE.Color(baseHex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);

  const alb = document.createElement('canvas');
  alb.width = alb.height = size;
  const ax = alb.getContext('2d')!;
  ax.fillStyle = `rgb(${r},${g},${b})`;
  ax.fillRect(0, 0, size, size);

  const bump = document.createElement('canvas');
  bump.width = bump.height = size;
  const bx = bump.getContext('2d')!;
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);

  const rough = document.createElement('canvas');
  rough.width = rough.height = size;
  const rx = rough.getContext('2d')!;
  rx.fillStyle = '#989898';
  rx.fillRect(0, 0, size, size);

  // Flowing laminated walnut grain
  for (let i = 0; i < 64; i++) {
    const yBase = (i / 64) * size;
    const dark = rng() < 0.55;
    ax.strokeStyle = dark
      ? `rgba(28, 12, 4, ${0.14 + rng() * 0.22})`
      : `rgba(215, 165, 110, ${0.08 + rng() * 0.14})`;
    ax.lineWidth = 1.2 + rng() * 3.2;
    bx.strokeStyle = dark ? 'rgba(60,60,60,0.45)' : 'rgba(180,180,180,0.35)';
    bx.lineWidth = ax.lineWidth;
    rx.strokeStyle = dark ? 'rgba(190,190,190,0.35)' : 'rgba(110,110,110,0.35)';
    rx.lineWidth = ax.lineWidth;

    const amp = 3 + rng() * 9;
    const freq = 0.015 + rng() * 0.025;
    const phase = rng() * Math.PI * 2;
    ax.beginPath();
    bx.beginPath();
    rx.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const y = yBase + Math.sin(x * freq + phase) * amp;
      if (x === 0) {
        ax.moveTo(x, y);
        bx.moveTo(x, y);
        rx.moveTo(x, y);
      } else {
        ax.lineTo(x, y);
        bx.lineTo(x, y);
        rx.lineTo(x, y);
      }
    }
    ax.stroke();
    bx.stroke();
    rx.stroke();
  }

  // Subtle lacquer scratches
  drawScratches(ax, size, wear * 0.55, rng, 0.22, 0.35);

  const pair: TexturePair = {
    map: configureTex(alb, true, 1),
    bumpMap: configureTex(bump, false, 1),
    roughnessMap: configureTex(rough, false, 1),
  };
  pairCache.set(key, pair);
  return pair;
}

export function getSkinTexture(skin: WeaponSkinDef, wearOverride?: number): THREE.CanvasTexture {
  const wear = wearOverride ?? skin.wear ?? 0.12;
  const wBucket = Math.round(wear * 10);
  const key = `skin_${skin.id}_${wBucket}`;
  const cached = skinCache.get(key);
  if (cached) return cached;

  const size = 256;
  const rng = seededRand(
    skin.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17) ^ wBucket
  );

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skin.colorPrimary;
  ctx.fillRect(0, 0, size, size);

  if (skin.pattern === 'carbon') {
    const s = 12;
    for (let y = 0; y < size; y += s) {
      for (let x = 0; x < size; x += s) {
        const alt = ((x / s + y / s) % 2) === 0;
        const grad = ctx.createLinearGradient(x, y, x + s, y + s);
        grad.addColorStop(0, alt ? skin.colorSecondary : skin.colorPrimary);
        grad.addColorStop(0.5, alt ? '#3a424f' : '#1d222b');
        grad.addColorStop(1, alt ? skin.colorPrimary : skin.colorSecondary);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, s, s);
      }
    }
    ctx.strokeStyle = skin.accentColor;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.72);
    ctx.lineTo(size, size * 0.28);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'camo') {
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = i % 3 === 0 ? skin.accentColor : skin.colorSecondary;
      ctx.beginPath();
      const cx = rng() * size;
      const cy = rng() * size;
      const rad = 16 + rng() * 34;
      ctx.ellipse(cx, cy, rad, rad * (0.45 + rng() * 0.55), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skin.pattern === 'neon') {
    const bg = ctx.createLinearGradient(0, 0, size, size);
    bg.addColorStop(0, skin.colorPrimary);
    bg.addColorStop(1, skin.colorSecondary);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = skin.accentColor;
    ctx.lineWidth = 2;
    for (let i = -size; i < size * 2; i += 28) {
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size * 0.65, size);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.28;
    for (let y = 0; y < size; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'gold') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, skin.colorPrimary);
    g.addColorStop(0.38, skin.accentColor);
    g.addColorStop(0.62, skin.colorSecondary);
    g.addColorStop(1, skin.accentColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Damascene engraving lines
    ctx.strokeStyle = 'rgba(60, 32, 6, 0.42)';
    ctx.lineWidth = 1.4;
    for (let y = 12; y < size; y += 24) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 8) {
        const yy = y + Math.sin(x * 0.08 + y) * 6;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  } else if (skin.pattern === 'galaxy') {
    const g = ctx.createRadialGradient(size * 0.45, size * 0.45, 10, size * 0.5, size * 0.5, size * 0.8);
    g.addColorStop(0, skin.accentColor);
    g.addColorStop(0.45, skin.colorPrimary);
    g.addColorStop(1, skin.colorSecondary);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = i % 5 === 0 ? '#fde68a' : '#ffffff';
      ctx.globalAlpha = 0.25 + rng() * 0.7;
      ctx.beginPath();
      ctx.arc(rng() * size, rng() * size, 0.6 + rng() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'magma') {
    ctx.fillStyle = skin.colorPrimary;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = skin.accentColor;
    ctx.shadowColor = skin.accentColor;
    ctx.shadowBlur = 8;
    for (let i = 0; i < 16; i++) {
      let x = rng() * size;
      let y = rng() * size;
      ctx.lineWidth = 1.5 + rng() * 3.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rng() - 0.5) * 70;
        y += (rng() - 0.5) * 70;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (skin.pattern === 'tiger') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, skin.colorPrimary);
    g.addColorStop(1, skin.accentColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = skin.colorSecondary;
    for (let i = -2; i < 14; i++) {
      const baseY = i * 22 + rng() * 6;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= size; x += 24) {
        ctx.lineTo(x, baseY + Math.sin(x * 0.035 + i) * 10 + (rng() - 0.5) * 4);
      }
      for (let x = size; x >= 0; x -= 24) {
        ctx.lineTo(x, baseY + 8 + Math.sin(x * 0.035 + i + 0.5) * 9 + rng() * 4);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (skin.pattern === 'fade') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, skin.colorPrimary);
    g.addColorStop(0.5, skin.colorSecondary);
    g.addColorStop(1, skin.accentColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Anodized metallic sheen bands
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, size * 0.18, size, size * 0.1);
    ctx.fillRect(0, size * 0.62, size, size * 0.06);
  } else if (skin.pattern === 'damascus') {
    ctx.fillStyle = skin.colorSecondary;
    ctx.fillRect(0, 0, size, size);
    for (let y = -16; y < size + 16; y += 9) {
      ctx.strokeStyle = (Math.floor(y / 9) % 2 === 0) ? skin.accentColor : skin.colorPrimary;
      ctx.lineWidth = 3.6;
      ctx.globalAlpha = (Math.floor(y / 9) % 2 === 0) ? 0.55 : 0.85;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 6) {
        const yy = y + Math.sin(x * 0.055 + y * 0.04) * 11 + Math.cos(x * 0.028 - y * 0.03) * 6;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'arctic') {
    ctx.fillStyle = skin.colorPrimary;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 3 === 0 ? skin.accentColor : skin.colorSecondary;
      ctx.globalAlpha = i % 3 === 0 ? 0.55 : 0.8;
      const cx = rng() * size;
      const cy = rng() * size;
      const r = 18 + rng() * 34;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + r * (rng() - 0.3), cy + r * (rng() - 0.3));
      ctx.lineTo(cx + r * (rng() - 0.6), cy + r * (0.4 + rng() * 0.6));
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'hex') {
    ctx.fillStyle = skin.colorPrimary;
    ctx.fillRect(0, 0, size, size);
    const rad = 14;
    const dx = rad * 1.5;
    const dy = rad * Math.sqrt(3);
    for (let row = -1; row < size / dy + 2; row++) {
      for (let col = -1; col < size / dx + 2; col++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k;
          const px = cx + (rad - 1.2) * Math.cos(ang);
          const py = cy + (rad - 1.2) * Math.sin(ang);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = rng() > 0.72 ? skin.accentColor : skin.colorSecondary;
        ctx.globalAlpha = rng() > 0.72 ? 0.32 : 0.85;
        ctx.fill();
        ctx.strokeStyle = skin.accentColor;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'asiimov') {
    ctx.fillStyle = skin.colorPrimary;
    ctx.fillRect(0, 0, size, size);
    // Bold geometric sci-fi stripes
    ctx.fillStyle = skin.colorSecondary;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.56);
    ctx.lineTo(size * 0.62, 0);
    ctx.lineTo(size * 0.86, 0);
    ctx.lineTo(size * 0.14, size);
    ctx.lineTo(0, size);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = skin.accentColor;
    ctx.beginPath();
    ctx.moveTo(size * 0.28, size);
    ctx.lineTo(size * 0.94, size * 0.18);
    ctx.lineTo(size, size * 0.32);
    ctx.lineTo(size * 0.48, size);
    ctx.closePath();
    ctx.fill();

    ctx.fillRect(0, size * 0.14, size * 0.45, 8);
    ctx.fillStyle = skin.colorSecondary;
    ctx.fillRect(size * 0.55, size * 0.8, size * 0.45, 10);
  } else if (skin.pattern === 'marble') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, skin.colorPrimary);
    g.addColorStop(0.5, skin.colorSecondary);
    g.addColorStop(1, skin.accentColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 18; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const rad = 28 + rng() * 56;
      const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      rg.addColorStop(0, i % 2 === 0 ? skin.accentColor : skin.colorPrimary);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (skin.pattern === 'dragon') {
    ctx.fillStyle = skin.colorSecondary;
    ctx.fillRect(0, 0, size, size);
    const step = 22;
    for (let row = 0; row < size / (step * 0.65) + 2; row++) {
      const y = row * (step * 0.65);
      const offset = row % 2 === 0 ? 0 : step / 2;
      for (let x = -step; x < size + step; x += step) {
        const cx = x + offset;
        const rg = ctx.createRadialGradient(cx, y - 2, 2, cx, y, step * 0.6);
        rg.addColorStop(0, skin.colorPrimary);
        rg.addColorStop(0.8, skin.colorSecondary);
        rg.addColorStop(1, skin.accentColor);
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, y, step * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = skin.accentColor;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  } else {
    // Solid with subtle tactical stripe
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, skin.colorPrimary);
    g.addColorStop(1, skin.colorSecondary);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = skin.accentColor;
    ctx.globalAlpha = 0.3;
    ctx.fillRect(0, size * 0.44, size, size * 0.08);
    ctx.globalAlpha = 1;
  }

  // Real physical wear & scratches layered onto every skin
  drawScratches(ctx, size, wear, rng, 0.35 + wear * 0.35, 0.4);

  const tex = configureTex(canvas, true, 1.2);
  skinCache.set(key, tex);
  return tex;
}

export function getSurfaceDecalTexture(surface: ImpactSurface): THREE.CanvasTexture {
  const cached = decalCache.get(surface);
  if (cached) return cached;

  const size = 128;
  const rng = seededRand(surface.length * 1337 + 41);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  if (surface === 'glass') {
    // Spiderweb shatter cracks
    ctx.strokeStyle = 'rgba(225, 245, 255, 0.88)';
    for (let i = 0; i < 11; i++) {
      const ang = (i / 11) * Math.PI * 2 + (rng() - 0.5) * 0.3;
      const len = 28 + rng() * 28;
      ctx.lineWidth = 1.2 + rng() * 1.1;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.lineTo(c + Math.cos(ang) * len * 0.5, c + Math.sin(ang) * len * 0.5);
      ctx.lineTo(
        c + Math.cos(ang + (rng() - 0.5) * 0.25) * len,
        c + Math.sin(ang + (rng() - 0.5) * 0.25) * len
      );
      ctx.stroke();
    }
    for (const r of [11, 22]) {
      ctx.strokeStyle = 'rgba(200, 235, 255, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(18, 28, 38, 0.88)';
    ctx.beginPath();
    ctx.arc(c, c, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (surface === 'metal') {
    // Scorched steel ring with bright torn rim
    const glow = ctx.createRadialGradient(c, c, 4, c, c, 36);
    glow.addColorStop(0, 'rgba(15, 16, 20, 0.95)');
    glow.addColorStop(0.28, 'rgba(30, 32, 38, 0.85)');
    glow.addColorStop(0.55, 'rgba(210, 218, 230, 0.55)');
    glow.addColorStop(0.75, 'rgba(40, 35, 30, 0.25)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(5, 6, 8, 0.98)';
    ctx.beginPath();
    ctx.arc(c, c, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 240, 250, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(c, c, 10.5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (surface === 'wood') {
    // Wood fiber splinter crater
    const g = ctx.createRadialGradient(c, c, 4, c, c, 30);
    g.addColorStop(0, 'rgba(32, 18, 8, 0.95)');
    g.addColorStop(0.45, 'rgba(128, 82, 42, 0.65)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(195, 145, 92, 0.75)';
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + (rng() - 0.5) * 0.4;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(ang) * 7, c + Math.sin(ang) * 7);
      ctx.lineTo(c + Math.cos(ang) * (20 + rng() * 12), c + Math.sin(ang) * (20 + rng() * 12));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(20, 10, 4, 0.96)';
    ctx.beginPath();
    ctx.arc(c, c, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Concrete chipped crater + dust halo
    const g = ctx.createRadialGradient(c, c, 6, c, c, 40);
    g.addColorStop(0, 'rgba(18, 16, 15, 0.96)');
    g.addColorStop(0.32, 'rgba(72, 68, 64, 0.78)');
    g.addColorStop(0.62, 'rgba(145, 138, 128, 0.42)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(25, 22, 20, 0.75)';
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + rng() * 0.4;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.lineTo(c + Math.cos(ang) * (16 + rng() * 18), c + Math.sin(ang) * (16 + rng() * 18));
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  decalCache.set(surface, tex);
  return tex;
}

export function getSmokeSpriteTexture(): THREE.CanvasTexture {
  if (smokeSpriteTex) return smokeSpriteTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(235, 238, 245, 0.92)');
  grad.addColorStop(0.45, 'rgba(195, 202, 212, 0.48)');
  grad.addColorStop(0.8, 'rgba(155, 162, 175, 0.14)');
  grad.addColorStop(1, 'rgba(140, 145, 155, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  smokeSpriteTex = new THREE.CanvasTexture(canvas);
  smokeSpriteTex.colorSpace = THREE.SRGBColorSpace;
  smokeSpriteTex.needsUpdate = true;
  return smokeSpriteTex;
}

export function getFlashSpriteTexture(): THREE.CanvasTexture {
  if (flashSpriteTex) return flashSpriteTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
  grad.addColorStop(0, 'rgba(255, 252, 232, 1)');
  grad.addColorStop(0.28, 'rgba(255, 198, 92, 0.85)');
  grad.addColorStop(0.65, 'rgba(255, 120, 32, 0.25)');
  grad.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  flashSpriteTex = new THREE.CanvasTexture(canvas);
  flashSpriteTex.colorSpace = THREE.SRGBColorSpace;
  flashSpriteTex.needsUpdate = true;
  return flashSpriteTex;
}
