import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canUseNativeFullscreen,
  computeEffectiveFullscreen,
  isIosDevice,
} from './iosFullscreen';

test('isIosDevice detects iPhone, iPad, iPod, and iPadOS touch Macs while excluding desktop/Android', () => {
  assert.equal(
    isIosDevice(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15',
      'iPhone',
      5,
    ),
    true,
  );
  assert.equal(
    isIosDevice(
      'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15',
      'iPad',
      5,
    ),
    true,
  );
  // iPadOS 13+ desktop mode UA reports Macintosh with MacIntel + maxTouchPoints > 1
  assert.equal(
    isIosDevice(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
      'MacIntel',
      5,
    ),
    true,
  );
  assert.equal(
    isIosDevice(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
      'MacIntel',
      0,
    ),
    false,
  );
  assert.equal(
    isIosDevice(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36',
      'Linux aarch64',
      5,
    ),
    false,
  );
});

test('canUseNativeFullscreen and computeEffectiveFullscreen support iOS immersive and standalone PWA modes', () => {
  assert.equal(canUseNativeFullscreen(null), false);
  assert.equal(canUseNativeFullscreen({} as HTMLElement), false);
  assert.equal(
    canUseNativeFullscreen({ requestFullscreen: () => Promise.resolve() } as unknown as HTMLElement),
    true,
  );
  assert.equal(
    canUseNativeFullscreen({
      webkitRequestFullscreen: () => Promise.resolve(),
    } as unknown as HTMLElement),
    true,
  );

  assert.equal(computeEffectiveFullscreen(false, false, false), false);
  assert.equal(computeEffectiveFullscreen(true, false, false), true);
  assert.equal(computeEffectiveFullscreen(false, true, false), true);
  assert.equal(computeEffectiveFullscreen(false, false, true), true);
});
