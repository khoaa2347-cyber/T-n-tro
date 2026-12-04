import type {
  EnemyArchetype,
  EnemyAttackType,
  EnemyState,
  PlayerAction,
  PlayerStats,
  PlayerWeaponId,
  QteMode,
  QteState,
} from './types';
import { getMapEnvironmentSpec } from './maps';

export const ARENA_RADIUS = 25.5;
export const STAMINA_REGEN_RATE = 34;
export const STAMINA_REGEN_GUARD_MULT = 0.32;
export const STAMINA_REGEN_DELAY = 0.78;

export const COSTS = {
  roll: 22,
  jump: 14,
  jumpSlam: 18,
  light: 16,
  heavy: 28,
  sprintPerSec: 16,
  blockBase: 14,
} as const;

export interface AttackSpec {
  action: PlayerAction;
  staminaCost: number;
  duration: number;
  windupEnd: number;
  activeEnd: number;
  damage: number;
  poiseDamage: number;
  range: number;
  arcCos: number;
  lungeSpeed: number;
}

export const PLAYER_ATTACKS: Record<
  'light_1' | 'light_2' | 'light_3' | 'light_4' | 'light_5' | 'light_6' | 'heavy' | 'heavy_2' | 'jump_slam',
  AttackSpec
> = {
  light_1: {
    action: 'light_1',
    staminaCost: COSTS.light,
    duration: 0.48,
    windupEnd: 0.14,
    activeEnd: 0.29,
    damage: 28,
    poiseDamage: 22,
    range: 3.1,
    arcCos: 0.2,
    lungeSpeed: 4.5,
  },
  light_2: {
    action: 'light_2',
    staminaCost: COSTS.light,
    duration: 0.46,
    windupEnd: 0.12,
    activeEnd: 0.28,
    damage: 32,
    poiseDamage: 24,
    range: 3.2,
    arcCos: 0.15,
    lungeSpeed: 5.0,
  },
  light_3: {
    action: 'light_3',
    staminaCost: COSTS.light + 2,
    duration: 0.54,
    windupEnd: 0.16,
    activeEnd: 0.32,
    damage: 38,
    poiseDamage: 32,
    range: 3.85,
    arcCos: 0.32,
    lungeSpeed: 8.6,
  },
  light_4: {
    action: 'light_4',
    staminaCost: COSTS.light + 4,
    duration: 0.62,
    windupEnd: 0.18,
    activeEnd: 0.38,
    damage: 44,
    poiseDamage: 38,
    range: 3.55,
    arcCos: -0.35,
    lungeSpeed: 6.2,
  },
  light_5: {
    action: 'light_5',
    staminaCost: COSTS.light + 3,
    duration: 0.52,
    windupEnd: 0.14,
    activeEnd: 0.32,
    damage: 46,
    poiseDamage: 40,
    range: 3.5,
    arcCos: 0.05,
    lungeSpeed: 7.0,
  },
  light_6: {
    action: 'light_6',
    staminaCost: COSTS.light + 6,
    duration: 0.72,
    windupEnd: 0.22,
    activeEnd: 0.44,
    damage: 58,
    poiseDamage: 52,
    range: 3.8,
    arcCos: -0.1,
    lungeSpeed: 8.2,
  },
  heavy: {
    action: 'heavy',
    staminaCost: COSTS.heavy,
    duration: 0.76,
    windupEnd: 0.26,
    activeEnd: 0.48,
    damage: 62,
    poiseDamage: 60,
    range: 3.85,
    arcCos: -1.0,
    lungeSpeed: 5.5,
  },
  heavy_2: {
    action: 'heavy_2',
    staminaCost: COSTS.heavy + 4,
    duration: 0.84,
    windupEnd: 0.28,
    activeEnd: 0.50,
    damage: 68,
    poiseDamage: 68,
    range: 4.0,
    arcCos: -0.65,
    lungeSpeed: 8.6,
  },
  jump_slam: {
    action: 'jump_slam',
    staminaCost: COSTS.jumpSlam,
    duration: 0.68,
    windupEnd: 0.18,
    activeEnd: 0.38,
    damage: 58,
    poiseDamage: 56,
    range: 3.65,
    arcCos: -0.1,
    lungeSpeed: 9.4,
  },
};

export type PlayerAttackKey = keyof typeof PLAYER_ATTACKS;

export const BOW_LIGHT_STAMINA_COST = COSTS.light;
export const BOW_HEAVY_STAMINA_COST = COSTS.light * 3;
export const BOW_HEAVY_ARROW_DAMAGE = 34;

export function getPlayerMoveSpeedMultiplier(weaponId: PlayerWeaponId): number {
  return weaponId === 'bow' ? 1.2 : 1.0;
}

export function getEffectivePlayerMoveSpeedMultiplier(
  weaponId: PlayerWeaponId,
  chapterIndex: number,
): number {
  return (
    getPlayerMoveSpeedMultiplier(weaponId) *
    getMapEnvironmentSpec(chapterIndex).moveSpeedMultiplier
  );
}

export function canWeaponJumpAttack(weaponId: PlayerWeaponId): boolean {
  return weaponId !== 'bow';
}

export const DAGGER_BASE_SPEED_MULT = 1.6;
export const DAGGER_RANGE_MULT = 0.5;
export const DAGGER_STAMINA_COST_MULT = 0.8;
export const DAGGER_BACKSTAB_MULT = 1.5;
export const DAGGER_STUN_BACKSTAB_MULT = 2.5;
export const DAGGER_DODGE_TRIGGER_COUNT = 3;
export const DAGGER_DODGE_BUFF_MULT = 1.6;
export const DAGGER_DODGE_BUFF_DURATION = 3.0;

export function getEffectiveWeaponAttackSpeedMult(
  stats: Pick<PlayerStats, 'daggerSpeedBuffTimer'>,
  weaponId: PlayerWeaponId,
): number {
  return weaponId === 'dagger' && stats.daggerSpeedBuffTimer > 0
    ? DAGGER_DODGE_BUFF_MULT
    : 1;
}

export const SPEAR_HEAVY_STUN_SEC = 0.5;
export const SPEAR_HEAVY_SLOW_SEC = 3.0;
export const SPEAR_SLOW_SPEED_MULT = 0.45;

export const SPEAR_ATTACK_SPECS: Record<PlayerAttackKey, AttackSpec> = {
  light_1: {
    action: 'light_1',
    staminaCost: 16,
    duration: 0.46,
    windupEnd: 0.13,
    activeEnd: 0.28,
    damage: 28,
    poiseDamage: 22,
    range: 4.55,
    arcCos: 0.42,
    lungeSpeed: 8.2,
  },
  light_2: {
    action: 'light_2',
    staminaCost: 16,
    duration: 0.48,
    windupEnd: 0.14,
    activeEnd: 0.30,
    damage: 31,
    poiseDamage: 24,
    range: 4.15,
    arcCos: -0.25,
    lungeSpeed: 5.5,
  },
  light_3: {
    action: 'light_3',
    staminaCost: 18,
    duration: 0.52,
    windupEnd: 0.15,
    activeEnd: 0.32,
    damage: 36,
    poiseDamage: 30,
    range: 4.85,
    arcCos: 0.46,
    lungeSpeed: 10.6,
  },
  light_4: {
    action: 'light_4',
    staminaCost: 20,
    duration: 0.58,
    windupEnd: 0.17,
    activeEnd: 0.36,
    damage: 39,
    poiseDamage: 34,
    range: 4.25,
    arcCos: -0.35,
    lungeSpeed: 6.0,
  },
  light_5: {
    action: 'light_5',
    staminaCost: 19,
    duration: 0.50,
    windupEnd: 0.14,
    activeEnd: 0.31,
    damage: 42,
    poiseDamage: 36,
    range: 4.70,
    arcCos: 0.40,
    lungeSpeed: 9.2,
  },
  light_6: {
    action: 'light_6',
    staminaCost: 22,
    duration: 0.66,
    windupEnd: 0.20,
    activeEnd: 0.42,
    damage: 48,
    poiseDamage: 46,
    range: 4.45,
    arcCos: -0.55,
    lungeSpeed: 7.6,
  },
  heavy: {
    action: 'heavy',
    staminaCost: 30,
    duration: 0.56,
    windupEnd: 0.16,
    activeEnd: 0.34,
    damage: 32,
    poiseDamage: 38,
    range: 4.90,
    arcCos: 0.35,
    lungeSpeed: 12.6,
  },
  heavy_2: {
    action: 'heavy_2',
    staminaCost: 0,
    duration: 0.84,
    windupEnd: 0.38,
    activeEnd: 0.56,
    damage: 48,
    poiseDamage: 56,
    range: 3.90,
    arcCos: -1.0,
    lungeSpeed: 8.6,
  },
  jump_slam: {
    action: 'jump_slam',
    staminaCost: 18,
    duration: 0.68,
    windupEnd: 0.18,
    activeEnd: 0.38,
    damage: 54,
    poiseDamage: 52,
    range: 4.10,
    arcCos: -0.20,
    lungeSpeed: 9.0,
  },
};

