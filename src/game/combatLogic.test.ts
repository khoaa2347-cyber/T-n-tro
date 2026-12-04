import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  computeCutsceneBossPose,
  computeCutscenePlayerPose,
  computeEnemyPose,
  computeGroundedPelvisY,
  computePlayerPose,
  createDefaultPose,
} from './animations';
import {
  CH2_CUTSCENE_ICE_SHARD_COUNT,
  CH3_BOSS_LAVA_SAFE_RADIUS,
  clampBossInsideLavaEdge,
  createBossCutsceneState,
  evaluateBossCutsceneBeats,
  getBossCutsceneDuration,
  getBossCutsceneSubtitle,
  getBossCutsceneTitle,
  isChapterBossLavaArena,
  isPlayerInBossLavaRiver,
  tickBossCutscene,
} from './bossCutscenes';
import { createEnemyRig, createPlayerKnightRig } from './models';
import {
  activateEnemyStealth,
  advanceQteMash,
  applyGrabThrowToPlayer,
  applyParryPoiseToEnemy,
  applyPlayerHitToEnemy,
  applySpearHeavyPhase1Hit,
  applySpearHeavySlowHit,
  applyStunToPlayer,
  BOSS_CLASH_FAIL_DAMAGE,
  BOSS_CLASH_QTE_CHANCE,
  BOSS_CLASH_QTE_DURATION,
  BOSS_CLASH_WIN_DAMAGE,
  BOSS_KAGE_DASH1_DAMAGE,
  BOSS_KAGE_DASH2_DAMAGE,
  BOSS_KAGE_EVADE_CHANCE,
  BOW_HEAVY_STAMINA_COST,
  BOW_LIGHT_STAMINA_COST,
  breakPlayerPoiseFromBackstab,
  CAMPAIGN_CHAPTERS,
  canEnemyUseStealth,
  canWeaponJumpAttack,
  CH6_BOSS_HP,
  CH6_BOSS_HP_REFERENCE,
  CHAPTER6_DAMAGE_NERF,
  computeCameraRelativeMoveYaw,
  consumeStamina,
  COSTS,
  CROC_BOSS_TAIL_RAGDOLL_SEC,
  CROC_MISS_STUN_SEC,
  createEnemyForWave,
  createInitialPlayerStats,
  createQteState,
  DAGGER_BACKSTAB_MULT,
  DAGGER_BASE_SPEED_MULT,
  DAGGER_DODGE_BUFF_DURATION,
  DAGGER_DODGE_BUFF_MULT,
  DAGGER_DODGE_TRIGGER_COUNT,
  DAGGER_ENEMY_RANGE,
  DAGGER_HIT_DAMAGE,
  DAGGER_RANGE_MULT,
  DAGGER_STAMINA_COST_MULT,
  DAGGER_STUN_BACKSTAB_MULT,
  DAMAGE_TO_POISE_RATIO,
  ENEMY_ATTACK_SPECS,
  FOREST_ARROW_SPEED,
  getEffectiveEnemyAttackDamage,
  getEffectivePlayerMoveSpeedMultiplier,
  getEffectiveWeaponAttackSpeedMult,
  getEnemyMaxPoise,
  getEnemyTimeScale,
  getPlayerAttackSpec,
  getPlayerMoveSpeedMultiplier,
  HORIZONTAL_SWEEP_ATTACKS,
  isAttackerBehindPlayer,
  isChapter6Enemy,
  isHorizontalSweepAttack,
  isMeleeWeaponBoss,
  isPlayerBehindEnemy,
  isTargetInHitArc,
  JUMP_EVADE_MIN_Y,
  KROXAR_ARM_CHARGE_SPEED,
  MAGE_ORB_SPEED,
  MAIN_BOSS_POISE,
  MAIN_BOSS_SIGNATURE_ATTACKS,
  MINIBOSS_POISE,
  NORMAL_ENEMY_POISE,
  PARRY_POISE_DAMAGE,
  PLAYER_ATTACKS,
  QTE_FAIL_BITE_DAMAGE,
  QTE_GRAB_DURATION,
  QTE_SUCCESS_BOSS_STUN,
  QTE_SUCCESS_CLASH_STUN,
  recordDaggerDodgeSuccess,
  resolveEnemyProjectileElement,
  resolveIncomingPlayerHit,
  shouldTriggerPhase2BossClash,
  SHURIKEN_DAMAGE,
  SHURIKEN_SPEED,
  SPEAR_HEAVY_SLOW_SEC,
  SPEAR_HEAVY_STUN_SEC,
  SPEAR_SLOW_SPEED_MULT,
  STAMINA_WARNING_DURATION,
  STEALTH_COOLDOWN_SEC,
  STEALTH_DURATION_SEC,
  STEALTH_PARRY_STUN_SEC,
  tickEnemySlow,
  tickEnemyStealth,
  tickQteState,
  triggerStaminaWarning,
  updateStaminaAndGhosts,
} from './combatLogic';
import {
  clampHudButtonConfig,
  createDefaultHudLayout,
  HUD_CONTROL_ORDER,
  sanitizeHudLayout,
} from './hudLayout';
import {
  addPointsToShopProfile,
  BOW_MAX_CHARGE_SEC,
  BOW_MAX_DAMAGE,
  BOW_MIN_DAMAGE,
  computeBowChargeDamage,
  createDefaultShopProfile,
  equipWeaponInProfile,
  purchaseWeaponInProfile,
  sanitizeShopProfile,
  SPEAR_PRICE,
  WEAPON_CATALOG,
  WEAPON_ORDER,
} from './weaponShop';
import {
  FIRE_MAP_BURN_DAMAGE,
  FIRE_MAP_BURN_INTERVAL_SEC,
  getChapterGroundHeight,
  getChapterObstacles,
  getMapEnvironmentSpec,
  ICE_MAP_ACCEL_DAMPING,
  ICE_MAP_STOP_DAMPING,
  NORMAL_ACCEL_DAMPING,
  NORMAL_STOP_DAMPING,
  SWAMP_MAP_MOVE_SPEED_MULT,
  tickEnvironmentHazard,
} from './maps';
import type { EnemyArchetype, EnemyAttackType } from './types';

test('camera-relative movement maps joystick/WASD up, down, left, right without inversion', () => {
  // Camera facing -Z (Math.PI): up (-iz) -> -Z (yaw PI), right (+ix) -> +X (yaw PI/2)
  const yawUp = computeCameraRelativeMoveYaw(Math.PI, 0, -1);
  assert.ok(Math.sin(yawUp) > -0.01 && Math.sin(yawUp) < 0.01);
  assert.ok(Math.cos(yawUp) < -0.99); // -Z forward

  const yawDown = computeCameraRelativeMoveYaw(Math.PI, 0, 1);
  assert.ok(Math.cos(yawDown) > 0.99); // +Z backward

  const yawRight = computeCameraRelativeMoveYaw(Math.PI, 1, 0);
  assert.ok(Math.sin(yawRight) > 0.99); // +X right

  const yawLeft = computeCameraRelativeMoveYaw(Math.PI, -1, 0);
  assert.ok(Math.sin(yawLeft) < -0.99); // -X left

  // Camera facing +X (Math.PI/2): up -> +X, right -> +Z
  const yawEastUp = computeCameraRelativeMoveYaw(Math.PI / 2, 0, -1);
  assert.ok(Math.sin(yawEastUp) > 0.99);
  const yawEastRight = computeCameraRelativeMoveYaw(Math.PI / 2, 1, 0);
  assert.ok(Math.cos(yawEastRight) > 0.99);
});

test('stamina consumption triggers exhaustion when depleted and regenerates after delay', () => {
  const stats = createInitialPlayerStats();
  stats.stamina = 20;

  assert.equal(consumeStamina(stats, 20), true);
  assert.equal(stats.stamina, 0);
  assert.ok(stats.exhaustedTimer > 0);
  // Cannot consume while exhausted
  assert.equal(consumeStamina(stats, 10), false);

  // Tick past exhaustion and regen delay
  updateStaminaAndGhosts(stats, 0.9, false, false);
  assert.equal(stats.exhaustedTimer, 0);
  updateStaminaAndGhosts(stats, 0.5, false, false);
  assert.ok(stats.stamina > 0);
});

test('player poise drains on hit and regenerates smoothly after recovery delay', () => {
  const stats = createInitialPlayerStats();
  assert.equal(stats.poise, 60);
  assert.equal(stats.maxPoise, 60);

  const res = resolveIncomingPlayerHit(stats, 18, 25, 0, -5, 0, 0, Math.PI, true);
  assert.equal(res.outcome, 'hit');
  assert.equal(stats.poise, 35);
  assert.ok(stats.poiseRegenDelay > 1.0);

  // Tick past poise regen delay -> poise recovers toward maxPoise
  updateStaminaAndGhosts(stats, 2.0, false, false);
  updateStaminaAndGhosts(stats, 0.5, false, false);
  assert.ok(stats.poise > 35);
});

test('dodge roll i-frames evade all incoming damage', () => {
  const stats = createInitialPlayerStats();
  stats.action = 'roll';
  stats.iFrameActive = true;

  const result = resolveIncomingPlayerHit(stats, 55, 40, 0, -5, 0, 0, Math.PI, true);
  assert.equal(result.outcome, 'evaded');
  assert.equal(result.hpDamage, 0);
  assert.equal(stats.hp, stats.maxHp);
});

test('parry window negates damage and guard blocks 86% physical damage', () => {
  const stats = createInitialPlayerStats();
  stats.action = 'guard';
  stats.parryActive = true;

  // Player facing -Z (yaw = Math.PI), attacker at (0, -4)
  const parryRes = resolveIncomingPlayerHit(stats, 40, 30, 0, -4, 0, 0, Math.PI, true);
  assert.equal(parryRes.outcome, 'parried');
  assert.equal(parryRes.hpDamage, 0);

  // Regular guard after parry window closes
  stats.parryActive = false;
  const blockRes = resolveIncomingPlayerHit(stats, 50, 30, 0, -4, 0, 0, Math.PI, true);
  assert.equal(blockRes.outcome, 'blocked');
  assert.equal(blockRes.hpDamage, 7); // 14% of 50
  assert.ok(stats.stamina < stats.maxStamina);
});

test('shielded sentinel mitigates frontal light attacks but suffers full heavy/riposte damage', () => {
  const sentinel = createEnemyForWave('s1', 'sentinel', 0, -5);
  sentinel.yaw = 0; // Facing +Z toward player at (0, 0)

  const frontalLight = applyPlayerHitToEnemy(sentinel, 30, 20, false, 0, 0);
  assert.equal(frontalLight.blockedByShield, true);
  assert.ok(frontalLight.damageDealt < 15);

  // Stance-broken riposte deals 2.15x critical damage
  sentinel.action = 'stance_broken';
  const riposte = applyPlayerHitToEnemy(sentinel, 40, 20, false, 0, 0);
  assert.equal(riposte.wasRiposte, true);
  assert.equal(riposte.damageDealt, 86);
});

test('hit arc detects targets in front within range and rejects targets behind', () => {
  // Attacker at (0,0) facing -Z (yaw = Math.PI)
  assert.equal(isTargetInHitArc(0, 0, Math.PI, 0, -2.5, 0.7, 3.1, 0.2), true);
  assert.equal(isTargetInHitArc(0, 0, Math.PI, 0, 2.8, 0.7, 3.1, 0.2), false);
  assert.equal(isTargetInHitArc(0, 0, Math.PI, 0, -7.0, 0.7, 3.1, 0.2), false);
});

test('boss malakor enters phase 2 below 55% HP', () => {
  const boss = createEnemyForWave('b1', 'boss_malakor', 0, -10);
  assert.equal(boss.phase, 1);
  applyPlayerHitToEnemy(boss, 310, 40, true, 0, 0);
  assert.equal(boss.phase, 2);
});

test('player 6-hit light combo and 2 heavy attacks produce distinct multi-joint slash animations', () => {
  const stats = createInitialPlayerStats();
  const pose = createDefaultPose();

  const sampleMidActive = (
    act: 'light_1' | 'light_2' | 'light_3' | 'light_4' | 'light_5' | 'light_6' | 'heavy' | 'heavy_2',
  ) => {
    const spec = PLAYER_ATTACKS[act];
    stats.action = act;
    stats.actionDuration = spec.duration;
    stats.actionTimer = (spec.windupEnd + spec.activeEnd) * 0.5;
    return { ...computePlayerPose(stats, 0, 0, 1.0, pose) };
  };

  const p1 = sampleMidActive('light_1');
  const p2 = sampleMidActive('light_2');
  const p3 = sampleMidActive('light_3');
  const p4 = sampleMidActive('light_4');
  const p5 = sampleMidActive('light_5');
  const p6 = sampleMidActive('light_6');
  const pH = sampleMidActive('heavy');
  const pH2 = sampleMidActive('heavy_2');

  // Forehand diagonal vs Backhand rising opposite slash tilt
  assert.ok(p1.slashRotZ < 0);
  assert.ok(p2.slashRotZ > 0);
  // Piercing thrust extends right elbow almost straight & lunges front knee
  assert.ok(p3.rElbowX > -0.6 && p3.lKneeX > 0.8);
  // Light 4 spins full pelvis > 1.5 rad
  assert.ok(p4.pelvisYaw > 1.5 && p4.snapSpin);
  // Light 5 sweeps reverse cross-cleave with positive slashRotZ
  assert.ok(p5.slashRotZ > 0 && p5.chestYaw < 0.8);
  // Light 6 leaps overhead vertically
  assert.ok(Math.abs(p6.slashRotZ - Math.PI / 2) < 0.01 && p6.slashScale > 1.2);
  // Sword Heavy performs crouched 360 horizontal spin and Heavy 2 executes wide spinning cleave
  assert.ok(pH.pelvisYOffset < -0.1 && pH.pelvisYaw > 1.5 && pH.snapSpin && Math.abs(pH.slashRotZ) < 0.1);
  assert.ok(pH2.pelvisYaw > 1.5 && pH2.snapSpin && pH2.slashScale > 1.3);
});

