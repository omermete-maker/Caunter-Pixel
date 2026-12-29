import { BoxDef, MapDef, MapId, RampDef } from './types.ts';

const colKalesiBoxes: BoxDef[] = [
  // Outer fortress perimeter walls (thick sandstone bastions with crenelations)
  { x: 0, y: 0, z: -31, w: 66, h: 7.2, d: 2.4, mat: 'sandstone' },
  { x: 0, y: 7.2, z: -31, w: 66, h: 0.45, d: 2.9, mat: 'terracotta' },
  { x: 0, y: 0, z: 31, w: 66, h: 7.2, d: 2.4, mat: 'sandstone' },
  { x: 0, y: 7.2, z: 31, w: 66, h: 0.45, d: 2.9, mat: 'terracotta' },
  { x: -32, y: 0, z: 0, w: 2.4, h: 7.2, d: 64, mat: 'sandstone' },
  { x: -32, y: 7.2, z: 0, w: 2.9, h: 0.45, d: 64, mat: 'terracotta' },
  { x: 32, y: 0, z: 0, w: 2.4, h: 7.2, d: 64, mat: 'sandstone' },
  { x: 32, y: 7.2, z: 0, w: 2.9, h: 0.45, d: 64, mat: 'terracotta' },

  // Corner watchtowers (elevated silhouettes)
  { x: -29, y: 0, z: -28, w: 6, h: 10.5, d: 6, mat: 'sandstone_dark' },
  { x: -29, y: 10.5, z: -28, w: 6.7, h: 0.55, d: 6.7, mat: 'terracotta' },
  { x: 29, y: 0, z: -28, w: 6, h: 10.5, d: 6, mat: 'sandstone_dark' },
  { x: 29, y: 10.5, z: -28, w: 6.7, h: 0.55, d: 6.7, mat: 'terracotta' },
  { x: -29, y: 0, z: 28, w: 6, h: 10.5, d: 6, mat: 'sandstone_dark' },
  { x: -29, y: 10.5, z: 28, w: 6.7, h: 0.55, d: 6.7, mat: 'terracotta' },
  { x: 29, y: 0, z: 28, w: 6, h: 10.5, d: 6, mat: 'sandstone_dark' },
  { x: 29, y: 10.5, z: 28, w: 6.7, h: 0.55, d: 6.7, mat: 'terracotta' },

  // Central elevated citadel bridge / sniper platform (y=3.2)
  { x: 0, y: 0, z: 0, w: 12, h: 3.2, d: 6, mat: 'sandstone_dark' },
  { x: 0, y: 3.2, z: -2.85, w: 12, h: 1.05, d: 0.35, mat: 'terracotta' },
  { x: 0, y: 3.2, z: 2.85, w: 12, h: 1.05, d: 0.35, mat: 'terracotta' },

  // Mid courtyard flanking low cover walls
  { x: 0, y: 0, z: -11.5, w: 6.5, h: 1.35, d: 1.2, mat: 'sandstone_dark' },
  { x: 0, y: 0, z: 11.5, w: 6.5, h: 1.35, d: 1.2, mat: 'sandstone_dark' },
  { x: -11.5, y: 0, z: -7.5, w: 1.4, h: 4.5, d: 6.5, mat: 'plaster' },
  { x: -11.5, y: 4.5, z: -7.5, w: 1.7, h: 0.35, d: 6.8, mat: 'terracotta' },
  { x: 11.5, y: 0, z: 7.5, w: 1.4, h: 4.5, d: 6.5, mat: 'plaster' },
  { x: 11.5, y: 4.5, z: 7.5, w: 1.7, h: 0.35, d: 6.8, mat: 'terracotta' },
  { x: 11.5, y: 0, z: -7.5, w: 1.4, h: 4.5, d: 6.5, mat: 'plaster' },
  { x: 11.5, y: 4.5, z: -7.5, w: 1.7, h: 0.35, d: 6.8, mat: 'terracotta' },
  { x: -11.5, y: 0, z: 7.5, w: 1.4, h: 4.5, d: 6.5, mat: 'plaster' },
  { x: -11.5, y: 4.5, z: 7.5, w: 1.7, h: 0.35, d: 6.8, mat: 'terracotta' },

  // Spawn base protection walls (Alpha -Z, Bravo +Z)
  { x: -8, y: 0, z: -21, w: 9, h: 3.8, d: 1.5, mat: 'sandstone' },
  { x: 8, y: 0, z: -21, w: 9, h: 3.8, d: 1.5, mat: 'sandstone' },
  { x: 0, y: 0, z: -21, w: 2.8, h: 1.5, d: 1.4, mat: 'wood_crate' },

  { x: -8, y: 0, z: 21, w: 9, h: 3.8, d: 1.5, mat: 'sandstone' },
  { x: 8, y: 0, z: 21, w: 9, h: 3.8, d: 1.5, mat: 'sandstone' },
  { x: 0, y: 0, z: 21, w: 2.8, h: 1.5, d: 1.4, mat: 'wood_crate' },

  // West Bazaar lane (x ~ -22) elevated balcony & cover
  { x: -23.5, y: 0, z: 0, w: 5.5, h: 3.0, d: 12, mat: 'plaster' },
  { x: -21.0, y: 3.0, z: 0, w: 0.4, h: 1.0, d: 12, mat: 'terracotta' },
  { x: -20.5, y: 0, z: -13.5, w: 3.2, h: 2.2, d: 2.2, mat: 'wood_crate' },
  { x: -17.5, y: 0, z: -12.5, w: 1.6, h: 1.4, d: 1.6, mat: 'wood_crate' },
  { x: -20.5, y: 0, z: 13.5, w: 3.2, h: 2.2, d: 2.2, mat: 'wood_crate' },
  { x: -17.5, y: 0, z: 12.5, w: 1.6, h: 1.4, d: 1.6, mat: 'wood_crate' },

  // East Alley lane (x ~ +22) tactical building cover & stacks
  { x: 23.5, y: 0, z: 0, w: 5.5, h: 3.0, d: 12, mat: 'sandstone' },
  { x: 21.0, y: 3.0, z: 0, w: 0.4, h: 1.0, d: 12, mat: 'terracotta' },
  { x: 18.5, y: 0, z: -13.5, w: 2.4, h: 1.8, d: 2.4, mat: 'wood_crate' },
  { x: 18.5, y: 1.8, z: -13.5, w: 1.5, h: 1.2, d: 1.5, mat: 'wood_crate' },
  { x: 18.5, y: 0, z: 13.5, w: 2.4, h: 1.8, d: 2.4, mat: 'wood_crate' },
  { x: 18.5, y: 1.8, z: 13.5, w: 1.5, h: 1.2, d: 1.5, mat: 'wood_crate' },

  // Courtyard crate clusters for head-glitch & crouch duels
  { x: -6.2, y: 0, z: -14.8, w: 1.7, h: 1.35, d: 1.7, mat: 'wood_crate' },
  { x: 6.2, y: 0, z: 14.8, w: 1.7, h: 1.35, d: 1.7, mat: 'wood_crate' },
  { x: 6.2, y: 0, z: -15.5, w: 1.4, h: 1.1, d: 1.4, mat: 'wood_crate' },
  { x: -6.2, y: 0, z: 15.5, w: 1.4, h: 1.1, d: 1.4, mat: 'wood_crate' },
  { x: -16.5, y: 0, z: 0, w: 1.6, h: 1.25, d: 2.4, mat: 'wood_crate' },
  { x: 16.5, y: 0, z: 0, w: 1.6, h: 1.25, d: 2.4, mat: 'wood_crate' },

  // Overhead shaded wooden beams (non-collidable visual polish)
  { x: -23.5, y: 6.4, z: -5.2, w: 6.2, h: 0.35, d: 0.5, mat: 'terracotta', collidable: false },
  { x: -23.5, y: 6.4, z: 5.2, w: 6.2, h: 0.35, d: 0.5, mat: 'terracotta', collidable: false },
  { x: 23.5, y: 6.4, z: -5.2, w: 6.2, h: 0.35, d: 0.5, mat: 'terracotta', collidable: false },
  { x: 23.5, y: 6.4, z: 5.2, w: 6.2, h: 0.35, d: 0.5, mat: 'terracotta', collidable: false },
];

const colKalesiRamps: RampDef[] = [
  // Ramps up to central citadel bridge
  { x: -9.0, z: 0, w: 6.0, d: 4.2, yLow: 0, yHigh: 3.2, dir: '+x', mat: 'sandstone_dark' },
  { x: 9.0, z: 0, w: 6.0, d: 4.2, yLow: 0, yHigh: 3.2, dir: '-x', mat: 'sandstone_dark' },
  // West balcony ramps
  { x: -23.5, z: -9.0, w: 4.0, d: 6.0, yLow: 0, yHigh: 3.0, dir: '+z', mat: 'sandstone_dark' },
  { x: -23.5, z: 9.0, w: 4.0, d: 6.0, yLow: 0, yHigh: 3.0, dir: '-z', mat: 'sandstone_dark' },
  // East balcony ramps
  { x: 23.5, z: -9.0, w: 4.0, d: 6.0, yLow: 0, yHigh: 3.0, dir: '+z', mat: 'sandstone_dark' },
  { x: 23.5, z: 9.0, w: 4.0, d: 6.0, yLow: 0, yHigh: 3.0, dir: '-z', mat: 'sandstone_dark' },
];

