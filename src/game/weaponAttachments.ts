import * as THREE from 'three';
import { WeaponId } from '../shared/types.ts';
import {
  GripAttachmentId,
  MagazineAttachmentId,
  MuzzleAttachmentId,
  OpticAttachmentId,
  WeaponCustomization,
} from '../shared/weaponCustomization.ts';

export interface WeaponMountSpec {
  opticPos: [number, number, number];
  muzzlePos: [number, number, number];
  muzzleRadius: number;
  gripPos: [number, number, number] | null;
  magPos: [number, number, number];
  magSize: [number, number, number];
  magRotX: number;
  railZStart: number;
  railZEnd: number;
  railY: number;
  boltTargetOffset: [number, number, number];
  isPistol: boolean;
  isBullpup?: boolean;
  noMag?: boolean;
}

export const WEAPON_MOUNTS: Record<WeaponId, WeaponMountSpec> = {
  ak47: {
    opticPos: [0, 0.068, 0.015],
    muzzlePos: [0, 0.012, -0.68],
    muzzleRadius: 0.016,
    gripPos: [0, -0.036, -0.27],
    magPos: [0, -0.105, -0.085],
    magSize: [0.036, 0.16, 0.066],
    magRotX: 0.26,
    railZStart: 0.1,
    railZEnd: -0.12,
    railY: 0.062,
    boltTargetOffset: [0.045, 0.018, -0.04],
    isPistol: false,
  },
  m4a1s: {
    opticPos: [0, 0.06, 0.015],
    muzzlePos: [0, 0.012, -0.4],
    muzzleRadius: 0.015,
    gripPos: [0, -0.032, -0.27],
    magPos: [0, -0.095, -0.075],
    magSize: [0.034, 0.148, 0.058],
    magRotX: 0.08,
    railZStart: 0.13,
    railZEnd: -0.32,
    railY: 0.054,
    boltTargetOffset: [0.035, 0.02, 0.02],
    isPistol: false,
  },
  scar_h: {
    opticPos: [0, 0.064, 0.015],
    muzzlePos: [0, 0.014, -0.69],
    muzzleRadius: 0.017,
    gripPos: [0, -0.036, -0.26],
    magPos: [0, -0.095, -0.07],
    magSize: [0.038, 0.14, 0.062],
    magRotX: 0.04,
    railZStart: 0.14,
    railZEnd: -0.32,
    railY: 0.058,
    boltTargetOffset: [-0.038, 0.024, -0.12],
    isPistol: false,
  },
  famas: {
    opticPos: [0, 0.088, -0.01],
    muzzlePos: [0, 0.012, -0.52],
    muzzleRadius: 0.014,
    gripPos: [0, -0.032, -0.2],
    magPos: [0, -0.092, 0.14],
    magSize: [0.032, 0.14, 0.055],
    magRotX: -0.08,
    railZStart: 0.12,
    railZEnd: -0.18,
    railY: 0.082,
    boltTargetOffset: [-0.02, 0.06, -0.04],
    isPistol: false,
    isBullpup: true,
  },
  mp9: {
    opticPos: [0, 0.064, 0.01],
    muzzlePos: [0, 0.022, -0.3],
    muzzleRadius: 0.015,
    gripPos: [0, -0.042, -0.14],
    magPos: [0, -0.105, 0.042],
    magSize: [0.028, 0.15, 0.038],
    magRotX: 0.05,
    railZStart: 0.09,
    railZEnd: -0.12,
    railY: 0.058,
    boltTargetOffset: [-0.025, 0.03, 0.02],
    isPistol: false,
  },
  p90: {
    opticPos: [0, 0.082, -0.04],
    muzzlePos: [0, 0.018, -0.29],
    muzzleRadius: 0.014,
    gripPos: null,
    magPos: [0, 0.044, -0.02],
    magSize: [0.042, 0.022, 0.24],
    magRotX: 0,
    railZStart: 0.04,
    railZEnd: -0.14,
    railY: 0.076,
    boltTargetOffset: [-0.02, 0.03, -0.09],
    isPistol: false,
  },
  vector: {
    opticPos: [0, 0.062, -0.02],
    muzzlePos: [0, 0.018, -0.31],
    muzzleRadius: 0.016,
    gripPos: [0, -0.078, -0.15],
    magPos: [0, -0.125, -0.095],
    magSize: [0.026, 0.16, 0.038],
    magRotX: -0.18,
    railZStart: 0.1,
    railZEnd: -0.16,
    railY: 0.056,
    boltTargetOffset: [-0.03, 0.018, -0.09],
    isPistol: false,
  },
  awp: {
    opticPos: [0, 0.068, -0.02],
    muzzlePos: [0, 0.028, -0.82],
    muzzleRadius: 0.018,
    gripPos: [0, -0.052, -0.26],
    magPos: [0, -0.065, -0.03],
    magSize: [0.042, 0.092, 0.072],
    magRotX: 0,
    railZStart: 0.09,
    railZEnd: -0.16,
    railY: 0.062,
    boltTargetOffset: [0.065, 0.036, 0.1],
    isPistol: false,
  },
  barrett: {
    opticPos: [0, 0.076, -0.02],
    muzzlePos: [0, 0.025, -0.96],
    muzzleRadius: 0.024,
    gripPos: [0, -0.052, -0.28],
    magPos: [0, -0.088, -0.07],
    magSize: [0.052, 0.13, 0.096],
    magRotX: 0.03,
    railZStart: 0.14,
    railZEnd: -0.26,
    railY: 0.068,
    boltTargetOffset: [0.058, 0.025, -0.04],
    isPistol: false,
  },
  scout: {
    opticPos: [0, 0.064, -0.02],
    muzzlePos: [0, 0.026, -0.77],
    muzzleRadius: 0.015,
    gripPos: [0, -0.046, -0.22],
    magPos: [0, -0.068, -0.03],
    magSize: [0.036, 0.086, 0.06],
    magRotX: 0.02,
    railZStart: 0.08,
    railZEnd: -0.14,
    railY: 0.058,
    boltTargetOffset: [0.058, 0.032, 0.09],
    isPistol: false,
  },
  mk14: {
    opticPos: [0, 0.066, -0.02],
    muzzlePos: [0, 0.016, -0.76],
    muzzleRadius: 0.016,
    gripPos: [0, -0.046, -0.26],
    magPos: [0, -0.082, -0.07],
    magSize: [0.036, 0.13, 0.06],
    magRotX: 0.04,
    railZStart: 0.1,
    railZEnd: -0.28,
    railY: 0.06,
    boltTargetOffset: [0.042, 0.02, -0.04],
    isPistol: false,
  },
  m870: {
    opticPos: [0, 0.056, -0.02],
    muzzlePos: [0, 0.028, -0.68],
    muzzleRadius: 0.019,
    gripPos: null,
    magPos: [0, -0.016, -0.29],
    magSize: [0.03, 0.03, 0.18],
    magRotX: 0,
    railZStart: 0.08,
    railZEnd: -0.14,
    railY: 0.052,
    boltTargetOffset: [-0.024, -0.02, -0.28],
    isPistol: false,
    noMag: true,
  },
  aa12: {
    opticPos: [0, 0.068, -0.04],
    muzzlePos: [0, 0.02, -0.53],
    muzzleRadius: 0.022,
    gripPos: [0, -0.054, -0.24],
    magPos: [0, -0.115, -0.11],
    magSize: [0.1, 0.18, 0.08],
    magRotX: 0,
    railZStart: 0.08,
    railZEnd: -0.2,
    railY: 0.062,
    boltTargetOffset: [0.042, 0.03, -0.06],
    isPistol: false,
    noMag: true,
  },
  m249: {
    opticPos: [0, 0.084, 0.02],
    muzzlePos: [0, 0.02, -0.71],
    muzzleRadius: 0.018,
    gripPos: [0, -0.038, -0.3],
    magPos: [0, -0.11, -0.09],
    magSize: [0.11, 0.14, 0.14],
    magRotX: 0,
    railZStart: 0.12,
    railZEnd: -0.08,
    railY: 0.08,
    boltTargetOffset: [0.05, 0.02, -0.02],
    isPistol: false,
    noMag: true,
  },
  deagle: {
    opticPos: [0, 0.066, -0.06],
    muzzlePos: [0, 0.036, -0.22],
    muzzleRadius: 0.012,
    gripPos: null,
    magPos: [0, -0.082, 0.048],
    magSize: [0.03, 0.095, 0.042],
    magRotX: 0.25,
    railZStart: -0.01,
    railZEnd: -0.15,
    railY: 0.064,
    boltTargetOffset: [-0.02, 0.04, -0.05],
    isPistol: true,
  },
  p92: {
    opticPos: [0, 0.054, -0.04],
    muzzlePos: [0, 0.032, -0.19],
    muzzleRadius: 0.01,
    gripPos: null,
    magPos: [0, -0.075, 0.04],
    magSize: [0.024, 0.082, 0.034],
    magRotX: 0.22,
    railZStart: 0,
    railZEnd: -0.11,
    railY: 0.051,
    boltTargetOffset: [-0.02, 0.035, -0.04],
    isPistol: true,
  },
};

