import * as THREE from 'three';
import {
  ENEMY_ATTACK_SPECS,
  getPlayerAttackSpec,
  PLAYER_ATTACKS,
} from './combatLogic';
import type { ArticulatedActorRig } from './models';
import type { EnemyState, PlayerStats, PlayerWeaponId, QteMode } from './types';

export interface JointPose {
  pelvisYOffset: number;
  pelvisPitch: number;
  pelvisYaw: number;
  pelvisRoll: number;
  chestPitch: number;
  chestYaw: number;
  chestRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  lShoulderX: number;
  lShoulderY: number;
  lShoulderZ: number;
  lElbowX: number;
  lElbowY: number;
  lElbowZ: number;
  lWristX: number;
  lWristY: number;
  lWristZ: number;
  rShoulderX: number;
  rShoulderY: number;
  rShoulderZ: number;
  rElbowX: number;
  rElbowY: number;
  weaponPitch: number;
  weaponYaw: number;
  weaponRoll: number;
  lHipX: number;
  lHipZ: number;
  lKneeX: number;
  lAnkleX: number;
  rHipX: number;
  rHipZ: number;
  rKneeX: number;
  rAnkleX: number;
  tailYaw: number;
  tailPitch: number;
  tailMidYaw: number;
  tailMidPitch: number;
  tailTipYaw: number;
  tailTipPitch: number;
  slashVisible: boolean;
  slashOpacity: number;
  slashRotY: number;
  slashRotZ: number;
  slashScale: number;
  slash2Visible: boolean;
  slash2Opacity: number;
  slash2RotY: number;
  slash2RotZ: number;
  slash2Scale: number;
  blendRate: number;
  snapSpin: boolean;
}

export function createDefaultPose(): JointPose {
  return {
    pelvisYOffset: 0,
    pelvisPitch: 0,
    pelvisYaw: 0,
    pelvisRoll: 0,
    chestPitch: 0,
    chestYaw: 0,
    chestRoll: 0,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    lShoulderX: -0.14,
    lShoulderY: 0,
    lShoulderZ: 0.14,
    lElbowX: -0.35,
    lElbowY: 0,
    lElbowZ: 0,
    lWristX: 0,
    lWristY: 0,
    lWristZ: 0,
    rShoulderX: -0.18,
    rShoulderY: 0,
    rShoulderZ: -0.14,
    rElbowX: -0.4,
    rElbowY: 0,
    weaponPitch: Math.PI * 0.45,
    weaponYaw: 0,
    weaponRoll: 0,
    lHipX: 0,
    lHipZ: 0,
    lKneeX: 0.08,
    lAnkleX: -0.08,
    rHipX: 0,
    rHipZ: 0,
    rKneeX: 0.08,
    rAnkleX: -0.08,
    tailYaw: 0,
    tailPitch: 0,
    tailMidYaw: 0,
    tailMidPitch: 0,
    tailTipYaw: 0,
    tailTipPitch: 0,
    slashVisible: false,
    slashOpacity: 0,
    slashRotY: 0,
    slashRotZ: 0,
    slashScale: 1,
    slash2Visible: false,
    slash2Opacity: 0,
    slash2RotY: 0,
    slash2RotZ: 0,
    slash2Scale: 1,
    blendRate: 16,
    snapSpin: false,
  };
}

function resetPose(p: JointPose): void {
  p.pelvisYOffset = 0;
  p.pelvisPitch = 0;
  p.pelvisYaw = 0;
  p.pelvisRoll = 0;
  p.chestPitch = 0;
  p.chestYaw = 0;
  p.chestRoll = 0;
  p.headPitch = 0;
  p.headYaw = 0;
  p.headRoll = 0;
  p.lShoulderX = -0.14;
  p.lShoulderY = 0;
  p.lShoulderZ = 0.14;
  p.lElbowX = -0.35;
  p.lElbowY = 0;
  p.lElbowZ = 0;
  p.lWristX = 0;
  p.lWristY = 0;
  p.lWristZ = 0;
  p.rShoulderX = -0.18;
  p.rShoulderY = 0;
  p.rShoulderZ = -0.14;
  p.rElbowX = -0.4;
  p.rElbowY = 0;
  p.weaponPitch = Math.PI * 0.45;
  p.weaponYaw = 0;
  p.weaponRoll = 0;
  p.lHipX = 0;
  p.lHipZ = 0;
  p.lKneeX = 0.08;
  p.lAnkleX = -0.08;
  p.rHipX = 0;
  p.rHipZ = 0;
  p.rKneeX = 0.08;
  p.rAnkleX = -0.08;
  p.tailYaw = 0;
  p.tailPitch = 0;
  p.tailMidYaw = 0;
  p.tailMidPitch = 0;
  p.tailTipYaw = 0;
  p.tailTipPitch = 0;
  p.slashVisible = false;
  p.slashOpacity = 0;
  p.slashRotY = 0;
  p.slashRotZ = 0;
  p.slashScale = 1;
  p.slash2Visible = false;
  p.slash2Opacity = 0;
  p.slash2RotY = 0;
  p.slash2RotZ = 0;
  p.slash2Scale = 1;
  p.blendRate = 16;
  p.snapSpin = false;
}

function easeOutCubic(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - u, 3);
}

