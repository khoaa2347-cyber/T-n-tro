import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accumulateOfflineBossGems,
  accumulateOfflinePoints,
  accumulateOfflineWeaponPurchase,
  applyLocalProgressToUser,
  applyOfflineLoadoutChange,
  consumeSyncedPendingDelta,
  createEmptyPendingOfflineProgress,
  hasPendingOfflineChanges,
  mergeCachedAccountWithOfflineProfile,
} from './offlineAccountSync';
import type { SafeSelfUser } from '../services/apiClient';

function makeUser(overrides: Partial<SafeSelfUser> = {}): SafeSelfUser {
  return {
    uid: 'u_offline_1',
    email: 'warrior@example.com',
    displayName: 'Chiến Binh',
    playerTag: 'TT7777',
    emailVerified: true,
    points: 10000,
    gems: 15,
    unlockedWeapons: ['sword'],
    equippedWeapon: 'sword',
    skins: ['ash_default'],
    equippedSkin: 'ash_default',
    equippedWeaponSkins: {},
    soloWins: 1,
    soloLosses: 0,
    ...overrides,
  };
}

test('offline delta accumulators track earned Tro Tan, Boss Gems, and weapon purchases accurately', () => {
  let pending = createEmptyPendingOfflineProgress();
  assert.equal(hasPendingOfflineChanges(pending), false);

  pending = accumulateOfflinePoints(pending, 450, 100);
  pending = accumulateOfflinePoints(pending, 5000, 200);
  pending = accumulateOfflineBossGems(pending, 4, 250);
  pending = accumulateOfflineWeaponPurchase(pending, 'dual_blades', 18000, 'dual_blades', 300);
  pending = applyOfflineLoadoutChange(pending, 'dual_blades', {}, 400);

  assert.equal(hasPendingOfflineChanges(pending), true);
  // +450 + 5000 - 18000 = -12550 net delta against server baseline
  assert.equal(pending.pointsDelta, -12550);
  assert.equal(pending.bossGemsDelta, 4);
  assert.deepEqual(pending.unlockedWeapons, ['dual_blades']);
  assert.equal(pending.equippedWeapon, 'dual_blades');
});

test('applyLocalProgressToUser and mergeCachedAccountWithOfflineProfile keep account data consistent offline', () => {
  const user = makeUser({ points: 5000, gems: 10 });
  const updated = applyLocalProgressToUser(user, {
    points: 9500,
    gems: 14,
    unlockedWeapons: ['sword', 'bow'],
    equippedWeapon: 'bow',
    skins: ['ash_default'],
    equippedSkin: 'ash_default',
    equippedWeaponSkins: {},
  });

  assert.equal(updated.points, 9500);
  assert.equal(updated.gems, 14);
  assert.deepEqual(updated.unlockedWeapons, ['sword', 'bow']);
  assert.equal(updated.equippedWeapon, 'bow');

  const mergedWithPending = mergeCachedAccountWithOfflineProfile(
    user,
    {
      points: 1500,
      gems: 14,
      unlockedWeapons: ['sword', 'dual_blades'],
      equippedWeapon: 'dual_blades',
      skins: ['ash_default'],
      equippedSkin: 'ash_default',
      equippedWeaponSkins: {},
    },
    accumulateOfflineBossGems(
      accumulateOfflineWeaponPurchase(createEmptyPendingOfflineProgress(), 'dual_blades', 18000, 'dual_blades'),
      4,
    ),
  );
  assert.equal(mergedWithPending.points, 1500);
  assert.equal(mergedWithPending.gems, 14);
  assert.equal(mergedWithPending.equippedWeapon, 'dual_blades');
});

test('consumeSyncedPendingDelta clears synced snapshot while retaining newer rewards earned during flush', () => {
  const sent = accumulateOfflinePoints(createEmptyPendingOfflineProgress(), 500, 100);
  assert.equal(hasPendingOfflineChanges(consumeSyncedPendingDelta(sent, sent)), false);

  const newer = accumulateOfflineBossGems(accumulateOfflinePoints(sent, 300, 200), 5, 210);
  const remaining = consumeSyncedPendingDelta(newer, sent);
  assert.equal(remaining.pointsDelta, 300);
  assert.equal(remaining.bossGemsDelta, 5);
});