export function getPlayerAttackSpec(
  weaponId: PlayerWeaponId,
  actionKey: PlayerAttackKey,
  speedBuffMult = 1,
): AttackSpec {
  const base = PLAYER_ATTACKS[actionKey];
  if (weaponId === 'dual_blades') {
    // Song Đao: 1.6x faster speed, X-dash heavy lunge, 2/3 sword light damage, weaker jump_slam, 3/4 range
    const speedScale = 1 / 1.6;
    if (actionKey === 'heavy' || actionKey === 'heavy_2') {
      return {
        ...base,
        staminaCost: actionKey === 'heavy' ? 26 : 28,
        duration: actionKey === 'heavy' ? 0.56 : 0.58,
        windupEnd: actionKey === 'heavy' ? 0.19 : 0.18,
        activeEnd: actionKey === 'heavy' ? 0.35 : 0.36,
        damage: actionKey === 'heavy' ? 48 : 52,
        poiseDamage: actionKey === 'heavy' ? 46 : 52,
        range: actionKey === 'heavy' ? 3.15 : 3.25,
        arcCos: actionKey === 'heavy' ? 0.05 : -0.25,
        lungeSpeed: actionKey === 'heavy' ? 13.8 : 11.5,
      };
    }
    return {
      ...base,
      duration: Number((base.duration * speedScale).toFixed(3)),
      windupEnd: Number((base.windupEnd * speedScale).toFixed(3)),
      activeEnd: Number((base.activeEnd * speedScale).toFixed(3)),
      damage:
        actionKey === 'jump_slam'
          ? 36
          : Math.round(base.damage * (2 / 3)),
      poiseDamage: Math.round(base.poiseDamage * 0.72),
      range: Number((base.range * 0.75).toFixed(3)),
      lungeSpeed: Number((base.lungeSpeed * 1.12).toFixed(2)),
    };
  }
  if (weaponId === 'dagger') {
    // Dao Găm: 1.6x base speed + dodge buff, dash-through heavy (0 stamina on stunned target), rebalanced frontal dmg
    const effectiveSpeed = DAGGER_BASE_SPEED_MULT * Math.max(1, speedBuffMult);
    const speedScale = 1 / effectiveSpeed;
    const buffScale = 1 / Math.max(1, speedBuffMult);
    if (actionKey === 'heavy' || actionKey === 'heavy_2') {
      return {
        ...base,
        staminaCost: actionKey === 'heavy' ? 22 : 24,
        duration: Number(((actionKey === 'heavy' ? 0.48 : 0.52) * buffScale).toFixed(3)),
        windupEnd: Number(((actionKey === 'heavy' ? 0.12 : 0.14) * buffScale).toFixed(3)),
        activeEnd: Number(((actionKey === 'heavy' ? 0.30 : 0.32) * buffScale).toFixed(3)),
        damage: actionKey === 'heavy' ? 42 : 46,
        poiseDamage: actionKey === 'heavy' ? 38 : 42,
        range: actionKey === 'heavy' ? 2.35 : 2.45,
        arcCos: -0.35,
        lungeSpeed: actionKey === 'heavy' ? 16.4 : 14.5,
      };
    }
    return {
      ...base,
      staminaCost: Math.max(8, Math.round(base.staminaCost * DAGGER_STAMINA_COST_MULT)),
      duration: Number((base.duration * speedScale).toFixed(3)),
      windupEnd: Number((base.windupEnd * speedScale).toFixed(3)),
      activeEnd: Number((base.activeEnd * speedScale).toFixed(3)),
      damage: actionKey === 'jump_slam' ? 38 : Math.round(base.damage * 0.62),
      poiseDamage: Math.round(base.poiseDamage * 0.72),
      range: Number((base.range * DAGGER_RANGE_MULT).toFixed(3)),
      lungeSpeed: Number((base.lungeSpeed * 1.15).toFixed(2)),
    };
  }
  if (weaponId === 'greathammer') {
    // Búa Trảm: slower & 2x stamina, rebalanced forceful crushing heavy slam & high-impact lights
    if (actionKey === 'heavy') {
      return {
        ...base,
        staminaCost: 56,
        duration: 1.12,
        windupEnd: 0.44,
        activeEnd: 0.68,
        damage: 86,
        poiseDamage: 92,
        range: 4.10,
        arcCos: -0.25,
        lungeSpeed: 6.4,
      };
    }
    if (actionKey === 'heavy_2') {
      return {
        ...base,
        staminaCost: 64,
        duration: 1.16,
        windupEnd: 0.42,
        activeEnd: 0.68,
        damage: 96,
        poiseDamage: 104,
        range: 4.25,
        arcCos: -0.45,
        lungeSpeed: 7.2,
      };
    }
    if (actionKey === 'jump_slam') {
      return {
        ...base,
        staminaCost: 36,
        duration: 0.96,
        windupEnd: 0.26,
        activeEnd: 0.54,
        damage: 98,
        poiseDamage: 94,
        range: 3.95,
        arcCos: -0.20,
        lungeSpeed: 8.2,
      };
    }
    return {
      ...base,
      staminaCost: base.staminaCost * 2,
      duration: Number((base.duration * 1.42).toFixed(3)),
      windupEnd: Number((base.windupEnd * 1.45).toFixed(3)),
      activeEnd: Number((base.activeEnd * 1.42).toFixed(3)),
      damage: Math.round(base.damage * 1.44),
      poiseDamage: Math.round(base.poiseDamage * 1.48),
      range: Number((base.range * 1.08).toFixed(3)),
      lungeSpeed: Number((base.lungeSpeed * 0.85).toFixed(2)),
    };
  }
  if (weaponId === 'spear') {
    return SPEAR_ATTACK_SPECS[actionKey];
  }
  return base;
}

export function createInitialPlayerStats(): PlayerStats {
  return {
    hp: 160,
    maxHp: 160,
    ghostHp: 160,
    stamina: 125,
    maxStamina: 125,
    ghostStamina: 125,
    staminaRegenDelay: 0,
    exhaustedTimer: 0,
    poise: 60,
    maxPoise: 60,
    ghostPoise: 60,
    poiseRegenDelay: 0,
    flasks: 4,
    maxFlasks: 4,
    action: 'idle',
    actionTimer: 0,
    actionDuration: 0,
    comboWindow: 0,
    guardHeldTime: 0,
    iFrameActive: false,
    parryActive: false,
    parrySuccessTimer: 0,
    hitFlashTimer: 0,
    healApplied: false,
    attackHitSet: false,
    staminaWarningTimer: 0,
    daggerDodgeStacks: 0,
    daggerSpeedBuffTimer: 0,
  };
}

export function recordDaggerDodgeSuccess(
  stats: PlayerStats,
  weaponId: PlayerWeaponId,
): { buffActivated: boolean; stacks: number } {
  if (weaponId !== 'dagger') {
    return { buffActivated: false, stacks: stats.daggerDodgeStacks };
  }
  stats.daggerDodgeStacks += 1;
  if (stats.daggerDodgeStacks >= DAGGER_DODGE_TRIGGER_COUNT) {
    stats.daggerDodgeStacks = 0;
    stats.daggerSpeedBuffTimer = DAGGER_DODGE_BUFF_DURATION;
    return { buffActivated: true, stacks: 0 };
  }
  return { buffActivated: false, stacks: stats.daggerDodgeStacks };
}

export const STAMINA_WARNING_DURATION = 0.45;

export function triggerStaminaWarning(
  stats: PlayerStats,
  duration = STAMINA_WARNING_DURATION,
): void {
  stats.staminaWarningTimer = Math.max(stats.staminaWarningTimer, duration);
}

export function consumeStamina(stats: PlayerStats, amount: number): boolean {
  if (stats.exhaustedTimer > 0 || stats.stamina <= 0) {
    triggerStaminaWarning(stats);
    return false;
  }
  stats.stamina = Math.max(0, stats.stamina - amount);
  stats.staminaRegenDelay = STAMINA_REGEN_DELAY;
  if (stats.stamina === 0) {
    stats.exhaustedTimer = 0.65;
  }
  return true;
}

export const PARRY_VISUAL_FLASH_DURATION = 0.42;
export const PARRY_LENS_PULSE_DURATION = 0.30;

export function computeParryLensFovOffset(
  timer: number,
  kind: 'parry' | 'stance_break' = 'parry',
  duration = PARRY_LENS_PULSE_DURATION,
): number {
  if (timer <= 0 || duration <= 0) return 0;
  const clamped = Math.max(0, Math.min(1, timer / duration));
  const progress = 1 - clamped;
  const peak = kind === 'stance_break' ? 3.2 : 2.1;
  return Math.sin(progress * Math.PI) * peak * clamped;
}

export function updateStaminaAndGhosts(
  stats: PlayerStats,
  dt: number,
  isGuarding: boolean,
  isSprinting: boolean,
): void {
  if (stats.daggerSpeedBuffTimer > 0) {
    stats.daggerSpeedBuffTimer = Math.max(0, stats.daggerSpeedBuffTimer - dt);
  }
  if (stats.staminaWarningTimer > 0) {
    stats.staminaWarningTimer = Math.max(0, stats.staminaWarningTimer - dt);
  }
  if (stats.parrySuccessTimer > 0) {
    stats.parrySuccessTimer = Math.max(0, stats.parrySuccessTimer - dt);
  }
  if (stats.exhaustedTimer > 0) {
    stats.exhaustedTimer = Math.max(0, stats.exhaustedTimer - dt);
  }
  if (isSprinting && stats.action === 'move') {
    stats.stamina = Math.max(0, stats.stamina - COSTS.sprintPerSec * dt);
    stats.staminaRegenDelay = STAMINA_REGEN_DELAY * 0.7;
    if (stats.stamina === 0) {
      stats.exhaustedTimer = 0.6;
    }
  } else if (stats.staminaRegenDelay > 0) {
    stats.staminaRegenDelay = Math.max(0, stats.staminaRegenDelay - dt);
  } else if (
    stats.action === 'idle' ||
    stats.action === 'move' ||
    stats.action === 'guard'
  ) {
    const rate =
      STAMINA_REGEN_RATE * (isGuarding ? STAMINA_REGEN_GUARD_MULT : 1.0);
    stats.stamina = Math.min(stats.maxStamina, stats.stamina + rate * dt);
  }

  // Player Poise / Stance regeneration after brief recovery delay
  if (stats.poiseRegenDelay > 0) {
    stats.poiseRegenDelay = Math.max(0, stats.poiseRegenDelay - dt);
  } else if (
    stats.action !== 'stagger' &&
    stats.action !== 'ragdoll' &&
    stats.action !== 'dead' &&
    stats.poise < stats.maxPoise
  ) {
    stats.poise = Math.min(stats.maxPoise, stats.poise + 16 * dt);
  }

  // Smooth trailing damage/drain ghost bars
  if (stats.ghostHp > stats.hp) {
    stats.ghostHp = Math.max(stats.hp, stats.ghostHp - 38 * dt);
  } else {
    stats.ghostHp = stats.hp;
  }
  if (stats.ghostStamina > stats.stamina) {
    stats.ghostStamina = Math.max(stats.stamina, stats.ghostStamina - 52 * dt);
  } else {
    stats.ghostStamina = stats.stamina;
  }
  if (stats.ghostPoise > stats.poise) {
    stats.ghostPoise = Math.max(stats.poise, stats.ghostPoise - 28 * dt);
  } else {
    stats.ghostPoise = stats.poise;
  }
}

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function shortestAngleLerp(
  current: number,
  target: number,
  t: number,
): number {
  const diff = normalizeAngle(target - current);
  return current + diff * t;
}

