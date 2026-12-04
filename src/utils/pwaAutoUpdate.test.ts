import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAutoUpdatedAppLink,
  buildCacheBustReloadUrl,
  buildVersionCheckEndpoints,
  extractAppUrlFromManifest,
  extractVersionManifest,
  isSameOriginAsUrl,
  isStandaloneFileProtocol,
  readRecentAttemptedVersion,
  resolveLiveDownloadUrl,
  shouldAutoReloadForVersion,
  shouldReloadOnControllerChange,
  shouldRunPeriodicCheck,
  syncBrowserLinkToVersion,
} from './pwaAutoUpdate';

test('extractVersionManifest safely validates server version.json payloads', () => {
  assert.deepEqual(extractVersionManifest(null), {
    version: null,
    offlineBundleUrl: null,
  });
  assert.deepEqual(extractVersionManifest({ version: '  v20261127-0100 ', offlineBundleUrl: ' /tan-tro-thanh-dien-offline.html ' }), {
    version: 'v20261127-0100',
    offlineBundleUrl: '/tan-tro-thanh-dien-offline.html',
  });
  assert.deepEqual(extractVersionManifest({ version: '', offlineBundleUrl: 123 }), {
    version: null,
    offlineBundleUrl: null,
  });
});

test('shouldAutoReloadForVersion reloads installed apps on mismatch unless mid-combat or already attempted', () => {
  assert.equal(
    shouldAutoReloadForVersion({
      serverVersion: 'v20261127-0200',
      currentVersion: 'v20261127-0100',
      isPlaying: false,
      attemptedVersion: null,
    }),
    true,
  );

  // Never interrupt active gameplay
  assert.equal(
    shouldAutoReloadForVersion({
      serverVersion: 'v20261127-0200',
      currentVersion: 'v20261127-0100',
      isPlaying: true,
      attemptedVersion: null,
    }),
    false,
  );

  // Prevent reload loop if same target version was already attempted in session
  assert.equal(
    shouldAutoReloadForVersion({
      serverVersion: 'v20261127-0200',
      currentVersion: 'v20261127-0100',
      isPlaying: false,
      attemptedVersion: 'v20261127-0200',
    }),
    false,
  );

  // Do not auto-reload when versions match or in dev mode
  assert.equal(
    shouldAutoReloadForVersion({
      serverVersion: 'v20261127-0100',
      currentVersion: 'v20261127-0100',
      isPlaying: false,
      attemptedVersion: null,
    }),
    false,
  );
  assert.equal(
    shouldAutoReloadForVersion({
      serverVersion: 'v20261127-0200',
      currentVersion: 'dev',
      isPlaying: false,
      attemptedVersion: null,
    }),
    false,
  );
});

test('shouldReloadOnControllerChange only reloads when replacing an active SW outside combat', () => {
  assert.equal(
    shouldReloadOnControllerChange({
      isPlaying: false,
      hadControllerBefore: true,
      alreadyReloading: false,
    }),
    true,
  );
  // First-time install (no prior controller) must not force reload
  assert.equal(
    shouldReloadOnControllerChange({
      isPlaying: false,
      hadControllerBefore: false,
      alreadyReloading: false,
    }),
    false,
  );
  // Active combat defers reload
  assert.equal(
    shouldReloadOnControllerChange({
      isPlaying: true,
      hadControllerBefore: true,
      alreadyReloading: false,
    }),
    false,
  );
  // Guard duplicate reload calls
  assert.equal(
    shouldReloadOnControllerChange({
      isPlaying: false,
      hadControllerBefore: true,
      alreadyReloading: true,
    }),
    false,
  );
});

test('shouldRunPeriodicCheck throttles frequent focus/visibility checks cleanly', () => {
  assert.equal(shouldRunPeriodicCheck(0, 1000, 15_000), true);
  assert.equal(shouldRunPeriodicCheck(10_000, 18_000, 15_000), false);
  assert.equal(shouldRunPeriodicCheck(10_000, 25_000, 15_000), true);
});

test('auto-updating app link helpers sync URLs to latest version and preserve params', () => {
  assert.equal(
    extractAppUrlFromManifest({ appUrl: 'https://ais-dev-demo.run.app/' }),
    'https://ais-dev-demo.run.app',
  );
  assert.equal(extractAppUrlFromManifest({ appUrl: 'not-a-url' }), null);

  assert.equal(
    buildAutoUpdatedAppLink({
      windowOrigin: 'https://ais-pre-demo.run.app',
      serverAppUrl: null,
      latestVersion: 'v20261127-035512',
      fallbackUrl: 'https://fallback.run.app',
    }),
    'https://ais-pre-demo.run.app/?v=v20261127-035512',
  );

  // On localhost, prefer live serverAppUrl before fallbackUrl
  assert.equal(
    buildAutoUpdatedAppLink({
      windowOrigin: 'http://localhost:3000',
      serverAppUrl: 'https://ais-dev-demo.run.app',
      latestVersion: 'v20261127-035512',
      fallbackUrl: 'https://fallback.run.app',
    }),
    'https://ais-dev-demo.run.app/?v=v20261127-035512',
  );

  const synced = syncBrowserLinkToVersion(
    'https://ais-pre-demo.run.app/?autostart=1&v=v20261126-0100&_cb=123',
    'v20261127-035512',
  );
  assert.equal(synced.changed, true);
  assert.equal(
    synced.updatedHref,
    'https://ais-pre-demo.run.app/?autostart=1&v=v20261127-035512',
  );

  const reloadUrl = buildCacheBustReloadUrl(
    'https://ais-pre-demo.run.app/?v=old',
    'v20261127-035512',
    99999,
  );
  assert.equal(
    reloadUrl,
    'https://ais-pre-demo.run.app/?v=v20261127-035512&_cb=99999',
  );

  // Attempt cooldown allows retrying after 25s while blocking rapid reload loops
  const recentRaw = JSON.stringify({ version: 'v2', at: 100_000 });
  assert.equal(readRecentAttemptedVersion(recentRaw, 105_000, 25_000), 'v2');
  assert.equal(readRecentAttemptedVersion(recentRaw, 130_000, 25_000), null);
});