export interface AttachmentMats {
  darkMetal: THREE.Material;
  gunMetal: THREE.Material;
  brushed: THREE.Material;
  polymer: THREE.Material;
  lens: THREE.Material;
  reticleRed: THREE.Material;
  reticleGreen: THREE.Material;
  brass: THREE.Material;
  tape: THREE.Material;
}

/**
 * Adds crisp Picatinny rail teeth along the top spine for AAA close-up silhouette detail
 */
export function addPicatinnyRail(
  parent: THREE.Object3D,
  spec: WeaponMountSpec,
  mat: THREE.Material
): void {
  const len = Math.abs(spec.railZStart - spec.railZEnd);
  if (len < 0.06) return;
  const zMid = (spec.railZStart + spec.railZEnd) * 0.5;
  const baseW = spec.isPistol ? 0.024 : 0.034;

  const spine = new THREE.Mesh(new THREE.BoxGeometry(baseW, 0.005, len), mat);
  spine.position.set(0, spec.railY, zMid);
  parent.add(spine);

  const count = Math.min(14, Math.max(3, Math.floor(len / 0.024)));
  const toothGeo = new THREE.BoxGeometry(baseW + 0.004, 0.004, 0.011);
  const inst = new THREE.InstancedMesh(toothGeo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const z = spec.railZStart + (spec.railZEnd - spec.railZStart) * t;
    dummy.position.set(0, spec.railY + 0.004, z);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
}

export function addReceiverDetails(
  parent: THREE.Object3D,
  spec: WeaponMountSpec,
  mats: AttachmentMats
): void {
  if (spec.isPistol) {
    // Slide serrations
    const serrGeo = new THREE.BoxGeometry(0.04, 0.022, 0.004);
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(serrGeo, mats.darkMetal);
      s.position.set(0, 0.034, 0.01 + i * 0.01);
      parent.add(s);
    }
    return;
  }

  // Trigger guard loop underneath receiver
  const guardBottom = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.068), mats.darkMetal);
  guardBottom.position.set(0, -0.056, 0.025);
  parent.add(guardBottom);
  const guardFront = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.008), mats.darkMetal);
  guardFront.position.set(0, -0.044, -0.008);
  guardFront.rotation.x = 0.2;
  parent.add(guardFront);
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 0.007), mats.brushed);
  trigger.position.set(0, -0.04, 0.03);
  trigger.rotation.x = -0.3;
  parent.add(trigger);

  // Selector switch on both sides
  const sel = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.011, 0.032), mats.brushed);
  sel.position.set(-0.029, 0.005, 0.05);
  sel.rotation.x = -0.35;
  parent.add(sel);

  // Receiver take-down pins
  const pinGeo = new THREE.CylinderGeometry(0.0038, 0.0038, 0.062, 6);
  pinGeo.rotateZ(Math.PI / 2);
  for (const pz of [-0.08, 0.08]) {
    const pin = new THREE.Mesh(pinGeo, mats.brushed);
    pin.position.set(0, -0.018, pz);
    parent.add(pin);
  }

  // Brass casing visible inside ejection port
  const portFrame = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.068), mats.darkMetal);
  portFrame.position.set(0.026, 0.018, -0.01);
  parent.add(portFrame);
}