const limanBoxes: BoxDef[] = [
  // Perimeter dock concrete walls & safety bollards
  { x: 0, y: 0, z: -32, w: 68, h: 2.2, d: 1.8, mat: 'concrete' },
  { x: 0, y: 0, z: 32, w: 68, h: 2.2, d: 1.8, mat: 'concrete' },
  { x: -33, y: 0, z: 0, w: 1.8, h: 2.2, d: 66, mat: 'concrete' },
  { x: 33, y: 0, z: 0, w: 1.8, h: 2.2, d: 66, mat: 'concrete' },
  // Yellow hazard edging strips
  { x: 0, y: 0.02, z: -30.5, w: 64, h: 0.04, d: 0.7, mat: 'hazard', collidable: false, castShadow: false },
  { x: 0, y: 0.02, z: 30.5, w: 64, h: 0.04, d: 0.7, mat: 'hazard', collidable: false, castShadow: false },

  // Iconic Shipping Container Stacks (standard realistic proportions ~2.6w x 2.7h x 8.5l)
  // Center dual lower container platforms (open tops at y=2.8 so all 4 ramps climb smoothly onto bridge!)
  { x: -6.5, y: 0, z: 0, w: 3.0, h: 2.8, d: 10.5, mat: 'container_red' },
  { x: 6.5, y: 0, z: 0, w: 3.0, h: 2.8, d: 10.5, mat: 'container_amber' },

  // Elevated steel gantry bridge flush between central stacks (top at y=2.8)
  { x: 0, y: 2.45, z: 0, w: 10.2, h: 0.35, d: 4.0, mat: 'steel_dark' },
  { x: 0, y: 2.8, z: -1.85, w: 10.2, h: 0.95, d: 0.18, mat: 'hazard' },
  { x: 0, y: 2.8, z: 1.85, w: 10.2, h: 0.95, d: 0.18, mat: 'hazard' },

  // Side accent upper containers placed cleanly outside the bridge & ramp lanes
  { x: -13.0, y: 0, z: -15.5, w: 3.0, h: 2.8, d: 7.0, mat: 'container_blue' },
  { x: 13.0, y: 0, z: 15.5, w: 3.0, h: 2.8, d: 7.0, mat: 'container_olive' },

  // West yard containers
  { x: -19, y: 0, z: -11, w: 9.5, h: 2.8, d: 3.0, mat: 'container_blue' },
  { x: -19, y: 2.8, z: -11, w: 6.5, h: 2.8, d: 3.0, mat: 'container_red' },
  { x: -19, y: 0, z: 11, w: 9.5, h: 2.8, d: 3.0, mat: 'container_olive' },
  { x: -24.5, y: 0, z: 0, w: 3.2, h: 2.8, d: 9.0, mat: 'container_amber' },
  { x: -24.5, y: 2.8, z: 0, w: 3.2, h: 2.8, d: 9.0, mat: 'container_blue' },

  // East yard containers
  { x: 19, y: 0, z: -11, w: 9.5, h: 2.8, d: 3.0, mat: 'container_olive' },
  { x: 19, y: 0, z: 11, w: 9.5, h: 2.8, d: 3.0, mat: 'container_red' },
  { x: 19, y: 2.8, z: 11, w: 6.5, h: 2.8, d: 3.0, mat: 'container_amber' },
  { x: 24.5, y: 0, z: 0, w: 3.2, h: 2.8, d: 9.0, mat: 'container_blue' },
  { x: 24.5, y: 2.8, z: 0, w: 3.2, h: 2.8, d: 9.0, mat: 'container_red' },

  // Spawn loading docks & barriers
  { x: 0, y: 0, z: -20.5, w: 9.5, h: 2.8, d: 3.0, mat: 'container_blue' },
  { x: 0, y: 0, z: 20.5, w: 9.5, h: 2.8, d: 3.0, mat: 'container_red' },

  { x: -12, y: 0, z: -22.5, w: 2.4, h: 1.25, d: 1.1, mat: 'concrete' },
  { x: 12, y: 0, z: -22.5, w: 2.4, h: 1.25, d: 1.1, mat: 'concrete' },
  { x: -12, y: 0, z: 22.5, w: 2.4, h: 1.25, d: 1.1, mat: 'concrete' },
  { x: 12, y: 0, z: 22.5, w: 2.4, h: 1.25, d: 1.1, mat: 'concrete' },

  // Mid courtyard low concrete jersey barriers & crates
  { x: 0, y: 0, z: -9.5, w: 4.5, h: 1.25, d: 1.0, mat: 'concrete' },
  { x: 0, y: 0, z: 9.5, w: 4.5, h: 1.25, d: 1.0, mat: 'concrete' },
  { x: -14.5, y: 0, z: 0, w: 1.8, h: 1.5, d: 1.8, mat: 'wood_crate' },
  { x: 14.5, y: 0, z: 0, w: 1.8, h: 1.5, d: 1.8, mat: 'wood_crate' },
  { x: -13.0, y: 0, z: -4.2, w: 1.6, h: 1.2, d: 1.6, mat: 'wood_crate' },
  { x: 13.0, y: 0, z: 4.2, w: 1.6, h: 1.2, d: 1.6, mat: 'wood_crate' },
];

const limanRamps: RampDef[] = [
  // Access ramps onto center steel gantry (all 4 land flush at y=2.8 on clear container decks)
  { x: -6.5, z: -8.3, w: 3.0, d: 6.1, yLow: 0, yHigh: 2.8, dir: '+z', mat: 'steel' },
  { x: 6.5, z: 8.3, w: 3.0, d: 6.1, yLow: 0, yHigh: 2.8, dir: '-z', mat: 'steel' },
  { x: -6.5, z: 8.3, w: 3.0, d: 6.1, yLow: 0, yHigh: 2.8, dir: '-z', mat: 'steel' },
  { x: 6.5, z: -8.3, w: 3.0, d: 6.1, yLow: 0, yHigh: 2.8, dir: '+z', mat: 'steel' },
];

const kutupBoxes: BoxDef[] = [
  // Low armored snow perimeter walls
  { x: 0, y: 0, z: -31, w: 66, h: 4.2, d: 2.4, mat: 'bunker' },
  { x: 0, y: 4.2, z: -31, w: 66, h: 0.45, d: 2.7, mat: 'snow' },
  { x: 0, y: 0, z: 31, w: 66, h: 4.2, d: 2.4, mat: 'bunker' },
  { x: 0, y: 4.2, z: 31, w: 66, h: 0.45, d: 2.7, mat: 'snow' },
  { x: -32, y: 0, z: 0, w: 2.4, h: 4.2, d: 64, mat: 'bunker' },
  { x: -32, y: 4.2, z: 0, w: 2.7, h: 0.45, d: 64, mat: 'snow' },
  { x: 32, y: 0, z: 0, w: 2.4, h: 4.2, d: 64, mat: 'bunker' },
  { x: 32, y: 4.2, z: 0, w: 2.7, h: 0.45, d: 64, mat: 'snow' },

  // Central Arctic Command Bunker (raised observation deck)
  { x: 0, y: 0, z: 0, w: 11, h: 3.4, d: 11, mat: 'bunker' },
  { x: 0, y: 3.4, z: 0, w: 11.4, h: 0.25, d: 11.4, mat: 'steel' },
  // Glass/steel parapet on top with 4.5m open entryways aligned with north & south ramps
  { x: -3.85, y: 3.65, z: -5.4, w: 3.1, h: 0.95, d: 0.3, mat: 'glass_tint', collidable: true },
  { x: 3.85, y: 3.65, z: -5.4, w: 3.1, h: 0.95, d: 0.3, mat: 'glass_tint', collidable: true },
  { x: -3.85, y: 3.65, z: 5.4, w: 3.1, h: 0.95, d: 0.3, mat: 'glass_tint', collidable: true },
  { x: 3.85, y: 3.65, z: 5.4, w: 3.1, h: 0.95, d: 0.3, mat: 'glass_tint', collidable: true },
  { x: -5.4, y: 3.65, z: 0, w: 0.3, h: 0.95, d: 10.6, mat: 'steel_dark' },
  { x: 5.4, y: 3.65, z: 0, w: 0.3, h: 0.95, d: 10.6, mat: 'steel_dark' },
  // Hazard stripe band around bunker
  { x: 0, y: 2.9, z: -5.56, w: 11.1, h: 0.28, d: 0.14, mat: 'hazard', collidable: false },
  { x: 0, y: 2.9, z: 5.56, w: 11.1, h: 0.28, d: 0.14, mat: 'hazard', collidable: false },

  // Side research modules (West & East)
  { x: -20, y: 0, z: 0, w: 7, h: 3.8, d: 14, mat: 'steel' },
  { x: -20, y: 3.8, z: 0, w: 7.4, h: 0.4, d: 14.4, mat: 'snow' },
  { x: 20, y: 0, z: 0, w: 7, h: 3.8, d: 14, mat: 'steel' },
  { x: 20, y: 3.8, z: 0, w: 7.4, h: 0.4, d: 14.4, mat: 'snow' },

  // Alpha / Bravo Base Blast Walls
  { x: -9.5, y: 0, z: -19, w: 8.5, h: 3.0, d: 1.6, mat: 'bunker' },
  { x: 9.5, y: 0, z: -19, w: 8.5, h: 3.0, d: 1.6, mat: 'bunker' },
  { x: -9.5, y: 0, z: 19, w: 8.5, h: 3.0, d: 1.6, mat: 'bunker' },
  { x: 9.5, y: 0, z: 19, w: 8.5, h: 3.0, d: 1.6, mat: 'bunker' },

  // Tactical steel/snow cover blocks
  { x: 0, y: 0, z: -16, w: 3.4, h: 1.35, d: 1.4, mat: 'steel_dark' },
  { x: 0, y: 0, z: 16, w: 3.4, h: 1.35, d: 1.4, mat: 'steel_dark' },
  { x: -11.5, y: 0, z: -10.5, w: 2.2, h: 1.6, d: 2.2, mat: 'container_amber' },
  { x: 11.5, y: 0, z: -10.5, w: 2.2, h: 1.6, d: 2.2, mat: 'container_blue' },
  { x: -11.5, y: 0, z: 10.5, w: 2.2, h: 1.6, d: 2.2, mat: 'container_blue' },
  { x: 11.5, y: 0, z: 10.5, w: 2.2, h: 1.6, d: 2.2, mat: 'container_amber' },
  { x: -11.5, y: 0, z: 0, w: 1.6, h: 1.3, d: 3.2, mat: 'steel_dark' },
  { x: 11.5, y: 0, z: 0, w: 1.6, h: 1.3, d: 3.2, mat: 'steel_dark' },
  { x: -24.5, y: 0, z: -14, w: 2.6, h: 1.8, d: 2.6, mat: 'container_red' },
  { x: 24.5, y: 0, z: 14, w: 2.6, h: 1.8, d: 2.6, mat: 'container_red' },
  { x: -24.5, y: 0, z: 14, w: 2.6, h: 1.8, d: 2.6, mat: 'steel_dark' },
  { x: 24.5, y: 0, z: -14, w: 2.6, h: 1.8, d: 2.6, mat: 'steel_dark' },
];

const kutupRamps: RampDef[] = [
  { x: 0, z: -9.5, w: 4.2, d: 8.0, yLow: 0, yHigh: 3.65, dir: '+z', mat: 'steel' },
  { x: 0, z: 9.5, w: 4.2, d: 8.0, yLow: 0, yHigh: 3.65, dir: '-z', mat: 'steel' },
];

