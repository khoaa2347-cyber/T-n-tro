import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getHapticPattern,
  getHapticPriority,
  isHapticsSupported,
  SoulsHaptics,
  type HapticEvent,
} from './haptics';

test('isHapticsSupported detects navigator.vibrate availability safely', () => {
  assert.equal(isHapticsSupported(undefined), false);
  assert.equal(isHapticsSupported(null), false);
  assert.equal(isHapticsSupported({}), false);
  assert.equal(isHapticsSupported({ vibrate: 'not-a-fn' }), false);
  assert.equal(isHapticsSupported({ vibrate: () => true }), true);
});

test('all combat haptic events define valid positive millisecond patterns', () => {
  const events: HapticEvent[] = [
    'attack_light',
    'attack_heavy',
    'hit_light',
    'hit_heavy',
    'hit_crit',
    'block',
    'parry',
    'parry_break',
    'dodge',
    'heal',
    'qte_mash',
    'damage_light',
    'damage_heavy',
    'defeat',
  ];

  for (const ev of events) {
    const pattern = getHapticPattern(ev);
    if (Array.isArray(pattern)) {
      assert.ok(pattern.length > 0);
      for (const ms of pattern) {
        assert.ok(ms > 0);
      }
    } else {
      assert.ok(pattern > 0);
    }
    assert.ok(getHapticPriority(ev) >= 1);
  }
});

test('SoulsHaptics throttles lower/equal priority bursts while allowing higher priority preemption', () => {
  const calls: Array<number | number[]> = [];
  let now = 1000;
  const haptics = new SoulsHaptics({
    vibrateFn: (pattern) => {
      calls.push(pattern);
      return true;
    },
    nowFn: () => now,
    cooldownMs: 45,
  });

  assert.equal(haptics.isSupported(), true);
  assert.equal(haptics.trigger('attack_light'), true);
  // Same priority within cooldown is coalesced
  now += 15;
  assert.equal(haptics.trigger('attack_light'), false);
  // Higher priority parry preempts immediately
  assert.equal(haptics.trigger('parry'), true);
  // Lower priority within cooldown after parry is skipped
  now += 20;
  assert.equal(haptics.trigger('hit_light'), false);
  // After cooldown passes, lower priority triggers again
  now += 40;
  assert.equal(haptics.trigger('damage_light'), true);

  assert.deepEqual(calls, [
    getHapticPattern('attack_light'),
    getHapticPattern('parry'),
    getHapticPattern('damage_light'),
  ]);
});

test('SoulsHaptics respects enabled toggle, stop(), and unsupported/throwing browsers', () => {
  const calls: Array<number | number[]> = [];
  const haptics = new SoulsHaptics({
    vibrateFn: (pattern) => {
      calls.push(pattern);
      return true;
    },
  });

  haptics.setEnabled(false);
  assert.deepEqual(calls, [0]);
  assert.equal(haptics.trigger('damage_heavy'), false);
  assert.equal(calls.length, 1);

  haptics.setEnabled(true);
  assert.equal(haptics.trigger('parry_break'), true);
  haptics.stop();
  assert.deepEqual(calls, [0, getHapticPattern('parry_break'), 0]);

  const unsupported = new SoulsHaptics({ vibrateFn: null });
  assert.equal(unsupported.isSupported(), false);
  assert.equal(unsupported.trigger('attack_light'), false);

  const throwing = new SoulsHaptics({
    vibrateFn: () => {
      throw new Error('NotAllowedError');
    },
  });
  assert.equal(throwing.trigger('attack_light'), false);
});
