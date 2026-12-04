import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPTER_AMBIENT_PROFILES,
  getChapterAmbientProfile,
} from './ambientAudioProfiles';
import {
  BESTIARY_CATALOG,
  type BestiaryProgressMap,
  buildBestiaryViewModels,
  countEncounteredBosses,
  getBestiaryStorageKey,
  recordBossDefeat,
  recordBossEncounter,
  sanitizeBestiaryProgress,
} from './bestiary';
import { CAMPAIGN_CHAPTERS, createEnemyForWave } from './combatLogic';

test('chapter ambient audio profiles cover all 6 chapters with distinct soundscapes', () => {
  assert.equal(CHAPTER_AMBIENT_PROFILES.length, CAMPAIGN_CHAPTERS.length);
  assert.equal(CHAPTER_AMBIENT_PROFILES.length, 6);

  const ids = new Set(CHAPTER_AMBIENT_PROFILES.map((p) => p.id));
  const layers = new Set(CHAPTER_AMBIENT_PROFILES.map((p) => p.secondaryLayer));
  assert.equal(ids.size, 6);
  assert.equal(layers.size, 6);

  const cathedral = getChapterAmbientProfile(0);
  assert.equal(cathedral.id, 'cathedral');
  assert.equal(cathedral.whisperEnabled, true);
  assert.equal(cathedral.secondaryLayer, 'whispers');
  assert.ok(cathedral.windBaseHz > 0 && cathedral.windGain > 0);

  const ice = getChapterAmbientProfile(1);
  assert.equal(ice.id, 'ice');
  assert.equal(ice.secondaryLayer, 'ice_chime');
  assert.notEqual(ice.windBaseHz, cathedral.windBaseHz);

  const fire = getChapterAmbientProfile(2);
  assert.equal(fire.id, 'fire');
  assert.equal(fire.secondaryLayer, 'ember_crackle');

  const jungle = getChapterAmbientProfile(3);
  assert.equal(jungle.id, 'jungle');
  assert.equal(jungle.secondaryLayer, 'canopy_rustle');

  const swamp = getChapterAmbientProfile(4);
  assert.equal(swamp.id, 'swamp');
  assert.equal(swamp.secondaryLayer, 'bog_bubbles');

  const silent = getChapterAmbientProfile(5);
  assert.equal(silent.id, 'silent');
  assert.equal(silent.whisperEnabled, true);
  assert.equal(silent.secondaryLayer, 'shrine_bell');
});

test('getChapterAmbientProfile clamps out-of-range and non-finite chapter indices', () => {
  assert.equal(getChapterAmbientProfile(-5).chapterIndex, 0);
  assert.equal(getChapterAmbientProfile(99).chapterIndex, 5);
  assert.equal(getChapterAmbientProfile(Number.NaN).chapterIndex, 0);
  assert.equal(getChapterAmbientProfile(2.9).chapterIndex, 2);
});

test('bestiary catalog includes all 18 bosses synced with combatLogic stats and loot', () => {
  assert.equal(BESTIARY_CATALOG.length, 18);
  const mainBosses = BESTIARY_CATALOG.filter((b) => b.kind === 'boss');
  const miniBosses = BESTIARY_CATALOG.filter((b) => b.kind === 'miniboss');
  assert.equal(mainBosses.length, 6);
  assert.equal(miniBosses.length, 12);

  for (const entry of BESTIARY_CATALOG) {
    assert.ok(entry.name.length > 0);
    assert.ok(entry.hp > 0);
    assert.ok(entry.poise > 0);
    assert.ok(entry.lootDrops.length > 0);
    if (entry.kind === 'boss') {
      assert.ok(
        entry.lootDrops.some((d) => d.rarity === 'gem'),
        `Main boss ${entry.archetype} should list a Gem drop`,
      );
    }
  }

  // Verify live sync with combatLogic enemy generator
  const wardenBestiary = BESTIARY_CATALOG.find(
    (b) => b.archetype === 'miniboss_iron_warden',
  );
  const wardenLive = createEnemyForWave('test_warden', 'miniboss_iron_warden', 0, 0);
  assert.ok(wardenBestiary);
  assert.equal(wardenBestiary.hp, wardenLive.maxHp);
  assert.equal(wardenBestiary.poise, wardenLive.maxPoise);

  const malakorBestiary = BESTIARY_CATALOG.find(
    (b) => b.archetype === 'boss_malakor',
  );
  const malakorLive = createEnemyForWave('test_malakor', 'boss_malakor', 0, 0);
  assert.ok(malakorBestiary);
  assert.equal(malakorBestiary.hp, malakorLive.maxHp);
  assert.equal(malakorBestiary.poise, malakorLive.maxPoise);
});

