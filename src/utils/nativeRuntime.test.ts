import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NativeLocalAccountStore,
  type SimpleStorageLike,
} from './nativeLocalAccounts.ts';
import {
  getNativePlatform,
  isAiStudioPreviewHost,
  isCapacitorNative,
  readCustomNativeServerUrl,
  resolveApiUrl,
  resolveWebSocketUrl,
  sanitizeCustomServerUrl,
  shouldUseNativeLocalAccountMode,
  writeCustomNativeServerUrl,
} from './nativeRuntime.ts';

function createMemoryStorage(): SimpleStorageLike & { dump(): string } {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
    dump: () => JSON.stringify(Array.from(map.entries())),
  };
}

function createAndroidWindow(storage = createMemoryStorage()) {
  return {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
    },
    location: { protocol: 'https:', host: 'localhost' },
    localStorage: storage,
  };
}

test('isCapacitorNative distinguishes Web browsers from Capacitor Android native shell', () => {
  assert.equal(
    isCapacitorNative({ location: { protocol: 'https:', host: 'example.com' } }),
    false,
  );
  assert.equal(
    getNativePlatform({ location: { protocol: 'https:', host: 'example.com' } }),
    'web',
  );

  const androidWin = createAndroidWindow();
  assert.equal(isCapacitorNative(androidWin), true);
  assert.equal(getNativePlatform(androidWin), 'android');

  assert.equal(
    isCapacitorNative({ location: { protocol: 'capacitor:', host: 'localhost' } }),
    true,
  );
});

test('isAiStudioPreviewHost identifies preview/dev run.app hosts and allows public Cloud Run apps', () => {
  assert.equal(
    isAiStudioPreviewHost(
      'https://ais-pre-rru2b4idpourhrib3b7gb6-294057110559.asia-east1.run.app',
    ),
    true,
  );
  assert.equal(
    isAiStudioPreviewHost(
      'https://ais-dev-abc123-999.us-central1.run.app/api/auth/me',
    ),
    true,
  );
  assert.equal(
    isAiStudioPreviewHost('https://tantro-server-xyz.asia-east1.run.app'),
    false,
  );
  assert.equal(isAiStudioPreviewHost('https://game.example.com'), false);
  assert.equal(isAiStudioPreviewHost('not-a-url'), false);
  assert.equal(isAiStudioPreviewHost(''), false);
});

test('sanitizeCustomServerUrl validates https public servers, local LAN http, and rejects unsafe or preview hosts', () => {
  assert.deepEqual(sanitizeCustomServerUrl('   '), { ok: true, url: '' });
  assert.deepEqual(
    sanitizeCustomServerUrl('https://my-game.asia-east1.run.app/some/path?x=1'),
    { ok: true, url: 'https://my-game.asia-east1.run.app' },
  );
  assert.deepEqual(sanitizeCustomServerUrl('http://192.168.1.25:3000/'), {
    ok: true,
    url: 'http://192.168.1.25:3000',
  });
  assert.deepEqual(sanitizeCustomServerUrl('http://10.0.2.2:3000'), {
    ok: true,
    url: 'http://10.0.2.2:3000',
  });

  // Reject AI Studio preview hosts
  assert.equal(
    sanitizeCustomServerUrl(
      'https://ais-pre-rru2b4idpourhrib3b7gb6-294057110559.asia-east1.run.app',
    ).ok,
    false,
  );
  // Reject non-TLS public hosts and unsafe schemes
  assert.equal(sanitizeCustomServerUrl('http://public-game.example.com').ok, false);
  assert.equal(sanitizeCustomServerUrl('javascript:alert(1)').ok, false);
  assert.equal(sanitizeCustomServerUrl('data:text/html,hi').ok, false);
  assert.equal(sanitizeCustomServerUrl('ftp://files.example.com').ok, false);
});

