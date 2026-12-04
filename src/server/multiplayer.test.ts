import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  AccountStore,
  toPublicPlayerSummary,
  verifySessionToken,
} from './accountStore.ts';
import {
  SOLO_BASE_HP,
  SOLO_HEAL_AMOUNT,
  SOLO_MAX_FLASKS,
  SOLO_PARRY_STUN_MS,
  SOLO_WEAPON_SELECT_SECONDS,
  SoloRoomManager,
} from './soloRooms.ts';
import {
  mapJoystickVectorForRotation,
  mapPointerDeltaForRotation,
  mapRectPercentForRotation,
  shouldAutoDisableLandscapeRotate,
} from '../utils/iosFullscreen.ts';

function createTempDbPath(): { dir: string; file: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tan-tro-test-'));
  return { dir, file: path.join(dir, 'accounts.json') };
}

test('AccountStore supports Email+OTP registration/login, session tokens, gems/skins persistence, and PII-safe friend flows', () => {
  const tmp = createTempDbPath();
  try {
    const store = new AccountStore(tmp.file);

    // 1. Register user A via 6-digit OTP code
    const otpA = store.createOtpChallenge('HeroOne@Example.com', 'register');
    assert.equal(otpA.ok, true);
    if (!otpA.ok) throw new Error('expected ok');
    assert.match(otpA.code, /^\d{6}$/);

    // Wrong OTP fails cleanly
    const badReg = store.registerWithOtp({
      email: 'heroone@example.com',
      code: '000000',
      displayName: 'Chiến Binh Một',
      password: 'password123',
    });
    assert.equal(badReg.ok, false);

    // Valid OTP registers and preserves initial progress (points, skins, weapons)
    const regA = store.registerWithOtp({
      email: 'heroone@example.com',
      code: otpA.code,
      displayName: 'Chiến Binh Một',
      password: 'password123',
      initialProgress: {
        points: 1200,
        gems: 5,
        unlockedWeapons: ['sword', 'dagger'],
        equippedWeapon: 'dagger',
        skins: ['ash_default', 'blood_moon_ash'],
        equippedSkin: 'blood_moon_ash',
      },
    });
    assert.equal(regA.ok, true);
    if (!regA.ok) throw new Error('expected regA ok');
    assert.match(regA.user.playerTag, /^TT\d+$/);
    assert.equal(regA.user.points, 1200);
    assert.equal(regA.user.gems, 5);
    assert.ok(regA.user.skins.includes('blood_moon_ash'));
    assert.equal(verifySessionToken(regA.token), regA.user.uid);

    // Password login succeeds for user A
    const passLogin = store.loginWithPassword({
      email: 'heroone@example.com',
      password: 'password123',
    });
    assert.equal(passLogin.ok, true);

    // 2. Register/login user B directly via Email + OTP login flow
    const otpB = store.createOtpChallenge('HeroTwo@Example.com', 'login');
    assert.equal(otpB.ok, true);
    if (!otpB.ok) throw new Error('expected otpB ok');
    const loginB = store.loginWithOtp({
      email: 'herotwo@example.com',
      code: otpB.code,
      displayNameFallback: 'Hiệp Sĩ Hai',
    });
    assert.equal(loginB.ok, true);
    if (!loginB.ok) throw new Error('expected loginB ok');

    // Public search by playerTag never leaks email or passwordHash
    const searchByTag = store.searchPlayers(regA.user.playerTag, loginB.user.uid);
    assert.equal(searchByTag.length, 1);
    assert.equal(searchByTag[0].playerTag, regA.user.playerTag);
    assert.equal('email' in searchByTag[0], false);
    assert.equal('passwordHash' in searchByTag[0], false);
    const pub = toPublicPlayerSummary(regA.user);
    assert.equal('email' in pub, false);

    // Search by displayName works too
    const searchByName = store.searchPlayers('Chiến Binh', loginB.user.uid);
    assert.equal(searchByName.length, 1);

    // Send & accept friend request using playerTag ID
    const reqRes = store.sendFriendRequest(loginB.user.uid, regA.user.playerTag);
    assert.equal(reqRes.ok, true);
    if (!reqRes.ok) throw new Error('expected friend req ok');

    const ovBefore = store.getFriendsOverview(regA.user.uid);
    assert.equal(ovBefore.incomingRequests.length, 1);

    const accRes = store.respondFriendRequest(regA.user.uid, reqRes.request.id, 'accept');
    assert.equal(accRes.ok, true);
    assert.equal(store.areFriends(regA.user.uid, loginB.user.uid), true);

    // Award gems & confirm persistence on reload from disk
    store.awardGems(regA.user.uid, 17, 'win');
    const reloaded = new AccountStore(tmp.file);
    const savedA = reloaded.getUserById(regA.user.uid);
    assert.ok(savedA);
    assert.equal(savedA.gems, 22);
    assert.equal(savedA.soloWins, 1);
    assert.ok(savedA.skins.includes('blood_moon_ash'));
  } finally {
    fs.rmSync(tmp.dir, { recursive: true, force: true });
  }
});

