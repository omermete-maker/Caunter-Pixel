import { BoxDef, MapDef, PropDef, RampDef } from './types.ts';

export const PLAYER_RADIUS = 0.44;
export const PLAYER_HEIGHT = 1.8;
export const PLAYER_CROUCH_HEIGHT = 1.2;
export const PLAYER_EYE_HEIGHT = 1.62;
export const PLAYER_CROUCH_EYE_HEIGHT = 1.04;
export const STEP_UP_HEIGHT = 0.52;

interface SolidBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  bottom: number;
  top: number;
}

interface SolidCylinder {
  x: number;
  z: number;
  r: number;
  bottom: number;
  top: number;
}

interface PropColliderCache {
  boxes: SolidBox[];
  cylinders: SolidCylinder[];
}

const propCache = new WeakMap<MapDef, PropColliderCache>();

function pushRotatedBox(
  out: SolidBox[],
  p: PropDef,
  localX: number,
  localZ: number,
  w: number,
  d: number,
  localBottom: number,
  h: number
): void {
  const s = p.scale ?? 1;
  const ry = p.rotY ?? 0;
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  const wx = p.x + (localX * cos + localZ * sin) * s;
  const wz = p.z + (-localX * sin + localZ * cos) * s;
  // Conservative axis-aligned half-extents for rotated box
  const hw = (Math.abs(w * cos) + Math.abs(d * sin)) * 0.5 * s;
  const hd = (Math.abs(w * sin) + Math.abs(d * cos)) * 0.5 * s;
  out.push({
    minX: wx - hw,
    maxX: wx + hw,
    minZ: wz - hd,
    maxZ: wz + hd,
    bottom: p.y + localBottom * s,
    top: p.y + (localBottom + h) * s,
  });
}

function getPropColliders(map: MapDef): PropColliderCache {
  const cached = propCache.get(map);
  if (cached) return cached;

  const boxes: SolidBox[] = [];
  const cylinders: SolidCylinder[] = [];

  for (let i = 0; i < map.props.length; i++) {
    const p = map.props[i];
    const s = p.scale ?? 1;
    switch (p.kind) {
      case 'palm':
        cylinders.push({ x: p.x, z: p.z, r: 0.24 * s, bottom: p.y, top: p.y + 5.8 * s });
        break;
      case 'pine':
        cylinders.push({ x: p.x, z: p.z, r: 0.34 * s, bottom: p.y, top: p.y + 3.0 * s });
        break;
      case 'barrel':
        cylinders.push({ x: p.x, z: p.z, r: 0.39 * s, bottom: p.y, top: p.y + 1.05 * s });
        break;
      case 'lamp':
        cylinders.push({ x: p.x, z: p.z, r: 0.14 * s, bottom: p.y, top: p.y + 6.2 * s });
        break;
      case 'fountain':
        cylinders.push({ x: p.x, z: p.z, r: 2.28 * s, bottom: p.y, top: p.y + 0.65 * s });
        cylinders.push({ x: p.x, z: p.z, r: 0.48 * s, bottom: p.y + 0.65 * s, top: p.y + 1.85 * s });
        break;
      case 'arch':
        pushRotatedBox(boxes, p, -3.1, 0, 0.78, 1.68, 0, 4.4);
        pushRotatedBox(boxes, p, 3.1, 0, 0.78, 1.68, 0, 4.4);
        pushRotatedBox(boxes, p, 0, 0, 7.2, 1.85, 4.1, 0.9);
        break;
      case 'sandbag':
        pushRotatedBox(boxes, p, 0.14, 0, 4.05, 0.48, 0, 0.56);
        break;
      case 'radar':
        cylinders.push({ x: p.x, z: p.z, r: 0.85 * s, bottom: p.y, top: p.y + 3.2 * s });
        break;
      case 'crane':
        pushRotatedBox(boxes, p, -3.0, 0, 1.2, 1.2, 0, 22);
        pushRotatedBox(boxes, p, 3.0, 0, 1.2, 1.2, 0, 22);
        break;
    }
  }

  const res = { boxes, cylinders };
  propCache.set(map, res);
  return res;
}