function easeInOutQuad(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

/**
 * Computes grounded pelvis height above y = 0 based on the lowest planted leg reach,
 * keeping feet flush on the arena stone floor during crouches, lunges, and kneeling.
 */
export function computeGroundedPelvisY(
  lHipX: number,
  lKneeX: number,
  rHipX: number,
  rKneeX: number,
  scale: number,
  pelvisYOffset = 0,
): number {
  const leftReach =
    (0.42 * Math.cos(lHipX) + 0.41 * Math.cos(lHipX + lKneeX) + 0.07) * scale;
  const rightReach =
    (0.42 * Math.cos(rHipX) + 0.41 * Math.cos(rHipX + rKneeX) + 0.07) * scale;
  return Math.max(0.22 * scale, Math.max(leftReach, rightReach) + pelvisYOffset * scale);
}

function applyBipedalGait(
  out: JointPose,
  walkPhase: number,
  moveAmp: number,
  fwdFactor: number,
  rightFactor: number,
  hipAmp: number,
  stanceWidth: number,
  baseKnee: number,
  swingKneeLift: number,
  stanceKneeBend: number,
  ankleFlexScale: number,
  pelvisYawAmp: number,
  pelvisRollAmp: number,
  chestYawAmp: number,
  chestRollAmp: number,
  bounceAmp: number,
  limpAsym = 0,
): void {
  const strafeMag = Math.abs(rightFactor);
  const fwdMag = Math.abs(fwdFactor);
  const strideSign = fwdFactor < -0.15 ? -1 : 1;
  const sLeft = Math.sin(walkPhase);
  const cLeft = Math.cos(walkPhase);
  const sRight = -sLeft;
  const cRight = -cLeft;

  // Left Leg (phase = walkPhase)
  const lAsym = 1 - limpAsym * 0.42;
  const lSwing = Math.max(0, -cLeft * strideSign);
  const lStance = Math.max(0, cLeft * strideSign);
  const lHeel = Math.max(0, -sLeft * strideSign);
  const lToe = Math.max(0, sLeft * strideSign);
  out.lHipX =
    sLeft * hipAmp * fwdFactor * moveAmp * lAsym - (1 - moveAmp) * 0.11;
  out.lHipZ =
    stanceWidth +
    (0.11 + 0.14 * sLeft) * strafeMag * moveAmp +
    rightFactor * 0.04 * moveAmp;
  out.lKneeX =
    moveAmp > 0.05
      ? Math.max(
          0.07,
          baseKnee +
            (lSwing * swingKneeLift * (1 - limpAsym * 0.52) +
              lStance * stanceKneeBend +
              lHeel * 0.13 +
              Math.max(0, sLeft) * strafeMag * 0.32) *
              moveAmp,
        )
      : baseKnee;
  out.lAnkleX =
    -(out.lHipX + out.lKneeX) * 0.62 +
    (-lHeel * 0.34 + lToe * 0.38 - lSwing * 0.18) * ankleFlexScale * moveAmp;

  // Right Leg (phase = walkPhase + PI)
  const rAsym = 1 + limpAsym * 0.14;
  const rSwing = Math.max(0, -cRight * strideSign);
  const rStance = Math.max(0, cRight * strideSign);
  const rHeel = Math.max(0, -sRight * strideSign);
  const rToe = Math.max(0, sRight * strideSign);
  out.rHipX =
    sRight * hipAmp * fwdFactor * moveAmp * rAsym + (1 - moveAmp) * 0.11;
  out.rHipZ =
    -stanceWidth -
    (0.11 - 0.14 * sLeft) * strafeMag * moveAmp +
    rightFactor * 0.04 * moveAmp;
  out.rKneeX =
    moveAmp > 0.05
      ? Math.max(
          0.07,
          baseKnee +
            (rSwing * swingKneeLift +
              rStance * stanceKneeBend +
              rHeel * 0.13 +
              Math.max(0, sRight) * strafeMag * 0.28) *
              moveAmp,
        )
      : baseKnee;
  out.rAnkleX =
    -(out.rHipX + out.rKneeX) * 0.62 +
    (-rHeel * 0.34 + rToe * 0.38 - rSwing * 0.18) * ankleFlexScale * moveAmp;

  // Pelvis vertical bounce, yaw counter-twist & lateral hip drop + spine counter-rotation
  const dirWeight = 0.42 + 0.58 * fwdMag;
  out.pelvisYOffset +=
    (-bounceAmp * 0.58 + bounceAmp * Math.cos(walkPhase * 2)) * moveAmp;
  out.pelvisYaw += sLeft * pelvisYawAmp * dirWeight * strideSign * moveAmp;
  out.pelvisRoll +=
    -cLeft * pelvisRollAmp * moveAmp + rightFactor * 0.06 * moveAmp;
  out.chestYaw += -sLeft * chestYawAmp * dirWeight * strideSign * moveAmp;
  out.chestRoll +=
    cLeft * chestRollAmp * moveAmp + rightFactor * 0.11 * moveAmp;
}

export function computePlayerPose(
  player: PlayerStats,
  speed: number,
  walkPhase: number,
  elapsedSec: number,
  out: JointPose,
  localForward = speed,
  localRight = 0,
  weaponId: PlayerWeaponId = 'sword',
  bowChargeRatio = 0,
  attackSpeedMult = 1,
  qteMode: QteMode | null = null,
): JointPose {
  resetPose(out);

  const moving = speed > 0.25;
  const stride = moving ? Math.sin(walkPhase) : 0;
  const strideCos = moving ? Math.cos(walkPhase) : 0;
  const moveAmp = moving ? Math.min(1, speed / 5.8) : 0;
  const runBlend = moving ? THREE.MathUtils.clamp((speed - 3.1) / 2.6, 0, 1) : 0;
  const fwdFactor = moving
    ? THREE.MathUtils.clamp(localForward / Math.max(0.001, speed), -1, 1)
    : 1;
  const rightFactor = moving
    ? THREE.MathUtils.clamp(localRight / Math.max(0.001, speed), -1, 1)
    : 0;
  const breath = Math.sin(elapsedSec * 2.2) * 0.025;
  const idleShift = Math.sin(elapsedSec * 1.15);

  // Articulated 15-joint Idle -> Walk -> Run -> Directional Strafe locomotion
  applyBipedalGait(
    out,
    walkPhase,
    moveAmp,
    fwdFactor,
    rightFactor,
    THREE.MathUtils.lerp(0.46, 0.68, runBlend),
    0.055 + runBlend * 0.02,
    0.20,
    THREE.MathUtils.lerp(0.56, 0.96, runBlend),
    THREE.MathUtils.lerp(0.14, 0.25, runBlend),
    1.0,
    THREE.MathUtils.lerp(0.13, 0.24, runBlend),
    THREE.MathUtils.lerp(0.05, 0.095, runBlend),
    THREE.MathUtils.lerp(0.15, 0.27, runBlend),
    THREE.MathUtils.lerp(0.06, 0.115, runBlend),
    THREE.MathUtils.lerp(0.022, 0.048, runBlend),
  );

  // Subtle breathing & poise in idle; athletic forward drive or defensive backpedal lean in motion
  const leanForward =
    fwdFactor >= 0
      ? THREE.MathUtils.lerp(0.08, 0.25, runBlend) * (0.4 + 0.6 * fwdFactor)
      : -0.09 * Math.abs(fwdFactor);
  out.pelvisYOffset += (1 - moveAmp) * Math.sin(elapsedSec * 2.2) * 0.014;
  out.pelvisYaw += (1 - moveAmp) * (0.07 + idleShift * 0.03);
  out.pelvisRoll += (1 - moveAmp) * idleShift * 0.024;
  out.chestPitch = 0.04 * (1 - moveAmp) + leanForward * moveAmp + breath;
  out.chestYaw += (1 - moveAmp) * (-0.06 - idleShift * 0.02);
  out.chestRoll += (1 - moveAmp) * (-idleShift * 0.018);

  // Head stabilization & alert look across Pitch / Yaw / Roll
  out.headPitch = -0.04 * moveAmp - leanForward * 0.42 * moveAmp - breath * 0.4;
  out.headYaw =
    moveAmp > 0.05
      ? -out.chestYaw * 0.55 - out.pelvisYaw * 0.35 + rightFactor * 0.12 * moveAmp
      : 0.04 + Math.sin(elapsedSec * 0.9) * 0.05;
  out.headRoll =
    moveAmp > 0.05
      ? -out.chestRoll * 0.52 - rightFactor * 0.06 * moveAmp
      : Math.sin(elapsedSec * 0.75) * 0.032;

  // Arms, Elbows & Wrists (Shield + Longsword counterbalance)
  const armDrive = stride * THREE.MathUtils.lerp(0.28, 0.56, runBlend) * (0.45 + 0.55 * Math.abs(fwdFactor)) * moveAmp;
  out.rShoulderX = -0.20 - 0.14 * runBlend * moveAmp + armDrive + breath * 0.3;
  out.rShoulderY = 0.06 + stride * 0.10 * moveAmp;
  out.rShoulderZ = -0.19 - 0.06 * runBlend * moveAmp;
  out.rElbowX =
    -0.50 -
    0.26 * runBlend * moveAmp -
    Math.max(0, -armDrive) * 0.55 -
    strideCos * 0.12 * moveAmp;
  out.rElbowY = -0.08 - strideCos * 0.14 * moveAmp;
  out.weaponPitch =
    Math.PI * (0.46 + 0.11 * runBlend * moveAmp) +
    strideCos * 0.16 * moveAmp +
    (1 - moveAmp) * Math.sin(elapsedSec * 2.2 - 0.4) * 0.035;
  out.weaponYaw = -0.10 - stride * 0.14 * moveAmp;
  out.weaponRoll = 0.06 + strideCos * 0.10 * moveAmp;

  out.lShoulderX = -0.28 - 0.15 * runBlend * moveAmp - armDrive * 0.82 + breath * 0.3;
  out.lShoulderY = -0.12 - stride * 0.12 * moveAmp;
  out.lShoulderZ = 0.23 + 0.06 * runBlend * moveAmp;
  out.lElbowX =
    -0.74 -
    0.18 * runBlend * moveAmp -
    Math.max(0, armDrive) * 0.30 +
    strideCos * 0.08 * moveAmp;
  out.lElbowY = 0.14 + strideCos * 0.12 * moveAmp;
  out.lWristX = -0.12 + strideCos * 0.14 * moveAmp;
  out.lWristY = 0.08 - stride * 0.12 * moveAmp;
  out.lWristZ = 0.06 + strideCos * 0.08 * moveAmp;

  // Weapon-specific Idle/Run Stances
  if (weaponId === 'dual_blades') {
    out.chestPitch += 0.07;
    out.lShoulderX = -0.24 - 0.18 * runBlend * moveAmp - armDrive * 0.95;
    out.lShoulderZ = 0.30;
    out.lElbowX = -0.58 - strideCos * 0.16 * moveAmp;
    out.lWristX = -0.06;
    out.rShoulderZ = -0.30;
    out.weaponRoll = -0.12;
  } else if (weaponId === 'dagger') {
    out.chestPitch += 0.10;
    out.rShoulderX = -0.34 + stride * 0.32 * moveAmp;
    out.rShoulderZ = -0.26;
    out.rElbowX = -0.78 - strideCos * 0.14 * moveAmp;
    out.weaponPitch = Math.PI * 0.40 + strideCos * 0.12 * moveAmp;
    out.weaponRoll = -0.18;
    out.lShoulderX = -0.18 - stride * 0.36 * moveAmp;
    out.lShoulderZ = 0.28;
    out.lElbowX = -0.64;
  } else if (weaponId === 'greathammer') {
    out.rShoulderX = -0.48 + stride * 0.18 * moveAmp;
    out.rShoulderZ = -0.24;
    out.rElbowX = -0.82;
    out.weaponPitch = Math.PI * 0.62 + strideCos * 0.08 * moveAmp;
    out.lShoulderX = -0.38 - stride * 0.22 * moveAmp;
    out.lElbowX = -0.68;
  } else if (weaponId === 'spear') {
    out.chestYaw += 0.18 * (1 - moveAmp * 0.4);
    out.headYaw -= 0.14 * (1 - moveAmp * 0.4);
    out.rShoulderX = -0.34 + stride * 0.16 * moveAmp;
    out.rShoulderZ = -0.20;
    out.rElbowX = -0.68;
    out.weaponPitch = Math.PI * 0.42 + strideCos * 0.06 * moveAmp;
    out.weaponYaw = 0.16;
    out.lShoulderX = -0.58 - stride * 0.16 * moveAmp;
    out.lShoulderY = -0.36;
    out.lShoulderZ = 0.28;
    out.lElbowX = -0.78;
  } else if (weaponId === 'bow') {
    out.chestYaw += 0.22 * (1 - moveAmp * 0.5);
    out.headYaw -= 0.18 * (1 - moveAmp * 0.5);
    out.lShoulderX = -0.62 - stride * 0.18 * moveAmp;
    out.lShoulderY = 0.24;
    out.lShoulderZ = 0.28;
    out.lElbowX = -0.55;
    out.rShoulderX = -0.35 + stride * 0.24 * moveAmp;
    out.rElbowX = -0.85;
    out.weaponPitch = Math.PI * 0.36;
  }

  if (player.action === 'dead') {
    const t = easeOutCubic(Math.min(1, player.actionTimer / 0.55));
    out.pelvisPitch = -t * 1.48;
    out.pelvisYOffset = -t * 0.65;
    out.chestPitch = 0.2 * t;
    out.lHipX = -0.25 * t;
    out.lKneeX = 0.45 * t;
    out.rHipX = 0.15 * t;
    out.rKneeX = 0.35 * t;
    out.rShoulderZ = -0.65 * t;
    out.lShoulderZ = 0.65 * t;
    out.blendRate = 12;
    return out;
  }

  if (player.action === 'stagger') {
    if (qteMode === 'clash') {
      const jitter = Math.sin(elapsedSec * 24) * 0.08;
      const brace = Math.cos(elapsedSec * 16) * 0.04;
      out.pelvisYOffset = -0.14;
      out.chestPitch = 0.24 + brace;
      out.chestYaw = -0.12;
      out.headPitch = -0.06;
      out.rShoulderX = -1.16 + jitter;
      out.rShoulderY = 0.16;
      out.rShoulderZ = -0.12;
      out.rElbowX = -0.82;
      out.weaponPitch = Math.PI * 0.26 + jitter * 0.6;
      out.weaponYaw = 0.34;
      out.lShoulderX = -0.98 - jitter * 0.7;
      out.lShoulderY = -0.22;
      out.lShoulderZ = 0.16;
      out.lElbowX = -0.88;
      out.lHipX = -0.46;
      out.lKneeX = 0.78;
      out.rHipX = 0.34;
      out.rKneeX = 0.56;
      out.blendRate = 28;
      return out;
    }
    const t = Math.min(1, player.actionTimer / Math.max(0.1, player.actionDuration));
    const snap = Math.sin(t * Math.PI);
    out.chestPitch = -0.45 * snap;
    out.headPitch = -0.35 * snap;
    out.rShoulderX = -0.35;
    out.rShoulderZ = -0.7 * snap - 0.2;
    out.lShoulderZ = 0.6 * snap + 0.2;
    out.lHipX = -0.35;
    out.lKneeX = 0.65;
    out.rHipX = 0.2;
    out.rKneeX = 0.4;
    out.blendRate = 24;
    return out;
  }

  if (player.action === 'ragdoll') {
    // 1.3s violent airborne tumble -> floor sprawl & scramble recovery
    const t = Math.min(1, player.actionTimer / Math.max(0.1, player.actionDuration));
    out.snapSpin = true;
    out.blendRate = 30;
    if (t < 0.72) {
      const air = t / 0.72;
      out.pelvisYOffset = -0.18;
      out.pelvisPitch = -air * Math.PI * 2.6;
      out.pelvisYaw = Math.sin(air * Math.PI * 3.0) * 0.85;
      out.pelvisRoll = Math.cos(air * Math.PI * 3.5) * 0.95;
      out.chestPitch = Math.sin(air * Math.PI * 5.0) * 0.48;
      out.chestRoll = Math.cos(air * Math.PI * 4.0) * 0.42;
      out.headPitch = -0.45;
      out.lShoulderX = -1.6 + Math.sin(air * 16) * 0.85;
      out.lShoulderZ = 1.05 + Math.cos(air * 13) * 0.35;
      out.lElbowX = -0.45;
      out.rShoulderX = -1.4 + Math.cos(air * 15) * 0.85;
      out.rShoulderZ = -1.05 - Math.sin(air * 14) * 0.35;
      out.rElbowX = -0.45;
      out.lHipX = -0.68 + Math.sin(air * 14) * 0.55;
      out.lKneeX = 1.15;
      out.rHipX = -0.52 - Math.sin(air * 14) * 0.55;
      out.rKneeX = 1.05;
    } else {
      // Floor impact sprawl -> push back up near end of 1.3s
      const rec = easeOutCubic((t - 0.72) / 0.28);
      out.pelvisYOffset = THREE.MathUtils.lerp(-0.56, -0.05, rec);
      out.pelvisPitch = THREE.MathUtils.lerp(-1.42, 0.1, rec);
      out.pelvisRoll = THREE.MathUtils.lerp(0.32, 0, rec);
      out.chestPitch = THREE.MathUtils.lerp(0.28, 0.24, rec);
      out.lShoulderX = THREE.MathUtils.lerp(-1.25, -0.4, rec);
      out.lShoulderZ = THREE.MathUtils.lerp(0.85, 0.22, rec);
      out.rShoulderX = THREE.MathUtils.lerp(-1.15, -0.25, rec);
      out.rShoulderZ = THREE.MathUtils.lerp(-0.85, -0.18, rec);
      out.lHipX = THREE.MathUtils.lerp(-0.35, -0.25, rec);
      out.lKneeX = THREE.MathUtils.lerp(0.55, 0.45, rec);
      out.rHipX = THREE.MathUtils.lerp(0.25, 0.15, rec);
      out.rKneeX = THREE.MathUtils.lerp(0.45, 0.32, rec);
    }
    return out;
  }

  if (player.action === 'jump') {
    const t = Math.min(1, player.actionTimer / Math.max(0.1, player.actionDuration));
    const tuck = Math.sin(Math.min(1, t * 1.25) * Math.PI);
    out.chestPitch = 0.14 + 0.12 * tuck;
    out.headPitch = -0.08;
    out.lHipX = -0.68 * tuck - 0.15;
    out.lKneeX = 1.18 * tuck + 0.25;
    out.lAnkleX = -0.35;
    out.rHipX = -0.25 * tuck + 0.12;
    out.rKneeX = 0.78 * tuck + 0.22;
    out.rAnkleX = -0.25;
    out.lShoulderX = -0.55;
    out.lShoulderY = -0.35;
    out.lShoulderZ = 0.35;
    out.lElbowX = -0.95;
    out.rShoulderX = -0.65;
    out.rShoulderZ = -0.35;
    out.rElbowX = -0.82;
    out.blendRate = 24;
    return out;
  }

  if (player.action === 'roll') {
    const t = Math.min(1, player.actionTimer / Math.max(0.1, player.actionDuration));
    out.pelvisPitch = t * Math.PI * 2;
    out.pelvisYOffset = -0.24 + Math.sin(t * Math.PI) * 0.28;
    out.chestPitch = 0.95;
    out.headPitch = 0.5;
    out.lHipX = -1.45;
    out.lKneeX = 2.05;
    out.rHipX = -1.35;
    out.rKneeX = 1.95;
    out.lShoulderX = -1.1;
    out.lElbowX = -1.4;
    out.rShoulderX = -1.0;
    out.rElbowX = -1.3;
    out.snapSpin = true;
    out.blendRate = 28;
    return out;
  }

  // Successful Parry Deflect Animations per Weapon Type
  if (
    player.parrySuccessTimer > 0 &&
    (player.action === 'guard' || player.action === 'idle' || player.action === 'move')
  ) {
    const t = 1 - Math.min(1, player.parrySuccessTimer / 0.36);
    const thrust = t < 0.35 ? easeOutCubic(t / 0.35) : 1 - easeInOutQuad((t - 0.35) / 0.65);
    out.lHipX = -0.44;
    out.lKneeX = 0.72;
    out.rHipX = 0.34;
    out.rKneeX = 0.38;

    if (weaponId === 'greathammer') {
      // Heavy two-handed upward-right deflect shove keeping both hands on haft
      out.chestPitch = 0.12 - 0.12 * thrust;
      out.chestYaw = 0.24 - 0.58 * thrust;
      out.headYaw = -out.chestYaw * 0.8;
      out.rShoulderX = -0.62 - 0.34 * thrust;
      out.rShoulderY = 0.24 - 0.42 * thrust;
      out.rShoulderZ = -0.06 - 0.16 * thrust;
      out.rElbowX = -1.06 + 0.38 * thrust;
      out.weaponPitch = 2.02 - 0.28 * thrust;
      out.weaponYaw = 0.08;
      out.weaponRoll = -0.34 + 0.28 * thrust;
      out.lShoulderX = -1.12 + 0.18 * thrust;
      out.lShoulderY = -0.46 + 0.32 * thrust;
      out.lShoulderZ = -0.04 + 0.24 * thrust;
      out.lElbowX = -0.84 + 0.34 * thrust;
      out.lWristX = -0.18;
    } else if (weaponId === 'dual_blades') {
      // Symmetrical X-cross snaps outward into twin crescent parry flare
      out.chestPitch = 0.12 - 0.08 * thrust;
      out.chestYaw = -0.18 * thrust;
      out.rShoulderX = -0.82 - 0.16 * thrust;
      out.rShoulderY = 0.52 - 0.88 * thrust;
      out.rShoulderZ = -0.06 - 0.62 * thrust;
      out.rElbowX = -1.04 + 0.52 * thrust;
      out.weaponPitch = 2.10 - 0.24 * thrust;
      out.weaponYaw = 0;
      out.weaponRoll = -0.52 - 0.32 * thrust;
      out.lShoulderX = -0.82 - 0.16 * thrust;
      out.lShoulderY = -0.52 + 0.88 * thrust;
      out.lShoulderZ = 0.06 + 0.62 * thrust;
      out.lElbowX = -1.04 + 0.52 * thrust;
      out.lWristX = 0.68 - 0.24 * thrust;
      out.lWristY = -0.52 - 0.32 * thrust;
      out.lWristZ = 0;
      out.slashVisible = thrust > 0.25;
      out.slashOpacity = thrust * 0.42;
      out.slashRotZ = 0;
      out.slashScale = 0.92;
    } else if (weaponId === 'dagger') {
      // Snappy diagonal upward wrist-flick deflect from assassin ward
      out.pelvisYOffset -= 0.07 * (1 - thrust);
      out.chestPitch = 0.18 - 0.14 * thrust;
      out.chestYaw = 0.32 - 0.68 * thrust;
      out.headYaw = -out.chestYaw * 0.85;
      out.rShoulderX = -0.92 - 0.32 * thrust;
      out.rShoulderY = 0.56 - 0.82 * thrust;
      out.rShoulderZ = -0.08 - 0.42 * thrust;
      out.rElbowX = -1.10 + 0.64 * thrust;
      out.weaponPitch = 2.18 - 0.56 * thrust;
      out.weaponYaw = 0;
      out.weaponRoll = -0.38 - 0.24 * thrust;
      out.lShoulderX = -0.68 + 0.14 * thrust;
      out.lShoulderY = -0.45 + 0.22 * thrust;
      out.lShoulderZ = 0.08 + 0.32 * thrust;
      out.lElbowX = -1.12 + 0.42 * thrust;
      out.lWristX = -0.18;
      out.slashVisible = thrust > 0.25;
      out.slashOpacity = thrust * 0.36;
      out.slashRotZ = 0.45;
      out.slashScale = 0.72;
    } else if (weaponId === 'bow') {
      // Crisp forward-outward bow-stave sweep parry while keeping string upright
      out.chestPitch = 0.08;
      out.chestYaw = 0.24 - 0.54 * thrust;
      out.headYaw = -out.chestYaw * 0.85;
      out.lShoulderX = -1.06 - 0.18 * thrust;
      out.lShoulderY = -0.52 + 0.72 * thrust;
      out.lShoulderZ = 0.22 + 0.36 * thrust;
      out.lElbowX = -0.44 + 0.24 * thrust;
      out.lElbowY = 0;
      out.lWristX = 0.06;
      out.lWristY = -0.22 + 0.36 * thrust;
      out.lWristZ = 0.48 - 0.38 * thrust;
      out.rShoulderX = -0.72 + 0.14 * thrust;
      out.rShoulderY = 0.36;
      out.rShoulderZ = -0.14 - 0.22 * thrust;
      out.rElbowX = -1.08 - 0.28 * thrust;
      out.weaponPitch = 1.72;
    } else if (weaponId === 'spear') {
      // Two-handed forceful diagonal spear-shaft deflect parry
      out.chestPitch = 0.10 - 0.10 * thrust;
      out.chestYaw = 0.28 - 0.62 * thrust;
      out.headYaw = -out.chestYaw * 0.8;
      out.rShoulderX = -0.68 - 0.34 * thrust;
      out.rShoulderY = 0.22 - 0.38 * thrust;
      out.rShoulderZ = -0.08 - 0.18 * thrust;
      out.rElbowX = -1.04 + 0.42 * thrust;
      out.weaponPitch = 1.98 - 0.34 * thrust;
      out.weaponYaw = 0.12;
      out.weaponRoll = -0.44 + 0.32 * thrust;
      out.lShoulderX = -1.08 + 0.16 * thrust;
      out.lShoulderY = -0.48 + 0.36 * thrust;
      out.lShoulderZ = 0.12 + 0.26 * thrust;
      out.lElbowX = -0.82 + 0.32 * thrust;
      out.slashVisible = thrust > 0.25;
      out.slashOpacity = thrust * 0.42;
      out.slashRotZ = 0.42;
      out.slashScale = 0.92;
    } else {
      // Sword + Shield forward flick parry
      out.chestPitch = 0.04 + 0.14 * thrust;
      out.chestYaw = -0.34 * thrust;
      out.lShoulderX = 0;
      out.lShoulderY = -1.92 + 0.42 * thrust;
      out.lShoulderZ = 1.35 + 0.48 * thrust;
      out.lElbowX = 0;
      out.lElbowY = 0.35 - 0.22 * thrust;
      out.lElbowZ = -1.31 - 0.62 * thrust;
      out.rShoulderX = -0.35 + 0.22 * thrust;
      out.rShoulderZ = -0.35;
      out.rElbowX = -1.15;
    }
    out.blendRate = 38;
    return out;
  }

  if (player.action === 'guard') {
    // Weapon-specific defensive guard stances with braced lower-body footwork
    if (moving) {
      applyBipedalGait(
        out,
        walkPhase,
        moveAmp,
        fwdFactor,
        rightFactor,
        0.50,
        0.10,
        0.38,
        0.54,
        0.22,
        0.9,
        0.09,
        0.04,
        0.07,
        0.05,
        0.018,
      );
      out.chestPitch = 0.06 + Math.max(0, fwdFactor) * 0.04 + breath * 0.5;
      out.headPitch = -0.05;
      out.headYaw = -out.chestYaw * 0.6;
      out.headRoll = -out.chestRoll * 0.5;
    } else {
      out.lHipX = -0.34;
      out.lHipZ = 0.08;
      out.lKneeX = 0.64;
      out.lAnkleX = -0.30;
      out.rHipX = 0.24;
      out.rHipZ = -0.08;
      out.rKneeX = 0.36;
      out.rAnkleX = -0.34;
      out.chestPitch = 0.04;
      out.chestYaw = 0;
      out.chestRoll = 0;
    }

    if (weaponId === 'greathammer') {
      // Two-handed heavy diagonal cross-chest guard: right hand lower-right on haft,
      // left hand upper-left gripping shaft below massive hammer head forward of shoulder
      out.lHipX = moving ? out.lHipX : -0.40;
      out.lKneeX = moving ? out.lKneeX : 0.74;
      out.chestPitch = (moving ? out.chestPitch : 0.08) + 0.04;
      out.chestYaw = 0.22;
      out.headYaw = -0.20;
      out.rShoulderX = -0.62 + stride * 0.06 * moveAmp;
      out.rShoulderY = 0.24;
      out.rShoulderZ = -0.06;
      out.rElbowX = -1.06;
      out.rElbowY = 0;
      out.weaponPitch = 2.02;
      out.weaponYaw = 0.08;
      out.weaponRoll = -0.34;
      out.lShoulderX = -1.12 - stride * 0.05 * moveAmp;
      out.lShoulderY = -0.46;
      out.lShoulderZ = -0.04;
      out.lElbowX = -0.84;
      out.lElbowY = 0;
      out.lWristX = -0.18;
    } else if (weaponId === 'dual_blades') {
      // Symmetrical X-cross guard cleanly in front of sternum (blades forward, tips crossed)
      out.chestPitch = (moving ? out.chestPitch : 0.08) + 0.04;
      out.rShoulderX = -0.82 + stride * 0.06 * moveAmp;
      out.rShoulderY = 0.52;
      out.rShoulderZ = -0.06;
      out.rElbowX = -1.04;
      out.rElbowY = 0;
      out.weaponPitch = 2.10;
      out.weaponYaw = 0;
      out.weaponRoll = -0.52;
      out.lShoulderX = -0.82 - stride * 0.06 * moveAmp;
      out.lShoulderY = -0.52;
      out.lShoulderZ = 0.06;
      out.lElbowX = -1.04;
      out.lElbowY = 0;
      out.lWristX = 0.68;
      out.lWristY = -0.52;
      out.lWristZ = 0;
    } else if (weaponId === 'dagger') {
      // Low agile assassin deflect ward: dagger raised across upper centerline, left forearm bracing inside
      out.pelvisYOffset -= 0.07;
      out.lKneeX = Math.max(out.lKneeX, 0.74);
      out.rKneeX = Math.max(out.rKneeX, 0.56);
      out.chestPitch = (moving ? out.chestPitch : 0.14) + 0.06;
      out.chestYaw = 0.32;
      out.headYaw = -0.28;
      out.rShoulderX = -0.92 + stride * 0.06 * moveAmp;
      out.rShoulderY = 0.56;
      out.rShoulderZ = -0.08;
      out.rElbowX = -1.10;
      out.rElbowY = 0;
      out.weaponPitch = 2.18;
      out.weaponYaw = 0;
      out.weaponRoll = -0.38;
      out.lShoulderX = -0.68 - stride * 0.06 * moveAmp;
      out.lShoulderY = -0.45;
      out.lShoulderZ = 0.08;
      out.lElbowX = -1.12;
      out.lElbowY = 0;
      out.lWristX = -0.18;
    } else if (weaponId === 'spear') {
      // Two-handed diagonal pike/spear brace guard across torso
      out.lHipX = moving ? out.lHipX : -0.44;
      out.lKneeX = moving ? out.lKneeX : 0.76;
      out.chestPitch = (moving ? out.chestPitch : 0.08) + 0.04;
      out.chestYaw = 0.28;
      out.headYaw = -0.24;
      out.rShoulderX = -0.68 + stride * 0.05 * moveAmp;
      out.rShoulderY = 0.22;
      out.rShoulderZ = -0.08;
      out.rElbowX = -1.04;
      out.weaponPitch = 1.98;
      out.weaponYaw = 0.12;
      out.weaponRoll = -0.44;
      out.lShoulderX = -1.08 - stride * 0.05 * moveAmp;
      out.lShoulderY = -0.48;
      out.lShoulderZ = 0.12;
      out.lElbowX = -0.82;
    } else if (weaponId === 'bow') {
      // Upright slightly tilted reinforced bow-stave ward held squarely in front of chest
      out.chestPitch = (moving ? out.chestPitch : 0.04) + 0.04;
      out.chestYaw = 0.24;
      out.headYaw = -0.20;
      out.lShoulderX = -1.06 + stride * 0.05 * moveAmp;
      out.lShoulderY = -0.52;
      out.lShoulderZ = 0.22;
      out.lElbowX = -0.44;
      out.lElbowY = 0;
      out.lWristX = 0.06;
      out.lWristY = -0.22;
      out.lWristZ = 0.48;
      out.rShoulderX = -0.72 - stride * 0.05 * moveAmp;
      out.rShoulderY = 0.36;
      out.rShoulderZ = -0.14;
      out.rElbowX = -1.08;
      out.rElbowY = 0;
      out.weaponPitch = 1.72;
      out.weaponYaw = 0.32;
      out.weaponRoll = -0.24;
    } else {
      // Default Sword + Shield: flat upright forward shield guard
      if (moving) {
        out.rShoulderX = -0.34 + stride * 0.16 * moveAmp;
        out.rShoulderY = 0.08;
        out.rShoulderZ = -0.36;
        out.rElbowX = -1.12 - strideCos * 0.10 * moveAmp;
        out.rElbowY = -0.12;
        out.weaponPitch = Math.PI * 0.44 + strideCos * 0.08 * moveAmp;
        out.weaponYaw = -0.14;
        out.weaponRoll = 0.12;
      } else {
        out.rShoulderX = -0.35;
        out.rShoulderZ = -0.35;
        out.rElbowX = -1.15;
      }
      out.lShoulderX = 0;
      out.lShoulderY = -1.92;
      out.lShoulderZ = 1.35;
      out.lElbowX = 0;
      out.lElbowY = 0.35;
      out.lElbowZ = -1.35 + out.chestPitch;
      out.lWristX = -0.16;
      out.lWristY = 0.10;
      out.lWristZ = 0.05;
    }
    out.blendRate = 28;
    return out;
  }

  if (player.action === 'heal') {
    const t = Math.min(1, player.actionTimer / Math.max(0.1, player.actionDuration));
    const lift = Math.sin(Math.min(1, t * 1.2) * Math.PI);
    out.lHipX = -0.28 * lift;
    out.lKneeX = 0.55 * lift;
    out.rHipX = 0.18 * lift;
    out.rKneeX = 0.42 * lift;
    out.chestPitch = -0.2 * lift;
    out.headPitch = -0.25 * lift;
    out.lShoulderX = -1.55 * lift;
    out.lElbowX = -1.25 * lift;
    out.rShoulderX = -0.15;
    out.rElbowX = -0.45;
    out.blendRate = 18;
    return out;
  }

  // Bow Charging, Bow Release & Bow Heavy 3-Arrow Backstep
  if (player.action === 'bow_charge') {
    const draw = Math.max(0.18, Math.min(1, bowChargeRatio));
    out.chestYaw = -0.68;
    out.chestPitch = 0.04;
    out.headYaw = 0.64;
    out.lShoulderX = -1.52;
    out.lShoulderY = 0;
    out.lShoulderZ = 0.68;
    out.lElbowX = -0.05;
    out.lWristY = 0;
    out.rShoulderX = -1.36;
    out.rShoulderY = 0.22;
    out.rShoulderZ = -0.35 - 0.38 * draw;
    out.rElbowX = THREE.MathUtils.lerp(-0.92, -1.78, draw);
    out.weaponPitch = Math.PI * 0.48;
    out.weaponYaw = 0.24;
    out.blendRate = 28;
    return out;
  }

  if (player.action === 'bow_release') {
    const t = Math.min(1, player.actionTimer / Math.max(0.08, player.actionDuration));
    const snap = Math.sin(t * Math.PI);
    out.chestYaw = THREE.MathUtils.lerp(-0.68, -0.22, t);
    out.chestPitch = -0.10 * snap;
    out.headYaw = THREE.MathUtils.lerp(0.64, 0.20, t);
    out.lShoulderX = -1.52;
    out.lShoulderY = 0;
    out.lShoulderZ = 0.68;
    out.lElbowX = -0.05;
    out.rShoulderX = -1.32;
    out.rShoulderY = 0.22;
    out.rShoulderZ = -0.72;
    out.rElbowX = THREE.MathUtils.lerp(-1.78, -0.38, easeOutCubic(t));
    out.weaponPitch = Math.PI * 0.48;
    out.slashVisible = true;
    out.slashOpacity = snap * 0.62;
    out.slashRotZ = Math.PI / 2;
    out.slashScale = 0.92;
    out.blendRate = 34;
    return out;
  }

  if (player.action === 'bow_heavy_backstep') {
    const t = Math.min(1, player.actionTimer / Math.max(0.1, player.actionDuration));
    const arc = Math.sin(t * Math.PI);
    out.pelvisYOffset = 0.36 * arc;
    out.pelvisPitch = -0.14 * arc;
    out.chestYaw = -0.62;
    out.chestPitch = -0.16 * arc;
    out.headYaw = 0.56;
    out.lShoulderX = -1.52;
    out.lShoulderY = 0;
    out.lShoulderZ = 0.62;
    out.lElbowX = -0.05;
    out.rShoulderX = -1.36;
    out.rShoulderY = 0.22;
    out.rShoulderZ = -0.75;
    out.rElbowX = t < 0.35 ? -1.72 : THREE.MathUtils.lerp(-1.72, -0.34, (t - 0.35) / 0.65);
    out.weaponPitch = Math.PI * 0.48;
    out.lHipX = -0.52 * arc;
    out.lKneeX = 0.95 * arc;
    out.rHipX = 0.32 * arc;
    out.rKneeX = 0.65 * arc;
    out.slashVisible = t >= 0.25 && t <= 0.65;
    out.slashOpacity = Math.sin(((t - 0.25) / 0.4) * Math.PI) * 0.85;
    out.slashRotZ = 0.08;
    out.slashScale = 1.25;
    out.blendRate = 30;
    return out;
  }

  // Player Melee Combo, Heavy & Jumping Plunge Slam Attacks
  if (
    player.action === 'light_1' ||
    player.action === 'light_2' ||
    player.action === 'light_3' ||
    player.action === 'light_4' ||
    player.action === 'light_5' ||
    player.action === 'light_6' ||
    player.action === 'heavy' ||
    player.action === 'heavy_2' ||
    player.action === 'jump_slam'
  ) {
    const spec = getPlayerAttackSpec(weaponId, player.action, attackSpeedMult);
    const t = player.actionTimer;
    const isWindup = t < spec.windupEnd;
    const isActive = t >= spec.windupEnd && t <= spec.activeEnd;
    const w = isWindup ? easeInOutQuad(t / spec.windupEnd) : 1;
    const a = isActive
      ? easeOutCubic((t - spec.windupEnd) / Math.max(0.01, spec.activeEnd - spec.windupEnd))
      : 1;
    const rec = !isWindup && !isActive
      ? easeInOutQuad((t - spec.activeEnd) / Math.max(0.01, spec.duration - spec.activeEnd))
      : 0;

    out.blendRate = isActive ? 38 : 26;

    if (weaponId === 'spear' && player.action !== 'jump_slam') {
      // Spear moveset: alternating forward thrusts (light_1/3/5), wide sweeps (light_2/4/6), Phase-1 heavy thrust & Phase-2 airborne spin-plunge
      if (player.action === 'light_1' || player.action === 'light_3' || player.action === 'light_5') {
        const thrustScale = player.action === 'light_3' ? 1.15 : player.action === 'light_5' ? 1.08 : 1.0;
        if (isWindup) {
          out.chestYaw = -0.52 * w;
          out.chestPitch = 0.16 * w;
          out.rShoulderX = THREE.MathUtils.lerp(-0.34, 0.48, w);
          out.rShoulderZ = -0.18;
          out.rElbowX = THREE.MathUtils.lerp(-0.68, -1.52, w);
          out.weaponPitch = Math.PI * 0.52;
          out.lShoulderX = -0.92;
          out.lShoulderY = -0.42;
          out.lShoulderZ = 0.24;
          out.lElbowX = -1.05;
          out.lHipX = -0.48 * w;
          out.lKneeX = 0.86 * w;
          out.rHipX = 0.36 * w;
          out.rKneeX = 0.42 * w;
        } else if (isActive) {
          out.chestYaw = THREE.MathUtils.lerp(-0.52, 0.28, a);
          out.chestPitch = THREE.MathUtils.lerp(0.16, 0.42, a);
          out.rShoulderX = THREE.MathUtils.lerp(0.48, -1.56, a);
          out.rShoulderZ = -0.04;
          out.rElbowX = THREE.MathUtils.lerp(-1.52, -0.04, a);
          out.weaponPitch = Math.PI * 0.56;
          out.lShoulderX = THREE.MathUtils.lerp(-0.92, -1.24, a);
          out.lShoulderY = -0.18;
          out.lShoulderZ = -0.08;
          out.lElbowX = -0.35;
          out.lHipX = -0.84;
          out.lKneeX = 1.14;
          out.rHipX = 0.72;
          out.rKneeX = 0.16;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.84;
          out.slashRotY = 0;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 0.94 * thrustScale;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(0.28, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.42, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.56, -0.34, rec);
          out.rElbowX = THREE.MathUtils.lerp(-0.04, -0.68, rec);
          out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.56, Math.PI * 0.42, rec);
          out.lShoulderX = THREE.MathUtils.lerp(-1.24, -0.58, rec);
          out.lElbowX = THREE.MathUtils.lerp(-0.35, -0.78, rec);
        }
      } else if (player.action === 'light_2' || player.action === 'light_4') {
        const rev = player.action === 'light_4';
        const dir = rev ? -1 : 1;
        if (isWindup) {
          out.chestYaw = 0.78 * dir * w;
          out.chestPitch = 0.22 * w;
          out.rShoulderX = -0.78;
          out.rShoulderZ = 0.96 * dir * w;
          out.rElbowX = -0.82;
          out.weaponPitch = Math.PI * 0.48;
          out.weaponRoll = 0.42 * dir;
          out.lShoulderX = -0.95;
          out.lShoulderZ = 0.65 * dir * w;
          out.lElbowX = -0.65;
          out.lHipX = -0.45 * w;
          out.lKneeX = 0.78 * w;
        } else if (isActive) {
          out.chestYaw = THREE.MathUtils.lerp(0.78 * dir, -0.96 * dir, a);
          out.chestPitch = 0.28;
          out.rShoulderX = THREE.MathUtils.lerp(-0.78, -1.24, a);
          out.rShoulderZ = THREE.MathUtils.lerp(0.96 * dir, -1.04 * dir, a);
          out.rElbowX = -0.16;
          out.weaponPitch = Math.PI * 0.50;
          out.weaponRoll = THREE.MathUtils.lerp(0.42 * dir, -0.56 * dir, a);
          out.lShoulderX = THREE.MathUtils.lerp(-0.95, -0.72, a);
          out.lShoulderZ = THREE.MathUtils.lerp(0.65 * dir, -0.74 * dir, a);
          out.lElbowX = -0.28;
          out.lHipX = -0.66;
          out.lKneeX = 0.98;
          out.rHipX = 0.54;
          out.rKneeX = 0.22;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.90;
          out.slashRotY = THREE.MathUtils.lerp(0.95 * dir, -0.90 * dir, a);
          out.slashRotZ = 0.22 * dir;
          out.slashScale = 1.18;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(-0.96 * dir, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.28, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.24, -0.34, rec);
          out.rShoulderZ = THREE.MathUtils.lerp(-1.04 * dir, -0.20, rec);
          out.lShoulderX = THREE.MathUtils.lerp(-0.72, -0.58, rec);
        }
      } else if (player.action === 'light_6') {
        // 360° wide polearm sweep finisher
        if (isWindup) {
          out.chestYaw = -0.88 * w;
          out.chestPitch = 0.20 * w;
          out.rShoulderX = -1.16 * w;
          out.rShoulderZ = -0.92 * w;
          out.lShoulderX = -0.92 * w;
          out.lShoulderZ = 0.65 * w;
          out.lHipX = -0.48 * w;
          out.lKneeX = 0.85 * w;
        } else if (isActive) {
          out.pelvisYaw = a * Math.PI * 2;
          out.snapSpin = true;
          out.chestYaw = 0.34;
          out.chestPitch = 0.26;
          out.rShoulderX = -1.36;
          out.rShoulderZ = -0.92;
          out.rElbowX = -0.14;
          out.weaponPitch = Math.PI * 0.50;
          out.lShoulderX = -0.98;
          out.lShoulderZ = 0.72;
          out.lElbowX = -0.45;
          out.lHipX = -0.52;
          out.lKneeX = 0.88;
          out.rHipX = 0.36;
          out.rKneeX = 0.44;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.94;
          out.slashRotY = a * Math.PI * 2;
          out.slashRotZ = 0.06;
          out.slashScale = 1.24;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(0.34, 0, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.36, -0.34, rec);
          out.rShoulderZ = THREE.MathUtils.lerp(-0.92, -0.20, rec);
        }
      } else if (player.action === 'heavy') {
        // Spear Heavy Phase 1: Explosive coiled forward pierce thrust (triggers 0.5s stun + knockback on hit)
        if (isWindup) {
          out.pelvisYOffset = -0.12 * w;
          out.chestYaw = -0.64 * w;
          out.chestPitch = 0.24 * w;
          out.rShoulderX = THREE.MathUtils.lerp(-0.34, 0.58, w);
          out.rShoulderZ = -0.24;
          out.rElbowX = THREE.MathUtils.lerp(-0.68, -1.62, w);
          out.weaponPitch = Math.PI * 0.52;
          out.lShoulderX = -1.04;
          out.lShoulderY = -0.36;
          out.lElbowX = -1.16;
          out.lHipX = -0.56 * w;
          out.lKneeX = 0.96 * w;
          out.rHipX = 0.44 * w;
          out.rKneeX = 0.46 * w;
        } else if (isActive) {
          out.pelvisYOffset = -0.10;
          out.chestYaw = THREE.MathUtils.lerp(-0.64, 0.36, a);
          out.chestPitch = THREE.MathUtils.lerp(0.24, 0.48, a);
          out.rShoulderX = THREE.MathUtils.lerp(0.58, -1.64, a);
          out.rShoulderZ = -0.02;
          out.rElbowX = THREE.MathUtils.lerp(-1.62, -0.02, a);
          out.weaponPitch = Math.PI * 0.56;
          out.lShoulderX = THREE.MathUtils.lerp(-1.04, -1.38, a);
          out.lShoulderY = -0.14;
          out.lElbowX = -0.22;
          out.lHipX = -0.92;
          out.lKneeX = 1.22;
          out.rHipX = 0.82;
          out.rKneeX = 0.14;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.94;
          out.slashRotY = 0;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.22;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(0.36, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.48, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.64, -0.34, rec);
          out.rElbowX = THREE.MathUtils.lerp(-0.02, -0.68, rec);
        }
      } else {
        // Spear Heavy Phase 2 (heavy_2): Leap high into the air, spin 360°, and slam spear downward to ground/head (Slows 3s)
        if (isWindup) {
          const jumpArc = Math.sin(Math.min(1, w * 1.15) * Math.PI * 0.65);
          out.pelvisYOffset = 1.38 * jumpArc;
          out.pelvisYaw = w * Math.PI * 2;
          out.snapSpin = true;
          out.chestPitch = THREE.MathUtils.lerp(0.18, -0.36, w);
          out.rShoulderX = THREE.MathUtils.lerp(-0.6, -2.75, w);
          out.rShoulderZ = 0.12 * w;
          out.rElbowX = -0.45;
          out.lShoulderX = THREE.MathUtils.lerp(-0.6, -2.35, w);
          out.lShoulderZ = -0.14 * w;
          out.lElbowX = -0.52;
          out.weaponPitch = Math.PI * 0.72;
          out.lHipX = -0.78 * jumpArc;
          out.lKneeX = 1.28 * jumpArc;
          out.rHipX = -0.32 * jumpArc;
          out.rKneeX = 0.88 * jumpArc;
        } else if (isActive) {
          out.pelvisYOffset = THREE.MathUtils.lerp(0.88, -0.14, a);
          out.chestPitch = THREE.MathUtils.lerp(-0.36, 0.72, a);
          out.rShoulderX = THREE.MathUtils.lerp(-2.75, 0.42, a);
          out.rShoulderZ = 0.08;
          out.rElbowX = THREE.MathUtils.lerp(-0.45, -0.06, a);
          out.lShoulderX = THREE.MathUtils.lerp(-2.35, 0.28, a);
          out.lShoulderZ = -0.08;
          out.lElbowX = -0.25;
          out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.72, Math.PI * 0.90, a);
          out.lHipX = -0.84;
          out.lKneeX = 1.32;
          out.rHipX = 0.48;
          out.rKneeX = 0.74;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.98;
          out.slashRotY = 0;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.42;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.14, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.72, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(0.42, -0.34, rec);
          out.lShoulderX = THREE.MathUtils.lerp(0.28, -0.58, rec);
          out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.90, Math.PI * 0.42, rec);
        }
      }
    } else if (player.action === 'light_1') {
      // 1. Diagonal Forehand Slash (Right-to-Left downward cross cleave)
      if (isWindup) {
        out.chestYaw = -0.68 * w;
        out.chestPitch = -0.12 * w;
        out.rShoulderX = THREE.MathUtils.lerp(-0.22, -1.35, w);
        out.rShoulderZ = THREE.MathUtils.lerp(-0.18, -0.95, w);
        out.rElbowX = THREE.MathUtils.lerp(-0.52, -1.05, w);
        out.lShoulderX = -0.45;
        out.lShoulderZ = 0.45 * w + 0.15;
        out.lHipX = -0.35 * w;
        out.lKneeX = 0.65 * w;
        out.rHipX = 0.28 * w;
        out.rKneeX = 0.35 * w;
      } else if (isActive) {
        out.chestYaw = THREE.MathUtils.lerp(-0.68, 0.88, a);
        out.chestPitch = THREE.MathUtils.lerp(-0.12, 0.34, a);
        out.rShoulderX = THREE.MathUtils.lerp(-1.35, -0.55, a);
        out.rShoulderZ = THREE.MathUtils.lerp(-0.95, 1.08, a);
        out.rElbowX = THREE.MathUtils.lerp(-1.05, -0.18, a);
        out.weaponRoll = THREE.MathUtils.lerp(-0.3, 0.55, a);
        out.lShoulderX = THREE.MathUtils.lerp(-0.45, 0.35, a);
        out.lShoulderZ = 0.55;
        out.lHipX = -0.62;
        out.lKneeX = 0.92;
        out.rHipX = 0.52;
        out.rKneeX = 0.25;
        out.slashVisible = true;
        out.slashOpacity = Math.sin(a * Math.PI) * 0.85;
        out.slashRotY = THREE.MathUtils.lerp(-0.9, 0.7, a);
        out.slashRotZ = -0.48;
      } else {
        out.chestYaw = THREE.MathUtils.lerp(0.88, 0, rec);
        out.chestPitch = THREE.MathUtils.lerp(0.34, 0.06, rec);
        out.rShoulderX = THREE.MathUtils.lerp(-0.55, -0.22, rec);
        out.rShoulderZ = THREE.MathUtils.lerp(1.08, -0.18, rec);
        out.rElbowX = THREE.MathUtils.lerp(-0.18, -0.52, rec);
        out.lHipX = THREE.MathUtils.lerp(-0.62, -0.12, rec);
        out.lKneeX = THREE.MathUtils.lerp(0.92, 0.22, rec);
        out.rHipX = THREE.MathUtils.lerp(0.52, 0.12, rec);
        out.rKneeX = THREE.MathUtils.lerp(0.25, 0.22, rec);
      }
    } else if (player.action === 'light_2') {
      // 2. Rising Backhand Slash (Left-to-Right upward sweep flowing from light_1)
      if (isWindup) {
        out.chestYaw = THREE.MathUtils.lerp(0.6, 0.85, w);
        out.chestPitch = 0.25 * w;
        out.rShoulderX = THREE.MathUtils.lerp(-0.4, -0.25, w);
        out.rShoulderZ = THREE.MathUtils.lerp(0.6, 1.15, w);
        out.rElbowX = THREE.MathUtils.lerp(-0.5, -1.15, w);
        out.lShoulderX = 0.25;
        out.lShoulderZ = 0.55;
        out.rHipX = -0.38 * w;
        out.rKneeX = 0.68 * w;
        out.lHipX = 0.25 * w;
        out.lKneeX = 0.38 * w;
      } else if (isActive) {
        out.chestYaw = THREE.MathUtils.lerp(0.85, -0.82, a);
        out.chestPitch = THREE.MathUtils.lerp(0.25, -0.12, a);
        out.rShoulderX = THREE.MathUtils.lerp(-0.25, -1.95, a);
        out.rShoulderZ = THREE.MathUtils.lerp(1.15, -0.98, a);
        out.rElbowX = THREE.MathUtils.lerp(-1.15, -0.12, a);
        out.weaponRoll = THREE.MathUtils.lerp(0.45, -0.5, a);
        out.lShoulderX = -0.65;
        out.lShoulderZ = 0.45;
        out.rHipX = -0.64;
        out.rKneeX = 0.94;
        out.lHipX = 0.52;
        out.lKneeX = 0.22;
        out.slashVisible = true;
        out.slashOpacity = Math.sin(a * Math.PI) * 0.88;
        out.slashRotY = THREE.MathUtils.lerp(0.95, -0.75, a);
        out.slashRotZ = 0.48;
      } else {
        out.chestYaw = THREE.MathUtils.lerp(-0.82, 0, rec);
        out.chestPitch = THREE.MathUtils.lerp(-0.12, 0.05, rec);
        out.rShoulderX = THREE.MathUtils.lerp(-1.95, -0.22, rec);
        out.rShoulderZ = THREE.MathUtils.lerp(-0.98, -0.18, rec);
        out.rElbowX = THREE.MathUtils.lerp(-0.12, -0.52, rec);
        out.rHipX = THREE.MathUtils.lerp(-0.64, 0.12, rec);
        out.rKneeX = THREE.MathUtils.lerp(0.94, 0.22, rec);
        out.lHipX = THREE.MathUtils.lerp(0.52, -0.12, rec);
        out.lKneeX = THREE.MathUtils.lerp(0.22, 0.22, rec);
      }
    } else if (player.action === 'light_3') {
      // 3. Piercing Step-In Thrust (Coiled lunge straight forward with full arm extension)
      if (isWindup) {
        out.chestYaw = -0.45 * w;
        out.chestPitch = 0.18 * w;
        out.rShoulderX = THREE.MathUtils.lerp(-0.22, 0.42, w);
        out.rShoulderZ = -0.28;
        out.rElbowX = THREE.MathUtils.lerp(-0.52, -1.55, w);
        out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.45, Math.PI * 0.54, w);
        out.lShoulderX = -0.95;
        out.lShoulderY = 0.55;
        out.lElbowX = -1.1;
        out.lHipX = -0.45 * w;
        out.lKneeX = 0.85 * w;
        out.rHipX = 0.35 * w;
        out.rKneeX = 0.45 * w;
      } else if (isActive) {
        out.chestYaw = THREE.MathUtils.lerp(-0.45, 0.25, a);
        out.chestPitch = THREE.MathUtils.lerp(0.18, 0.46, a);
        out.rShoulderX = THREE.MathUtils.lerp(0.42, -1.62, a);
        out.rShoulderZ = -0.05;
        out.rElbowX = THREE.MathUtils.lerp(-1.55, -0.02, a);
        out.weaponPitch = Math.PI * 0.56;
        out.lShoulderX = 0.45;
        out.lShoulderZ = 0.55;
        out.lHipX = -0.82;
        out.lKneeX = 1.15;
        out.rHipX = 0.72;
        out.rKneeX = 0.15;
        out.slashVisible = true;
        out.slashOpacity = Math.sin(a * Math.PI) * 0.75;
        out.slashRotY = 0;
        out.slashRotZ = Math.PI / 2;
        out.slashScale = 0.85 + 0.35 * a;
      } else {
        out.chestYaw = THREE.MathUtils.lerp(0.25, 0, rec);
        out.chestPitch = THREE.MathUtils.lerp(0.46, 0.06, rec);
        out.rShoulderX = THREE.MathUtils.lerp(-1.62, -0.22, rec);
        out.rElbowX = THREE.MathUtils.lerp(-0.02, -0.52, rec);
        out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.56, Math.PI * 0.45, rec);
        out.lHipX = THREE.MathUtils.lerp(-0.82, -0.12, rec);
        out.lKneeX = THREE.MathUtils.lerp(1.15, 0.22, rec);
        out.rHipX = THREE.MathUtils.lerp(0.72, 0.12, rec);
        out.rKneeX = THREE.MathUtils.lerp(0.15, 0.22, rec);
      }
    } else if (player.action === 'light_4') {
      // 4. 360-Degree Spinning Whirlwind Slash Finisher
      if (isWindup) {
        out.chestYaw = -0.85 * w;
        out.chestPitch = 0.22 * w;
        out.rShoulderX = -1.25 * w;
        out.rShoulderZ = -0.95 * w;
        out.rElbowX = -0.85;
        out.lHipX = -0.45 * w;
        out.lKneeX = 0.85 * w;
        out.rHipX = -0.25 * w;
        out.rKneeX = 0.65 * w;
      } else if (isActive) {
        out.pelvisYaw = a * Math.PI * 2;
        out.snapSpin = true;
        out.chestYaw = 0.35;
        out.chestPitch = 0.28;
        out.rShoulderX = -1.48;
        out.rShoulderZ = -0.95;
        out.rElbowX = -0.12;
        out.lShoulderX = -0.95;
        out.lShoulderZ = 0.85;
        out.lElbowX = -0.85;
        out.lHipX = -0.48;
        out.lKneeX = 0.82;
        out.rHipX = 0.35;
        out.rKneeX = 0.45;
        out.slashVisible = true;
        out.slashOpacity = Math.sin(a * Math.PI) * 0.95;
        out.slashRotY = a * Math.PI * 2;
        out.slashRotZ = 0.08;
        out.slashScale = 1.15;
      } else {
        out.chestYaw = THREE.MathUtils.lerp(0.35, 0, rec);
        out.chestPitch = THREE.MathUtils.lerp(0.28, 0.06, rec);
        out.rShoulderX = THREE.MathUtils.lerp(-1.48, -0.22, rec);
        out.rShoulderZ = THREE.MathUtils.lerp(-0.95, -0.18, rec);
        out.rElbowX = THREE.MathUtils.lerp(-0.12, -0.52, rec);
      }
    } else if (player.action === 'light_5') {
      // 5. Low Sweeping Reverse Cross-Cleave (step-in low sweep)
      if (isWindup) {
        out.chestYaw = 0.72 * w;
        out.chestPitch = 0.28 * w;
        out.rShoulderX = THREE.MathUtils.lerp(-0.22, -0.55, w);
        out.rShoulderZ = THREE.MathUtils.lerp(-0.18, 1.05, w);
        out.rElbowX = -0.88;
        out.lHipX = -0.42 * w;
        out.lKneeX = 0.78 * w;
      } else if (isActive) {
        out.chestYaw = THREE.MathUtils.lerp(0.72, -1.05, a);
        out.chestPitch = 0.34;
        out.rShoulderX = THREE.MathUtils.lerp(-0.55, -1.25, a);
        out.rShoulderZ = THREE.MathUtils.lerp(1.05, -1.12, a);
        out.rElbowX = -0.14;
        out.weaponRoll = THREE.MathUtils.lerp(0.4, -0.65, a);
        out.lHipX = -0.66;
        out.lKneeX = 0.96;
        out.rHipX = 0.56;
        out.rKneeX = 0.22;
        out.slashVisible = true;
        out.slashOpacity = Math.sin(a * Math.PI) * 0.9;
        out.slashRotY = THREE.MathUtils.lerp(1.1, -0.95, a);
        out.slashRotZ = 0.28;
        out.slashScale = 1.08;
      } else {
        out.chestYaw = THREE.MathUtils.lerp(-1.05, 0, rec);
        out.chestPitch = THREE.MathUtils.lerp(0.34, 0.06, rec);
        out.rShoulderX = THREE.MathUtils.lerp(-1.25, -0.22, rec);
        out.rShoulderZ = THREE.MathUtils.lerp(-1.12, -0.18, rec);
      }
    } else if (player.action === 'light_6') {
      // 6. Leaping Overhead Crescent Finisher
      if (isWindup) {
        const hop = Math.sin(w * Math.PI * 0.7);
        out.pelvisYOffset = 0.26 * hop;
        out.chestPitch = -0.32 * w;
        out.rShoulderX = THREE.MathUtils.lerp(-0.22, -2.55, w);
        out.lShoulderX = THREE.MathUtils.lerp(-0.32, -1.95, w);
        out.rElbowX = -0.58;
        out.lHipX = -0.5 * w;
        out.lKneeX = 0.95 * w;
      } else if (isActive) {
        out.pelvisYOffset = THREE.MathUtils.lerp(0.22, -0.06, a);
        out.chestPitch = THREE.MathUtils.lerp(-0.32, 0.54, a);
        out.rShoulderX = THREE.MathUtils.lerp(-2.55, 0.42, a);
        out.lShoulderX = THREE.MathUtils.lerp(-1.95, 0.25, a);
        out.rElbowX = -0.1;
        out.lHipX = -0.78;
        out.lKneeX = 1.24;
        out.rHipX = 0.52;
        out.rKneeX = 0.52;
        out.slashVisible = true;
        out.slashOpacity = Math.sin(a * Math.PI) * 0.95;
        out.slashRotY = 0;
        out.slashRotZ = Math.PI / 2;
        out.slashScale = 1.26;
      } else {
        out.chestPitch = THREE.MathUtils.lerp(0.54, 0.06, rec);
        out.rShoulderX = THREE.MathUtils.lerp(0.42, -0.22, rec);
        out.lShoulderX = THREE.MathUtils.lerp(0.25, -0.32, rec);
      }
    } else if (player.action === 'heavy_2') {
      // 7. Heavy Follow-up: 360-Degree Wide Spinning Cleave
      if (isWindup) {
        out.chestYaw = -1.05 * w;
        out.chestPitch = 0.18 * w;
        out.rShoulderX = -1.1 * w;
        out.rShoulderZ = -1.15 * w;
        out.rElbowX = -0.68;
        out.lShoulderX = -0.75 * w;
        out.lShoulderZ = 0.72 * w;
        out.lHipX = -0.45 * w;
        out.lKneeX = 0.85 * w;
      } else if (isActive) {
        out.pelvisYaw = a * Math.PI * 2;
        out.snapSpin = true;
        out.chestYaw = 0.42;
        out.chestPitch = 0.3;
        out.rShoulderX = -1.42;
        out.rShoulderZ = -1.02;
        out.rElbowX = -0.06;
        out.lShoulderX = -1.05;
        out.lShoulderZ = 0.85;
        out.lHipX = -0.58;
        out.lKneeX = 0.92;
        out.rHipX = 0.42;
        out.rKneeX = 0.48;
        out.slashVisible = true;
        out.slashOpacity = Math.sin(a * Math.PI) * 0.98;
        out.slashRotY = a * Math.PI * 2;
        out.slashRotZ = -0.14;
        out.slashScale = 1.35;
      } else {
        out.chestYaw = THREE.MathUtils.lerp(0.42, 0, rec);
        out.chestPitch = THREE.MathUtils.lerp(0.3, 0.06, rec);
        out.rShoulderX = THREE.MathUtils.lerp(-1.42, -0.22, rec);
        out.rShoulderZ = THREE.MathUtils.lerp(-1.02, -0.18, rec);
      }
    } else if (player.action === 'jump_slam') {
      // 9. Jumping Overhead Plunging Cleave ("nhảy chém từ trên xuống")
      if (isWindup) {
        out.chestPitch = THREE.MathUtils.lerp(0.14, -0.36, w);
        out.headPitch = -0.18 * w;
        out.rShoulderX = THREE.MathUtils.lerp(-0.65, -2.75, w);
        out.rShoulderZ = 0.14 * w;
        out.rElbowX = THREE.MathUtils.lerp(-0.82, -0.42, w);
        out.lShoulderX = THREE.MathUtils.lerp(-0.55, -2.15, w);
        out.lShoulderZ = -0.16 * w;
        out.lElbowX = -0.75;
        out.lHipX = -0.68;
        out.lKneeX = 1.15;
        out.rHipX = -0.25;
        out.rKneeX = 0.78;
      } else if (isActive) {
        out.chestPitch = THREE.MathUtils.lerp(-0.36, 0.62, a);
        out.rShoulderX = THREE.MathUtils.lerp(-2.75, 0.52, a);
        out.rShoulderZ = 0.12;
        out.rElbowX = THREE.MathUtils.lerp(-0.42, -0.08, a);
        out.lShoulderX = THREE.MathUtils.lerp(-2.15, 0.35, a);
        out.lElbowX = -0.65;
        out.lHipX = -0.82;
        out.lKneeX = 1.28;
        out.rHipX = 0.42;
        out.rKneeX = 0.72;
        out.slashVisible = true;
        out.slashOpacity = Math.sin(a * Math.PI) * 0.96;
        out.slashRotY = 0;
        out.slashRotZ = Math.PI / 2;
        out.slashScale = 1.32;
      } else {
        out.chestPitch = THREE.MathUtils.lerp(0.62, 0.06, rec);
        out.rShoulderX = THREE.MathUtils.lerp(0.52, -0.22, rec);
        out.rElbowX = THREE.MathUtils.lerp(-0.08, -0.52, rec);
        out.lShoulderX = THREE.MathUtils.lerp(0.35, -0.32, rec);
        out.lHipX = THREE.MathUtils.lerp(-0.82, -0.12, rec);
        out.lKneeX = THREE.MathUtils.lerp(1.28, 0.22, rec);
        out.rHipX = THREE.MathUtils.lerp(0.42, 0.12, rec);
        out.rKneeX = THREE.MathUtils.lerp(0.72, 0.22, rec);
      }
    } else if (player.action === 'heavy') {
      if (weaponId === 'sword') {
        // Kiếm Heavy: Quay người 360° chém ngang về phía trước, người hơi bị khuỵa xuống
        if (isWindup) {
          out.pelvisYOffset = -0.18 * w;
          out.chestYaw = -0.95 * w;
          out.chestPitch = 0.24 * w;
          out.rShoulderX = THREE.MathUtils.lerp(-0.22, -0.88, w);
          out.rShoulderZ = THREE.MathUtils.lerp(-0.18, -1.14, w);
          out.rElbowX = THREE.MathUtils.lerp(-0.52, -0.84, w);
          out.weaponRoll = 0.35 * w;
          out.lShoulderX = -0.62 * w;
          out.lShoulderZ = 0.58 * w;
          out.lHipX = -0.52 * w;
          out.lKneeX = 0.92 * w;
          out.rHipX = -0.44 * w;
          out.rKneeX = 0.86 * w;
        } else if (isActive) {
          out.pelvisYOffset = -0.16;
          out.pelvisYaw = a * Math.PI * 2;
          out.snapSpin = true;
          out.chestYaw = 0.42;
          out.chestPitch = 0.26;
          out.rShoulderX = -1.24;
          out.rShoulderZ = -0.98;
          out.rElbowX = -0.12;
          out.weaponRoll = Math.PI * 0.44;
          out.lShoulderX = -0.78;
          out.lShoulderZ = 0.85;
          out.lElbowX = -0.75;
          out.lHipX = -0.54;
          out.lKneeX = 0.96;
          out.rHipX = -0.42;
          out.rKneeX = 0.88;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.96;
          out.slashRotY = a * Math.PI * 2;
          out.slashRotZ = 0.04;
          out.slashScale = 1.32;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.16, 0, rec);
          out.chestYaw = THREE.MathUtils.lerp(0.42, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.26, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.24, -0.22, rec);
          out.rShoulderZ = THREE.MathUtils.lerp(-0.98, -0.18, rec);
          out.lHipX = THREE.MathUtils.lerp(-0.54, -0.12, rec);
          out.lKneeX = THREE.MathUtils.lerp(0.96, 0.22, rec);
          out.rHipX = THREE.MathUtils.lerp(-0.42, 0.12, rec);
          out.rKneeX = THREE.MathUtils.lerp(0.88, 0.22, rec);
        }
      } else if (weaponId === 'dual_blades') {
        // Song Đao Heavy: Lao tới và chém hình dấu X lớn bằng cả hai thanh
        if (isWindup) {
          out.pelvisYOffset = -0.12 * w;
          out.chestPitch = 0.34 * w;
          out.rShoulderX = THREE.MathUtils.lerp(-0.22, -1.68, w);
          out.rShoulderZ = THREE.MathUtils.lerp(-0.30, -0.98, w);
          out.rElbowX = -0.52;
          out.lShoulderX = THREE.MathUtils.lerp(-0.24, -1.68, w);
          out.lShoulderZ = THREE.MathUtils.lerp(0.30, 0.98, w);
          out.lElbowX = -0.52;
          out.lHipX = -0.48 * w;
          out.lKneeX = 0.86 * w;
          out.rHipX = 0.36 * w;
          out.rKneeX = 0.42 * w;
        } else if (isActive) {
          out.pelvisYOffset = -0.08;
          out.chestPitch = 0.44;
          out.rShoulderX = THREE.MathUtils.lerp(-1.68, -0.34, a);
          out.rShoulderZ = THREE.MathUtils.lerp(-0.98, 1.06, a);
          out.rElbowX = -0.10;
          out.weaponRoll = THREE.MathUtils.lerp(-0.35, 0.55, a);
          out.lShoulderX = THREE.MathUtils.lerp(-1.68, -0.34, a);
          out.lShoulderZ = THREE.MathUtils.lerp(0.98, -1.06, a);
          out.lElbowX = -0.10;
          out.lWristZ = THREE.MathUtils.lerp(0.35, -0.55, a);
          out.lHipX = -0.78;
          out.lKneeX = 1.18;
          out.rHipX = 0.68;
          out.rKneeX = 0.16;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.98;
          out.slashRotY = THREE.MathUtils.lerp(-0.65, 0.45, a);
          out.slashRotZ = -0.72;
          out.slashScale = 1.48;
          out.slash2Visible = true;
          out.slash2Opacity = Math.sin(a * Math.PI) * 0.98;
          out.slash2RotY = THREE.MathUtils.lerp(0.65, -0.45, a);
          out.slash2RotZ = 0.72;
          out.slash2Scale = 1.48;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.08, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.44, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-0.34, -0.22, rec);
          out.rShoulderZ = THREE.MathUtils.lerp(1.06, -0.30, rec);
          out.lShoulderX = THREE.MathUtils.lerp(-0.34, -0.24, rec);
          out.lShoulderZ = THREE.MathUtils.lerp(-1.06, 0.30, rec);
        }
      } else if (weaponId === 'greathammer') {
        // Búa Trảm Heavy: Đập xuống nhưng animation riêng biệt nặng nề và có lực hơn hẳn
        if (isWindup) {
          out.pelvisYOffset = -0.10 * w;
          out.chestPitch = THREE.MathUtils.lerp(0.06, -0.44, w);
          out.chestYaw = -0.24 * w;
          out.rShoulderX = THREE.MathUtils.lerp(-0.48, -2.96, w);
          out.rShoulderZ = -0.18 * w;
          out.rElbowX = THREE.MathUtils.lerp(-0.82, -0.72, w);
          out.lShoulderX = THREE.MathUtils.lerp(-0.38, -2.36, w);
          out.lShoulderZ = -0.42 * w;
          out.lElbowX = THREE.MathUtils.lerp(-0.68, -0.94, w);
          out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.62, Math.PI * 0.42, w);
          out.lHipX = -0.52 * w;
          out.lKneeX = 0.96 * w;
          out.rHipX = 0.34 * w;
          out.rKneeX = 0.62 * w;
        } else if (isActive) {
          out.pelvisYOffset = -0.14;
          out.chestPitch = THREE.MathUtils.lerp(-0.44, 0.78, a);
          out.chestYaw = THREE.MathUtils.lerp(-0.24, 0.12, a);
          out.rShoulderX = THREE.MathUtils.lerp(-2.96, 0.68, a);
          out.rShoulderZ = 0.08;
          out.rElbowX = THREE.MathUtils.lerp(-0.72, -0.06, a);
          out.lShoulderX = THREE.MathUtils.lerp(-2.36, 0.56, a);
          out.lShoulderZ = -0.18;
          out.lElbowX = THREE.MathUtils.lerp(-0.94, -0.18, a);
          out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.42, Math.PI * 0.74, a);
          out.lHipX = -0.84;
          out.lKneeX = 1.32;
          out.rHipX = 0.54;
          out.rKneeX = 0.92;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.98;
          out.slashRotY = 0;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.44;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.14, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.78, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(0.68, -0.48, rec);
          out.lShoulderX = THREE.MathUtils.lerp(0.56, -0.38, rec);
          out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.74, Math.PI * 0.62, rec);
        }
      } else if (weaponId === 'dagger') {
        // Dao Găm Heavy: Chém lướt qua kẻ địch cực nhanh ở tư thế thấp
        if (isWindup) {
          out.pelvisYOffset = -0.22 * w;
          out.chestPitch = 0.52 * w;
          out.chestYaw = -0.68 * w;
          out.rShoulderX = THREE.MathUtils.lerp(-0.34, 0.56, w);
          out.rShoulderZ = -0.84 * w;
          out.rElbowX = -0.92;
          out.lShoulderX = 0.48 * w;
          out.lShoulderZ = 0.52 * w;
          out.lHipX = -0.64 * w;
          out.lKneeX = 1.12 * w;
          out.rHipX = 0.48 * w;
          out.rKneeX = 0.46 * w;
        } else if (isActive) {
          out.pelvisYOffset = -0.18;
          out.chestPitch = 0.58;
          out.chestYaw = THREE.MathUtils.lerp(-0.68, 0.88, a);
          out.rShoulderX = THREE.MathUtils.lerp(0.56, -0.78, a);
          out.rShoulderZ = THREE.MathUtils.lerp(-0.84, 1.06, a);
          out.rElbowX = -0.14;
          out.weaponRoll = THREE.MathUtils.lerp(-0.45, 0.55, a);
          out.lShoulderX = 0.68;
          out.lShoulderZ = 0.62;
          out.lHipX = -0.88;
          out.lKneeX = 1.26;
          out.rHipX = 0.78;
          out.rKneeX = 0.14;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.94;
          out.slashRotY = THREE.MathUtils.lerp(-0.85, 0.85, a);
          out.slashRotZ = -0.32;
          out.slashScale = 1.12;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.18, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.58, 0.10, rec);
          out.chestYaw = THREE.MathUtils.lerp(0.88, 0, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-0.78, -0.34, rec);
          out.rShoulderZ = THREE.MathUtils.lerp(1.06, -0.26, rec);
        }
      } else {
        // Fallback Heavy Attack
        if (isWindup) {
          const leap = Math.sin(Math.max(0, (w - 0.35) / 0.65) * Math.PI * 0.65);
          out.pelvisYOffset = 0.28 * leap;
          out.chestPitch = -0.34 * w;
          out.rShoulderX = THREE.MathUtils.lerp(-0.22, -2.65, w);
          out.rShoulderZ = 0.15 * w;
          out.rElbowX = THREE.MathUtils.lerp(-0.52, -0.65, w);
          out.lShoulderX = THREE.MathUtils.lerp(-0.32, -2.05, w);
          out.lShoulderZ = -0.18 * w;
          out.lElbowX = -0.85;
          out.lHipX = -0.55 * w;
          out.lKneeX = 1.05 * w;
          out.rHipX = -0.35 * w;
          out.rKneeX = 0.85 * w;
        } else if (isActive) {
          out.pelvisYOffset = THREE.MathUtils.lerp(0.24, -0.05, a);
          out.chestPitch = THREE.MathUtils.lerp(-0.34, 0.56, a);
          out.rShoulderX = THREE.MathUtils.lerp(-2.65, 0.45, a);
          out.rShoulderZ = 0.15;
          out.rElbowX = THREE.MathUtils.lerp(-0.65, -0.12, a);
          out.lShoulderX = THREE.MathUtils.lerp(-2.05, 0.25, a);
          out.lElbowX = -0.75;
          out.lHipX = -0.78;
          out.lKneeX = 1.25;
          out.rHipX = 0.45;
          out.rKneeX = 0.65;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.95;
          out.slashRotY = 0;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.22;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.56, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(0.45, -0.22, rec);
          out.rElbowX = THREE.MathUtils.lerp(-0.12, -0.52, rec);
          out.lShoulderX = THREE.MathUtils.lerp(0.25, -0.32, rec);
          out.lHipX = THREE.MathUtils.lerp(-0.78, -0.12, rec);
          out.lKneeX = THREE.MathUtils.lerp(1.25, 0.22, rec);
          out.rHipX = THREE.MathUtils.lerp(0.45, 0.12, rec);
          out.rKneeX = THREE.MathUtils.lerp(0.65, 0.22, rec);
        }
      }
    }

    // Dual Blades off-hand synergy: left blade joins light/jump combo arcs (heavy uses dedicated X-slash above)
    if (weaponId === 'dual_blades' && player.action !== 'heavy') {
      if (isWindup) {
        out.lShoulderX = -1.15 * w;
        out.lShoulderZ = 0.85 * w;
        out.lElbowX = -0.78;
      } else if (isActive) {
        out.lShoulderX = THREE.MathUtils.lerp(-1.15, -0.45, a);
        out.lShoulderZ = THREE.MathUtils.lerp(0.85, -0.82, a);
        out.lElbowX = -0.18;
      }
    } else if (weaponId === 'dagger' && player.action !== 'heavy') {
      out.slashScale *= 0.65;
    }
  }

  return out;
}