/**
 * Converts screen-space movement input (ix: +right/-left, iz: +down/-up)
 * into a world yaw angle relative to camera forward direction (sin(camYaw), cos(camYaw)).
 */
export function computeCameraRelativeMoveYaw(
  camYaw: number,
  ix: number,
  iz: number,
): number {
  const forward = -iz;
  const right = ix;
  const wx = Math.sin(camYaw) * forward - Math.cos(camYaw) * right;
  const wz = Math.cos(camYaw) * forward + Math.sin(camYaw) * right;
  return Math.atan2(wx, wz);
}

export function isTargetInHitArc(
  attackerX: number,
  attackerZ: number,
  attackerYaw: number,
  targetX: number,
  targetZ: number,
  targetRadius: number,
  maxRange: number,
  minDotCos: number,
): boolean {
  const dx = targetX - attackerX;
  const dz = targetZ - attackerZ;
  const distSq = dx * dx + dz * dz;
  const effectiveRange = maxRange + targetRadius;
  if (distSq > effectiveRange * effectiveRange) {
    return false;
  }
  const dist = Math.sqrt(distSq);
  if (dist < 0.001) return true;
  const fwdX = Math.sin(attackerYaw);
  const fwdZ = Math.cos(attackerYaw);
  const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
  return dot >= minDotCos || dist < targetRadius + 0.9;
}

export interface IncomingHitResult {
  outcome: 'evaded' | 'parried' | 'blocked' | 'guard_broken' | 'hit';
  hpDamage: number;
  staminaCost: number;
  poiseDamage: number;
}

export const HORIZONTAL_SWEEP_ATTACKS: ReadonlySet<EnemyAttackType> = new Set([
  'slash_combo',
  'backhand_sweep',
  'spin_slash',
  'scythe_reap',
  'twin_flurry',
  'boss_cleave',
  'boss_whirlwind',
  'veldris_dash_slash',
  'veldris_backstep_sweep',
  'malakor_triple_combo',
  'sylvarok_predator_blitz',
]);

export function isHorizontalSweepAttack(attackType: EnemyAttackType): boolean {
  return HORIZONTAL_SWEEP_ATTACKS.has(attackType);
}

export const JUMP_EVADE_MIN_Y = 0.48;

export function resolveIncomingPlayerHit(
  stats: PlayerStats,
  rawDamage: number,
  rawPoiseDamage: number,
  attackerX: number,
  attackerZ: number,
  playerX: number,
  playerZ: number,
  playerYaw: number,
  parryable: boolean = true,
  playerY: number = 0,
  attackType?: EnemyAttackType,
): IncomingHitResult {
  if (stats.action === 'dead') {
    return { outcome: 'evaded', hpDamage: 0, staminaCost: 0, poiseDamage: 0 };
  }

  // Dodge Roll i-frames grant complete invulnerability
  if (stats.iFrameActive) {
    return { outcome: 'evaded', hpDamage: 0, staminaCost: 0, poiseDamage: 0 };
  }

  // Airborne Jump clears horizontal waist-level sweeps
  if (playerY >= JUMP_EVADE_MIN_Y && attackType && isHorizontalSweepAttack(attackType)) {
    return { outcome: 'evaded', hpDamage: 0, staminaCost: 0, poiseDamage: 0 };
  }

  // Check frontal cone for Parry or Shield Guard
  const dx = attackerX - playerX;
  const dz = attackerZ - playerZ;
  const dist = Math.hypot(dx, dz) || 1;
  const fwdX = Math.sin(playerYaw);
  const fwdZ = Math.cos(playerYaw);
  const facingAttacker = (dx / dist) * fwdX + (dz / dist) * fwdZ > -0.15;

  if (stats.action === 'guard' && facingAttacker) {
    if (parryable && stats.parryActive) {
      return {
        outcome: 'parried',
        hpDamage: 0,
        staminaCost: 4,
        poiseDamage: 0,
      };
    }
    const blockStaminaCost = Math.round(
      COSTS.blockBase + rawDamage * 0.42,
    );
    if (stats.stamina >= blockStaminaCost * 0.55) {
      stats.stamina = Math.max(0, stats.stamina - blockStaminaCost);
      stats.staminaRegenDelay = STAMINA_REGEN_DELAY;
      const chipDamage = Math.max(1, Math.round(rawDamage * 0.14));
      stats.hp = Math.max(0, stats.hp - chipDamage);
      const chipPoise = Math.round(rawPoiseDamage * 0.25);
      stats.poise = Math.max(6, stats.poise - chipPoise);
      stats.poiseRegenDelay = 1.65;
      if (stats.stamina === 0) {
        stats.exhaustedTimer = 0.85;
        stats.action = 'stagger';
        stats.actionTimer = 0;
        stats.actionDuration = 0.65;
        return {
          outcome: 'guard_broken',
          hpDamage: chipDamage,
          staminaCost: blockStaminaCost,
          poiseDamage: rawPoiseDamage,
        };
      }
      return {
        outcome: 'blocked',
        hpDamage: chipDamage,
        staminaCost: blockStaminaCost,
        poiseDamage: chipPoise,
      };
    } else {
      // Not enough stamina -> guard broken & takes reduced hit
      stats.stamina = 0;
      stats.exhaustedTimer = 0.9;
      const dmg = Math.round(rawDamage * 0.65);
      stats.hp = Math.max(0, stats.hp - dmg);
      stats.poise = Math.max(0, stats.poise - Math.round(rawPoiseDamage * 0.6));
      stats.poiseRegenDelay = 2.0;
      stats.action = 'stagger';
      stats.actionTimer = 0;
      stats.actionDuration = 0.65;
      return {
        outcome: 'guard_broken',
        hpDamage: dmg,
        staminaCost: blockStaminaCost,
        poiseDamage: rawPoiseDamage,
      };
    }
  }

  // Direct hit
  const dmg = Math.round(rawDamage);
  stats.hp = Math.max(0, stats.hp - dmg);
  stats.hitFlashTimer = 0.18;
  stats.poise = Math.max(0, stats.poise - rawPoiseDamage);
  stats.poiseRegenDelay = 1.85;

  if (stats.hp <= 0) {
    stats.action = 'dead';
    stats.actionTimer = 0;
    stats.actionDuration = 1.2;
  } else if (stats.poise <= 0) {
    stats.poise = stats.maxPoise;
    stats.action = 'stagger';
    stats.actionTimer = 0;
    stats.actionDuration = 0.42;
  }

  return {
    outcome: 'hit',
    hpDamage: dmg,
    staminaCost: 0,
    poiseDamage: rawPoiseDamage,
  };
}

export function applyStunToPlayer(
  stats: PlayerStats,
  duration = 1.05,
): boolean {
  if (stats.action === 'dead' || stats.hp <= 0 || stats.action === 'ragdoll') {
    return false;
  }
  stats.action = 'stagger';
  stats.actionTimer = 0;
  stats.actionDuration = duration;
  stats.iFrameActive = false;
  stats.parryActive = false;
  return true;
}

export function applyGrabThrowToPlayer(
  stats: PlayerStats,
  rawDamage: number,
  ragdollDuration = 1.3,
): { grabbed: boolean; hpDamage: number } {
  if (stats.action === 'dead' || stats.hp <= 0 || stats.iFrameActive) {
    return { grabbed: false, hpDamage: 0 };
  }
  const dmg = Math.round(rawDamage);
  stats.hp = Math.max(0, stats.hp - dmg);
  stats.hitFlashTimer = 0.24;
  stats.poise = 0;
  stats.poiseRegenDelay = ragdollDuration + 1.2;
  stats.iFrameActive = false;
  stats.parryActive = false;
  stats.guardHeldTime = 0;

  if (stats.hp <= 0) {
    stats.action = 'dead';
    stats.actionTimer = 0;
    stats.actionDuration = 1.2;
  } else {
    stats.action = 'ragdoll';
    stats.actionTimer = 0;
    stats.actionDuration = ragdollDuration;
    stats.poise = stats.maxPoise;
  }

  return { grabbed: true, hpDamage: dmg };
}

export const MAGE_ORB_SPEED = 13.5;
export const FOREST_ARROW_SPEED = 22.0;
export const CHAPTER6_DAMAGE_NERF = 3;
export const DAGGER_ENEMY_RANGE = 2.75 * 0.5;
export const DAGGER_HIT_DAMAGE = 19 - CHAPTER6_DAMAGE_NERF;
export const SHURIKEN_SPEED = FOREST_ARROW_SPEED * 3;
export const SHURIKEN_DAMAGE = 18 - CHAPTER6_DAMAGE_NERF;
export const STEALTH_DURATION_SEC = 5.0;
export const STEALTH_COOLDOWN_SEC = 15.0;
export const STEALTH_PARRY_STUN_SEC = 1.6;
export const BOSS_KAGE_EVADE_CHANCE = 0.10;
export const BOSS_KAGE_DASH1_DAMAGE = 23 - CHAPTER6_DAMAGE_NERF;
export const BOSS_KAGE_DASH2_DAMAGE = 46 - CHAPTER6_DAMAGE_NERF;
export const CH6_BOSS_HP_REFERENCE = 1080;
export const BOSS_SILENT_HP_MULT = 17 / 18;
export const CH6_BOSS_HP = Math.round(CH6_BOSS_HP_REFERENCE * BOSS_SILENT_HP_MULT);
export const KROXAR_ARM_CHARGE_SPEED = 28.0;
export const CROC_MISS_STUN_SEC = 1.0;
export const CROC_BOSS_TAIL_RAGDOLL_SEC = 2.0;
export const QTE_GRAB_DURATION = 5.0;
export const QTE_FAIL_BITE_DAMAGE = 60;
export const QTE_SUCCESS_BOSS_STUN = 1.0;
export const QTE_MASH_GAIN = 13.5;
export const BOSS_CLASH_QTE_CHANCE = 0.15;
export const BOSS_CLASH_QTE_DURATION = 5.0;
export const BOSS_CLASH_FAIL_DAMAGE = 48;
export const BOSS_CLASH_WIN_DAMAGE = 65;
export const QTE_SUCCESS_CLASH_STUN = 1.4;

