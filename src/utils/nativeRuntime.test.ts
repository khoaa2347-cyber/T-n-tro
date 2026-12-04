import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getNativePlatform,
  isCapacitorNative,
  resolveApiUrl,
  resolveWebSocketUrl,
} from './nativeRuntime.ts';

test('isCapacitorNative distinguishes Web browsers from Capacitor Android native shell', () => {
  assert.equal(
    isCapacitorNative({ location: { protocol: 'https:', host: 'example.com' } }),
    false,
  );
  assert.equal(
    getNativePlatform({ location: { protocol: 'https:', host: 'example.com' } }),
    'web',
  );

  const androidWin = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
    },
    location: { protocol: 'https:', host: 'localhost' },
  };
  assert.equal(isCapacitorNative(androidWin), true);
  assert.equal(getNativePlatform(androidWin), 'android');

  assert.equal(
    isCapacitorNative({ location: { protocol: 'capacitor:', host: 'localhost' } }),
    true,
  );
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

  const androidWin = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
    },
    location: { protocol: 'https:', host: 'localhost' },
  };
  const liveServerUrl = 'https://ais-pre-example.run.app/';
  assert.equal(
    resolveApiUrl('/api/auth/me', { win: androidWin, liveServerUrl }),
    'https://ais-pre-example.run.app/api/auth/me',
  );
  assert.equal(
    resolveWebSocketUrl('tok_abc', { win: androidWin, liveServerUrl }),
    'wss://ais-pre-example.run.app/ws?token=tok_abc',
  );
});
