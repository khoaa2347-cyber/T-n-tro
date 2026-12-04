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
}

declare const __APP_DEV_URL__: string | undefined;

export const NATIVE_SESSION_STORAGE_KEY = 'tan_tro_native_session_v1';

export const DEFAULT_LIVE_SERVER_URL: string = (() => {
  const envUrl =
    typeof import.meta !== 'undefined' &&
    typeof import.meta.env?.VITE_API_BASE_URL === 'string'
      ? import.meta.env.VITE_API_BASE_URL.trim()
      : '';
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof __APP_DEV_URL__ !== 'undefined' && __APP_DEV_URL__) {
    return String(__APP_DEV_URL__).trim().replace(/\/+$/, '');
  }
  return 'https://ais-pre-rru2b4idpourhrib3b7gb6-294057110559.asia-east1.run.app';
})();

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
  const base = (options?.liveServerUrl ?? DEFAULT_LIVE_SERVER_URL)
    .trim()
    .replace(/\/+$/, '');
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
    const base = (options?.liveServerUrl ?? DEFAULT_LIVE_SERVER_URL)
      .trim()
      .replace(/\/+$/, '');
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