export function isChapter6Enemy(archetype: EnemyArchetype): boolean {
  return (
    archetype === 'silent_assassin' ||
    archetype === 'miniboss_shadow_blade' ||
    archetype === 'miniboss_silent_warden' ||
    archetype === 'boss_kage'
  );
}

export function isMeleeWeaponBoss(archetype: EnemyArchetype): boolean {
  return (
    archetype === 'boss_malakor' ||
    archetype === 'boss_veldris' ||
    archetype === 'boss_kaelgor' ||
    archetype === 'boss_sylvarok' ||
    archetype === 'boss_kage'
  );
}

export function shouldTriggerPhase2BossClash(
  enemy: Pick<EnemyState, 'archetype' | 'phase'>,
  rngVal: number,
): boolean {
  return (
    enemy.phase === 2 &&
    isMeleeWeaponBoss(enemy.archetype) &&
    rngVal >= 0 &&
    rngVal < BOSS_CLASH_QTE_CHANCE
  );
}

export function createQteState(
  duration = QTE_GRAB_DURATION,
  promptLabel = 'NHẤN LIÊN TỤC ĐỂ THOÁT HÀM CÁ SẤU!',
  mode: QteMode = 'grab',
): QteState {
  return {
    active: true,
    mode,
    progress: 0,
    maxProgress: 100,
    timeLeft: duration,
    duration,
    promptLabel,
  };
}

export function advanceQteMash(qte: QteState, gain = QTE_MASH_GAIN): boolean {
  if (!qte.active) return false;
  qte.progress = Math.min(qte.maxProgress, qte.progress + gain);
  return qte.progress >= qte.maxProgress;
}

export function tickQteState(
  qte: QteState,
  dt: number,
): 'active' | 'success' | 'timeout' {
  if (!qte.active) return 'timeout';
  if (qte.progress >= qte.maxProgress) {
    return 'success';
  }
  qte.timeLeft = Math.max(0, qte.timeLeft - dt);
  const elapsed = qte.duration - qte.timeLeft;
  if (elapsed > 0.25 && qte.progress > 0) {
    qte.progress = Math.max(0, qte.progress - 3.0 * dt);
  }
  if (qte.progress >= qte.maxProgress) {
    return 'success';
  }
  if (qte.timeLeft <= 0) {
    return 'timeout';
  }
  return 'active';
}

export interface EnemyAttackSpec {
  windup: number;
  active: number;
  recovery: number;
  damage: number;
  poiseDamage: number;
  range: number;
  arcCos: number;
  lungeSpeed: number;
  parryable: boolean;
  aoeRadius?: number;
}

export const ENEMY_ATTACK_SPECS: Record<EnemyAttackType, EnemyAttackSpec> = {
  slash_combo: {
    windup: 0.46,
    active: 0.16,
    recovery: 0.56,
    damage: 24,
    poiseDamage: 26,
    range: 2.75,
    arcCos: 0.15,
    lungeSpeed: 5.5,
    parryable: true,
  },
  lunge_thrust: {
    windup: 0.54,
    active: 0.18,
    recovery: 0.64,
    damage: 30,
    poiseDamage: 34,
    range: 3.4,
    arcCos: 0.45,
    lungeSpeed: 10.5,
    parryable: true,
  },
  overhead_slam: {
    windup: 0.72,
    active: 0.18,
    recovery: 0.85,
    damage: 42,
    poiseDamage: 52,
    range: 3.3,
    arcCos: -0.2,
    lungeSpeed: 4.0,
    parryable: true,
    aoeRadius: 2.9,
  },
  shield_bash: {
    windup: 0.38,
    active: 0.16,
    recovery: 0.52,
    damage: 18,
    poiseDamage: 48,
    range: 2.4,
    arcCos: 0.2,
    lungeSpeed: 6.2,
    parryable: false,
  },
  ember_orb: {
    windup: 0.78,
    active: 0.14,
    recovery: 0.82,
    damage: 28,
    poiseDamage: 28,
    range: 18,
    arcCos: 0.5,
    lungeSpeed: 0,
    parryable: false,
  },
  claw_pounce: {
    windup: 0.38,
    active: 0.20,
    recovery: 0.48,
    damage: 22,
    poiseDamage: 24,
    range: 3.6,
    arcCos: 0.3,
    lungeSpeed: 13.0,
    parryable: true,
  },
  twin_flurry: {
    windup: 0.40,
    active: 0.24,
    recovery: 0.52,
    damage: 28,
    poiseDamage: 30,
    range: 3.0,
    arcCos: 0.0,
    lungeSpeed: 8.2,
    parryable: true,
  },
  spear_skewer: {
    windup: 0.50,
    active: 0.18,
    recovery: 0.62,
    damage: 32,
    poiseDamage: 38,
    range: 4.3,
    arcCos: 0.5,
    lungeSpeed: 11.5,
    parryable: true,
  },
  mace_crush: {
    windup: 0.76,
    active: 0.20,
    recovery: 0.88,
    damage: 46,
    poiseDamage: 58,
    range: 3.6,
    arcCos: -0.3,
    lungeSpeed: 5.0,
    parryable: false,
    aoeRadius: 3.4,
  },
  scythe_reap: {
    windup: 0.58,
    active: 0.22,
    recovery: 0.68,
    damage: 38,
    poiseDamage: 42,
    range: 4.2,
    arcCos: -0.35,
    lungeSpeed: 7.5,
    parryable: true,
  },
  frost_barrage: {
    windup: 0.68,
    active: 0.18,
    recovery: 0.75,
    damage: 26,
    poiseDamage: 28,
    range: 20,
    arcCos: 0.4,
    lungeSpeed: 0,
    parryable: false,
  },
  rapid_arrow: {
    windup: 0.34,
    active: 0.12,
    recovery: 0.42,
    damage: 18,
    poiseDamage: 14,
    range: 22,
    arcCos: 0.5,
    lungeSpeed: 0,
    parryable: false,
  },
  arrow_fan: {
    windup: 0.50,
    active: 0.14,
    recovery: 0.56,
    damage: 18,
    poiseDamage: 14,
    range: 22,
    arcCos: 0.4,
    lungeSpeed: 0,
    parryable: false,
  },
  backhand_sweep: {
    windup: 0.40,
    active: 0.18,
    recovery: 0.50,
    damage: 26,
    poiseDamage: 28,
    range: 3.1,
    arcCos: -0.25,
    lungeSpeed: 7.2,
    parryable: true,
  },
  ground_eruption: {
    windup: 0.74,
    active: 0.22,
    recovery: 0.86,
    damage: 44,
    poiseDamage: 56,
    range: 4.5,
    arcCos: -1.0,
    lungeSpeed: 2.5,
    parryable: false,
    aoeRadius: 4.1,
  },
  spin_slash: {
    windup: 0.44,
    active: 0.28,
    recovery: 0.62,
    damage: 32,
    poiseDamage: 36,
    range: 3.4,
    arcCos: -1.0,
    lungeSpeed: 6.5,
    parryable: true,
  },
  dash_uppercut: {
    windup: 0.46,
    active: 0.20,
    recovery: 0.60,
    damage: 36,
    poiseDamage: 44,
    range: 4.1,
    arcCos: 0.25,
    lungeSpeed: 13.5,
    parryable: true,
  },
  boss_cleave: {
    windup: 0.58,
    active: 0.18,
    recovery: 0.62,
    damage: 38,
    poiseDamage: 42,
    range: 4.3,
    arcCos: -0.15,
    lungeSpeed: 6.5,
    parryable: true,
  },
  boss_lunge: {
    windup: 0.52,
    active: 0.22,
    recovery: 0.72,
    damage: 44,
    poiseDamage: 48,
    range: 4.8,
    arcCos: 0.35,
    lungeSpeed: 14.5,
    parryable: true,
  },
  boss_slam: {
    windup: 0.78,
    active: 0.20,
    recovery: 0.92,
    damage: 54,
    poiseDamage: 65,
    range: 4.4,
    arcCos: -1.0,
    lungeSpeed: 7.0,
    parryable: false,
    aoeRadius: 4.6,
  },
  boss_whirlwind: {
    windup: 0.62,
    active: 0.34,
    recovery: 0.82,
    damage: 36,
    poiseDamage: 45,
    range: 4.5,
    arcCos: -1.0,
    lungeSpeed: 8.0,
    parryable: true,
  },
  boss_ember_nova: {
    windup: 0.92,
    active: 0.22,
    recovery: 1.05,
    damage: 56,
    poiseDamage: 70,
    range: 6.2,
    arcCos: -1.0,
    lungeSpeed: 0,
    parryable: false,
    aoeRadius: 6.2,
  },
  // 8 Exclusive Main-Boss Signature Attacks (2 unique attacks per Chapter Boss)
  malakor_sky_leap_stun: {
    windup: 0.96,
    active: 0.24,
    recovery: 0.92,
    damage: 46,
    poiseDamage: 75,
    range: 4.8,
    arcCos: -1.0,
    lungeSpeed: 0,
    parryable: false,
    aoeRadius: 4.6,
  },
  malakor_triple_combo: {
    windup: 0.56,
    active: 0.84,
    recovery: 0.82,
    damage: 26,
    poiseDamage: 28,
    range: 4.5,
    arcCos: -0.25,
    lungeSpeed: 7.5,
    parryable: true,
  },
  veldris_dash_slash: {
    windup: 0.54,
    active: 0.24,
    recovery: 0.64,
    damage: 42,
    poiseDamage: 46,
    range: 5.1,
    arcCos: -0.35,
    lungeSpeed: 23.0,
    parryable: true,
  },
  veldris_backstep_sweep: {
    windup: 0.68,
    active: 0.24,
    recovery: 0.68,
    damage: 40,
    poiseDamage: 44,
    range: 5.6,
    arcCos: -0.55,
    lungeSpeed: 6.5,
    parryable: true,
  },
  kaelgor_grab_throw: {
    windup: 0.68,
    active: 0.26,
    recovery: 0.96,
    damage: 38,
    poiseDamage: 80,
    range: 3.7,
    arcCos: 0.25,
    lungeSpeed: 12.2,
    parryable: false,
  },
  kaelgor_magma_eruption: {
    windup: 0.84,
    active: 0.24,
    recovery: 0.94,
    damage: 52,
    poiseDamage: 68,
    range: 5.2,
    arcCos: -1.0,
    lungeSpeed: 2.0,
    parryable: false,
    aoeRadius: 5.2,
  },
  sylvarok_backflip_heavy_arrow: {
    windup: 0.78,
    active: 0.22,
    recovery: 0.66,
    damage: 38,
    poiseDamage: 58,
    range: 24,
    arcCos: 0.5,
    lungeSpeed: 0,
    parryable: false,
  },
  sylvarok_predator_blitz: {
    windup: 0.52,
    active: 0.78,
    recovery: 0.76,
    damage: 25,
    poiseDamage: 26,
    range: 4.5,
    arcCos: -0.35,
    lungeSpeed: 9.8,
    parryable: true,
  },
  // Chapter 5: Swamp Crocodile & Giant Crocodile-Man Boss Kroxar
  croc_bullet_lunge: {
    windup: 0.62,
    active: 0.64,
    recovery: 0.58,
    damage: 25,
    poiseDamage: 34,
    range: 2.35,
    arcCos: 0.35,
    lungeSpeed: MAGE_ORB_SPEED,
    parryable: false,
  },
  croc_tail_whip: {
    windup: 0.44,
    active: 0.24,
    recovery: 0.54,
    damage: 18,
    poiseDamage: 24,
    range: 3.3,
    arcCos: -1.0,
    lungeSpeed: 2.2,
    parryable: true,
  },
  croc_boss_claw_swipe: {
    windup: 0.52,
    active: 0.22,
    recovery: 0.56,
    damage: 34,
    poiseDamage: 42,
    range: 4.15,
    arcCos: 0.08,
    lungeSpeed: 8.2,
    parryable: true,
  },
  croc_boss_tail_whip: {
    windup: 0.58,
    active: 0.28,
    recovery: 0.72,
    damage: 30,
    poiseDamage: 75,
    range: 4.55,
    arcCos: -1.0,
    lungeSpeed: 3.6,
    parryable: false,
  },
  croc_boss_arm_charge: {
    windup: 0.72,
    active: 0.62,
    recovery: 0.78,
    damage: 50,
    poiseDamage: 85,
    range: 2.6,
    arcCos: 0.22,
    lungeSpeed: KROXAR_ARM_CHARGE_SPEED,
    parryable: false,
  },
  croc_boss_bite_grab: {
    windup: 0.60,
    active: 0.28,
    recovery: 0.78,
    damage: QTE_FAIL_BITE_DAMAGE,
    poiseDamage: 90,
    range: 4.1,
    arcCos: 0.05,
    lungeSpeed: 13.5,
    parryable: false,
  },
  // Chapter 6: Silent Land Dagger Assassins & Main Boss Kage
  dagger_double_slash: {
    windup: 0.34,
    active: 0.44,
    recovery: 0.44,
    damage: DAGGER_HIT_DAMAGE,
    poiseDamage: 20,
    range: DAGGER_ENEMY_RANGE,
    arcCos: 0.15,
    lungeSpeed: 7.4,
    parryable: true,
  },
  shuriken_fan: {
    windup: 0.44,
    active: 0.14,
    recovery: 0.48,
    damage: SHURIKEN_DAMAGE,
    poiseDamage: 20,
    range: 24,
    arcCos: 0.35,
    lungeSpeed: 0,
    parryable: true,
  },
  shadow_x_dash: {
    windup: 0.42,
    active: 0.62,
    recovery: 0.54,
    damage: BOSS_KAGE_DASH1_DAMAGE,
    poiseDamage: 32,
    range: 3.6,
    arcCos: -0.1,
    lungeSpeed: 18.0,
    parryable: true,
  },
  // Phase 2 Special: 15% Melee-Weapon Boss Blade Clash QTE
  boss_weapon_clash: {
    windup: 0.62,
    active: 0.24,
    recovery: 0.68,
    damage: BOSS_CLASH_FAIL_DAMAGE,
    poiseDamage: 65,
    range: 4.5,
    arcCos: 0.15,
    lungeSpeed: 13.5,
    parryable: false,
  },
};

