import * as THREE from 'three';
import { TeamId, WeaponId } from '../shared/types.ts';
import { CHARACTERS, CharacterDef, CharacterId, sanitizeCharacterId } from '../shared/characters.ts';
import { SkinEffectTheme, WeaponSkinDef, getSkinEffectTheme } from '../shared/skins.ts';
import {
  WEAPON_FINISH_MAP,
  WEAPON_WEAR_MAP,
  WeaponCustomization,
  getDefaultCustomization,
  getEquippedSkinDef,
  getWeaponCustomization,
} from '../shared/weaponCustomization.ts';
import {
  getBrushedMetalTextures,
  getFlashSpriteTexture,
  getPolymerTextures,
  getSkinTexture,
  getWoodTextures,
} from './weaponTextures.ts';
import { WEAPON_MOUNTS, applyCustomAttachments } from './weaponAttachments.ts';

function matMetal(
  color: number,
  roughness = 0.24,
  metalness = 0.92,
  wear = 0.16,
  clearcoat = 0.35,
  clearcoatRoughness = 0.24,
  anisotropy = 0.45
): THREE.MeshPhysicalMaterial {
  const tex = getBrushedMetalTextures(color, wear);
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.map,
    bumpMap: tex.bumpMap,
    bumpScale: 0.008 + wear * 0.012,
    roughnessMap: tex.roughnessMap,
    roughness: Math.min(1, roughness + wear * 0.22),
    metalness: Math.max(0.25, metalness - wear * 0.18),
    clearcoat,
    clearcoatRoughness,
    anisotropy,
  });
}

function matPolymer(color: number, roughness = 0.78, metalness = 0.08, wear = 0.12): THREE.MeshStandardMaterial {
  const tex = getPolymerTextures(color, wear);
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.map,
    bumpMap: tex.bumpMap,
    bumpScale: 0.012,
    roughnessMap: tex.roughnessMap,
    roughness: Math.min(1, roughness),
    metalness,
  });
}

function matWood(color: number, wear = 0.14): THREE.MeshStandardMaterial {
  const tex = getWoodTextures(color, wear);
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.map,
    bumpMap: tex.bumpMap,
    bumpScale: 0.014,
    roughnessMap: tex.roughnessMap,
    roughness: 0.58 + wear * 0.18,
    metalness: 0.04,
  });
}

function matFabric(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.02 });
}

export interface WeaponViewModel {
  group: THREE.Group;
  muzzlePoint: THREE.Object3D;
  flashMesh: THREE.Group;
  magMesh: THREE.Object3D;
  boltMesh: THREE.Object3D | null;
  boltRestZ: number;
  basePos: THREE.Vector3;
  adsPos: THREE.Vector3;
  leftHand: THREE.Group | null;
  rightHand: THREE.Group | null;
  leftHandRest: THREE.Vector3;
  leftHandMagTarget: THREE.Vector3;
  leftHandBoltTarget: THREE.Vector3;
  suppressed: boolean;
  skin: WeaponSkinDef | null;
  fxTheme: SkinEffectTheme | null;
  dispose: () => void;
}

/**
 * Multi-blade volumetric starburst muzzle flash + soft additive glow sprite
 */
function makeMuzzleFlash(scale: number, fxTheme?: SkinEffectTheme | null): THREE.Group {
  const g = new THREE.Group();
  const outerHex = fxTheme ? fxTheme.muzzleHex : 0xffa838;
  const coreHex = fxTheme ? fxTheme.coreHex : 0xfff5d4;
  const outerMat = new THREE.MeshBasicMaterial({
    color: outerHex,
    transparent: true,
    opacity: fxTheme?.vivid ? 0.94 : 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: coreHex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Forward flame spear
  const spearGeo = new THREE.ConeGeometry(0.042 * scale, (fxTheme?.vivid ? 0.31 : 0.25) * scale, 6);
  spearGeo.rotateX(-Math.PI / 2);
  spearGeo.translate(0, 0, -0.11 * scale);
  g.add(new THREE.Mesh(spearGeo, outerMat));

  // Four radial side petals for classic FPS muzzle star
  const petalGeo = new THREE.ConeGeometry(0.025 * scale, (fxTheme?.vivid ? 0.185 : 0.15) * scale, 4);
  petalGeo.translate(0, 0.072 * scale, 0);
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(petalGeo, outerMat);
    p.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
    p.rotation.x = 0.22;
    g.add(p);
  }

  // Soft volumetric glow sprite
  const spriteMat = new THREE.SpriteMaterial({
    map: getFlashSpriteTexture(),
    color: fxTheme ? fxTheme.sparkHex : 0xffd188,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.setScalar(0.28 * scale);
  g.add(sprite);

  // Hot white-gold center sphere
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.036 * scale, 8, 8), coreMat);
  core.scale.set(1, 1, 1.5);
  g.add(core);

  g.visible = false;
  return g;
}

/**
 * Articulated tactical gloved forearms & multi-part hands for authentic first-person interaction
 */
function addFirstPersonHands(
  g: THREE.Group,
  supportPos: THREE.Vector3,
  triggerPos: THREE.Vector3,
  isPistol = false
): { leftHand: THREE.Group; rightHand: THREE.Group } {
  const sleeveMat = matFabric(0x28323e);
  const cuffMat = matFabric(0x1f2630);
  const gloveMat = matPolymer(0x1a1e24, 0.72, 0.12, 0.14);
  const knuckleMat = matMetal(0x3a424d, 0.42, 0.65, 0.12, 0.2, 0.4, 0.2);
  const skinMat = matPolymer(0xbc8e6c, 0.78, 0.02, 0.02);
  const watchBandMat = matPolymer(0x14171c, 0.68, 0.1, 0.05);
  const watchDialMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Right (trigger) arm & articulated glove
  const rightHand = new THREE.Group();
  rightHand.position.copy(triggerPos);
  const rPalm = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.066, 0.086), gloveMat);
  rightHand.add(rPalm);
  const rKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.017, 0.05), knuckleMat);
  rKnuckle.position.set(0.004, 0.022, -0.026);
  rightHand.add(rKnuckle);
  // Curled trigger finger + grip fingers
  const rFingerGeo = new THREE.BoxGeometry(0.011, 0.013, 0.044);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(rFingerGeo, gloveMat);
    f.position.set(-0.022, -0.016 - i * 0.014, -0.028);
    f.rotation.y = 0.5;
    rightHand.add(f);
  }
  const rTriggerFinger = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.011, 0.05), gloveMat);
  rTriggerFinger.position.set(0.022, 0.012, -0.05);
  rTriggerFinger.rotation.x = 0.12;
  rightHand.add(rTriggerFinger);
  const rThumb = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.046), gloveMat);
  rThumb.position.set(-0.022, 0.024, 0.002);
  rThumb.rotation.set(0.15, 0.35, 0.25);
  rightHand.add(rThumb);
  const rSkinWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.032, 10), skinMat);
  rSkinWrist.rotation.x = Math.PI / 2;
  rSkinWrist.position.set(0.016, -0.02, 0.062);
  rightHand.add(rSkinWrist);
  const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.034, 0.03, 10), cuffMat);
  rCuff.rotation.x = Math.PI / 2;
  rCuff.position.set(0.026, -0.032, 0.088);
  rightHand.add(rCuff);
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.28, 10), sleeveMat);
  rSleeve.rotation.x = Math.PI / 2 + 0.28;
  rSleeve.rotation.z = -0.22;
  rSleeve.position.set(0.062, -0.088, 0.215);
  rightHand.add(rSleeve);
  g.add(rightHand);

  // Left (support) arm & glove with tactical wristwatch
  const leftHand = new THREE.Group();
  leftHand.position.copy(supportPos);
  const lPalm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.05, 0.094), gloveMat);
  lPalm.rotation.z = isPistol ? 0.1 : -0.35;
  leftHand.add(lPalm);
  const lKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.015, 0.048), knuckleMat);
  lKnuckle.position.set(-0.01, -0.019, -0.02);
  leftHand.add(lKnuckle);
  const lFingerGeo = new THREE.BoxGeometry(0.012, 0.038, 0.013);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(lFingerGeo, gloveMat);
    f.position.set(0.028, 0.012, -0.028 + i * 0.016);
    f.rotation.z = -0.45;
    leftHand.add(f);
  }
  const lThumb = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.05), gloveMat);
  lThumb.position.set(-0.024, 0.026, -0.018);
  lThumb.rotation.set(-0.1, -0.35, 0);
  leftHand.add(lThumb);
  const lSkinWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.03, 10), skinMat);
  lSkinWrist.rotation.x = Math.PI / 2;
  lSkinWrist.position.set(-0.022, -0.016, 0.062);
  leftHand.add(lSkinWrist);
  // Tactical dive watch on left wrist
  const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.018, 12), watchBandMat);
  watchBand.rotation.x = Math.PI / 2;
  watchBand.position.set(-0.022, -0.016, 0.064);
  leftHand.add(watchBand);
  const watchFace = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.02), watchDialMat);
  watchFace.position.set(-0.022, 0.013, 0.064);
  leftHand.add(watchFace);
  const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.033, 0.028, 10), cuffMat);
  lCuff.rotation.x = Math.PI / 2;
  lCuff.position.set(-0.034, -0.028, 0.088);
  leftHand.add(lCuff);
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.047, 0.34, 10), sleeveMat);
  if (isPistol) {
    lSleeve.position.set(-0.085, -0.095, 0.22);
    lSleeve.rotation.set(Math.PI / 2 + 0.32, 0, 0.34);
  } else {
    lSleeve.position.set(-0.115, -0.085, 0.21);
    lSleeve.rotation.set(Math.PI / 2 + 0.26, 0, 0.48);
  }
  leftHand.add(lSleeve);
  g.add(leftHand);

  return { leftHand, rightHand };
}