test('buildVersionCheckEndpoints & resolveLiveDownloadUrl track AI Studio live across file://, ais-pre, and ais-dev', () => {
  assert.equal(isStandaloneFileProtocol('file:'), true);
  assert.equal(isStandaloneFileProtocol('content:'), true);
  assert.equal(isStandaloneFileProtocol('https:'), false);

  assert.equal(
    isSameOriginAsUrl(
      'https://ais-dev-demo.run.app',
      'https://ais-dev-demo.run.app/?v=1',
    ),
    true,
  );
  assert.equal(
    isSameOriginAsUrl(
      'https://ais-pre-demo.run.app',
      'https://ais-dev-demo.run.app',
    ),
    false,
  );

  // Downloaded .html file (file://) checks AI Studio live directly
  assert.deepEqual(
    buildVersionCheckEndpoints({
      protocol: 'file:',
      origin: 'null',
      liveAiStudioUrl: 'https://ais-dev-demo.run.app',
      timestampMs: 777,
    }),
    [{ url: 'https://ais-dev-demo.run.app/version.json?t=777', source: 'ai-studio-live' }],
  );

  // Shared URL (ais-pre) checks both same-origin and AI Studio live
  assert.deepEqual(
    buildVersionCheckEndpoints({
      protocol: 'https:',
      origin: 'https://ais-pre-demo.run.app',
      liveAiStudioUrl: 'https://ais-dev-demo.run.app',
      timestampMs: 888,
    }),
    [
      { url: '/version.json?t=888', source: 'same-origin' },
      { url: 'https://ais-dev-demo.run.app/version.json?t=888', source: 'ai-studio-live' },
    ],
  );

  // Already on AI Studio live (ais-dev) checks same-origin once
  assert.deepEqual(
    buildVersionCheckEndpoints({
      protocol: 'https:',
      origin: 'https://ais-dev-demo.run.app',
      liveAiStudioUrl: 'https://ais-dev-demo.run.app',
      timestampMs: 999,
    }),
    [{ url: '/version.json?t=999', source: 'same-origin' }],
  );

  // Download from downloaded file:// pulls from live AI Studio bundle
  assert.equal(
    resolveLiveDownloadUrl({
      protocol: 'file:',
      origin: 'null',
      liveAiStudioUrl: 'https://ais-dev-demo.run.app',
      offlineBundleUrl: '/tan-tro-thanh-dien-offline.html',
      version: 'v20261127-120000',
      timestampMs: 555,
    }),
    'https://ais-dev-demo.run.app/tan-tro-thanh-dien-offline.html?v=v20261127-120000&t=555',
  );
});

test('evaluateAppOutdatedStatus accurately classifies outdated, up-to-date, and offline installed apps', async () => {
  const { evaluateAppOutdatedStatus } = await import('./pwaAutoUpdate');
  assert.deepEqual(
    evaluateAppOutdatedStatus({
      currentVersion: 'v20261126-0100',
      latestVersion: 'v20261127-0400',
      isOnline: true,
    }),
    {
      status: 'outdated',
      isOutdated: true,
      currentVersion: 'v20261126-0100',
      latestVersion: 'v20261127-0400',
    },
  );
  assert.deepEqual(
    evaluateAppOutdatedStatus({
      currentVersion: 'v20261127-0400',
      latestVersion: 'v20261127-0400',
      isOnline: true,
    }),
    {
      status: 'up-to-date',
      isOutdated: false,
      currentVersion: 'v20261127-0400',
      latestVersion: 'v20261127-0400',
    },
  );
  assert.deepEqual(
    evaluateAppOutdatedStatus({
      currentVersion: 'v20261126-0100',
      latestVersion: 'v20261126-0100',
      isOnline: false,
    }),
    {
      status: 'offline-unknown',
      isOutdated: false,
      currentVersion: 'v20261126-0100',
      latestVersion: 'v20261126-0100',
    },
  );
  assert.deepEqual(
    evaluateAppOutdatedStatus({
      currentVersion: 'dev',
      latestVersion: 'v20261127-0400',
      isOnline: true,
    }),
    {
      status: 'up-to-date',
      isOutdated: false,
      currentVersion: 'dev',
      latestVersion: 'v20261127-0400',
    },
  );
});


