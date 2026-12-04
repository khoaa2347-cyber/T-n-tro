export interface MapObstacle {
  x: number;
  z: number;
  radius: number;
  height: number;
  kind: 'pillar' | 'ice_spire' | 'forge_column' | 'jungle_tree' | 'swamp_totem' | 'silent_torii';
}

export interface MapEnvironmentSpec {
  chapterIndex: number;
  id: 'cathedral' | 'ice' | 'fire' | 'jungle' | 'swamp' | 'silent';
  label: string;
  effectLabel: string | null;
  moveSpeedMultiplier: number;
  accelDamping: number;
  stopDamping: number;
  isSlippery: boolean;
  burnDamage: number;
  burnIntervalSec: number;
}

export const MAP_ARENA_RADIUS = 25.5;

export const FIRE_MAP_BURN_DAMAGE = 1;
export const FIRE_MAP_BURN_INTERVAL_SEC = 4.0;
export const SWAMP_MAP_MOVE_SPEED_MULT = 0.8;
export const ICE_MAP_ACCEL_DAMPING = 3.8;
export const ICE_MAP_STOP_DAMPING = 2.5;
export const NORMAL_ACCEL_DAMPING = 14.0;
export const NORMAL_STOP_DAMPING = 16.0;

const MAP_SPECS: MapEnvironmentSpec[] = [
  {
    chapterIndex: 0,
    id: 'cathedral',
    label: 'Thánh Điện Tro Tàn',
    effectLabel: null,
    moveSpeedMultiplier: 1.0,
    accelDamping: NORMAL_ACCEL_DAMPING,
    stopDamping: NORMAL_STOP_DAMPING,
    isSlippery: false,
    burnDamage: 0,
    burnIntervalSec: 0,
  },
  {
    chapterIndex: 1,
    id: 'ice',
    label: 'Hầm Mộ Huyết Băng',
    effectLabel: 'Mặt Băng: Trơn trượt',
    moveSpeedMultiplier: 1.0,
    accelDamping: ICE_MAP_ACCEL_DAMPING,
    stopDamping: ICE_MAP_STOP_DAMPING,
    isSlippery: true,
    burnDamage: 0,
    burnIntervalSec: 0,
  },
  {
    chapterIndex: 2,
    id: 'fire',
    label: 'Lò Rèn Hỗn Mang',
    effectLabel: 'Sức Nóng Lò Rèn: -1 HP / 4s',
    moveSpeedMultiplier: 1.0,
    accelDamping: NORMAL_ACCEL_DAMPING,
    stopDamping: NORMAL_STOP_DAMPING,
    isSlippery: false,
    burnDamage: FIRE_MAP_BURN_DAMAGE,
    burnIntervalSec: FIRE_MAP_BURN_INTERVAL_SEC,
  },
  {
    chapterIndex: 3,
    id: 'jungle',
    label: 'Rừng Rậm Cổ Thụ',
    effectLabel: null,
    moveSpeedMultiplier: 1.0,
    accelDamping: NORMAL_ACCEL_DAMPING,
    stopDamping: NORMAL_STOP_DAMPING,
    isSlippery: false,
    burnDamage: 0,
    burnIntervalSec: 0,
  },
  {
    chapterIndex: 4,
    id: 'swamp',
    label: 'Đầm Lầy Tội Lỗi',
    effectLabel: 'Bùn Đầm Lầy: Tốc độ -20%',
    moveSpeedMultiplier: SWAMP_MAP_MOVE_SPEED_MULT,
    accelDamping: NORMAL_ACCEL_DAMPING,
    stopDamping: NORMAL_STOP_DAMPING,
    isSlippery: false,
    burnDamage: 0,
    burnIntervalSec: 0,
  },
  {
    chapterIndex: 5,
    id: 'silent',
    label: 'Vùng Đất Thầm Lặng',
    effectLabel: 'Sương Mù Thầm Lặng: Sát Thủ Ẩn Thân',
    moveSpeedMultiplier: 1.0,
    accelDamping: NORMAL_ACCEL_DAMPING,
    stopDamping: NORMAL_STOP_DAMPING,
    isSlippery: false,
    burnDamage: 0,
    burnIntervalSec: 0,
  },
];