test('SoloRoomManager enforces 30s countdown, strictly unlocked-weapon-only selection, combat hit resolution, and 10-25 Gem win rewards', () => {
  const mgr = new SoloRoomManager();

  const room = mgr.createRoom({
    hostUid: 'u1',
    hostName: 'HostA',
    hostTag: 'TT1001',
    unlockedWeapons: ['sword', 'dual_blades'],
    equippedWeapon: 'sword',
    roomName: 'Đấu Trường Lửa',
    isPrivate: false,
  });
  assert.equal(room.players.length, 1);
  assert.equal(mgr.listPublicRooms().length, 1);

  const joined = mgr.joinRoom({
    code: room.code,
    uid: 'u2',
    displayName: 'GuestB',
    playerTag: 'TT1002',
    unlockedWeapons: ['sword'], // Guest only unlocked sword!
    equippedWeapon: 'sword',
  });
  assert.equal(joined.ok, true);

  const now0 = 1_000_000;
  const started = mgr.startWeaponSelect(room.code, 'u1', now0);
  assert.equal(started.ok, true);
  assert.equal(room.status, 'weapon_select');
  assert.equal(mgr.toSnapshot(room, now0).countdownSeconds, SOLO_WEAPON_SELECT_SECONDS);
  assert.equal(SOLO_WEAPON_SELECT_SECONDS, 30);

  // GuestB cannot pick locked weapon (dagger or greathammer)
  const lockedPick = mgr.selectWeapon({
    code: room.code,
    uid: 'u2',
    weaponId: 'dagger',
    confirm: true,
  });
  assert.equal(lockedPick.ok, false);

  // HostA CAN pick unlocked dual_blades
  const hostPick = mgr.selectWeapon({
    code: room.code,
    uid: 'u1',
    weaponId: 'dual_blades',
    confirm: false,
  });
  assert.equal(hostPick.ok, true);
  assert.equal(room.players[0].selectedWeapon, 'dual_blades');

  // After 30 seconds elapse, tickRooms automatically enters 'fighting' phase
  assert.equal(mgr.tickRooms(now0 + 29_000).length, 0);
  const transitioned = mgr.tickRooms(now0 + 30_000);
  assert.equal(transitioned.length, 1);
  assert.equal(room.status, 'fighting');

  // Move players within melee range and resolve fatal combat hits
  mgr.updatePlayerMotion({
    code: room.code,
    uid: 'u1',
    x: 0,
    y: 0,
    z: 1,
    yaw: Math.PI,
    action: 'light_1',
    isBlocking: false,
  });
  mgr.updatePlayerMotion({
    code: room.code,
    uid: 'u2',
    x: 0,
    y: 0,
    z: -0.5,
    yaw: 0,
    action: 'idle',
    isBlocking: false,
  });

  assert.equal(SOLO_BASE_HP, 1000);
  assert.equal(SOLO_HEAL_AMOUNT, 200);
  assert.equal(room.players[0].maxHp, 1000);
  assert.equal(room.players[1].hp, 1000);

  // Series of valid hits spaced >= 250ms until KO against 1000 HP
  let finishedRes = null;
  for (let i = 0; i < 12; i++) {
    const hit = mgr.applyCombatHit({
      code: room.code,
      attackerUid: 'u1',
      damage: 120,
      range: 3.2,
      now: now0 + 31_000 + i * 300,
    });
    if (hit.finished) {
      finishedRes = hit;
      break;
    }
  }
  assert.ok(finishedRes && finishedRes.finished);
  assert.equal(finishedRes.winnerUid, 'u1');
  assert.equal(finishedRes.loserUid, 'u2');
  assert.ok(
    finishedRes.gemReward >= 10 && finishedRes.gemReward <= 25,
    `Expected 10-25 gems, got ${finishedRes.gemReward}`,
  );
});