test('enemy and boss attack animations produce distinct archetype choreography and grounded pelvis', () => {
  const pose = createDefaultPose();

  // Grounded pelvis lowers when kneeling in stance_broken
  const standY = computeGroundedPelvisY(0, 0.08, 0, 0.08, 1);
  const kneelY = computeGroundedPelvisY(-0.92, 1.45, 0.15, 1.55, 1);
  assert.ok(standY > 0.85 && kneelY < standY - 0.15);

  // Sentinel shield bash drives left shield arm forward
  const sentinel = createEnemyForWave('s1', 'sentinel', 0, -5);
  sentinel.action = 'active';
  sentinel.attackType = 'shield_bash';
  sentinel.actionTimer = 0.1;
  const bashPose = { ...computeEnemyPose(sentinel, 0, 0, 1, pose) };
  assert.ok(bashPose.lShoulderX < -1.1 && bashPose.chestYaw < 0);

  // Boss whirlwind spins multiple revolutions
  const boss = createEnemyForWave('b1', 'boss_malakor', 0, -10);
  boss.action = 'active';
  boss.attackType = 'boss_whirlwind';
  boss.actionTimer = 0.25;
  const whirlPose = { ...computeEnemyPose(boss, 0, 0, 1, pose) };
  assert.ok(whirlPose.pelvisYaw > Math.PI * 2 && whirlPose.snapSpin);
});

test('campaign has 6 chapters including Chapter 4 jungle, Chapter 5 swamp, and Chapter 6 silent land, max 4 stages each, with 2 mini-bosses and 1 main boss per chapter', () => {
  assert.equal(CAMPAIGN_CHAPTERS.length, 6);
  assert.equal(
    CAMPAIGN_CHAPTERS[3].title,
    'CHƯƠNG IV · LÒNG TIN KHÔNG CÒN LÀ CỦA TỰ NHIÊN',
  );
  assert.equal(
    CAMPAIGN_CHAPTERS[4].title,
    'CHƯƠNG V · ĐẦM LẦY TỘI LỖI',
  );
  assert.equal(
    CAMPAIGN_CHAPTERS[5].title,
    'CHƯƠNG VI · VÙNG ĐẤT THẦM LẶNG',
  );

  for (const ch of CAMPAIGN_CHAPTERS) {
    assert.ok(ch.stages.length >= 1 && ch.stages.length <= 4);
    assert.equal(ch.stages.length, 4);

    let miniBossCount = 0;
    let mainBossCount = 0;
    for (const st of ch.stages) {
      for (const sp of st.spawns) {
        const enemy = createEnemyForWave(`t_${ch.id}_${st.wave}`, sp.archetype, sp.x, sp.z);
        if (enemy.isMiniBoss) miniBossCount++;
        if (enemy.isBoss) mainBossCount++;
      }
    }
    assert.equal(miniBossCount, 2, `Chapter ${ch.id} should have exactly 2 mini-bosses`);
    assert.equal(mainBossCount, 1, `Chapter ${ch.id} should have exactly 1 main boss`);
  }
});

test('forest archer fires faster arrows with exact 18 damage', () => {
  const rapidSpec = ENEMY_ATTACK_SPECS.rapid_arrow;
  const fanSpec = ENEMY_ATTACK_SPECS.arrow_fan;
  const orbSpec = ENEMY_ATTACK_SPECS.ember_orb;

  assert.equal(rapidSpec.damage, 18);
  assert.equal(fanSpec.damage, 18);
  assert.ok(rapidSpec.windup < orbSpec.windup);
  assert.ok(rapidSpec.recovery < orbSpec.recovery);

  const archer = createEnemyForWave('fa1', 'forest_archer', 0, -12);
  assert.equal(archer.attackType, 'rapid_arrow');
});

test('all 29 enemy archetypes and all chapter attack types produce valid combat states and poses', () => {
  const allArchetypes: EnemyArchetype[] = [
    'hollow',
    'sentinel',
    'pyromancer',
    'ash_hound',
    'frost_stalker',
    'bone_lancer',
    'ember_brute',
    'forest_archer',
    'moss_stalker',
    'swamp_croc',
    'silent_assassin',
    'miniboss_iron_warden',
    'miniboss_cinder_witch',
    'miniboss_frost_duelist',
    'miniboss_crimson_reaper',
    'miniboss_magma_colossus',
    'miniboss_void_paladin',
    'miniboss_thorn_ranger',
    'miniboss_ancient_treant',
    'miniboss_bog_warden',
    'miniboss_mire_hag',
    'miniboss_shadow_blade',
    'miniboss_silent_warden',
    'boss_malakor',
    'boss_veldris',
    'boss_kaelgor',
    'boss_sylvarok',
    'boss_kroxar',
    'boss_kage',
  ];
  for (const arch of allArchetypes) {
    const enemy = createEnemyForWave(`test_${arch}`, arch, 0, -8);
    assert.ok(enemy.maxHp > 0 && enemy.radius > 0 && enemy.name.length > 0);
  }

  const newAttacks: EnemyAttackType[] = [
    'claw_pounce',
    'twin_flurry',
    'spear_skewer',
    'mace_crush',
    'scythe_reap',
    'frost_barrage',
    'rapid_arrow',
    'arrow_fan',
    'backhand_sweep',
    'ground_eruption',
    'spin_slash',
    'dash_uppercut',
    'croc_bullet_lunge',
    'croc_tail_whip',
    'croc_boss_claw_swipe',
    'croc_boss_tail_whip',
    'croc_boss_arm_charge',
    'croc_boss_bite_grab',
    'dagger_double_slash',
    'shuriken_fan',
    'shadow_x_dash',
  ];
  const pose = createDefaultPose();
  for (const atk of newAttacks) {
    const e = createEnemyForWave('atk_test', 'boss_kage', 0, -8);
    e.action = 'active';
    e.attackType = atk;
    e.actionTimer = 0.12;
    const p = { ...computeEnemyPose(e, 1, 0.5, 1.0, pose) };
    assert.ok(Number.isFinite(p.chestPitch) && Number.isFinite(p.rShoulderX) && Number.isFinite(p.tailYaw));
  }
});

test('all 6 main bosses each have 2 strictly unique signature attacks with zero overlap and bespoke animations', () => {
  const allSigs = Object.values(MAIN_BOSS_SIGNATURE_ATTACKS).flat();
  assert.equal(allSigs.length, 12);
  assert.equal(new Set(allSigs).size, 12);

  const pose = createDefaultPose();

  // 1. Malakor Sky Leap Stun: high airborne pelvisYOffset during late windup
  const malakor = createEnemyForWave('m1', 'boss_malakor', 0, -10);
  malakor.attackType = 'malakor_sky_leap_stun';
  malakor.action = 'windup';
  malakor.actionTimer = ENEMY_ATTACK_SPECS.malakor_sky_leap_stun.windup * 0.65;
  const skyPose = { ...computeEnemyPose(malakor, 0, 0, 1.0, pose) };
  assert.ok(skyPose.pelvisYOffset > 2.0, 'Sky leap should vault boss high into the air');

  // 2. Malakor Triple Combo: 3 distinct beats across active window
  malakor.attackType = 'malakor_triple_combo';
  malakor.action = 'active';
  malakor.actionTimer = ENEMY_ATTACK_SPECS.malakor_triple_combo.active * 0.15;
  const mBeat1 = { ...computeEnemyPose(malakor, 0, 0, 1.0, pose) };
  malakor.actionTimer = ENEMY_ATTACK_SPECS.malakor_triple_combo.active * 0.50;
  const mBeat2 = { ...computeEnemyPose(malakor, 0, 0, 1.0, pose) };
  malakor.actionTimer = ENEMY_ATTACK_SPECS.malakor_triple_combo.active * 0.85;
  const mBeat3 = { ...computeEnemyPose(malakor, 0, 0, 1.0, pose) };
  assert.ok(mBeat1.slashRotZ < 0 && mBeat2.slashRotZ > 0 && mBeat3.snapSpin && mBeat3.pelvisYaw > 0.5);

  // 3. Veldris Dash Slash & Backstep Sweep
  const veldris = createEnemyForWave('v1', 'boss_veldris', 0, -10);
  assert.ok(ENEMY_ATTACK_SPECS.veldris_dash_slash.lungeSpeed >= 20);
  veldris.attackType = 'veldris_dash_slash';
  veldris.action = 'active';
  veldris.actionTimer = ENEMY_ATTACK_SPECS.veldris_dash_slash.active * 0.5;
  const vDash = { ...computeEnemyPose(veldris, 0, 0, 1.0, pose) };
  assert.ok(vDash.slashVisible && vDash.slashScale >= 1.6);

  veldris.attackType = 'veldris_backstep_sweep';
  veldris.action = 'windup';
  veldris.actionTimer = ENEMY_ATTACK_SPECS.veldris_backstep_sweep.windup * 0.38;
  const vBackWindup = { ...computeEnemyPose(veldris, 0, 0, 1.0, pose) };
  assert.ok(vBackWindup.pelvisYOffset > 0.4);
  veldris.action = 'active';
  veldris.actionTimer = ENEMY_ATTACK_SPECS.veldris_backstep_sweep.active * 0.5;
  const vBackSweep = { ...computeEnemyPose(veldris, 0, 0, 1.0, pose) };
  assert.ok(vBackSweep.slashVisible && vBackSweep.slashScale >= 1.7);

  // 4. Kaelgor Grab Throw & Magma Eruption
  const kaelgor = createEnemyForWave('k1', 'boss_kaelgor', 0, -10);
  kaelgor.attackType = 'kaelgor_grab_throw';
  kaelgor.action = 'windup';
  kaelgor.actionTimer = ENEMY_ATTACK_SPECS.kaelgor_grab_throw.windup * 0.9;
  const kGrabWindup = { ...computeEnemyPose(kaelgor, 0, 0, 1.0, pose) };
  assert.ok(kGrabWindup.lShoulderZ > 0.9 && kGrabWindup.rShoulderZ < -0.9);

  kaelgor.attackType = 'kaelgor_magma_eruption';
  kaelgor.action = 'active';
  kaelgor.actionTimer = ENEMY_ATTACK_SPECS.kaelgor_magma_eruption.active * 0.5;
  const kErupt = { ...computeEnemyPose(kaelgor, 0, 0, 1.0, pose) };
  assert.ok(kErupt.slashVisible && kErupt.slashScale >= 1.5);

  // 5. Sylvarok Backflip Heavy Arrow & Predator Blitz
  const sylvarok = createEnemyForWave('sy1', 'boss_sylvarok', 0, -10);
  sylvarok.attackType = 'sylvarok_backflip_heavy_arrow';
  sylvarok.action = 'windup';
  sylvarok.actionTimer = ENEMY_ATTACK_SPECS.sylvarok_backflip_heavy_arrow.windup * 0.35;
  const syFlip = { ...computeEnemyPose(sylvarok, 0, 0, 1.0, pose) };
  assert.ok(syFlip.snapSpin && syFlip.pelvisPitch < -1.0 && syFlip.pelvisYOffset > 0.6);

  sylvarok.attackType = 'sylvarok_predator_blitz';
  sylvarok.action = 'active';
  sylvarok.actionTimer = ENEMY_ATTACK_SPECS.sylvarok_predator_blitz.active * 0.5;
  const syBlitzMid = { ...computeEnemyPose(sylvarok, 0, 0, 1.0, pose) };
  assert.ok(syBlitzMid.snapSpin && syBlitzMid.pelvisYaw > 0.5);
});

test('grab throw inflicts 1.3s player ragdoll with tumbling pose, and sky leap inflicts stun unless i-framed', () => {
  const stats = createInitialPlayerStats();
  stats.iFrameActive = true;
  const dodged = applyGrabThrowToPlayer(stats, 38, 1.3);
  assert.equal(dodged.grabbed, false);
  assert.equal(stats.hp, stats.maxHp);

  stats.iFrameActive = false;
  const grabbed = applyGrabThrowToPlayer(stats, 38, 1.3);
  assert.equal(grabbed.grabbed, true);
  assert.equal(grabbed.hpDamage, 38);
  assert.equal(stats.action, 'ragdoll');
  assert.equal(stats.actionDuration, 1.3);

  const pose = createDefaultPose();
  stats.actionTimer = 0.45;
  const ragAir = { ...computePlayerPose(stats, 10, 0, 1.0, pose) };
  assert.ok(ragAir.snapSpin && Math.abs(ragAir.pelvisPitch) > 1.5 && Math.abs(ragAir.pelvisRoll) > 0.05);

  const stunStats = createInitialPlayerStats();
  assert.equal(applyStunToPlayer(stunStats, 1.05), true);
  assert.equal(stunStats.action, 'stagger');
  assert.equal(stunStats.actionDuration, 1.05);
});