// ==================== HELPER FOR LARGE ARENA PERIMETERS ====================
function makePerimeter(
  half: number,
  h: number,
  t: number,
  wallMat: BoxDef['mat'],
  capMat: BoxDef['mat']
): BoxDef[] {
  const span = half * 2 + t * 2;
  return [
    { x: 0, y: 0, z: -half - t / 2, w: span, h, d: t, mat: wallMat },
    { x: 0, y: h, z: -half - t / 2, w: span, h: 0.45, d: t + 0.5, mat: capMat },
    { x: 0, y: 0, z: half + t / 2, w: span, h, d: t, mat: wallMat },
    { x: 0, y: h, z: half + t / 2, w: span, h: 0.45, d: t + 0.5, mat: capMat },
    { x: -half - t / 2, y: 0, z: 0, w: t, h, d: span, mat: wallMat },
    { x: -half - t / 2, y: h, z: 0, w: t + 0.5, h: 0.45, d: span, mat: capMat },
    { x: half + t / 2, y: 0, z: 0, w: t, h, d: span, mat: wallMat },
    { x: half + t / 2, y: h, z: 0, w: t + 0.5, h: 0.45, d: span, mat: capMat },
  ];
}

// ==================== MAP 4: ANTİK TAPINAK (96m x 96m) ====================
const tapinakBoxes: BoxDef[] = [
  ...makePerimeter(48, 7.6, 2.6, 'moss_stone', 'temple_gold'),
  // Corner obelisk towers
  { x: -44, y: 0, z: -44, w: 6.5, h: 12.5, d: 6.5, mat: 'moss_stone' },
  { x: -44, y: 12.5, z: -44, w: 7.2, h: 0.8, d: 7.2, mat: 'temple_gold' },
  { x: 44, y: 0, z: -44, w: 6.5, h: 12.5, d: 6.5, mat: 'moss_stone' },
  { x: 44, y: 12.5, z: -44, w: 7.2, h: 0.8, d: 7.2, mat: 'temple_gold' },
  { x: -44, y: 0, z: 44, w: 6.5, h: 12.5, d: 6.5, mat: 'moss_stone' },
  { x: -44, y: 12.5, z: 44, w: 7.2, h: 0.8, d: 7.2, mat: 'temple_gold' },
  { x: 44, y: 0, z: 44, w: 6.5, h: 12.5, d: 6.5, mat: 'moss_stone' },
  { x: 44, y: 12.5, z: 44, w: 7.2, h: 0.8, d: 7.2, mat: 'temple_gold' },

  // Central Golden Ziggurat Sanctuary (y=3.6, open on all 4 sides for smooth ramp access)
  { x: 0, y: 0, z: 0, w: 18, h: 3.6, d: 18, mat: 'moss_stone' },
  { x: 0, y: 3.6, z: 0, w: 18.6, h: 0.25, d: 18.6, mat: 'temple_gold' },
  // Corner sanctuary pillars (wide clear sightlines & ramp doorways)
  { x: -7.5, y: 3.85, z: -7.5, w: 2.0, h: 5.5, d: 2.0, mat: 'temple_gold' },
  { x: 7.5, y: 3.85, z: -7.5, w: 2.0, h: 5.5, d: 2.0, mat: 'temple_gold' },
  { x: -7.5, y: 3.85, z: 7.5, w: 2.0, h: 5.5, d: 2.0, mat: 'temple_gold' },
  { x: 7.5, y: 3.85, z: 7.5, w: 2.0, h: 5.5, d: 2.0, mat: 'temple_gold' },
  // Corner low cover walls on deck (clear of all 4 center ramps)
  { x: -5.8, y: 3.85, z: -8.6, w: 4.2, h: 1.0, d: 0.6, mat: 'sandstone_dark' },
  { x: 5.8, y: 3.85, z: -8.6, w: 4.2, h: 1.0, d: 0.6, mat: 'sandstone_dark' },
  { x: -5.8, y: 3.85, z: 8.6, w: 4.2, h: 1.0, d: 0.6, mat: 'sandstone_dark' },
  { x: 5.8, y: 3.85, z: 8.6, w: 4.2, h: 1.0, d: 0.6, mat: 'sandstone_dark' },

  // West & East Aqueduct flank platforms (y=3.0)
  { x: -33, y: 0, z: 0, w: 9, h: 3.0, d: 22, mat: 'moss_stone' },
  { x: -28.8, y: 3.0, z: 0, w: 0.5, h: 1.0, d: 20, mat: 'temple_gold' },
  { x: 33, y: 0, z: 0, w: 9, h: 3.0, d: 22, mat: 'moss_stone' },
  { x: 28.8, y: 3.0, z: 0, w: 0.5, h: 1.0, d: 20, mat: 'temple_gold' },

  // Outer colonnade pillars & ruin cover
  { x: -18, y: 0, z: -22, w: 2.6, h: 6.2, d: 2.6, mat: 'moss_stone' },
  { x: 18, y: 0, z: -22, w: 2.6, h: 6.2, d: 2.6, mat: 'moss_stone' },
  { x: -18, y: 0, z: 22, w: 2.6, h: 6.2, d: 2.6, mat: 'moss_stone' },
  { x: 18, y: 0, z: 22, w: 2.6, h: 6.2, d: 2.6, mat: 'moss_stone' },
  { x: -18, y: 0, z: -12, w: 1.8, h: 1.5, d: 6.5, mat: 'sandstone_dark' },
  { x: 18, y: 0, z: -12, w: 1.8, h: 1.5, d: 6.5, mat: 'sandstone_dark' },
  { x: -18, y: 0, z: 12, w: 1.8, h: 1.5, d: 6.5, mat: 'sandstone_dark' },
  { x: 18, y: 0, z: 12, w: 1.8, h: 1.5, d: 6.5, mat: 'sandstone_dark' },

  // Base temples (Alpha -Z, Bravo +Z)
  { x: -14, y: 0, z: -34, w: 12, h: 4.0, d: 2.0, mat: 'moss_stone' },
  { x: 14, y: 0, z: -34, w: 12, h: 4.0, d: 2.0, mat: 'moss_stone' },
  { x: 0, y: 0, z: -31, w: 5.5, h: 1.4, d: 1.5, mat: 'temple_gold' },
  { x: -14, y: 0, z: 34, w: 12, h: 4.0, d: 2.0, mat: 'moss_stone' },
  { x: 14, y: 0, z: 34, w: 12, h: 4.0, d: 2.0, mat: 'moss_stone' },
  { x: 0, y: 0, z: 31, w: 5.5, h: 1.4, d: 1.5, mat: 'temple_gold' },

  // Courtyard crate & stone block cover clusters
  { x: -29, y: 0, z: -24, w: 4.2, h: 2.2, d: 2.4, mat: 'sandstone_dark' },
  { x: 29, y: 0, z: -24, w: 4.2, h: 2.2, d: 2.4, mat: 'sandstone_dark' },
  { x: -29, y: 0, z: 24, w: 4.2, h: 2.2, d: 2.4, mat: 'sandstone_dark' },
  { x: 29, y: 0, z: 24, w: 4.2, h: 2.2, d: 2.4, mat: 'sandstone_dark' },
  { x: -11, y: 0, z: -26, w: 2.4, h: 1.5, d: 2.4, mat: 'wood_crate' },
  { x: 11, y: 0, z: 26, w: 2.4, h: 1.5, d: 2.4, mat: 'wood_crate' },
];

const tapinakRamps: RampDef[] = [
  { x: 0, z: -13.5, w: 6.0, d: 9.0, yLow: 0, yHigh: 3.85, dir: '+z', mat: 'temple_gold' },
  { x: 0, z: 13.5, w: 6.0, d: 9.0, yLow: 0, yHigh: 3.85, dir: '-z', mat: 'temple_gold' },
  { x: -13.5, z: 0, w: 9.0, d: 6.0, yLow: 0, yHigh: 3.85, dir: '+x', mat: 'temple_gold' },
  { x: 13.5, z: 0, w: 9.0, d: 6.0, yLow: 0, yHigh: 3.85, dir: '-x', mat: 'temple_gold' },
  { x: -33, z: -15.5, w: 5.5, d: 9.0, yLow: 0, yHigh: 3.0, dir: '+z', mat: 'moss_stone' },
  { x: -33, z: 15.5, w: 5.5, d: 9.0, yLow: 0, yHigh: 3.0, dir: '-z', mat: 'moss_stone' },
  { x: 33, z: -15.5, w: 5.5, d: 9.0, yLow: 0, yHigh: 3.0, dir: '+z', mat: 'moss_stone' },
  { x: 33, z: 15.5, w: 5.5, d: 9.0, yLow: 0, yHigh: 3.0, dir: '-z', mat: 'moss_stone' },
];