export function getRampSurfaceY(ramp: RampDef, x: number, z: number): number | null {
  const halfW = ramp.w / 2;
  const halfD = ramp.d / 2;
  if (x < ramp.x - halfW || x > ramp.x + halfW || z < ramp.z - halfD || z > ramp.z + halfD) {
    return null;
  }
  let t = 0;
  if (ramp.dir === '+x') t = (x - (ramp.x - halfW)) / ramp.w;
  else if (ramp.dir === '-x') t = (ramp.x + halfW - x) / ramp.w;
  else if (ramp.dir === '+z') t = (z - (ramp.z - halfD)) / ramp.d;
  else t = (ramp.z + halfD - z) / ramp.d;
  t = Math.max(0, Math.min(1, t));
  return ramp.yLow + t * (ramp.yHigh - ramp.yLow);
}

function getRampSurfaceYClamped(ramp: RampDef, x: number, z: number): number {
  const halfW = ramp.w / 2;
  const halfD = ramp.d / 2;
  const cx = Math.max(ramp.x - halfW, Math.min(ramp.x + halfW, x));
  const cz = Math.max(ramp.z - halfD, Math.min(ramp.z + halfD, z));
  let t = 0;
  if (ramp.dir === '+x') t = (cx - (ramp.x - halfW)) / ramp.w;
  else if (ramp.dir === '-x') t = (ramp.x + halfW - cx) / ramp.w;
  else if (ramp.dir === '+z') t = (cz - (ramp.z - halfD)) / ramp.d;
  else t = (ramp.z + halfD - cz) / ramp.d;
  t = Math.max(0, Math.min(1, t));
  return ramp.yLow + t * (ramp.yHigh - ramp.yLow);
}

export function getFloorHeightAt(map: MapDef, x: number, z: number, currentY: number): number {
  let maxFloor = 0;
  const maxStep = currentY + STEP_UP_HEIGHT;

  for (let i = 0; i < map.boxes.length; i++) {
    const b = map.boxes[i];
    if (b.collidable === false) continue;
    const halfW = b.w / 2 + PLAYER_RADIUS * 0.65;
    const halfD = b.d / 2 + PLAYER_RADIUS * 0.65;
    if (x >= b.x - halfW && x <= b.x + halfW && z >= b.z - halfD && z <= b.z + halfD) {
      const top = b.y + b.h;
      if (top <= maxStep && top > maxFloor) {
        maxFloor = top;
      }
    }
  }

  // Standable props (fountain rim, barrels, sandbags, etc.)
  const props = getPropColliders(map);
  for (let i = 0; i < props.boxes.length; i++) {
    const pb = props.boxes[i];
    if (
      x >= pb.minX - PLAYER_RADIUS * 0.5 &&
      x <= pb.maxX + PLAYER_RADIUS * 0.5 &&
      z >= pb.minZ - PLAYER_RADIUS * 0.5 &&
      z <= pb.maxZ + PLAYER_RADIUS * 0.5
    ) {
      if (pb.top <= maxStep && pb.top > maxFloor) {
        maxFloor = pb.top;
      }
    }
  }
  for (let i = 0; i < props.cylinders.length; i++) {
    const c = props.cylinders[i];
    const dist = Math.hypot(x - c.x, z - c.z);
    if (dist <= c.r + PLAYER_RADIUS * 0.48 && c.top <= maxStep && c.top > maxFloor) {
      maxFloor = c.top;
    }
  }

  for (let i = 0; i < map.ramps.length; i++) {
    const r = map.ramps[i];
    const ry = getRampSurfaceY(r, x, z);
    if (ry !== null && ry <= maxStep + 0.35 && ry > maxFloor) {
      maxFloor = ry;
    }
  }

  return maxFloor;
}