test('player stamina is increased by 1/4 (125), guard holds shield flat upright forward, and parry success flicks shield forward', () => {
  const stats = createInitialPlayerStats();
  assert.equal(stats.maxStamina, 125);
  assert.equal(stats.stamina, 125);

  const pose = createDefaultPose();
  stats.action = 'guard';
  stats.parryActive = true;
  stats.guardHeldTime = 0.08;
  const guardPose = { ...computePlayerPose(stats, 0, 0, 1.0, pose) };
  // Combined Y aligns shield face normal (+X) straight to +Z (-PI/2)
  assert.ok(Math.abs((guardPose.lShoulderY + guardPose.lElbowY) - (-Math.PI / 2)) < 0.01);
  // Combined Z cancels chestPitch so shield stands dead vertical and flat
  assert.ok(Math.abs((guardPose.lShoulderZ + guardPose.lElbowZ) - guardPose.chestPitch) < 0.01);

  // Upon successful parry, shield thrusts and flicks forward
  stats.parrySuccessTimer = 0.24;
  const parryPose = { ...computePlayerPose(stats, 0, 0, 1.0, pose) };
  assert.ok(parryPose.lShoulderZ > guardPose.lShoulderZ + 0.2);
  assert.ok(parryPose.lElbowZ < guardPose.lElbowZ - 0.2);
  assert.ok(parryPose.chestYaw < -0.15);
});

test('computeParryLensFovOffset produces smooth transient pulse and returns 0 when inactive', async () => {
  const { computeParryLensFovOffset, PARRY_LENS_PULSE_DURATION } = await import('./combatLogic');
  assert.equal(computeParryLensFovOffset(0, 'parry'), 0);
  assert.equal(computeParryLensFovOffset(-0.1, 'stance_break'), 0);
  const midParry = computeParryLensFovOffset(PARRY_LENS_PULSE_DURATION * 0.5, 'parry');
  const midBreak = computeParryLensFovOffset(PARRY_LENS_PULSE_DURATION * 0.5, 'stance_break');
  assert.ok(midParry > 0.5 && midParry <= 2.2);
  assert.ok(midBreak > midParry);
});

test('jump costs stamina, produces tucked leap & jump_slam overhead downward cleave poses', () => {
  const stats = createInitialPlayerStats();
  assert.equal(COSTS.jump, 14);
  assert.equal(PLAYER_ATTACKS.jump_slam.staminaCost, COSTS.jumpSlam);

  assert.equal(consumeStamina(stats, COSTS.jump), true);
  assert.equal(stats.stamina, 125 - COSTS.jump);

  const pose = createDefaultPose();
  stats.action = 'jump';
  stats.actionTimer = 0.25;
  stats.actionDuration = 0.72;
  const jumpPose = { ...computePlayerPose(stats, 0, 0, 1.0, pose) };
  assert.ok(jumpPose.lHipX < -0.5 && jumpPose.lKneeX > 0.7 && jumpPose.rKneeX > 0.7);
  assert.equal(jumpPose.slashVisible, false);

  stats.action = 'jump_slam';
  stats.actionDuration = PLAYER_ATTACKS.jump_slam.duration;
  stats.actionTimer =
    (PLAYER_ATTACKS.jump_slam.windupEnd + PLAYER_ATTACKS.jump_slam.activeEnd) * 0.5;
  const slamPose = { ...computePlayerPose(stats, 0, 0, 1.0, pose) };
  assert.equal(slamPose.slashVisible, true);
  assert.ok(Math.abs(slamPose.slashRotZ - Math.PI / 2) < 0.01);
  assert.ok(slamPose.slashScale >= 1.25);
});

test('jumping above JUMP_EVADE_MIN_Y evades horizontal sweeps but not vertical slams or orbs', () => {
  assert.ok(HORIZONTAL_SWEEP_ATTACKS.has('boss_cleave'));
  assert.ok(HORIZONTAL_SWEEP_ATTACKS.has('veldris_backstep_sweep'));
  assert.equal(isHorizontalSweepAttack('overhead_slam'), false);

  // Airborne above threshold evades horizontal sweeps
  const statsAir = createInitialPlayerStats();
  const evadedBossCleave = resolveIncomingPlayerHit(
    statsAir,
    38,
    42,
    0,
    -4,
    0,
    0,
    Math.PI,
    true,
    JUMP_EVADE_MIN_Y + 0.2,
    'boss_cleave',
  );
  assert.equal(evadedBossCleave.outcome, 'evaded');
  assert.equal(evadedBossCleave.hpDamage, 0);
  assert.equal(statsAir.hp, statsAir.maxHp);

  const evadedVeldrisSweep = resolveIncomingPlayerHit(
    statsAir,
    40,
    44,
    0,
    -4,
    0,
    0,
    Math.PI,
    true,
    JUMP_EVADE_MIN_Y,
    'veldris_backstep_sweep',
  );
  assert.equal(evadedVeldrisSweep.outcome, 'evaded');

  // Grounded (playerY = 0) gets hit by horizontal sweep
  const statsGround = createInitialPlayerStats();
  const hitGround = resolveIncomingPlayerHit(
    statsGround,
    24,
    26,
    0,
    -3,
    0,
    0,
    Math.PI,
    true,
    0,
    'slash_combo',
  );
  assert.equal(hitGround.outcome, 'hit');
  assert.equal(hitGround.hpDamage, 24);

  // Non-sweep vertical slam is NOT evaded purely by jump height
  const statsSlam = createInitialPlayerStats();
  const hitSlam = resolveIncomingPlayerHit(
    statsSlam,
    42,
    52,
    0,
    -3,
    0,
    0,
    Math.PI,
    true,
    JUMP_EVADE_MIN_Y + 0.3,
    'overhead_slam',
  );
  assert.equal(hitSlam.outcome, 'hit');
  assert.equal(hitSlam.hpDamage, 42);
});

test('hudLayout creates valid landscape/portrait defaults and clamps/sanitizes positions & scales', () => {
  const landscape = createDefaultHudLayout(false);
  const portrait = createDefaultHudLayout(true);

  for (const id of HUD_CONTROL_ORDER) {
    assert.ok(landscape.controls[id]);
    assert.ok(portrait.controls[id]);
    assert.ok(landscape.controls[id].x >= 5 && landscape.controls[id].x <= 95);
    assert.ok(portrait.controls[id].y >= 14 && portrait.controls[id].y <= 95);
  }
  // Portrait and landscape place jump/joystick distinctly
  assert.notDeepEqual(landscape.controls.jump, portrait.controls.jump);

  const clamped = clampHudButtonConfig({ x: -20, y: 120, scale: 3.5 });
  assert.equal(clamped.x, 5);
  assert.equal(clamped.y, 95);
  assert.equal(clamped.scale, 1.65);

  const sanitized = sanitizeHudLayout(
    {
      topUtilityScale: 99,
      controls: {
        jump: { x: 200, y: 2, scale: 0.1 },
      },
    },
    false,
  );
  assert.equal(sanitized.topUtilityScale, 1.4);
  assert.equal(sanitized.hapticsEnabled, true);
  assert.equal(sanitized.controls.jump.x, 95);
  assert.equal(sanitized.controls.jump.y, 14);
  assert.equal(sanitized.controls.jump.scale, 0.65);
  assert.deepEqual(sanitized.controls.light, landscape.controls.light);

  const hapticsOff = sanitizeHudLayout({ hapticsEnabled: false }, false);
  assert.equal(hapticsOff.hapticsEnabled, false);
});

test('player and enemy rigs expose all 15 articulated joint pivots including leftWristPivot', () => {
  const dummyTex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  const playerRig = createPlayerKnightRig(dummyTex, dummyTex);
  const bossRig = createEnemyRig('boss_malakor', dummyTex, dummyTex);

  const jointKeys = [
    'pelvisPivot',
    'chestPivot',
    'headGroup',
    'leftShoulderPivot',
    'leftElbowPivot',
    'leftWristPivot',
    'rightShoulderPivot',
    'rightElbowPivot',
    'weaponPivot',
    'leftHipPivot',
    'leftKneePivot',
    'leftAnklePivot',
    'rightHipPivot',
    'rightKneePivot',
    'rightAnklePivot',
  ] as const;

  for (const rig of [playerRig, bossRig]) {
    for (const key of jointKeys) {
      assert.ok(rig[key] instanceof THREE.Group, `missing joint ${key}`);
    }
    assert.ok(rig.leftElbowPivot.children.includes(rig.leftWristPivot));
    assert.ok(rig.rightElbowPivot.children.includes(rig.weaponPivot));
  }
});

test('player 15-joint locomotion differentiates idle, slow walk, brisk run, strafe, and flat-shield guard-march', () => {
  const stats = createInitialPlayerStats();
  const pose = createDefaultPose();

  // Idle -> Walk -> Run progression across pelvis, chest, head, arms, wrists, hips, knees, ankles
  const walkPeak = { ...computePlayerPose(stats, 2.4, Math.PI * 0.5, 1.0, pose, 2.4, 0) };
  const runPeak = { ...computePlayerPose(stats, 6.1, Math.PI * 0.5, 1.0, pose, 6.1, 0) };
  const runRollSample = { ...computePlayerPose(stats, 6.1, Math.PI * 0.2, 1.0, pose, 6.1, 0) };
  const runSwing = { ...computePlayerPose(stats, 6.1, Math.PI, 1.0, pose, 6.1, 0) };

  assert.ok(Math.abs(runPeak.lHipX) > Math.abs(walkPeak.lHipX));
  assert.ok(runPeak.chestPitch > walkPeak.chestPitch);
  assert.ok(Math.abs(runPeak.pelvisYaw) > Math.abs(walkPeak.pelvisYaw));
  assert.ok(runSwing.lKneeX > 0.85, 'mid-swing leg tucks knee clearly off floor');
  assert.ok(Math.abs(runPeak.lWristX) > 0.01 && Math.abs(runPeak.weaponYaw) > 0.1);
  assert.ok(Math.abs(runRollSample.headRoll) > 0.01);

  // Lateral strafe engages alternating hip abduction (lHipZ / rHipZ) without crossing legs, plus torso bank (chestRoll)
  const strafeRightA = { ...computePlayerPose(stats, 5.4, Math.PI * 0.5, 1.0, pose, 0, 5.4) };
  const strafeRightB = { ...computePlayerPose(stats, 5.4, Math.PI * 1.5, 1.0, pose, 0, 5.4) };
  const strafeLeft = { ...computePlayerPose(stats, 5.4, Math.PI * 0.5, 1.0, pose, 0, -5.4) };
  assert.ok(strafeRightA.lHipZ > 0.22 && strafeRightA.lHipZ > strafeRightA.rHipZ);
  assert.ok(strafeRightB.rHipZ < -0.22 && strafeRightB.lHipZ > strafeRightB.rHipZ);
  assert.ok(strafeRightA.chestRoll > 0.08 && strafeLeft.chestRoll < -0.08);

  // Guard-march moves legs while preserving dead-flat forward shield alignment
  stats.action = 'guard';
  const guardPhaseA = { ...computePlayerPose(stats, 3.2, Math.PI * 0.5, 1.0, pose, 3.2, 0) };
  const guardPhaseB = { ...computePlayerPose(stats, 3.2, Math.PI * 1.5, 1.0, pose, 3.2, 0) };
  assert.ok(Math.abs(guardPhaseA.lHipX - guardPhaseB.lHipX) > 0.5);
  assert.ok(Math.abs((guardPhaseA.lShoulderY + guardPhaseA.lElbowY) - (-Math.PI / 2)) < 0.01);
  assert.ok(Math.abs((guardPhaseA.lShoulderZ + guardPhaseA.lElbowZ) - guardPhaseA.chestPitch) < 0.01);
});