test('AccountStore.rollSkinGacha and SoloRoomManager persist and synchronize weapon skins accurately', () => {
  const tmp = createTempDbPath();
  try {
    const store = new AccountStore(tmp.file);
    const otp = store.createOtpChallenge('SkinTester@Example.com', 'login');
    assert.equal(otp.ok, true);
    if (!otp.ok) throw new Error('expected otp ok');

    const login = store.loginWithOtp({
      email: 'skintester@example.com',
      code: otp.code,
      displayNameFallback: 'Thợ Săn Skin',
      initialProgress: {
        points: 50000,
        gems: 0,
        unlockedWeapons: ['sword', 'dagger', 'dual_blades'],
        equippedWeapon: 'sword',
      },
    });
    assert.equal(login.ok, true);
    if (!login.ok) throw new Error('expected login ok');

    // Insufficient gems (< 50) rejected
    const failRoll = store.rollSkinGacha(login.user.uid, 0.0005);
    assert.equal(failRoll.ok, false);

    // Award 150 gems and roll Kiếm Lửa (1/2000 -> ~0.0032)
    store.awardGems(login.user.uid, 150);
    const fireRoll = store.rollSkinGacha(login.user.uid, 0.0032);
    assert.equal(fireRoll.ok, true);
    if (!fireRoll.ok) throw new Error('expected fireRoll ok');
    assert.equal(fireRoll.wonSkin?.id, 'fire_sword');
    assert.equal(fireRoll.user.gems, 100);
    assert.equal(fireRoll.user.equippedWeaponSkins?.sword, 'fire_sword');

    // Roll duplicate -> +25 gems refund
    const dupRoll = store.rollSkinGacha(login.user.uid, 0.0032);
    assert.equal(dupRoll.ok, true);
    if (!dupRoll.ok) throw new Error('expected dupRoll ok');
    assert.equal(dupRoll.isDuplicate, true);
    assert.equal(dupRoll.refundedGems, 25);
    assert.equal(dupRoll.user.gems, 75);

    // Unequipping weapon skin persists across disk reload
    const unequipped = store.syncUserProgress(login.user.uid, {
      points: 50000,
      unlockedWeapons: ['sword', 'dagger', 'dual_blades'],
      equippedWeapon: 'sword',
      equippedWeaponSkins: {},
    });
    assert.ok(unequipped);
    assert.equal(unequipped.equippedWeaponSkins?.sword, undefined);

    // Re-equip owned skin and verify SoloRoomManager tracks selectedSkin cleanly
    const reequipped = store.syncUserProgress(login.user.uid, {
      points: 50000,
      unlockedWeapons: ['sword', 'dagger', 'dual_blades'],
      equippedWeapon: 'sword',
      equippedWeaponSkins: { sword: 'fire_sword' },
    });
    assert.ok(reequipped);
    const reloaded = new AccountStore(tmp.file);
    const saved = reloaded.getUserById(login.user.uid);
    assert.equal(saved?.equippedWeaponSkins?.sword, 'fire_sword');

    const mgr = new SoloRoomManager();
    const room = mgr.createRoom({
      hostUid: login.user.uid,
      hostName: login.user.displayName,
      hostTag: login.user.playerTag,
      unlockedWeapons: saved!.unlockedWeapons,
      equippedWeapon: 'sword',
      equippedWeaponSkins: saved!.equippedWeaponSkins,
      roomName: 'Phòng Skin',
      isPrivate: true,
    });
    assert.equal(room.players[0].selectedSkin, 'fire_sword');

    mgr.joinRoom({
      code: room.code,
      uid: 'u_other',
      displayName: 'Khách',
      playerTag: 'TT2002',
      unlockedWeapons: ['sword', 'dagger'],
      equippedWeapon: 'dagger',
      equippedWeaponSkins: { dagger: 'lightning_dagger' },
    });
    assert.equal(room.players[1].selectedSkin, 'lightning_dagger');

    // Enter weapon_select phase and verify selecting another unlocked weapon updates selectedSkin
    const started = mgr.startWeaponSelect(room.code, login.user.uid);
    assert.equal(started.ok, true);
    const switchPick = mgr.selectWeapon({
      code: room.code,
      uid: login.user.uid,
      weaponId: 'dagger',
      confirm: true,
    });
    assert.equal(switchPick.ok, true);
    assert.equal(room.players[0].selectedSkin, null);
  } finally {
    fs.rmSync(tmp.dir, { recursive: true, force: true });
  }
});