export function attachOptic(
  parent: THREE.Object3D,
  opticId: OpticAttachmentId,
  spec: WeaponMountSpec,
  mats: AttachmentMats
): { extraAdsY: number } {
  const [ox, oy, oz] = spec.opticPos;
  const g = new THREE.Group();
  g.position.set(ox, oy, oz);

  if (opticId === 'iron') {
    // Low-profile glowing tritium iron sights
    const rear = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.014), mats.darkMetal);
    rear.position.set(0, 0.008, 0.06);
    g.add(rear);
    for (const sx of [-0.006, 0.006]) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 6, 6), mats.reticleGreen);
      dot.position.set(sx, 0.012, 0.067);
      g.add(dot);
    }
    parent.add(g);
    return { extraAdsY: 0.008 };
  }

  if (opticId === 'red_dot') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.014, 0.066), mats.darkMetal);
    base.position.set(0, 0.004, 0);
    g.add(base);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.032, 0.034), mats.gunMetal);
    leftWall.position.set(-0.017, 0.024, 0);
    g.add(leftWall);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.032, 0.034), mats.gunMetal);
    rightWall.position.set(0.017, 0.024, 0);
    g.add(rightWall);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.004, 0.034), mats.gunMetal);
    topBar.position.set(0, 0.04, 0);
    g.add(topBar);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.028), mats.lens);
    lens.position.set(0, 0.024, 0);
    g.add(lens);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 6), mats.reticleRed);
    dot.position.set(0, 0.024, -0.002);
    g.add(dot);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 8), mats.brushed);
    dial.rotation.z = Math.PI / 2;
    dial.position.set(0.022, 0.014, -0.01);
    g.add(dial);
    parent.add(g);
    return { extraAdsY: -0.002 };
  }

  if (opticId === 'holo') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.02, 0.088), mats.polymer);
    base.position.set(0, 0.006, 0);
    g.add(base);
    const hoodGeoL = new THREE.BoxGeometry(0.005, 0.044, 0.056);
    const hl = new THREE.Mesh(hoodGeoL, mats.darkMetal);
    hl.position.set(-0.021, 0.032, 0.004);
    g.add(hl);
    const hr = new THREE.Mesh(hoodGeoL, mats.darkMetal);
    hr.position.set(0.021, 0.032, 0.004);
    g.add(hr);
    const ht = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.006, 0.056), mats.darkMetal);
    ht.position.set(0, 0.054, 0.004);
    g.add(ht);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.034), mats.lens);
    lens.position.set(0, 0.032, 0.004);
    g.add(lens);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0072, 0.0011, 6, 16), mats.reticleGreen);
    ring.position.set(0, 0.032, 0.002);
    g.add(ring);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.002, 6, 6), mats.reticleGreen);
    dot.position.set(0, 0.032, 0.002);
    g.add(dot);
    parent.add(g);
    return { extraAdsY: -0.01 };
  }

  if (opticId === 'acog') {
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 0.095), mats.darkMetal);
    mount.position.set(0, 0.008, 0);
    g.add(mount);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.135, 12), mats.gunMetal);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.038, -0.012);
    g.add(body);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.019, 0.042, 12), mats.darkMetal);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, 0.038, -0.088);
    g.add(bell);
    const fiber = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.068, 8), mats.reticleRed);
    fiber.rotation.x = Math.PI / 2;
    fiber.position.set(0, 0.06, -0.015);
    g.add(fiber);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 8), mats.brushed);
    turret.position.set(0, 0.056, 0.018);
    g.add(turret);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), mats.lens);
    lens.position.set(0, 0.038, -0.11);
    lens.rotation.y = Math.PI;
    g.add(lens);
    parent.add(g);
    return { extraAdsY: -0.012 };
  }

  // sniper_scope
  const ringGeo = new THREE.BoxGeometry(0.028, 0.044, 0.022);
  for (const rz of [-0.055, 0.045]) {
    const ring = new THREE.Mesh(ringGeo, mats.brushed);
    ring.position.set(0, 0.014, rz);
    g.add(ring);
  }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.31, 14), mats.darkMetal);
  tube.rotation.x = Math.PI / 2;
  tube.position.set(0, 0.042, -0.015);
  g.add(tube);
  const frontBell = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.019, 0.095, 14), mats.gunMetal);
  frontBell.rotation.x = Math.PI / 2;
  frontBell.position.set(0, 0.042, -0.195);
  g.add(frontBell);
  const eyeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.019, 0.08, 14), mats.gunMetal);
  eyeBell.rotation.x = Math.PI / 2;
  eyeBell.position.set(0, 0.042, 0.145);
  g.add(eyeBell);
  const topTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.028, 10), mats.brushed);
  topTurret.position.set(0, 0.068, -0.015);
  g.add(topTurret);
  const sideTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.024, 10), mats.brushed);
  sideTurret.rotation.z = Math.PI / 2;
  sideTurret.position.set(0.024, 0.042, -0.015);
  g.add(sideTurret);
  const lensFront = new THREE.Mesh(new THREE.CircleGeometry(0.027, 14), mats.lens);
  lensFront.position.set(0, 0.042, -0.244);
  lensFront.rotation.y = Math.PI;
  g.add(lensFront);
  parent.add(g);
  return { extraAdsY: -0.014 };
}