test('monsters and all 4 main bosses have distinct 15-joint walking gaits with finite joint angles', () => {
  const pose = createDefaultPose();
  const sampleAt = (archetype: EnemyArchetype, phase: number, speed = 3.6) => {
    const enemy = createEnemyForWave('test_enemy', archetype, 0, 0);
    enemy.action = 'approach';
    return { ...computeEnemyPose(enemy, speed, phase, 1.2, pose, speed, 0) };
  };

  // Monster family differentiation
  const hollow = sampleAt('hollow', Math.PI * 0.5);
  const hound = sampleAt('ash_hound', Math.PI * 0.5);
  const pyro = sampleAt('pyromancer', Math.PI * 0.5);
  const archer = sampleAt('forest_archer', Math.PI * 0.5);
  const brute = sampleAt('ember_brute', Math.PI * 0.5);

  assert.ok(Math.abs(hollow.headRoll) > 0.15, 'hollow shambles with crooked neck');
  assert.ok(Math.abs(hollow.lHipX) < Math.abs(hollow.rHipX), 'hollow limps asymmetrically');
  assert.ok(hound.chestPitch > 0.5 && hound.pelvisYOffset < -0.1, 'ash_hound prowls low');
  assert.ok(pyro.pelvisYOffset > 0.05 && pyro.lAnkleX > 0.25, 'pyromancer hovers with pointed toes');
  assert.ok(archer.chestYaw > 0.35 && archer.headYaw < -0.35, 'archer glides sideways aiming ahead');
  assert.ok(brute.lHipZ >= 0.15 && brute.rHipZ <= -0.15, 'ember_brute walks with wide hulking stance');

  // 4 Main Chapter Bosses have distinct signature locomotion gaits
  const malakor = sampleAt('boss_malakor', Math.PI * 0.5);
  const veldris = sampleAt('boss_veldris', Math.PI * 0.5);
  const kaelgor = sampleAt('boss_kaelgor', Math.PI * 0.5);
  const sylvarok = sampleAt('boss_sylvarok', Math.PI * 0.5);

  assert.ok(malakor.weaponYaw < -0.2 && malakor.chestYaw < -0.15);
  assert.ok(veldris.pelvisYOffset > 0 && veldris.headRoll < 0 && veldris.lHipZ < 0.08);
  assert.ok(kaelgor.lHipZ >= 0.16 && kaelgor.weaponPitch > Math.PI * 0.6);
  assert.ok(sylvarok.chestPitch > 0.22 && sylvarok.headPitch < -0.18 && sylvarok.rHipX < -0.45);

  // Verify every archetype produces valid finite angles across a full 0..2PI stride cycle
  const allBossesAndSamples: EnemyArchetype[] = [
    'hollow',
    'sentinel',
    'pyromancer',
    'ash_hound',
    'frost_stalker',
    'bone_lancer',
    'ember_brute',
    'forest_archer',
    'moss_stalker',
    'miniboss_crimson_reaper',
    'boss_malakor',
    'boss_veldris',
    'boss_kaelgor',
    'boss_sylvarok',
  ];
  for (const arch of allBossesAndSamples) {
    for (let i = 0; i < 8; i++) {
      const p = sampleAt(arch, (i / 8) * Math.PI * 2);
      const nums = [
        p.pelvisYOffset,
        p.pelvisPitch,
        p.pelvisYaw,
        p.pelvisRoll,
        p.chestPitch,
        p.chestYaw,
        p.chestRoll,
        p.headPitch,
        p.headYaw,
        p.headRoll,
        p.lWristX,
        p.lWristY,
        p.lWristZ,
        p.rElbowY,
        p.weaponPitch,
        p.weaponYaw,
        p.weaponRoll,
        p.lHipX,
        p.lHipZ,
        p.lKneeX,
        p.lAnkleX,
        p.rHipX,
        p.rHipZ,
        p.rKneeX,
        p.rAnkleX,
      ];
      for (const v of nums) {
        assert.ok(Number.isFinite(v), `non-finite joint value for ${arch}`);
      }
      const pelvisY = computeGroundedPelvisY(p.lHipX, p.lKneeX, p.rHipX, p.rKneeX, 1, p.pelvisYOffset);
      assert.ok(Number.isFinite(pelvisY) && pelvisY >= 0.22);
    }
  }
});

test('Chapter 5 swamp_croc and unarmed bipedal boss_kroxar rigs, attacks, speeds, and tail whip ragdoll match specs', () => {
  const dummyTex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  const crocRig = createEnemyRig('swamp_croc', dummyTex, dummyTex);
  const kroxarRig = createEnemyRig('boss_kroxar', dummyTex, dummyTex);

  assert.ok(crocRig.tailPivot instanceof THREE.Group, 'swamp_croc must have articulated tailPivot');
  assert.ok(kroxarRig.tailPivot instanceof THREE.Group, 'boss_kroxar must have articulated tailPivot');
  // Unarmed Kroxar claws contain only 3 natural finger claw cones on bare fist, no handheld weapon
  assert.equal(kroxarRig.weaponPivot.children.length, 3);

  // Crocodile specs
  assert.equal(ENEMY_ATTACK_SPECS.croc_bullet_lunge.lungeSpeed, MAGE_ORB_SPEED);
  assert.equal(ENEMY_ATTACK_SPECS.croc_bullet_lunge.damage, 25);
  assert.equal(CROC_MISS_STUN_SEC, 1.0);
  assert.equal(ENEMY_ATTACK_SPECS.croc_tail_whip.damage, 18);

  // Boss Kroxar specs
  assert.equal(ENEMY_ATTACK_SPECS.croc_boss_claw_swipe.damage, 34);
  assert.equal(ENEMY_ATTACK_SPECS.croc_boss_tail_whip.damage, 30);
  assert.equal(CROC_BOSS_TAIL_RAGDOLL_SEC, 2.0);
  assert.equal(ENEMY_ATTACK_SPECS.croc_boss_arm_charge.damage, 50);
  assert.equal(ENEMY_ATTACK_SPECS.croc_boss_arm_charge.lungeSpeed, KROXAR_ARM_CHARGE_SPEED);
  assert.ok(KROXAR_ARM_CHARGE_SPEED > FOREST_ARROW_SPEED, 'Arm charge must be faster than forest arrows');
  assert.equal(ENEMY_ATTACK_SPECS.croc_boss_bite_grab.damage, QTE_FAIL_BITE_DAMAGE);
  assert.equal(QTE_FAIL_BITE_DAMAGE, 60);

  // Kroxar arm charge shields right arm across the front
  const pose = createDefaultPose();
  const kroxar = createEnemyForWave('kr1', 'boss_kroxar', 0, -10);
  kroxar.attackType = 'croc_boss_arm_charge';
  kroxar.action = 'active';
  kroxar.actionTimer = ENEMY_ATTACK_SPECS.croc_boss_arm_charge.active * 0.5;
  const chargePose = { ...computeEnemyPose(kroxar, 28, 0, 1.0, pose) };
  assert.ok(chargePose.rShoulderX < -1.0 && chargePose.rShoulderY > 0.7 && chargePose.chestPitch > 0.35);

  // Tail whip swings tail strongly during active frame
  kroxar.attackType = 'croc_boss_tail_whip';
  kroxar.action = 'active';
  kroxar.actionTimer = ENEMY_ATTACK_SPECS.croc_boss_tail_whip.active * 0.5;
  const tailPose = { ...computeEnemyPose(kroxar, 0, 0, 1.0, pose) };
  assert.ok(tailPose.snapSpin && tailPose.pelvisYaw > Math.PI && Math.abs(tailPose.tailYaw) > 0.4);
});

test('Chapter 5 Kroxar QTE minigame resolves success (1s boss stun) or 5s timeout (60 dmg bite)', () => {
  assert.equal(QTE_GRAB_DURATION, 5.0);
  assert.equal(QTE_SUCCESS_BOSS_STUN, 1.0);

  // Success path: mashing fills bar to 100 before 5s
  const qteWin = createQteState();
  assert.equal(qteWin.active, true);
  assert.equal(qteWin.timeLeft, 5.0);
  for (let i = 0; i < 8; i++) {
    advanceQteMash(qteWin);
  }
  assert.equal(qteWin.progress, 100);
  assert.equal(tickQteState(qteWin, 0.016), 'success');

  // Timeout path: letting 5s expire without filling triggers timeout
  const qteLose = createQteState();
  advanceQteMash(qteLose); // partial mash
  let status: 'active' | 'success' | 'timeout' = 'active';
  for (let i = 0; i < 55; i++) {
    status = tickQteState(qteLose, 0.1);
    if (status !== 'active') break;
  }
  assert.equal(status, 'timeout');
  assert.equal(qteLose.timeLeft, 0);
});

test('crocodile and Kroxar rigs expose thick 3-joint articulated tails (tailPivot -> tailMidPivot -> tailTipPivot) with travelling wave animation', () => {
  const dummyTex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  const crocRig = createEnemyRig('swamp_croc', dummyTex, dummyTex);
  const kroxarRig = createEnemyRig('boss_kroxar', dummyTex, dummyTex);

  for (const rig of [crocRig, kroxarRig]) {
    assert.ok(rig.tailPivot instanceof THREE.Group);
    assert.ok(rig.tailMidPivot instanceof THREE.Group);
    assert.ok(rig.tailTipPivot instanceof THREE.Group);
    assert.ok(rig.tailPivot.children.includes(rig.tailMidPivot));
    assert.ok(rig.tailMidPivot.children.includes(rig.tailTipPivot));
  }

  const pose = createDefaultPose();
  const croc = createEnemyForWave('c_wave', 'swamp_croc', 0, 0);
  croc.action = 'approach';
  const walkA = { ...computeEnemyPose(croc, 3.2, Math.PI * 0.4, 1.0, pose, 3.2, 0) };
  assert.ok(
    Math.abs(walkA.tailYaw) > 0.05 &&
      Math.abs(walkA.tailMidYaw) > 0.05 &&
      Math.abs(walkA.tailTipYaw) > 0.05,
    '3 tail segments should sway cleanly while moving',
  );

  croc.action = 'active';
  croc.attackType = 'croc_tail_whip';
  croc.actionTimer = ENEMY_ATTACK_SPECS.croc_tail_whip.active * 0.5;
  const whip = { ...computeEnemyPose(croc, 0, 0, 1.0, pose) };
  assert.ok(
    Math.abs(whip.tailYaw) > 0.4 &&
      Math.abs(whip.tailMidYaw) > 0.25 &&
      Math.abs(whip.tailTipYaw) > 0.2,
    'tail whip must articulate all 3 tail joints',
  );
});

test('weapon shop validates prices, point accumulation, purchase deduction, equip state, and sanitization', () => {
  assert.equal(WEAPON_CATALOG.sword.price, 0);
  assert.equal(WEAPON_CATALOG.dual_blades.price, 18000);
  assert.equal(WEAPON_CATALOG.greathammer.price, 23000);
  assert.equal(WEAPON_CATALOG.bow.price, 20000);

  let profile = createDefaultShopProfile();
  assert.equal(profile.equippedWeapon, 'sword');
  assert.deepEqual(profile.unlockedWeapons, ['sword']);

  // Cannot buy without enough points
  const failBuy = purchaseWeaponInProfile(profile, 'dual_blades');
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.reason, 'insufficient_points');
  assert.equal(failBuy.profile.equippedWeapon, 'sword');

  // Earn points & purchase Dual Blades (18000) and Bow (20000)
  profile = addPointsToShopProfile(profile, 40000);
  assert.equal(profile.points, 40000);

  const buyDual = purchaseWeaponInProfile(profile, 'dual_blades');
  assert.equal(buyDual.ok, true);
  assert.equal(buyDual.profile.points, 22000);
  assert.equal(buyDual.profile.equippedWeapon, 'dual_blades');
  assert.ok(buyDual.profile.unlockedWeapons.includes('dual_blades'));

  const buyBow = purchaseWeaponInProfile(buyDual.profile, 'bow');
  assert.equal(buyBow.ok, true);
  assert.equal(buyBow.profile.points, 2000);
  assert.equal(buyBow.profile.equippedWeapon, 'bow');

  // Cannot equip unowned greathammer
  const equipLocked = equipWeaponInProfile(buyBow.profile, 'greathammer');
  assert.equal(equipLocked.ok, false);
  assert.equal(equipLocked.profile.equippedWeapon, 'bow');

  // Can switch back to sword or dual_blades
  const equipDual = equipWeaponInProfile(buyBow.profile, 'dual_blades');
  assert.equal(equipDual.ok, true);
  assert.equal(equipDual.profile.equippedWeapon, 'dual_blades');

  // Sanitization rejects invalid weapon IDs and negative points
  const sanitized = sanitizeShopProfile({
    points: -500,
    unlockedWeapons: ['sword', 'hacked_gun'],
    equippedWeapon: 'hacked_gun',
  });
  assert.equal(sanitized.points, 0);
  assert.deepEqual(sanitized.unlockedWeapons, ['sword']);
  assert.equal(sanitized.equippedWeapon, 'sword');
});