export function computeEnemyPose(
  e: EnemyState,
  speed: number,
  walkPhase: number,
  elapsedSec: number,
  out: JointPose,
  localForward = speed,
  localRight = 0,
): JointPose {
  resetPose(out);

  const moving = speed > 0.25;
  const stride = moving ? Math.sin(walkPhase) : 0;
  const strideCos = moving ? Math.cos(walkPhase) : 0;
  const moveAmp = moving ? Math.min(1, speed / 3.8) : 0;
  const fwdFactor = moving
    ? THREE.MathUtils.clamp(localForward / Math.max(0.001, speed), -1, 1)
    : 1;
  const rightFactor = moving
    ? THREE.MathUtils.clamp(localRight / Math.max(0.001, speed), -1, 1)
    : 0;
  const breath = Math.sin(elapsedSec * 2.1) * 0.03;

  // Archetype-specific & Boss-specific 15-joint locomotion gaits
  if (e.archetype === 'hollow') {
    // Ragged asymmetrical undead shamble: dragging left leg, crooked neck & limp wrist
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.44,
      0.07,
      0.26,
      0.52,
      0.18,
      0.85,
      0.16,
      0.11,
      0.18,
      0.12,
      0.032,
      0.75,
    );
    out.chestPitch = 0.26 + breath * 1.2 + Math.sin(walkPhase) * 0.05 * moveAmp;
    out.chestRoll += 0.09;
    out.headPitch = -0.16 + Math.sin(elapsedSec * 2.8) * 0.05;
    out.headYaw = -out.chestYaw * 0.4 + Math.sin(elapsedSec * 1.4) * 0.08;
    out.headRoll = 0.21 + Math.sin(elapsedSec * 2.3) * 0.07;
    out.rShoulderX = -0.22 + stride * 0.42 * moveAmp;
    out.rShoulderY = 0.08;
    out.rShoulderZ = -0.24;
    out.rElbowX = -0.52 - Math.max(0, -stride) * 0.24 * moveAmp;
    out.rElbowY = -0.14;
    out.weaponPitch = Math.PI * 0.58 + strideCos * 0.16 * moveAmp;
    out.weaponYaw = 0.12 - stride * 0.12 * moveAmp;
    out.weaponRoll = 0.22;
    out.lShoulderX = -0.44 - stride * 0.34 * moveAmp;
    out.lShoulderY = -0.10;
    out.lShoulderZ = 0.26;
    out.lElbowX = -0.78 - strideCos * 0.14 * moveAmp;
    out.lElbowY = 0.18;
    out.lWristX = -0.42 + strideCos * 0.18 * moveAmp;
    out.lWristY = 0.16;
    out.lWristZ = -0.14;
  } else if (e.archetype === 'ash_hound' || e.archetype === 'moss_stalker') {
    // Low crouched feral predator stalk/prowl with coiled knees & claw reach
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.66,
      0.10,
      0.46,
      1.06,
      0.34,
      1.15,
      0.24,
      0.08,
      0.26,
      0.10,
      0.048,
    );
    out.pelvisYOffset -= 0.18;
    out.chestPitch = 0.62 + breath + Math.cos(walkPhase * 2) * 0.04 * moveAmp;
    out.headPitch = -0.44 + Math.sin(walkPhase * 2) * 0.04 * moveAmp;
    out.headYaw = -out.chestYaw * 0.65;
    out.headRoll = stride * 0.11 * moveAmp + Math.sin(elapsedSec * 2.5) * 0.05;
    out.rShoulderX = -0.62 + stride * 0.56 * moveAmp;
    out.rShoulderY = -0.12;
    out.rShoulderZ = -0.26;
    out.rElbowX = -0.78 - Math.max(0, -stride) * 0.32 * moveAmp;
    out.rElbowY = -0.22;
    out.weaponPitch = Math.PI * 0.50 + strideCos * 0.22 * moveAmp;
    out.weaponYaw = -0.12;
    out.weaponRoll = -0.10 + stride * 0.15 * moveAmp;
    out.lShoulderX = -0.62 - stride * 0.56 * moveAmp;
    out.lShoulderY = 0.12;
    out.lShoulderZ = 0.26;
    out.lElbowX = -0.78 - Math.max(0, stride) * 0.32 * moveAmp;
    out.lElbowY = 0.22;
    out.lWristX = -0.34 - strideCos * 0.24 * moveAmp;
    out.lWristY = -0.12;
    out.lWristZ = 0.14;
  } else if (
    e.archetype === 'forest_archer' ||
    e.archetype === 'miniboss_thorn_ranger'
  ) {
    // Nimble sideways hunter glide & cross-step strafe with stabilized bow arm
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.50,
      0.06,
      0.24,
      0.86,
      0.20,
      1.1,
      0.16,
      0.05,
      0.12,
      0.07,
      0.028,
    );
    out.pelvisYaw += 0.22;
    out.chestPitch = 0.11 + breath;
    out.chestYaw += 0.48;
    out.headPitch = -0.05;
    out.headYaw = -0.48 - out.chestYaw * 0.25;
    out.headRoll = -0.05 - out.chestRoll * 0.45;
    out.lShoulderX = -0.96 + strideCos * 0.04 * moveAmp;
    out.lShoulderY = 0.44;
    out.lShoulderZ = 0.10;
    out.lElbowX = -0.44;
    out.lElbowY = 0.12;
    out.lWristX = -0.06;
    out.lWristY = -0.18;
    out.lWristZ = 0.08;
    out.rShoulderX = -0.44 + stride * 0.22 * moveAmp;
    out.rShoulderY = -0.10;
    out.rShoulderZ = -0.22;
    out.rElbowX = -0.88 - strideCos * 0.12 * moveAmp;
    out.rElbowY = -0.16;
    out.weaponPitch = Math.PI * 0.44;
    out.weaponYaw = -0.18;
    out.weaponRoll = -0.12;
  } else if (
    e.archetype === 'frost_stalker' ||
    e.archetype === 'miniboss_frost_duelist'
  ) {
    // Sleek coiled dual-blade assassin prowl with figure-8 wrist flourishes
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.58,
      0.06,
      0.28,
      0.92,
      0.24,
      1.15,
      0.22,
      0.07,
      0.28,
      0.10,
      0.032,
    );
    out.chestPitch = 0.22 + breath;
    out.chestYaw -= 0.18;
    out.headPitch = -0.12;
    out.headYaw = 0.18 - out.chestYaw * 0.55;
    out.headRoll = -0.06 - out.chestRoll * 0.5;
    out.rShoulderX = -0.46 + stride * 0.40 * moveAmp;
    out.rShoulderY = 0.14;
    out.rShoulderZ = -0.34;
    out.rElbowX = -0.86 - Math.max(0, -stride) * 0.24 * moveAmp;
    out.rElbowY = -0.24 + stride * 0.18 * moveAmp;
    out.weaponPitch = Math.PI * 0.54 + strideCos * 0.20 * moveAmp;
    out.weaponYaw = -0.22 + stride * 0.22 * moveAmp;
    out.weaponRoll = -0.26 + strideCos * 0.16 * moveAmp;
    out.lShoulderX = -0.52 - stride * 0.40 * moveAmp;
    out.lShoulderY = -0.14;
    out.lShoulderZ = 0.34;
    out.lElbowX = -0.92 - Math.max(0, stride) * 0.24 * moveAmp;
    out.lElbowY = 0.24 - stride * 0.18 * moveAmp;
    out.lWristX = -0.24 + strideCos * 0.22 * moveAmp;
    out.lWristY = -0.20 - stride * 0.24 * moveAmp;
    out.lWristZ = 0.26;
  } else if (
    e.archetype === 'bone_lancer' ||
    e.archetype === 'miniboss_void_paladin' ||
    e.archetype === 'sentinel' ||
    e.archetype === 'miniboss_iron_warden' ||
    e.archetype === 'miniboss_bog_warden'
  ) {
    // Disciplined heavy armored phalanx / spear-shield march
    const isLancer =
      e.archetype === 'bone_lancer' || e.archetype === 'miniboss_void_paladin';
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.42,
      0.11,
      0.24,
      0.56,
      0.18,
      0.92,
      0.10,
      0.06,
      0.10,
      0.07,
      0.026,
    );
    out.chestPitch = 0.09 + breath * 0.6;
    out.headPitch = -0.04;
    out.headYaw = -out.chestYaw * 0.6;
    out.headRoll = -out.chestRoll * 0.5;
    out.rShoulderX = (isLancer ? -0.44 : -0.34) + stride * 0.24 * moveAmp;
    out.rShoulderY = 0.08;
    out.rShoulderZ = -0.22;
    out.rElbowX = (isLancer ? -0.68 : -0.56) - strideCos * 0.12 * moveAmp;
    out.rElbowY = -0.12;
    out.weaponPitch = Math.PI * (isLancer ? 0.52 : 0.48) + strideCos * 0.10 * moveAmp;
    out.weaponYaw = -0.10;
    out.weaponRoll = 0.08;
    if (e.shieldRaised) {
      // Match player's flat, upright forward shield guard directly protecting chest/front
      if (!moving) {
        out.lHipX = -0.34;
        out.lHipZ = 0.08;
        out.lKneeX = 0.64;
        out.lAnkleX = -0.30;
        out.rHipX = 0.24;
        out.rHipZ = -0.08;
        out.rKneeX = 0.36;
        out.rAnkleX = -0.34;
        out.chestPitch = 0.04;
        out.chestYaw = 0;
        out.chestRoll = 0;
        out.rShoulderX = -0.35;
        out.rShoulderZ = -0.35;
        out.rElbowX = -1.15;
      } else {
        out.chestPitch = 0.06 + Math.max(0, fwdFactor) * 0.04 + breath * 0.5;
        out.chestYaw = 0;
        out.headPitch = -0.05;
        out.rShoulderX = -0.34 + stride * 0.16 * moveAmp;
        out.rShoulderY = 0.08;
        out.rShoulderZ = -0.36;
        out.rElbowX = -1.12 - strideCos * 0.10 * moveAmp;
        out.rElbowY = -0.12;
        out.weaponPitch = Math.PI * (isLancer ? 0.48 : 0.44) + strideCos * 0.08 * moveAmp;
      }
      out.lShoulderX = 0;
      out.lShoulderY = -1.92;
      out.lShoulderZ = 1.35;
      out.lElbowX = 0;
      out.lElbowY = 0.35;
      out.lElbowZ = -1.35 + out.chestPitch;
      out.lWristX = -0.16;
      out.lWristY = 0.10;
      out.lWristZ = 0.05;
    } else {
      out.lShoulderX = -0.36 - stride * 0.24 * moveAmp;
      out.lShoulderZ = 0.24;
      out.lElbowX = -0.64 - strideCos * 0.10 * moveAmp;
      out.lWristX = -0.14 + strideCos * 0.10 * moveAmp;
      out.lWristZ = 0.10;
    }
  } else if (
    e.archetype === 'pyromancer' ||
    e.archetype === 'miniboss_cinder_witch' ||
    e.archetype === 'miniboss_mire_hag'
  ) {
    // Eerie levitating ember-glide: elevated hover, trailing feet & beckoning mystic wrists
    const hover = Math.sin(elapsedSec * 3.0);
    out.pelvisYOffset = 0.14 + hover * 0.065;
    out.pelvisPitch = 0.08 * moveAmp;
    out.pelvisYaw = Math.sin(elapsedSec * 1.5) * 0.10 + rightFactor * 0.15 * moveAmp;
    out.pelvisRoll = -rightFactor * 0.14 * moveAmp + Math.cos(elapsedSec * 1.6) * 0.04;
    out.chestPitch = 0.05 + breath + 0.10 * fwdFactor * moveAmp;
    out.chestYaw = -out.pelvisYaw * 0.6;
    out.chestRoll = -out.pelvisRoll * 0.45;
    out.headPitch = -0.06 + hover * 0.04;
    out.headYaw = Math.sin(elapsedSec * 1.2) * 0.08;
    out.headRoll = Math.sin(elapsedSec * 2.1) * 0.11;

    out.lHipX = 0.18 + stride * 0.20 * moveAmp;
    out.lHipZ = 0.06 + rightFactor * 0.08 * moveAmp;
    out.lKneeX = 0.28 + Math.max(0, -strideCos) * 0.22 * moveAmp;
    out.lAnkleX = 0.36; // Pointed hovering toes
    out.rHipX = 0.22 - stride * 0.20 * moveAmp;
    out.rHipZ = -0.06 + rightFactor * 0.08 * moveAmp;
    out.rKneeX = 0.34 + Math.max(0, strideCos) * 0.22 * moveAmp;
    out.rAnkleX = 0.36;

    out.rShoulderX = -0.66 + stride * 0.18 * moveAmp + hover * 0.06;
    out.rShoulderY = 0.14;
    out.rShoulderZ = -0.22;
    out.rElbowX = -0.62 - hover * 0.10;
    out.rElbowY = -0.18;
    out.weaponPitch = Math.PI * 0.44 + hover * 0.08;
    out.weaponYaw = Math.sin(elapsedSec * 2.2) * 0.14;
    out.lShoulderX = -0.58 - hover * 0.08;
    out.lShoulderY = -0.20;
    out.lShoulderZ = 0.28;
    out.lElbowX = -0.96 + Math.sin(elapsedSec * 2.6) * 0.12;
    out.lElbowY = 0.24;
    out.lWristX = -0.30 + Math.sin(elapsedSec * 3.4) * 0.20;
    out.lWristY = Math.cos(elapsedSec * 2.8) * 0.22;
    out.lWristZ = 0.18;
  } else if (
    e.archetype === 'ember_brute' ||
    e.archetype === 'miniboss_magma_colossus' ||
    e.archetype === 'miniboss_ancient_treant'
  ) {
    // Heavy wide hulking waddle-stomp with ground-dragging club/mace inertia
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.40,
      0.16,
      0.28,
      0.54,
      0.24,
      0.88,
      0.16,
      0.13,
      0.20,
      0.15,
      0.042,
    );
    out.chestPitch = 0.16 + breath * 0.7;
    out.headPitch = -0.04;
    out.headYaw = -out.chestYaw * 0.5;
    out.headRoll = strideCos * 0.08 * moveAmp;
    out.rShoulderX = -0.28 + stride * 0.26 * moveAmp;
    out.rShoulderY = 0.10;
    out.rShoulderZ = -0.36;
    out.rElbowX = -0.38 - strideCos * 0.12 * moveAmp;
    out.rElbowY = -0.16;
    out.weaponPitch = Math.PI * 0.62 + strideCos * 0.14 * moveAmp;
    out.weaponYaw = -0.16;
    out.weaponRoll = 0.20;
    out.lShoulderX = -0.34 - stride * 0.28 * moveAmp;
    out.lShoulderY = -0.10;
    out.lShoulderZ = 0.36;
    out.lElbowX = -0.46 - Math.max(0, stride) * 0.18 * moveAmp;
    out.lElbowY = 0.16;
    out.lWristX = -0.32 + strideCos * 0.16 * moveAmp;
    out.lWristZ = -0.18;
  } else if (e.archetype === 'miniboss_crimson_reaper') {
    // Sweeping wraith blood-scythe glide
    const floatWave = Math.sin(elapsedSec * 2.5);
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.48,
      0.07,
      0.24,
      0.66,
      0.16,
      0.95,
      0.18,
      0.07,
      0.22,
      0.09,
      0.025,
    );
    out.pelvisYOffset += 0.06 + floatWave * 0.04;
    out.chestPitch = 0.14 + breath;
    out.headPitch = -0.08;
    out.headRoll = -0.08 + floatWave * 0.06;
    out.rShoulderX = -0.36 + stride * 0.28 * moveAmp;
    out.rShoulderZ = -0.30;
    out.rElbowX = -0.52;
    out.rElbowY = -0.22 + stride * 0.14 * moveAmp;
    out.weaponPitch = Math.PI * 0.56 + strideCos * 0.14 * moveAmp;
    out.weaponYaw = -0.28;
    out.weaponRoll = 0.24;
    out.lShoulderX = -0.46 - stride * 0.28 * moveAmp;
    out.lShoulderZ = 0.30;
    out.lElbowX = -0.72;
    out.lWristX = -0.36 + floatWave * 0.18;
    out.lWristY = 0.22;
    out.lWristZ = 0.22;
  } else if (e.archetype === 'boss_malakor') {
    // MAIN BOSS 1 — Malakor: Imperious Dark Knight Greatsword Colossus March
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.46,
      0.11,
      0.22,
      0.66,
      0.22,
      1.0,
      0.22,
      0.09,
      0.26,
      0.11,
      0.044,
    );
    out.chestPitch = 0.08 + breath * 0.8 + 0.06 * moveAmp;
    out.headPitch = 0.04;
    out.headYaw = -out.chestYaw * 0.72;
    out.headRoll = -out.chestRoll * 0.55;
    // Greatsword swept heroically low-right with commanding wrist drag
    out.rShoulderX = -0.18 + stride * 0.26 * moveAmp;
    out.rShoulderY = -0.10;
    out.rShoulderZ = -0.34;
    out.rElbowX = -0.32 - Math.max(0, -stride) * 0.18 * moveAmp;
    out.rElbowY = -0.24;
    out.weaponPitch = Math.PI * 0.57 + strideCos * 0.15 * moveAmp;
    out.weaponYaw = -0.26 - stride * 0.12 * moveAmp;
    out.weaponRoll = 0.20;
    // Armored left gauntlet poised forward-across torso as heavy counterweight
    out.lShoulderX = -0.34 - stride * 0.30 * moveAmp;
    out.lShoulderY = -0.14;
    out.lShoulderZ = 0.26;
    out.lElbowX = -0.68 - Math.max(0, stride) * 0.22 * moveAmp;
    out.lElbowY = 0.18;
    out.lWristX = -0.26 + strideCos * 0.14 * moveAmp;
    out.lWristY = 0.16;
    out.lWristZ = 0.20;
  } else if (e.archetype === 'boss_veldris') {
    // MAIN BOSS 2 — Veldris: Aristocratic Frost Queen Blade-Dance Glide
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.56,
      0.04,
      0.18,
      0.92,
      0.16,
      1.18,
      0.20,
      0.06,
      0.24,
      0.09,
      0.026,
    );
    out.pelvisYOffset += 0.04 + Math.sin(elapsedSec * 2.4) * 0.03;
    out.chestPitch = 0.05 + breath * 0.7;
    out.headPitch = -0.06;
    out.headYaw = -out.chestYaw * 0.78;
    out.headRoll = -0.10 + stride * 0.07 * moveAmp;
    // Glaive poised gracefully outward; offhand frost blade trailing with flowing wrist arcs
    out.rShoulderX = -0.34 + stride * 0.32 * moveAmp;
    out.rShoulderY = 0.16;
    out.rShoulderZ = -0.32;
    out.rElbowX = -0.58 - strideCos * 0.16 * moveAmp;
    out.rElbowY = -0.20 + stride * 0.24 * moveAmp;
    out.weaponPitch = Math.PI * 0.48 + strideCos * 0.18 * moveAmp;
    out.weaponYaw = -0.18 + strideCos * 0.22 * moveAmp;
    out.weaponRoll = -0.26 + stride * 0.20 * moveAmp;
    out.lShoulderX = -0.44 - stride * 0.34 * moveAmp;
    out.lShoulderY = -0.18;
    out.lShoulderZ = 0.34;
    out.lElbowX = -0.74 + strideCos * 0.14 * moveAmp;
    out.lElbowY = 0.22 - stride * 0.22 * moveAmp;
    out.lWristX = -0.24 + stride * 0.22 * moveAmp;
    out.lWristY = -0.22 - strideCos * 0.28 * moveAmp;
    out.lWristZ = 0.28;
  } else if (e.archetype === 'boss_kaelgor') {
    // MAIN BOSS 3 — Kaelgor: Molten Forge Titan Earth-Shaker Heavy Stomp
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.40,
      0.17,
      0.30,
      0.56,
      0.26,
      0.90,
      0.18,
      0.14,
      0.22,
      0.16,
      0.054,
    );
    out.pelvisYOffset -= 0.04 * moveAmp;
    out.chestPitch = 0.18 + breath * 0.7;
    out.headPitch = 0.10;
    out.headYaw = -out.chestYaw * 0.55;
    out.headRoll = stride * 0.08 * moveAmp;
    // Colossal forge-hammer hung low & heavy with inertia sway
    out.rShoulderX = -0.24 + stride * 0.26 * moveAmp;
    out.rShoulderY = 0.08;
    out.rShoulderZ = -0.42;
    out.rElbowX = -0.32 - strideCos * 0.16 * moveAmp;
    out.rElbowY = -0.18;
    out.weaponPitch = Math.PI * 0.64 + strideCos * 0.16 * moveAmp;
    out.weaponYaw = -0.20;
    out.weaponRoll = 0.24;
    // Giant free fist swings wide with clenched wrist curl
    out.lShoulderX = -0.36 - stride * 0.32 * moveAmp;
    out.lShoulderY = -0.12;
    out.lShoulderZ = 0.42;
    out.lElbowX = -0.54 - Math.max(0, stride) * 0.24 * moveAmp;
    out.lElbowY = 0.18;
    out.lWristX = -0.36 + strideCos * 0.18 * moveAmp;
    out.lWristY = 0.12;
    out.lWristZ = -0.22;
  } else if (e.archetype === 'swamp_croc') {
    // Low reptilian Swamp Crocodile waddle with side-to-side tail undulation
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.54,
      0.16,
      0.34,
      0.84,
      0.28,
      1.04,
      0.22,
      0.10,
      0.24,
      0.12,
      0.044,
    );
    out.pelvisYOffset -= 0.22;
    out.chestPitch = 0.74 + breath + Math.cos(walkPhase * 2) * 0.04 * moveAmp;
    out.headPitch = -0.52 + Math.sin(walkPhase * 2) * 0.04 * moveAmp;
    out.headYaw = -out.chestYaw * 0.65;
    out.headRoll = stride * 0.10 * moveAmp;
    const tailClock = walkPhase * 1.15 + elapsedSec * 2.2;
    const tailMag = 0.22 + 0.36 * moveAmp;
    out.tailYaw = Math.sin(tailClock) * tailMag;
    out.tailMidYaw = Math.sin(tailClock - 0.85) * tailMag * 1.35;
    out.tailTipYaw = Math.sin(tailClock - 1.7) * tailMag * 1.65;
    out.tailPitch = -0.10 + Math.cos(tailClock * 2) * 0.04;
    out.tailMidPitch = 0.04 + Math.sin(tailClock * 2 - 0.7) * 0.05;
    out.tailTipPitch = 0.08 + Math.sin(tailClock * 2 - 1.4) * 0.06;
    out.rShoulderX = -0.68 + stride * 0.48 * moveAmp;
    out.rShoulderY = -0.12;
    out.rShoulderZ = -0.28;
    out.rElbowX = -0.78 - Math.max(0, -stride) * 0.26 * moveAmp;
    out.weaponPitch = Math.PI * 0.48;
    out.lShoulderX = -0.68 - stride * 0.48 * moveAmp;
    out.lShoulderY = 0.12;
    out.lShoulderZ = 0.28;
    out.lElbowX = -0.78 - Math.max(0, stride) * 0.26 * moveAmp;
    out.lWristX = -0.26;
  } else if (e.archetype === 'boss_kroxar') {
    // MAIN BOSS 5 — Kroxar: Towering Bipedal Unarmed Crocodile Man March with Counterbalanced Multi-Joint Tail
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.52,
      0.16,
      0.28,
      0.74,
      0.26,
      1.02,
      0.22,
      0.13,
      0.28,
      0.14,
      0.052,
    );
    out.pelvisYOffset -= 0.05;
    out.chestPitch = 0.24 + breath * 0.9 + Math.cos(walkPhase * 2) * 0.03 * moveAmp;
    out.headPitch = -0.18;
    out.headYaw = -out.chestYaw * 0.65;
    out.headRoll = stride * 0.08 * moveAmp;
    const bossTailClock = -walkPhase + elapsedSec * 1.9;
    const bossTailMag = 0.18 + 0.30 * moveAmp;
    out.tailYaw = Math.sin(bossTailClock) * bossTailMag;
    out.tailMidYaw = Math.sin(bossTailClock - 0.85) * bossTailMag * 1.32;
    out.tailTipYaw = Math.sin(bossTailClock - 1.7) * bossTailMag * 1.62;
    out.tailPitch = -0.12;
    out.tailMidPitch = 0.06;
    out.tailTipPitch = 0.10;
    // Bare clawed predatory hands poised low and wide
    out.rShoulderX = -0.44 + stride * 0.36 * moveAmp;
    out.rShoulderY = -0.10;
    out.rShoulderZ = -0.36;
    out.rElbowX = -0.76 - Math.max(0, -stride) * 0.22 * moveAmp;
    out.rElbowY = -0.18;
    out.weaponPitch = Math.PI * 0.48;
    out.lShoulderX = -0.44 - stride * 0.36 * moveAmp;
    out.lShoulderY = 0.10;
    out.lShoulderZ = 0.36;
    out.lElbowX = -0.76 - Math.max(0, stride) * 0.22 * moveAmp;
    out.lElbowY = 0.18;
    out.lWristX = -0.26 + strideCos * 0.18 * moveAmp;
    out.lWristZ = 0.16;
  } else if (
    e.archetype === 'silent_assassin' ||
    e.archetype === 'miniboss_shadow_blade' ||
    e.archetype === 'boss_kage'
  ) {
    // Low coiled shinobi prowl with tucked torso and trailing daggers
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.70,
      0.06,
      0.24,
      1.18,
      0.24,
      1.32,
      0.20,
      0.06,
      0.24,
      0.08,
      0.026,
    );
    out.pelvisYOffset -= 0.14;
    out.chestPitch = 0.44 + breath * 0.7 + Math.cos(walkPhase * 2) * 0.03 * moveAmp;
    out.headPitch = -0.32;
    out.headYaw = -out.chestYaw * 0.72;
    out.headRoll = stride * 0.08 * moveAmp;
    out.rShoulderX = 0.36 + stride * 0.24 * moveAmp;
    out.rShoulderY = -0.16;
    out.rShoulderZ = -0.34;
    out.rElbowX = -0.82;
    out.weaponPitch = Math.PI * 0.85;
    out.weaponYaw = -0.18;
    out.lShoulderX = 0.24 - stride * 0.24 * moveAmp;
    out.lShoulderY = 0.16;
    out.lShoulderZ = 0.34;
    out.lElbowX = -0.86;
    out.lWristX = -0.22;
    out.lWristZ = 0.18;
  } else {
    // MAIN BOSS 4 — Sylvarok: Apex Jungle Scythe Predator Lope
    applyBipedalGait(
      out,
      walkPhase,
      moveAmp,
      fwdFactor,
      rightFactor,
      0.62,
      0.09,
      0.34,
      0.98,
      0.28,
      1.15,
      0.24,
      0.09,
      0.28,
      0.12,
      0.042,
    );
    out.pelvisYOffset -= 0.08;
    out.chestPitch = 0.26 + breath + Math.cos(walkPhase * 2) * 0.04 * moveAmp;
    out.headPitch = -0.22;
    out.headYaw = -out.chestYaw * 0.70;
    out.headRoll = Math.sin(elapsedSec * 1.9) * 0.09 + stride * 0.06 * moveAmp;
    // Scythe swept diagonally low behind right flank; clawed left hand low & stalking
    out.rShoulderX = -0.20 + stride * 0.28 * moveAmp;
    out.rShoulderY = -0.14;
    out.rShoulderZ = -0.38;
    out.rElbowX = -0.44 - Math.max(0, -stride) * 0.22 * moveAmp;
    out.rElbowY = -0.28;
    out.weaponPitch = Math.PI * 0.58 + strideCos * 0.16 * moveAmp;
    out.weaponYaw = -0.34 - stride * 0.14 * moveAmp;
    out.weaponRoll = 0.28;
    out.lShoulderX = -0.58 - stride * 0.36 * moveAmp;
    out.lShoulderY = 0.12;
    out.lShoulderZ = 0.32;
    out.lElbowX = -0.82 - Math.max(0, stride) * 0.22 * moveAmp;
    out.lElbowY = 0.22;
    out.lWristX = -0.36 + stride * 0.20 * moveAmp;
    out.lWristY = -0.14;
    out.lWristZ = 0.24;
  }

  if (e.action === 'dying') {
    const t = easeOutCubic(Math.min(1, e.actionTimer / (e.isBoss ? 1.1 : e.isMiniBoss ? 0.75 : 0.45)));
    out.pelvisPitch = -t * 1.48;
    out.pelvisYOffset = -t * 0.68;
    out.rShoulderZ = -0.55 * t;
    out.lShoulderZ = 0.55 * t;
    out.blendRate = 12;
    return out;
  }

  if (e.action === 'hit') {
    const snap = Math.sin(Math.min(1, e.actionTimer / Math.max(0.1, e.actionDuration)) * Math.PI);
    out.chestPitch = -0.38 * snap;
    out.headPitch = -0.3 * snap;
    out.rShoulderZ = -0.45 * snap;
    out.lShoulderZ = 0.45 * snap;
    out.blendRate = 24;
    return out;
  }

  if (e.action === 'qte_grab') {
    if (e.attackType === 'boss_weapon_clash') {
      const jitter = Math.sin(elapsedSec * 22) * 0.07;
      out.pelvisYOffset = -0.10;
      out.chestPitch = 0.22 + Math.cos(elapsedSec * 14) * 0.03;
      out.headPitch = 0.04;
      out.rShoulderX = -1.18 + jitter;
      out.rShoulderY = 0.14;
      out.rShoulderZ = -0.16;
      out.rElbowX = -0.75;
      out.weaponPitch = Math.PI * 0.34 + jitter * 0.5;
      out.weaponYaw = -0.22;
      out.lShoulderX = -0.96 - jitter * 0.6;
      out.lShoulderZ = 0.18;
      out.lElbowX = -0.78;
      out.lHipX = -0.38;
      out.lKneeX = 0.68;
      out.rHipX = 0.28;
      out.rKneeX = 0.50;
      out.blendRate = 26;
      return out;
    }
    // Boss holds gripped player aloft in front of snapping jaws/claws during 5s QTE
    out.chestPitch = 0.24;
    out.headPitch = -0.05 + Math.sin(elapsedSec * 14) * 0.16;
    out.rShoulderX = -1.32;
    out.rShoulderZ = -0.18;
    out.rElbowX = -0.82;
    out.lShoulderX = -1.32;
    out.lShoulderZ = 0.18;
    out.lElbowX = -0.82;
    out.lHipX = -0.25;
    out.lKneeX = 0.52;
    out.rHipX = 0.18;
    out.rKneeX = 0.42;
    out.tailYaw = Math.sin(elapsedSec * 6.5) * 0.36;
    out.tailPitch = -0.15;
    out.blendRate = 22;
    return out;
  }

  if (e.action === 'stance_broken') {
    // Kneeling on right knee with head bowed & arms hanging defeated -> clear Riposte tell!
    out.chestPitch = 0.58;
    out.headPitch = 0.45;
    out.lHipX = -0.92;
    out.lKneeX = 1.45;
    out.rHipX = 0.15;
    out.rKneeX = 1.55;
    out.rShoulderX = 0.25;
    out.rShoulderZ = -0.45;
    out.rElbowX = -0.25;
    out.lShoulderX = 0.25;
    out.lShoulderZ = 0.45;
    out.lElbowX = -0.25;
    out.tailPitch = 0.18;
    out.blendRate = 14;
    return out;
  }

  if (e.action === 'windup' || e.action === 'active' || e.action === 'recovery') {
    const spec = ENEMY_ATTACK_SPECS[e.attackType];
    const isWindup = e.action === 'windup';
    const isActive = e.action === 'active';
    const w = isWindup ? easeInOutQuad(e.actionTimer / Math.max(0.05, spec.windup)) : 1;
    const a = isActive ? easeOutCubic(e.actionTimer / Math.max(0.05, spec.active)) : 1;
    const recSpeed = e.isBoss && e.phase === 2 ? 0.78 : 1.0;
    const rec = !isWindup && !isActive
      ? easeInOutQuad(e.actionTimer / Math.max(0.05, spec.recovery * recSpeed))
      : 0;

    out.blendRate = isActive ? 34 : 20;

    switch (e.attackType) {
      case 'slash_combo': {
        // Hollow double-beat wild cross-slash
        if (isWindup) {
          out.chestYaw = -0.75 * w;
          out.chestPitch = 0.15 * w;
          out.rShoulderX = -1.65 * w;
          out.rShoulderZ = -0.9 * w;
          out.rElbowX = -1.15 * w;
          out.lShoulderX = -0.8 * w;
          out.lShoulderZ = 0.65 * w;
          out.lHipX = -0.35 * w;
          out.lKneeX = 0.65 * w;
        } else if (isActive) {
          const swing2 = a > 0.52 ? (a - 0.52) / 0.48 : 0;
          const swing1 = Math.min(1, a / 0.52);
          out.chestYaw = swing2 > 0
            ? THREE.MathUtils.lerp(0.85, -0.7, swing2)
            : THREE.MathUtils.lerp(-0.75, 0.85, swing1);
          out.chestPitch = 0.38;
          out.rShoulderX = -1.15;
          out.rShoulderZ = swing2 > 0
            ? THREE.MathUtils.lerp(1.0, -0.95, swing2)
            : THREE.MathUtils.lerp(-0.9, 1.0, swing1);
          out.rElbowX = -0.2;
          out.lHipX = -0.58;
          out.lKneeX = 0.88;
          out.rHipX = 0.45;
          out.rKneeX = 0.3;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.85;
          out.slashRotY = swing2 > 0 ? THREE.MathUtils.lerp(0.8, -0.8, swing2) : THREE.MathUtils.lerp(-0.8, 0.8, swing1);
          out.slashRotZ = swing2 > 0 ? 0.35 : -0.35;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(-0.7, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.38, 0.22, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.15, -0.25, rec);
          out.rShoulderZ = THREE.MathUtils.lerp(-0.95, -0.22, rec);
        }
        break;
      }

      case 'lunge_thrust': {
        // Predatory crouch -> piercing forward skewer
        if (isWindup) {
          out.chestPitch = 0.42 * w;
          out.chestYaw = -0.45 * w;
          out.rShoulderX = 0.58 * w;
          out.rElbowX = -1.35 * w;
          out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.45, Math.PI * 0.56, w);
          out.lHipX = -0.65 * w;
          out.lKneeX = 1.15 * w;
          out.rHipX = 0.45 * w;
          out.rKneeX = 0.45 * w;
        } else if (isActive) {
          out.chestPitch = 0.54;
          out.chestYaw = THREE.MathUtils.lerp(-0.45, 0.25, a);
          out.rShoulderX = THREE.MathUtils.lerp(0.58, -1.6, a);
          out.rElbowX = THREE.MathUtils.lerp(-1.35, -0.05, a);
          out.weaponPitch = Math.PI * 0.56;
          out.lHipX = -0.85;
          out.lKneeX = 1.2;
          out.rHipX = 0.75;
          out.rKneeX = 0.15;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.8;
          out.slashRotZ = Math.PI / 2;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.54, 0.22, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.6, -0.25, rec);
          out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.56, Math.PI * 0.45, rec);
        }
        break;
      }

      case 'shield_bash': {
        // Sentinel Heavy Tower Shield Ram (Left arm + body check!)
        if (isWindup) {
          out.chestYaw = 0.68 * w;
          out.chestPitch = -0.1 * w;
          out.lShoulderX = -1.05;
          out.lShoulderY = 0.55;
          out.lShoulderZ = 0.35 * w;
          out.lElbowX = -1.2;
          out.rShoulderX = 0.3 * w;
          out.rElbowX = -0.9;
          out.lHipX = -0.35 * w;
          out.lKneeX = 0.65 * w;
        } else if (isActive) {
          out.chestYaw = THREE.MathUtils.lerp(0.68, -0.65, a);
          out.chestPitch = 0.36;
          out.lShoulderX = THREE.MathUtils.lerp(-1.05, -1.55, a);
          out.lShoulderY = THREE.MathUtils.lerp(0.55, -0.25, a);
          out.lElbowX = THREE.MathUtils.lerp(-1.2, -0.35, a);
          out.rShoulderX = 0.35;
          out.lHipX = -0.75;
          out.lKneeX = 1.1;
          out.rHipX = 0.62;
          out.rKneeX = 0.2;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.65;
          out.slashRotY = 0.2;
          out.slashRotZ = 0;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(-0.65, 0.18, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.36, 0.08, rec);
          out.lShoulderX = THREE.MathUtils.lerp(-1.55, -1.05, rec);
        }
        break;
      }

      case 'overhead_slam': {
        // Sentinel Halberd Sky-Hoist -> Crushing Vertical Slam
        if (isWindup) {
          out.chestPitch = -0.28 * w;
          out.rShoulderX = -2.55 * w;
          out.rElbowX = -0.55;
          out.lShoulderX = -1.65 * w;
          out.lElbowX = -0.95;
          out.lHipX = -0.28 * w;
          out.lKneeX = 0.52 * w;
        } else if (isActive) {
          out.chestPitch = THREE.MathUtils.lerp(-0.28, 0.52, a);
          out.rShoulderX = THREE.MathUtils.lerp(-2.55, 0.65, a);
          out.rElbowX = -0.15;
          out.lShoulderX = THREE.MathUtils.lerp(-1.65, 0.2, a);
          out.lHipX = -0.72;
          out.lKneeX = 1.22;
          out.rHipX = 0.42;
          out.rKneeX = 0.55;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.9;
          out.slashRotZ = Math.PI / 2;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.52, 0.08, rec);
          out.rShoulderX = THREE.MathUtils.lerp(0.65, -0.35, rec);
        }
        break;
      }

      case 'ember_orb': {
        // Pyromancer Staff Sky Channel -> Forward Fire Thrust
        if (isWindup) {
          out.pelvisYOffset = 0.18 * w;
          out.chestPitch = -0.22 * w;
          out.rShoulderX = -2.2 * w;
          out.rElbowX = -0.35;
          out.lShoulderX = -1.25 * w;
          out.lElbowX = -1.35;
        } else if (isActive) {
          out.pelvisYOffset = 0.14;
          out.chestPitch = THREE.MathUtils.lerp(-0.22, 0.34, a);
          out.rShoulderX = THREE.MathUtils.lerp(-2.2, -1.38, a);
          out.rElbowX = -0.08;
          out.lShoulderX = -0.85;
          out.lShoulderZ = 0.55;
          out.lElbowX = -0.45;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(0.14, 0.08, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.34, 0.04, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.38, -0.65, rec);
        }
        break;
      }

      case 'boss_cleave': {
        // Boss Malakor Wide Sweeping Colossus Horizontal Cleave
        if (isWindup) {
          out.chestYaw = -1.15 * w;
          out.chestPitch = -0.15 * w;
          out.rShoulderX = -0.95 * w;
          out.rShoulderZ = -1.15 * w;
          out.rElbowX = -0.75 * w;
          out.lShoulderX = -0.55;
          out.lShoulderZ = 0.55;
          out.lHipX = -0.38 * w;
          out.lKneeX = 0.72 * w;
        } else if (isActive) {
          out.chestYaw = THREE.MathUtils.lerp(-1.15, 1.15, a);
          out.chestPitch = 0.34;
          out.rShoulderX = -1.25;
          out.rShoulderZ = THREE.MathUtils.lerp(-1.15, 1.15, a);
          out.rElbowX = -0.1;
          out.lHipX = -0.65;
          out.lKneeX = 0.95;
          out.rHipX = 0.55;
          out.rKneeX = 0.25;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.95;
          out.slashRotY = THREE.MathUtils.lerp(-1.2, 1.1, a);
          out.slashRotZ = -0.22;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(1.15, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.34, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.25, -0.22, rec);
          out.rShoulderZ = THREE.MathUtils.lerp(1.15, -0.25, rec);
        }
        break;
      }

      case 'boss_lunge': {
        // Boss Malakor Coiled Skewer Lunge
        if (isWindup) {
          out.chestPitch = 0.44 * w;
          out.chestYaw = -0.55 * w;
          out.rShoulderX = 0.72 * w;
          out.rElbowX = -1.15 * w;
          out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.45, Math.PI * 0.56, w);
          out.lHipX = -0.68 * w;
          out.lKneeX = 1.2 * w;
          out.rHipX = 0.48 * w;
          out.rKneeX = 0.42 * w;
        } else if (isActive) {
          out.chestPitch = 0.55;
          out.chestYaw = THREE.MathUtils.lerp(-0.55, 0.2, a);
          out.rShoulderX = THREE.MathUtils.lerp(0.72, -1.62, a);
          out.rElbowX = THREE.MathUtils.lerp(-1.15, -0.02, a);
          out.weaponPitch = Math.PI * 0.56;
          out.lHipX = -0.88;
          out.lKneeX = 1.25;
          out.rHipX = 0.82;
          out.rKneeX = 0.15;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.9;
          out.slashRotZ = Math.PI / 2;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.55, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.62, -0.22, rec);
          out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.56, Math.PI * 0.45, rec);
        }
        break;
      }

      case 'boss_slam': {
        // Boss Malakor Leaping Overhead Ground-Crater Slam
        if (isWindup) {
          const leap = Math.sin(Math.max(0, (w - 0.45) / 0.55) * Math.PI * 0.7);
          out.pelvisYOffset = 0.34 * leap;
          out.chestPitch = -0.35 * w;
          out.rShoulderX = -2.75 * w;
          out.rElbowX = -0.45;
          out.lShoulderX = -2.1 * w;
          out.lElbowX = -0.75;
          out.lHipX = -0.52 * w;
          out.lKneeX = 0.98 * w;
        } else if (isActive) {
          out.pelvisYOffset = THREE.MathUtils.lerp(0.26, -0.08, a);
          out.chestPitch = THREE.MathUtils.lerp(-0.35, 0.58, a);
          out.rShoulderX = THREE.MathUtils.lerp(-2.75, 0.58, a);
          out.rElbowX = -0.1;
          out.lShoulderX = THREE.MathUtils.lerp(-2.1, 0.25, a);
          out.lHipX = -0.82;
          out.lKneeX = 1.32;
          out.rHipX = 0.45;
          out.rKneeX = 0.65;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.95;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.25;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.58, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(0.58, -0.22, rec);
        }
        break;
      }

      case 'boss_whirlwind': {
        // Boss Malakor Phase 2: 720-degree Blazing Ember Cyclone!
        if (isWindup) {
          out.chestYaw = -0.95 * w;
          out.chestPitch = 0.25 * w;
          out.rShoulderX = -1.4 * w;
          out.rShoulderZ = -1.05 * w;
          out.rElbowX = -0.55;
          out.lHipX = -0.48 * w;
          out.lKneeX = 0.88 * w;
        } else if (isActive) {
          out.pelvisYaw = a * Math.PI * 4;
          out.snapSpin = true;
          out.chestPitch = 0.28;
          out.rShoulderX = -1.48;
          out.rShoulderZ = -0.95;
          out.rElbowX = -0.05;
          out.lShoulderX = -1.15;
          out.lShoulderZ = 0.95;
          out.lElbowX = -0.45;
          out.lHipX = -0.48;
          out.lKneeX = 0.82;
          out.rHipX = 0.35;
          out.rKneeX = 0.42;
          out.slashVisible = true;
          out.slashOpacity = 0.92;
          out.slashRotY = a * Math.PI * 4;
          out.slashRotZ = 0.05;
          out.slashScale = 1.35;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.28, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.48, -0.22, rec);
          out.rShoulderZ = THREE.MathUtils.lerp(-0.95, -0.25, rec);
        }
        break;
      }

      case 'boss_ember_nova': {
        // Boss Phase 2: Kneel & Plunge Sword -> Explosive Skyward Eruption
        if (isWindup) {
          out.chestPitch = 0.48 * w;
          out.headPitch = 0.35 * w;
          out.rShoulderX = -0.65 * w;
          out.rShoulderZ = 0.25 * w;
          out.rElbowX = -0.35;
          out.lShoulderX = -0.55 * w;
          out.lHipX = -0.82 * w;
          out.lKneeX = 1.42 * w;
          out.rHipX = 0.15 * w;
          out.rKneeX = 1.35 * w;
        } else if (isActive) {
          out.pelvisYOffset = 0.14 * Math.sin(a * Math.PI);
          out.chestPitch = THREE.MathUtils.lerp(0.48, -0.38, a);
          out.headPitch = -0.35;
          out.rShoulderX = THREE.MathUtils.lerp(-0.65, -2.35, a);
          out.rShoulderZ = -0.75 * a;
          out.rElbowX = -0.1;
          out.lShoulderX = THREE.MathUtils.lerp(-0.55, -2.25, a);
          out.lShoulderZ = 0.75 * a;
          out.lElbowX = -0.1;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.95;
          out.slashRotZ = 0;
          out.slashScale = 1.5;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(-0.38, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-2.35, -0.22, rec);
          out.lShoulderX = THREE.MathUtils.lerp(-2.25, -0.28, rec);
        }
        break;
      }

      case 'claw_pounce': {
        // Ash Hound crouch coil -> leaping dual-claw rake forward
        if (isWindup) {
          out.pelvisYOffset = -0.28 * w;
          out.chestPitch = 0.72 * w;
          out.rShoulderX = 0.45 * w;
          out.rShoulderZ = -0.45 * w;
          out.rElbowX = -1.2 * w;
          out.lShoulderX = 0.45 * w;
          out.lShoulderZ = 0.45 * w;
          out.lElbowX = -1.2 * w;
          out.lHipX = -0.75 * w;
          out.lKneeX = 1.35 * w;
          out.rHipX = -0.75 * w;
          out.rKneeX = 1.35 * w;
        } else if (isActive) {
          out.pelvisYOffset = 0.36 * Math.sin(a * Math.PI);
          out.chestPitch = 0.55;
          out.rShoulderX = THREE.MathUtils.lerp(-1.95, -0.15, a);
          out.rShoulderZ = THREE.MathUtils.lerp(-0.65, 0.2, a);
          out.rElbowX = -0.25;
          out.lShoulderX = THREE.MathUtils.lerp(-1.95, -0.15, a);
          out.lShoulderZ = THREE.MathUtils.lerp(0.65, -0.2, a);
          out.lElbowX = -0.25;
          out.lHipX = 0.55;
          out.rHipX = 0.42;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.85;
          out.slashRotY = 0;
          out.slashRotZ = -0.25;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(0, -0.16, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.55, 0.56, rec);
        }
        break;
      }

      case 'twin_flurry': {
        // Frost Stalker / Frost Duelist / Veldris rapid dual-blade alternating flurry
        if (isWindup) {
          out.chestYaw = -0.78 * w;
          out.chestPitch = 0.25 * w;
          out.rShoulderX = -1.55 * w;
          out.rShoulderZ = -0.85 * w;
          out.lShoulderX = -0.75 * w;
          out.lShoulderZ = 0.85 * w;
          out.lHipX = -0.45 * w;
          out.lKneeX = 0.85 * w;
        } else if (isActive) {
          const phase = a * 2;
          const onLeft = phase >= 1;
          const t = onLeft ? phase - 1 : phase;
          out.chestYaw = onLeft
            ? THREE.MathUtils.lerp(0.85, -0.85, t)
            : THREE.MathUtils.lerp(-0.85, 0.85, t);
          out.chestPitch = 0.36;
          out.rShoulderX = -1.25;
          out.rShoulderZ = onLeft ? -0.35 : THREE.MathUtils.lerp(-0.95, 0.85, t);
          out.rElbowX = -0.22;
          out.lShoulderX = -1.25;
          out.lShoulderZ = onLeft ? THREE.MathUtils.lerp(0.95, -0.85, t) : 0.35;
          out.lElbowX = -0.22;
          out.lHipX = -0.62;
          out.lKneeX = 0.92;
          out.rHipX = 0.48;
          out.slashVisible = true;
          out.slashOpacity = 0.88;
          out.slashRotY = onLeft ? THREE.MathUtils.lerp(0.9, -0.9, t) : THREE.MathUtils.lerp(-0.9, 0.9, t);
          out.slashRotZ = onLeft ? 0.42 : -0.42;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(-0.85, -0.18, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.36, 0.2, rec);
        }
        break;
      }

      case 'spear_skewer': {
        // Bone Lancer / Void Paladin long-reach spear pull-back -> piercing thrust
        if (isWindup) {
          out.chestYaw = -0.58 * w;
          out.chestPitch = 0.25 * w;
          out.rShoulderX = 0.65 * w;
          out.rElbowX = -1.35 * w;
          out.lShoulderX = -0.95 * w;
          out.lElbowX = -0.85 * w;
          out.weaponPitch = Math.PI * 0.56;
          out.lHipX = -0.55 * w;
          out.lKneeX = 0.98 * w;
        } else if (isActive) {
          out.chestYaw = THREE.MathUtils.lerp(-0.58, 0.28, a);
          out.chestPitch = 0.48;
          out.rShoulderX = THREE.MathUtils.lerp(0.65, -1.65, a);
          out.rElbowX = THREE.MathUtils.lerp(-1.35, -0.02, a);
          out.weaponPitch = Math.PI * 0.56;
          out.lHipX = -0.88;
          out.lKneeX = 1.24;
          out.rHipX = 0.78;
          out.rKneeX = 0.14;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.85;
          out.slashRotZ = Math.PI / 2;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.48, 0.1, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.65, -0.42, rec);
          out.weaponPitch = Math.PI * 0.52;
        }
        break;
      }

      case 'mace_crush': {
        // Ember Brute / Magma Colossus / Kaelgor towering 2H hammer hoist -> crater smash
        if (isWindup) {
          out.pelvisYOffset = 0.18 * w;
          out.chestPitch = -0.35 * w;
          out.rShoulderX = -2.65 * w;
          out.rElbowX = -0.48;
          out.lShoulderX = -2.25 * w;
          out.lElbowX = -0.72;
          out.lHipX = -0.35 * w;
          out.lKneeX = 0.65 * w;
        } else if (isActive) {
          out.pelvisYOffset = THREE.MathUtils.lerp(0.18, -0.1, a);
          out.chestPitch = THREE.MathUtils.lerp(-0.35, 0.6, a);
          out.rShoulderX = THREE.MathUtils.lerp(-2.65, 0.62, a);
          out.rElbowX = -0.08;
          out.lShoulderX = THREE.MathUtils.lerp(-2.25, 0.35, a);
          out.lHipX = -0.8;
          out.lKneeX = 1.3;
          out.rHipX = 0.44;
          out.rKneeX = 0.62;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.95;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.3;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.6, 0.14, rec);
          out.rShoulderX = THREE.MathUtils.lerp(0.62, -0.32, rec);
        }
        break;
      }

      case 'scythe_reap': {
        // Crimson Reaper / Veldris wide reaping scythe harvest arc
        if (isWindup) {
          out.chestYaw = -1.2 * w;
          out.chestPitch = 0.12 * w;
          out.rShoulderX = -1.1 * w;
          out.rShoulderZ = -1.15 * w;
          out.rElbowX = -0.65 * w;
          out.lShoulderX = -0.8 * w;
          out.lShoulderZ = 0.6 * w;
        } else if (isActive) {
          out.chestYaw = THREE.MathUtils.lerp(-1.2, 1.25, a);
          out.chestPitch = 0.35;
          out.rShoulderX = -1.3;
          out.rShoulderZ = THREE.MathUtils.lerp(-1.15, 1.15, a);
          out.rElbowX = -0.1;
          out.lHipX = -0.65;
          out.lKneeX = 0.95;
          out.rHipX = 0.55;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.95;
          out.slashRotY = THREE.MathUtils.lerp(-1.35, 1.35, a);
          out.slashRotZ = -0.28;
          out.slashScale = 1.28;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(1.25, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.35, 0.08, rec);
        }
        break;
      }

      case 'frost_barrage': {
        // Cinder Witch / Queen Veldris levitation spread -> twin-hand multi-orb volley
        if (isWindup) {
          out.pelvisYOffset = 0.28 * w;
          out.chestPitch = -0.28 * w;
          out.rShoulderX = -1.8 * w;
          out.rShoulderZ = -0.95 * w;
          out.lShoulderX = -1.8 * w;
          out.lShoulderZ = 0.95 * w;
        } else if (isActive) {
          out.pelvisYOffset = 0.22;
          out.chestPitch = THREE.MathUtils.lerp(-0.28, 0.38, a);
          out.rShoulderX = -1.45;
          out.rShoulderZ = THREE.MathUtils.lerp(-0.95, 0.15, a);
          out.rElbowX = -0.05;
          out.lShoulderX = -1.45;
          out.lShoulderZ = THREE.MathUtils.lerp(0.95, -0.15, a);
          out.lElbowX = -0.05;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(0.22, 0.08, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.38, 0.06, rec);
        }
        break;
      }

      case 'rapid_arrow':
      case 'arrow_fan': {
        // Archer Bow Draw (aim bow straight with left arm, pull string to cheek with right) -> Snap release!
        const wide = e.attackType === 'arrow_fan' ? 0.14 : 0;
        if (isWindup) {
          out.chestYaw = 0.65 * w;
          out.headYaw = -0.62 * w;
          out.lShoulderX = -1.52;
          out.lShoulderY = 0.55 * w;
          out.lElbowX = -0.18;
          out.rShoulderX = -1.42;
          out.rShoulderZ = (-0.52 - wide) * w;
          out.rElbowX = THREE.MathUtils.lerp(-0.5, -1.65, w);
          out.lHipX = -0.25 * w;
          out.lKneeX = 0.45 * w;
        } else if (isActive) {
          out.chestYaw = 0.55;
          out.headYaw = -0.52;
          out.lShoulderX = -1.52;
          out.lShoulderY = 0.52;
          out.lElbowX = -0.15;
          out.rShoulderX = -1.35;
          out.rShoulderZ = -0.95 - wide;
          out.rElbowX = THREE.MathUtils.lerp(-1.65, -0.45, a);
        } else {
          out.chestYaw = THREE.MathUtils.lerp(0.55, 0.42, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.35, -0.42, rec);
          out.rElbowX = THREE.MathUtils.lerp(-0.45, -0.85, rec);
        }
        break;
      }

      case 'backhand_sweep': {
        // Quick reverse backhand horizontal cleave
        if (isWindup) {
          out.chestYaw = 0.85 * w;
          out.chestPitch = 0.2 * w;
          out.rShoulderX = -0.45 * w;
          out.rShoulderZ = 1.05 * w;
          out.rElbowX = -1.05 * w;
          out.lHipX = -0.35 * w;
        } else if (isActive) {
          out.chestYaw = THREE.MathUtils.lerp(0.85, -0.95, a);
          out.chestPitch = 0.34;
          out.rShoulderX = -1.42;
          out.rShoulderZ = THREE.MathUtils.lerp(1.05, -1.05, a);
          out.rElbowX = -0.12;
          out.lHipX = -0.62;
          out.lKneeX = 0.92;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.9;
          out.slashRotY = THREE.MathUtils.lerp(0.95, -0.95, a);
          out.slashRotZ = 0.28;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(-0.95, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.34, 0.12, rec);
        }
        break;
      }

      case 'ground_eruption': {
        // Treant / Sylvarok double-arm skyward raise -> crushing root/earth slam
        if (isWindup) {
          out.pelvisYOffset = 0.16 * w;
          out.chestPitch = -0.36 * w;
          out.rShoulderX = -2.65 * w;
          out.rShoulderZ = -0.25 * w;
          out.lShoulderX = -2.65 * w;
          out.lShoulderZ = 0.25 * w;
          out.rElbowX = -0.42;
          out.lElbowX = -0.42;
        } else if (isActive) {
          out.pelvisYOffset = THREE.MathUtils.lerp(0.16, -0.22, a);
          out.chestPitch = THREE.MathUtils.lerp(-0.36, 0.68, a);
          out.rShoulderX = THREE.MathUtils.lerp(-2.65, 0.55, a);
          out.lShoulderX = THREE.MathUtils.lerp(-2.65, 0.55, a);
          out.rElbowX = -0.15;
          out.lElbowX = -0.15;
          out.lHipX = -0.82;
          out.lKneeX = 1.35;
          out.rHipX = -0.42;
          out.rKneeX = 1.1;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.92;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.38;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.22, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.68, 0.12, rec);
        }
        break;
      }

      case 'spin_slash': {
        // Swift 360° spinning slash
        if (isWindup) {
          out.chestYaw = -0.88 * w;
          out.chestPitch = 0.2 * w;
          out.rShoulderX = -1.25 * w;
          out.rShoulderZ = -0.95 * w;
        } else if (isActive) {
          out.pelvisYaw = a * Math.PI * 2;
          out.snapSpin = true;
          out.chestPitch = 0.26;
          out.rShoulderX = -1.45;
          out.rShoulderZ = -0.95;
          out.rElbowX = -0.08;
          out.lShoulderX = -1.05;
          out.lShoulderZ = 0.85;
          out.slashVisible = true;
          out.slashOpacity = 0.92;
          out.slashRotY = a * Math.PI * 2;
          out.slashRotZ = 0.1;
          out.slashScale = 1.2;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.26, 0.1, rec);
        }
        break;
      }

      case 'dash_uppercut': {
        // Low crouch coil -> explosive surging upward rising slash
        if (isWindup) {
          out.pelvisYOffset = -0.22 * w;
          out.chestPitch = 0.55 * w;
          out.chestYaw = -0.55 * w;
          out.rShoulderX = 0.42 * w;
          out.rShoulderZ = -0.35 * w;
          out.rElbowX = -1.2 * w;
          out.lHipX = -0.65 * w;
          out.lKneeX = 1.2 * w;
        } else if (isActive) {
          out.pelvisYOffset = 0.18 * Math.sin(a * Math.PI);
          out.chestPitch = THREE.MathUtils.lerp(0.55, -0.25, a);
          out.chestYaw = THREE.MathUtils.lerp(-0.55, 0.65, a);
          out.rShoulderX = THREE.MathUtils.lerp(0.42, -2.15, a);
          out.rShoulderZ = THREE.MathUtils.lerp(-0.35, 0.45, a);
          out.rElbowX = -0.12;
          out.lHipX = -0.65;
          out.lKneeX = 0.85;
          out.rHipX = 0.62;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.92;
          out.slashRotY = 0;
          out.slashRotZ = 0.65;
          out.slashScale = 1.24;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(-0.25, 0.08, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-2.15, -0.32, rec);
        }
        break;
      }

      // ================================================================
      // 8 BRAND-NEW BESPOKE MAIN-BOSS SIGNATURE ANIMATIONS (2 PER BOSS)
      // ================================================================
      case 'malakor_sky_leap_stun': {
        // Boss Malakor Sig #1: Deep coil -> Towering Sky-Leap Arc -> Meteoric Stun Slam!
        if (isWindup) {
          if (w < 0.28) {
            const c = easeInOutQuad(w / 0.28);
            out.pelvisYOffset = -0.34 * c;
            out.chestPitch = 0.58 * c;
            out.rShoulderX = -0.65 * c;
            out.rShoulderZ = -0.45 * c;
            out.lShoulderX = -0.55 * c;
            out.lHipX = -0.75 * c;
            out.lKneeX = 1.35 * c;
            out.rHipX = -0.75 * c;
            out.rKneeX = 1.35 * c;
          } else {
            const air = (w - 0.28) / 0.72;
            const arc = Math.sin(air * Math.PI);
            out.pelvisYOffset = 3.65 * arc + (1 - air) * 0.2;
            out.pelvisPitch = THREE.MathUtils.lerp(-0.18, 0.24, air);
            out.chestPitch = THREE.MathUtils.lerp(-0.32, -0.48, arc);
            out.rShoulderX = -2.85;
            out.rShoulderZ = 0.12;
            out.rElbowX = -0.25;
            out.lShoulderX = -2.35;
            out.lShoulderZ = -0.12;
            out.lElbowX = -0.45;
            out.lHipX = -0.45;
            out.lKneeX = 1.15;
            out.rHipX = 0.25;
            out.rKneeX = 0.95;
            out.snapSpin = true;
          }
        } else if (isActive) {
          out.pelvisYOffset = THREE.MathUtils.lerp(0.65, -0.18, a);
          out.pelvisPitch = 0.18;
          out.chestPitch = THREE.MathUtils.lerp(-0.42, 0.72, a);
          out.rShoulderX = THREE.MathUtils.lerp(-2.85, 0.65, a);
          out.rElbowX = -0.08;
          out.lShoulderX = THREE.MathUtils.lerp(-2.35, 0.42, a);
          out.lHipX = -0.92;
          out.lKneeX = 1.42;
          out.rHipX = 0.35;
          out.rKneeX = 1.05;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.98;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.55;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.18, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.72, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(0.65, -0.22, rec);
          out.lShoulderX = THREE.MathUtils.lerp(0.42, -0.28, rec);
        }
        break;
      }

      case 'malakor_triple_combo': {
        // Boss Malakor Sig #2: 3 Escalating Greatsword Slashes (Diagonal -> Reverse -> 360° Finisher)
        if (isWindup) {
          out.chestYaw = -1.05 * w;
          out.chestPitch = -0.18 * w;
          out.rShoulderX = -1.75 * w;
          out.rShoulderZ = -1.05 * w;
          out.rElbowX = -0.85 * w;
          out.lShoulderX = -0.95 * w;
          out.lHipX = -0.45 * w;
          out.lKneeX = 0.85 * w;
        } else if (isActive) {
          const rawA = Math.min(1, e.actionTimer / Math.max(0.05, spec.active));
          if (rawA < 0.33) {
            const s1 = easeOutCubic(rawA / 0.33);
            out.chestYaw = THREE.MathUtils.lerp(-1.05, 1.05, s1);
            out.chestPitch = 0.32;
            out.rShoulderX = THREE.MathUtils.lerp(-1.75, -0.75, s1);
            out.rShoulderZ = THREE.MathUtils.lerp(-1.05, 1.05, s1);
            out.rElbowX = -0.15;
            out.lHipX = -0.65;
            out.lKneeX = 0.95;
            out.slashVisible = true;
            out.slashOpacity = Math.sin(s1 * Math.PI) * 0.92;
            out.slashRotY = THREE.MathUtils.lerp(-1.1, 1.0, s1);
            out.slashRotZ = -0.48;
            out.slashScale = 1.3;
          } else if (rawA < 0.66) {
            const s2 = easeOutCubic((rawA - 0.33) / 0.33);
            out.chestYaw = THREE.MathUtils.lerp(1.05, -1.15, s2);
            out.chestPitch = 0.24;
            out.rShoulderX = THREE.MathUtils.lerp(-0.75, -1.65, s2);
            out.rShoulderZ = THREE.MathUtils.lerp(1.05, -1.12, s2);
            out.rElbowX = -0.12;
            out.rHipX = -0.68;
            out.rKneeX = 0.95;
            out.slashVisible = true;
            out.slashOpacity = Math.sin(s2 * Math.PI) * 0.95;
            out.slashRotY = THREE.MathUtils.lerp(1.1, -1.05, s2);
            out.slashRotZ = 0.44;
            out.slashScale = 1.36;
          } else {
            const s3 = easeOutCubic((rawA - 0.66) / 0.34);
            out.pelvisYaw = s3 * Math.PI * 2;
            out.snapSpin = true;
            out.pelvisYOffset = 0.35 * Math.sin(s3 * Math.PI);
            out.chestPitch = THREE.MathUtils.lerp(-0.25, 0.62, s3);
            out.rShoulderX = THREE.MathUtils.lerp(-2.55, 0.45, s3);
            out.rShoulderZ = -0.25;
            out.rElbowX = -0.08;
            out.lShoulderX = THREE.MathUtils.lerp(-1.95, 0.2, s3);
            out.lHipX = -0.78;
            out.lKneeX = 1.25;
            out.slashVisible = true;
            out.slashOpacity = Math.sin(s3 * Math.PI) * 0.98;
            out.slashRotY = s3 * Math.PI * 2;
            out.slashRotZ = Math.PI / 2;
            out.slashScale = 1.52;
          }
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.62, 0.06, rec);
          out.rShoulderX = THREE.MathUtils.lerp(0.45, -0.22, rec);
        }
        break;
      }

      case 'veldris_dash_slash': {
        // Boss Veldris Sig #1: Razor-Low Iai Crouch Coil -> High-Speed Dash Horizontal Slash
        if (isWindup) {
          out.pelvisYOffset = -0.32 * w;
          out.chestPitch = 0.62 * w;
          out.chestYaw = -1.25 * w;
          out.headYaw = 0.85 * w;
          out.rShoulderX = 0.35 * w;
          out.rShoulderZ = -1.18 * w;
          out.rElbowX = -1.35 * w;
          out.weaponRoll = -0.95 * w;
          out.lShoulderX = -0.95 * w;
          out.lShoulderZ = 0.65 * w;
          out.lHipX = -0.82 * w;
          out.lKneeX = 1.42 * w;
          out.rHipX = 0.55 * w;
          out.rKneeX = 0.65 * w;
        } else if (isActive) {
          out.pelvisYOffset = -0.18;
          out.chestPitch = 0.48;
          out.chestYaw = THREE.MathUtils.lerp(-1.25, 1.35, a);
          out.rShoulderX = -1.38;
          out.rShoulderZ = THREE.MathUtils.lerp(-1.18, 1.28, a);
          out.rElbowX = -0.04;
          out.weaponRoll = THREE.MathUtils.lerp(-0.95, 0.85, a);
          out.lShoulderX = 0.65;
          out.lShoulderZ = 0.85;
          out.lHipX = -0.88;
          out.lKneeX = 1.28;
          out.rHipX = 0.84;
          out.rKneeX = 0.14;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.98;
          out.slashRotY = THREE.MathUtils.lerp(-1.35, 1.35, a);
          out.slashRotZ = 0.04;
          out.slashScale = 1.65;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.18, 0.05, rec);
          out.chestYaw = THREE.MathUtils.lerp(1.35, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.48, 0.08, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.38, -0.35, rec);
        }
        break;
      }

      case 'veldris_backstep_sweep': {
        // Boss Veldris Sig #2: Acrobatic Backward Leap -> Wide Horizontal Frost-Blood Sword Sweep
        if (isWindup) {
          if (w < 0.76) {
            const hop = w / 0.76;
            const arc = Math.sin(hop * Math.PI);
            out.pelvisYOffset = 0.95 * arc;
            out.pelvisPitch = -0.28 * arc;
            out.chestPitch = 0.25;
            out.chestYaw = -0.85 * hop;
            out.rShoulderX = -1.15 * hop;
            out.rShoulderZ = -1.25 * hop;
            out.rElbowX = -0.95;
            out.lShoulderX = -0.85 * hop;
            out.lShoulderZ = 0.95 * hop;
            out.lHipX = -0.95 * arc;
            out.lKneeX = 1.55 * arc;
            out.rHipX = -0.65 * arc;
            out.rKneeX = 1.35 * arc;
          } else {
            // Landed & coiled deeply for massive horizontal arc
            const coil = (w - 0.76) / 0.24;
            out.pelvisYOffset = -0.15 * coil;
            out.chestPitch = 0.36;
            out.chestYaw = -1.35;
            out.rShoulderX = -1.28;
            out.rShoulderZ = -1.32;
            out.rElbowX = -0.65;
            out.lHipX = -0.65;
            out.lKneeX = 1.15;
          }
        } else if (isActive) {
          out.pelvisYOffset = -0.1;
          out.chestPitch = 0.32;
          out.chestYaw = THREE.MathUtils.lerp(-1.35, 1.45, a);
          out.rShoulderX = -1.42;
          out.rShoulderZ = THREE.MathUtils.lerp(-1.32, 1.35, a);
          out.rElbowX = -0.02;
          out.weaponRoll = THREE.MathUtils.lerp(-0.5, 0.75, a);
          out.lShoulderX = 0.45;
          out.lShoulderZ = 0.95;
          out.lHipX = -0.78;
          out.lKneeX = 1.15;
          out.rHipX = 0.65;
          out.rKneeX = 0.25;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.98;
          out.slashRotY = THREE.MathUtils.lerp(-1.48, 1.48, a);
          out.slashRotZ = 0.02;
          out.slashScale = 1.78;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(1.45, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.32, 0.08, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.42, -0.35, rec);
        }
        break;
      }

      case 'kaelgor_grab_throw': {
        // Boss Kaelgor Sig #1: Wide Open-Gauntlet Spread -> Grab Clasp -> Violent Ragdoll Throw!
        if (isWindup) {
          out.pelvisYOffset = -0.16 * w;
          out.chestPitch = 0.34 * w;
          out.headPitch = -0.22 * w;
          out.rShoulderX = -1.28 * w;
          out.rShoulderZ = -1.22 * w;
          out.rElbowX = -0.55 * w;
          out.weaponPitch = -0.5;
          out.lShoulderX = -1.28 * w;
          out.lShoulderZ = 1.22 * w;
          out.lElbowX = -0.55 * w;
          out.lHipX = -0.52 * w;
          out.lKneeX = 0.95 * w;
          out.rHipX = 0.35 * w;
        } else if (isActive) {
          // Clasp forward -> violent hurl lift
          const clasp = Math.min(1, a * 1.8);
          const throwUp = a > 0.55 ? (a - 0.55) / 0.45 : 0;
          out.chestPitch = THREE.MathUtils.lerp(0.45, -0.35, throwUp);
          out.rShoulderX = THREE.MathUtils.lerp(-1.48, -2.45, throwUp);
          out.rShoulderZ = THREE.MathUtils.lerp(-1.15, -0.18, clasp);
          out.rElbowX = -0.85 * (1 - throwUp * 0.6);
          out.lShoulderX = THREE.MathUtils.lerp(-1.48, -2.45, throwUp);
          out.lShoulderZ = THREE.MathUtils.lerp(1.15, 0.18, clasp);
          out.lElbowX = -0.85 * (1 - throwUp * 0.6);
          out.lHipX = -0.68;
          out.lKneeX = 1.05;
          out.rHipX = 0.55;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.72;
          out.slashRotY = 0;
          out.slashRotZ = 0;
          out.slashScale = 1.15;
        } else {
          // Follow-through throw twist
          out.chestYaw = THREE.MathUtils.lerp(-0.75, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(-0.25, 0.14, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-2.25, -0.32, rec);
          out.lShoulderX = THREE.MathUtils.lerp(-2.25, -0.32, rec);
        }
        break;
      }

      case 'kaelgor_magma_eruption': {
        // Boss Kaelgor Sig #2: Chest-Core Furnace Charge -> Twin Anvil Volcanic Slam
        if (isWindup) {
          out.chestPitch = -0.42 * w;
          out.headPitch = -0.35 * w;
          out.rShoulderX = -2.35 * w;
          out.rShoulderZ = 0.25 * w;
          out.lShoulderX = -2.35 * w;
          out.lShoulderZ = -0.25 * w;
          out.rElbowX = -1.25 * w;
          out.lElbowX = -1.25 * w;
          out.pelvisYOffset = 0.28 * Math.sin(Math.max(0, (w - 0.5) * 2) * Math.PI * 0.5);
        } else if (isActive) {
          out.pelvisYOffset = THREE.MathUtils.lerp(0.24, -0.25, a);
          out.chestPitch = THREE.MathUtils.lerp(-0.42, 0.78, a);
          out.rShoulderX = THREE.MathUtils.lerp(-2.35, 0.68, a);
          out.rShoulderZ = -0.35;
          out.lShoulderX = THREE.MathUtils.lerp(-2.35, 0.68, a);
          out.lShoulderZ = 0.35;
          out.rElbowX = -0.08;
          out.lElbowX = -0.08;
          out.lHipX = -0.88;
          out.lKneeX = 1.42;
          out.rHipX = -0.58;
          out.rKneeX = 1.25;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.95;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.58;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.25, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.78, 0.14, rec);
          out.rShoulderX = THREE.MathUtils.lerp(0.68, -0.32, rec);
          out.lShoulderX = THREE.MathUtils.lerp(0.68, -0.32, rec);
        }
        break;
      }

      case 'sylvarok_backflip_heavy_arrow': {
        // Boss Sylvarok Sig #1: 360° Acrobatic Backflip -> Heavy Piercing Greatarrow Draw & Fire!
        if (isWindup) {
          if (w < 0.66) {
            const flip = w / 0.66;
            out.pelvisYOffset = 1.38 * Math.sin(flip * Math.PI);
            out.pelvisPitch = -flip * Math.PI * 2;
            out.snapSpin = true;
            out.chestPitch = 0.45;
            out.rShoulderX = -1.25;
            out.rShoulderZ = -0.75;
            out.lShoulderX = -1.25;
            out.lShoulderZ = 0.75;
            out.lHipX = -1.15;
            out.lKneeX = 1.75;
            out.rHipX = -1.05;
            out.rKneeX = 1.65;
          } else {
            // Landed crouched drawing giant emerald greatbow/arrow
            const draw = (w - 0.66) / 0.34;
            out.pelvisYOffset = -0.18;
            out.chestYaw = 0.85 * draw;
            out.headYaw = -0.78 * draw;
            out.lShoulderX = -1.55;
            out.lShoulderY = 0.65;
            out.lElbowX = -0.12;
            out.rShoulderX = -1.48;
            out.rShoulderZ = -0.78 * draw;
            out.rElbowX = THREE.MathUtils.lerp(-0.5, -1.78, draw);
            out.lHipX = -0.58;
            out.lKneeX = 1.05;
            out.rHipX = 0.38;
            out.rKneeX = 0.62;
          }
        } else if (isActive) {
          // Explosive bowstring snap & slight recoil lean back
          out.pelvisYOffset = -0.12;
          out.chestPitch = -0.22 * Math.sin(a * Math.PI);
          out.chestYaw = 0.72;
          out.headYaw = -0.68;
          out.lShoulderX = -1.55;
          out.lShoulderY = 0.58;
          out.lElbowX = -0.08;
          out.rShoulderX = -1.42;
          out.rShoulderZ = -1.15;
          out.rElbowX = THREE.MathUtils.lerp(-1.78, -0.35, a);
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.72;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.1;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.12, 0.05, rec);
          out.chestYaw = THREE.MathUtils.lerp(0.72, 0, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.42, -0.35, rec);
        }
        break;
      }

      case 'sylvarok_predator_blitz': {
        // Boss Sylvarok Sig #2: 3-Beat Feral Forest Blitz (Cross-Lunge -> Low 360° Spin -> Aerial Twin Slam)
        if (isWindup) {
          out.pelvisYOffset = -0.25 * w;
          out.chestPitch = 0.55 * w;
          out.chestYaw = -0.95 * w;
          out.rShoulderX = -1.45 * w;
          out.rShoulderZ = -1.05 * w;
          out.lShoulderX = -1.25 * w;
          out.lShoulderZ = 0.95 * w;
          out.lHipX = -0.65 * w;
          out.lKneeX = 1.15 * w;
        } else if (isActive) {
          const rawA = Math.min(1, e.actionTimer / Math.max(0.05, spec.active));
          if (rawA < 0.33) {
            const b1 = easeOutCubic(rawA / 0.33);
            out.chestPitch = 0.42;
            out.chestYaw = THREE.MathUtils.lerp(-0.95, 1.15, b1);
            out.rShoulderX = -1.35;
            out.rShoulderZ = THREE.MathUtils.lerp(-1.05, 1.15, b1);
            out.rElbowX = -0.15;
            out.lShoulderX = -0.95;
            out.slashVisible = true;
            out.slashOpacity = Math.sin(b1 * Math.PI) * 0.9;
            out.slashRotY = THREE.MathUtils.lerp(-1.0, 1.0, b1);
            out.slashRotZ = -0.32;
            out.slashScale = 1.25;
          } else if (rawA < 0.66) {
            const b2 = easeOutCubic((rawA - 0.33) / 0.33);
            out.pelvisYOffset = -0.2;
            out.pelvisYaw = b2 * Math.PI * 2;
            out.snapSpin = true;
            out.chestPitch = 0.38;
            out.rShoulderX = -1.45;
            out.rShoulderZ = -1.1;
            out.lShoulderX = -1.35;
            out.lShoulderZ = 1.1;
            out.slashVisible = true;
            out.slashOpacity = 0.95;
            out.slashRotY = b2 * Math.PI * 2;
            out.slashRotZ = 0.08;
            out.slashScale = 1.42;
          } else {
            const b3 = easeOutCubic((rawA - 0.66) / 0.34);
            out.pelvisYOffset = 0.72 * Math.sin(b3 * Math.PI) - 0.1 * b3;
            out.chestPitch = THREE.MathUtils.lerp(-0.35, 0.68, b3);
            out.rShoulderX = THREE.MathUtils.lerp(-2.55, 0.55, b3);
            out.lShoulderX = THREE.MathUtils.lerp(-2.55, 0.55, b3);
            out.rElbowX = -0.1;
            out.lElbowX = -0.1;
            out.lHipX = -0.82;
            out.lKneeX = 1.28;
            out.slashVisible = true;
            out.slashOpacity = Math.sin(b3 * Math.PI) * 0.98;
            out.slashRotZ = Math.PI / 2;
            out.slashScale = 1.48;
          }
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.68, 0.08, rec);
          out.rShoulderX = THREE.MathUtils.lerp(0.55, -0.35, rec);
          out.lShoulderX = THREE.MathUtils.lerp(0.55, -0.4, rec);
        }
        break;
      }

      case 'croc_bullet_lunge': {
        // Swamp Crocodile: Coiled gather ("lấy đà") -> Mage-orb-speed forward bullet lunge
        if (isWindup) {
          out.pelvisYOffset = -0.32 * w;
          out.chestPitch = 0.78 * w;
          out.headPitch = -0.52 * w;
          out.tailYaw = -0.48 * w;
          out.tailMidYaw = -0.56 * w;
          out.tailTipYaw = -0.64 * w;
          out.rShoulderX = 0.35 * w;
          out.rShoulderZ = -0.35 * w;
          out.lShoulderX = 0.35 * w;
          out.lShoulderZ = 0.35 * w;
          out.lHipX = -0.85 * w;
          out.lKneeX = 1.45 * w;
          out.rHipX = -0.85 * w;
          out.rKneeX = 1.45 * w;
        } else if (isActive) {
          out.pelvisYOffset = -0.22;
          out.chestPitch = 0.88;
          out.headPitch = -0.68;
          out.tailYaw = Math.sin(a * Math.PI * 4) * 0.26;
          out.tailMidYaw = Math.sin(a * Math.PI * 4 - 0.9) * 0.38;
          out.tailTipYaw = Math.sin(a * Math.PI * 4 - 1.8) * 0.52;
          out.tailPitch = -0.05;
          out.rShoulderX = 0.55;
          out.rShoulderZ = -0.22;
          out.lShoulderX = 0.55;
          out.lShoulderZ = 0.22;
          out.lHipX = 0.68;
          out.rHipX = 0.68;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.82;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.15;
        } else {
          out.pelvisYOffset = THREE.MathUtils.lerp(-0.22, -0.2, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.88, 0.72, rec);
        }
        break;
      }

      case 'croc_tail_whip':
      case 'croc_boss_tail_whip': {
        // Crocodile & Crocodile-Man Boss: Coiled 3-joint tail windup -> 360° spin tail whip!
        const isBig = e.attackType === 'croc_boss_tail_whip';
        if (isWindup) {
          out.pelvisYOffset = isBig ? -0.14 * w : -0.26 * w;
          out.chestYaw = -1.05 * w;
          out.chestPitch = 0.36 * w;
          out.tailYaw = -0.78 * w;
          out.tailMidYaw = -0.88 * w;
          out.tailTipYaw = -0.96 * w;
          out.rShoulderX = -0.75 * w;
          out.rShoulderZ = -0.78 * w;
          out.lShoulderX = -0.65 * w;
          out.lShoulderZ = 0.65 * w;
          out.lHipX = -0.45 * w;
          out.lKneeX = 0.85 * w;
        } else if (isActive) {
          out.pelvisYaw = a * Math.PI * 2;
          out.snapSpin = true;
          out.pelvisYOffset = isBig ? -0.10 : -0.22;
          out.chestPitch = 0.42;
          out.tailYaw = 0.68;
          out.tailMidYaw = 0.84;
          out.tailTipYaw = 0.98;
          out.tailPitch = -0.06;
          out.tailMidPitch = 0.04;
          out.rShoulderZ = -0.92;
          out.lShoulderZ = 0.92;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.96;
          out.slashRotY = a * Math.PI * 2;
          out.slashRotZ = 0.04;
          out.slashScale = isBig ? 1.72 : 1.24;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.42, isBig ? 0.24 : 0.72, rec);
          out.tailYaw = THREE.MathUtils.lerp(0.68, 0, rec);
          out.tailMidYaw = THREE.MathUtils.lerp(0.84, 0, rec);
          out.tailTipYaw = THREE.MathUtils.lerp(0.98, 0, rec);
        }
        break;
      }

      case 'croc_boss_claw_swipe': {
        // Kroxar Unarmed Claw Swipe: Savage bare-hand forward rake
        if (isWindup) {
          out.chestYaw = -0.95 * w;
          out.chestPitch = 0.28 * w;
          out.rShoulderX = -1.45 * w;
          out.rShoulderZ = -1.05 * w;
          out.rElbowX = -0.65 * w;
          out.lShoulderX = -0.55 * w;
          out.tailYaw = 0.35 * w;
        } else if (isActive) {
          out.chestYaw = THREE.MathUtils.lerp(-0.95, 1.12, a);
          out.chestPitch = 0.44;
          out.rShoulderX = -1.35;
          out.rShoulderZ = THREE.MathUtils.lerp(-1.05, 1.05, a);
          out.rElbowX = -0.12;
          out.lHipX = -0.68;
          out.lKneeX = 0.98;
          out.tailYaw = -0.42 * a;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.94;
          out.slashRotY = THREE.MathUtils.lerp(-1.1, 1.1, a);
          out.slashRotZ = -0.35;
          out.slashScale = 1.42;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(1.12, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.44, 0.24, rec);
        }
        break;
      }

      case 'croc_boss_arm_charge': {
        // Kroxar Special #2: Tense crouch + Right arm raised across front shielding chest/face -> Super-sonic Dash!
        if (isWindup) {
          out.pelvisYOffset = -0.26 * w;
          out.chestPitch = 0.44 * w;
          out.chestYaw = -0.25 * w;
          out.headPitch = -0.22 * w;
          // Right arm raised horizontally across the front to shield & ram
          out.rShoulderX = THREE.MathUtils.lerp(-0.44, -1.50, w);
          out.rShoulderY = 0.96 * w;
          out.rShoulderZ = THREE.MathUtils.lerp(-0.36, 0.44, w);
          out.rElbowX = THREE.MathUtils.lerp(-0.76, -1.48, w);
          out.rElbowY = 0.52 * w;
          out.lShoulderX = 0.35 * w;
          out.lShoulderZ = 0.45 * w;
          out.lHipX = -0.78 * w;
          out.lKneeX = 1.32 * w;
          out.rHipX = 0.42 * w;
          out.rKneeX = 0.72 * w;
          out.tailPitch = -0.18;
        } else if (isActive) {
          out.pelvisYOffset = -0.18;
          out.chestPitch = 0.62;
          out.chestYaw = -0.22;
          out.headPitch = -0.35;
          out.rShoulderX = -1.52;
          out.rShoulderY = 0.98;
          out.rShoulderZ = 0.45;
          out.rElbowX = -1.48;
          out.rElbowY = 0.54;
          out.lShoulderX = 0.65;
          out.lShoulderZ = 0.48;
          out.lHipX = -0.82;
          out.lKneeX = 1.18;
          out.rHipX = 0.78;
          out.rKneeX = 0.24;
          out.tailYaw = Math.sin(a * Math.PI * 3) * 0.22;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.92;
          out.slashRotZ = Math.PI / 2;
          out.slashScale = 1.52;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.62, 0.24, rec);
          out.rShoulderX = THREE.MathUtils.lerp(-1.52, -0.44, rec);
          out.rShoulderY = THREE.MathUtils.lerp(0.98, -0.1, rec);
          out.rShoulderZ = THREE.MathUtils.lerp(0.45, -0.36, rec);
        }
        break;
      }

      case 'croc_boss_bite_grab': {
        // Kroxar Special #3: Horizontal arm sweep snatch grab
        if (isWindup) {
          out.pelvisYOffset = -0.16 * w;
          out.chestPitch = 0.32 * w;
          out.chestYaw = -1.16 * w;
          out.rShoulderX = -1.32 * w;
          out.rShoulderZ = -1.25 * w;
          out.rElbowX = -0.62 * w;
          out.lShoulderX = -1.12 * w;
          out.lShoulderZ = 1.05 * w;
          out.lHipX = -0.58 * w;
          out.lKneeX = 1.05 * w;
        } else if (isActive) {
          out.chestPitch = 0.42;
          out.chestYaw = THREE.MathUtils.lerp(-1.16, 0.72, a);
          out.rShoulderX = -1.42;
          out.rShoulderZ = THREE.MathUtils.lerp(-1.25, 0.34, a);
          out.rElbowX = THREE.MathUtils.lerp(-0.45, -1.05, a);
          out.lShoulderX = -1.35;
          out.lShoulderZ = THREE.MathUtils.lerp(1.05, -0.24, a);
          out.lElbowX = THREE.MathUtils.lerp(-0.45, -1.05, a);
          out.lHipX = -0.72;
          out.lKneeX = 1.08;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.84;
          out.slashRotY = THREE.MathUtils.lerp(-1.1, 0.85, a);
          out.slashRotZ = 0.05;
          out.slashScale = 1.38;
        } else {
          out.chestYaw = THREE.MathUtils.lerp(0.72, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.42, 0.24, rec);
        }
        break;
      }

      case 'dagger_double_slash': {
        // Fast 2-hit assassin dagger combo (left-to-right cut -> reverse-grip cross cut)
        if (isWindup) {
          out.pelvisYOffset = -0.16 * w;
          out.chestPitch = 0.44 * w;
          out.chestYaw = -0.82 * w;
          out.rShoulderX = -0.88 * w;
          out.rShoulderZ = -0.78 * w;
          out.rElbowX = -1.15 * w;
          out.weaponPitch = Math.PI * 0.78;
        } else if (isActive) {
          const rawA = Math.min(1, e.actionTimer / Math.max(0.05, spec.active));
          if (rawA < 0.5) {
            const s1 = easeOutCubic(rawA / 0.5);
            out.pelvisYOffset = -0.14;
            out.chestPitch = 0.42;
            out.chestYaw = THREE.MathUtils.lerp(-0.82, 0.96, s1);
            out.rShoulderX = -1.32;
            out.rShoulderZ = THREE.MathUtils.lerp(-0.78, 0.92, s1);
            out.rElbowX = -0.18;
            out.weaponPitch = Math.PI * 0.62;
            out.slashVisible = true;
            out.slashOpacity = Math.sin(s1 * Math.PI) * 0.92;
            out.slashRotY = THREE.MathUtils.lerp(-0.95, 0.95, s1);
            out.slashRotZ = -0.22;
            out.slashScale = 0.85;
          } else {
            const s2 = easeOutCubic((rawA - 0.5) / 0.5);
            out.pelvisYOffset = -0.12;
            out.chestPitch = 0.36;
            out.chestYaw = THREE.MathUtils.lerp(0.96, -0.96, s2);
            out.rShoulderX = -1.42;
            out.rShoulderZ = THREE.MathUtils.lerp(0.92, -0.92, s2);
            out.rElbowX = -0.14;
            out.weaponPitch = Math.PI * 0.66;
            out.slashVisible = true;
            out.slashOpacity = Math.sin(s2 * Math.PI) * 0.95;
            out.slashRotY = THREE.MathUtils.lerp(0.95, -0.95, s2);
            out.slashRotZ = 0.36;
            out.slashScale = 0.92;
          }
        } else {
          out.chestYaw = THREE.MathUtils.lerp(-0.96, 0, rec);
          out.chestPitch = THREE.MathUtils.lerp(0.36, 0.42, rec);
        }
        break;
      }

      case 'shuriken_fan': {
        // Boss Kage / Silent Warden: Draw 3 shurikens across chest -> Snap-fling twin-arm fan!
        if (isWindup) {
          out.pelvisYOffset = -0.18 * w;
          out.chestPitch = 0.32 * w;
          out.chestYaw = -0.45 * w;
          out.rShoulderX = -1.15 * w;
          out.rShoulderZ = 0.42 * w;
          out.rElbowX = -1.32 * w;
          out.lShoulderX = -1.10 * w;
          out.lShoulderZ = -0.35 * w;
          out.lElbowX = -1.25 * w;
        } else if (isActive) {
          out.pelvisYOffset = -0.06;
          out.chestPitch = 0.14;
          out.rShoulderX = -1.35;
          out.rShoulderZ = THREE.MathUtils.lerp(0.42, -1.25, a);
          out.rElbowX = -0.14;
          out.lShoulderX = -1.35;
          out.lShoulderZ = THREE.MathUtils.lerp(-0.35, 1.25, a);
          out.lElbowX = -0.14;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.85;
          out.slashRotZ = 0.05;
          out.slashScale = 1.22;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.14, 0.38, rec);
        }
        break;
      }

      case 'shadow_x_dash': {
        // Boss Kage Dual-Dash Combo: Dash #1 Horizontal Slash (23 dmg) -> Dash #2 Twin-Dagger X-Cross Slash (46 dmg)
        if (isWindup) {
          out.pelvisYOffset = -0.28 * w;
          out.chestPitch = 0.56 * w;
          out.chestYaw = -0.95 * w;
          out.rShoulderX = -0.75 * w;
          out.rShoulderZ = -0.92 * w;
          out.rElbowX = -1.05 * w;
          out.lShoulderX = -0.68 * w;
          out.lShoulderZ = 0.88 * w;
          out.lElbowX = -1.02 * w;
          out.lHipX = -0.76 * w;
          out.lKneeX = 1.32 * w;
        } else if (isActive) {
          const rawA = Math.min(1, e.actionTimer / Math.max(0.05, spec.active));
          if (rawA < 0.5) {
            // Dash 1: Razor horizontal sweep
            const d1 = easeOutCubic(rawA / 0.5);
            out.pelvisYOffset = -0.18;
            out.chestPitch = 0.44;
            out.chestYaw = THREE.MathUtils.lerp(-0.95, 1.05, d1);
            out.rShoulderX = -1.42;
            out.rShoulderZ = THREE.MathUtils.lerp(-0.92, 0.98, d1);
            out.rElbowX = -0.12;
            out.lShoulderX = -0.95;
            out.lShoulderZ = 0.65;
            out.slashVisible = true;
            out.slashOpacity = Math.sin(d1 * Math.PI) * 0.94;
            out.slashRotY = THREE.MathUtils.lerp(-1.1, 1.1, d1);
            out.slashRotZ = 0.06;
            out.slashScale = 1.32;
          } else {
            // Dash 2: Explosive Twin-Dagger X-Slash!
            const d2 = easeOutCubic((rawA - 0.5) / 0.5);
            out.pelvisYOffset = -0.12;
            out.chestPitch = THREE.MathUtils.lerp(0.18, 0.56, d2);
            out.chestYaw = 0;
            out.rShoulderX = -1.55;
            out.rShoulderZ = THREE.MathUtils.lerp(-1.05, 0.78, d2);
            out.rElbowX = -0.10;
            out.lShoulderX = -1.55;
            out.lShoulderZ = THREE.MathUtils.lerp(1.05, -0.78, d2);
            out.lElbowX = -0.10;
            out.lHipX = -0.72;
            out.lKneeX = 1.12;
            out.rHipX = 0.58;
            out.slashVisible = true;
            out.slashOpacity = Math.sin(d2 * Math.PI) * 0.98;
            out.slashRotY = THREE.MathUtils.lerp(-0.85, 0.85, d2);
            out.slashRotZ = 0.78;
            out.slashScale = 1.48;
          }
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.56, 0.38, rec);
        }
        break;
      }

      case 'boss_weapon_clash': {
        if (isWindup) {
          out.pelvisYOffset = -0.16 * w;
          out.chestPitch = -0.18 * w;
          out.chestYaw = -0.45 * w;
          out.rShoulderX = -1.75 * w;
          out.rShoulderZ = -0.48 * w;
          out.rElbowX = -0.65 * w;
          out.lShoulderX = -1.15 * w;
          out.lShoulderZ = 0.32 * w;
          out.lElbowX = -0.75 * w;
          out.lHipX = -0.44 * w;
          out.lKneeX = 0.78 * w;
        } else if (isActive) {
          out.pelvisYOffset = -0.12;
          out.chestPitch = 0.34;
          out.chestYaw = THREE.MathUtils.lerp(-0.45, 0.16, a);
          out.rShoulderX = -1.32;
          out.rShoulderZ = -0.18;
          out.rElbowX = -0.58;
          out.lShoulderX = -1.08;
          out.lShoulderZ = 0.22;
          out.lElbowX = -0.65;
          out.slashVisible = true;
          out.slashOpacity = Math.sin(a * Math.PI) * 0.92;
          out.slashRotY = THREE.MathUtils.lerp(-0.6, 0.5, a);
          out.slashRotZ = 0.25;
          out.slashScale = 1.45;
        } else {
          out.chestPitch = THREE.MathUtils.lerp(0.34, 0.12, rec);
        }
        break;
      }
    }
  }

  return out;
}