export function attachMuzzle(
  parent: THREE.Object3D,
  muzzleId: MuzzleAttachmentId,
  spec: WeaponMountSpec,
  mats: AttachmentMats
): { muzzleOffsetZ: number; suppressed: boolean } {
  const [mx, my, mz] = spec.muzzlePos;
  const r = spec.muzzleRadius;

  if (muzzleId === 'suppressor') {
    const len = spec.isPistol ? 0.175 : 0.285;
    const rad = spec.isPistol ? 0.016 : Math.max(0.02, r * 1.25);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 14), mats.darkMetal);
    body.rotation.x = Math.PI / 2;
    body.position.set(mx, my, mz - len * 0.5);
    parent.add(body);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.0025, rad + 0.0025, 0.022, 14), mats.brushed);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(mx, my, mz - 0.018);
    parent.add(collar);
    for (const ringFrac of [0.35, 0.65, 0.92]) {
      const groove = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.001, rad + 0.001, 0.008, 12), mats.gunMetal);
      groove.rotation.x = Math.PI / 2;
      groove.position.set(mx, my, mz - len * ringFrac);
      parent.add(groove);
    }
    return { muzzleOffsetZ: -len - 0.02, suppressed: true };
  }

  if (muzzleId === 'compensator') {
    const comp = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, r * 1.85, 0.072), mats.gunMetal);
    comp.position.set(mx, my, mz - 0.036);
    parent.add(comp);
    for (let i = 0; i < 2; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(r * 2.25, r * 0.6, 0.012), mats.darkMetal);
      vent.position.set(mx, my + r * 0.35, mz - 0.022 - i * 0.026);
      parent.add(vent);
    }
    return { muzzleOffsetZ: -0.085, suppressed: false };
  }

  if (muzzleId === 'brake') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(r * 2.8, r * 2.0, 0.088), mats.brushed);
    body.position.set(mx, my, mz - 0.044);
    parent.add(body);
    for (const bz of [-0.024, -0.06]) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(r * 2.95, r * 1.15, 0.016), mats.darkMetal);
      slot.position.set(mx, my, mz + bz);
      parent.add(slot);
    }
    return { muzzleOffsetZ: -0.1, suppressed: false };
  }

  // Standard birdcage flash hider
  const hider = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 0.98, 0.042, 10), mats.brushed);
  hider.rotation.x = Math.PI / 2;
  hider.position.set(mx, my, mz - 0.021);
  parent.add(hider);
  return { muzzleOffsetZ: -0.055, suppressed: false };
}