test('dual blades, greathammer, and bow match exact speed, damage, stamina, range, jump, and rig rules', () => {
  // 1. Song Đao: 1.6x faster, 2/3 sword damage, weaker jump_slam, 3/4 range
  const swordL1 = getPlayerAttackSpec('sword', 'light_1');
  const dualL1 = getPlayerAttackSpec('dual_blades', 'light_1');
  assert.ok(Math.abs(dualL1.duration - swordL1.duration / 1.6) < 0.005);
  assert.equal(dualL1.damage, Math.round(swordL1.damage * (2 / 3)));
  assert.ok(Math.abs(dualL1.range - swordL1.range * 0.75) < 0.005);

  const swordJump = getPlayerAttackSpec('sword', 'jump_slam');
  const dualJump = getPlayerAttackSpec('dual_blades', 'jump_slam');
  assert.ok(dualJump.damage < swordJump.damage);
  assert.equal(canWeaponJumpAttack('dual_blades'), true);

  // 2. Búa Trảm: slower than sword, 2x stamina, rebalanced damage (light=40, heavy=86, jump=98)
  const hammerL1 = getPlayerAttackSpec('greathammer', 'light_1');
  const hammerH1 = getPlayerAttackSpec('greathammer', 'heavy');
  const hammerJump = getPlayerAttackSpec('greathammer', 'jump_slam');
  assert.ok(hammerL1.duration > swordL1.duration);
  assert.equal(hammerL1.staminaCost, swordL1.staminaCost * 2);
  assert.equal(hammerH1.staminaCost, PLAYER_ATTACKS.heavy.staminaCost * 2);
  assert.equal(hammerJump.staminaCost, swordJump.staminaCost * 2);
  assert.equal(hammerL1.damage, 40);
  assert.equal(hammerH1.damage, 86);
  assert.equal(hammerJump.damage, 98);

  // 3. Cung: 25-110 charge over 0..3s, light stamina == sword, +20% speed, NO jump attack, heavy 3x stamina
  assert.equal(BOW_LIGHT_STAMINA_COST, COSTS.light);
  assert.equal(BOW_HEAVY_STAMINA_COST, COSTS.light * 3);
  assert.equal(getPlayerMoveSpeedMultiplier('bow'), 1.2);
  assert.equal(getPlayerMoveSpeedMultiplier('sword'), 1.0);
  assert.equal(canWeaponJumpAttack('bow'), false);
  assert.equal(computeBowChargeDamage(0), BOW_MIN_DAMAGE);
  assert.equal(computeBowChargeDamage(BOW_MAX_CHARGE_SEC), BOW_MAX_DAMAGE);
  assert.equal(computeBowChargeDamage(10), BOW_MAX_DAMAGE);
  const midDmg = computeBowChargeDamage(BOW_MAX_CHARGE_SEC * 0.5);
  assert.ok(midDmg > BOW_MIN_DAMAGE && midDmg < BOW_MAX_DAMAGE);

  // Bow pose states produce finite draw & backstep leap poses
  const stats = createInitialPlayerStats();
  const pose = createDefaultPose();
  stats.action = 'bow_charge';
  stats.actionTimer = 1.5;
  const chargePose = { ...computePlayerPose(stats, 0, 0, 1.0, pose, 0, 0, 'bow', 0.5) };
  assert.ok(chargePose.lShoulderX < -1.1 && chargePose.chestYaw < -0.35 && chargePose.headYaw > 0.35);

  stats.action = 'bow_heavy_backstep';
  stats.actionDuration = 0.58;
  stats.actionTimer = 0.25;
  const backstepPose = { ...computePlayerPose(stats, 0, 0, 1.0, pose, 0, 0, 'bow', 0) };
  assert.ok(backstepPose.pelvisYOffset > 0.25 && backstepPose.lShoulderX < -1.1);

  // Distinct 3D rigs per weapon
  const dummyTex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  const dualRig = createPlayerKnightRig(dummyTex, dummyTex, 'dual_blades');
  const hammerRig = createPlayerKnightRig(dummyTex, dummyTex, 'greathammer');
  const bowRig = createPlayerKnightRig(dummyTex, dummyTex, 'bow');
  assert.ok(dualRig.weaponPivot.children.length > 0 && dualRig.leftWristPivot.children.length > 2);
  assert.ok(hammerRig.weaponPivot.children.length >= 5);
  assert.ok(bowRig.leftWristPivot.children.length > 2);
});

test('all 6 chapter maps define distinct terrain heightfields and obstacle clearance from spawns', () => {
  const sampleCoords: Array<[number, number]> = [
    [0, 0],
    [0, 14.5],
    [12.5, -2.0],
    [18.0, 0],
    [-11.8, -1.2],
  ];

  const profiles = CAMPAIGN_CHAPTERS.map((_, chIdx) =>
    sampleCoords.map(([x, z]) => Number(getChapterGroundHeight(chIdx, x, z).toFixed(3))),
  );

  // Every map has a unique topographical elevation profile
  const serialized = profiles.map((p) => JSON.stringify(p));
  assert.equal(new Set(serialized).size, 6, 'All 6 maps must have distinct terrain topographies');

  // Verify specific landforms per map
  assert.ok(getChapterGroundHeight(0, 0, 0) > 0.3, 'Map 1 central dais should be elevated');
  assert.ok(getChapterGroundHeight(1, 0, 0) < -0.15, 'Map 2 central ice lake should be sunken');
  assert.ok(
    getChapterGroundHeight(1, 18, 0) > getChapterGroundHeight(1, 0, 0) + 0.5,
    'Map 2 outer snow rim rises above ice lake',
  );
  assert.ok(
    getChapterGroundHeight(2, 0, 0) > 0.4 &&
      getChapterGroundHeight(2, 13.5, 13.5) < getChapterGroundHeight(2, 19.5, 0),
    'Map 3 forge dais elevated above diagonal lava moat while causeway bridges stay above moat',
  );
  assert.ok(
    getChapterGroundHeight(3, 12.5, -2.0) > getChapterGroundHeight(3, 0, 0) + 0.5,
    'Map 4 eastern jungle knoll rises smoothly above sunken winding trail',
  );
  assert.ok(
    getChapterGroundHeight(4, 0, 13.5) > 0.05 && getChapterGroundHeight(4, 14.5, -13.5) < -0.05,
    'Map 5 swamp islands rise above submerged toxic bog hollows',
  );

  // Obstacles never overlap player spawn (0, 14.5), bonfire (-4.8, 11.5), or stage enemy spawns
  for (let chIdx = 0; chIdx < CAMPAIGN_CHAPTERS.length; chIdx++) {
    const obsList = getChapterObstacles(chIdx);
    assert.ok(obsList.length >= 6);
    for (const obs of obsList) {
      assert.ok(Math.hypot(obs.x - 0, obs.z - 14.5) > obs.radius + 1.8, 'Clear of player spawn');
      assert.ok(Math.hypot(obs.x + 4.8, obs.z - 11.5) > obs.radius + 1.5, 'Clear of bonfire');
      for (const st of CAMPAIGN_CHAPTERS[chIdx].stages) {
        for (const sp of st.spawns) {
          assert.ok(
            Math.hypot(obs.x - sp.x, obs.z - sp.z) > obs.radius + 1.6,
            `Ch${chIdx + 1} stage ${st.wave} spawn clear of obstacle`,
          );
        }
      }
    }
  }
});

test('map environmental effects apply ice slip, fire 1 dmg / 4s burn, and swamp 20% speed penalty', () => {
  // Map 2 (Ice, index 1): reduced acceleration/stop damping -> slippery momentum
  const iceSpec = getMapEnvironmentSpec(1);
  assert.equal(iceSpec.isSlippery, true);
  assert.equal(iceSpec.accelDamping, ICE_MAP_ACCEL_DAMPING);
  assert.equal(iceSpec.stopDamping, ICE_MAP_STOP_DAMPING);
  assert.ok(iceSpec.accelDamping < NORMAL_ACCEL_DAMPING);
  assert.ok(iceSpec.stopDamping < NORMAL_STOP_DAMPING);
  assert.ok(iceSpec.effectLabel);

  // Map 3 (Fire, index 2): 1 damage every 4s
  const fireSpec = getMapEnvironmentSpec(2);
  assert.equal(fireSpec.burnDamage, FIRE_MAP_BURN_DAMAGE);
  assert.equal(fireSpec.burnIntervalSec, FIRE_MAP_BURN_INTERVAL_SEC);
  assert.equal(fireSpec.burnDamage, 1);
  assert.equal(fireSpec.burnIntervalSec, 4.0);

  let timer = 0;
  let totalBurnDmg = 0;
  for (let i = 0; i < 39; i++) {
    const step = tickEnvironmentHazard(timer, 0.1, 2);
    timer = step.nextTimer;
    totalBurnDmg += step.damageTriggered;
  }
  assert.equal(totalBurnDmg, 0, 'No burn damage before 4.0s elapse');

  const hit4s = tickEnvironmentHazard(timer, 0.15, 2);
  timer = hit4s.nextTimer;
  totalBurnDmg += hit4s.damageTriggered;
  assert.equal(totalBurnDmg, 1, 'Exactly 1 burn damage triggered at 4.0s');

  // Another 4s triggers second tick
  const hit8s = tickEnvironmentHazard(timer, 4.0, 2);
  assert.equal(hit8s.damageTriggered, 1);

  // Non-fire maps trigger 0 burn damage
  assert.equal(tickEnvironmentHazard(0, 10, 0).damageTriggered, 0);
  assert.equal(tickEnvironmentHazard(0, 10, 1).damageTriggered, 0);
  assert.equal(tickEnvironmentHazard(0, 10, 4).damageTriggered, 0);

  // Map 5 (Swamp, index 4): 20% movement speed reduction (0.8x) stacking cleanly with bow (+20%)
  const swampSpec = getMapEnvironmentSpec(4);
  assert.equal(swampSpec.moveSpeedMultiplier, SWAMP_MAP_MOVE_SPEED_MULT);
  assert.equal(swampSpec.moveSpeedMultiplier, 0.8);
  assert.equal(getEffectivePlayerMoveSpeedMultiplier('sword', 4), 0.8);
  assert.ok(Math.abs(getEffectivePlayerMoveSpeedMultiplier('bow', 4) - 1.2 * 0.8) < 0.0001);
  assert.equal(getEffectivePlayerMoveSpeedMultiplier('sword', 0), 1.0);
});

test('Chapter 3 boss lava arena kills player outside safe island and clamps boss strictly inside rim', () => {
  assert.equal(isChapterBossLavaArena(2, true), true);
  assert.equal(isChapterBossLavaArena(2, false), false);
  assert.equal(isChapterBossLavaArena(0, true), false);

  // Inside 16.5m island is safe; stepping past 16.5m triggers lava river death
  assert.equal(isPlayerInBossLavaRiver(2, true, 0, 11.5), false);
  assert.equal(isPlayerInBossLavaRiver(2, true, CH3_BOSS_LAVA_SAFE_RADIUS, 0), false);
  assert.equal(isPlayerInBossLavaRiver(2, true, CH3_BOSS_LAVA_SAFE_RADIUS + 0.5, 0), true);
  assert.equal(isPlayerInBossLavaRiver(2, false, 20, 0), false);

  // Boss Kaelgor is strictly clamped inside CH3_BOSS_LAVA_SAFE_RADIUS - radius - 0.35
  const clamped = clampBossInsideLavaEdge(2, true, 18.0, 12.0, 1.35);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= CH3_BOSS_LAVA_SAFE_RADIUS - 1.35 - 0.34);

  // Chapter 3 boss terrain drops sharply into sunken lava trench outside 16.5m; no inner pillars block edge
  assert.ok(getChapterGroundHeight(2, 0, 0, true) > 0.25);
  assert.ok(getChapterGroundHeight(2, 20, 0, true) < -0.35);
  assert.equal(getChapterObstacles(2, true).length, 0);

  // Chapter 1 castle boss arena has elevated Royal Throne dais at z = -15.5
  assert.ok(getChapterGroundHeight(0, 0, -15.5, true) > getChapterGroundHeight(0, 0, 0, true) + 0.3);
});

test('all 6 boss intro cutscenes evaluate distinct story beats, subtitles, poses, and actor rig hooks', () => {
  const dummyTex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  const veldrisRig = createEnemyRig('boss_veldris', dummyTex, dummyTex);
  const sylvarokRig = createEnemyRig('boss_sylvarok', dummyTex, dummyTex);
  assert.ok(veldrisRig.eyeMat instanceof THREE.MeshStandardMaterial);
  assert.ok(sylvarokRig.eyeMat instanceof THREE.MeshStandardMaterial);
  assert.ok(sylvarokRig.cutsceneArrowMesh instanceof THREE.Group);

  const pPose = createDefaultPose();
  const bPose = createDefaultPose();

  for (let ch = 0; ch < 6; ch++) {
    const cs = createBossCutsceneState(ch);
    assert.equal(cs.active, true);
    assert.ok(getBossCutsceneTitle(ch).length > 5);
    assert.ok(getBossCutsceneDuration(ch) >= 6.0);
    assert.ok(getBossCutsceneSubtitle(ch, 0.5).length > 5);
    const done = tickBossCutscene(cs, getBossCutsceneDuration(ch) + 0.5);
    assert.equal(done, true);
    assert.equal(cs.active, false);
  }

  // Ch1: Footsteps -> Malakor seated on throne (leg propped, hand propping chin) -> Sword point
  const c1Foot = evaluateBossCutsceneBeats(0, 0.8);
  const c1Throne = evaluateBossCutsceneBeats(0, 3.0);
  const c1Point = evaluateBossCutsceneBeats(0, 5.8);
  assert.equal(c1Foot.phase, 'footsteps');
  assert.equal(c1Throne.phase, 'throne_sit');
  assert.equal(c1Point.phase, 'sword_point');
  const b1Sit = { ...computeCutsceneBossPose(0, 3.0, bPose) };
  assert.ok(b1Sit.rHipX < -1.4 && b1Sit.lElbowX < -1.2, 'Malakor props leg & chin on throne');
  const b1Point = { ...computeCutsceneBossPose(0, 5.9, bPose) };
  assert.ok(b1Point.rShoulderX < -1.2 && b1Point.weaponPitch > Math.PI * 0.85);

  // Ch2: Ice cracks -> Shatters 100 shards -> Veldris kneels -> Stands -> Eye flare blue
  const c2Crack = evaluateBossCutsceneBeats(1, 1.2);
  const c2Shatter = evaluateBossCutsceneBeats(1, 2.4);
  const c2Eyes = evaluateBossCutsceneBeats(1, 6.2);
  assert.equal(c2Crack.iceBlockVisible, true);
  assert.ok(c2Crack.crackProgress > 0.5);
  assert.equal(c2Shatter.iceShattered, true);
  assert.equal(c2Shatter.iceShardCount, CH2_CUTSCENE_ICE_SHARD_COUNT);
  assert.equal(c2Eyes.phase, 'eye_flare');
  assert.ok(c2Eyes.eyeGlowIntensity > 8.0);

  // Ch3: Look sky -> Sky drop -> Air-blast landing -> Hammer slam
  const c3Sky = evaluateBossCutsceneBeats(2, 0.8);
  const c3Drop = evaluateBossCutsceneBeats(2, 1.9);
  const c3Slam = evaluateBossCutsceneBeats(2, 5.0);
  assert.equal(c3Sky.phase, 'look_sky');
  assert.ok(c3Sky.bossYOffset >= 20);
  const p3Look = { ...computeCutscenePlayerPose(2, 1.0, 0, pPose) };
  assert.ok(p3Look.headPitch < -0.5, 'Player looks up toward the sky');
  assert.equal(c3Drop.phase, 'sky_drop');
  assert.equal(c3Slam.phase, 'hammer_slam');

  // Ch4: Bush arrow dodge -> Boss parts bush -> Holds glowing arrow pointing at player
  const c4Dodge = evaluateBossCutsceneBeats(3, 1.5);
  const c4Emerge = evaluateBossCutsceneBeats(3, 3.2);
  const c4Point = evaluateBossCutsceneBeats(3, 5.5);
  assert.equal(c4Dodge.phase, 'bush_arrow_dodge');
  assert.ok(c4Dodge.playerX > 1.5, 'Player dodges aside from bush arrow');
  assert.equal(c4Emerge.phase, 'bush_emerge');
  assert.ok(c4Emerge.bushPartAmount > 0.5);
  assert.equal(c4Point.phase, 'arrow_point');
  assert.equal(c4Point.showBossHeldArrow, true);

  // Ch5: Zoom swamp lake -> Hand-brace emerge -> Arched back roar
  const c5Zoom = evaluateBossCutsceneBeats(4, 0.8);
  const c5Emerge = evaluateBossCutsceneBeats(4, 2.5);
  const c5Roar = evaluateBossCutsceneBeats(4, 5.2);
  assert.equal(c5Zoom.phase, 'lake_zoom');
  assert.ok(c5Zoom.bossYOffset < -2.0);
  assert.equal(c5Emerge.phase, 'lake_emerge');
  assert.equal(c5Roar.phase, 'arch_roar');
  const b5Roar = { ...computeCutsceneBossPose(4, 5.1, bPose) };
  assert.ok(b5Roar.chestPitch < -0.25 && b5Roar.headPitch < -0.35, 'Kroxar arches back & roars');
});

