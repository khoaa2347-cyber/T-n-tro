import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPlayerAttackSpec,
  getEffectiveWeaponAttackSpeedMult,
  getPlayerMoveSpeedMultiplier,
  createInitialPlayerStats,
} from './combatLogic.ts';
import {
  GUEST_SHOP_STORAGE_KEY,
  SHOP_STORAGE_KEY,
  SKIN_DUPLICATE_REFUND_GEMS,
  SKIN_GACHA_COST_GEMS,
  WEAPON_SKIN_CATALOG,
  WEAPON_SKIN_ORDER,
  computeLionGreatbowTrailStyle,
  createDefaultShopProfile,
  equipWeaponSkinInProfile,
  getDualBladeHandForAction,
  getEquippedSkinForWeapon,
  getShopStorageKey,
  loadShopProfile,
  resolveCombatLoadout,
  rollWeaponSkinGacha,
  sanitizeShopProfile,
  saveShopProfile,
} from './weaponShop.ts';

test('Weapon skins catalog has exact required drop rates and zero combat stat modifiers', () => {
  assert.equal(SKIN_GACHA_COST_GEMS, 50);
  assert.equal(SKIN_DUPLICATE_REFUND_GEMS, 25);
  assert.equal(WEAPON_SKIN_ORDER.length, 10);

  assert.equal(WEAPON_SKIN_CATALOG.nature_bow.dropDenominator, 500);
  assert.equal(WEAPON_SKIN_CATALOG.nature_bow.weaponId, 'bow');
  assert.equal(WEAPON_SKIN_CATALOG.gold_sword.dropDenominator, 1000);
  assert.equal(WEAPON_SKIN_CATALOG.gold_sword.weaponId, 'sword');
  assert.equal(WEAPON_SKIN_CATALOG.fire_sword.dropDenominator, 2000);
  assert.equal(WEAPON_SKIN_CATALOG.fire_sword.weaponId, 'sword');
  assert.equal(WEAPON_SKIN_CATALOG.heibai_dual.dropDenominator, 7000);
  assert.equal(WEAPON_SKIN_CATALOG.heibai_dual.weaponId, 'dual_blades');
  assert.equal(WEAPON_SKIN_CATALOG.lightning_dagger.dropDenominator, 10000);
  assert.equal(WEAPON_SKIN_CATALOG.lightning_dagger.weaponId, 'dagger');

  // 5 new cosmetic skins with exact requested drop rates & weapons
  assert.equal(WEAPON_SKIN_CATALOG.dark_moon_greatsword.dropDenominator, 4000);
  assert.equal(WEAPON_SKIN_CATALOG.dark_moon_greatsword.weaponId, 'sword');
  assert.equal(WEAPON_SKIN_CATALOG.black_steel_greathammer.dropDenominator, 5000);
  assert.equal(WEAPON_SKIN_CATALOG.black_steel_greathammer.weaponId, 'greathammer');
  assert.equal(WEAPON_SKIN_CATALOG.great_stars.dropDenominator, 3000);
  assert.equal(WEAPON_SKIN_CATALOG.great_stars.weaponId, 'greathammer');
  assert.equal(WEAPON_SKIN_CATALOG.dancing_blade_of_ranah.dropDenominator, 1000);
  assert.equal(WEAPON_SKIN_CATALOG.dancing_blade_of_ranah.weaponId, 'dual_blades');
  assert.equal(WEAPON_SKIN_CATALOG.lion_greatbow.dropDenominator, 1500);
  assert.equal(WEAPON_SKIN_CATALOG.lion_greatbow.weaponId, 'bow');

  // Verify combat math functions accept only PlayerWeaponId — skins add 0 buffs
  const stats = createInitialPlayerStats();
  assert.equal(getEffectiveWeaponAttackSpeedMult(stats, 'sword'), 1);
  assert.equal(getPlayerAttackSpec('sword', 'light_1').damage, 28);
  assert.equal(getPlayerMoveSpeedMultiplier('bow'), 1.2);
});