export function getEffectiveEnemyAttackDamage(
  enemy: Pick<EnemyState, 'archetype'>,
  attackType: EnemyAttackType,
  comboStep = 1,
): number {
  if (attackType === 'dagger_double_slash') return DAGGER_HIT_DAMAGE;
  if (attackType === 'shuriken_fan') return SHURIKEN_DAMAGE;
  if (attackType === 'shadow_x_dash') {
    return comboStep === 2 ? BOSS_KAGE_DASH2_DAMAGE : BOSS_KAGE_DASH1_DAMAGE;
  }
  const base = ENEMY_ATTACK_SPECS[attackType].damage;
  return isChapter6Enemy(enemy.archetype)
    ? Math.max(1, base - CHAPTER6_DAMAGE_NERF)
    : base;
}

export const MAIN_BOSS_SIGNATURE_ATTACKS: Record<
  'boss_malakor' | 'boss_veldris' | 'boss_kaelgor' | 'boss_sylvarok' | 'boss_kroxar' | 'boss_kage',
  readonly [EnemyAttackType, EnemyAttackType]
> = {
  boss_malakor: ['malakor_sky_leap_stun', 'malakor_triple_combo'],
  boss_veldris: ['veldris_dash_slash', 'veldris_backstep_sweep'],
  boss_kaelgor: ['kaelgor_grab_throw', 'kaelgor_magma_eruption'],
  boss_sylvarok: ['sylvarok_backflip_heavy_arrow', 'sylvarok_predator_blitz'],
  boss_kroxar: ['croc_boss_arm_charge', 'croc_boss_bite_grab'],
  boss_kage: ['shuriken_fan', 'shadow_x_dash'],
};

interface ArchetypeTemplate {
  name: string;
  subtitle: string;
  isBoss: boolean;
  isMiniBoss: boolean;
  radius: number;
  hp: number;
  poise: number;
  initialAction: EnemyState['action'];
  defaultAttack: EnemyAttackType;
  shieldRaised: boolean;
  evasionChance?: number;
}

export const NORMAL_ENEMY_POISE = 80;
export const MINIBOSS_POISE = 120;
export const MAIN_BOSS_POISE = 200;
export const PARRY_POISE_DAMAGE = 50;
export const DAMAGE_TO_POISE_RATIO = 0.5;

export function getEnemyMaxPoise(isBoss: boolean, isMiniBoss: boolean): number {
  if (isBoss) return MAIN_BOSS_POISE;
  if (isMiniBoss) return MINIBOSS_POISE;
  return NORMAL_ENEMY_POISE;
}