test('enemy, mini-boss, and main boss have 80/120/200 poise, parry deals 50 poise without auto-stun, and hits deal 1/2 damage as poise', () => {
  assert.equal(NORMAL_ENEMY_POISE, 80);
  assert.equal(MINIBOSS_POISE, 120);
  assert.equal(MAIN_BOSS_POISE, 200);
  assert.equal(PARRY_POISE_DAMAGE, 50);
  assert.equal(DAMAGE_TO_POISE_RATIO, 0.5);

  const normal = createEnemyForWave('n1', 'hollow', 0, -5);
  const mini = createEnemyForWave('m1', 'miniboss_iron_warden', 0, -5);
  const boss = createEnemyForWave('b1', 'boss_malakor', 0, -5);

  assert.equal(normal.maxPoise, 80);
  assert.equal(normal.poise, 80);
  assert.equal(mini.maxPoise, 120);
  assert.equal(mini.poise, 120);
  assert.equal(boss.maxPoise, 200);
  assert.equal(boss.poise, 200);
  assert.equal(getEnemyMaxPoise(false, false), 80);
  assert.equal(getEnemyMaxPoise(false, true), 120);
  assert.equal(getEnemyMaxPoise(true, false), 200);

  // Parry deals 50 poise without auto-stunning on first parry
  normal.action = 'active';
  const p1 = applyParryPoiseToEnemy(normal);
  assert.equal(p1.stanceBroken, false);
  assert.equal(p1.poiseRemaining, 30);
  assert.equal(normal.poise, 30);
  assert.equal(normal.action, 'recovery');

  // Second parry drains remaining 30 -> 0 poise and triggers stance_broken with poise kept at 0
  const p2 = applyParryPoiseToEnemy(normal);
  assert.equal(p2.stanceBroken, true);
  assert.equal(p2.poiseRemaining, 0);
  assert.equal(normal.poise, 0);
  assert.equal(normal.action, 'stance_broken');

  // Riposte critical hit restores enemy poise back to maxPoise
  const riposte = applyPlayerHitToEnemy(normal, 40, 0, false, 0, 0);
  assert.equal(riposte.wasRiposte, true);
  assert.equal(normal.poise, 80);

  // Dealing HP damage drains poise by 1/2 of damage dealt
  const hit1 = applyPlayerHitToEnemy(mini, 60, 0, true, 0, 0);
  assert.equal(hit1.damageDealt, 60);
  assert.equal(hit1.stanceBroken, false);
  assert.equal(mini.poise, 120 - 30);

  // Boss requires 4 parries (4 x 50 = 200) or mix of parry + damage
  assert.equal(applyParryPoiseToEnemy(boss).stanceBroken, false);
  assert.equal(boss.poise, 150);
  assert.equal(applyParryPoiseToEnemy(boss).stanceBroken, false);
  assert.equal(boss.poise, 100);
  assert.equal(applyParryPoiseToEnemy(boss).stanceBroken, false);
  assert.equal(boss.poise, 50);
  assert.equal(applyParryPoiseToEnemy(boss).stanceBroken, true);
  assert.equal(boss.poise, 0);
  assert.equal(boss.action, 'stance_broken');
});

test('Chapter 6 silent_assassin & minibosses receive -3 damage nerf, 5s stealth / 15s CD, backstab poise break, and 1.6s stun when parried out of stealth', () => {
  assert.equal(CHAPTER6_DAMAGE_NERF, 3);
  assert.equal(DAGGER_ENEMY_RANGE, ENEMY_ATTACK_SPECS.slash_combo.range * 0.5);
  assert.equal(DAGGER_HIT_DAMAGE, 16);
  assert.equal(ENEMY_ATTACK_SPECS.dagger_double_slash.damage, 16);
  assert.equal(ENEMY_ATTACK_SPECS.dagger_double_slash.range, DAGGER_ENEMY_RANGE);
  assert.equal(STEALTH_DURATION_SEC, 5.0);
  assert.equal(STEALTH_COOLDOWN_SEC, 15.0);
  assert.equal(STEALTH_PARRY_STUN_SEC, 1.6);

  const assassin = createEnemyForWave('sa1', 'silent_assassin', 0, -4);
  const shadowBlade = createEnemyForWave('sb1', 'miniboss_shadow_blade', 0, -6);
  const silentWarden = createEnemyForWave('sw1', 'miniboss_silent_warden', 0, -8);
  assert.equal(isChapter6Enemy(assassin.archetype), true);
  assert.equal(isChapter6Enemy(shadowBlade.archetype), true);
  assert.equal(isChapter6Enemy(silentWarden.archetype), true);
  assert.equal(isChapter6Enemy('hollow'), false);

  assert.equal(getEffectiveEnemyAttackDamage(assassin, 'dagger_double_slash'), 16);
  assert.equal(getEffectiveEnemyAttackDamage(shadowBlade, 'spin_slash'), 29);
  assert.equal(getEffectiveEnemyAttackDamage(silentWarden, 'dash_uppercut'), 33);

  assert.equal(canEnemyUseStealth(assassin.archetype), true);
  assert.equal(canEnemyUseStealth('hollow'), false);
  assert.equal(assassin.isInvisible, false);
  assert.ok(assassin.stealthCooldown > 0);
  tickEnemyStealth(assassin, assassin.stealthCooldown);

  // Activate 5s stealth -> sets 15s cooldown & ambush flag
  assert.equal(activateEnemyStealth(assassin), true);
  assert.equal(assassin.isInvisible, true);
  assert.equal(assassin.stealthTimer, 5.0);
  assert.equal(assassin.stealthCooldown, 15.0);
  assert.equal(assassin.stealthAmbushPending, true);

  // Tick 4.9s -> still invisible; tick +0.2s -> expires, still on cooldown
  assert.equal(tickEnemyStealth(assassin, 4.9).expiredThisTick, false);
  assert.equal(assassin.isInvisible, true);
  assert.equal(tickEnemyStealth(assassin, 0.2).expiredThisTick, true);
  assert.equal(assassin.isInvisible, false);
  assert.ok(assassin.stealthCooldown > 9.5 && assassin.stealthCooldown < 10.1);
  assert.equal(activateEnemyStealth(assassin), false);

  // Tick remaining cooldown -> stealth usable again after 15s total
  tickEnemyStealth(assassin, 10.1);
  assert.equal(assassin.stealthCooldown, 0);
  assert.equal(activateEnemyStealth(assassin), true);

  // Parrying a stealthed enemy emerging for ambush stuns them immediately for 1.6s
  assassin.isInvisible = false;
  assassin.action = 'active';
  const stealthParry = applyParryPoiseToEnemy(assassin);
  assert.equal(stealthParry.stanceBroken, true);
  assert.equal(stealthParry.brokenByStealthParry, true);
  assert.equal(assassin.action, 'stance_broken');
  assert.equal(assassin.actionDuration, 1.6);
  assert.equal(assassin.stealthAmbushPending, false);

  // Behind-player check & poise break
  assert.equal(isAttackerBehindPlayer(0, 2, 0, 0, Math.PI), true); // player faces -Z, attacker at +Z
  assert.equal(isAttackerBehindPlayer(0, -2, 0, 0, Math.PI), false);
  const stats = createInitialPlayerStats();
  assert.equal(breakPlayerPoiseFromBackstab(stats), true);
  assert.equal(stats.poise, 0);
  assert.equal(stats.action, 'stagger');
});

test('Chapter 6 Boss Kage has -3 nerfed damage (15 shuriken, 20/43 X-dash), 1.6s stealth parry stun, 10% evade & 1/18 HP reduction', () => {
  const kage = createEnemyForWave('kage1', 'boss_kage', 0, -12);
  const malakor = createEnemyForWave('mal1', 'boss_malakor', 0, -12);
  assert.equal(kage.maxHp, CH6_BOSS_HP);
  assert.equal(CH6_BOSS_HP, Math.round(CH6_BOSS_HP_REFERENCE * (17 / 18)));
  assert.ok(kage.radius < malakor.radius, 'Boss Kage collision radius must be smaller than other main bosses');
  assert.equal(kage.evasionChance, BOSS_KAGE_EVADE_CHANCE);
  assert.equal(BOSS_KAGE_EVADE_CHANCE, 0.10);

  // Shuriken speed is 3x forest arrow speed, parryable, and nerfed -3 damage (18 -> 15)
  assert.equal(SHURIKEN_SPEED, FOREST_ARROW_SPEED * 3);
  assert.equal(SHURIKEN_DAMAGE, 15);
  assert.equal(ENEMY_ATTACK_SPECS.shuriken_fan.damage, 15);
  assert.equal(ENEMY_ATTACK_SPECS.shuriken_fan.parryable, true);

  // Shadow X-Dash nerfed -3 on both slashes (23 -> 20, 46 -> 43)
  assert.equal(BOSS_KAGE_DASH1_DAMAGE, 20);
  assert.equal(BOSS_KAGE_DASH2_DAMAGE, 43);
  assert.equal(ENEMY_ATTACK_SPECS.shadow_x_dash.damage, 20);
  assert.equal(getEffectiveEnemyAttackDamage(kage, 'shadow_x_dash', 1), 20);
  assert.equal(getEffectiveEnemyAttackDamage(kage, 'shadow_x_dash', 2), 43);

  // Parrying Boss Kage's stealth ambush stuns for 1.6s
  tickEnemyStealth(kage, kage.stealthCooldown);
  assert.equal(activateEnemyStealth(kage), true);
  kage.isInvisible = false;
  kage.action = 'active';
  const kageStealthParry = applyParryPoiseToEnemy(kage);
  assert.equal(kageStealthParry.brokenByStealthParry, true);
  assert.equal(kage.action, 'stance_broken');
  assert.equal(kage.actionDuration, 1.6);
  kage.action = 'approach';
  kage.poise = kage.maxPoise;

  // 10% passive dodge with deterministic RNG (< 0.10 evades, >= 0.10 hits, disabled when stance_broken)
  const evaded = applyPlayerHitToEnemy(kage, 40, 20, false, 0, 0, () => 0.05);
  assert.equal(evaded.evadedByBoss, true);
  assert.equal(evaded.damageDealt, 0);
  assert.equal(kage.hp, kage.maxHp);

  const landed = applyPlayerHitToEnemy(kage, 40, 20, false, 0, 0, () => 0.15);
  assert.equal(landed.evadedByBoss, undefined);
  assert.equal(landed.damageDealt, 40);
  assert.equal(kage.hp, kage.maxHp - 40);

  kage.action = 'stance_broken';
  const riposte = applyPlayerHitToEnemy(kage, 40, 20, false, 0, 0, () => 0.01);
  assert.equal(riposte.wasRiposte, true);
  assert.ok(riposte.damageDealt > 40);

  // Dual daggers rig (weapons in both weaponPivot & leftWristPivot) and smaller scale than other main bosses
  const dummyTex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  const kageRig = createEnemyRig('boss_kage', dummyTex, dummyTex);
  const kroxarRig = createEnemyRig('boss_kroxar', dummyTex, dummyTex);
  assert.ok(kageRig.scale < kroxarRig.scale);
  assert.ok(kageRig.weaponPivot.children.length >= 2);
  assert.ok(kageRig.leftWristPivot.children.length >= 2);

  // Cutscene beats for Ch6
  const bPose = createDefaultPose();
  const c6Mist = evaluateBossCutsceneBeats(5, 0.8);
  const c6Blink = evaluateBossCutsceneBeats(5, 2.8);
  const c6Cross = evaluateBossCutsceneBeats(5, 5.1);
  assert.equal(c6Mist.phase, 'silent_mist');
  assert.equal(c6Blink.phase, 'shadow_blink');
  assert.equal(c6Cross.phase, 'twin_dagger_cross');
  const kageCrossPose = { ...computeCutsceneBossPose(5, 5.1, bPose) };
  assert.ok(kageCrossPose.lShoulderX < -0.5 && kageCrossPose.rShoulderX < -0.5);
});