export function buildWeaponModel(
  weaponId: WeaponId,
  includeHands = true,
  customOverride?: WeaponCustomization,
  skinOverride?: WeaponSkinDef | null
): WeaponViewModel {
  const g = new THREE.Group();
  const custom = customOverride ?? (includeHands ? getWeaponCustomization(weaponId) : getDefaultCustomization(weaponId));
  const skin = skinOverride !== undefined ? skinOverride : (includeHands ? getEquippedSkinDef(weaponId) : null);
  const fxTheme = getSkinEffectTheme(skin);
  const finish = WEAPON_FINISH_MAP[custom.finish];
  const wearVal = skin ? Math.max(WEAPON_WEAR_MAP[custom.wear].value, skin.wear * 0.6) : WEAPON_WEAR_MAP[custom.wear].value;

  const baseDarkHex = finish.metalTint !== null ? new THREE.Color(finish.metalTint).multiplyScalar(0.68).getHex() : 0x232830;
  const baseGunHex = finish.metalTint !== null ? finish.metalTint : 0x3a4350;
  const baseBrushHex = finish.metalTint !== null ? new THREE.Color(finish.metalTint).offsetHSL(0, -0.06, 0.16).getHex() : 0x748091;
  const basePolyHex = finish.polymerTint !== null ? finish.polymerTint : 0x1b1f26;

  let darkMetal: THREE.MeshPhysicalMaterial;
  let gunMetal: THREE.MeshPhysicalMaterial;
  let polymer: THREE.MeshStandardMaterial;
  let wood: THREE.MeshStandardMaterial;
  let woodDark: THREE.MeshStandardMaterial;
  let olive: THREE.MeshStandardMaterial;

  if (skin) {
    const skinTex = getSkinTexture(skin, wearVal);
    const isShiny =
      skin.pattern === 'gold' ||
      skin.pattern === 'neon' ||
      skin.pattern === 'galaxy' ||
      skin.pattern === 'fade' ||
      skin.pattern === 'damascus' ||
      skin.pattern === 'marble' ||
      skin.pattern === 'dragon';
    // Full upper/primary body skin coverage
    gunMetal = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: skinTex,
      roughness: isShiny ? 0.16 + wearVal * 0.24 : skin.pattern === 'asiimov' ? 0.26 + wearVal * 0.22 : 0.34 + wearVal * 0.3,
      metalness: skin.pattern === 'gold' ? 0.96 : skin.pattern === 'damascus' ? 0.92 : isShiny ? 0.85 : skin.pattern === 'asiimov' ? 0.45 : 0.68,
      clearcoat: isShiny || skin.pattern === 'asiimov' ? 0.88 : 0.35,
      clearcoatRoughness: 0.16,
    });
    // Slightly darker skin-coated lower receiver / barrel housing for sharp depth & edge contrast
    darkMetal = new THREE.MeshPhysicalMaterial({
      color: 0xaab4c2,
      map: skinTex,
      roughness: isShiny ? 0.28 + wearVal * 0.25 : 0.42 + wearVal * 0.28,
      metalness: isShiny ? 0.78 : 0.56,
      clearcoat: isShiny ? 0.65 : 0.22,
      clearcoatRoughness: 0.22,
    });
    // Polymer frames, grips, mags, stocks, and modern handguards also wear the skin!
    polymer = new THREE.MeshStandardMaterial({
      color: 0xd4dbe4,
      map: skinTex,
      roughness: 0.56 + wearVal * 0.18,
      metalness: isShiny ? 0.36 : 0.18,
    });
    // Wooden stocks/handguards/pumps (AK-47, shotguns, etc.) wear the full skin cleanly
    wood = new THREE.MeshStandardMaterial({
      color: 0xe6ebf2,
      map: skinTex,
      roughness: isShiny ? 0.28 + wearVal * 0.2 : 0.48 + wearVal * 0.22,
      metalness: isShiny ? 0.58 : 0.22,
    });
    woodDark = new THREE.MeshStandardMaterial({
      color: 0x9ba5b3,
      map: skinTex,
      roughness: 0.54 + wearVal * 0.2,
      metalness: isShiny ? 0.42 : 0.16,
    });
    olive = new THREE.MeshStandardMaterial({
      color: 0xd8dfe8,
      map: skinTex,
      roughness: isShiny ? 0.3 + wearVal * 0.2 : 0.5 + wearVal * 0.2,
      metalness: isShiny ? 0.55 : 0.25,
    });
  } else {
    darkMetal = matMetal(
      baseDarkHex,
      finish.roughness + 0.04,
      finish.metalness,
      wearVal,
      finish.clearcoat,
      finish.clearcoatRoughness,
      finish.anisotropy
    );
    gunMetal = matMetal(
      baseGunHex,
      finish.roughness,
      finish.metalness,
      wearVal,
      finish.clearcoat,
      finish.clearcoatRoughness,
      finish.anisotropy
    );
    polymer = matPolymer(basePolyHex, 0.82, 0.08, wearVal);
    wood = matWood(0x7e4620, wearVal);
    woodDark = matWood(0x522a11, wearVal);
    olive = matPolymer(0x46583f, 0.76, 0.08, wearVal);
  }

  const brushed = matMetal(
    baseBrushHex,
    Math.max(0.14, finish.roughness - 0.04),
    Math.max(0.75, finish.metalness),
    wearVal * 0.7,
    Math.max(0.35, finish.clearcoat),
    0.18,
    Math.max(0.55, finish.anisotropy)
  );
  const reticleGlow = new THREE.MeshBasicMaterial({ color: fxTheme?.vivid ? fxTheme.sparkHex : 0xff3b3b });
  const greenGlow = new THREE.MeshBasicMaterial({ color: fxTheme?.vivid ? fxTheme.tracerHex : 0x22c55e });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.45,
    roughness: 0.05,
    metalness: 0.9,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const brassMat = matMetal(0xd4a448, 0.24, 0.92, 0.08, 0.4, 0.2, 0.4);
  const tapeMat = matFabric(0x0284c7);

  const magPivot = new THREE.Group();
  const muzzlePoint = new THREE.Object3D();
  let boltMesh: THREE.Object3D | null = null;
  let boltRestZ = 0;
  let scale = 1.0;
  let basePos = new THREE.Vector3(0.24, -0.22, -0.44);
  let adsPos = new THREE.Vector3(0, -0.155, -0.34);
  let handRefs: { leftHand: THREE.Group; rightHand: THREE.Group } | null = null;

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
    return m;
  };

  if (weaponId === 'ak47') {
    // Stamped receiver + ribbed dust cover + side rail + rivets
    add(new THREE.BoxGeometry(0.056, 0.082, 0.34), darkMetal, 0, 0, 0);
    add(new THREE.BoxGeometry(0.048, 0.026, 0.27), gunMetal, 0, 0.046, 0.03);
    add(new THREE.BoxGeometry(0.01, 0.018, 0.14), brushed, -0.03, 0.018, 0.01);
    // Warm laminated wooden stock + buttplate + cheek contour
    add(new THREE.BoxGeometry(0.046, 0.095, 0.25), wood, 0, -0.024, 0.28, -0.12);
    add(new THREE.BoxGeometry(0.048, 0.03, 0.24), woodDark, 0, -0.055, 0.28, -0.12);
    add(new THREE.BoxGeometry(0.049, 0.115, 0.026), brushed, 0, -0.04, 0.405);
    // Grip
    add(new THREE.BoxGeometry(0.04, 0.122, 0.054), woodDark, 0, -0.09, 0.1, 0.28);
    // Handguard + upper wood + gas tube + barrel bands
    add(new THREE.BoxGeometry(0.056, 0.052, 0.22), wood, 0, -0.004, -0.27);
    add(new THREE.BoxGeometry(0.046, 0.024, 0.18), woodDark, 0, 0.032, -0.26);
    add(new THREE.BoxGeometry(0.06, 0.06, 0.014), brushed, 0, 0.006, -0.37);
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.29, 10), brushed, 0, 0.048, -0.28, Math.PI / 2);
    // Heavy barrel ending at muzzlePos (-0.68)
    add(new THREE.CylinderGeometry(0.012, 0.013, 0.49, 10), darkMetal, 0, 0.012, -0.435, Math.PI / 2);
    // Cleaning rod beneath barrel
    add(new THREE.CylinderGeometry(0.004, 0.004, 0.34, 6), brushed, 0, -0.012, -0.44, Math.PI / 2);
    // Front sight tower
    add(new THREE.BoxGeometry(0.018, 0.066, 0.026), darkMetal, 0, 0.048, -0.58);
    add(new THREE.BoxGeometry(0.006, 0.024, 0.006), gunMetal, 0, 0.088, -0.58);
    // Animated charging handle / bolt carrier
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.018, 0.095), brushed);
    bolt.position.set(0.024, 0.02, -0.05);
    g.add(bolt);
    boltMesh = bolt;
    boltRestZ = -0.05;
    // Curved banana magazine with ribbed detail
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.16, 0.066), darkMetal);
    mag.position.set(0, -0.105, -0.085);
    mag.rotation.x = 0.26;
    magPivot.add(mag);
    const magTip = new THREE.Mesh(new THREE.BoxGeometry(0.039, 0.026, 0.07), gunMetal);
    magTip.position.set(0, -0.175, -0.105);
    magTip.rotation.x = 0.42;
    magPivot.add(magTip);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.028, -0.036, -0.27), new THREE.Vector3(0.012, -0.082, 0.09));
    }
    muzzlePoint.position.set(0, 0.012, -0.68);
    adsPos = new THREE.Vector3(0, -0.092, -0.28);
    scale = 1.05;
  } else if (weaponId === 'm4a1s') {
    // Upper/lower receiver + full Picatinny top rail base
    add(new THREE.BoxGeometry(0.052, 0.078, 0.31), darkMetal, 0, 0, 0);
    add(new THREE.BoxGeometry(0.044, 0.015, 0.46), gunMetal, 0, 0.045, -0.09);
    // Forward assist button
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.022, 8), brushed, 0.03, 0.022, 0.09, Math.PI / 2);
    // Collapsible stock + buffer tube
    add(new THREE.CylinderGeometry(0.017, 0.017, 0.22, 10), brushed, 0, 0.01, 0.24, Math.PI / 2);
    add(new THREE.BoxGeometry(0.048, 0.118, 0.115), polymer, 0, -0.005, 0.33);
    add(new THREE.BoxGeometry(0.05, 0.122, 0.018), darkMetal, 0, -0.005, 0.392);
    // Pistol grip
    add(new THREE.BoxGeometry(0.038, 0.116, 0.048), polymer, 0, -0.085, 0.09, 0.26);
    // M-LOK ventilated handguard + exposed threaded barrel terminating at -0.40
    add(new THREE.BoxGeometry(0.052, 0.058, 0.25), gunMetal, 0, 0.008, -0.25);
    add(new THREE.CylinderGeometry(0.012, 0.013, 0.22, 10), darkMetal, 0, 0.012, -0.295, Math.PI / 2);
    add(new THREE.BoxGeometry(0.016, 0.042, 0.022), brushed, 0, 0.036, -0.35); // low-profile gas block
    // Animated ejection port bolt
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.078), brushed);
    bolt.position.set(0.026, 0.016, -0.01);
    g.add(bolt);
    boltMesh = bolt;
    boltRestZ = -0.01;
    // Side tactical laser PEQ box
    add(new THREE.BoxGeometry(0.024, 0.026, 0.065), polymer, 0.036, 0.018, -0.26);
    add(new THREE.SphereGeometry(0.004, 6, 6), greenGlow, 0.042, 0.018, -0.295);
    // Straight PMAG with window stripe
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.148, 0.058), polymer);
    mag.position.set(0, -0.095, -0.075);
    mag.rotation.x = 0.08;
    magPivot.add(mag);
    const magWin = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.046, 0.014), brassMat);
    magWin.position.set(0, -0.085, -0.075);
    magWin.rotation.x = 0.08;
    magPivot.add(magWin);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.022, -0.055, -0.28), new THREE.Vector3(0.012, -0.082, 0.09));
    }
    muzzlePoint.position.set(0, 0.012, -0.4);
    adsPos = new THREE.Vector3(0, -0.09, -0.27);
    scale = 0.65;
  } else if (weaponId === 'awp') {
    // Olive tactical sniper chassis + thumbhole detail
    add(new THREE.BoxGeometry(0.062, 0.085, 0.58), olive, 0, -0.012, 0.03);
    add(new THREE.BoxGeometry(0.054, 0.118, 0.25), olive, 0, -0.028, 0.36);
    add(new THREE.BoxGeometry(0.056, 0.032, 0.125), polymer, 0, 0.036, 0.34); // cheek rest
    add(new THREE.BoxGeometry(0.056, 0.122, 0.02), darkMetal, 0, -0.028, 0.49); // rubber buttpad
    // Grip
    add(new THREE.BoxGeometry(0.042, 0.115, 0.055), polymer, 0, -0.085, 0.16, 0.2);
    // Receiver + fluted heavy barrel terminating at -0.82
    add(new THREE.BoxGeometry(0.054, 0.058, 0.29), darkMetal, 0, 0.032, 0.02);
    add(new THREE.CylinderGeometry(0.016, 0.022, 0.72, 14), darkMetal, 0, 0.028, -0.46, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.019, 0.019, 0.032, 12), brushed, 0, 0.028, -0.805, Math.PI / 2);
    // Animated bolt handle assembly
    const boltGroup = new THREE.Group();
    boltGroup.position.set(0, 0.035, 0.1);
    const bStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 8), brushed);
    bStem.position.set(0.038, 0, 0);
    bStem.rotation.z = Math.PI / 2;
    boltGroup.add(bStem);
    const bKnob = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), polymer);
    bKnob.position.set(0.068, 0, 0);
    boltGroup.add(bKnob);
    g.add(boltGroup);
    boltMesh = boltGroup;
    boltRestZ = 0.1;
    // Folded bipod legs
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6), brushed, -0.032, -0.042, -0.35, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6), brushed, 0.032, -0.042, -0.35, Math.PI / 2);
    // Mag
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.092, 0.072), darkMetal);
    mag.position.set(0, -0.065, -0.03);
    magPivot.add(mag);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.026, -0.046, -0.24), new THREE.Vector3(0.014, -0.08, 0.15));
    }
    muzzlePoint.position.set(0, 0.028, -0.82);
    basePos = new THREE.Vector3(0.25, -0.23, -0.45);
    adsPos = new THREE.Vector3(0, -0.096, -0.24);
    scale = 1.65;
  } else if (weaponId === 'mp9') {
    add(new THREE.BoxGeometry(0.056, 0.09, 0.29), polymer, 0, 0.005, -0.02);
    const topSlide = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.25), brushed);
    topSlide.position.set(0, 0.054, -0.02);
    g.add(topSlide);
    boltMesh = topSlide;
    boltRestZ = -0.02;
    // Folding rear stock rail
    add(new THREE.BoxGeometry(0.016, 0.02, 0.22), darkMetal, 0.034, 0.015, 0.19);
    add(new THREE.BoxGeometry(0.038, 0.088, 0.022), polymer, 0, -0.005, 0.28);
    // Grip
    add(new THREE.BoxGeometry(0.04, 0.12, 0.05), polymer, 0, -0.08, 0.04, 0.18);
    // Shrouded tri-lug barrel terminating at -0.30
    add(new THREE.CylinderGeometry(0.016, 0.016, 0.17, 12), brushed, 0, 0.022, -0.22, Math.PI / 2);
    // Extended SMG mag inside grip
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.165, 0.038), darkMetal);
    mag.position.set(0, -0.145, 0.062);
    mag.rotation.x = 0.16;
    magPivot.add(mag);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.02, -0.064, -0.15), new THREE.Vector3(0.01, -0.078, 0.045));
    }
    muzzlePoint.position.set(0, 0.022, -0.3);
    basePos = new THREE.Vector3(0.22, -0.22, -0.4);
    adsPos = new THREE.Vector3(0, -0.086, -0.26);
    scale = 0.82;
  } else if (weaponId === 'scar_h') {
    const tan = matPolymer(0xa8926d, 0.68, 0.12);
    const tanDark = matPolymer(0x7c6a4d, 0.76, 0.1);
    add(new THREE.BoxGeometry(0.06, 0.088, 0.36), tan, 0, 0.008, -0.02);
    add(new THREE.BoxGeometry(0.048, 0.016, 0.48), darkMetal, 0, 0.056, -0.08);
    // Chunky Ugg-boot folding stock
    add(new THREE.BoxGeometry(0.05, 0.105, 0.23), tan, 0, -0.008, 0.27);
    add(new THREE.BoxGeometry(0.052, 0.036, 0.14), polymer, 0, 0.042, 0.25);
    add(new THREE.BoxGeometry(0.05, 0.12, 0.03), polymer, 0, -0.02, 0.39);
    // Pistol grip
    add(new THREE.BoxGeometry(0.04, 0.12, 0.054), tanDark, 0, -0.086, 0.1, 0.25);
    // Side vents + gas block + heavy barrel ending at -0.69
    add(new THREE.CylinderGeometry(0.013, 0.014, 0.5, 10), darkMetal, 0, 0.014, -0.44, Math.PI / 2);
    add(new THREE.BoxGeometry(0.024, 0.048, 0.036), brushed, 0, 0.028, -0.42);
    // Bolt handle
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.032), brushed);
    bolt.position.set(0.038, 0.024, -0.14);
    g.add(bolt);
    boltMesh = bolt;
    boltRestZ = -0.14;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.145, 0.072), darkMetal);
    mag.position.set(0, -0.095, -0.075);
    magPivot.add(mag);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.024, -0.05, -0.26), new THREE.Vector3(0.012, -0.082, 0.095));
    }
    muzzlePoint.position.set(0, 0.014, -0.69);
    adsPos = new THREE.Vector3(0, -0.09, -0.27);
    scale = 1.18;
  } else if (weaponId === 'famas') {
    const bullpup = matPolymer(0x252b34, 0.72, 0.16);
    // Bullpup body
    add(new THREE.BoxGeometry(0.056, 0.096, 0.48), bullpup, 0, 0, 0.08);
    // Iconic raised carry handle + top rail
    add(new THREE.BoxGeometry(0.036, 0.018, 0.34), darkMetal, 0, 0.088, -0.04);
    add(new THREE.BoxGeometry(0.03, 0.042, 0.036), bullpup, 0, 0.064, -0.17);
    add(new THREE.BoxGeometry(0.03, 0.042, 0.036), bullpup, 0, 0.064, 0.08);
    // Handle inside trigger area
    add(new THREE.BoxGeometry(0.04, 0.115, 0.05), polymer, 0, -0.082, -0.06, 0.2);
    // Barrel ending at -0.52
    add(new THREE.CylinderGeometry(0.011, 0.012, 0.37, 10), brushed, 0, 0.012, -0.34, Math.PI / 2);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, 0.024), brushed);
    bolt.position.set(0, 0.062, -0.04);
    g.add(bolt);
    boltMesh = bolt;
    boltRestZ = -0.04;
    // Rear bullpup magazine
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.145, 0.058), darkMetal);
    mag.position.set(0, -0.095, 0.18);
    magPivot.add(mag);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.024, -0.04, -0.19), new THREE.Vector3(0.012, -0.08, -0.06));
    }
    muzzlePoint.position.set(0, 0.012, -0.52);
    adsPos = new THREE.Vector3(0, -0.112, -0.25);
    scale = 0.92;
  } else if (weaponId === 'p90') {
    const p90Body = matPolymer(0x2d343e, 0.68, 0.14);
    const amberMag = new THREE.MeshStandardMaterial({
      color: 0xd9a05b,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    });
    // Sleek futuristic thumbhole body
    add(new THREE.BoxGeometry(0.062, 0.112, 0.44), p90Body, 0, -0.008, 0.02);
    add(new THREE.BoxGeometry(0.054, 0.086, 0.14), polymer, 0, -0.025, 0.28);
    add(new THREE.BoxGeometry(0.05, 0.048, 0.12), darkMetal, 0, 0.064, -0.05);
    // Short integrated barrel ending at -0.29
    add(new THREE.CylinderGeometry(0.014, 0.016, 0.12, 10), brushed, 0, 0.018, -0.24, Math.PI / 2);
    // Top translucent horizontal 50-rd magazine
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.024, 0.28), amberMag);
    mag.position.set(0, 0.056, -0.02);
    magPivot.add(mag);
    g.add(magPivot);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.032), brushed);
    bolt.position.set(0, 0.012, -0.11);
    g.add(bolt);
    boltMesh = bolt;
    boltRestZ = -0.11;
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.026, -0.048, -0.15), new THREE.Vector3(0.012, -0.06, 0.04));
    }
    muzzlePoint.position.set(0, 0.018, -0.29);
    basePos = new THREE.Vector3(0.22, -0.22, -0.4);
    adsPos = new THREE.Vector3(0, -0.104, -0.25);
    scale = 0.78;
  } else if (weaponId === 'vector') {
    const vWhite = matPolymer(0xcbd5e1, 0.45, 0.14);
    // Iconic deep rectangular Super-V recoil housing
    add(new THREE.BoxGeometry(0.058, 0.125, 0.25), vWhite, 0, -0.015, -0.08);
    add(new THREE.BoxGeometry(0.052, 0.05, 0.34), darkMetal, 0, 0.038, -0.02);
    // Thin folding stock
    add(new THREE.BoxGeometry(0.026, 0.022, 0.23), darkMetal, 0, 0.022, 0.21);
    add(new THREE.BoxGeometry(0.042, 0.1, 0.028), polymer, 0, -0.01, 0.33);
    // Rear grip
    add(new THREE.BoxGeometry(0.036, 0.11, 0.046), polymer, 0, -0.08, 0.08, 0.24);
    // Shrouded barrel ending at -0.31
    add(new THREE.BoxGeometry(0.032, 0.038, 0.13), darkMetal, 0, 0.018, -0.25);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, 0.06), brushed);
    bolt.position.set(0.03, 0.034, -0.04);
    g.add(bolt);
    boltMesh = bolt;
    boltRestZ = -0.04;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.155, 0.042), darkMetal);
    mag.position.set(0, -0.125, -0.11);
    mag.rotation.x = 0.18;
    magPivot.add(mag);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.02, -0.085, -0.16), new THREE.Vector3(0.012, -0.075, 0.08));
    }
    muzzlePoint.position.set(0, 0.018, -0.31);
    basePos = new THREE.Vector3(0.22, -0.22, -0.4);
    adsPos = new THREE.Vector3(0, -0.084, -0.26);
    scale = 0.72;
  } else if (weaponId === 'barrett') {
    const sand = matMetal(0x8c7b65, 0.38, 0.72);
    // Massive square anti-materiel receiver + vent slots
    add(new THREE.BoxGeometry(0.082, 0.105, 0.52), sand, 0, 0.01, 0.02);
    add(new THREE.BoxGeometry(0.072, 0.118, 0.24), darkMetal, 0, -0.01, 0.38);
    add(new THREE.BoxGeometry(0.044, 0.115, 0.055), polymer, 0, -0.085, 0.14, 0.18);
    // Heavy fluted barrel terminating at -0.96
    add(new THREE.CylinderGeometry(0.022, 0.028, 0.76, 12), darkMetal, 0, 0.025, -0.58, Math.PI / 2);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.11), brushed);
    bolt.position.set(0.046, 0.025, 0.02);
    g.add(bolt);
    boltMesh = bolt;
    boltRestZ = 0.02;
    // Heavy wide box mag
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.13), darkMetal);
    mag.position.set(0, -0.095, -0.08);
    magPivot.add(mag);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.034, -0.048, -0.28), new THREE.Vector3(0.015, -0.082, 0.14));
    }
    muzzlePoint.position.set(0, 0.025, -0.96);
    basePos = new THREE.Vector3(0.26, -0.24, -0.45);
    adsPos = new THREE.Vector3(0, -0.106, -0.25);
    scale = 2.05;
  } else if (weaponId === 'scout') {
    const slate = matPolymer(0x475569, 0.62, 0.25);
    // Sleek lightweight sniper stock
    add(new THREE.BoxGeometry(0.046, 0.074, 0.56), slate, 0, -0.01, 0.04);
    add(new THREE.BoxGeometry(0.044, 0.096, 0.22), slate, 0, -0.02, 0.36);
    add(new THREE.BoxGeometry(0.036, 0.105, 0.048), polymer, 0, -0.078, 0.16, 0.2);
    add(new THREE.CylinderGeometry(0.012, 0.015, 0.68, 12), brushed, 0, 0.026, -0.43, Math.PI / 2);
    const boltGroup = new THREE.Group();
    boltGroup.position.set(0, 0.032, 0.1);
    const bStem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.055, 8), brushed);
    bStem.position.set(0.032, 0, 0);
    bStem.rotation.z = Math.PI / 2;
    boltGroup.add(bStem);
    const bKnob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), polymer);
    bKnob.position.set(0.06, 0, 0);
    boltGroup.add(bKnob);
    g.add(boltGroup);
    boltMesh = boltGroup;
    boltRestZ = 0.1;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.088, 0.068), darkMetal);
    mag.position.set(0, -0.058, -0.03);
    magPivot.add(mag);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.024, -0.044, -0.22), new THREE.Vector3(0.012, -0.076, 0.15));
    }
    muzzlePoint.position.set(0, 0.026, -0.77);
    basePos = new THREE.Vector3(0.24, -0.22, -0.43);
    adsPos = new THREE.Vector3(0, -0.092, -0.23);
    scale = 1.25;
  } else if (weaponId === 'mk14') {
    const steelBody = matMetal(0x525b68, 0.34, 0.8);
    // Modernized aluminum EBR chassis
    add(new THREE.BoxGeometry(0.052, 0.078, 0.44), steelBody, 0, -0.004, -0.06);
    add(new THREE.BoxGeometry(0.042, 0.014, 0.42), darkMetal, 0, 0.044, -0.08);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), brushed, 0, 0.008, 0.26, Math.PI / 2);
    add(new THREE.BoxGeometry(0.046, 0.105, 0.095), polymer, 0, -0.005, 0.36);
    add(new THREE.BoxGeometry(0.038, 0.115, 0.05), polymer, 0, -0.082, 0.1, 0.24);
    add(new THREE.CylinderGeometry(0.013, 0.014, 0.56, 12), darkMetal, 0, 0.016, -0.48, Math.PI / 2);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.09), brushed);
    bolt.position.set(0.03, 0.022, 0.0);
    g.add(bolt);
    boltMesh = bolt;
    boltRestZ = 0.0;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.125, 0.074), darkMetal);
    mag.position.set(0, -0.082, -0.07);
    magPivot.add(mag);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.024, -0.048, -0.27), new THREE.Vector3(0.012, -0.08, 0.1));
    }
    muzzlePoint.position.set(0, 0.016, -0.76);
    basePos = new THREE.Vector3(0.24, -0.22, -0.44);
    adsPos = new THREE.Vector3(0, -0.092, -0.25);
    scale = 1.2;
  } else if (weaponId === 'm870') {
    // Classic pump-action tactical shotgun with wood stock + ribbed pump
    add(new THREE.BoxGeometry(0.056, 0.086, 0.3), darkMetal, 0, 0.008, 0.01);
    add(new THREE.BoxGeometry(0.046, 0.11, 0.28), wood, 0, -0.036, 0.27, -0.22);
    add(new THREE.BoxGeometry(0.048, 0.12, 0.024), polymer, 0, -0.06, 0.41);
    // Upper barrel + lower tubular magazine ending at -0.68
    add(new THREE.CylinderGeometry(0.018, 0.019, 0.56, 12), darkMetal, 0, 0.028, -0.4, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.016, 0.016, 0.48, 12), gunMetal, 0, -0.014, -0.36, Math.PI / 2);
    // Animated ribbed pump forend
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.2, 10), woodDark);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, -0.016, -0.29);
    g.add(pump);
    boltMesh = pump;
    boltRestZ = -0.29;
    // Barrel clamp band + bead front sight
    add(new THREE.BoxGeometry(0.038, 0.066, 0.018), brushed, 0, 0.008, -0.56);
    add(new THREE.SphereGeometry(0.006, 6, 6), reticleGlow, 0, 0.052, -0.66);
    magPivot.visible = false;
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.026, -0.046, -0.29), new THREE.Vector3(0.012, -0.068, 0.14));
    }
    muzzlePoint.position.set(0, 0.028, -0.68);
    basePos = new THREE.Vector3(0.24, -0.23, -0.42);
    adsPos = new THREE.Vector3(0, -0.072, -0.28);
    scale = 1.5;
  } else if (weaponId === 'aa12') {
    const matte = matPolymer(0x2a2f36, 0.78, 0.15);
    // Big blocky automatic shotgun + iconic drum magazine
    add(new THREE.BoxGeometry(0.066, 0.112, 0.58), matte, 0, 0.004, 0.02);
    add(new THREE.BoxGeometry(0.064, 0.125, 0.18), matte, 0, -0.01, 0.34);
    add(new THREE.BoxGeometry(0.042, 0.118, 0.052), polymer, 0, -0.088, 0.08, 0.22);
    add(new THREE.CylinderGeometry(0.023, 0.024, 0.28, 12), darkMetal, 0, 0.02, -0.39, Math.PI / 2);
    add(new THREE.BoxGeometry(0.042, 0.03, 0.05), darkMetal, 0, 0.072, -0.22);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.024, 0.06), brushed);
    bolt.position.set(0.036, 0.03, -0.06);
    g.add(bolt);
    boltMesh = bolt;
    boltRestZ = -0.06;
    // Large cylindrical drum magazine
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 16), darkMetal);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.115, -0.11);
    magPivot.add(drum);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.028, -0.052, -0.24), new THREE.Vector3(0.012, -0.082, 0.08));
    }
    muzzlePoint.position.set(0, 0.02, -0.53);
    basePos = new THREE.Vector3(0.25, -0.23, -0.42);
    adsPos = new THREE.Vector3(0, -0.088, -0.27);
    scale = 1.3;
  } else if (weaponId === 'm249') {
    const lmgOlive = matPolymer(0x4b5545, 0.72, 0.18);
    // Heavy wide machine gun receiver + vented barrel shroud + top feed cover
    add(new THREE.BoxGeometry(0.084, 0.105, 0.44), darkMetal, 0, 0.008, -0.02);
    add(new THREE.BoxGeometry(0.078, 0.026, 0.28), gunMetal, 0, 0.068, 0.02);
    add(new THREE.BoxGeometry(0.064, 0.115, 0.25), polymer, 0, -0.012, 0.3);
    add(new THREE.BoxGeometry(0.042, 0.118, 0.052), polymer, 0, -0.088, 0.14, 0.2);
    // Vented heat shield & heavy barrel ending at -0.71
    add(new THREE.BoxGeometry(0.062, 0.062, 0.28), gunMetal, 0, 0.018, -0.34);
    add(new THREE.CylinderGeometry(0.016, 0.018, 0.39, 12), brushed, 0, 0.02, -0.52, Math.PI / 2);
    // Carry handle
    add(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 6), brushed, 0.042, 0.085, -0.18, Math.PI / 2);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.06), brushed);
    bolt.position.set(0.048, 0.02, -0.02);
    g.add(bolt);
    boltMesh = bolt;
    boltRestZ = -0.02;
    // Giant 100-rd ammo box underneath + linked brass ammo belt
    const boxMag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.14), lmgOlive);
    boxMag.position.set(0, -0.11, -0.09);
    magPivot.add(boxMag);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, 0.02), brassMat);
    belt.position.set(-0.045, 0.04, -0.09);
    magPivot.add(belt);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.036, -0.056, -0.28), new THREE.Vector3(0.014, -0.084, 0.14));
    }
    muzzlePoint.position.set(0, 0.02, -0.71);
    basePos = new THREE.Vector3(0.26, -0.25, -0.45);
    adsPos = new THREE.Vector3(0, -0.106, -0.28);
    scale = 1.25;
  } else if (weaponId === 'deagle') {
    const chrome = matMetal(0xcbd5e1, 0.14, 0.96);
    // Iconic massive triangular chrome Desert Eagle slide & barrel ending at -0.22
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.054, 0.27), chrome);
    slide.position.set(0, 0.036, -0.08);
    g.add(slide);
    boltMesh = slide;
    boltRestZ = -0.08;
    add(new THREE.BoxGeometry(0.044, 0.038, 0.24), chrome, 0, -0.002, -0.06);
    add(new THREE.BoxGeometry(0.038, 0.125, 0.058), polymer, 0, -0.066, 0.04, 0.26);
    add(new THREE.BoxGeometry(0.012, 0.014, 0.018), reticleGlow, 0, 0.068, -0.19);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.095, 0.042), darkMetal);
    mag.position.set(0, -0.082, 0.048);
    mag.rotation.x = 0.25;
    magPivot.add(mag);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.03, -0.058, 0.02), new THREE.Vector3(0.018, -0.064, 0.04), true);
    }
    muzzlePoint.position.set(0, 0.036, -0.22);
    basePos = new THREE.Vector3(0.21, -0.21, -0.35);
    adsPos = new THREE.Vector3(0, -0.072, -0.26);
    scale = 1.15;
  } else {
    // P92 Tactical Pistol with animated slide ending at -0.19
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.04, 0.2), brushed);
    slide.position.set(0, 0.03, -0.05);
    g.add(slide);
    boltMesh = slide;
    boltRestZ = -0.05;
    add(new THREE.BoxGeometry(0.034, 0.032, 0.19), polymer, 0, -0.002, -0.04);
    add(new THREE.BoxGeometry(0.032, 0.11, 0.046), polymer, 0, -0.058, 0.035, 0.22);
    add(new THREE.CylinderGeometry(0.009, 0.009, 0.055, 8), darkMetal, 0, 0.032, -0.165, Math.PI / 2);
    add(new THREE.BoxGeometry(0.008, 0.012, 0.012), greenGlow, 0, 0.054, -0.13);
    // Tactical underbarrel light
    add(new THREE.BoxGeometry(0.024, 0.022, 0.055), darkMetal, 0, -0.022, -0.11);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.082, 0.034), darkMetal);
    mag.position.set(0, -0.075, 0.04);
    mag.rotation.x = 0.22;
    magPivot.add(mag);
    g.add(magPivot);
    if (includeHands) {
      handRefs = addFirstPersonHands(g, new THREE.Vector3(-0.026, -0.052, 0.02), new THREE.Vector3(0.016, -0.056, 0.035), true);
    }
    muzzlePoint.position.set(0, 0.032, -0.19);
    basePos = new THREE.Vector3(0.2, -0.21, -0.35);
    adsPos = new THREE.Vector3(0, -0.062, -0.26);
    scale = 0.68;
  }

  // Apply modular Picatinny rails, receiver hardware & customized attachments
  const attachResult = applyCustomAttachments(weaponId, g, magPivot, muzzlePoint, custom, {
    darkMetal,
    gunMetal,
    brushed,
    polymer,
    lens: lensMat,
    reticleRed: reticleGlow,
    reticleGreen: greenGlow,
    brass: brassMat,
    tape: tapeMat,
  });

  // Adjust ADS slightly for chosen optic and adjust support hand for equipped foregrip
  adsPos.y += attachResult.extraAdsY;
  const spec = WEAPON_MOUNTS[weaponId];
  const effectiveScale = attachResult.suppressed ? scale * 0.45 : scale;
  const flashMesh = makeMuzzleFlash(effectiveScale, fxTheme);
  muzzlePoint.add(flashMesh);
  g.add(muzzlePoint);

  const leftHandRest = handRefs ? handRefs.leftHand.position.clone() : new THREE.Vector3(-0.024, -0.045, -0.24);
  leftHandRest.y += attachResult.handOffsetY;
  if (handRefs) {
    handRefs.leftHand.position.copy(leftHandRest);
  }
  const leftHandMagTarget = new THREE.Vector3(spec.magPos[0] - 0.01, spec.magPos[1] - 0.02, spec.magPos[2] + 0.02);
  const leftHandBoltTarget = new THREE.Vector3(
    spec.boltTargetOffset[0],
    spec.boltTargetOffset[1],
    spec.boltTargetOffset[2]
  );

  const dispose = () => {
    const mats = new Set<THREE.Material>();
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => mats.add(m));
        else if (mesh.material) mats.add(mesh.material);
      }
    });
    for (const m of mats) m.dispose();
  };

  return {
    group: g,
    muzzlePoint,
    flashMesh,
    magMesh: magPivot,
    boltMesh,
    boltRestZ,
    basePos,
    adsPos,
    leftHand: handRefs?.leftHand ?? null,
    rightHand: handRefs?.rightHand ?? null,
    leftHandRest,
    leftHandMagTarget,
    leftHandBoltTarget,
    suppressed: attachResult.suppressed,
    skin,
    fxTheme,
    dispose,
  };
}