test('AccountStore maintains strict per-account isolation across OTP registration and login', () => {
  const tmp = createTempDbPath();
  try {
    const store = new AccountStore(tmp.file);

    // Register Account A and grant points, gems, unlocked bow, and gold_sword skin
    const otpA = store.createOtpChallenge('alpha@example.com', 'register');
    assert.equal(otpA.ok, true);
    if (!otpA.ok) throw new Error('expected otpA');
    const regA = store.registerWithOtp({
      email: 'alpha@example.com',
      code: otpA.code,
      displayName: 'Alpha',
      password: 'password123',
    });
    assert.equal(regA.ok, true);
    if (!regA.ok) throw new Error('expected regA');

    // Re-requesting register OTP for an already registered email returns clear error
    const dupOtp = store.createOtpChallenge('alpha@example.com', 'register');
    assert.equal(dupOtp.ok, false);

    store.awardGems(regA.user.uid, 80, 'win');
    store.syncUserProgress(regA.user.uid, {
      points: 25000,
      unlockedWeapons: ['sword', 'bow'],
      equippedWeapon: 'bow',
    });

    // Register Account B cleanly without inheriting Account A data
    const otpB = store.createOtpChallenge('beta@example.com', 'register');
    assert.equal(otpB.ok, true);
    if (!otpB.ok) throw new Error('expected otpB');
    const regB = store.registerWithOtp({
      email: 'beta@example.com',
      code: otpB.code,
      displayName: 'Beta',
      password: 'password123',
    });
    assert.equal(regB.ok, true);
    if (!regB.ok) throw new Error('expected regB');

    assert.equal(regB.user.points, 0);
    assert.equal(regB.user.gems, 0);
    assert.deepEqual(regB.user.unlockedWeapons, ['sword']);
    assert.equal(regB.user.equippedWeapon, 'sword');

    const latestA = store.getUserById(regA.user.uid);
    assert.equal(latestA?.points, 25000);
    assert.equal(latestA?.gems, 80);
    assert.deepEqual(latestA?.unlockedWeapons, ['sword', 'bow']);
  } finally {
    fs.rmSync(tmp.dir, { recursive: true, force: true });
  }
});

test('SoloRoomManager.quickMatch pairs waiting players, joins open public rooms, prevents self-match, and supports cancel', () => {
  const mgr = new SoloRoomManager();
  const now0 = 2_000_000;

  // Player 1 enters queue
  const q1 = mgr.quickMatch({
    uid: 'u1',
    displayName: 'Chiến Binh 1',
    playerTag: 'TT1001',
    unlockedWeapons: ['sword', 'bow'],
    equippedWeapon: 'bow',
    now: now0,
  });
  assert.equal(q1.matched, false);
  assert.equal(mgr.isQuickMatchSearching('u1'), true);
  assert.equal(mgr.getQuickMatchQueueSize(), 1);

  // Player 1 clicking quickMatch again never matches with self
  const q1Again = mgr.quickMatch({
    uid: 'u1',
    displayName: 'Chiến Binh 1',
    playerTag: 'TT1001',
    unlockedWeapons: ['sword', 'bow'],
    equippedWeapon: 'bow',
    now: now0 + 500,
  });
  assert.equal(q1Again.matched, false);
  assert.equal(mgr.getQuickMatchQueueSize(), 1);

  // Cancel removes from queue
  assert.equal(mgr.cancelQuickMatch('u1'), true);
  assert.equal(mgr.isQuickMatchSearching('u1'), false);
  assert.equal(mgr.getQuickMatchQueueSize(), 0);

  // Re-queue u1 and match immediately when u2 calls quickMatch
  mgr.quickMatch({
    uid: 'u1',
    displayName: 'Chiến Binh 1',
    playerTag: 'TT1001',
    unlockedWeapons: ['sword', 'bow'],
    equippedWeapon: 'bow',
    now: now0 + 1000,
  });
  const q2 = mgr.quickMatch({
    uid: 'u2',
    displayName: 'Chiến Binh 2',
    playerTag: 'TT1002',
    unlockedWeapons: ['sword'],
    equippedWeapon: 'sword',
    now: now0 + 2000,
  });
  assert.equal(q2.matched, true);
  if (!q2.matched) throw new Error('expected matched');
  assert.equal(q2.room.players.length, 2);
  assert.equal(q2.room.status, 'weapon_select');
  assert.equal(mgr.toSnapshot(q2.room, now0 + 2000).countdownSeconds, SOLO_WEAPON_SELECT_SECONDS);
  assert.equal(mgr.getQuickMatchQueueSize(), 0);

  // Also pairs into an open 1-player public waiting room when queue is empty
  const publicRoom = mgr.createRoom({
    hostUid: 'u3',
    hostName: 'Host3',
    hostTag: 'TT3003',
    unlockedWeapons: ['sword'],
    equippedWeapon: 'sword',
    isPrivate: false,
  });
  const q4 = mgr.quickMatch({
    uid: 'u4',
    displayName: 'Quick4',
    playerTag: 'TT4004',
    unlockedWeapons: ['sword', 'dagger'],
    equippedWeapon: 'dagger',
    now: now0 + 5000,
  });
  assert.equal(q4.matched, true);
  if (!q4.matched) throw new Error('expected match into public room');
  assert.equal(q4.room.code, publicRoom.code);
  assert.equal(q4.room.status, 'weapon_select');
  assert.equal(q4.room.players.length, 2);
});