export function attachGrip(
  parent: THREE.Object3D,
  gripId: GripAttachmentId,
  spec: WeaponMountSpec,
  mats: AttachmentMats
): { handOffsetY: number } {
  if (gripId === 'none' || !spec.gripPos) return { handOffsetY: 0 };
  const [gx, gy, gz] = spec.gripPos;

  // Rail mount clamp
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.046), mats.darkMetal);
  clamp.position.set(gx, gy, gz);
  parent.add(clamp);

  if (gripId === 'vertical') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.0155, 0.112, 10), mats.polymer);
    shaft.position.set(gx, gy - 0.056, gz);
    parent.add(shaft);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.016, 10), mats.brushed);
    cap.position.set(gx, gy - 0.114, gz);
    parent.add(cap);
    return { handOffsetY: -0.038 };
  }

  if (gripId === 'angled') {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.048, 0.112), mats.polymer);
    arm.position.set(gx, gy - 0.026, gz - 0.008);
    arm.rotation.x = 0.52;
    parent.add(arm);
    const stop = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.026, 0.022), mats.darkMetal);
    stop.position.set(gx, gy - 0.032, gz - 0.052);
    parent.add(stop);
    return { handOffsetY: -0.018 };
  }

  // stubby
  const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.068, 10), mats.polymer);
  stub.position.set(gx, gy - 0.036, gz);
  parent.add(stub);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0025, 6, 12), mats.brushed);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(gx, gy - 0.052, gz);
  parent.add(ring);
  return { handOffsetY: -0.022 };
}