test('bestiary hides details before encounter and reveals stats, lore, and loot once encountered', () => {
  let progress: BestiaryProgressMap = {};
  assert.equal(countEncounteredBosses(progress), 0);

  const initialViews = buildBestiaryViewModels(progress);
  const lockedWarden = initialViews.find(
    (v) => v.definition.archetype === 'miniboss_iron_warden',
  );
  assert.ok(lockedWarden);
  assert.equal(lockedWarden.encountered, false);
  assert.equal(lockedWarden.stats, null);
  assert.equal(lockedWarden.lore, null);
  assert.equal(lockedWarden.tacticTip, null);
  assert.deepEqual(lockedWarden.traits, []);
  assert.deepEqual(lockedWarden.lootDrops, []);

  // Non-boss archetypes must be ignored cleanly
  const ignored = recordBossEncounter(progress, 'hollow', 1000);
  assert.equal(ignored, progress);

  // Encounter mini-boss -> reveals stats & loot, increments encounter count
  progress = recordBossEncounter(progress, 'miniboss_iron_warden', 1500);
  assert.equal(countEncounteredBosses(progress), 1);
  progress = recordBossDefeat(progress, 'miniboss_iron_warden', 2200);
  assert.equal(countEncounteredBosses(progress), 1);

  const updatedViews = buildBestiaryViewModels(progress);
  const unlockedWarden = updatedViews.find(
    (v) => v.definition.archetype === 'miniboss_iron_warden',
  );
  assert.ok(unlockedWarden);
  assert.equal(unlockedWarden.encountered, true);
  assert.equal(unlockedWarden.encounters, 1);
  assert.equal(unlockedWarden.defeated, 1);
  assert.ok(unlockedWarden.stats !== null);
  assert.equal(unlockedWarden.stats.hp, unlockedWarden.definition.hp);
  assert.ok((unlockedWarden.lore ?? '').length > 0);
  assert.ok((unlockedWarden.tacticTip ?? '').length > 0);
  assert.ok(unlockedWarden.traits.length > 0);
  assert.ok(unlockedWarden.lootDrops.length > 0);
});

test('bestiary progress sanitization and per-account storage keys isolate guest and users', () => {
  assert.equal(getBestiaryStorageKey(null), 'tan_tro_bestiary_v1_guest');
  assert.equal(getBestiaryStorageKey('  '), 'tan_tro_bestiary_v1_guest');
  assert.equal(getBestiaryStorageKey('user_abc'), 'tan_tro_bestiary_v1_user_user_abc');

  const sanitized = sanitizeBestiaryProgress({
    boss_malakor: {
      encountered: true,
      encounters: 2,
      defeated: 1,
      firstEncounteredAt: 100,
      lastEncounteredAt: 200,
    },
    unknown_mob: {
      encountered: true,
      encounters: 9,
      defeated: 9,
    },
  });

  assert.ok(sanitized.boss_malakor);
  assert.equal(sanitized.boss_malakor.encounters, 2);
  assert.equal(sanitized.boss_malakor.defeated, 1);
  assert.equal(
    (sanitized as Record<string, unknown>).unknown_mob,
    undefined,
  );
});