export interface OperatorRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  weaponMount: THREE.Group;
  nameSprite: THREE.Sprite | null;
  currentWeapon: WeaponId;
  characterId: CharacterId;
  flashMaterials: THREE.MeshStandardMaterial[];
  muzzleFlash: THREE.Group;
  setWeapon: (w: WeaponId) => void;
  setFlash: (active: boolean) => void;
  triggerMuzzleFlash: () => void;
  recoilKick: number;
  dispose: () => void;
}

const camoTexCache = new Map<string, THREE.CanvasTexture>();
let kevlarTexCache: THREE.CanvasTexture | null = null;

function colorToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function shadeRgb([r, g, b]: [number, number, number], mult: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * mult)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

function getCamoTexture(
  baseHex: number,
  pattern: CharacterDef['camoPattern'],
  accentHex: number
): THREE.CanvasTexture {
  const key = `${baseHex}-${pattern}-${accentHex}`;
  const cached = camoTexCache.get(key);
  if (cached) return cached;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rgb = colorToRgb(baseHex);
  ctx.fillStyle = shadeRgb(rgb, 1.0);
  ctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random generator
  let seed = (baseHex ^ 0x5f3759df) >>> 0;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Camouflage patterns
  if (pattern === 'digital') {
    for (let i = 0; i < 240; i++) {
      const m = i % 3 === 0 ? 0.68 : i % 3 === 1 ? 1.24 : 0.84;
      ctx.fillStyle = shadeRgb(rgb, m);
      const w = 10 + Math.floor(rand() * 22);
      const h = 8 + Math.floor(rand() * 14);
      ctx.fillRect(Math.floor(rand() * size), Math.floor(rand() * size), w, h);
    }
  } else if (pattern === 'woodland' || pattern === 'urban' || pattern === 'arctic') {
    const tints =
      pattern === 'arctic'
        ? [1.35, 1.15, 0.72, 0.58]
        : pattern === 'urban'
          ? [0.62, 0.8, 1.22, 1.4]
          : [0.64, 0.82, 1.18, 0.52];
    for (let i = 0; i < 64; i++) {
      ctx.fillStyle = shadeRgb(rgb, tints[i % tints.length]);
      ctx.beginPath();
      const x = rand() * size;
      const y = rand() * size;
      ctx.ellipse(x, y, 12 + rand() * 28, 8 + rand() * 18, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'stripe') {
    ctx.strokeStyle = shadeRgb(rgb, 0.8);
    ctx.lineWidth = 3;
    for (let i = -size; i < size * 2; i += 18) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size * 0.45, size);
      ctx.stroke();
    }
  }

  // Subtle ripstop fabric weave lines for authentic close-up realism
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Seam/pocket stitching lines
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  camoTexCache.set(key, tex);
  return tex;
}