const ARCHETYPE_TEMPLATES: Record<EnemyArchetype, ArchetypeTemplate> = {
  hollow: {
    name: 'Kẻ Vô Hồn Tro Tàn',
    subtitle: 'Lính Canh Tàn Tro',
    isBoss: false,
    isMiniBoss: false,
    radius: 0.7,
    hp: 115,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'approach',
    defaultAttack: 'slash_combo',
    shieldRaised: false,
  },
  sentinel: {
    name: 'Cấm Vệ Thiết Giáp',
    subtitle: 'Thiết Vệ Thánh Điện',
    isBoss: false,
    isMiniBoss: false,
    radius: 0.95,
    hp: 185,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'approach',
    defaultAttack: 'overhead_slam',
    shieldRaised: true,
  },
  pyromancer: {
    name: 'Pháp Sư Hỏa Tro',
    subtitle: 'Tín Đồ Lửa Ngục',
    isBoss: false,
    isMiniBoss: false,
    radius: 0.65,
    hp: 95,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'retreat',
    defaultAttack: 'ember_orb',
    shieldRaised: false,
  },
  ash_hound: {
    name: 'Sói Tro Săn Mồi',
    subtitle: 'Quái Thú Hoang Dã',
    isBoss: false,
    isMiniBoss: false,
    radius: 0.68,
    hp: 90,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'approach',
    defaultAttack: 'claw_pounce',
    shieldRaised: false,
  },
  frost_stalker: {
    name: 'Sát Thủ Sương Giá',
    subtitle: 'Song Kiếm Hầm Mộ',
    isBoss: false,
    isMiniBoss: false,
    radius: 0.68,
    hp: 125,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'approach',
    defaultAttack: 'twin_flurry',
    shieldRaised: false,
  },
  bone_lancer: {
    name: 'Thương Binh Hài Cốt',
    subtitle: 'Vệ Binh Xương Lạnh',
    isBoss: false,
    isMiniBoss: false,
    radius: 0.78,
    hp: 150,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'approach',
    defaultAttack: 'spear_skewer',
    shieldRaised: false,
  },
  ember_brute: {
    name: 'Quái Vật Chùy Nham',
    subtitle: 'Cự Nhân Lò Rèn',
    isBoss: false,
    isMiniBoss: false,
    radius: 1.05,
    hp: 225,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'approach',
    defaultAttack: 'mace_crush',
    shieldRaised: false,
  },
  forest_archer: {
    name: 'Xạ Thủ Rừng Thẳm',
    subtitle: 'Thợ Săn Lời Nguyền',
    isBoss: false,
    isMiniBoss: false,
    radius: 0.66,
    hp: 96,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'retreat',
    defaultAttack: 'rapid_arrow',
    shieldRaised: false,
  },
  moss_stalker: {
    name: 'Thú Rừng Gai Độc',
    subtitle: 'Kẻ Săn Mồi Rậm Rạp',
    isBoss: false,
    isMiniBoss: false,
    radius: 0.72,
    hp: 130,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'approach',
    defaultAttack: 'claw_pounce',
    shieldRaised: false,
  },
  swamp_croc: {
    name: 'Cá Sấu Đầm Lầy',
    subtitle: 'Ác Thú Bùn Đen',
    isBoss: false,
    isMiniBoss: false,
    radius: 0.86,
    hp: 158,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'approach',
    defaultAttack: 'croc_bullet_lunge',
    shieldRaised: false,
  },
  silent_assassin: {
    name: 'Ảnh Sát Dao Găm',
    subtitle: 'Thích Khách Thầm Lặng',
    isBoss: false,
    isMiniBoss: false,
    radius: 0.64,
    hp: 135,
    poise: NORMAL_ENEMY_POISE,
    initialAction: 'approach',
    defaultAttack: 'dagger_double_slash',
    shieldRaised: false,
  },
  // 12 Mini-Bosses (2 per chapter)
  miniboss_iron_warden: {
    name: 'THIẾT GIÁP GIÁM NGỤC',
    subtitle: 'BOSS PHỤ · CHƯƠNG I',
    isBoss: false,
    isMiniBoss: true,
    radius: 1.12,
    hp: 340,
    poise: MINIBOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'overhead_slam',
    shieldRaised: true,
  },
  miniboss_cinder_witch: {
    name: 'TRO HỒN PHÙ THỦY',
    subtitle: 'BOSS PHỤ · CHƯƠNG I',
    isBoss: false,
    isMiniBoss: true,
    radius: 0.85,
    hp: 290,
    poise: MINIBOSS_POISE,
    initialAction: 'retreat',
    defaultAttack: 'ember_orb',
    shieldRaised: false,
  },
  miniboss_frost_duelist: {
    name: 'KIẾM SĨ BĂNG HỒN',
    subtitle: 'BOSS PHỤ · CHƯƠNG II',
    isBoss: false,
    isMiniBoss: true,
    radius: 0.92,
    hp: 360,
    poise: MINIBOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'twin_flurry',
    shieldRaised: false,
  },
  miniboss_crimson_reaper: {
    name: 'ĐAO PHỦ HUYẾT NGUYỆT',
    subtitle: 'BOSS PHỤ · CHƯƠNG II',
    isBoss: false,
    isMiniBoss: true,
    radius: 1.08,
    hp: 410,
    poise: MINIBOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'scythe_reap',
    shieldRaised: false,
  },
  miniboss_magma_colossus: {
    name: 'KHỔNG LỒ DUNG NHAM',
    subtitle: 'BOSS PHỤ · CHƯƠNG III',
    isBoss: false,
    isMiniBoss: true,
    radius: 1.24,
    hp: 480,
    poise: MINIBOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'mace_crush',
    shieldRaised: false,
  },
  miniboss_void_paladin: {
    name: 'KỴ SĨ HƯ KHÔNG',
    subtitle: 'BOSS PHỤ · CHƯƠNG III',
    isBoss: false,
    isMiniBoss: true,
    radius: 1.05,
    hp: 440,
    poise: MINIBOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'spear_skewer',
    shieldRaised: true,
  },
  miniboss_thorn_ranger: {
    name: 'BẬC THẦY CUNG RỪNG',
    subtitle: 'BOSS PHỤ · CHƯƠNG IV',
    isBoss: false,
    isMiniBoss: true,
    radius: 0.9,
    hp: 430,
    poise: MINIBOSS_POISE,
    initialAction: 'retreat',
    defaultAttack: 'arrow_fan',
    shieldRaised: false,
  },
  miniboss_ancient_treant: {
    name: 'CỔ MỘC HỘ VỆ',
    subtitle: 'BOSS PHỤ · CHƯƠNG IV',
    isBoss: false,
    isMiniBoss: true,
    radius: 1.26,
    hp: 520,
    poise: MINIBOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'ground_eruption',
    shieldRaised: false,
  },
  miniboss_bog_warden: {
    name: 'ĐAO PHỦ BÙN LẦY',
    subtitle: 'BOSS PHỤ · CHƯƠNG V',
    isBoss: false,
    isMiniBoss: true,
    radius: 1.22,
    hp: 540,
    poise: MINIBOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'ground_eruption',
    shieldRaised: true,
  },
  miniboss_mire_hag: {
    name: 'PHÙ THỦY ĐẦM LẦY',
    subtitle: 'BOSS PHỤ · CHƯƠNG V',
    isBoss: false,
    isMiniBoss: true,
    radius: 0.92,
    hp: 470,
    poise: MINIBOSS_POISE,
    initialAction: 'retreat',
    defaultAttack: 'frost_barrage',
    shieldRaised: false,
  },
  miniboss_shadow_blade: {
    name: 'U ẢNH SONG ĐOẢN',
    subtitle: 'BOSS PHỤ · CHƯƠNG VI',
    isBoss: false,
    isMiniBoss: true,
    radius: 0.88,
    hp: 490,
    poise: MINIBOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'shadow_x_dash',
    shieldRaised: false,
  },
  miniboss_silent_warden: {
    name: 'PHÁN QUAN TĨNH MỊCH',
    subtitle: 'BOSS PHỤ · CHƯƠNG VI',
    isBoss: false,
    isMiniBoss: true,
    radius: 0.96,
    hp: 530,
    poise: MINIBOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'dagger_double_slash',
    shieldRaised: false,
  },
  // 6 Main Chapter Bosses (1 per chapter)
  boss_malakor: {
    name: 'MALAKOR',
    subtitle: 'VỆ THẦN TRO TÀN · BOSS CHÍNH',
    isBoss: true,
    isMiniBoss: false,
    radius: 1.35,
    hp: 620,
    poise: MAIN_BOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'boss_cleave',
    shieldRaised: false,
  },
  boss_veldris: {
    name: 'VELDRIS',
    subtitle: 'NỮ HOÀNG BĂNG HUYẾT · BOSS CHÍNH',
    isBoss: true,
    isMiniBoss: false,
    radius: 1.28,
    hp: 740,
    poise: MAIN_BOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'scythe_reap',
    shieldRaised: false,
  },
  boss_kaelgor: {
    name: 'KAELGOR',
    subtitle: 'CHÚA TỂ LÒ RÈN · BOSS CHÍNH',
    isBoss: true,
    isMiniBoss: false,
    radius: 1.48,
    hp: 900,
    poise: MAIN_BOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'boss_slam',
    shieldRaised: false,
  },
  boss_sylvarok: {
    name: 'SYLVAROK',
    subtitle: 'CHÚA TỂ RỪNG THẲM · BOSS CHÍNH',
    isBoss: true,
    isMiniBoss: false,
    radius: 1.42,
    hp: 980,
    poise: MAIN_BOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'ground_eruption',
    shieldRaised: false,
  },
  boss_kroxar: {
    name: 'KROXAR',
    subtitle: 'BẠO CHÚA CÁ SẤU ĐẦM LẦY · BOSS CHÍNH',
    isBoss: true,
    isMiniBoss: false,
    radius: 1.52,
    hp: 1120,
    poise: MAIN_BOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'croc_boss_claw_swipe',
    shieldRaised: false,
  },
  boss_kage: {
    name: 'KAGE',
    subtitle: 'BÓNG MA THẦM LẶNG · BOSS CHÍNH',
    isBoss: true,
    isMiniBoss: false,
    radius: 1.06,
    hp: CH6_BOSS_HP,
    poise: MAIN_BOSS_POISE,
    initialAction: 'approach',
    defaultAttack: 'shadow_x_dash',
    shieldRaised: false,
    evasionChance: BOSS_KAGE_EVADE_CHANCE,
  },
};

export function createEnemyForWave(
  id: string,
  archetype: EnemyArchetype,
  x: number,
  z: number,
): EnemyState {
  const tpl = ARCHETYPE_TEMPLATES[archetype];
  const canStealth = canEnemyUseStealth(archetype);
  return {
    id,
    archetype,
    name: tpl.name,
    subtitle: tpl.subtitle,
    isBoss: tpl.isBoss,
    isMiniBoss: tpl.isMiniBoss,
    x,
    z,
    vx: 0,
    vz: 0,
    yaw: Math.atan2(-x, -z),
    radius: tpl.radius,
    hp: tpl.hp,
    maxHp: tpl.hp,
    ghostHp: tpl.hp,
    poise: tpl.poise,
    maxPoise: tpl.poise,
    phase: 1,
    action: tpl.initialAction,
    actionTimer: 0,
    actionDuration: 0,
    attackType: tpl.defaultAttack,
    attackCooldown: tpl.isBoss || tpl.isMiniBoss ? 1.0 : 0.65 + Math.random() * 0.45,
    hasHitPlayerThisSwing: false,
    hasFiredThisCast: false,
    strafeDir: Math.random() < 0.5 ? 1 : -1,
    hitFlashTimer: 0,
    shieldRaised: tpl.shieldRaised,
    deathTimer: 0,
    comboStepFired: 0,
    targetX: 0,
    targetZ: 0,
    isInvisible: false,
    stealthTimer: 0,
    stealthCooldown: canStealth ? (tpl.isBoss ? 3.5 : 2.6) : 0,
    stealthAmbushPending: false,
    evasionChance: tpl.evasionChance ?? 0,
    slowTimer: 0,
  };
}

export interface EnemyDamageResult {
  damageDealt: number;
  blockedByShield: boolean;
  stanceBroken: boolean;
  killed: boolean;
  wasRiposte: boolean;
  wasBackstab?: boolean;
  evadedByBoss?: boolean;
}