test('Dao Găm (dagger) costs 26000, matches dual_blades speed with half sword range & lower stamina, deals 1.5x/2.5x backstabs, and gains 1.6x speed for 3s after 3 dodges', () => {
  // 1. Shop catalog & purchase/equip/sanitize
  assert.ok(WEAPON_ORDER.includes('dagger'));
  assert.equal(WEAPON_CATALOG.dagger.price, 26000);
  let profile = addPointsToShopProfile(createDefaultShopProfile(), 26000);
  const failBuy = purchaseWeaponInProfile(createDefaultShopProfile(), 'dagger');
  assert.equal(failBuy.ok, false);
  const okBuy = purchaseWeaponInProfile(profile, 'dagger');
  assert.equal(okBuy.ok, true);
  assert.equal(okBuy.profile.points, 0);
  const equipRes = equipWeaponInProfile(okBuy.profile, 'dagger');
  assert.equal(equipRes.ok, true);
  profile = equipRes.profile;
  assert.equal(profile.equippedWeapon, 'dagger');
  assert.equal(sanitizeShopProfile(profile).equippedWeapon, 'dagger');

  // 2. Attack spec: base speed = dual_blades (1.6x), half sword range, rebalanced frontal light damage, lower stamina cost
  assert.equal(DAGGER_BASE_SPEED_MULT, 1.6);
  assert.equal(DAGGER_RANGE_MULT, 0.5);
  assert.equal(DAGGER_STAMINA_COST_MULT, 0.8);
  const swordSpec = getPlayerAttackSpec('sword', 'light_1');
  const dualSpec = getPlayerAttackSpec('dual_blades', 'light_1');
  const daggerSpec = getPlayerAttackSpec('dagger', 'light_1');
  const daggerHeavy = getPlayerAttackSpec('dagger', 'heavy');
  assert.equal(daggerSpec.duration, dualSpec.duration);
  assert.equal(daggerSpec.range, Number((swordSpec.range * 0.5).toFixed(3)));
  assert.equal(daggerSpec.damage, Math.round(swordSpec.damage * 0.62));
  assert.ok(daggerHeavy.lungeSpeed > 14 && daggerHeavy.arcCos < 0);
  assert.equal(daggerSpec.poiseDamage, Math.round(swordSpec.poiseDamage * 0.72));
  assert.ok(daggerSpec.staminaCost < swordSpec.staminaCost);

  // Buffed dagger (1.6x extra attack speed)
  const buffedSpec = getPlayerAttackSpec('dagger', 'light_1', DAGGER_DODGE_BUFF_MULT);
  assert.ok(buffedSpec.duration < daggerSpec.duration);
  assert.equal(
    buffedSpec.duration,
    Number((swordSpec.duration / (DAGGER_BASE_SPEED_MULT * DAGGER_DODGE_BUFF_MULT)).toFixed(3)),
  );

  // 3. Backstab multipliers: 1.5x normal backstab, 2.5x stunned backstab, 2.15x frontal riposte
  assert.equal(DAGGER_BACKSTAB_MULT, 1.5);
  assert.equal(DAGGER_STUN_BACKSTAB_MULT, 2.5);
  const target = createEnemyForWave('h_dag', 'hollow', 0, 0);
  target.yaw = 0; // enemy faces +Z -> behind is negative Z
  assert.equal(isPlayerBehindEnemy(0, -2.5, target), true);
  assert.equal(isPlayerBehindEnemy(0, 2.5, target), false);

  const normalBackstab = applyPlayerHitToEnemy(target, 40, 20, false, 0, -2.5, () => 0.99, 'dagger');
  assert.equal(normalBackstab.wasBackstab, true);
  assert.equal(normalBackstab.damageDealt, 60); // 40 * 1.5

  target.hp = target.maxHp;
  target.action = 'stance_broken';
  const stunBackstab = applyPlayerHitToEnemy(target, 40, 20, false, 0, -2.5, () => 0.99, 'dagger');
  assert.equal(stunBackstab.wasRiposte, true);
  assert.equal(stunBackstab.wasBackstab, true);
  assert.equal(stunBackstab.damageDealt, 100); // 40 * 2.5

  target.hp = target.maxHp;
  target.action = 'stance_broken';
  const frontalRiposte = applyPlayerHitToEnemy(target, 40, 20, false, 0, 2.5, () => 0.99, 'dagger');
  assert.equal(frontalRiposte.wasRiposte, true);
  assert.equal(frontalRiposte.wasBackstab, false);
  assert.equal(frontalRiposte.damageDealt, Math.round(40 * 2.15));

  // 4. 3 successful dodges -> 1.6x attack speed buff for 3s
  assert.equal(DAGGER_DODGE_TRIGGER_COUNT, 3);
  assert.equal(DAGGER_DODGE_BUFF_MULT, 1.6);
  assert.equal(DAGGER_DODGE_BUFF_DURATION, 3.0);
  const stats = createInitialPlayerStats();
  assert.equal(getEffectiveWeaponAttackSpeedMult(stats, 'dagger'), 1);

  assert.deepEqual(recordDaggerDodgeSuccess(stats, 'sword'), { buffActivated: false, stacks: 0 });
  assert.deepEqual(recordDaggerDodgeSuccess(stats, 'dagger'), { buffActivated: false, stacks: 1 });
  assert.deepEqual(recordDaggerDodgeSuccess(stats, 'dagger'), { buffActivated: false, stacks: 2 });
  const triggered = recordDaggerDodgeSuccess(stats, 'dagger');
  assert.deepEqual(triggered, { buffActivated: true, stacks: 0 });
  assert.equal(stats.daggerSpeedBuffTimer, 3.0);
  assert.equal(getEffectiveWeaponAttackSpeedMult(stats, 'dagger'), 1.6);

  updateStaminaAndGhosts(stats, 3.1, false, false);
  assert.equal(stats.daggerSpeedBuffTimer, 0);
  assert.equal(getEffectiveWeaponAttackSpeedMult(stats, 'dagger'), 1);

  // 5. 3D dagger rig (no shield) and pose stability
  const dummyTex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  const swordRig = createPlayerKnightRig(dummyTex, dummyTex, 'sword');
  const daggerRig = createPlayerKnightRig(dummyTex, dummyTex, 'dagger');
  assert.ok(daggerRig.leftElbowPivot.children.length < swordRig.leftElbowPivot.children.length);
  assert.ok(daggerRig.weaponPivot.children.length >= 4);
  stats.action = 'light_1';
  stats.actionTimer = 0.08;
  const pose = computePlayerPose(stats, 0, 0, 0.2, createDefaultPose(), 0, 0, 'dagger', 0, 1.6);
  assert.ok(Number.isFinite(pose.rShoulderX) && Number.isFinite(pose.slashScale));
});

test('stamina warning triggers when attempting action out of stamina and decays cleanly over STAMINA_WARNING_DURATION', () => {
  const stats = createInitialPlayerStats();
  assert.equal(stats.staminaWarningTimer, 0);
  assert.ok(STAMINA_WARNING_DURATION > 0.3 && STAMINA_WARNING_DURATION <= 0.6);

  // Deplete stamina cleanly -> should NOT trigger out-of-stamina failure warning yet
  stats.stamina = 15;
  assert.equal(consumeStamina(stats, 15), true);
  assert.equal(stats.stamina, 0);
  assert.equal(stats.staminaWarningTimer, 0);

  // Attempting another action while out of stamina / exhausted triggers warning timer
  assert.equal(consumeStamina(stats, 18), false);
  assert.equal(stats.staminaWarningTimer, STAMINA_WARNING_DURATION);

  // Partial update leaves warning active; full decay returns timer to 0
  updateStaminaAndGhosts(stats, STAMINA_WARNING_DURATION * 0.5, false, false);
  assert.ok(stats.staminaWarningTimer > 0 && stats.staminaWarningTimer < STAMINA_WARNING_DURATION);

  updateStaminaAndGhosts(stats, STAMINA_WARNING_DURATION, false, false);
  assert.equal(stats.staminaWarningTimer, 0);

  // Direct triggerStaminaWarning (e.g. failed guard/bow release while exhausted) resets pulse timer
  triggerStaminaWarning(stats);
  assert.equal(stats.staminaWarningTimer, STAMINA_WARNING_DURATION);
});

test('Phase 2 melee-weapon bosses trigger boss_weapon_clash QTE at 15% rate with distinct clash poses and damage specs', () => {
  assert.equal(BOSS_CLASH_QTE_CHANCE, 0.15);
  assert.equal(BOSS_CLASH_QTE_DURATION, 5.0);
  assert.equal(BOSS_CLASH_FAIL_DAMAGE, 48);
  assert.equal(BOSS_CLASH_WIN_DAMAGE, 65);
  assert.equal(QTE_SUCCESS_CLASH_STUN, 1.4);

  const meleeBosses = [
    'boss_malakor',
    'boss_veldris',
    'boss_kaelgor',
    'boss_sylvarok',
    'boss_kage',
  ] as const;
  for (const arch of meleeBosses) {
    assert.equal(isMeleeWeaponBoss(arch), true, `${arch} should be recognized as melee weapon boss`);
    // Never triggers in Phase 1 even on rng = 0
    assert.equal(shouldTriggerPhase2BossClash({ archetype: arch, phase: 1 }, 0), false);
    // Triggers in Phase 2 strictly for rng in [0, 0.15)
    assert.equal(shouldTriggerPhase2BossClash({ archetype: arch, phase: 2 }, 0), true);
    assert.equal(shouldTriggerPhase2BossClash({ archetype: arch, phase: 2 }, 0.1499), true);
    assert.equal(shouldTriggerPhase2BossClash({ archetype: arch, phase: 2 }, 0.15), false);
    assert.equal(shouldTriggerPhase2BossClash({ archetype: arch, phase: 2 }, 0.8), false);
  }

  // Unarmed Kroxar and normal/miniboss mobs do not roll boss_weapon_clash
  assert.equal(isMeleeWeaponBoss('boss_kroxar'), false);
  assert.equal(isMeleeWeaponBoss('hollow'), false);
  assert.equal(isMeleeWeaponBoss('miniboss_void_paladin'), false);
  assert.equal(shouldTriggerPhase2BossClash({ archetype: 'boss_kroxar', phase: 2 }, 0.01), false);

  // Clash QTE state sets mode = 'clash' while default grab sets mode = 'grab'
  const clashQte = createQteState(BOSS_CLASH_QTE_DURATION, 'ĐỌ KIẾM GIẰNG CO!', 'clash');
  assert.equal(clashQte.mode, 'clash');
  assert.equal(clashQte.active, true);
  assert.equal(clashQte.timeLeft, 5.0);

  const grabQte = createQteState();
  assert.equal(grabQte.mode, 'grab');

  // Verify attack spec & Chapter 6 Kage nerf scaling for boss_weapon_clash
  assert.equal(ENEMY_ATTACK_SPECS.boss_weapon_clash.damage, 48);
  assert.equal(ENEMY_ATTACK_SPECS.boss_weapon_clash.parryable, false);
  assert.equal(getEffectiveEnemyAttackDamage({ archetype: 'boss_malakor' }, 'boss_weapon_clash'), 48);
  assert.equal(
    getEffectiveEnemyAttackDamage({ archetype: 'boss_kage' }, 'boss_weapon_clash'),
    48 - CHAPTER6_DAMAGE_NERF,
  );

  // Verify player and boss clash poses are grounded/braced and finite
  const poseOut = createDefaultPose();
  const boss = createEnemyForWave('b1', 'boss_malakor', 0, -8);
  boss.attackType = 'boss_weapon_clash';
  boss.action = 'active';
  boss.actionTimer = ENEMY_ATTACK_SPECS.boss_weapon_clash.active * 0.5;
  const activeClashPose = { ...computeEnemyPose(boss, 0, 0, 0.5, poseOut) };
  assert.equal(activeClashPose.slashVisible, true);
  assert.ok(activeClashPose.rShoulderX < -1.0);

  boss.action = 'qte_grab';
  const lockedBossPose = { ...computeEnemyPose(boss, 0, 0, 1.2, poseOut) };
  assert.ok(lockedBossPose.rShoulderX < -1.0 && Number.isFinite(lockedBossPose.weaponYaw));

  const pStats = createInitialPlayerStats();
  pStats.action = 'stagger';
  const clashPlayerPose = {
    ...computePlayerPose(pStats, 0, 0, 1.2, createDefaultPose(), 0, 0, 'sword', 0, 1, 'clash'),
  };
  assert.ok(clashPlayerPose.rShoulderX < -1.0 && clashPlayerPose.chestPitch > 0.15);
});