export function attachMagazineStyle(
  magPivot: THREE.Object3D,
  magId: MagazineAttachmentId,
  spec: WeaponMountSpec,
  mats: AttachmentMats
): void {
  if (spec.noMag || magId === 'standard') return;
  const [mx, my, mz] = spec.magPos;
  const [mw, mh, md] = spec.magSize;

  if (magId === 'extended') {
    // Extended steel/polymer bottom base extension
    const ext = new THREE.Mesh(
      new THREE.BoxGeometry(mw * 1.06, mh * 0.62, md * 1.04),
      mats.gunMetal
    );
    ext.position.set(mx, my - mh * 0.72, mz - Math.sin(spec.magRotX) * mh * 0.65);
    ext.rotation.x = spec.magRotX * 1.15;
    magPivot.add(ext);
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(mw * 1.14, 0.012, md * 1.12),
      mats.brushed
    );
    plate.position.set(mx, my - mh * 1.02, mz - Math.sin(spec.magRotX) * mh * 0.92);
    plate.rotation.x = spec.magRotX * 1.15;
    magPivot.add(plate);
  } else if (magId === 'drum' && !spec.isPistol) {
    // Replace visual with dual-drum C-Mag silhouette around base mag
    const drumGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.068, 16);
    drumGeo.rotateX(Math.PI / 2);
    for (const dx of [-0.048, 0.048]) {
      const d = new THREE.Mesh(drumGeo, mats.darkMetal);
      d.position.set(mx + dx, my - mh * 0.35, mz);
      magPivot.add(d);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.072, 10), mats.brushed);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(mx + dx, my - mh * 0.35, mz);
      magPivot.add(hub);
    }
  } else if (magId === 'taped' && !spec.isPistol) {
    // Dual clamped magazine wrapped with tactical blue/amber tape
    const twin = new THREE.Mesh(new THREE.BoxGeometry(mw, mh, md), mats.darkMetal);
    twin.position.set(mx + mw + 0.008, my - 0.012, mz);
    twin.rotation.x = spec.magRotX;
    magPivot.add(twin);
    const tapeBand = new THREE.Mesh(
      new THREE.BoxGeometry(mw * 2 + 0.018, 0.028, md + 0.008),
      mats.tape
    );
    tapeBand.position.set(mx + mw * 0.5 + 0.004, my - mh * 0.12, mz);
    tapeBand.rotation.x = spec.magRotX;
    magPivot.add(tapeBand);
    // Visible brass rounds peeking from top of spare mag
    const rounds = new THREE.Mesh(new THREE.BoxGeometry(mw * 0.65, 0.012, md * 0.72), mats.brass);
    rounds.position.set(mx + mw + 0.008, my + mh * 0.45, mz);
    magPivot.add(rounds);
  }
}

export function applyCustomAttachments(
  weaponId: WeaponId,
  root: THREE.Group,
  magPivot: THREE.Group,
  muzzlePoint: THREE.Object3D,
  custom: WeaponCustomization,
  mats: AttachmentMats
): { suppressed: boolean; extraAdsY: number; handOffsetY: number } {
  const spec = WEAPON_MOUNTS[weaponId];
  addPicatinnyRail(root, spec, mats.darkMetal);
  addReceiverDetails(root, spec, mats);

  const opticRes = attachOptic(root, custom.optic, spec, mats);
  const muzzleRes = attachMuzzle(root, custom.muzzle, spec, mats);
  const gripRes = attachGrip(root, custom.grip, spec, mats);
  attachMagazineStyle(magPivot, custom.magazine, spec, mats);

  muzzlePoint.position.set(
    spec.muzzlePos[0],
    spec.muzzlePos[1],
    spec.muzzlePos[2] + muzzleRes.muzzleOffsetZ
  );

  return {
    suppressed: muzzleRes.suppressed,
    extraAdsY: opticRes.extraAdsY,
    handOffsetY: gripRes.handOffsetY,
  };
}