// ==================== MAP 5: KIZIL FABRİKA (100m x 100m) ====================
const fabrikaBoxes: BoxDef[] = [
  ...makePerimeter(50, 7.0, 2.5, 'brick_red', 'steel_dark'),
  // Smokestack brick towers in corners
  { x: -45, y: 0, z: -45, w: 6, h: 16, d: 6, mat: 'brick_red' },
  { x: 45, y: 0, z: -45, w: 6, h: 16, d: 6, mat: 'brick_red' },
  { x: -45, y: 0, z: 45, w: 6, h: 16, d: 6, mat: 'brick_red' },
  { x: 45, y: 0, z: 45, w: 6, h: 16, d: 6, mat: 'brick_red' },

  // Central steel furnace catwalk bridge spanning West-East (y=3.4)
  { x: 0, y: 0, z: 0, w: 12, h: 3.4, d: 10, mat: 'steel_dark' },
  { x: 0, y: 3.4, z: 0, w: 12.2, h: 0.2, d: 10.2, mat: 'steel' },
  // Flanking lower hall bays
  { x: -24, y: 0, z: 0, w: 10, h: 6.2, d: 24, mat: 'brick_red' },
  { x: -24, y: 6.2, z: 0, w: 10.6, h: 0.5, d: 24.6, mat: 'steel_dark' },
  { x: 24, y: 0, z: 0, w: 10, h: 6.2, d: 24, mat: 'brick_red' },
  { x: 24, y: 6.2, z: 0, w: 10.6, h: 0.5, d: 24.6, mat: 'steel_dark' },

  // Yard cargo container lanes
  { x: -12, y: 0, z: -20, w: 10, h: 2.8, d: 3.2, mat: 'container_red' },
  { x: 12, y: 0, z: -20, w: 10, h: 2.8, d: 3.2, mat: 'container_amber' },
  { x: -12, y: 0, z: 20, w: 10, h: 2.8, d: 3.2, mat: 'container_blue' },
  { x: 12, y: 0, z: 20, w: 10, h: 2.8, d: 3.2, mat: 'container_olive' },

  // Outer wing containers
  { x: -38, y: 0, z: -18, w: 3.4, h: 2.8, d: 11, mat: 'container_olive' },
  { x: -38, y: 2.8, z: -18, w: 3.4, h: 2.8, d: 7.5, mat: 'container_amber' },
  { x: 38, y: 0, z: 18, w: 3.4, h: 2.8, d: 11, mat: 'container_red' },
  { x: 38, y: 2.8, z: 18, w: 3.4, h: 2.8, d: 7.5, mat: 'container_blue' },
  { x: -38, y: 0, z: 18, w: 3.4, h: 2.8, d: 11, mat: 'container_blue' },
  { x: 38, y: 0, z: -18, w: 3.4, h: 2.8, d: 11, mat: 'container_amber' },

  // Spawn blast barriers
  { x: -13, y: 0, z: -36, w: 11, h: 3.6, d: 2.0, mat: 'concrete' },
  { x: 13, y: 0, z: -36, w: 11, h: 3.6, d: 2.0, mat: 'concrete' },
  { x: 0, y: 0, z: -31, w: 5.5, h: 1.35, d: 1.2, mat: 'hazard' },
  { x: -13, y: 0, z: 36, w: 11, h: 3.6, d: 2.0, mat: 'concrete' },
  { x: 13, y: 0, z: 36, w: 11, h: 3.6, d: 2.0, mat: 'concrete' },
  { x: 0, y: 0, z: 31, w: 5.5, h: 1.35, d: 1.2, mat: 'hazard' },

  // Low tactical cover & wood crates
  { x: -13, y: 0, z: -8, w: 2.4, h: 1.4, d: 2.4, mat: 'wood_crate' },
  { x: 13, y: 0, z: 8, w: 2.4, h: 1.4, d: 2.4, mat: 'wood_crate' },
  { x: -13, y: 0, z: 8, w: 2.4, h: 1.4, d: 2.4, mat: 'wood_crate' },
  { x: 13, y: 0, z: -8, w: 2.4, h: 1.4, d: 2.4, mat: 'wood_crate' },
  { x: -24, y: 0, z: -26, w: 5.0, h: 1.4, d: 1.4, mat: 'concrete' },
  { x: 24, y: 0, z: 26, w: 5.0, h: 1.4, d: 1.4, mat: 'concrete' },
  { x: 24, y: 0, z: -26, w: 5.0, h: 1.4, d: 1.4, mat: 'concrete' },
  { x: -24, y: 0, z: 26, w: 5.0, h: 1.4, d: 1.4, mat: 'concrete' },
];

const fabrikaRamps: RampDef[] = [
  { x: 0, z: -9.5, w: 5.2, d: 9.0, yLow: 0, yHigh: 3.6, dir: '+z', mat: 'steel' },
  { x: 0, z: 9.5, w: 5.2, d: 9.0, yLow: 0, yHigh: 3.6, dir: '-z', mat: 'steel' },
  { x: -10.5, z: 0, w: 9.0, d: 5.2, yLow: 0, yHigh: 3.6, dir: '+x', mat: 'steel' },
  { x: 10.5, z: 0, w: 9.0, d: 5.2, yLow: 0, yHigh: 3.6, dir: '-x', mat: 'steel' },
];

// ==================== MAP 6: MAVİ VAHA (96m x 96m, Coastal Ocean) ====================
const vahaBoxes: BoxDef[] = [
  ...makePerimeter(48, 3.0, 2.2, 'plaster', 'tile_blue'),
  // Seafront bastion towers
  { x: -45, y: 0, z: -45, w: 6, h: 9.5, d: 6, mat: 'plaster' },
  { x: -45, y: 9.5, z: -45, w: 6.6, h: 0.7, d: 6.6, mat: 'tile_blue' },
  { x: 45, y: 0, z: -45, w: 6, h: 9.5, d: 6, mat: 'plaster' },
  { x: 45, y: 9.5, z: -45, w: 6.6, h: 0.7, d: 6.6, mat: 'tile_blue' },
  { x: -45, y: 0, z: 45, w: 6, h: 9.5, d: 6, mat: 'plaster' },
  { x: -45, y: 9.5, z: 45, w: 6.6, h: 0.7, d: 6.6, mat: 'tile_blue' },
  { x: 45, y: 0, z: 45, w: 6, h: 9.5, d: 6, mat: 'plaster' },
  { x: 45, y: 9.5, z: 45, w: 6.6, h: 0.7, d: 6.6, mat: 'tile_blue' },

  // Symmetrical twin seaside terraces (y=3.0) linked by central skybridge
  { x: -16, y: 0, z: 0, w: 12, h: 3.0, d: 18, mat: 'plaster' },
  { x: 16, y: 0, z: 0, w: 12, h: 3.0, d: 18, mat: 'plaster' },
  { x: 0, y: 2.6, z: 0, w: 20, h: 0.4, d: 5.5, mat: 'tile_blue' },
  { x: 0, y: 3.0, z: -2.6, w: 20, h: 0.95, d: 0.35, mat: 'terracotta' },
  { x: 0, y: 3.0, z: 2.6, w: 20, h: 0.95, d: 0.35, mat: 'terracotta' },

  // Decorative coastal courtyard pavilions
  { x: -34, y: 0, z: -18, w: 8, h: 4.5, d: 8, mat: 'plaster' },
  { x: -34, y: 4.5, z: -18, w: 8.6, h: 0.5, d: 8.6, mat: 'terracotta' },
  { x: 34, y: 0, z: -18, w: 8, h: 4.5, d: 8, mat: 'plaster' },
  { x: 34, y: 4.5, z: -18, w: 8.6, h: 0.5, d: 8.6, mat: 'terracotta' },
  { x: -34, y: 0, z: 18, w: 8, h: 4.5, d: 8, mat: 'plaster' },
  { x: -34, y: 4.5, z: 18, w: 8.6, h: 0.5, d: 8.6, mat: 'terracotta' },
  { x: 34, y: 0, z: 18, w: 8, h: 4.5, d: 8, mat: 'plaster' },
  { x: 34, y: 4.5, z: 18, w: 8.6, h: 0.5, d: 8.6, mat: 'terracotta' },

  // Spawn courtyard privacy walls
  { x: -13, y: 0, z: -33, w: 12, h: 3.4, d: 1.8, mat: 'sandstone' },
  { x: 13, y: 0, z: -33, w: 12, h: 3.4, d: 1.8, mat: 'sandstone' },
  { x: -13, y: 0, z: 33, w: 12, h: 3.4, d: 1.8, mat: 'sandstone' },
  { x: 13, y: 0, z: 33, w: 12, h: 3.4, d: 1.8, mat: 'sandstone' },

  // Low plaza cover planters & walls
  { x: 0, y: 0, z: -16, w: 7.5, h: 1.35, d: 1.4, mat: 'tile_blue' },
  { x: 0, y: 0, z: 16, w: 7.5, h: 1.35, d: 1.4, mat: 'tile_blue' },
  { x: 0, y: 0, z: -26, w: 4.0, h: 1.25, d: 1.4, mat: 'wood_crate' },
  { x: 0, y: 0, z: 26, w: 4.0, h: 1.25, d: 1.4, mat: 'wood_crate' },
  { x: -28, y: 0, z: 0, w: 2.0, h: 1.4, d: 6.0, mat: 'sandstone' },
  { x: 28, y: 0, z: 0, w: 2.0, h: 1.4, d: 6.0, mat: 'sandstone' },
];

const vahaRamps: RampDef[] = [
  { x: -16, z: -13.5, w: 5.5, d: 9.0, yLow: 0, yHigh: 3.0, dir: '+z', mat: 'sandstone_dark' },
  { x: -16, z: 13.5, w: 5.5, d: 9.0, yLow: 0, yHigh: 3.0, dir: '-z', mat: 'sandstone_dark' },
  { x: 16, z: -13.5, w: 5.5, d: 9.0, yLow: 0, yHigh: 3.0, dir: '+z', mat: 'sandstone_dark' },
  { x: 16, z: 13.5, w: 5.5, d: 9.0, yLow: 0, yHigh: 3.0, dir: '-z', mat: 'sandstone_dark' },
];