export function computeCutscenePlayerPose(
  chapterIndex: number,
  timer: number,
  walkPhase: number,
  out: JointPose,
): JointPose {
  resetPose(out);
  out.blendRate = 24;

  if (chapterIndex === 0) {
    // Ch1: Slow measured footsteps entering the castle hall -> attentive guard stance
    if (timer < 2.1) {
      applyBipedalGait(
        out,
        walkPhase,
        0.72,
        1.0,
        0,
        0.54,
        0.10,
        0.38,
        0.52,
        0.22,
        0.88,
        0.09,
        0.04,
        0.08,
        0.06,
        0.02,
      );
      out.chestPitch = 0.05;
      out.lShoulderX = -0.18;
      out.lShoulderZ = 0.28;
      out.lElbowX = -0.58;
      out.rShoulderX = -0.22 + Math.sin(walkPhase + Math.PI) * 0.16;
      out.rShoulderZ = -0.22;
      out.rElbowX = -0.52;
      return out;
    }
    out.chestPitch = 0.04;
    out.lShoulderX = -0.24;
    out.lShoulderZ = 0.34;
    out.lElbowX = -0.68;
    out.rShoulderX = -0.24;
    out.rShoulderZ = -0.22;
    out.rElbowX = -0.55;
    return out;
  }

  if (chapterIndex === 2) {
    // Ch3: Look straight up at sky -> brace for sky drop air blast & hammer slam
    if (timer < 1.75) {
      const lookT = Math.min(1, timer / 0.55);
      out.chestPitch = -0.22 * lookT;
      out.headPitch = -0.76 * lookT;
      out.headYaw = 0.08 * Math.sin(timer * 1.8);
      out.lShoulderX = -0.16;
      out.lShoulderZ = 0.34;
      out.lElbowX = -0.52;
      out.rShoulderX = -0.18;
      out.rShoulderZ = -0.25;
      out.rElbowX = -0.45;
      return out;
    }
    const brace = timer < 3.4 ? Math.sin(Math.min(1, (timer - 1.75) / 1.65) * Math.PI) : 0.45;
    out.pelvisYOffset = -0.14 * brace;
    out.chestPitch = 0.24 * brace;
    out.headPitch = -0.12;
    out.lShoulderX = 0;
    out.lShoulderY = -1.85;
    out.lShoulderZ = 1.32;
    out.lElbowX = 0;
    out.lElbowY = 0.35;
    out.lElbowZ = -1.32 + out.chestPitch;
    out.rShoulderX = -0.42;
    out.rElbowX = -0.78;
    out.lHipX = -0.35 * brace;
    out.lKneeX = 0.65 * brace;
    return out;
  }

  if (chapterIndex === 3) {
    // Ch4: Quick athletic sidestep dodge away from incoming bush arrow -> alert stance
    if (timer < 2.0) {
      const dodgeT = Math.max(0, Math.min(1, (timer - 0.72) / 0.84));
      const arc = Math.sin(dodgeT * Math.PI);
      out.pelvisYOffset = -0.18 * arc;
      out.pelvisRoll = 0.34 * arc;
      out.chestPitch = 0.22 * arc;
      out.chestRoll = 0.28 * arc;
      out.headYaw = -0.32 * arc;
      out.lHipX = -0.58 * arc;
      out.lKneeX = 0.96 * arc;
      out.rHipX = 0.34 * arc;
      out.rKneeX = 0.64 * arc;
      out.lShoulderX = -0.55;
      out.lShoulderZ = 0.68;
      out.lElbowX = -0.85;
      out.rShoulderX = -0.42;
      out.rShoulderZ = -0.52;
      out.rElbowX = -0.75;
      out.blendRate = 32;
      return out;
    }
    out.chestPitch = 0.08;
    out.lShoulderX = -0.26;
    out.lShoulderZ = 0.38;
    out.lElbowX = -0.72;
    out.rShoulderX = -0.32;
    out.rShoulderZ = -0.24;
    out.rElbowX = -0.62;
    return out;
  }

  // Ch2 & Ch5: Ready heroic knight stance facing boss emergence
  out.chestPitch = 0.06;
  out.lHipX = -0.14;
  out.lKneeX = 0.26;
  out.rHipX = 0.14;
  out.rKneeX = 0.22;
  out.lShoulderX = -0.22;
  out.lShoulderZ = 0.34;
  out.lElbowX = -0.64;
  out.rShoulderX = -0.28;
  out.rShoulderZ = -0.24;
  out.rElbowX = -0.58;
  return out;
}