export function isPlayerBehindEnemy(
  playerX: number,
  playerZ: number,
  enemy: Pick<EnemyState, 'x' | 'z' | 'yaw'>,
): boolean {
  const dx = playerX - enemy.x;
  const dz = playerZ - enemy.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.001) return false;
  const eFwdX = Math.sin(enemy.yaw);
  const eFwdZ = Math.cos(enemy.yaw);
  return (dx / dist) * eFwdX + (dz / dist) * eFwdZ < -0.15;
}

export function applyPlayerHitToEnemy(
  enemy: EnemyState,
  baseDamage: number,
  poiseDamage: number,
  isHeavy: boolean,
  playerX: number,
  playerZ: number,
  rng: () => number = Math.random,
  weaponId: PlayerWeaponId = 'sword',
): EnemyDamageResult {
  if (enemy.action === 'dying' || enemy.action === 'dead') {
    return {
      damageDealt: 0,
      blockedByShield: false,
      stanceBroken: false,
      killed: false,
      wasRiposte: false,
    };
  }

  // Boss passive dodge (e.g., Kage 10% evade rate when not stance broken)
  if (
    enemy.evasionChance > 0 &&
    enemy.action !== 'stance_broken' &&
    rng() < enemy.evasionChance
  ) {
    return {
      damageDealt: 0,
      blockedByShield: false,
      stanceBroken: false,
      killed: false,
      wasRiposte: false,
      evadedByBoss: true,
    };
  }

  // Riposte bonus if enemy is stance_broken (parried or poise-broken), plus Dao Găm backstab multipliers
  const wasRiposte = enemy.action === 'stance_broken';
  const isDaggerBackstab =
    weaponId === 'dagger' && isPlayerBehindEnemy(playerX, playerZ, enemy);
  let damage = baseDamage;
  let blockedByShield = false;
  let wasBackstab = false;

  if (wasRiposte) {
    if (isDaggerBackstab) {
      damage = Math.round(baseDamage * DAGGER_STUN_BACKSTAB_MULT);
      wasBackstab = true;
    } else {
      damage = Math.round(baseDamage * 2.15);
    }
  } else if (isDaggerBackstab) {
    damage = Math.round(baseDamage * DAGGER_BACKSTAB_MULT);
    wasBackstab = true;
  } else if (enemy.shieldRaised && !isHeavy) {
    // Check if player hit from the front of the shielded enemy
    const dx = playerX - enemy.x;
    const dz = playerZ - enemy.z;
    const dist = Math.hypot(dx, dz) || 1;
    const eFwdX = Math.sin(enemy.yaw);
    const eFwdZ = Math.cos(enemy.yaw);
    const dot = (dx / dist) * eFwdX + (dz / dist) * eFwdZ;
    if (dot > 0.25) {
      blockedByShield = true;
      damage = Math.max(4, Math.round(baseDamage * 0.28));
    }
  }

  enemy.hp = Math.max(0, enemy.hp - damage);
  enemy.hitFlashTimer = 0.14;

  // Phase 2 transition for Main Chapter Bosses
  if (enemy.isBoss && enemy.phase === 1 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.55) {
    enemy.phase = 2;
  }

  if (enemy.hp <= 0) {
    enemy.action = 'dying';
    enemy.actionTimer = 0;
    enemy.deathTimer = enemy.isBoss ? 1.4 : enemy.isMiniBoss ? 0.9 : 0.55;
    enemy.shieldRaised = false;
    return {
      damageDealt: damage,
      blockedByShield,
      stanceBroken: false,
      killed: true,
      wasRiposte,
      wasBackstab,
    };
  }

  let stanceBroken = false;
  if (wasRiposte) {
    enemy.poise = enemy.maxPoise;
    enemy.action = 'hit';
    enemy.actionTimer = 0;
    enemy.actionDuration = 0.35;
  } else {
    const poiseLoss = Math.max(0, damage * DAMAGE_TO_POISE_RATIO);
    enemy.poise = Math.max(0, enemy.poise - poiseLoss);
    if (enemy.poise <= 0) {
      stanceBroken = true;
      enemy.poise = 0;
      enemy.action = 'stance_broken';
      enemy.actionTimer = 0;
      enemy.actionDuration = 2.2;
      enemy.shieldRaised = false;
    } else if (
      !blockedByShield &&
      !enemy.isBoss &&
      !enemy.isMiniBoss &&
      enemy.action !== 'windup' &&
      enemy.action !== 'active'
    ) {
      enemy.action = 'hit';
      enemy.actionTimer = 0;
      enemy.actionDuration = 0.26;
    }
  }

  return {
    damageDealt: damage,
    blockedByShield,
    stanceBroken,
    killed: false,
    wasRiposte,
    wasBackstab,
  };
}

export function applyParryPoiseToEnemy(
  enemy: EnemyState,
  parryPoiseDamage = PARRY_POISE_DAMAGE,
): { stanceBroken: boolean; poiseRemaining: number; brokenByStealthParry?: boolean } {
  if (enemy.action === 'dying' || enemy.action === 'dead') {
    return { stanceBroken: false, poiseRemaining: enemy.poise };
  }
  const wasStealthAmbush = enemy.stealthAmbushPending;
  enemy.poise = Math.max(0, enemy.poise - parryPoiseDamage);

  // Nerf stealth ambush: parrying a stealthed enemy's ambush immediately stuns them for 1.6s
  if (wasStealthAmbush) {
    enemy.stealthAmbushPending = false;
    enemy.isInvisible = false;
    enemy.action = 'stance_broken';
    enemy.actionTimer = 0;
    enemy.actionDuration = STEALTH_PARRY_STUN_SEC;
    enemy.shieldRaised = false;
    enemy.vx = 0;
    enemy.vz = 0;
    return {
      stanceBroken: true,
      poiseRemaining: enemy.poise,
      brokenByStealthParry: true,
    };
  }

  if (enemy.poise <= 0) {
    enemy.poise = 0;
    enemy.action = 'stance_broken';
    enemy.actionTimer = 0;
    enemy.actionDuration = 2.4;
    enemy.shieldRaised = false;
    enemy.vx = 0;
    enemy.vz = 0;
    return { stanceBroken: true, poiseRemaining: 0 };
  }
  if (enemy.action === 'active' || enemy.action === 'windup') {
    enemy.action = 'recovery';
    enemy.actionTimer = 0;
  }
  return { stanceBroken: false, poiseRemaining: enemy.poise };
}

export function canEnemyUseStealth(archetype: EnemyArchetype): boolean {
  return (
    archetype === 'silent_assassin' ||
    archetype === 'miniboss_shadow_blade' ||
    archetype === 'boss_kage'
  );
}

export function activateEnemyStealth(
  enemy: EnemyState,
  duration = STEALTH_DURATION_SEC,
  cooldown = STEALTH_COOLDOWN_SEC,
): boolean {
  if (!canEnemyUseStealth(enemy.archetype)) return false;
  if (enemy.action === 'dying' || enemy.action === 'dead' || enemy.action === 'stance_broken') {
    return false;
  }
  if (enemy.isInvisible || enemy.stealthCooldown > 0) return false;
  enemy.isInvisible = true;
  enemy.stealthTimer = duration;
  enemy.stealthCooldown = cooldown;
  enemy.stealthAmbushPending = true;
  return true;
}

export function tickEnemyStealth(
  enemy: EnemyState,
  dt: number,
): { expiredThisTick: boolean } {
  const safeDt = Math.max(0, dt);
  if (enemy.stealthCooldown > 0) {
    enemy.stealthCooldown = Math.max(0, enemy.stealthCooldown - safeDt);
  }
  if (!enemy.isInvisible) {
    return { expiredThisTick: false };
  }
  enemy.stealthTimer = Math.max(0, enemy.stealthTimer - safeDt);
  if (enemy.stealthTimer <= 0) {
    enemy.isInvisible = false;
    enemy.stealthTimer = 0;
    return { expiredThisTick: true };
  }
  return { expiredThisTick: false };
}

export type EnemyProjectileElement = 'fire' | 'magma' | 'frost' | 'poison';

export function resolveEnemyProjectileElement(
  archetype: EnemyArchetype | undefined,
  attackType: EnemyAttackType,
  chapterIndex = 0,
): EnemyProjectileElement {
  if (attackType === 'kaelgor_magma_eruption' || archetype === 'boss_kaelgor') {
    return 'magma';
  }
  if (archetype === 'miniboss_cinder_witch' || archetype === 'pyromancer' || attackType === 'ember_orb') {
    return 'fire';
  }
  if (archetype === 'miniboss_mire_hag') {
    return 'poison';
  }
  if (archetype === 'boss_veldris') {
    return 'frost';
  }
  if (chapterIndex === 1) return 'frost';
  if (chapterIndex === 2) return 'magma';
  if (chapterIndex === 4) return 'poison';
  return 'fire';
}

export function getEnemyTimeScale(enemy: Pick<EnemyState, 'slowTimer'>): number {
  return enemy.slowTimer > 0 ? SPEAR_SLOW_SPEED_MULT : 1.0;
}

export function tickEnemySlow(enemy: EnemyState, dt: number): void {
  if (enemy.slowTimer > 0) {
    enemy.slowTimer = Math.max(0, enemy.slowTimer - Math.max(0, dt));
  }
}

export function applySpearHeavyPhase1Hit(
  enemy: EnemyState,
  stunDuration = SPEAR_HEAVY_STUN_SEC,
): boolean {
  if (enemy.action === 'dying' || enemy.action === 'dead') {
    return false;
  }
  enemy.action = 'stance_broken';
  enemy.actionTimer = 0;
  enemy.actionDuration = stunDuration;
  enemy.shieldRaised = false;
  return true;
}

export function applySpearHeavySlowHit(
  enemy: EnemyState,
  slowDuration = SPEAR_HEAVY_SLOW_SEC,
): boolean {
  if (enemy.action === 'dying' || enemy.action === 'dead') {
    return false;
  }
  enemy.slowTimer = Math.max(enemy.slowTimer, slowDuration);
  return true;
}