// ==================== MAP 7: BUZUL KANYONU (108m x 108m, Mega Arctic) ====================
const buzulBoxes: BoxDef[] = [
  ...makePerimeter(54, 5.2, 2.8, 'bunker', 'snow'),
  // Central armored radar overpass deck (y=3.8, wide open ramps on all 4 sides)
  { x: 0, y: 0, z: 0, w: 16, h: 3.8, d: 16, mat: 'bunker' },
  { x: 0, y: 3.8, z: 0, w: 16.5, h: 0.25, d: 16.5, mat: 'steel' },
  // Low corner glass shields on overpass (wide 6m doorway gaps!)
  { x: -5.5, y: 4.05, z: -7.8, w: 4.5, h: 0.95, d: 0.3, mat: 'glass_tint' },
  { x: 5.5, y: 4.05, z: -7.8, w: 4.5, h: 0.95, d: 0.3, mat: 'glass_tint' },
  { x: -5.5, y: 4.05, z: 7.8, w: 4.5, h: 0.95, d: 0.3, mat: 'glass_tint' },
  { x: 5.5, y: 4.05, z: 7.8, w: 4.5, h: 0.95, d: 0.3, mat: 'glass_tint' },

  // Massive West & East sniper ridge bunkers (y=3.6)
  { x: -34, y: 0, z: 0, w: 12, h: 3.6, d: 28, mat: 'bunker' },
  { x: -28.2, y: 3.6, z: 0, w: 0.45, h: 1.0, d: 24, mat: 'steel_dark' },
  { x: 34, y: 0, z: 0, w: 12, h: 3.6, d: 28, mat: 'bunker' },
  { x: 28.2, y: 3.6, z: 0, w: 0.45, h: 1.0, d: 24, mat: 'steel_dark' },

  // Forward armored outpost walls & containers
  { x: -16, y: 0, z: -24, w: 9, h: 2.8, d: 3.2, mat: 'container_blue' },
  { x: 16, y: 0, z: -24, w: 9, h: 2.8, d: 3.2, mat: 'container_amber' },
  { x: -16, y: 0, z: 24, w: 9, h: 2.8, d: 3.2, mat: 'container_amber' },
  { x: 16, y: 0, z: 24, w: 9, h: 2.8, d: 3.2, mat: 'container_blue' },

  // Base command blast walls
  { x: -15, y: 0, z: -39, w: 12, h: 3.8, d: 2.0, mat: 'bunker' },
  { x: 15, y: 0, z: -39, w: 12, h: 3.8, d: 2.0, mat: 'bunker' },
  { x: -15, y: 0, z: 39, w: 12, h: 3.8, d: 2.0, mat: 'bunker' },
  { x: 15, y: 0, z: 39, w: 12, h: 3.8, d: 2.0, mat: 'bunker' },

  // Ice canyon field cover blocks
  { x: 0, y: 0, z: -30, w: 5.5, h: 1.4, d: 1.6, mat: 'steel_dark' },
  { x: 0, y: 0, z: 30, w: 5.5, h: 1.4, d: 1.6, mat: 'steel_dark' },
  { x: -23, y: 0, z: 0, w: 2.2, h: 1.5, d: 6.2, mat: 'steel_dark' },
  { x: 23, y: 0, z: 0, w: 2.2, h: 1.5, d: 6.2, mat: 'steel_dark' },
  { x: -34, y: 0, z: -30, w: 4.5, h: 2.8, d: 3.2, mat: 'container_red' },
  { x: 34, y: 0, z: 30, w: 4.5, h: 2.8, d: 3.2, mat: 'container_red' },
  { x: 34, y: 0, z: -30, w: 4.5, h: 2.8, d: 3.2, mat: 'bunker' },
  { x: -34, y: 0, z: 30, w: 4.5, h: 2.8, d: 3.2, mat: 'bunker' },
];

const buzulRamps: RampDef[] = [
  { x: 0, z: -13, w: 6.0, d: 10.0, yLow: 0, yHigh: 4.05, dir: '+z', mat: 'steel' },
  { x: 0, z: 13, w: 6.0, d: 10.0, yLow: 0, yHigh: 4.05, dir: '-z', mat: 'steel' },
  { x: -13, z: 0, w: 10.0, d: 6.0, yLow: 0, yHigh: 4.05, dir: '+x', mat: 'steel' },
  { x: 13, z: 0, w: 10.0, d: 6.0, yLow: 0, yHigh: 4.05, dir: '-x', mat: 'steel' },
  { x: -34, z: -19, w: 6.0, d: 10.0, yLow: 0, yHigh: 3.6, dir: '+z', mat: 'steel' },
  { x: -34, z: 19, w: 6.0, d: 10.0, yLow: 0, yHigh: 3.6, dir: '-z', mat: 'steel' },
  { x: 34, z: -19, w: 6.0, d: 10.0, yLow: 0, yHigh: 3.6, dir: '+z', mat: 'steel' },
  { x: 34, z: 19, w: 6.0, d: 10.0, yLow: 0, yHigh: 3.6, dir: '-z', mat: 'steel' },
];

// ==================== MAP 8: YÜKSEK ŞEHİR (100m x 100m, Urban District) ====================
const sehirBoxes: BoxDef[] = [
  ...makePerimeter(50, 4.5, 2.4, 'concrete', 'steel_dark'),
  // Central urban highway overpass (y=3.6) running along X
  { x: 0, y: 0, z: 0, w: 32, h: 3.6, d: 10, mat: 'concrete' },
  { x: 0, y: 3.6, z: -4.8, w: 32, h: 0.95, d: 0.4, mat: 'steel_dark' },
  { x: 0, y: 3.6, z: 4.8, w: 32, h: 0.95, d: 0.4, mat: 'steel_dark' },

  // Perimeter skyscraper office blocks (framing skyline)
  { x: -34, y: 0, z: -24, w: 12, h: 11, d: 10, mat: 'steel_dark' },
  { x: -34, y: 0, z: -24, w: 12.2, h: 0.4, d: 10.2, mat: 'glass_tint', collidable: false },
  { x: 34, y: 0, z: -24, w: 12, h: 13, d: 10, mat: 'concrete' },
  { x: -34, y: 0, z: 24, w: 12, h: 12, d: 10, mat: 'concrete' },
  { x: 34, y: 0, z: 24, w: 12, h: 10, d: 10, mat: 'steel_dark' },

  // Mid-street bus/van sized tactical containers & kiosks
  { x: -12, y: 0, z: -18, w: 8.5, h: 2.6, d: 3.2, mat: 'container_blue' },
  { x: 12, y: 0, z: -18, w: 8.5, h: 2.6, d: 3.2, mat: 'container_red' },
  { x: -12, y: 0, z: 18, w: 8.5, h: 2.6, d: 3.2, mat: 'container_amber' },
  { x: 12, y: 0, z: 18, w: 8.5, h: 2.6, d: 3.2, mat: 'container_blue' },

  // Base barricades
  { x: -14, y: 0, z: -36, w: 10, h: 2.8, d: 1.8, mat: 'concrete' },
  { x: 14, y: 0, z: -36, w: 10, h: 2.8, d: 1.8, mat: 'concrete' },
  { x: 0, y: 0, z: -31, w: 6, h: 1.35, d: 1.2, mat: 'hazard' },
  { x: -14, y: 0, z: 36, w: 10, h: 2.8, d: 1.8, mat: 'concrete' },
  { x: 14, y: 0, z: 36, w: 10, h: 2.8, d: 1.8, mat: 'concrete' },
  { x: 0, y: 0, z: 31, w: 6, h: 1.35, d: 1.2, mat: 'hazard' },

  // Jersey barriers & crates along lanes
  { x: 0, y: 0, z: -13, w: 5.5, h: 1.25, d: 1.0, mat: 'concrete' },
  { x: 0, y: 0, z: 13, w: 5.5, h: 1.25, d: 1.0, mat: 'concrete' },
  { x: -34, y: 0, z: 0, w: 4.0, h: 1.8, d: 4.0, mat: 'wood_crate' },
  { x: 34, y: 0, z: 0, w: 4.0, h: 1.8, d: 4.0, mat: 'wood_crate' },
  { x: -24, y: 0, z: -11, w: 2.2, h: 1.3, d: 2.2, mat: 'wood_crate' },
  { x: 24, y: 0, z: 11, w: 2.2, h: 1.3, d: 2.2, mat: 'wood_crate' },
];

const sehirRamps: RampDef[] = [
  { x: -20.5, z: 0, w: 9.0, d: 6.4, yLow: 0, yHigh: 3.6, dir: '+x', mat: 'concrete' },
  { x: 20.5, z: 0, w: 9.0, d: 6.4, yLow: 0, yHigh: 3.6, dir: '-x', mat: 'concrete' },
];

// ==================== MAP 9: KANYON ÜSSÜ (104m x 104m, Desert Airfield) ====================
const kanyonBoxes: BoxDef[] = [
  ...makePerimeter(52, 6.2, 2.6, 'sandstone_dark', 'terracotta'),
  // Corner airbase watchtowers
  { x: -48, y: 0, z: -48, w: 6, h: 13, d: 6, mat: 'sandstone_dark' },
  { x: 48, y: 0, z: -48, w: 6, h: 13, d: 6, mat: 'sandstone_dark' },
  { x: -48, y: 0, z: 48, w: 6, h: 13, d: 6, mat: 'sandstone_dark' },
  { x: 48, y: 0, z: 48, w: 6, h: 13, d: 6, mat: 'sandstone_dark' },

  // Central airfield command tower platform (y=3.8)
  { x: 0, y: 0, z: 0, w: 14, h: 3.8, d: 14, mat: 'sandstone' },
  { x: 0, y: 3.8, z: 0, w: 14.4, h: 0.25, d: 14.4, mat: 'steel_dark' },

  // Twin side aircraft hangars (framing flanking corridors)
  { x: -30, y: 0, z: -12, w: 14, h: 6.0, d: 10, mat: 'steel_dark' },
  { x: -30, y: 6.0, z: -12, w: 14.5, h: 0.5, d: 10.5, mat: 'terracotta' },
  { x: 30, y: 0, z: 12, w: 14, h: 6.0, d: 10, mat: 'steel_dark' },
  { x: 30, y: 6.0, z: 12, w: 14.5, h: 0.5, d: 10.5, mat: 'terracotta' },

  // Military convoy containers
  { x: -24, y: 0, z: 16, w: 10, h: 2.8, d: 3.2, mat: 'container_olive' },
  { x: 24, y: 0, z: -16, w: 10, h: 2.8, d: 3.2, mat: 'container_amber' },
  { x: -16, y: 0, z: -26, w: 9, h: 2.8, d: 3.2, mat: 'container_olive' },
  { x: 16, y: 0, z: 26, w: 9, h: 2.8, d: 3.2, mat: 'container_olive' },
  { x: 16, y: 0, z: -26, w: 9, h: 2.8, d: 3.2, mat: 'container_amber' },
  { x: -16, y: 0, z: 26, w: 9, h: 2.8, d: 3.2, mat: 'container_amber' },

  // Base command perimeter walls
  { x: -14, y: 0, z: -38, w: 12, h: 3.6, d: 1.8, mat: 'sandstone' },
  { x: 14, y: 0, z: -38, w: 12, h: 3.6, d: 1.8, mat: 'sandstone' },
  { x: -14, y: 0, z: 38, w: 12, h: 3.6, d: 1.8, mat: 'sandstone' },
  { x: 14, y: 0, z: 38, w: 12, h: 3.6, d: 1.8, mat: 'sandstone' },

  // Tactical runway crates
  { x: 0, y: 0, z: -22, w: 4.5, h: 1.4, d: 1.6, mat: 'wood_crate' },
  { x: 0, y: 0, z: 22, w: 4.5, h: 1.4, d: 1.6, mat: 'wood_crate' },
  { x: -21.5, y: 0, z: 0, w: 2.2, h: 1.5, d: 5.5, mat: 'sandstone_dark' },
  { x: 21.5, y: 0, z: 0, w: 2.2, h: 1.5, d: 5.5, mat: 'sandstone_dark' },
  { x: -38, y: 0, z: 28, w: 4.0, h: 2.0, d: 3.0, mat: 'wood_crate' },
  { x: 38, y: 0, z: -28, w: 4.0, h: 2.0, d: 3.0, mat: 'wood_crate' },
];