function getKevlarTexture(): THREE.CanvasTexture {
  if (kevlarTexCache) return kevlarTexCache;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2c323a';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = (x + y) % 16 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(x, y, 7, 7);
    }
  }
  // Horizontal MOLLE webbing rows
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  for (let y = 16; y < size; y += 24) {
    ctx.fillRect(0, y, size, 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  kevlarTexCache = tex;
  return tex;
}

function makeNameplateSprite(name: string, team: TeamId, isBot: boolean): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const label = isBot ? `[BOT] ${name}` : name;
  ctx.font = 'bold 26px sans-serif';
  const tw = Math.min(240, ctx.measureText(label).width + 24);
  ctx.fillStyle = 'rgba(8, 12, 18, 0.82)';
  ctx.fillRect((256 - tw) / 2, 12, tw, 38);
  ctx.fillStyle = team === 'alpha' ? '#38bdf8' : '#ef4444';
  ctx.fillRect((256 - tw) / 2, 47, tw, 3);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 31);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.6, 0.4, 1);
  sprite.position.set(0, 2.26, 0);
  sprite.renderOrder = 10;
  return sprite;
}

function addMedCross(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1): void {
  const bg = new THREE.Mesh(
    new THREE.BoxGeometry(0.11 * scale, 0.11 * scale, 0.015 * scale),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 })
  );
  bg.position.set(x, y, z);
  parent.add(bg);
  const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  const v = new THREE.Mesh(new THREE.BoxGeometry(0.026 * scale, 0.078 * scale, 0.02 * scale), red);
  v.position.set(x, y, z + 0.004 * scale * Math.sign(z || 1));
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.078 * scale, 0.026 * scale, 0.02 * scale), red);
  h.position.set(x, y, z + 0.004 * scale * Math.sign(z || 1));
  parent.add(v, h);
}