export function getCeilingHeightAt(
  map: MapDef,
  x: number,
  y: number,
  z: number,
  radius = PLAYER_RADIUS * 0.8
): number {
  let minCeiling = Infinity;
  const minCheckY = y + STEP_UP_HEIGHT + 0.25;

  for (let i = 0; i < map.boxes.length; i++) {
    const b = map.boxes[i];
    if (b.collidable === false) continue;
    if (b.y < minCheckY) continue;
    const minX = b.x - b.w / 2 - radius;
    const maxX = b.x + b.w / 2 + radius;
    const minZ = b.z - b.d / 2 - radius;
    const maxZ = b.z + b.d / 2 + radius;
    if (x > minX && x < maxX && z > minZ && z < maxZ) {
      if (b.y < minCeiling) minCeiling = b.y;
    }
  }

  const props = getPropColliders(map);
  for (let i = 0; i < props.boxes.length; i++) {
    const pb = props.boxes[i];
    if (pb.bottom < minCheckY) continue;
    if (x > pb.minX - radius && x < pb.maxX + radius && z > pb.minZ - radius && z < pb.maxZ + radius) {
      if (pb.bottom < minCeiling) minCeiling = pb.bottom;
    }
  }

  return minCeiling;
}

function pushOutOfAABB(
  px: number,
  pz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): { x: number; z: number } {
  if (px <= minX || px >= maxX || pz <= minZ || pz >= maxZ) {
    return { x: px, z: pz };
  }
  const pushLeft = px - minX;
  const pushRight = maxX - px;
  const pushBack = pz - minZ;
  const pushFront = maxZ - pz;
  const minPush = Math.min(pushLeft, pushRight, pushBack, pushFront);
  if (minPush === pushLeft) return { x: minX, z: pz };
  if (minPush === pushRight) return { x: maxX, z: pz };
  if (minPush === pushBack) return { x: px, z: minZ };
  return { x: px, z: maxZ };
}

export function resolveHorizontalCollision(
  map: MapDef,
  x: number,
  y: number,
  z: number,
  height: number,
  radius = PLAYER_RADIUS
): { x: number; z: number } {
  let px = x;
  let pz = z;

  const limit = map.size - radius;
  if (px < -limit) px = -limit;
  if (px > limit) px = limit;
  if (pz < -limit) pz = -limit;
  if (pz > limit) pz = limit;

  const props = getPropColliders(map);

  for (let iter = 0; iter < 4; iter++) {
    // 1. Static structural boxes (walls, containers, bunkers, crates, parapets)
    for (let i = 0; i < map.boxes.length; i++) {
      const b = map.boxes[i];
      if (b.collidable === false) continue;
      const top = b.y + b.h;
      const bottom = b.y;
      if (top <= y + STEP_UP_HEIGHT || bottom >= y + height) continue;

      const minX = b.x - b.w / 2 - radius;
      const maxX = b.x + b.w / 2 + radius;
      const minZ = b.z - b.d / 2 - radius;
      const maxZ = b.z + b.d / 2 + radius;

      if (px > minX && px < maxX && pz > minZ && pz < maxZ) {
        const out = pushOutOfAABB(px, pz, minX, maxX, minZ, maxZ);
        px = out.x;
        pz = out.z;
      }
    }

    // 2. Solid ramp wedges (prevents clipping through ramp sides, back walls, and undersides)
    for (let i = 0; i < map.ramps.length; i++) {
      const r = map.ramps[i];
      if (r.yHigh <= y + STEP_UP_HEIGHT || r.yLow >= y + height) continue;

      const minX = r.x - r.w / 2 - radius;
      const maxX = r.x + r.w / 2 + radius;
      const minZ = r.z - r.d / 2 - radius;
      const maxZ = r.z + r.d / 2 + radius;

      if (px > minX && px < maxX && pz > minZ && pz < maxZ) {
        const surfaceY = getRampSurfaceYClamped(r, px, pz);
        // Allow walking smoothly onto/along the top slope if we are near or above its surface
        if (surfaceY <= y + STEP_UP_HEIGHT + 0.35) continue;

        const out = pushOutOfAABB(px, pz, minX, maxX, minZ, maxZ);
        px = out.x;
        pz = out.z;
      }
    }

    // 3. Prop AABBs (arch pillars, lintels, sandbags, crane legs)
    for (let i = 0; i < props.boxes.length; i++) {
      const pb = props.boxes[i];
      if (pb.top <= y + STEP_UP_HEIGHT || pb.bottom >= y + height) continue;
      const minX = pb.minX - radius;
      const maxX = pb.maxX + radius;
      const minZ = pb.minZ - radius;
      const maxZ = pb.maxZ + radius;
      if (px > minX && px < maxX && pz > minZ && pz < maxZ) {
        const out = pushOutOfAABB(px, pz, minX, maxX, minZ, maxZ);
        px = out.x;
        pz = out.z;
      }
    }

    // 4. Prop Cylinders (fountains, barrels, tree trunks, lamps, radar bases)
    for (let i = 0; i < props.cylinders.length; i++) {
      const c = props.cylinders[i];
      if (c.top <= y + STEP_UP_HEIGHT || c.bottom >= y + height) continue;
      const minDist = c.r + radius;
      const dx = px - c.x;
      const dz = pz - c.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = minDist / dist;
          px = c.x + dx * push;
          pz = c.z + dz * push;
        } else {
          px = c.x + minDist;
        }
      }
    }

    // Clamp inside outer playable arena perimeter after pushout
    if (px < -limit) px = -limit;
    if (px > limit) px = limit;
    if (pz < -limit) pz = -limit;
    if (pz > limit) pz = limit;
  }

  return { x: px, z: pz };
}