export function isAttackerBehindPlayer(
  attackerX: number,
  attackerZ: number,
  playerX: number,
  playerZ: number,
  playerYaw: number,
): boolean {
  const dx = attackerX - playerX;
  const dz = attackerZ - playerZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.001) return false;
  const fwdX = Math.sin(playerYaw);
  const fwdZ = Math.cos(playerYaw);
  return (dx / dist) * fwdX + (dz / dist) * fwdZ < -0.15;
}

export function breakPlayerPoiseFromBackstab(
  stats: PlayerStats,
  staggerDuration = 0.72,
): boolean {
  if (stats.action === 'dead' || stats.hp <= 0 || stats.iFrameActive) {
    return false;
  }
  stats.poise = 0;
  stats.poiseRegenDelay = 2.0;
  stats.action = 'stagger';
  stats.actionTimer = 0;
  stats.actionDuration = staggerDuration;
  stats.iFrameActive = false;
  stats.parryActive = false;
  stats.guardHeldTime = 0;
  return true;
}

export interface WaveDefinition {
  wave: number;
  title: string;
  isBossStage?: boolean;
  isMiniBossStage?: boolean;
  spawns: Array<{ archetype: EnemyArchetype; x: number; z: number }>;
}

export interface ChapterDefinition {
  id: number;
  title: string;
  subtitle: string;
  stages: WaveDefinition[];
}

export const CAMPAIGN_CHAPTERS: ChapterDefinition[] = [
  {
    id: 1,
    title: 'CHƯƠNG I · THÁNH ĐIỆN TRO TÀN',
    subtitle: 'Ngoại vi đổ nát nơi Tro Tàn thức giấc',
    stages: [
      {
        wave: 1,
        title: 'MÀN 1 · NGOẠI VI THÁNH ĐIỆN',
        spawns: [
          { archetype: 'hollow', x: -4.5, z: -10.5 },
          { archetype: 'ash_hound', x: 4.8, z: -11.0 },
          { archetype: 'hollow', x: 0.0, z: -14.5 },
        ],
      },
      {
        wave: 2,
        title: 'MÀN 2 · HÀNH LANG GIÁM NGỤC (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_iron_warden', x: 0.0, z: -14.5 },
          { archetype: 'hollow', x: -5.5, z: -11.5 },
        ],
      },
      {
        wave: 3,
        title: 'MÀN 3 · TẾ ĐÀN HỎA TRO (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_cinder_witch', x: 0.0, z: -16.0 },
          { archetype: 'ash_hound', x: -5.0, z: -11.5 },
          { archetype: 'pyromancer', x: 5.5, z: -14.0 },
        ],
      },
      {
        wave: 4,
        title: 'MÀN 4 · MALAKOR, VỆ THẦN TRO TÀN',
        isBossStage: true,
        spawns: [{ archetype: 'boss_malakor', x: 0.0, z: -15.5 }],
      },
    ],
  },
  {
    id: 2,
    title: 'CHƯƠNG II · HẦM MỘ HUYẾT BĂNG',
    subtitle: 'Pháo đài băng giá và lời nguyền huyết nguyệt',
    stages: [
      {
        wave: 1,
        title: 'MÀN 1 · CỔNG BĂNG GIÁ',
        spawns: [
          { archetype: 'frost_stalker', x: -5.0, z: -11.0 },
          { archetype: 'bone_lancer', x: 5.0, z: -12.5 },
          { archetype: 'frost_stalker', x: 0.0, z: -15.0 },
        ],
      },
      {
        wave: 2,
        title: 'MÀN 2 · HẦM XƯƠNG LẠNH (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_frost_duelist', x: 0.0, z: -14.5 },
          { archetype: 'frost_stalker', x: 5.8, z: -12.0 },
        ],
      },
      {
        wave: 3,
        title: 'MÀN 3 · THÁP CHUÔNG ĐỎ (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_crimson_reaper', x: 0.0, z: -15.0 },
          { archetype: 'bone_lancer', x: -5.8, z: -12.5 },
        ],
      },
      {
        wave: 4,
        title: 'MÀN 4 · VELDRIS, NỮ HOÀNG BĂNG HUYẾT',
        isBossStage: true,
        spawns: [{ archetype: 'boss_veldris', x: 0.0, z: -15.5 }],
      },
    ],
  },
  {
    id: 3,
    title: 'CHƯƠNG III · LÒ RÈN HỖN MANG',
    subtitle: 'Tâm hỏa ngục nơi Chúa Tể Lò Rèn ngự trị',
    stages: [
      {
        wave: 1,
        title: 'MÀN 1 · ĐƯỜNG DẪN DUNG NHAM',
        spawns: [
          { archetype: 'ember_brute', x: 0.0, z: -13.5 },
          { archetype: 'ash_hound', x: -5.5, z: -10.5 },
          { archetype: 'pyromancer', x: 5.5, z: -15.0 },
        ],
      },
      {
        wave: 2,
        title: 'MÀN 2 · CẦU THANG LỬA NGỤC (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_magma_colossus', x: 0.0, z: -15.0 },
          { archetype: 'ash_hound', x: -5.2, z: -11.5 },
        ],
      },
      {
        wave: 3,
        title: 'MÀN 3 · LÒ LUYỆN HỒN (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_void_paladin', x: 0.0, z: -14.5 },
          { archetype: 'ember_brute', x: 6.0, z: -13.0 },
        ],
      },
      {
        wave: 4,
        title: 'MÀN 4 · KAELGOR, CHÚA TỂ LÒ RÈN',
        isBossStage: true,
        spawns: [{ archetype: 'boss_kaelgor', x: 0.0, z: -11.5 }],
      },
    ],
  },
  {
    id: 4,
    title: 'CHƯƠNG IV · LÒNG TIN KHÔNG CÒN LÀ CỦA TỰ NHIÊN',
    subtitle: 'Rừng rậm cổ thụ bị tha hóa bởi lời nguyền hoang dã',
    stages: [
      {
        wave: 1,
        title: 'MÀN 1 · BÌA RỪNG HOANG DÃ',
        spawns: [
          { archetype: 'moss_stalker', x: -4.2, z: -11.0 },
          { archetype: 'forest_archer', x: 5.5, z: -15.5 },
          { archetype: 'forest_archer', x: -5.5, z: -16.0 },
        ],
      },
      {
        wave: 2,
        title: 'MÀN 2 · ĐỀN CÂY CỔ THỤ (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_thorn_ranger', x: 0.0, z: -15.5 },
          { archetype: 'moss_stalker', x: -5.5, z: -11.5 },
        ],
      },
      {
        wave: 3,
        title: 'MÀN 3 · ĐẦM LẦY RỄ MÁU (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_ancient_treant', x: 0.0, z: -15.0 },
          { archetype: 'forest_archer', x: 6.2, z: -14.5 },
        ],
      },
      {
        wave: 4,
        title: 'MÀN 4 · SYLVAROK, CHÚA TỂ RỪNG THẲM',
        isBossStage: true,
        spawns: [{ archetype: 'boss_sylvarok', x: 0.0, z: -15.8 }],
      },
    ],
  },
  {
    id: 5,
    title: 'CHƯƠNG V · ĐẦM LẦY TỘI LỖI',
    subtitle: 'Vũng lầy mục nát nơi bạo chúa cá sấu thống trị',
    stages: [
      {
        wave: 1,
        title: 'MÀN 1 · BÃI BÙN CÁ SẤU',
        spawns: [
          { archetype: 'swamp_croc', x: -4.8, z: -11.5 },
          { archetype: 'swamp_croc', x: 4.8, z: -12.0 },
          { archetype: 'moss_stalker', x: 0.0, z: -15.5 },
        ],
      },
      {
        wave: 2,
        title: 'MÀN 2 · VŨNG BÙN CHẾT (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_bog_warden', x: 0.0, z: -15.0 },
          { archetype: 'swamp_croc', x: -5.8, z: -12.0 },
        ],
      },
      {
        wave: 3,
        title: 'MÀN 3 · TẾ ĐÀN ĐỘC DƯỢC (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_mire_hag', x: 0.0, z: -15.5 },
          { archetype: 'swamp_croc', x: 5.5, z: -12.5 },
        ],
      },
      {
        wave: 4,
        title: 'MÀN 4 · KROXAR, BẠO CHÚA ĐẦM LẦY',
        isBossStage: true,
        spawns: [{ archetype: 'boss_kroxar', x: 0.0, z: -15.8 }],
      },
    ],
  },
  {
    id: 6,
    title: 'CHƯƠNG VI · VÙNG ĐẤT THẦM LẶNG',
    subtitle: 'Đền đài sương mù nơi thích khách ẩn thân và bóng ma Kage ngự trị',
    stages: [
      {
        wave: 1,
        title: 'MÀN 1 · SÂN ĐỀN TĨNH MỊCH',
        spawns: [
          { archetype: 'silent_assassin', x: -4.6, z: -11.5 },
          { archetype: 'silent_assassin', x: 4.6, z: -12.0 },
          { archetype: 'silent_assassin', x: 0.0, z: -15.5 },
        ],
      },
      {
        wave: 2,
        title: 'MÀN 2 · HÀNH LANG BÓNG ĐÊM (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_shadow_blade', x: 0.0, z: -15.0 },
          { archetype: 'silent_assassin', x: -5.4, z: -12.0 },
        ],
      },
      {
        wave: 3,
        title: 'MÀN 3 · ÁNH TRĂNG CỔ TỰ (BOSS PHỤ)',
        isMiniBossStage: true,
        spawns: [
          { archetype: 'miniboss_silent_warden', x: 0.0, z: -15.5 },
          { archetype: 'silent_assassin', x: 5.4, z: -12.5 },
        ],
      },
      {
        wave: 4,
        title: 'MÀN 4 · KAGE, BÓNG MA THẦM LẶNG',
        isBossStage: true,
        spawns: [{ archetype: 'boss_kage', x: 0.0, z: -15.6 }],
      },
    ],
  },
];

export const SANCTUM_WAVES: WaveDefinition[] = CAMPAIGN_CHAPTERS[0].stages;