test('AccountStore.reconcileOfflineProgress merges offline Tro Tan, Boss Gems, and weapon unlocks cleanly', () => {
  const tmp = createTempDbPath();
  try {
    const store = new AccountStore(tmp.file);
    const otp = store.createOtpChallenge('offlinehero@example.com', 'register');
    assert.equal(otp.ok, true);
    if (!otp.ok) throw new Error('expected otp ok');

    const reg = store.registerWithOtp({
      email: 'offlinehero@example.com',
      code: otp.code,
      displayName: 'Chiến Binh Offline',
      password: 'password123',
      initialProgress: {
        points: 10000,
        gems: 5,
        unlockedWeapons: ['sword'],
        equippedWeapon: 'sword',
      },
    });
    assert.equal(reg.ok, true);
    if (!reg.ok) throw new Error('expected reg ok');

    // Simulate offline play: +9000 Tro Tan earned, bought bow (-18000?), wait +9000 & bought dagger (-14000) -> net -5000, +4 Boss Gems
    const reconciled = store.reconcileOfflineProgress(reg.user.uid, {
      pointsDelta: -5000,
      bossGemsDelta: 4,
      unlockedWeapons: ['dagger'],
      equippedWeapon: 'dagger',
    });
    assert.ok(reconciled);
    assert.equal(reconciled.points, 5000);
    assert.equal(reconciled.gems, 9);
    assert.deepEqual(reconciled.unlockedWeapons, ['sword', 'dagger']);
    assert.equal(reconciled.equippedWeapon, 'dagger');

    // Persisted across reload
    const reloaded = new AccountStore(tmp.file);
    const saved = reloaded.getUserById(reg.user.uid);
    assert.equal(saved?.points, 5000);
    assert.equal(saved?.gems, 9);
    assert.equal(verifySessionToken(reg.token), reg.user.uid);
  } finally {
    fs.rmSync(tmp.dir, { recursive: true, force: true });
  }
});