test('shouldUseNativeLocalAccountMode enables on-device auth on APK unless a public custom server is saved', () => {
  const webWin = { location: { protocol: 'https:', host: 'game.example.com' } };
  assert.equal(shouldUseNativeLocalAccountMode({ win: webWin }), false);

  const androidWin = createAndroidWindow();
  assert.equal(
    shouldUseNativeLocalAccountMode({
      win: androidWin,
      liveServerUrl: 'https://ais-pre-example.asia-east1.run.app',
    }),
    true,
  );
  assert.equal(
    shouldUseNativeLocalAccountMode({
      win: androidWin,
      liveServerUrl: 'not-a-valid-url-username',
    }),
    true,
  );
  assert.equal(
    shouldUseNativeLocalAccountMode({
      win: androidWin,
      liveServerUrl: 'http://insecure-public.example.com',
    }),
    true,
  );
  assert.equal(
    shouldUseNativeLocalAccountMode({
      win: androidWin,
      liveServerUrl: 'https://public-backend.example.com',
    }),
    false,
  );

  // Persisting custom URL toggles native mode off; clearing toggles it back on
  const saved = writeCustomNativeServerUrl('https://prod-api.example.com/', androidWin);
  assert.deepEqual(saved, { ok: true, url: 'https://prod-api.example.com' });
  assert.equal(readCustomNativeServerUrl(androidWin), 'https://prod-api.example.com');
  assert.equal(shouldUseNativeLocalAccountMode({ win: androidWin }), false);

  writeCustomNativeServerUrl('', androidWin);
  assert.equal(readCustomNativeServerUrl(androidWin), '');
  assert.equal(shouldUseNativeLocalAccountMode({ win: androidWin }), true);
});

test('resolveApiUrl and resolveWebSocketUrl target relative origin on Web and live server on Android APK', () => {
  const webWin = {
    location: { protocol: 'https:', host: 'game.example.com' },
  };
  assert.equal(resolveApiUrl('/api/auth/me', { win: webWin }), '/api/auth/me');
  assert.equal(
    resolveWebSocketUrl('tok_123', { win: webWin }),
    'wss://game.example.com/ws?token=tok_123',
  );

  const androidWin = createAndroidWindow();
  const liveServerUrl = 'https://prod-api.example.com/';
  assert.equal(
    resolveApiUrl('/api/auth/me', { win: androidWin, liveServerUrl }),
    'https://prod-api.example.com/api/auth/me',
  );
  assert.equal(
    resolveWebSocketUrl('tok_abc', { win: androidWin, liveServerUrl }),
    'wss://prod-api.example.com/ws?token=tok_abc',
  );
});