test('Gem reward bounds (3-5 Boss, 10-25 Solo Win) and ShopProfile skin/gem sanitization work reliably', async () => {
  const {
    addGemsToShopProfile,
    BOSS_GEM_MAX,
    BOSS_GEM_MIN,
    rollBossGemReward,
    rollSoloWinGemReward,
    SOLO_WIN_GEM_MAX,
    SOLO_WIN_GEM_MIN,
    UPCOMING_SKINS,
  } = await import('./weaponShop');

  assert.equal(BOSS_GEM_MIN, 3);
  assert.equal(BOSS_GEM_MAX, 5);
  assert.equal(SOLO_WIN_GEM_MIN, 10);
  assert.equal(SOLO_WIN_GEM_MAX, 25);
  assert.ok(UPCOMING_SKINS.length >= 4);

  assert.equal(rollBossGemReward(0), 3);
  assert.equal(rollBossGemReward(0.9999), 5);
  for (let i = 0; i < 25; i++) {
    const g = rollBossGemReward();
    assert.ok(g >= 3 && g <= 5, `Boss gem ${g} out of [3,5]`);
  }

  assert.equal(rollSoloWinGemReward(0), 10);
  assert.equal(rollSoloWinGemReward(0.9999), 25);
  for (let i = 0; i < 25; i++) {
    const g = rollSoloWinGemReward();
    assert.ok(g >= 10 && g <= 25, `Solo gem ${g} out of [10,25]`);
  }

  const sanitized = sanitizeShopProfile({
    points: 5000,
    gems: 42,
    unlockedWeapons: ['sword', 'dagger', 'invalid_weapon'],
    equippedWeapon: 'dagger',
    skins: ['blood_moon_ash'],
    equippedSkin: 'blood_moon_ash',
  });
  assert.equal(sanitized.points, 5000);
  assert.equal(sanitized.gems, 42);
  assert.deepEqual(sanitized.unlockedWeapons, ['sword', 'dagger']);
  assert.equal(sanitized.equippedWeapon, 'dagger');
  assert.ok(sanitized.skins.includes('ash_default') && sanitized.skins.includes('blood_moon_ash'));
  assert.equal(sanitized.equippedSkin, 'blood_moon_ash');

  const withAdded = addGemsToShopProfile(sanitized, 18);
  assert.equal(withAdded.gems, 60);
});

test('every weapon type has distinct guard and parry-success animations and enemy shieldRaised matches player shield alignment', async () => {
  const { WEAPON_SKIN_CATALOG, WEAPON_SKIN_ORDER } = await import('./weaponShop');
  const stats = createInitialPlayerStats();
  const weapons = ['sword', 'greathammer', 'dual_blades', 'dagger', 'bow', 'spear'] as const;

  const guardPoses: Record<string, ReturnType<typeof computePlayerPose>> = {};
  const parryPoses: Record<string, ReturnType<typeof computePlayerPose>> = {};

  for (const w of weapons) {
    stats.action = 'guard';
    stats.parrySuccessTimer = 0;
    stats.guardHeldTime = 0.25;
    guardPoses[w] = {
      ...computePlayerPose(stats, 0, 0, 1.0, createDefaultPose(), 0, 0, w),
    };

    stats.parrySuccessTimer = 0.24;
    parryPoses[w] = {
      ...computePlayerPose(stats, 0, 0, 1.0, createDefaultPose(), 0, 0, w),
    };

    for (const key of ['lShoulderX', 'lShoulderY', 'lShoulderZ', 'rShoulderX', 'rShoulderY', 'weaponPitch'] as const) {
      assert.ok(Number.isFinite(guardPoses[w][key]), `${w} guard ${key} should be finite`);
      assert.ok(Number.isFinite(parryPoses[w][key]), `${w} parry ${key} should be finite`);
    }
  }

  // Distinct guard signatures across weapons
  assert.ok(
    guardPoses.sword.lShoulderY < -1.5 &&
      guardPoses.greathammer.lShoulderX < -0.9 &&
      guardPoses.greathammer.rShoulderX < -0.4,
  );
  assert.ok(guardPoses.dual_blades.lShoulderY > -0.6 && guardPoses.dual_blades.rShoulderY > 0.3);
  assert.ok(guardPoses.dagger.pelvisYOffset < guardPoses.sword.pelvisYOffset - 0.04);
  assert.ok(guardPoses.bow.lWristZ > 0.35);
  assert.ok(guardPoses.spear.lShoulderX < -0.9 && guardPoses.spear.rShoulderX < -0.6);

  // Distinct parry flicks
  assert.ok(parryPoses.greathammer.chestYaw < -0.15);
  assert.equal(parryPoses.dual_blades.slashVisible, true);
  assert.equal(parryPoses.dagger.slashVisible, true);
  assert.ok(parryPoses.bow.lShoulderY > guardPoses.bow.lShoulderY + 0.3);
  assert.equal(parryPoses.spear.slashVisible, true);

  // Enemy shieldRaised matches player's flat upright forward shield orientation
  const playerSwordGuard = guardPoses.sword;
  for (const arch of ['sentinel', 'miniboss_iron_warden', 'miniboss_void_paladin', 'miniboss_bog_warden'] as const) {
    const enemy = createEnemyForWave(`shield_${arch}`, arch, 0, -6);
    enemy.action = 'idle';
    enemy.shieldRaised = true;
    const eIdle = { ...computeEnemyPose(enemy, 0, 0, 1.0, createDefaultPose()) };
    assert.ok(Math.abs((eIdle.lShoulderY + eIdle.lElbowY) - (-Math.PI / 2)) < 0.02, `${arch} idle shield Y`);
    assert.ok(Math.abs((eIdle.lShoulderZ + eIdle.lElbowZ) - eIdle.chestPitch) < 0.02, `${arch} idle shield Z`);
    assert.equal(eIdle.chestYaw, 0);
    assert.equal(eIdle.lShoulderY, playerSwordGuard.lShoulderY);

    const eMove = { ...computeEnemyPose(enemy, 2.2, 1.1, 1.0, createDefaultPose(), 2.2, 0) };
    assert.ok(Math.abs((eMove.lShoulderY + eMove.lElbowY) - (-Math.PI / 2)) < 0.02, `${arch} move shield Y`);
    assert.ok(Math.abs((eMove.lShoulderZ + eMove.lElbowZ) - eMove.chestPitch) < 0.02, `${arch} move shield Z`);
    assert.equal(eMove.chestYaw, 0);
  }

  // All 10 weapon skins instantiate cleanly with VFX anchors & zero previewImage clutter
  const dummyTex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  assert.equal(WEAPON_SKIN_ORDER.length, 10);
  for (const skinId of WEAPON_SKIN_ORDER) {
    const def = WEAPON_SKIN_CATALOG[skinId];
    assert.equal('previewImage' in def, false);
    const rig = createPlayerKnightRig(dummyTex, dummyTex, def.weaponId, skinId);
    assert.equal(rig.weaponSkinId, skinId);
    assert.ok((rig.weaponVfxAnchors?.length ?? 0) >= 2, `${skinId} should have >= 2 VFX anchors`);
  }
});

test('Spear (30000 pts) thrust/sweep/2-phase heavy (0.5s stun -> 3s slow), reworked heavy animations, and elemental orb classification work cleanly', () => {
  // 1. Shop & Persistence check for Spear
  assert.equal(SPEAR_PRICE, 30000);
  assert.ok(WEAPON_ORDER.includes('spear'));
  assert.equal(WEAPON_CATALOG.spear.price, 30000);
  const rich = addPointsToShopProfile(createDefaultShopProfile(), 30000);
  const buySpear = purchaseWeaponInProfile(rich, 'spear');
  assert.equal(buySpear.ok, true);
  assert.equal(buySpear.profile.points, 0);
  const equipSpear = equipWeaponInProfile(buySpear.profile, 'spear');
  assert.equal(equipSpear.ok, true);
  assert.equal(sanitizeShopProfile(equipSpear.profile).equippedWeapon, 'spear');

  // 2. Spear attack specs & 2-phase heavy (0.5s stun -> 3.0s slow)
  const spL1 = getPlayerAttackSpec('spear', 'light_1');
  const spL2 = getPlayerAttackSpec('spear', 'light_2');
  const spH1 = getPlayerAttackSpec('spear', 'heavy');
  const spH2 = getPlayerAttackSpec('spear', 'heavy_2');
  assert.ok(spL1.range >= 3.6 && spL1.arcCos > spL2.arcCos, 'Thrust has tighter arc & long reach than sweep');
  assert.ok(spH1.lungeSpeed > 10 && spH2.arcCos < -0.5);

  const enemy = createEnemyForWave('sp_target', 'hollow', 0, -6);
  assert.equal(enemy.slowTimer, 0);
  assert.equal(getEnemyTimeScale(enemy), 1);

  assert.equal(applySpearHeavyPhase1Hit(enemy, SPEAR_HEAVY_STUN_SEC), true);
  assert.equal(enemy.action, 'stance_broken');
  assert.equal(enemy.actionDuration, 0.5);

  applySpearHeavySlowHit(enemy, SPEAR_HEAVY_SLOW_SEC);
  assert.equal(enemy.slowTimer, 3.0);
  assert.equal(getEnemyTimeScale(enemy), SPEAR_SLOW_SPEED_MULT);
  tickEnemySlow(enemy, 1.5);
  assert.equal(enemy.slowTimer, 1.5);
  tickEnemySlow(enemy, 2.0);
  assert.equal(enemy.slowTimer, 0);
  assert.equal(getEnemyTimeScale(enemy), 1);

  // 3. Spear rig instantiates cleanly without shield and with secondary slash trail ready
  const dummyTex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  const spearRig = createPlayerKnightRig(dummyTex, dummyTex, 'spear');
  assert.ok(spearRig.weaponPivot.children.length >= 6);
  assert.ok(spearRig.secondarySlashTrailMesh instanceof THREE.Mesh);

  // 4. Reworked melee heavy poses across weapons (+ Bow backstep intact)
  const p = createInitialPlayerStats();
  const pose = createDefaultPose();

  // Sword heavy: crouched bent-knee 360 horizontal spin
  p.action = 'heavy';
  p.actionDuration = getPlayerAttackSpec('sword', 'heavy').duration;
  p.actionTimer = p.actionDuration * 0.45;
  const swordHeavyPose = { ...computePlayerPose(p, 0, 0, 1.0, pose, 0, 0, 'sword') };
  assert.ok(swordHeavyPose.pelvisYOffset < -0.15 && Math.abs(swordHeavyPose.pelvisYaw) > 1.0 && swordHeavyPose.snapSpin);
  assert.equal(swordHeavyPose.slashVisible, true);

  // Dual Blades heavy: giant X-slash with BOTH slash trails active
  p.actionDuration = getPlayerAttackSpec('dual_blades', 'heavy').duration;
  p.actionTimer = p.actionDuration * 0.48;
  const dualHeavyPose = { ...computePlayerPose(p, 0, 0, 1.0, pose, 0, 0, 'dual_blades') };
  assert.equal(dualHeavyPose.slashVisible, true);
  assert.equal(dualHeavyPose.slash2Visible, true);

  // Greathammer heavy: forceful overhead downward slam
  p.actionDuration = getPlayerAttackSpec('greathammer', 'heavy').duration;
  p.actionTimer = p.actionDuration * 0.60;
  const hammerHeavyPose = { ...computePlayerPose(p, 0, 0, 1.0, pose, 0, 0, 'greathammer') };
  assert.ok(hammerHeavyPose.chestPitch > 0.4 && hammerHeavyPose.slashVisible);

  // Dagger heavy: low dash-through slash
  p.actionDuration = getPlayerAttackSpec('dagger', 'heavy').duration;
  p.actionTimer = p.actionDuration * 0.45;
  const daggerHeavyPose = { ...computePlayerPose(p, 0, 0, 1.0, pose, 0, 0, 'dagger') };
  assert.ok(daggerHeavyPose.pelvisYOffset < -0.1 && daggerHeavyPose.chestPitch > 0.35 && daggerHeavyPose.slashVisible);

  // Spear heavy_2: airborne 360 spin plunge slam
  p.action = 'heavy_2';
  p.actionDuration = spH2.duration;
  p.actionTimer = spH2.duration * 0.45;
  const spearAirPose = { ...computePlayerPose(p, 0, 0, 1.0, pose, 0, 0, 'spear') };
  assert.ok(spearAirPose.pelvisYOffset > 0.7 && Math.abs(spearAirPose.pelvisYaw) > 1.2 && spearAirPose.snapSpin);

  // 5. Elemental enemy orb resolution
  assert.equal(resolveEnemyProjectileElement('boss_kaelgor', 'kaelgor_magma_eruption', 2), 'magma');
  assert.equal(resolveEnemyProjectileElement('boss_veldris', 'frost_barrage', 1), 'frost');
  assert.equal(resolveEnemyProjectileElement('miniboss_mire_hag', 'frost_barrage', 4), 'poison');
  assert.equal(resolveEnemyProjectileElement('pyromancer', 'ember_orb', 0), 'fire');
});