export function buildOperatorRig(
  name: string,
  team: TeamId,
  isBot: boolean,
  initialWeapon: WeaponId,
  showNameplate: boolean,
  characterId: CharacterId = 'vanguard'
): OperatorRig {
  const def = CHARACTERS[sanitizeCharacterId(characterId)];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group(); // pelvis / drop pivot
  root.add(bodyGroup);

  const isAlpha = team === 'alpha';
  const suitHex = isAlpha ? def.suitColorAlpha : def.suitColorBravo;
  const accentHex = isAlpha ? def.accentAlpha : def.accentBravo;
  const visorHex = isAlpha ? def.visorColorAlpha : def.visorColorBravo;

  const camoTex = getCamoTexture(suitHex, def.camoPattern, accentHex);
  const kevlarTex = getKevlarTexture();

  const suitMat = new THREE.MeshStandardMaterial({
    map: camoTex,
    roughness: 0.9,
    metalness: 0.04,
  });
  const suitDarkMat = new THREE.MeshStandardMaterial({
    color: suitHex,
    roughness: 0.92,
    metalness: 0.02,
  });
  suitDarkMat.color.multiplyScalar(0.7);

  const vestMat = new THREE.MeshStandardMaterial({
    color: def.vestColor,
    map: kevlarTex,
    roughness: 0.68,
    metalness: 0.14,
  });
  const gearMat = new THREE.MeshStandardMaterial({
    color: def.gearColor,
    roughness: 0.72,
    metalness: 0.18,
  });
  const metalMat = matMetal(0x2b323b, 0.28, 0.85);
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.42,
    metalness: 0.26,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: def.skinTone,
    roughness: 0.78,
    metalness: 0.02,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: def.gloveColor,
    roughness: 0.58,
    metalness: 0.16,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: def.bootColor,
    roughness: 0.52,
    metalness: 0.1,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x101114,
    roughness: 0.95,
    metalness: 0.04,
  });
  const balaclavaMat = new THREE.MeshStandardMaterial({
    color: 0x181c21,
    roughness: 0.92,
    metalness: 0.02,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: visorHex,
    emissive: def.headgear === 'officer_beret' ? 0x000000 : accentHex,
    emissiveIntensity: def.headgear === 'officer_beret' ? 0 : 0.42,
    roughness: 0.08,
    metalness: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const flashMaterials = [suitMat, vestMat, accentMat, gearMat];

  // -------------------- PELVIS & TACTICAL BELT --------------------
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.175, 0.17, 12), suitDarkMat);
  pelvis.position.set(0, 0.87, 0);
  pelvis.scale.set(1.18, 1, 0.84);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  bodyGroup.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.198, 0.068, 14), vestMat);
  belt.position.set(0, 0.92, 0);
  belt.scale.set(1.2, 1, 0.86);
  belt.castShadow = true;
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.058, 0.036), metalMat);
  buckle.position.set(0, 0.92, -0.178);
  bodyGroup.add(buckle);

  // Drop-leg pistol holster (right) & dump pouch (left)
  const holster = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.19, 0.12), vestMat);
  holster.position.set(0.24, 0.72, -0.02);
  holster.rotation.z = -0.08;
  bodyGroup.add(holster);
  const dumpPouch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.14, 0.11), gearMat);
  dumpPouch.position.set(-0.23, 0.84, 0.04);
  bodyGroup.add(dumpPouch);

  // -------------------- TORSO GROUP (articulated spine) --------------------
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.95, 0);
  bodyGroup.add(torsoGroup);

  const ts = def.torsoScale;
  const ss = def.shoulderScale;

  // Sculpted upper torso & tapered waist
  const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.19 * ts, 0.175 * ts, 0.22, 12), suitMat);
  abdomen.position.set(0, 0.12, 0);
  abdomen.scale.set(1.18, 1, 0.8);
  abdomen.castShadow = true;
  abdomen.receiveShadow = true;
  torsoGroup.add(abdomen);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.225 * ss, 0.195 * ts, 0.34, 12), suitMat);
  chest.position.set(0, 0.35, 0);
  chest.scale.set(1.24, 1, 0.8);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torsoGroup.add(chest);

  // Rounded collar / trapezius yoke
  const traps = new THREE.Mesh(new THREE.SphereGeometry(0.22 * ss, 12, 8), suitDarkMat);
  traps.scale.set(1.15, 0.42, 0.72);
  traps.position.set(0, 0.50, 0);
  traps.castShadow = true;
  torsoGroup.add(traps);

  // Front & back contoured ballistic plate carrier
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.35 * ts, 0.36, 0.08), vestMat);
  frontPlate.position.set(0, 0.32, -0.145 * ts);
  frontPlate.rotation.x = -0.05;
  frontPlate.castShadow = true;
  torsoGroup.add(frontPlate);

  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.35 * ts, 0.36, 0.078), vestMat);
  backPlate.position.set(0, 0.32, 0.142 * ts);
  backPlate.rotation.x = 0.04;
  backPlate.castShadow = true;
  torsoGroup.add(backPlate);

  // Cummerbund wraparound sides
  for (const sx of [-1, 1]) {
    const cumm = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.19, 0.25 * ts), vestMat);
    cumm.position.set(sx * 0.205 * ts, 0.24, 0);
    torsoGroup.add(cumm);

    // Shoulder carrier straps + quick-release buckle
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.05, 0.34 * ts), gearMat);
    strap.position.set(sx * 0.125 * ts, 0.505, 0);
    torsoGroup.add(strap);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.03), metalMat);
    clip.position.set(sx * 0.125 * ts, 0.46, -0.165 * ts);
    torsoGroup.add(clip);
  }

  // Team identification patch/band on chest & shoulders
  const chestPatch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.046, 0.022), accentMat);
  chestPatch.position.set(0, 0.42, -0.192 * ts);
  torsoGroup.add(chestPatch);

  // Magazine pouches with subtle curved mag tips visible
  for (const px of [-0.105, 0, 0.105]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.135, 0.058), gearMat);
    pouch.position.set(px * ts, 0.21, -0.195 * ts);
    pouch.castShadow = true;
    torsoGroup.add(pouch);
    const magTop = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.032, 0.038), metalMat);
    magTop.position.set(px * ts, 0.282, -0.195 * ts);
    torsoGroup.add(magTop);
  }

  // Radio shoulder PTT & frag grenade on vest
  const gren = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.085, 8), matPolymer(0x4b5544, 0.72, 0.2));
  gren.position.set(-0.145 * ts, 0.34, -0.195 * ts);
  torsoGroup.add(gren);

  // Character-specific torso gear
  if (def.headgear === 'riot_eod') {
    // Heavy ballistic collar + groin apron
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.215, 0.11, 12), vestMat);
    collar.position.set(0, 0.54, 0);
    collar.scale.set(1.08, 1, 0.92);
    torsoGroup.add(collar);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.045), vestMat);
    apron.position.set(0, 0.03, -0.18 * ts);
    torsoGroup.add(apron);
  } else if (def.headgear === 'gasmask_beret') {
    // Diagonal shotgun shell bandolier
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.028), vestMat);
    band.position.set(0, 0.34, -0.195 * ts);
    band.rotation.z = 0.72;
    torsoGroup.add(band);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.45, metalness: 0.2 });
    for (let s = -2; s <= 2; s++) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.046, 6), shellMat);
      sh.rotation.z = 0.72 + Math.PI / 2;
      sh.position.set(s * 0.046, 0.34 + s * 0.038, -0.212 * ts);
      torsoGroup.add(sh);
    }
  } else if (def.headgear === 'cap_headset') {
    addMedCross(torsoGroup, 0.095 * ts, 0.39, -0.194 * ts, 0.95);
  } else if (def.headgear === 'officer_beret') {
    // Desert shemagh scarf around neck + shoulder epaulettes
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.055, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xa69478, roughness: 0.95 })
    );
    scarf.rotation.x = Math.PI / 2 + 0.12;
    scarf.position.set(0, 0.51, -0.01);
    torsoGroup.add(scarf);
    for (const sx of [-1, 1]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.045), accentMat);
      ep.position.set(sx * 0.22 * ss, 0.525, 0);
      torsoGroup.add(ep);
    }
  } else if (def.headgear === 'hood_mask') {
    // Draped stealth shoulder mantle
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.31, 0.19, 12), suitDarkMat);
    mantle.scale.set(1.18, 1, 0.85);
    mantle.position.set(0, 0.45, 0.03);
    mantle.castShadow = true;
    torsoGroup.add(mantle);
  }

  // -------------------- BACKPACK / PACK VARIANT --------------------
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.31, 0.225 * ts);
  torsoGroup.add(packGroup);

  if (def.packStyle === 'medkit') {
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.34, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 })
    );
    pack.castShadow = true;
    packGroup.add(pack);
    addMedCross(packGroup, 0, 0.02, 0.075, 1.45);
  } else if (def.packStyle === 'heavy') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.40, 0.18), vestMat);
    pack.castShadow = true;
    packGroup.add(pack);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.025), accentMat);
    bar.position.set(0, 0.12, 0.095);
    packGroup.add(bar);
  } else if (def.packStyle === 'stealth') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.09), suitDarkMat);
    pack.castShadow = true;
    packGroup.add(pack);
  } else {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.13), gearMat);
    pack.castShadow = true;
    packGroup.add(pack);
    const topPouch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.15), vestMat);
    topPouch.position.set(0, 0.12, 0.01);
    packGroup.add(topPouch);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.02), accentMat);
    strip.position.set(0, -0.02, 0.072);
    packGroup.add(strip);
    if (def.packStyle === 'radio' || def.packStyle === 'command') {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.42, 6), metalMat);
      ant.position.set(0.095, 0.34, 0.01);
      packGroup.add(ant);
    }
    if (def.packStyle === 'command') {
      const ant2 = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.32, 6), metalMat);
      ant2.position.set(-0.095, 0.29, 0.01);
      packGroup.add(ant2);
    }
  }

  // -------------------- HEAD & UNIQUE HEADGEAR --------------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.61, 0);
  torsoGroup.add(headGroup);

  // Anatomical neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.11, 10), def.headgear === 'cap_headset' || def.headgear === 'officer_beret' ? skinMat : balaclavaMat);
  neck.position.set(0, -0.04, 0);
  headGroup.add(neck);

  // Sculpted head / cranium & jaw
  const headMat = def.headgear === 'cap_headset' || def.headgear === 'officer_beret' ? skinMat : balaclavaMat;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.128, 14, 12), headMat);
  skull.scale.set(0.92, 1.06, 1.0);
  skull.position.set(0, 0.065, 0);
  skull.castShadow = true;
  headGroup.add(skull);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.072, 0.095, 10), headMat);
  jaw.position.set(0, -0.012, -0.022);
  jaw.scale.set(0.96, 1, 0.92);
  headGroup.add(jaw);

  // Subtle realistic skin eye-slit strip on balaclava characters
  if (def.headgear === 'helmet_nvg' || def.headgear === 'hood_mask') {
    const eyesBand = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.042, 0.04), skinMat);
    eyesBand.position.set(0, 0.072, -0.106);
    headGroup.add(eyesBand);
  }

  // Unique headgear silhouette per operator
  if (def.headgear === 'helmet_nvg') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      vestMat
    );
    dome.scale.set(0.96, 0.96, 1.06);
    dome.position.set(0, 0.078, 0.008);
    dome.castShadow = true;
    headGroup.add(dome);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.015, 6, 18), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.115, 0.005);
    headGroup.add(band);
    // Flip-down dual NVG mount
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.046, 0.04), metalMat);
    mount.position.set(0, 0.14, -0.135);
    headGroup.add(mount);
    for (const sx of [-0.036, 0.036]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.078, 10), metalMat);
      tube.rotation.x = Math.PI / 2 + 0.12;
      tube.position.set(sx, 0.088, -0.152);
      headGroup.add(tube);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 10), visorMat);
      lens.rotation.y = Math.PI;
      lens.position.set(sx, 0.084, -0.193);
      headGroup.add(lens);
    }
    // Tactical ear-pro headset cups
    for (const sx of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.044, 10), gearMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx * 0.132, 0.048, 0);
      headGroup.add(cup);
    }
  } else if (def.headgear === 'hood_mask') {
    // Draped stealth hood framing the skull face
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.158, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72),
      suitDarkMat
    );
    hood.scale.set(0.98, 1.04, 1.15);
    hood.position.set(0, 0.072, 0.032);
    hood.castShadow = true;
    headGroup.add(hood);
    // White skull-mask jaw print accent
    const maskPrint = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.068, 0.025),
      new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.9 })
    );
    maskPrint.position.set(0, 0.012, -0.118);
    headGroup.add(maskPrint);
    // Monocular night-vision lens
    const mono = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.027, 0.082, 10), metalMat);
    mono.rotation.x = Math.PI / 2;
    mono.position.set(0.036, 0.082, -0.152);
    headGroup.add(mono);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.021, 10), visorMat);
    lens.rotation.y = Math.PI;
    lens.position.set(0.036, 0.082, -0.194);
    headGroup.add(lens);
  } else if (def.headgear === 'riot_eod') {
    // Massive heavy armored helmet & lowered blast shield
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.172, 14, 12), vestMat);
    shell.scale.set(1.02, 1.02, 1.08);
    shell.position.set(0, 0.08, 0.005);
    shell.castShadow = true;
    headGroup.add(shell);
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.168, 0.164, 0.185, 14, 1, false, Math.PI * 0.62, Math.PI * 0.76),
      metalMat
    );
    shield.position.set(0, 0.065, -0.015);
    headGroup.add(shield);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.042, 0.022), visorMat);
    slit.position.set(0, 0.085, -0.176);
    headGroup.add(slit);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.03), accentMat);
    band.position.set(0, 0.158, -0.145);
    headGroup.add(band);
  } else if (def.headgear === 'cap_headset') {
    // Tactical operator baseball cap
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      suitMat
    );
    cap.position.set(0, 0.092, 0);
    cap.castShadow = true;
    headGroup.add(cap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.016, 0.12), suitDarkMat);
    brim.position.set(0, 0.105, -0.135);
    brim.rotation.x = 0.08;
    headGroup.add(brim);
    // Ballistic wrap goggles/glasses
    const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.042, 0.05), visorMat);
    glasses.position.set(0, 0.072, -0.108);
    headGroup.add(glasses);
    // Headset & boom mic
    for (const sx of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 10), vestMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx * 0.126, 0.05, 0);
      headGroup.add(cup);
    }
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.11, 6), metalMat);
    mic.rotation.set(0, 0.4, Math.PI / 2);
    mic.position.set(-0.07, 0.015, -0.115);
    headGroup.add(mic);
    addMedCross(headGroup, 0, 0.155, -0.115, 0.55);
  } else if (def.headgear === 'gasmask_beret') {
    // Tactical helmet dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      vestMat
    );
    dome.position.set(0, 0.082, 0.005);
    dome.castShadow = true;
    headGroup.add(dome);
    // Full gas mask snout + twin filter canisters + round tinted lenses
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.09, 10), balaclavaMat);
    snout.rotation.x = Math.PI / 2 - 0.18;
    snout.position.set(0, 0.002, -0.13);
    headGroup.add(snout);
    for (const sx of [-1, 1]) {
      const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.058, 12), gearMat);
      filter.rotation.set(Math.PI / 2 - 0.18, sx * -0.5, 0);
      filter.position.set(sx * 0.075, -0.005, -0.125);
      headGroup.add(filter);
      const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 12), metalMat);
      lensRing.position.set(sx * 0.046, 0.068, -0.124);
      headGroup.add(lensRing);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.031, 12), visorMat);
      lens.rotation.y = Math.PI;
      lens.position.set(sx * 0.046, 0.068, -0.129);
      headGroup.add(lens);
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.28), accentMat);
    band.position.set(0, 0.11, 0.006);
    headGroup.add(band);
  } else {
    // Officer tilted beret + metallic badge + dark sunglasses
    const beret = new THREE.Mesh(new THREE.SphereGeometry(0.148, 14, 10), accentMat);
    beret.scale.set(1.06, 0.44, 1.06);
    beret.rotation.z = 0.24;
    beret.position.set(0.015, 0.155, 0.005);
    beret.castShadow = true;
    headGroup.add(beret);
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.036, 0.018),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 })
    );
    badge.position.set(-0.02, 0.155, -0.132);
    headGroup.add(badge);
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.178, 0.04, 0.045), visorMat);
    shades.position.set(0, 0.072, -0.106);
    headGroup.add(shades);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.036), skinMat);
    nose.position.set(0, 0.042, -0.12);
    headGroup.add(nose);
  }

  // -------------------- ARTICULATED ARMS (upper + elbow/forearm + gloves) --------------------
  const makeArm = (sx: number): { arm: THREE.Group; forearm: THREE.Group } => {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.275 * ss, 0.455, 0);

    // Deltoid shoulder cap & armored pauldron
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.088 * ss, 10, 8), suitDarkMat);
    arm.add(shoulderCap);
    const pauldron = new THREE.Mesh(
      new THREE.BoxGeometry(0.11 * ss, 0.11, 0.155 * ss),
      def.headgear === 'riot_eod' ? vestMat : accentMat
    );
    pauldron.position.set(sx * 0.028, 0.015, 0);
    pauldron.rotation.z = sx * -0.18;
    pauldron.castShadow = true;
    arm.add(pauldron);

    // Tapered upper arm sleeve
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068 * ss, 0.058 * ss, 0.27, 10), suitMat);
    upper.position.set(0, -0.135, 0);
    upper.castShadow = true;
    arm.add(upper);

    // Articulated elbow / forearm pivot
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.265, 0);
    arm.add(forearm);

    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), vestMat);
    forearm.add(elbowPad);

    const lower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.044, 0.25, 10),
      def.headgear === 'cap_headset' ? skinMat : suitMat
    );
    lower.position.set(0, -0.125, 0);
    lower.castShadow = true;
    forearm.add(lower);

    // Gloved tactical hand
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.046, 0.042, 8), gearMat);
    wrist.position.set(0, -0.245, 0);
    forearm.add(wrist);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.082), gloveMat);
    hand.position.set(0, -0.30, 0);
    forearm.add(hand);

    return { arm, forearm };
  };

  const leftArmBuilt = makeArm(-1);
  const rightArmBuilt = makeArm(1);
  // Natural tactical rifle-ready base pose
  leftArmBuilt.arm.rotation.set(0.75, -0.22, -0.18);
  leftArmBuilt.forearm.rotation.set(1.05, 0.2, 0.15);
  rightArmBuilt.arm.rotation.set(0.88, 0.12, 0.08);
  rightArmBuilt.forearm.rotation.set(0.68, -0.1, -0.05);
  torsoGroup.add(leftArmBuilt.arm, rightArmBuilt.arm);

  // -------------------- ARTICULATED LEGS (thigh + knee/shin + boots) --------------------
  const makeLeg = (sx: number): { leg: THREE.Group; shin: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.118, 0.84, 0);

    // Rounded thigh
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.078, 0.41, 10), suitMat);
    thigh.position.set(0, -0.205, 0);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    leg.add(thigh);

    // Cargo pocket on outer thigh
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.135, 0.11), gearMat);
    pocket.position.set(sx * 0.082, -0.2, 0);
    leg.add(pocket);

    // Articulated knee & shin pivot
    const shin = new THREE.Group();
    shin.position.set(0, -0.405, 0);
    leg.add(shin);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.105, 0.058), vestMat);
    kneePad.position.set(0, 0.0, -0.072);
    shin.add(kneePad);
    const kneeAccent = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.025, 0.022), accentMat);
    kneeAccent.position.set(0, 0.025, -0.098);
    shin.add(kneeAccent);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.058, 0.34, 10), suitDarkMat);
    lower.position.set(0, -0.17, 0);
    lower.castShadow = true;
    lower.receiveShadow = true;
    shin.add(lower);

    // Combat lace-up boot with lug sole & rounded toe cap
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.068, 0.13, 10), bootMat);
    bootShaft.position.set(0, -0.34, 0);
    bootShaft.castShadow = true;
    shin.add(bootShaft);
    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.092, 0.24), bootMat);
    bootFoot.position.set(0, -0.39, -0.048);
    bootFoot.castShadow = true;
    shin.add(bootFoot);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.032, 0.255), soleMat);
    sole.position.set(0, -0.422, -0.048);
    shin.add(sole);

    return { leg, shin };
  };

  const leftLegBuilt = makeLeg(-1);
  const rightLegBuilt = makeLeg(1);
  bodyGroup.add(leftLegBuilt.leg, rightLegBuilt.leg);

  // -------------------- THIRD-PERSON WEAPON MOUNT --------------------
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.20, 0.26, -0.26);
  torsoGroup.add(weaponMount);

  let currentWeapon: WeaponId = initialWeapon;
  let currentModel = buildWeaponModel(initialWeapon, false);
  currentModel.group.scale.setScalar(0.84);
  weaponMount.add(currentModel.group);

  let flashHideTimer = 0;

  const nameSprite = showNameplate ? makeNameplateSprite(name, team, isBot) : null;
  if (nameSprite) root.add(nameSprite);

  return {
    root,
    bodyGroup,
    torsoGroup,
    headGroup,
    leftArm: leftArmBuilt.arm,
    rightArm: rightArmBuilt.arm,
    leftForearm: leftArmBuilt.forearm,
    rightForearm: rightArmBuilt.forearm,
    leftLeg: leftLegBuilt.leg,
    rightLeg: rightLegBuilt.leg,
    leftShin: leftLegBuilt.shin,
    rightShin: rightLegBuilt.shin,
    weaponMount,
    nameSprite,
    currentWeapon,
    characterId: def.id,
    flashMaterials,
    muzzleFlash: currentModel.flashMesh,
    setWeapon(w: WeaponId) {
      if (w === this.currentWeapon) return;
      weaponMount.remove(currentModel.group);
      currentModel = buildWeaponModel(w, false);
      currentModel.group.scale.setScalar(0.84);
      weaponMount.add(currentModel.group);
      this.currentWeapon = w;
      this.muzzleFlash = currentModel.flashMesh;
    },
    setFlash(active: boolean) {
      for (const m of flashMaterials) {
        m.emissive.setHex(active ? 0xffffff : 0x000000);
        m.emissiveIntensity = active ? 0.55 : 0;
      }
    },
    recoilKick: 0,
    triggerMuzzleFlash() {
      currentModel.flashMesh.visible = true;
      currentModel.flashMesh.rotation.z = Math.random() * Math.PI * 2;
      this.recoilKick = 0.14;
      window.clearTimeout(flashHideTimer);
      flashHideTimer = window.setTimeout(() => {
        currentModel.flashMesh.visible = false;
      }, 55);
    },
    dispose() {
      window.clearTimeout(flashHideTimer);
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          const m = mesh.material;
          if (m && !Array.isArray(m)) {
            m.dispose();
          }
        } else if ((obj as THREE.Sprite).isSprite) {
          const sm = (obj as THREE.Sprite).material as THREE.SpriteMaterial;
          sm.map?.dispose();
          sm.dispose();
        }
      });
    },
  };
}
