export interface CapacitorWindowLike {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
  location?: {
    protocol?: string;
    host?: string;
    origin?: string;
  };
  localStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
}

declare const __APP_DEV_URL__: string | undefined;

export const NATIVE_SESSION_STORAGE_KEY = 'tan_tro_native_session_v1';
export const NATIVE_SERVER_URL_STORAGE_KEY = 'tan_tro_native_server_url_v1';

function isValidHttpOrigin(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const proto = parsed.protocol.toLowerCase();
    if (proto === 'https:' || proto === 'http:') {
      return parsed.origin;
    }
    return '';
  } catch {
    return '';
  }
}

export const DEFAULT_LIVE_SERVER_URL: string = (() => {
  const envUrl =
    typeof import.meta !== 'undefined' &&
    typeof import.meta.env?.VITE_API_BASE_URL === 'string'
      ? import.meta.env.VITE_API_BASE_URL.trim()
      : '';
  const validEnvOrigin = isValidHttpOrigin(envUrl);
  if (validEnvOrigin) {
    return validEnvOrigin;
  }
  if (typeof __APP_DEV_URL__ !== 'undefined' && __APP_DEV_URL__) {
    const validDevOrigin = isValidHttpOrigin(String(__APP_DEV_URL__));
    if (validDevOrigin) {
      return validDevOrigin;
    }
  }
  return 'https://ais-pre-rru2b4idpourhrib3b7gb6-294057110559.asia-east1.run.app';
})();

/**
 * AI Studio preview/dev hosts (`ais-pre-*.run.app`, `ais-dev-*.run.app`) sit behind
 * a Google browser cookie check (`302 -> /__cookie_check.html`) that rejects
 * cross-origin API requests from standalone mobile WebViews.
 */
export function isAiStudioPreviewHost(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase();
    return /^(ais-pre|ais-dev)-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app$/i.test(host);
  } catch {
    return false;
  }
}

/**
 * Validates and normalizes a user-entered backend server URL for the Android APK.
 * Allows `https://` public servers, plus `http://` only for local/LAN testing.
 */
export function sanitizeCustomServerUrl(
  raw: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, url: '' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Địa chỉ máy chủ không hợp lệ. Ví dụ: https://ten-server-cua-ban.run.app',
    };
  }
  const proto = parsed.protocol.toLowerCase();
  const host = parsed.hostname.toLowerCase();
  if (proto === 'https:') {
    if (isAiStudioPreviewHost(parsed.origin)) {
      return {
        ok: false,
        error:
          'Link preview AI Studio (ais-pre / ais-dev) bị chặn đăng nhập từ APK ngoài trình duyệt. Hãy dùng link máy chủ đã deploy công khai hoặc để trống để lưu trên máy.',
      };
    }
    return { ok: true, url: parsed.origin };
  }
  if (proto === 'http:') {
    const isLocalDev =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '10.0.2.2' ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
    if (isLocalDev) {
      return { ok: true, url: parsed.origin };
    }
    return {
      ok: false,
      error: 'Máy chủ công khai bắt buộc dùng giao thức bảo mật https://.',
    };
  }
  return {
    ok: false,
    error: 'Chỉ hỗ trợ giao thức https:// (hoặc http:// mạng nội bộ để thử nghiệm).',
  };
}

export function isCapacitorNative(
  win: CapacitorWindowLike | undefined = typeof window !== 'undefined'
    ? (window as unknown as CapacitorWindowLike)
    : undefined,
): boolean {
  if (!win) return false;
  try {
    if (typeof win.Capacitor?.isNativePlatform === 'function') {
      if (win.Capacitor.isNativePlatform()) {
        return true;
      }
    }
  } catch {
    // Ignore bridge access errors
  }
  const proto = win.location?.protocol ?? '';
  return proto === 'capacitor:' || proto === 'ionic:';
}

export function getNativePlatform(
  win: CapacitorWindowLike | undefined = typeof window !== 'undefined'
    ? (window as unknown as CapacitorWindowLike)
    : undefined,
): 'android' | 'ios' | 'web' {
  if (!isCapacitorNative(win)) return 'web';
  try {
    const plat = win?.Capacitor?.getPlatform?.();
    if (plat === 'android' || plat === 'ios') return plat;
  } catch {
    // Ignore
  }
  return 'android';
}

