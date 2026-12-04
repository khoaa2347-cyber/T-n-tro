export function isIosDevice(
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  platform = typeof navigator !== 'undefined' ? navigator.platform : '',
  maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0,
): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) {
    return true;
  }
  // iPadOS 13+ reports Macintosh in userAgent with touch points > 1
  if (platform === 'MacIntel' && maxTouchPoints > 1) {
    return true;
  }
  return false;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches
    ) {
      return true;
    }
  }
  return false;
}

export function canUseNativeFullscreen(el?: HTMLElement | null): boolean {
  if (!el) return false;
  const fsEl = el as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void>;
  };
  const doc = typeof document !== 'undefined'
    ? (document as Document & { fullscreenEnabled?: boolean; webkitFullscreenEnabled?: boolean })
    : null;
  if (doc && doc.fullscreenEnabled === false && doc.webkitFullscreenEnabled === false) {
    return false;
  }
  return Boolean(
    typeof fsEl.requestFullscreen === 'function' ||
      typeof fsEl.webkitRequestFullscreen === 'function',
  );
}

export function computeEffectiveFullscreen(
  nativeFullscreen: boolean,
  iosImmersiveFullscreen: boolean,
  standalonePwa: boolean,
): boolean {
  return nativeFullscreen || iosImmersiveFullscreen || standalonePwa;
}

export function isPortraitViewport(width: number, height: number): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height)) return false;
  return height > width;
}

export function shouldAutoDisableLandscapeRotate(
  width: number,
  height: number,
): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height)) return false;
  return width > height;
}

/**
 * When #app-stage is rotated 90deg clockwise (`transform: rotate(90deg) translateY(-100%)`),
 * visual +X corresponds to viewport +Y, and visual +Y corresponds to viewport -X.
 */
export function mapPointerDeltaForRotation(
  dx: number,
  dy: number,
  landscapeRotated: boolean,
): { dx: number; dy: number } {
  if (!landscapeRotated) return { dx, dy };
  return { dx: dy || 0, dy: -dx || 0 };
}

export function mapJoystickVectorForRotation(
  clientX: number,
  clientY: number,
  centerX: number,
  centerY: number,
  landscapeRotated: boolean,
): { dx: number; dy: number } {
  const rawDx = clientX - centerX;
  const rawDy = clientY - centerY;
  return mapPointerDeltaForRotation(rawDx, rawDy, landscapeRotated);
}

export function mapRectPercentForRotation(
  clientX: number,
  clientY: number,
  rect: { left: number; right: number; top: number; width: number; height: number },
  landscapeRotated: boolean,
): { xPct: number; yPct: number } {
  if (rect.width <= 0 || rect.height <= 0) {
    return { xPct: 50, yPct: 50 };
  }
  if (!landscapeRotated) {
    return {
      xPct: ((clientX - rect.left) / rect.width) * 100,
      yPct: ((clientY - rect.top) / rect.height) * 100,
    };
  }
  return {
    xPct: ((clientY - rect.top) / rect.height) * 100,
    yPct: ((rect.right - clientX) / rect.width) * 100,
  };
}

export function tryCollapseIosSafariBars(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    window.scrollTo(0, 1);
    window.requestAnimationFrame(() => {
      window.scrollTo(0, 1);
    });
  } catch {
    // Ignore scroll restrictions in embedded frames
  }
}