export function computeCutsceneBossPose(
  chapterIndex: number,
  timer: number,
  out: JointPose,
): JointPose {
  resetPose(out);
  out.blendRate = 22;

  if (chapterIndex === 0) {
    // Malakor: Seated arrogantly on throne (1 leg propped up, 1 hand propping chin) -> stands & points sword straight at player
    if (timer < 4.3) {
      out.pelvisPitch = 0.06;
      out.chestPitch = 0.14;
      out.chestYaw = -0.12;
      out.headPitch = 0.08;
      out.headYaw = 0.14;
      // Left leg planted on lower throne floor; Right leg propped up onto throne step
      out.lHipX = -1.26;
      out.lHipZ = 0.14;
      out.lKneeX = 1.32;
      out.lAnkleX = 0.08;
      out.rHipX = -1.62;
      out.rHipZ = -0.26;
      out.rKneeX = 1.05;
      out.rAnkleX = 0.24;
      // Left arm elbow raised & forearm/fist resting under chin ("tay chống cằm")
      out.lShoulderX = -0.84;
      out.lShoulderY = -0.18;
      out.lShoulderZ = -0.24;
      out.lElbowX = -1.48;
      out.lElbowY = -0.28;
      out.lWristX = 0.25;
      // Right arm holds greatsword planted beside throne
      out.rShoulderX = -0.32;
      out.rShoulderZ = -0.34;
      out.rElbowX = -0.68;
      out.weaponPitch = 0.38;
      return out;
    }

    // Rising from throne & aiming greatsword straight at the player (+Z)
    const p = Math.min(1, (timer - 4.3) / 1.9);
    const rise = easeOutCubic(Math.min(1, p / 0.42));
    const point = easeOutCubic(Math.max(0, Math.min(1, (p - 0.35) / 0.42)));
    out.lHipX = THREE.MathUtils.lerp(-1.26, -0.18, rise);
    out.lKneeX = THREE.MathUtils.lerp(1.32, 0.32, rise);
    out.rHipX = THREE.MathUtils.lerp(-1.62, 0.18, rise);
    out.rKneeX = THREE.MathUtils.lerp(1.05, 0.26, rise);
    out.chestPitch = THREE.MathUtils.lerp(0.14, 0.06, rise);
    out.chestYaw = THREE.MathUtils.lerp(-0.12, -0.24 * point, rise);
    out.headYaw = 0.22 * point;
    out.lShoulderX = THREE.MathUtils.lerp(-0.84, 0.18, rise);
    out.lShoulderZ = THREE.MathUtils.lerp(-0.24, 0.32, rise);
    out.lElbowX = THREE.MathUtils.lerp(-1.48, -0.45, rise);
    // Point sword tip dead ahead along +Z
    out.rShoulderX = THREE.MathUtils.lerp(-0.32, -1.48, point);
    out.rShoulderZ = THREE.MathUtils.lerp(-0.34, 0.05, point);
    out.rElbowX = THREE.MathUtils.lerp(-0.68, -0.06, point);
    out.weaponPitch = THREE.MathUtils.lerp(0.38, Math.PI * 0.96, point);
    return out;
  }

  if (chapterIndex === 1) {
    // Veldris: Frozen kneeling -> Ice shatters -> Kneels -> Stands up -> Head lifts & eyes blaze cyan
    if (timer < 3.4) {
      // Kneeling inside/after shattered ice
      out.pelvisYOffset = -0.12;
      out.chestPitch = 0.38;
      out.headPitch = 0.42;
      out.lHipX = -0.95;
      out.lKneeX = 1.52;
      out.rHipX = 0.24;
      out.rKneeX = 1.58;
      out.rShoulderX = -0.58;
      out.rShoulderZ = -0.35;
      out.rElbowX = -0.95;
      out.lShoulderX = -0.52;
      out.lShoulderZ = 0.35;
      out.lElbowX = -0.88;
      return out;
    }
    if (timer < 4.7) {
      const stand = easeOutCubic(Math.min(1, (timer - 3.4) / 1.25));
      out.pelvisYOffset = THREE.MathUtils.lerp(-0.12, 0.06, stand);
      out.chestPitch = THREE.MathUtils.lerp(0.38, -0.04, stand);
      out.headPitch = THREE.MathUtils.lerp(0.42, 0.12, stand);
      out.lHipX = THREE.MathUtils.lerp(-0.95, -0.08, stand);
      out.lKneeX = THREE.MathUtils.lerp(1.52, 0.14, stand);
      out.rHipX = THREE.MathUtils.lerp(0.24, 0.08, stand);
      out.rKneeX = THREE.MathUtils.lerp(1.58, 0.14, stand);
      out.rShoulderX = THREE.MathUtils.lerp(-0.58, -0.25, stand);
      out.rShoulderZ = -0.32;
      out.rElbowX = THREE.MathUtils.lerp(-0.95, -0.52, stand);
      out.lShoulderX = THREE.MathUtils.lerp(-0.52, -0.25, stand);
      out.lShoulderZ = 0.32;
      out.lElbowX = THREE.MathUtils.lerp(-0.88, -0.52, stand);
      return out;
    }
    // Face zoom & eye flare: chin snaps upward menacingly with blades flared out
    const flareT = easeOutCubic(Math.min(1, (timer - 4.7) / 0.8));
    out.pelvisYOffset = 0.06;
    out.chestPitch = -0.08 * flareT;
    out.headPitch = THREE.MathUtils.lerp(0.12, -0.14, flareT);
    out.rShoulderX = -0.32;
    out.rShoulderZ = -0.42 - 0.18 * flareT;
    out.rElbowX = -0.45;
    out.lShoulderX = -0.32;
    out.lShoulderZ = 0.42 + 0.18 * flareT;
    out.lElbowX = -0.45;
    return out;
  }

  if (chapterIndex === 2) {
    // Kaelgor: Sky drop meteor fall -> Impact air-blast crouch -> Swings giant hammer overhead & slams ground
    if (timer < 2.75) {
      // Airborne diving smash pose
      out.chestPitch = 0.42;
      out.rShoulderX = -2.25;
      out.rShoulderZ = -0.32;
      out.rElbowX = -0.35;
      out.lShoulderX = -1.15;
      out.lShoulderZ = 0.65;
      out.lHipX = -0.78;
      out.lKneeX = 1.25;
      out.rHipX = -0.48;
      out.rKneeX = 0.92;
      return out;
    }
    if (timer < 3.4) {
      // Shockwave landing crouch
      out.pelvisYOffset = -0.24;
      out.chestPitch = 0.56;
      out.headPitch = -0.22;
      out.lHipX = -0.82;
      out.lKneeX = 1.32;
      out.rHipX = -0.62;
      out.rKneeX = 1.15;
      out.rShoulderX = -0.35;
      out.rShoulderZ = -0.42;
      out.rElbowX = -0.52;
      out.lShoulderX = 0.25;
      out.lShoulderZ = 0.52;
      return out;
    }
    // 3.4..6.2: Raise hammer high -> Smash hammer straight down into basalt floor
    const hp = Math.max(0, Math.min(1, (timer - 3.4) / 2.8));
    if (hp < 0.46) {
      const raise = easeOutCubic(hp / 0.46);
      out.pelvisYOffset = THREE.MathUtils.lerp(-0.24, 0.04, raise);
      out.chestPitch = THREE.MathUtils.lerp(0.56, -0.34, raise);
      out.headPitch = -0.25;
      out.rShoulderX = THREE.MathUtils.lerp(-0.35, -2.85, raise);
      out.rShoulderZ = -0.24;
      out.rElbowX = -0.22;
      out.lShoulderX = THREE.MathUtils.lerp(0.25, -2.55, raise);
      out.lShoulderZ = 0.28;
      out.lElbowX = -0.24;
      out.weaponPitch = Math.PI * 0.62;
    } else if (hp < 0.64) {
      const strike = easeOutCubic((hp - 0.46) / 0.18);
      out.pelvisYOffset = -0.26 * strike;
      out.chestPitch = THREE.MathUtils.lerp(-0.34, 0.72, strike);
      out.rShoulderX = THREE.MathUtils.lerp(-2.85, -0.58, strike);
      out.rElbowX = -0.18;
      out.lShoulderX = THREE.MathUtils.lerp(-2.55, -0.45, strike);
      out.lElbowX = -0.22;
      out.weaponPitch = Math.PI * 0.72;
      out.lHipX = -0.78 * strike;
      out.lKneeX = 1.28 * strike;
    } else {
      const settle = Math.min(1, (hp - 0.64) / 0.36);
      out.pelvisYOffset = THREE.MathUtils.lerp(-0.26, -0.04, settle);
      out.chestPitch = THREE.MathUtils.lerp(0.72, 0.24, settle);
      out.rShoulderX = THREE.MathUtils.lerp(-0.58, -0.45, settle);
      out.lShoulderX = THREE.MathUtils.lerp(-0.45, -0.18, settle);
      out.lHipX = THREE.MathUtils.lerp(-0.78, -0.24, settle);
      out.lKneeX = THREE.MathUtils.lerp(1.28, 0.42, settle);
    }
    return out;
  }

  if (chapterIndex === 3) {
    // Sylvarok: Pushes thicket open -> Strides forward -> Points glowing emerald arrow straight at player
    if (timer < 2.0) {
      out.chestPitch = 0.22;
      out.rShoulderX = -0.82;
      out.rElbowX = -0.85;
      out.lShoulderX = -0.82;
      out.lElbowX = -0.85;
      return out;
    }
    if (timer < 4.3) {
      const ep = Math.max(0, Math.min(1, (timer - 2.0) / 2.3));
      const stridePhase = ep * Math.PI * 3.2;
      applyBipedalGait(
        out,
        stridePhase,
        0.82,
        1.0,
        0,
        0.58,
        0.12,
        0.34,
        0.50,
        0.25,
        0.92,
        0.10,
        0.04,
        0.08,
        0.06,
        0.02,
      );
      const pushOut = Math.sin(Math.min(1, ep / 0.65) * Math.PI);
      out.chestPitch = 0.26;
      out.headPitch = -0.18;
      // Both arms push the dense brush outward as he steps out
      out.lShoulderX = -1.25;
      out.lShoulderZ = 0.45 + 0.95 * pushOut;
      out.lElbowX = -0.28;
      out.rShoulderX = -1.25;
      out.rShoulderZ = -0.45 - 0.95 * pushOut;
      out.rElbowX = -0.28;
      return out;
    }
    // Holds glowing arrow in right hand and aims tip straight toward player (+Z)
    const aim = easeOutCubic(Math.min(1, (timer - 4.3) / 0.65));
    out.chestPitch = 0.08;
    out.chestYaw = -0.22 * aim;
    out.headYaw = 0.22 * aim;
    out.lShoulderX = -0.25;
    out.lShoulderZ = 0.34;
    out.lElbowX = -0.58;
    out.rShoulderX = THREE.MathUtils.lerp(-0.45, -1.50, aim);
    out.rShoulderZ = THREE.MathUtils.lerp(-0.35, 0.04, aim);
    out.rElbowX = THREE.MathUtils.lerp(-0.75, -0.05, aim);
    out.weaponPitch = THREE.MathUtils.lerp(Math.PI * 0.45, Math.PI * 0.98, aim);
    return out;
  }

  if (chapterIndex === 4) {
    // Ch5 Kroxar: One hand braces on bank to haul out of swamp lake -> Arches back & flexes -> Roars!
    if (timer < 3.9) {
      const haulT = Math.max(0, Math.min(1, (timer - 1.6) / 2.3));
      const wave = Math.sin(timer * 6.0);
      // Right hand bracing down onto bank edge while left claws claw upward
      out.chestPitch = THREE.MathUtils.lerp(0.68, 0.28, haulT);
      out.headPitch = THREE.MathUtils.lerp(-0.32, -0.15, haulT);
      out.rShoulderX = THREE.MathUtils.lerp(-1.55, -0.42, haulT);
      out.rShoulderZ = -0.36;
      out.rElbowX = THREE.MathUtils.lerp(-0.22, -0.78, haulT);
      out.lShoulderX = THREE.MathUtils.lerp(-0.95, -0.45, haulT);
      out.lShoulderZ = 0.52;
      out.lElbowX = -0.68;
      out.lHipX = THREE.MathUtils.lerp(-0.85, -0.28, haulT);
      out.lKneeX = THREE.MathUtils.lerp(1.25, 0.45, haulT);
      out.rHipX = THREE.MathUtils.lerp(0.45, 0.24, haulT);
      out.rKneeX = THREE.MathUtils.lerp(0.85, 0.42, haulT);
      out.tailYaw = wave * 0.34;
      out.tailMidYaw = wave * 0.46;
      out.tailTipYaw = wave * 0.62;
      return out;
    }

    // 3.9..6.5: Arches back flexing -> Explosive roaring crescendo!
    const rp = Math.max(0, Math.min(1, (timer - 3.9) / 2.6));
    const roarCurve = Math.sin(Math.min(1, rp / 0.85) * Math.PI);
    const shake = rp >= 0.32 ? Math.sin(timer * 34) * 0.08 * roarCurve : 0;
    out.pelvisYOffset = -0.12 * roarCurve;
    out.chestPitch = THREE.MathUtils.lerp(0.28, -0.42, roarCurve);
    out.headPitch = THREE.MathUtils.lerp(-0.15, -0.58, roarCurve) + shake;
    out.headYaw = shake * 1.4;
    // Both massive clawed arms flared wide flexing outward during roar
    out.lShoulderX = THREE.MathUtils.lerp(-0.45, -1.05, roarCurve);
    out.lShoulderZ = THREE.MathUtils.lerp(0.52, 1.18, roarCurve);
    out.lElbowX = THREE.MathUtils.lerp(-0.68, -0.95, roarCurve);
    out.rShoulderX = THREE.MathUtils.lerp(-0.42, -1.05, roarCurve);
    out.rShoulderZ = THREE.MathUtils.lerp(-0.36, -1.18, roarCurve);
    out.rElbowX = THREE.MathUtils.lerp(-0.78, -0.95, roarCurve);
    out.lHipX = -0.42 * roarCurve;
    out.lHipZ = 0.22;
    out.lKneeX = 0.68 * roarCurve;
    out.rHipX = -0.36 * roarCurve;
    out.rHipZ = -0.22;
    out.rKneeX = 0.62 * roarCurve;
    out.tailYaw = Math.sin(timer * 9.5) * 0.38;
    out.tailMidYaw = Math.sin(timer * 9.5 - 0.9) * 0.52;
    out.tailTipYaw = Math.sin(timer * 9.5 - 1.8) * 0.68;
    return out;
  }

  // Ch6 Kage: Crouched shadow stance in mist -> Shadow dash glide -> Crossed twin daggers challenge!
  if (timer < 1.8) {
    out.pelvisYOffset = -0.18;
    out.chestPitch = 0.42;
    out.headPitch = -0.24;
    out.rShoulderX = 0.32;
    out.rShoulderZ = -0.34;
    out.rElbowX = -0.78;
    out.lShoulderX = 0.28;
    out.lShoulderZ = 0.34;
    out.lElbowX = -0.78;
    return out;
  }
  if (timer < 4.0) {
    const dp = Math.min(1, (timer - 1.8) / 2.2);
    out.pelvisYOffset = -0.22;
    out.chestPitch = 0.58;
    out.chestYaw = Math.sin(dp * Math.PI) * 0.52;
    out.rShoulderX = 0.48;
    out.rShoulderZ = -0.58;
    out.rElbowX = -0.42;
    out.lShoulderX = 0.42;
    out.lShoulderZ = 0.58;
    out.lElbowX = -0.42;
    out.lHipX = -0.68;
    out.lKneeX = 1.15;
    out.rHipX = 0.48;
    return out;
  }
  const cp = easeOutCubic(Math.min(1, (timer - 4.0) / 0.85));
  out.pelvisYOffset = THREE.MathUtils.lerp(-0.18, -0.06, cp);
  out.chestPitch = 0.14;
  out.headPitch = -0.10;
  out.rShoulderX = THREE.MathUtils.lerp(-0.42, -1.42, cp);
  out.rShoulderZ = THREE.MathUtils.lerp(-0.48, 0.36, cp);
  out.rElbowX = THREE.MathUtils.lerp(-0.78, -0.28, cp);
  out.weaponPitch = Math.PI * 0.72;
  out.lShoulderX = THREE.MathUtils.lerp(-0.42, -1.38, cp);
  out.lShoulderZ = THREE.MathUtils.lerp(0.48, -0.32, cp);
  out.lElbowX = THREE.MathUtils.lerp(-0.78, -0.28, cp);
  return out;
}