/**
 * Sub-stepped horizontal movement to prevent fast movement (sprint-slide / lag spike)
 * from tunneling through thin parapets, railings, or narrow walls.
 */
export function moveWithCollision(
  map: MapDef,
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toZ: number,
  height: number,
  radius = PLAYER_RADIUS
): { x: number; z: number } {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const dist = Math.hypot(dx, dz);
  const maxStep = Math.max(0.08, radius * 0.32);
  const steps = Math.max(1, Math.min(12, Math.ceil(dist / maxStep)));

  let cx = fromX;
  let cz = fromZ;
  for (let s = 1; s <= steps; s++) {
    const stepX = fromX + (dx * s) / steps;
    const stepZ = fromZ + (dz * s) / steps;
    // Use stepped X/Z directly if small, preserving wall sliding
    const res = resolveHorizontalCollision(map, cx + (stepX - cx), fromY, cz + (stepZ - cz), height, radius);
    cx = res.x;
    cz = res.z;
  }
  return { x: cx, z: cz };
}

/**
 * Gently separates overlapping living players so actors don't merge into each other.
 */
export function resolveActorOverlap(
  x: number,
  y: number,
  z: number,
  others: ReadonlyArray<{ id: string; x: number; y: number; z: number; alive: boolean }>,
  selfId: string,
  minDist = PLAYER_RADIUS * 1.9
): { x: number; z: number } {
  let px = x;
  let pz = z;
  const minDistSq = minDist * minDist;

  for (let i = 0; i < others.length; i++) {
    const o = others[i];
    if (!o.alive || o.id === selfId) continue;
    if (Math.abs(o.y - y) > 1.6) continue;
    const dx = px - o.x;
    const dz = pz - o.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDistSq) {
      const d = Math.sqrt(dSq);
      if (d > 1e-4) {
        const push = (minDist - d) * 0.52;
        px += (dx / d) * push;
        pz += (dz / d) * push;
      } else {
        px += minDist * 0.5;
      }
    }
  }
  return { x: px, z: pz };
}