test('rollWeaponSkinGacha enforces 50-gem cost, exact cumulative thresholds for all 10 skins, and 25-gem duplicate refund', () => {
  const poor = { ...createDefaultShopProfile(), gems: 49 };
  const poorRes = rollWeaponSkinGacha(poor, 0);
  assert.equal(poorRes.ok, false);
  assert.equal(poorRes.reason, 'insufficient_gems');
  assert.equal(poorRes.profile.gems, 49);

  // Cumulative probabilities:
  // 1/500 (0.002) -> nature_bow [0 .. 0.002)
  // +1/1000 (0.001) -> gold_sword [0.002 .. 0.003)
  // +1/2000 (0.0005) -> fire_sword [0.003 .. 0.0035)
  // +1/7000 (~0.00014286) -> heibai_dual [0.0035 .. 0.00364286)
  // +1/10000 (0.0001) -> lightning_dagger [0.00364286 .. 0.00374286)
  // +1/1000 (0.001) -> dancing_blade_of_ranah [0.00374286 .. 0.00474286)
  // +1/1500 (~0.00066667) -> lion_greatbow [0.00474286 .. 0.00540952)
  // +1/3000 (~0.00033333) -> great_stars [0.00540952 .. 0.00574286)
  // +1/4000 (0.00025) -> dark_moon_greatsword [0.00574286 .. 0.00599286)
  // +1/5000 (0.0002) -> black_steel_greathammer [0.00599286 .. 0.00619286)
  const rich = { ...createDefaultShopProfile(), gems: 1000 };

  const r1 = rollWeaponSkinGacha(rich, 0.0005);
  assert.equal(r1.ok, true);
  assert.equal(r1.wonSkin?.id, 'nature_bow');
  assert.equal(r1.isDuplicate, false);
  assert.equal(r1.profile.gems, 950);
  assert.ok(r1.profile.skins.includes('nature_bow'));
  assert.equal(r1.profile.equippedWeaponSkins.bow, 'nature_bow');

  const r2 = rollWeaponSkinGacha(r1.profile, 0.0025);
  assert.equal(r2.wonSkin?.id, 'gold_sword');

  const r3 = rollWeaponSkinGacha(r2.profile, 0.0032);
  assert.equal(r3.wonSkin?.id, 'fire_sword');

  const r4 = rollWeaponSkinGacha(r3.profile, 0.00355);
  assert.equal(r4.wonSkin?.id, 'heibai_dual');

  const r5 = rollWeaponSkinGacha(r4.profile, 0.00368);
  assert.equal(r5.wonSkin?.id, 'lightning_dagger');

  const r6 = rollWeaponSkinGacha(r5.profile, 0.0042);
  assert.equal(r6.wonSkin?.id, 'dancing_blade_of_ranah');

  const r7 = rollWeaponSkinGacha(r6.profile, 0.0050);
  assert.equal(r7.wonSkin?.id, 'lion_greatbow');

  const r8 = rollWeaponSkinGacha(r7.profile, 0.00555);
  assert.equal(r8.wonSkin?.id, 'great_stars');

  const r9 = rollWeaponSkinGacha(r8.profile, 0.00585);
  assert.equal(r9.wonSkin?.id, 'dark_moon_greatsword');

  const r10 = rollWeaponSkinGacha(r9.profile, 0.00608);
  assert.equal(r10.wonSkin?.id, 'black_steel_greathammer');
  assert.equal(r10.profile.equippedWeaponSkins.greathammer, 'great_stars');
  assert.ok(r10.profile.skins.includes('black_steel_greathammer'));

  // Miss above total cumulative probability
  const miss = rollWeaponSkinGacha(r10.profile, 0.5);
  assert.equal(miss.ok, true);
  assert.equal(miss.wonSkin, null);
  assert.equal(miss.profile.gems, 450);

  // Duplicate win refunds +25 gems (net cost 25)
  const dup = rollWeaponSkinGacha(miss.profile, 0.0001);
  assert.equal(dup.ok, true);
  assert.equal(dup.wonSkin?.id, 'nature_bow');
  assert.equal(dup.isDuplicate, true);
  assert.equal(dup.refundedGems, 25);
  assert.equal(dup.profile.gems, 425);
});

test('computeLionGreatbowTrailStyle darkens yellow-black trail proportionally to hold charge', () => {
  const low = computeLionGreatbowTrailStyle(0);
  const mid = computeLionGreatbowTrailStyle(0.5);
  const full = computeLionGreatbowTrailStyle(1.0);

  assert.ok(low.blackRatio < mid.blackRatio);
  assert.ok(mid.blackRatio < full.blackRatio);
  assert.ok(full.blackRatio >= 0.9);
  assert.ok(low.blackParticleCount < full.blackParticleCount);
  assert.equal(low.blackSmokeCount, 0);
  assert.ok(full.blackSmokeCount >= 2);
  assert.ok(full.darkColor.r < low.darkColor.r);
  assert.ok(full.goldColor.g < low.goldColor.g);
});