export function readCustomNativeServerUrl(
  win: CapacitorWindowLike | undefined = typeof window !== 'undefined'
    ? (window as unknown as CapacitorWindowLike)
    : undefined,
): string {
  if (!isCapacitorNative(win)) return '';
  try {
    const saved = win?.localStorage?.getItem(NATIVE_SERVER_URL_STORAGE_KEY);
    if (!saved) return '';
    const check = sanitizeCustomServerUrl(saved);
    return check.ok ? check.url : '';
  } catch {
    return '';
  }
}

export function writeCustomNativeServerUrl(
  rawUrl: string,
  win: CapacitorWindowLike | undefined = typeof window !== 'undefined'
    ? (window as unknown as CapacitorWindowLike)
    : undefined,
): { ok: true; url: string } | { ok: false; error: string } {
  const check = sanitizeCustomServerUrl(rawUrl);
  if (!check.ok) return check;
  if (isCapacitorNative(win)) {
    try {
      if (check.url) {
        win?.localStorage?.setItem(NATIVE_SERVER_URL_STORAGE_KEY, check.url);
      } else {
        win?.localStorage?.removeItem(NATIVE_SERVER_URL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
  return check;
}

export function getEffectiveNativeServerUrl(options?: {
  win?: CapacitorWindowLike;
  liveServerUrl?: string;
}): string {
  if (typeof options?.liveServerUrl === 'string') {
    return isValidHttpOrigin(options.liveServerUrl);
  }
  const win =
    options?.win ??
    (typeof window !== 'undefined'
      ? (window as unknown as CapacitorWindowLike)
      : undefined);
  const custom = readCustomNativeServerUrl(win);
  if (custom) return custom;
  return isValidHttpOrigin(DEFAULT_LIVE_SERVER_URL);
}

/**
 * Inside a standalone Android/iOS APK, if no valid public online server has been configured
 * (blank, malformed env var, insecure public http://, or an AI Studio preview URL which
 * enforces a Google browser cookie check), use the secure on-device account store so
 * login/register/progress saving work immediately.
 */
export function shouldUseNativeLocalAccountMode(options?: {
  win?: CapacitorWindowLike;
  liveServerUrl?: string;
}): boolean {
  const win =
    options?.win ??
    (typeof window !== 'undefined'
      ? (window as unknown as CapacitorWindowLike)
      : undefined);
  if (!isCapacitorNative(win)) return false;
  const base = getEffectiveNativeServerUrl({ win, liveServerUrl: options?.liveServerUrl });
  if (!base) return true;
  const check = sanitizeCustomServerUrl(base);
  return !check.ok || !check.url;
}

export function resolveApiUrl(
  path: string,
  options?: {
    win?: CapacitorWindowLike;
    liveServerUrl?: string;
  },
): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const win =
    options?.win ??
    (typeof window !== 'undefined'
      ? (window as unknown as CapacitorWindowLike)
      : undefined);
  if (!isCapacitorNative(win)) {
    return normalizedPath;
  }
  const base = getEffectiveNativeServerUrl({ win, liveServerUrl: options?.liveServerUrl });
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

export function resolveWebSocketUrl(
  token: string | null | undefined,
  options?: {
    win?: CapacitorWindowLike;
    liveServerUrl?: string;
  },
): string {
  const win =
    options?.win ??
    (typeof window !== 'undefined'
      ? (window as unknown as CapacitorWindowLike)
      : undefined);
  const tokenParam = token ? `?token=${encodeURIComponent(token)}` : '';

  if (isCapacitorNative(win)) {
    const base = getEffectiveNativeServerUrl({ win, liveServerUrl: options?.liveServerUrl });
    const wsBase = base.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    return `${wsBase}/ws${tokenParam}`;
  }

  const proto = win?.location?.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = win?.location?.host || 'localhost:3000';
  return `${proto}//${host}/ws${tokenParam}`;
}

export function readNativePersistedToken(): string | null {
  if (typeof window === 'undefined' || !isCapacitorNative()) return null;
  try {
    const t = window.localStorage?.getItem(NATIVE_SESSION_STORAGE_KEY);
    return t && t.trim() ? t.trim() : null;
  } catch {
    return null;
  }
}

export function writeNativePersistedToken(token: string | null): void {
  if (typeof window === 'undefined' || !isCapacitorNative()) return;
  try {
    if (token && token.trim()) {
      window.localStorage?.setItem(NATIVE_SESSION_STORAGE_KEY, token.trim());
    } else {
      window.localStorage?.removeItem(NATIVE_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