export interface RayHit {
  dist: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

export function rayIntersectsAABB(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  maxDist: number
): RayHit | null {
  let tmin = 0;
  let tmax = maxDist;
  let nx = 0;
  let ny = 0;
  let nz = 0;

  if (Math.abs(dx) < 1e-8) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ox) * inv;
    let t2 = (maxX - ox) * inv;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = sign;
      ny = 0;
      nz = 0;
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < minY || oy > maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - oy) * inv;
    let t2 = (maxY - oy) * inv;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = 0;
      ny = sign;
      nz = 0;
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - oz) * inv;
    let t2 = (maxZ - oz) * inv;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = 0;
      ny = 0;
      nz = sign;
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (tmin < 0 || tmin > maxDist) return null;
  return {
    dist: tmin,
    x: ox + dx * tmin,
    y: oy + dy * tmin,
    z: oz + dz * tmin,
    nx,
    ny,
    nz,
  };
}

export function rayIntersectsSphere(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  cy: number,
  cz: number,
  r: number,
  maxDist: number
): number | null {
  const fx = ox - cx;
  const fy = oy - cy;
  const fz = oz - cz;
  const b = 2 * (fx * dx + fy * dy + fz * dz);
  const c = fx * fx + fy * fy + fz * fz - r * r;
  let disc = b * b - 4 * c;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) * 0.5;
  if (t1 >= 0 && t1 <= maxDist) return t1;
  const t2 = (-b + disc) * 0.5;
  if (t2 >= 0 && t2 <= maxDist) return t2;
  return null;
}

function rayIntersectsCylinderY(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  c: SolidCylinder,
  maxDist: number
): RayHit | null {
  const fx = ox - c.x;
  const fz = oz - c.z;
  const a = dx * dx + dz * dz;
  if (a < 1e-8) return null;
  const b = 2 * (fx * dx + fz * dz);
  const cc = fx * fx + fz * fz - c.r * c.r;
  let disc = b * b - 4 * a * cc;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t = (-b - disc) / (2 * a);
  if (t < 0 || t > maxDist) return null;
  const hy = oy + dy * t;
  if (hy < c.bottom || hy > c.top) return null;
  const hx = ox + dx * t;
  const hz = oz + dz * t;
  const invR = 1 / Math.max(c.r, 1e-4);
  return { dist: t, x: hx, y: hy, z: hz, nx: (hx - c.x) * invR, ny: 0, nz: (hz - c.z) * invR };
}