export function applyPoseToRig(
  rig: ArticulatedActorRig,
  pose: JointPose,
  dt: number,
  speed: number,
  elapsedSec: number,
): void {
  const k = 1 - Math.exp(-pose.blendRate * Math.max(0.001, dt));
  const lerp = THREE.MathUtils.lerp;

  const targetPelvisY = computeGroundedPelvisY(
    pose.lHipX,
    pose.lKneeX,
    pose.rHipX,
    pose.rKneeX,
    rig.scale,
    pose.pelvisYOffset,
  );

  rig.pelvisPivot.position.y = lerp(rig.pelvisPivot.position.y, targetPelvisY, k);
  if (pose.snapSpin) {
    rig.pelvisPivot.rotation.x = pose.pelvisPitch;
    rig.pelvisPivot.rotation.y = pose.pelvisYaw;
    rig.pelvisPivot.rotation.z = pose.pelvisRoll;
  } else {
    rig.pelvisPivot.rotation.x = lerp(rig.pelvisPivot.rotation.x, pose.pelvisPitch, k);
    rig.pelvisPivot.rotation.y = lerp(rig.pelvisPivot.rotation.y, pose.pelvisYaw, k);
    rig.pelvisPivot.rotation.z = lerp(rig.pelvisPivot.rotation.z, pose.pelvisRoll, k);
  }

  rig.chestPivot.rotation.x = lerp(rig.chestPivot.rotation.x, pose.chestPitch, k);
  rig.chestPivot.rotation.y = lerp(rig.chestPivot.rotation.y, pose.chestYaw, k);
  rig.chestPivot.rotation.z = lerp(rig.chestPivot.rotation.z, pose.chestRoll, k);

  rig.headGroup.rotation.x = lerp(rig.headGroup.rotation.x, pose.headPitch, k);
  rig.headGroup.rotation.y = lerp(rig.headGroup.rotation.y, pose.headYaw, k);
  rig.headGroup.rotation.z = lerp(rig.headGroup.rotation.z, pose.headRoll, k);

  rig.leftShoulderPivot.rotation.x = lerp(rig.leftShoulderPivot.rotation.x, pose.lShoulderX, k);
  rig.leftShoulderPivot.rotation.y = lerp(rig.leftShoulderPivot.rotation.y, pose.lShoulderY, k);
  rig.leftShoulderPivot.rotation.z = lerp(rig.leftShoulderPivot.rotation.z, pose.lShoulderZ, k);
  rig.leftElbowPivot.rotation.x = lerp(rig.leftElbowPivot.rotation.x, pose.lElbowX, k);
  rig.leftElbowPivot.rotation.y = lerp(rig.leftElbowPivot.rotation.y, pose.lElbowY, k);
  rig.leftElbowPivot.rotation.z = lerp(rig.leftElbowPivot.rotation.z, pose.lElbowZ, k);
  rig.leftWristPivot.rotation.x = lerp(rig.leftWristPivot.rotation.x, pose.lWristX, k);
  rig.leftWristPivot.rotation.y = lerp(rig.leftWristPivot.rotation.y, pose.lWristY, k);
  rig.leftWristPivot.rotation.z = lerp(rig.leftWristPivot.rotation.z, pose.lWristZ, k);

  rig.rightShoulderPivot.rotation.x = lerp(rig.rightShoulderPivot.rotation.x, pose.rShoulderX, k);
  rig.rightShoulderPivot.rotation.y = lerp(rig.rightShoulderPivot.rotation.y, pose.rShoulderY, k);
  rig.rightShoulderPivot.rotation.z = lerp(rig.rightShoulderPivot.rotation.z, pose.rShoulderZ, k);
  rig.rightElbowPivot.rotation.x = lerp(rig.rightElbowPivot.rotation.x, pose.rElbowX, k);
  rig.rightElbowPivot.rotation.y = lerp(rig.rightElbowPivot.rotation.y, pose.rElbowY, k);

  rig.weaponPivot.rotation.x = lerp(rig.weaponPivot.rotation.x, pose.weaponPitch, k);
  rig.weaponPivot.rotation.y = lerp(rig.weaponPivot.rotation.y, pose.weaponYaw, k);
  rig.weaponPivot.rotation.z = lerp(rig.weaponPivot.rotation.z, pose.weaponRoll, k);

  rig.leftHipPivot.rotation.x = lerp(rig.leftHipPivot.rotation.x, pose.lHipX, k);
  rig.leftHipPivot.rotation.z = lerp(rig.leftHipPivot.rotation.z, pose.lHipZ, k);
  rig.leftKneePivot.rotation.x = lerp(rig.leftKneePivot.rotation.x, pose.lKneeX, k);
  rig.leftAnklePivot.rotation.x = lerp(rig.leftAnklePivot.rotation.x, pose.lAnkleX, k);

  rig.rightHipPivot.rotation.x = lerp(rig.rightHipPivot.rotation.x, pose.rHipX, k);
  rig.rightHipPivot.rotation.z = lerp(rig.rightHipPivot.rotation.z, pose.rHipZ, k);
  rig.rightKneePivot.rotation.x = lerp(rig.rightKneePivot.rotation.x, pose.rKneeX, k);
  rig.rightAnklePivot.rotation.x = lerp(rig.rightAnklePivot.rotation.x, pose.rAnkleX, k);

  if (rig.capePivot) {
    rig.capePivot.rotation.x =
      0.12 +
      Math.min(0.72, speed * 0.09) +
      Math.sin(elapsedSec * 4.2 + speed * 0.5) * (0.05 + Math.min(0.06, speed * 0.01));
    rig.capePivot.rotation.z =
      -pose.chestRoll * 0.7 + Math.cos(elapsedSec * 3.1) * Math.min(0.08, speed * 0.014);
  }
  if (rig.haloPivot) {
    rig.haloPivot.rotation.z = elapsedSec * 1.4;
  }
  if (rig.tailPivot) {
    rig.tailPivot.rotation.y = lerp(rig.tailPivot.rotation.y, pose.tailYaw, k);
    rig.tailPivot.rotation.x = lerp(rig.tailPivot.rotation.x, pose.tailPitch, k);
  }
  if (rig.tailMidPivot) {
    rig.tailMidPivot.rotation.y = lerp(rig.tailMidPivot.rotation.y, pose.tailMidYaw, k);
    rig.tailMidPivot.rotation.x = lerp(rig.tailMidPivot.rotation.x, pose.tailMidPitch, k);
  }
  if (rig.tailTipPivot) {
    rig.tailTipPivot.rotation.y = lerp(rig.tailTipPivot.rotation.y, pose.tailTipYaw, k);
    rig.tailTipPivot.rotation.x = lerp(rig.tailTipPivot.rotation.x, pose.tailTipPitch, k);
  }

  // Slash Trail Arc
  if (pose.slashVisible && pose.slashOpacity > 0.02) {
    rig.slashTrailMesh.visible = true;
    rig.slashTrailMesh.rotation.set(Math.PI / 2, pose.slashRotY, pose.slashRotZ);
    rig.slashTrailMesh.scale.setScalar(pose.slashScale);
    rig.slashTrailMat.opacity = pose.slashOpacity;
  } else {
    rig.slashTrailMesh.visible = false;
    rig.slashTrailMat.opacity = 0;
  }

  // Secondary Slash Trail Arc (used for Dual Blades X-slash heavy)
  if (rig.secondarySlashTrailMesh && rig.secondarySlashTrailMat) {
    if (pose.slash2Visible && pose.slash2Opacity > 0.02) {
      rig.secondarySlashTrailMesh.visible = true;
      rig.secondarySlashTrailMesh.rotation.set(Math.PI / 2, pose.slash2RotY, pose.slash2RotZ);
      rig.secondarySlashTrailMesh.scale.setScalar(pose.slash2Scale);
      rig.secondarySlashTrailMat.opacity = pose.slash2Opacity;
    } else {
      rig.secondarySlashTrailMesh.visible = false;
      rig.secondarySlashTrailMat.opacity = 0;
    }
  }
}