test('NativeLocalAccountStore registers with salted PBKDF2-SHA256, never stores plaintext password, and enforces OTP + multi-account isolation', async () => {
  const storage = createMemoryStorage();
  const store = new NativeLocalAccountStore(storage);

  // 1. Register user A with OTP + password
  const otpA = store.sendOtpCode('KnightA@Example.com', 'register');
  assert.equal(otpA.ok, true);
  assert.equal(otpA.isLocalDeviceMode, true);
  assert.match(otpA.previewCode, /^\d{6}$/);

  // Cooldown prevents immediate resend
  assert.throws(() => store.sendOtpCode('knighta@example.com', 'register'));

  // Wrong OTP rejected
  const wrongCode = otpA.previewCode === '000000' ? '111111' : '000000';
  await assert.rejects(() =>
    store.registerWithCode({
      email: 'knighta@example.com',
      code: wrongCode,
      displayName: 'Hiệp Sĩ A',
      password: 'MySecretPassword!99',
    }),
  );

  const userA = await store.registerWithCode({
    email: 'knighta@example.com',
    code: otpA.previewCode,
    displayName: 'Hiệp Sĩ A',
    password: 'MySecretPassword!99',
  });
  assert.equal(userA.email, 'knighta@example.com');
  assert.equal(userA.displayName, 'Hiệp Sĩ A');
  assert.equal('passwordHash' in (userA as unknown as Record<string, unknown>), false);
  assert.equal('passwordSalt' in (userA as unknown as Record<string, unknown>), false);

  // Verify plaintext password is never persisted in storage
  const rawDump = storage.dump();
  assert.equal(rawDump.includes('MySecretPassword!99'), false);

  // Duplicate registration fails at sendOtpCode
  assert.throws(() => store.sendOtpCode('knighta@example.com', 'register'));

  // Sync profile preserves authoritative gems/skins (prevents arbitrary gem minting)
  const syncedA = store.syncProfile({
    points: 35000,
    gems: 9999,
    unlockedWeapons: ['sword', 'spear'],
    equippedWeapon: 'spear',
    skins: ['fake_skin'],
    equippedSkin: 'default',
    equippedWeaponSkins: {},
  });
  assert.equal(syncedA.points, 35000);
  assert.equal(syncedA.gems, 0);
  assert.equal(syncedA.skins.includes('fake_skin'), false);
  assert.deepEqual(syncedA.skins, ['ash_default']);
  assert.equal(syncedA.equippedWeapon, 'spear');

  // Grant boss gems legitimately via offline delta + claimBossDefeatGems
  const offlineA = store.syncOfflineProgress({
    pointsDelta: 500,
    bossGemsDelta: 60,
    unlockedWeapons: ['sword', 'spear', 'greathammer'],
    equippedWeapon: 'spear',
  });
  assert.equal(offlineA.points, 35500);
  assert.equal(offlineA.gems, 60);
  assert.ok(offlineA.unlockedWeapons.includes('greathammer'));

  const bossReward = store.claimBossDefeatGems();
  assert.ok(bossReward.gemAwarded >= 1);
  assert.equal(bossReward.user.gems, 60 + bossReward.gemAwarded);

  const gacha = store.rollSkinGacha(0.001);
  assert.ok(gacha.wonSkin !== null);
  assert.equal(gacha.user.gems, 60 + bossReward.gemAwarded - 50);

  // Session persists across store reload
  const reloadedStore = new NativeLocalAccountStore(storage);
  assert.equal(reloadedStore.getCurrentUser()?.uid, userA.uid);

  // Logout clears active user
  reloadedStore.logout();
  assert.equal(reloadedStore.getCurrentUser(), null);

  // Wrong password fails; correct password succeeds
  await assert.rejects(() =>
    reloadedStore.loginWithPassword({
      email: 'knighta@example.com',
      password: 'WrongPassword!',
    }),
  );
  const loggedBackA = await reloadedStore.loginWithPassword({
    email: 'knighta@example.com',
    password: 'MySecretPassword!99',
  });
  assert.equal(loggedBackA.uid, userA.uid);
  assert.equal(loggedBackA.points, 35500);

  // 2. OTP-only auto-created user B is isolated from user A and cannot use password login
  const otpB = reloadedStore.sendOtpCode('warriorb@example.com', 'login');
  const userB = reloadedStore.loginWithCode({
    email: 'warriorb@example.com',
    code: otpB.previewCode,
    displayName: 'Chiến Binh B',
  });
  assert.notEqual(userB.uid, userA.uid);
  assert.equal(userB.points, 0);
  assert.equal(userB.gems, 0);
  assert.deepEqual(userB.unlockedWeapons, ['sword']);

  reloadedStore.logout();
  await assert.rejects(() =>
    reloadedStore.loginWithPassword({
      email: 'warriorb@example.com',
      password: 'AnyPassword123',
    }),
  );
});

test('NativeLocalAccountStore locks out OTP after 5 wrong attempts', () => {
  const storage = createMemoryStorage();
  const store = new NativeLocalAccountStore(storage);
  const otp = store.sendOtpCode('lockout@example.com', 'login');
  const bad = otp.previewCode === '123456' ? '654321' : '123456';

  for (let i = 0; i < 5; i++) {
    assert.throws(() =>
      store.loginWithCode({ email: 'lockout@example.com', code: bad }),
    );
  }
  // Even the previously valid code is now rejected because entry was cleared
  assert.throws(() =>
    store.loginWithCode({ email: 'lockout@example.com', code: otp.previewCode }),
  );
});