test('equipWeaponSkinInProfile validates ownership and weapon match, and getDualBladeHandForAction maps hands cleanly', () => {
  const base = sanitizeShopProfile({
    points: 0,
    gems: 100,
    unlockedWeapons: ['sword', 'dual_blades'],
    equippedWeapon: 'sword',
    skins: ['ash_default', 'gold_sword', 'fire_sword'],
    equippedWeaponSkins: { sword: 'gold_sword' },
  });

  // Switch to another owned sword skin
  const swapSword = equipWeaponSkinInProfile(base, 'sword', 'fire_sword');
  assert.equal(swapSword.ok, true);
  assert.equal(getEquippedSkinForWeapon(swapSword.profile, 'sword'), 'fire_sword');

  // Cannot equip unowned skin
  const unowned = equipWeaponSkinInProfile(swapSword.profile, 'dual_blades', 'heibai_dual');
  assert.equal(unowned.ok, false);
  assert.equal(unowned.reason, 'not_owned');

  // Cannot equip sword skin onto bow
  const mismatch = equipWeaponSkinInProfile(swapSword.profile, 'bow', 'fire_sword');
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.reason, 'weapon_mismatch');

  // Can unequip
  const unequip = equipWeaponSkinInProfile(swapSword.profile, 'sword', null);
  assert.equal(unequip.ok, true);
  assert.equal(getEquippedSkinForWeapon(unequip.profile, 'sword'), null);

  // Dual blades hand mapping for Hắc Bạch Vô Thường black/white smoke
  assert.equal(getDualBladeHandForAction('light_1'), 'black');
  assert.equal(getDualBladeHandForAction('light_2'), 'white');
  assert.equal(getDualBladeHandForAction('light_3'), 'black');
  assert.equal(getDualBladeHandForAction('light_4'), 'white');
  assert.equal(getDualBladeHandForAction('light_5'), 'black');
  assert.equal(getDualBladeHandForAction('heavy'), 'black');
  assert.equal(getDualBladeHandForAction('heavy_2'), 'white');
  assert.equal(getDualBladeHandForAction('light_6'), 'both');
  assert.equal(getDualBladeHandForAction('jump_slam'), 'both');
});

test('resolveCombatLoadout allows unowned skins only in skin_test and blocks them in play/solo', () => {
  const realProfile = sanitizeShopProfile({
    points: 0,
    gems: 0,
    unlockedWeapons: ['sword'],
    equippedWeapon: 'sword',
    skins: ['ash_default'],
    equippedWeaponSkins: {},
  });

  // In skin_test, player can test unowned greathammer or sword skins freely
  const testHammer = resolveCombatLoadout({
    mode: 'skin_test',
    realProfile,
    testSkinId: 'black_steel_greathammer',
  });
  assert.equal(testHammer.isSkinTest, true);
  assert.equal(testHammer.weaponId, 'greathammer');
  assert.equal(testHammer.skinId, 'black_steel_greathammer');

  // Entering Campaign Play ignores any testSkinId and keeps owned profile loadout only
  const playLoadout = resolveCombatLoadout({
    mode: 'play',
    realProfile,
    testSkinId: 'dark_moon_greatsword',
  });
  assert.equal(playLoadout.isSkinTest, false);
  assert.equal(playLoadout.weaponId, 'sword');
  assert.equal(playLoadout.skinId, null);

  // Entering Solo 1vs1 ignores any testSkinId and respects server/owned skin (null here)
  const soloLoadout = resolveCombatLoadout({
    mode: 'solo',
    realProfile,
    testSkinId: 'great_stars',
    soloWeapon: 'sword',
    soloSkinId: null,
  });
  assert.equal(soloLoadout.isSkinTest, false);
  assert.equal(soloLoadout.weaponId, 'sword');
  assert.equal(soloLoadout.skinId, null);
});

test('getShopStorageKey, loadShopProfile, and saveShopProfile strictly isolate guest and account storage', () => {
  assert.equal(getShopStorageKey(null), GUEST_SHOP_STORAGE_KEY);
  assert.equal(getShopStorageKey(undefined), GUEST_SHOP_STORAGE_KEY);
  assert.equal(getShopStorageKey('u_alpha'), 'tan_tro_shop_user_u_alpha');

  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  try {
    // Seed legacy key and confirm ONLY Guest migrates it and deletes legacy key
    store.set(
      SHOP_STORAGE_KEY,
      JSON.stringify({
        points: 1500,
        gems: 20,
        unlockedWeapons: ['sword', 'bow'],
        equippedWeapon: 'bow',
      }),
    );

    // Account A must NOT inherit legacy/guest key
    const accA = loadShopProfile('u_alpha');
    assert.equal(accA.points, 0);
    assert.equal(accA.gems, 0);
    assert.deepEqual(accA.unlockedWeapons, ['sword']);

    // Guest migrates legacy key cleanly and cleans up SHOP_STORAGE_KEY
    const guest = loadShopProfile(null);
    assert.equal(guest.points, 1500);
    assert.equal(guest.gems, 20);
    assert.equal(store.has(SHOP_STORAGE_KEY), false);

    // Save separate data for Account A and Account B
    saveShopProfile(
      sanitizeShopProfile({
        points: 22000,
        gems: 65,
        unlockedWeapons: ['sword', 'dagger'],
        equippedWeapon: 'dagger',
      }),
      'u_alpha',
    );
    saveShopProfile(
      sanitizeShopProfile({
        points: 300,
        gems: 0,
        unlockedWeapons: ['sword'],
        equippedWeapon: 'sword',
      }),
      'u_beta',
    );

    assert.equal(loadShopProfile('u_alpha').points, 22000);
    assert.equal(loadShopProfile('u_alpha').gems, 65);
    assert.equal(loadShopProfile('u_beta').points, 300);
    assert.equal(loadShopProfile('u_beta').gems, 0);
    assert.equal(loadShopProfile(null).points, 1500);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