export function raycastMap(
  map: MapDef,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number
): RayHit | null {
  let best: RayHit | null = null;
  let bestDist = maxDist;

  // Ground plane y=0
  if (dy < -1e-6 && oy > 0) {
    const t = -oy / dy;
    if (t >= 0 && t < bestDist) {
      bestDist = t;
      best = {
        dist: t,
        x: ox + dx * t,
        y: 0,
        z: oz + dz * t,
        nx: 0,
        ny: 1,
        nz: 0,
      };
    }
  }

  for (let i = 0; i < map.boxes.length; i++) {
    const b: BoxDef = map.boxes[i];
    if (b.collidable === false) continue;
    const hit = rayIntersectsAABB(
      ox,
      oy,
      oz,
      dx,
      dy,
      dz,
      b.x - b.w / 2,
      b.y,
      b.z - b.d / 2,
      b.x + b.w / 2,
      b.y + b.h,
      b.z + b.d / 2,
      bestDist
    );
    if (hit && hit.dist < bestDist) {
      bestDist = hit.dist;
      best = hit;
    }
  }

  // Prop colliders (arch pillars, fountain, sandbags, barrels, crane legs, radar base)
  const props = getPropColliders(map);
  for (let i = 0; i < props.boxes.length; i++) {
    const pb = props.boxes[i];
    const hit = rayIntersectsAABB(
      ox,
      oy,
      oz,
      dx,
      dy,
      dz,
      pb.minX,
      pb.bottom,
      pb.minZ,
      pb.maxX,
      pb.top,
      pb.maxZ,
      bestDist
    );
    if (hit && hit.dist < bestDist) {
      bestDist = hit.dist;
      best = hit;
    }
  }
  for (let i = 0; i < props.cylinders.length; i++) {
    const hit = rayIntersectsCylinderY(ox, oy, oz, dx, dy, dz, props.cylinders[i], bestDist);
    if (hit && hit.dist < bestDist) {
      bestDist = hit.dist;
      best = hit;
    }
  }

  // Approximate ramps as sloped planes / bounding slab checks
  for (let i = 0; i < map.ramps.length; i++) {
    const r = map.ramps[i];
    const hit = rayIntersectsAABB(
      ox,
      oy,
      oz,
      dx,
      dy,
      dz,
      r.x - r.w / 2,
      r.yLow,
      r.z - r.d / 2,
      r.x + r.w / 2,
      r.yHigh,
      r.z + r.d / 2,
      bestDist
    );
    if (hit) {
      const samples = 14;
      for (let s = 0; s <= samples; s++) {
        const d = Math.min(bestDist, hit.dist + s * 0.45);
        const px = ox + dx * d;
        const py = oy + dy * d;
        const pz = oz + dz * d;
        const sy = getRampSurfaceY(r, px, pz);
        if (sy !== null && py <= sy) {
          if (d < bestDist) {
            bestDist = d;
            best = { dist: d, x: px, y: sy, z: pz, nx: 0, ny: 0.85, nz: 0 };
          }
          break;
        }
      }
    }
  }

  return best;
}

export interface PlayerHitResult {
  dist: number;
  zone: 'head' | 'body' | 'legs';
}

export function raycastPlayerHitbox(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  px: number,
  py: number,
  pz: number,
  crouching: boolean,
  maxDist: number
): PlayerHitResult | null {
  const headY = py + (crouching ? 1.02 : 1.56);
  const headR = 0.25;
  let best: PlayerHitResult | null = null;
  let bestDist = maxDist;

  // Head sphere
  const headHit = rayIntersectsSphere(ox, oy, oz, dx, dy, dz, px, headY, pz, headR, bestDist);
  if (headHit !== null && headHit < bestDist) {
    bestDist = headHit;
    best = { dist: headHit, zone: 'head' };
  }

  // Torso box
  const torsoBottom = py + (crouching ? 0.35 : 0.68);
  const torsoTop = py + (crouching ? 0.92 : 1.38);
  const torsoHit = rayIntersectsAABB(
    ox,
    oy,
    oz,
    dx,
    dy,
    dz,
    px - 0.32,
    torsoBottom,
    pz - 0.32,
    px + 0.32,
    torsoTop,
    pz + 0.32,
    bestDist
  );
  if (torsoHit && torsoHit.dist < bestDist) {
    bestDist = torsoHit.dist;
    best = { dist: torsoHit.dist, zone: 'body' };
  }

  // Legs box
  const legHit = rayIntersectsAABB(
    ox,
    oy,
    oz,
    dx,
    dy,
    dz,
    px - 0.28,
    py,
    pz - 0.28,
    px + 0.28,
    torsoBottom,
    pz + 0.28,
    bestDist
  );
  if (legHit && legHit.dist < bestDist) {
    bestDist = legHit.dist;
    best = { dist: legHit.dist, zone: 'legs' };
  }

  return best;
}

export function hasLineOfSight(
  map: MapDef,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
): boolean {
  const vx = bx - ax;
  const vy = by - ay;
  const vz = bz - az;
  const dist = Math.hypot(vx, vy, vz);
  if (dist < 0.05) return true;
  const inv = 1 / dist;
  const hit = raycastMap(map, ax, ay, az, vx * inv, vy * inv, vz * inv, dist - 0.05);
  return hit === null;
}
