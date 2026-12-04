import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeathSummaryModel,
  computeDamageExchangeStats,
  formatDeathSummaryShareText,
  formatRunDuration,
} from './deathSummary';
import type { HudSnapshot } from './types';

function makeHud(overrides: Partial<HudSnapshot> = {}): HudSnapshot {
  return {
    screen: 'gameover',
    outcome: 'defeat',
    chapter: 2,
    totalChapters: 6,
    chapterTitle: 'CHƯƠNG II · HẦM MỘ HUYẾT BĂNG',
    wave: 4,
    totalWaves: 4,
    waveBanner: '',
    waveBannerTimer: 0,
    hp: 0,
    maxHp: 160,
    ghostHp: 0,
    stamina: 80,
    maxStamina: 125,
    ghostStamina: 80,
    staminaWarning: false,
    staminaWarningRatio: 0,
    staminaWarningCount: 0,
    poise: 60,
    maxPoise: 60,
    ghostPoise: 60,
    flasks: 0,
    maxFlasks: 4,
    souls: 1850,
    shopPoints: 1850,
    equippedWeapon: 'sword',
    equippedWeaponSkin: null,
    daggerDodgeStacks: 0,
    daggerSpeedBuffTimer: 0,
    bowChargeRatio: 0,
    bowChargeDamage: 0,
    parryCount: 4,
    perfectDodgeCount: 2,
    enemiesDefeated: 7,
    damageDealt: 1240,
    damageTaken: 310,
    defeatCause: 'Hạ gục bởi Veldris · Nữ Hoàng Băng Huyết',
    elapsedTime: 95,
    lockedTarget: null,
    activeBoss: {
      name: 'Veldris · Nữ Hoàng Băng Huyết',
      title: 'Nữ Hoàng Băng Huyết',
      kind: 'boss',
      hp: 140,
      maxHp: 700,
      ghostHp: 140,
      phase: 2,
      stanceBroken: false,
    },
    enemiesRemaining: 1,
    bossReached: true,
    actionCue: '',
    canRiposte: false,
    qte: null,
    environmentEffect: null,
    cutscene: null,
    ...overrides,
  };
}

test('formatRunDuration and computeDamageExchangeStats handle edge cases cleanly', () => {
  assert.equal(formatRunDuration(0), '0:00');
  assert.equal(formatRunDuration(95), '1:35');
  assert.equal(formatRunDuration(-4), '0:00');
  assert.equal(formatRunDuration(Number.NaN), '0:00');

  const stats = computeDamageExchangeStats(1000, 250, 50);
  assert.equal(stats.dps, 20);
  assert.equal(stats.dealtSharePercent, 80);

  const zeroExchange = computeDamageExchangeStats(0, 0, 0);
  assert.equal(zeroExchange.dps, 0);
  assert.equal(zeroExchange.dealtSharePercent, 50);
});

test('buildDeathSummaryModel maps required run stats, boss remaining %, and near-kill tactical tip', () => {
  const model = buildDeathSummaryModel(makeHud());

  assert.equal(model.locationLabel, 'Chương 2/6 · Màn 4/4');
  assert.equal(model.defeatCause, 'Hạ gục bởi Veldris · Nữ Hoàng Băng Huyết');
  assert.equal(model.damageDealt, 1240);
  assert.equal(model.parryCount, 4);
  assert.equal(model.enemiesDefeated, 7);
  assert.equal(model.elapsedFormatted, '1:35');
  assert.equal(model.activeBossRemainingPercent, 20);
  assert.equal(model.bossReached, true);
  assert.ok(model.tacticalHints.some((h) => h.includes('20% Sinh Lực')));
  assert.ok(model.tacticalHints.some((h) => h.includes('4 lần')));
});

test('buildDeathSummaryModel gives parry & spacing hints on 0-parry, 0-kill defeat', () => {
  const model = buildDeathSummaryModel(
    makeHud({
      parryCount: 0,
      perfectDodgeCount: 0,
      enemiesDefeated: 0,
      damageDealt: 180,
      damageTaken: 160,
      activeBoss: null,
      bossReached: false,
      defeatCause: null,
    }),
  );

  assert.equal(model.activeBossRemainingPercent, null);
  assert.equal(model.defeatCause, 'Sinh lực cạn kiệt trong giao tranh');
  assert.ok(model.tacticalHints.some((h) => h.includes('Shift hoặc L')));
  assert.ok(model.tacticalHints.some((h) => h.includes('Khóa mục tiêu')));
});

test('formatDeathSummaryShareText formats damage dealt, parries, enemies defeated, and boss line for social sharing', () => {
  const withBoss = buildDeathSummaryModel(makeHud());
  const bossShareText = formatDeathSummaryShareText(withBoss);

  assert.ok(bossShareText.includes('TÀN TRO THÁNH ĐIỆN'));
  assert.ok(bossShareText.includes('Chương 2/6 · Màn 4/4'));
  assert.ok(bossShareText.includes('Tổng sát thương: 1.240') || bossShareText.includes('Tổng sát thương: 1,240'));
  assert.ok(bossShareText.includes('Phản đòn (Parry): 4'));
  assert.ok(bossShareText.includes('Kẻ địch hạ gục: 7'));
  assert.ok(bossShareText.includes('Veldris · Nữ Hoàng Băng Huyết: còn 20% Sinh Lực'));
  assert.ok(bossShareText.includes('#TanTroThanhDien'));

  const withoutBoss = buildDeathSummaryModel(
    makeHud({
      activeBoss: null,
      parryCount: 1,
      enemiesDefeated: 3,
      damageDealt: 450,
    }),
  );
  const regularShareText = formatDeathSummaryShareText(withoutBoss);
  assert.ok(regularShareText.includes('Tổng sát thương: 450'));
  assert.ok(regularShareText.includes('Phản đòn (Parry): 1'));
  assert.ok(regularShareText.includes('Kẻ địch hạ gục: 3'));
  assert.equal(regularShareText.includes('Sinh Lực'), false);
});