export function getMapEnvironmentSpec(chapterIndex: number): MapEnvironmentSpec {
  const safe = Math.max(0, Math.min(MAP_SPECS.length - 1, Math.floor(chapterIndex)));
  return MAP_SPECS[safe];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes continuous navigable terrain height at (x, z) for each chapter's map.
 * Every map has a distinct topographical profile both inside the arena and in the outer perimeter.
 */
export function getChapterGroundHeight(
  chapterIndex: number,
  x: number,
  z: number,
  isBossStage = false,
): number {
  const r = Math.hypot(x, z);
  const outerT = smoothstep(MAP_ARENA_RADIUS + 0.8, MAP_ARENA_RADIUS + 26, r);
  const outerRidge =
    Math.sin(x * 0.14) * Math.cos(z * 0.14) * 2.4 +
    Math.sin(x * 0.31 + z * 0.27) * 1.1;

  if (chapterIndex === 0 && isBossStage) {
    // Map 1 Boss (Gothic Castle Throne Room): Flat marble floor + elevated Throne Dais at (0, -15.5)
    const throneDist = Math.hypot(x, (z + 15.5) * 0.82);
    const dais = (1 - smoothstep(2.8, 5.2, throneDist)) * 0.62;
    return dais;
  }

  if (chapterIndex === 1) {
    // Map 2 (Hầm Mộ Huyết Băng): Sunken smooth ice lake in center + terraced snow rim
    const rimUp = smoothstep(10.5, 16.5, r) * 0.56;
    const centerIce = -0.22 * (1 - smoothstep(9.5, 14.5, r));
    const snowWave = Math.sin(x * 0.22 - z * 0.18) * 0.08 * smoothstep(13.0, 22.0, r);
    const outerGlacier = outerT * outerT * (6.8 + Math.abs(outerRidge) * 1.45);
    return centerIce + rimUp + snowWave + outerGlacier;
  }

  if (chapterIndex === 2 && isBossStage) {
    // Map 3 Boss (Lava-Surrounded Basalt Island): 16.5m raised island surrounded by sunken molten lava river
    const islandDrop = smoothstep(15.6, 17.4, r) * -1.05;
    const outerRim = smoothstep(32.0, 44.0, r) * (6.8 + Math.abs(outerRidge) * 1.3);
    return 0.52 + islandDrop + outerRim;
  }

  if (chapterIndex === 2) {
    // Map 3 (Lò Rèn Hỗn Mang): Elevated central octagonal anvil dais + 4 stone causeways over sunken lava moat
    const boxDist = Math.max(Math.abs(x), Math.abs(z));
    const centralPlatform = (1 - smoothstep(6.8, 9.8, boxDist)) * 0.46;
    const moatRing = smoothstep(13.0, 15.5, r) * (1 - smoothstep(23.5, 25.5, r));
    const onCrossBridge =
      (1 - smoothstep(2.4, 4.4, Math.abs(x))) +
      (1 - smoothstep(2.4, 4.4, Math.abs(z)));
    const bridgeMask = Math.min(1, onCrossBridge);
    const sunkenMoat = -0.26 * moatRing * (1 - bridgeMask * 0.92);
    const outerVolcano = outerT * outerT * (7.2 + outerRidge * 1.35);
    return centralPlatform + sunkenMoat + outerVolcano;
  }

  if (chapterIndex === 3) {
    // Map 4 (Rừng Rậm): Natural undulating forest hills, east/west earthen knolls, winding hollow trail
    const trailCenterX = Math.sin(z * 0.13) * 2.2;
    const trailDist = Math.abs(x - trailCenterX);
    const trailGroove = -0.16 * (1 - smoothstep(1.8, 5.2, trailDist));
    const eastKnoll = Math.exp(-((x - 12.5) ** 2 + (z + 2.0) ** 2) / 36) * 0.84;
    const westKnoll = Math.exp(-((x + 13.0) ** 2 + (z - 2.5) ** 2) / 38) * 0.78;
    const rolling =
      (Math.sin(x * 0.16 + 0.4) * Math.cos(z * 0.15) * 0.24 +
        Math.sin((x + z) * 0.24) * 0.1) *
      smoothstep(3.0, 14.0, r);
    const outerHills = outerT * (4.2 + Math.sin(x * 0.11) * Math.cos(z * 0.11) * 2.2);
    return trailGroove + eastKnoll + westKnoll + rolling + outerHills;
  }

  if (chapterIndex === 4) {
    // Map 5 (Đầm Lầy Tội Lỗi): Shallow submerged bog floor with raised muddy islands & winding root ridges
    const baseBog = -0.14;
    const southIsle = Math.exp(-(x * x + (z - 13.5) ** 2) / 42) * 0.34;
    const northIsle = Math.exp(-(x * x + (z + 14.0) ** 2) / 48) * 0.38;
    const westBank = Math.exp(-((x + 11.8) ** 2 + (z + 1.2) ** 2) / 32) * 0.42;
    const eastBank = Math.exp(-((x - 11.8) ** 2 + (z - 1.4) ** 2) / 32) * 0.4;
    const causeway =
      Math.exp(-((x - Math.sin(z * 0.18) * 2.4) ** 2) / 14) *
      0.22 *
      (1 - smoothstep(16.0, 24.0, r));
    const outerMudRim = outerT * (3.2 + outerRidge * 0.85);
    return Math.min(0.45, baseBog + southIsle + northIsle + westBank + eastBank + causeway) + outerMudRim;
  }

  if (chapterIndex === 5) {
    // Map 6 (Vùng Đất Thầm Lặng): Moonlit sunken silent courtyard, terraced N/S shrines & flanking mist channels
    const courtyardBasin = -0.20 * (1 - smoothstep(6.0, 9.2, r));
    const northTerrace = Math.exp(-((x * x) * 0.55 + (z + 15.2) ** 2) / 36) * 0.48;
    const southTerrace = Math.exp(-((x * x) * 0.55 + (z - 14.5) ** 2) / 34) * 0.24;
    const mistCanal =
      -0.18 *
      smoothstep(8.2, 11.4, Math.abs(x)) *
      (1 - smoothstep(14.5, 18.5, Math.abs(x))) *
      (1 - smoothstep(16.0, 22.0, Math.abs(z)));
    const outerBambooHills = outerT * (5.2 + Math.cos(x * 0.13) * Math.sin(z * 0.13) * 1.9);
    return courtyardBasin + northTerrace + southTerrace + mistCanal + outerBambooHills;
  }

  // Map 1 (Thánh Điện Tro Tàn): Stepped central sanctuary dais + outer sunken ambulatory
  const centralDais = (1 - smoothstep(4.6, 6.2, r)) * 0.36;
  const ambulatory = -0.12 * smoothstep(14.5, 17.0, r) * (1 - smoothstep(20.5, 22.8, r));
  const outerCrags = outerT * outerT * (5.5 + outerRidge);
  return centralDais + ambulatory + outerCrags;
}

const CHAPTER_OBSTACLES: MapObstacle[][] = [
  // Chapter 1: Grand Cathedral Colonnade flanking the central aisle
  [
    { x: -9.8, z: -13.5, radius: 1.25, height: 7.4, kind: 'pillar' },
    { x: 9.8, z: -13.5, radius: 1.25, height: 7.4, kind: 'pillar' },
    { x: -9.8, z: -2.0, radius: 1.25, height: 4.2, kind: 'pillar' },
    { x: 9.8, z: -2.0, radius: 1.25, height: 7.4, kind: 'pillar' },
    { x: -10.2, z: 9.2, radius: 1.25, height: 7.4, kind: 'pillar' },
    { x: 10.2, z: 9.2, radius: 1.25, height: 4.2, kind: 'pillar' },
    { x: -16.5, z: -6.5, radius: 1.25, height: 7.4, kind: 'pillar' },
    { x: 16.5, z: -6.5, radius: 1.25, height: 4.2, kind: 'pillar' },
  ],
  // Chapter 2: Blood-Ice Crypt jagged ice spires framing the frozen lake
  [
    { x: -13.0, z: -11.5, radius: 1.35, height: 6.2, kind: 'ice_spire' },
    { x: 13.0, z: -11.5, radius: 1.35, height: 6.8, kind: 'ice_spire' },
    { x: -16.8, z: 1.5, radius: 1.45, height: 7.5, kind: 'ice_spire' },
    { x: 16.8, z: 1.5, radius: 1.45, height: 5.8, kind: 'ice_spire' },
    { x: -11.8, z: 12.8, radius: 1.3, height: 6.4, kind: 'ice_spire' },
    { x: 11.8, z: 12.8, radius: 1.3, height: 6.0, kind: 'ice_spire' },
    { x: -9.5, z: -19.2, radius: 1.2, height: 7.2, kind: 'ice_spire' },
    { x: 9.5, z: -19.2, radius: 1.2, height: 7.2, kind: 'ice_spire' },
  ],
  // Chapter 3: Chaos Forge massive iron anvil columns around the central platform & bridges
  [
    { x: -11.2, z: -11.2, radius: 1.42, height: 8.2, kind: 'forge_column' },
    { x: 11.2, z: -11.2, radius: 1.42, height: 8.2, kind: 'forge_column' },
    { x: -11.2, z: 10.8, radius: 1.42, height: 8.2, kind: 'forge_column' },
    { x: 11.2, z: 10.8, radius: 1.42, height: 8.2, kind: 'forge_column' },
    { x: -18.5, z: -4.2, radius: 1.35, height: 6.4, kind: 'forge_column' },
    { x: 18.5, z: 4.2, radius: 1.35, height: 6.4, kind: 'forge_column' },
  ],
  // Chapter 4: Ancient Jungle gnarled tree trunks & mossy rune stones inside the clearing
  [
    { x: -11.5, z: -10.5, radius: 1.32, height: 9.5, kind: 'jungle_tree' },
    { x: 12.2, z: -8.8, radius: 1.28, height: 9.2, kind: 'jungle_tree' },
    { x: -15.5, z: 2.0, radius: 1.38, height: 10.0, kind: 'jungle_tree' },
    { x: 14.8, z: 5.5, radius: 1.32, height: 9.4, kind: 'jungle_tree' },
    { x: -11.8, z: 12.6, radius: 1.25, height: 8.8, kind: 'jungle_tree' },
    { x: 11.0, z: 13.8, radius: 1.25, height: 9.0, kind: 'jungle_tree' },
    { x: 0.0, z: -20.8, radius: 1.35, height: 10.2, kind: 'jungle_tree' },
  ],
  // Chapter 5: Swamp of Sin twisted mangrove roots & glowing bog totems
  [
    { x: -13.2, z: -11.2, radius: 1.24, height: 5.8, kind: 'swamp_totem' },
    { x: 13.0, z: -10.2, radius: 1.24, height: 6.2, kind: 'swamp_totem' },
    { x: -16.2, z: 3.8, radius: 1.3, height: 6.8, kind: 'swamp_totem' },
    { x: 15.8, z: 3.6, radius: 1.3, height: 6.4, kind: 'swamp_totem' },
    { x: -10.8, z: 11.5, radius: 1.2, height: 5.4, kind: 'swamp_totem' },
    { x: 10.5, z: 12.2, radius: 1.2, height: 5.6, kind: 'swamp_totem' },
    { x: -9.5, z: -18.5, radius: 1.2, height: 6.5, kind: 'swamp_totem' },
  ],
  // Chapter 6: Vùng Đất Thầm Lặng silent stone lanterns & Torii shrine pillars
  [
    { x: -12.4, z: -11.5, radius: 1.25, height: 6.8, kind: 'silent_torii' },
    { x: 12.4, z: -11.5, radius: 1.25, height: 6.8, kind: 'silent_torii' },
    { x: -16.4, z: 0.5, radius: 1.3, height: 7.2, kind: 'silent_torii' },
    { x: 16.4, z: 0.5, radius: 1.3, height: 7.2, kind: 'silent_torii' },
    { x: -11.2, z: 12.2, radius: 1.2, height: 6.4, kind: 'silent_torii' },
    { x: 11.2, z: 12.2, radius: 1.2, height: 6.4, kind: 'silent_torii' },
    { x: 0.0, z: -20.5, radius: 1.35, height: 8.2, kind: 'silent_torii' },
  ],
];

const CHAPTER_BOSS_OBSTACLES: MapObstacle[][] = [
  // Ch1 Boss Castle Hall: wide colonnades leaving red carpet & throne aisle clear
  [
    { x: -11.4, z: -11.5, radius: 1.25, height: 8.8, kind: 'pillar' },
    { x: 11.4, z: -11.5, radius: 1.25, height: 8.8, kind: 'pillar' },
    { x: -11.4, z: 0.0, radius: 1.25, height: 8.8, kind: 'pillar' },
    { x: 11.4, z: 0.0, radius: 1.25, height: 8.8, kind: 'pillar' },
    { x: -11.4, z: 11.0, radius: 1.25, height: 8.8, kind: 'pillar' },
    { x: 11.4, z: 11.0, radius: 1.25, height: 8.8, kind: 'pillar' },
  ],
  // Ch2 Boss Ice Prison: outer spires leaving central ice monolith & shatter zone clear
  CHAPTER_OBSTACLES[1],
  // Ch3 Boss Lava Island: zero inner pillars so the 16.5m lava river perimeter is pure & lethal
  [],
  // Ch4 Boss Forest Bush: outer trees clear of central bush ambush & dodge path
  CHAPTER_OBSTACLES[3],
  // Ch5 Boss Swamp Lake: flanking totems clear of central swamp lake
  CHAPTER_OBSTACLES[4],
  // Ch6 Boss Silent Shrine Courtyard: outer torii & lanterns leaving center clear for Kage duel
  CHAPTER_OBSTACLES[5],
];

export function getChapterObstacles(
  chapterIndex: number,
  isBossStage = false,
): MapObstacle[] {
  const safe = Math.max(0, Math.min(CHAPTER_OBSTACLES.length - 1, Math.floor(chapterIndex)));
  return isBossStage ? CHAPTER_BOSS_OBSTACLES[safe] : CHAPTER_OBSTACLES[safe];
}

export function tickEnvironmentHazard(
  burnTimer: number,
  dt: number,
  chapterIndex: number,
): { nextTimer: number; damageTriggered: number } {
  const spec = getMapEnvironmentSpec(chapterIndex);
  if (spec.burnDamage <= 0 || spec.burnIntervalSec <= 0) {
    return { nextTimer: 0, damageTriggered: 0 };
  }
  let t = burnTimer + dt;
  let dmg = 0;
  while (t >= spec.burnIntervalSec) {
    t -= spec.burnIntervalSec;
    dmg += spec.burnDamage;
  }
  return { nextTimer: t, damageTriggered: dmg };
}