test('SoloRoomManager supports 1000 HP, 200 HP heal flasks, and parry deflection + melee stagger', () => {
  const mgr = new SoloRoomManager();
  const room = mgr.createRoom({
    hostUid: 'h1',
    hostName: 'Hiệp Sĩ',
    hostTag: 'TT7771',
    unlockedWeapons: ['sword', 'bow'],
    equippedWeapon: 'sword',
  });
  mgr.joinRoom({
    code: room.code,
    uid: 'g2',
    displayName: 'Thích Khách',
    playerTag: 'TT7772',
    unlockedWeapons: ['sword', 'bow'],
    equippedWeapon: 'bow',
  });

  const now0 = 5_000_000;
  mgr.startWeaponSelect(room.code, 'h1', now0);
  mgr.tickRooms(now0 + 30_000);
  assert.equal(room.status, 'fighting');
  assert.equal(room.players[0].hp, 1000);
  assert.equal(room.players[0].flasks, SOLO_MAX_FLASKS);

  // Move close in range
  mgr.updatePlayerMotion({
    code: room.code,
    uid: 'h1',
    x: 0,
    y: 0,
    z: 1,
    yaw: Math.PI,
    action: 'idle',
    isBlocking: false,
    now: now0 + 30_100,
  });
  mgr.updatePlayerMotion({
    code: room.code,
    uid: 'g2',
    x: 0,
    y: 0,
    z: -0.5,
    yaw: 0,
    action: 'idle',
    isBlocking: false,
    now: now0 + 30_100,
  });

  // Cannot heal when already at full 1000 HP
  const fullHeal = mgr.applyPlayerHeal({ code: room.code, uid: 'h1', now: now0 + 30_200 });
  assert.equal(fullHeal.ok, false);

  // g2 hits h1 for 150 dmg -> h1 drops to 850 HP, then heals +200 (capped at 1000)
  const firstHit = mgr.applyCombatHit({
    code: room.code,
    attackerUid: 'g2',
    damage: 150,
    range: 3.2,
    now: now0 + 30_400,
  });
  assert.equal(firstHit.appliedDamage, 150);
  assert.equal(room.players[0].hp, 850);

  // Deal 120 more -> 730 HP, then heal -> 930 HP (+200)
  mgr.applyCombatHit({
    code: room.code,
    attackerUid: 'g2',
    damage: 120,
    range: 3.2,
    now: now0 + 30_750,
  });
  assert.equal(room.players[0].hp, 730);

  const healRes = mgr.applyPlayerHeal({ code: room.code, uid: 'h1', now: now0 + 31_000 });
  assert.equal(healRes.ok, true);
  assert.equal(healRes.healed, 200);
  assert.equal(healRes.hp, 930);
  assert.equal(healRes.flasksRemaining, SOLO_MAX_FLASKS - 1);

  // g2 opens parry window -> h1 melee attack gets parried (0 dmg, 1100ms stun)
  mgr.updatePlayerMotion({
    code: room.code,
    uid: 'g2',
    x: 0,
    y: 0,
    z: -0.5,
    yaw: 0,
    action: 'idle',
    isBlocking: true,
    isParrying: true,
    now: now0 + 31_200,
  });
  const parriedMelee = mgr.applyCombatHit({
    code: room.code,
    attackerUid: 'h1',
    damage: 120,
    range: 3.2,
    now: now0 + 31_300,
  });
  assert.equal(parriedMelee.parried, true);
  assert.equal(parriedMelee.appliedDamage, 0);
  assert.equal(parriedMelee.stunMs, SOLO_PARRY_STUN_MS);
  assert.equal(room.players[1].hp, 1000);

  // Stunned attacker h1 cannot deal damage during 1100ms stagger window
  const stunnedAttack = mgr.applyCombatHit({
    code: room.code,
    attackerUid: 'h1',
    damage: 100,
    range: 3.2,
    now: now0 + 31_700,
  });
  assert.equal(stunnedAttack.appliedDamage, 0);

  // After stun expires, h1 parries a long-range bow shot -> 0 dmg without melee stagger
  mgr.updatePlayerMotion({
    code: room.code,
    uid: 'h1',
    x: 0,
    y: 0,
    z: 1,
    yaw: Math.PI,
    action: 'idle',
    isBlocking: true,
    isParrying: true,
    now: now0 + 32_600,
  });
  const parriedBow = mgr.applyCombatHit({
    code: room.code,
    attackerUid: 'g2',
    damage: 90,
    range: 18,
    now: now0 + 32_680,
  });
  assert.equal(parriedBow.parried, true);
  assert.equal(parriedBow.appliedDamage, 0);
  assert.equal(parriedBow.stunMs, 0);
});

test('iosFullscreen rotation helpers accurately remap touch gestures, drag coordinates, and physical landscape auto-reset', () => {
  assert.deepEqual(mapPointerDeltaForRotation(12, -8, false), { dx: 12, dy: -8 });
  assert.deepEqual(mapPointerDeltaForRotation(12, -8, true), { dx: -8, dy: -12 });

  // Center at (100, 200); touch visually right in 90deg clockwise stage means physical +Y
  assert.deepEqual(mapJoystickVectorForRotation(100, 230, 100, 200, true), {
    dx: 30,
    dy: 0,
  });
  // Touch visually down in 90deg clockwise stage means physical -X
  assert.deepEqual(mapJoystickVectorForRotation(75, 200, 100, 200, true), {
    dx: 0,
    dy: 25,
  });

  // Preview rect in rotated stage: top-right visual corner corresponds to physical bottom-right
  const pct = mapRectPercentForRotation(
    200,
    300,
    { left: 100, right: 300, top: 100, width: 200, height: 400 },
    true,
  );
  assert.deepEqual(pct, { xPct: 50, yPct: 50 });

  assert.equal(shouldAutoDisableLandscapeRotate(844, 390), true);
  assert.equal(shouldAutoDisableLandscapeRotate(390, 844), false);
});