const kanyonRamps: RampDef[] = [
  { x: 0, z: -11.5, w: 5.6, d: 9.0, yLow: 0, yHigh: 4.05, dir: '+z', mat: 'steel' },
  { x: 0, z: 11.5, w: 5.6, d: 9.0, yLow: 0, yHigh: 4.05, dir: '-z', mat: 'steel' },
  { x: -11.5, z: 0, w: 9.0, d: 5.6, yLow: 0, yHigh: 4.05, dir: '+x', mat: 'steel' },
  { x: 11.5, z: 0, w: 9.0, d: 5.6, yLow: 0, yHigh: 4.05, dir: '-x', mat: 'steel' },
];

export const MAPS: Record<MapId, MapDef> = {
  col_kalesi: {
    id: 'col_kalesi',
    name: 'Çöl Kalesi',
    subtitle: 'Akdeniz Taş Avlusu · Gün Batımı',
    size: 30,
    theme: {
      skyTop: 0x1a63bd,
      skyMid: 0x6cb0ee,
      skyHorizon: 0xf4e1c4,
      sunColor: 0xffe6bc,
      sunIntensity: 3.25,
      sunDir: [45, 42, 28],
      hemiSky: 0x9cd1ff,
      hemiGround: 0xb88f62,
      hemiIntensity: 1.18,
      fillColor: 0x88bef0,
      fillIntensity: 0.78,
      fogColor: 0xecd9bc,
      fogDensity: 0.0048,
      exposure: 1.12,
      groundMat: 'desert_floor',
      outerKind: 'desert',
      ambientParticles: 'dust',
      footstepSurface: 'sand',
    },
    boxes: colKalesiBoxes,
    ramps: colKalesiRamps,
    props: [
      { kind: 'palm', x: -15.5, y: 0, z: -25.5, scale: 1.15, rotY: 0.5 },
      { kind: 'palm', x: 15.5, y: 0, z: -25.5, scale: 1.05, rotY: 2.1 },
      { kind: 'palm', x: -15.5, y: 0, z: 25.5, scale: 1.1, rotY: 1.2 },
      { kind: 'palm', x: 15.5, y: 0, z: 25.5, scale: 1.2, rotY: 3.9 },
      { kind: 'palm', x: -40, y: 0, z: -18, scale: 1.4, rotY: 0.9 },
      { kind: 'palm', x: 42, y: 0, z: 14, scale: 1.5, rotY: 2.6 },
      { kind: 'fountain', x: -16.5, y: 0, z: -6.5, scale: 1.0 },
      { kind: 'fountain', x: 16.5, y: 0, z: 6.5, scale: 1.0 },
      { kind: 'arch', x: 0, y: 0, z: -21, scale: 1.0 },
      { kind: 'arch', x: 0, y: 0, z: 21, scale: 1.0 },
      { kind: 'barrel', x: -19.5, y: 0, z: -11.5 },
      { kind: 'barrel', x: 19.5, y: 0, z: 11.5 },
      { kind: 'sandbag', x: 0, y: 0, z: -12.6, rotY: 0 },
      { kind: 'sandbag', x: 0, y: 0, z: 12.6, rotY: Math.PI },
      { kind: 'lamp', x: -10.5, y: 0, z: -16.5 },
      { kind: 'lamp', x: 10.5, y: 0, z: 16.5 },
    ],
    spawns: [
      { x: -14, y: 0, z: -26, yaw: Math.PI, team: 'alpha' },
      { x: -4, y: 0, z: -26, yaw: Math.PI, team: 'alpha' },
      { x: 4, y: 0, z: -26, yaw: Math.PI, team: 'alpha' },
      { x: 14, y: 0, z: -26, yaw: Math.PI, team: 'alpha' },
      { x: -14, y: 0, z: 26, yaw: 0, team: 'bravo' },
      { x: -4, y: 0, z: 26, yaw: 0, team: 'bravo' },
      { x: 4, y: 0, z: 26, yaw: 0, team: 'bravo' },
      { x: 14, y: 0, z: 26, yaw: 0, team: 'bravo' },
      { x: -27, y: 0, z: -18, yaw: Math.PI * 0.75 },
      { x: 27, y: 0, z: 18, yaw: -Math.PI * 0.25 },
      { x: 27, y: 0, z: -18, yaw: -Math.PI * 0.75 },
      { x: -27, y: 0, z: 18, yaw: Math.PI * 0.25 },
    ],
  },
  liman_deposu: {
    id: 'liman_deposu',
    name: 'Liman Deposu',
    subtitle: 'Konteyner İskelesi · Alacakaranlık',
    size: 31,
    theme: {
      skyTop: 0x1c4e82,
      skyMid: 0x6398c8,
      skyHorizon: 0xcfe0ee,
      sunColor: 0xffdfb2,
      sunIntensity: 2.95,
      sunDir: [-46, 32, -30],
      hemiSky: 0x96c2ec,
      hemiGround: 0x566270,
      hemiIntensity: 1.14,
      fillColor: 0x7fb0de,
      fillIntensity: 0.82,
      fogColor: 0xb9cfdf,
      fogDensity: 0.0058,
      exposure: 1.14,
      groundMat: 'asphalt',
      outerKind: 'harbor',
      ambientParticles: 'mist',
      footstepSurface: 'concrete',
    },
    boxes: limanBoxes,
    ramps: limanRamps,
    props: [
      { kind: 'crane', x: -42, y: 0, z: -26, rotY: 0.25, scale: 1.1 },
      { kind: 'crane', x: 44, y: 0, z: 22, rotY: -2.5, scale: 1.0 },
      { kind: 'lamp', x: -13, y: 0, z: -17 },
      { kind: 'lamp', x: 13, y: 0, z: -17 },
      { kind: 'lamp', x: -13, y: 0, z: 17 },
      { kind: 'lamp', x: 13, y: 0, z: 17 },
      { kind: 'lamp', x: 0, y: 0, z: -27 },
      { kind: 'lamp', x: 0, y: 0, z: 27 },
      { kind: 'barrel', x: -11.5, y: 0, z: -4.2 },
      { kind: 'barrel', x: -11.0, y: 0, z: -3.2 },
      { kind: 'barrel', x: 11.5, y: 0, z: 4.2 },
      { kind: 'barrel', x: 11.0, y: 0, z: 3.2 },
      { kind: 'barrel', x: -20, y: 0, z: 18 },
      { kind: 'barrel', x: 20, y: 0, z: -18 },
    ],
    spawns: [
      { x: -15, y: 0, z: -26.5, yaw: Math.PI, team: 'alpha' },
      { x: -6, y: 0, z: -26.5, yaw: Math.PI, team: 'alpha' },
      { x: 6, y: 0, z: -26.5, yaw: Math.PI, team: 'alpha' },
      { x: 15, y: 0, z: -26.5, yaw: Math.PI, team: 'alpha' },
      { x: -15, y: 0, z: 26.5, yaw: 0, team: 'bravo' },
      { x: -6, y: 0, z: 26.5, yaw: 0, team: 'bravo' },
      { x: 6, y: 0, z: 26.5, yaw: 0, team: 'bravo' },
      { x: 15, y: 0, z: 26.5, yaw: 0, team: 'bravo' },
      { x: -28.5, y: 0, z: -16, yaw: Math.PI * 0.7 },
      { x: 28.5, y: 0, z: 16, yaw: -Math.PI * 0.3 },
      { x: 28.5, y: 0, z: -16, yaw: -Math.PI * 0.7 },
      { x: -28.5, y: 0, z: 16, yaw: Math.PI * 0.3 },
    ],
  },
  kutup_ussu: {
    id: 'kutup_ussu',
    name: 'Kutup Üssü',
    subtitle: 'Yüksek İrtifa Araştırma İstasyonu · Öğle',
    size: 30,
    theme: {
      skyTop: 0x1453a6,
      skyMid: 0x64aaee,
      skyHorizon: 0xeaf4ff,
      sunColor: 0xfff9ec,
      sunIntensity: 3.05,
      sunDir: [-36, 50, 42],
      hemiSky: 0xb0dbff,
      hemiGround: 0xcadceb,
      hemiIntensity: 1.24,
      fillColor: 0x92c0eb,
      fillIntensity: 0.82,
      fogColor: 0xe0effc,
      fogDensity: 0.0046,
      exposure: 1.04,
      groundMat: 'snow',
      outerKind: 'arctic',
      ambientParticles: 'snow',
      footstepSurface: 'snow',
    },
    boxes: kutupBoxes,
    ramps: kutupRamps,
    props: [
      { kind: 'radar', x: 3.9, y: 3.65, z: -3.9, scale: 0.72 },
      { kind: 'radar', x: -20, y: 4.2, z: -3.5, scale: 0.65 },
      { kind: 'pine', x: -38, y: 0, z: -22, scale: 1.3 },
      { kind: 'pine', x: -42, y: 0, z: 8, scale: 1.5 },
      { kind: 'pine', x: -36, y: 0, z: 24, scale: 1.2 },
      { kind: 'pine', x: 38, y: 0, z: -18, scale: 1.4 },
      { kind: 'pine', x: 42, y: 0, z: 12, scale: 1.6 },
      { kind: 'pine', x: 36, y: 0, z: 26, scale: 1.25 },
      { kind: 'pine', x: -16, y: 0, z: -40, scale: 1.35 },
      { kind: 'pine', x: 18, y: 0, z: -42, scale: 1.45 },
      { kind: 'lamp', x: -9.5, y: 0, z: -15.5 },
      { kind: 'lamp', x: 9.5, y: 0, z: 15.5 },
      { kind: 'lamp', x: -9.5, y: 0, z: 15.5 },
      { kind: 'lamp', x: 9.5, y: 0, z: -15.5 },
      { kind: 'barrel', x: -15.2, y: 0, z: 7.5 },
      { kind: 'barrel', x: 15.2, y: 0, z: -7.5 },
    ],
    spawns: [
      { x: -15, y: 0, z: -25.5, yaw: Math.PI, team: 'alpha' },
      { x: -5, y: 0, z: -25.5, yaw: Math.PI, team: 'alpha' },
      { x: 5, y: 0, z: -25.5, yaw: Math.PI, team: 'alpha' },
      { x: 15, y: 0, z: -25.5, yaw: Math.PI, team: 'alpha' },
      { x: -15, y: 0, z: 25.5, yaw: 0, team: 'bravo' },
      { x: -5, y: 0, z: 25.5, yaw: 0, team: 'bravo' },
      { x: 5, y: 0, z: 25.5, yaw: 0, team: 'bravo' },
      { x: 15, y: 0, z: 25.5, yaw: 0, team: 'bravo' },
      { x: -27, y: 0, z: -18, yaw: Math.PI * 0.75 },
      { x: 27, y: 0, z: 18, yaw: -Math.PI * 0.25 },
      { x: 27, y: 0, z: -18, yaw: -Math.PI * 0.75 },
      { x: -27, y: 0, z: 18, yaw: Math.PI * 0.25 },
    ],
  },
  antik_tapinak: {
    id: 'antik_tapinak',
    name: 'Antik Tapınak',
    subtitle: 'Dev Altın Ziggurat · 96×96m',
    size: 48,
    theme: {
      skyTop: 0x1e5c8a,
      skyMid: 0x73b0cf,
      skyHorizon: 0xf4dfba,
      sunColor: 0xffe4aa,
      sunIntensity: 3.3,
      sunDir: [58, 46, 32],
      hemiSky: 0x9cd1ff,
      hemiGround: 0x7a6d43,
      hemiIntensity: 1.2,
      fillColor: 0x97cfa8,
      fillIntensity: 0.78,
      fogColor: 0xe6d4b2,
      fogDensity: 0.0036,
      exposure: 1.12,
      groundMat: 'desert_floor',
      outerKind: 'desert',
      ambientParticles: 'dust',
      footstepSurface: 'sand',
    },
    boxes: tapinakBoxes,
    ramps: tapinakRamps,
    props: [
      { kind: 'arch', x: 0, y: 0, z: -34, scale: 1.15 },
      { kind: 'arch', x: 0, y: 0, z: 34, scale: 1.15 },
      { kind: 'fountain', x: -25, y: 0, z: -18, scale: 1.1 },
      { kind: 'fountain', x: 25, y: 0, z: 18, scale: 1.1 },
      { kind: 'palm', x: -24, y: 0, z: -38, scale: 1.4 },
      { kind: 'palm', x: 24, y: 0, z: -38, scale: 1.35 },
      { kind: 'palm', x: -24, y: 0, z: 38, scale: 1.4 },
      { kind: 'palm', x: 24, y: 0, z: 38, scale: 1.35 },
      { kind: 'palm', x: -40, y: 0, z: -16, scale: 1.5 },
      { kind: 'palm', x: 40, y: 0, z: 16, scale: 1.5 },
      { kind: 'palm', x: -40, y: 0, z: 16, scale: 1.45 },
      { kind: 'palm', x: 40, y: 0, z: -16, scale: 1.45 },
      { kind: 'sandbag', x: -8, y: 0, z: -24, rotY: 0 },
      { kind: 'sandbag', x: 8, y: 0, z: 24, rotY: Math.PI },
      { kind: 'lamp', x: -12, y: 0, z: -18 },
      { kind: 'lamp', x: 12, y: 0, z: 18 },
    ],
    spawns: [
      { x: -20, y: 0, z: -41, yaw: Math.PI, team: 'alpha' },
      { x: -7, y: 0, z: -41, yaw: Math.PI, team: 'alpha' },
      { x: 7, y: 0, z: -41, yaw: Math.PI, team: 'alpha' },
      { x: 20, y: 0, z: -41, yaw: Math.PI, team: 'alpha' },
      { x: -20, y: 0, z: 41, yaw: 0, team: 'bravo' },
      { x: -7, y: 0, z: 41, yaw: 0, team: 'bravo' },
      { x: 7, y: 0, z: 41, yaw: 0, team: 'bravo' },
      { x: 20, y: 0, z: 41, yaw: 0, team: 'bravo' },
      { x: -41, y: 0, z: -30, yaw: Math.PI * 0.75 },
      { x: 41, y: 0, z: 30, yaw: -Math.PI * 0.25 },
      { x: 41, y: 0, z: -30, yaw: -Math.PI * 0.75 },
      { x: -41, y: 0, z: 30, yaw: Math.PI * 0.25 },
    ],
  },
  kizil_fabrika: {
    id: 'kizil_fabrika',
    name: 'Kızıl Fabrika',
    subtitle: 'Dev Tuğla Dökümhane · 100×100m',
    size: 50,
    theme: {
      skyTop: 0x2c3e50,
      skyMid: 0x7c5c52,
      skyHorizon: 0xf0be8c,
      sunColor: 0xffd2a1,
      sunIntensity: 3.1,
      sunDir: [-62, 34, -36],
      hemiSky: 0xd9b398,
      hemiGround: 0x4b413d,
      hemiIntensity: 1.15,
      fillColor: 0x8eaac4,
      fillIntensity: 0.76,
      fogColor: 0xd2b59e,
      fogDensity: 0.0038,
      exposure: 1.14,
      groundMat: 'industrial_floor',
      outerKind: 'desert',
      ambientParticles: 'dust',
      footstepSurface: 'concrete',
    },
    boxes: fabrikaBoxes,
    ramps: fabrikaRamps,
    props: [
      { kind: 'crane', x: -58, y: 0, z: -28, rotY: 0.2, scale: 1.25 },
      { kind: 'crane', x: 58, y: 0, z: 28, rotY: -2.9, scale: 1.2 },
      { kind: 'lamp', x: -22, y: 0, z: -26 },
      { kind: 'lamp', x: 22, y: 0, z: -26 },
      { kind: 'lamp', x: -22, y: 0, z: 26 },
      { kind: 'lamp', x: 22, y: 0, z: 26 },
      { kind: 'barrel', x: -16.5, y: 0, z: -12 },
      { kind: 'barrel', x: -15.5, y: 0, z: -11 },
      { kind: 'barrel', x: 16.5, y: 0, z: 12 },
      { kind: 'barrel', x: 15.5, y: 0, z: 11 },
      { kind: 'barrel', x: -32, y: 0, z: 24 },
      { kind: 'barrel', x: 32, y: 0, z: -24 },
      { kind: 'sandbag', x: -34, y: 0, z: 0, rotY: Math.PI / 2 },
      { kind: 'sandbag', x: 34, y: 0, z: 0, rotY: -Math.PI / 2 },
    ],
    spawns: [
      { x: -21, y: 0, z: -43, yaw: Math.PI, team: 'alpha' },
      { x: -8, y: 0, z: -43, yaw: Math.PI, team: 'alpha' },
      { x: 8, y: 0, z: -43, yaw: Math.PI, team: 'alpha' },
      { x: 21, y: 0, z: -43, yaw: Math.PI, team: 'alpha' },
      { x: -21, y: 0, z: 43, yaw: 0, team: 'bravo' },
      { x: -8, y: 0, z: 43, yaw: 0, team: 'bravo' },
      { x: 8, y: 0, z: 43, yaw: 0, team: 'bravo' },
      { x: 21, y: 0, z: 43, yaw: 0, team: 'bravo' },
      { x: -43, y: 0, z: -32, yaw: Math.PI * 0.75 },
      { x: 43, y: 0, z: 32, yaw: -Math.PI * 0.25 },
      { x: 43, y: 0, z: -32, yaw: -Math.PI * 0.75 },
      { x: -43, y: 0, z: 32, yaw: Math.PI * 0.25 },
    ],
  },
  mavi_vaha: {
    id: 'mavi_vaha',
    name: 'Mavi Vaha',
    subtitle: 'Sahil Kalesi & Çini Avlu · 96×96m',
    size: 48,
    theme: {
      skyTop: 0x0f52ba,
      skyMid: 0x4fa3e3,
      skyHorizon: 0xdff2ff,
      sunColor: 0xfff3d4,
      sunIntensity: 3.3,
      sunDir: [52, 54, 34],
      hemiSky: 0x99d6ff,
      hemiGround: 0x9caea8,
      hemiIntensity: 1.24,
      fillColor: 0x7ec0ee,
      fillIntensity: 0.85,
      fogColor: 0xcbe8fa,
      fogDensity: 0.0034,
      exposure: 1.1,
      groundMat: 'tile_blue',
      outerKind: 'harbor',
      ambientParticles: 'mist',
      footstepSurface: 'concrete',
    },
    boxes: vahaBoxes,
    ramps: vahaRamps,
    props: [
      { kind: 'fountain', x: 0, y: 0, z: -9, scale: 1.2 },
      { kind: 'fountain', x: 0, y: 0, z: 9, scale: 1.2 },
      { kind: 'palm', x: -24, y: 0, z: -32, scale: 1.3 },
      { kind: 'palm', x: 24, y: 0, z: -32, scale: 1.3 },
      { kind: 'palm', x: -24, y: 0, z: 32, scale: 1.3 },
      { kind: 'palm', x: 24, y: 0, z: 32, scale: 1.3 },
      { kind: 'palm', x: -40, y: 0, z: 0, scale: 1.4 },
      { kind: 'palm', x: 40, y: 0, z: 0, scale: 1.4 },
      { kind: 'arch', x: 0, y: 0, z: -33, scale: 1.15 },
      { kind: 'arch', x: 0, y: 0, z: 33, scale: 1.15 },
      { kind: 'lamp', x: -10, y: 0, z: -23 },
      { kind: 'lamp', x: 10, y: 0, z: -23 },
      { kind: 'lamp', x: -10, y: 0, z: 23 },
      { kind: 'lamp', x: 10, y: 0, z: 23 },
    ],
    spawns: [
      { x: -18, y: 0, z: -41, yaw: Math.PI, team: 'alpha' },
      { x: -6, y: 0, z: -41, yaw: Math.PI, team: 'alpha' },
      { x: 6, y: 0, z: -41, yaw: Math.PI, team: 'alpha' },
      { x: 18, y: 0, z: -41, yaw: Math.PI, team: 'alpha' },
      { x: -18, y: 0, z: 41, yaw: 0, team: 'bravo' },
      { x: -6, y: 0, z: 41, yaw: 0, team: 'bravo' },
      { x: 6, y: 0, z: 41, yaw: 0, team: 'bravo' },
      { x: 18, y: 0, z: 41, yaw: 0, team: 'bravo' },
      { x: -41, y: 0, z: -32, yaw: Math.PI * 0.75 },
      { x: 41, y: 0, z: 32, yaw: -Math.PI * 0.25 },
      { x: 41, y: 0, z: -32, yaw: -Math.PI * 0.75 },
      { x: -41, y: 0, z: 32, yaw: Math.PI * 0.25 },
    ],
  },
  buzul_kanyon: {
    id: 'buzul_kanyon',
    name: 'Buzul Kanyonu',
    subtitle: 'Dev Kutup Vadisi · 108×108m',
    size: 54,
    theme: {
      skyTop: 0x0f3f7a,
      skyMid: 0x5c9ee6,
      skyHorizon: 0xe6f2ff,
      sunColor: 0xfef8ec,
      sunIntensity: 3.1,
      sunDir: [-48, 56, 46],
      hemiSky: 0xadd8ff,
      hemiGround: 0xc2d8eb,
      hemiIntensity: 1.25,
      fillColor: 0x8cb8e8,
      fillIntensity: 0.82,
      fogColor: 0xdcebf9,
      fogDensity: 0.0032,
      exposure: 1.05,
      groundMat: 'ice_concrete',
      outerKind: 'arctic',
      ambientParticles: 'snow',
      footstepSurface: 'snow',
    },
    boxes: buzulBoxes,
    ramps: buzulRamps,
    props: [
      { kind: 'radar', x: 5.2, y: 4.05, z: -5.2, scale: 0.85 },
      { kind: 'radar', x: -34, y: 3.6, z: 8, scale: 0.7 },
      { kind: 'pine', x: -46, y: 0, z: -26, scale: 1.5 },
      { kind: 'pine', x: -46, y: 0, z: 26, scale: 1.4 },
      { kind: 'pine', x: 46, y: 0, z: -26, scale: 1.55 },
      { kind: 'pine', x: 46, y: 0, z: 26, scale: 1.45 },
      { kind: 'pine', x: -64, y: 0, z: -30, scale: 1.7 },
      { kind: 'pine', x: 64, y: 0, z: 22, scale: 1.7 },
      { kind: 'pine', x: -62, y: 0, z: 18, scale: 1.6 },
      { kind: 'pine', x: 62, y: 0, z: -20, scale: 1.65 },
      { kind: 'lamp', x: -16, y: 0, z: -32 },
      { kind: 'lamp', x: 16, y: 0, z: -32 },
      { kind: 'lamp', x: -16, y: 0, z: 32 },
      { kind: 'lamp', x: 16, y: 0, z: 32 },
      { kind: 'barrel', x: -24, y: 0, z: -14 },
      { kind: 'barrel', x: 24, y: 0, z: 14 },
    ],
    spawns: [
      { x: -22, y: 0, z: -47, yaw: Math.PI, team: 'alpha' },
      { x: -8, y: 0, z: -47, yaw: Math.PI, team: 'alpha' },
      { x: 8, y: 0, z: -47, yaw: Math.PI, team: 'alpha' },
      { x: 22, y: 0, z: -47, yaw: Math.PI, team: 'alpha' },
      { x: -22, y: 0, z: 47, yaw: 0, team: 'bravo' },
      { x: -8, y: 0, z: 47, yaw: 0, team: 'bravo' },
      { x: 8, y: 0, z: 47, yaw: 0, team: 'bravo' },
      { x: 22, y: 0, z: 47, yaw: 0, team: 'bravo' },
      { x: -46, y: 0, z: -40, yaw: Math.PI * 0.75 },
      { x: 46, y: 0, z: 40, yaw: -Math.PI * 0.25 },
      { x: 46, y: 0, z: -40, yaw: -Math.PI * 0.75 },
      { x: -46, y: 0, z: 40, yaw: Math.PI * 0.25 },
    ],
  },
  yuksek_sehir: {
    id: 'yuksek_sehir',
    name: 'Yüksek Şehir',
    subtitle: 'Üst Geçit & Gökdelen · 100×100m',
    size: 50,
    theme: {
      skyTop: 0x1d2b44,
      skyMid: 0x516885,
      skyHorizon: 0xbacbd9,
      sunColor: 0xffe6c4,
      sunIntensity: 2.9,
      sunDir: [-55, 40, 35],
      hemiSky: 0x9ab4d1,
      hemiGround: 0x454a52,
      hemiIntensity: 1.18,
      fillColor: 0x829cb8,
      fillIntensity: 0.85,
      fogColor: 0xaabcc9,
      fogDensity: 0.0038,
      exposure: 1.15,
      groundMat: 'asphalt',
      outerKind: 'harbor',
      ambientParticles: 'mist',
      footstepSurface: 'concrete',
    },
    boxes: sehirBoxes,
    ramps: sehirRamps,
    props: [
      { kind: 'lamp', x: -16, y: 0, z: -26 },
      { kind: 'lamp', x: 16, y: 0, z: -26 },
      { kind: 'lamp', x: -16, y: 0, z: 26 },
      { kind: 'lamp', x: 16, y: 0, z: 26 },
      { kind: 'lamp', x: -24, y: 0, z: 8 },
      { kind: 'lamp', x: 24, y: 0, z: -8 },
      { kind: 'crane', x: -58, y: 0, z: -20, rotY: 0.15, scale: 1.2 },
      { kind: 'crane', x: 58, y: 0, z: 20, rotY: -2.9, scale: 1.15 },
      { kind: 'barrel', x: -8, y: 0, z: -24 },
      { kind: 'barrel', x: 8, y: 0, z: 24 },
      { kind: 'sandbag', x: -18, y: 0, z: -10, rotY: 0 },
      { kind: 'sandbag', x: 18, y: 0, z: 10, rotY: Math.PI },
    ],
    spawns: [
      { x: -20, y: 0, z: -43, yaw: Math.PI, team: 'alpha' },
      { x: -7, y: 0, z: -43, yaw: Math.PI, team: 'alpha' },
      { x: 7, y: 0, z: -43, yaw: Math.PI, team: 'alpha' },
      { x: 20, y: 0, z: -43, yaw: Math.PI, team: 'alpha' },
      { x: -20, y: 0, z: 43, yaw: 0, team: 'bravo' },
      { x: -7, y: 0, z: 43, yaw: 0, team: 'bravo' },
      { x: 7, y: 0, z: 43, yaw: 0, team: 'bravo' },
      { x: 20, y: 0, z: 43, yaw: 0, team: 'bravo' },
      { x: -43, y: 0, z: -36, yaw: Math.PI * 0.75 },
      { x: 43, y: 0, z: 36, yaw: -Math.PI * 0.25 },
      { x: 43, y: 0, z: -36, yaw: -Math.PI * 0.75 },
      { x: -43, y: 0, z: 36, yaw: Math.PI * 0.25 },
    ],
  },
  kanyon_ussu: {
    id: 'kanyon_ussu',
    name: 'Kanyon Üssü',
    subtitle: 'Çöl Havaalanı & Hangar · 104×104m',
    size: 52,
    theme: {
      skyTop: 0x204d8c,
      skyMid: 0xc28a5f,
      skyHorizon: 0xf6d3a6,
      sunColor: 0xffd79a,
      sunIntensity: 3.35,
      sunDir: [64, 38, -28],
      hemiSky: 0xdab492,
      hemiGround: 0x996d45,
      hemiIntensity: 1.2,
      fillColor: 0x8cb3db,
      fillIntensity: 0.76,
      fogColor: 0xe8c49c,
      fogDensity: 0.0034,
      exposure: 1.12,
      groundMat: 'desert_floor',
      outerKind: 'desert',
      ambientParticles: 'dust',
      footstepSurface: 'sand',
    },
    boxes: kanyonBoxes,
    ramps: kanyonRamps,
    props: [
      { kind: 'radar', x: 4.5, y: 4.05, z: -4.5, scale: 0.8 },
      { kind: 'crane', x: -62, y: 0, z: 0, rotY: 0.1, scale: 1.3 },
      { kind: 'palm', x: -24, y: 0, z: -42, scale: 1.35 },
      { kind: 'palm', x: 24, y: 0, z: -42, scale: 1.3 },
      { kind: 'palm', x: -24, y: 0, z: 42, scale: 1.35 },
      { kind: 'palm', x: 24, y: 0, z: 42, scale: 1.3 },
      { kind: 'sandbag', x: -8, y: 0, z: -26, rotY: 0 },
      { kind: 'sandbag', x: 8, y: 0, z: 26, rotY: Math.PI },
      { kind: 'lamp', x: -16, y: 0, z: -18 },
      { kind: 'lamp', x: 16, y: 0, z: 18 },
      { kind: 'lamp', x: 16, y: 0, z: -18 },
      { kind: 'lamp', x: -16, y: 0, z: 18 },
      { kind: 'barrel', x: -22, y: 0, z: -12 },
      { kind: 'barrel', x: 22, y: 0, z: 12 },
    ],
    spawns: [
      { x: -22, y: 0, z: -45, yaw: Math.PI, team: 'alpha' },
      { x: -8, y: 0, z: -45, yaw: Math.PI, team: 'alpha' },
      { x: 8, y: 0, z: -45, yaw: Math.PI, team: 'alpha' },
      { x: 22, y: 0, z: -45, yaw: Math.PI, team: 'alpha' },
      { x: -22, y: 0, z: 45, yaw: 0, team: 'bravo' },
      { x: -8, y: 0, z: 45, yaw: 0, team: 'bravo' },
      { x: 8, y: 0, z: 45, yaw: 0, team: 'bravo' },
      { x: 22, y: 0, z: 45, yaw: 0, team: 'bravo' },
      { x: -44, y: 0, z: -36, yaw: Math.PI * 0.75 },
      { x: 44, y: 0, z: 36, yaw: -Math.PI * 0.25 },
      { x: 44, y: 0, z: -36, yaw: -Math.PI * 0.75 },
      { x: -44, y: 0, z: 36, yaw: Math.PI * 0.25 },
    ],
  },
};

export const MAP_ORDER: MapId[] = [
  'col_kalesi',
  'liman_deposu',
  'kutup_ussu',
  'antik_tapinak',
  'kizil_fabrika',
  'mavi_vaha',
  'buzul_kanyon',
  'yuksek_sehir',
  'kanyon_ussu',
];
