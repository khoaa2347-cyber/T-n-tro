export interface ParsedVersionManifest {
  version: string | null;
  offlineBundleUrl: string | null;
}

export const AUTO_UPDATE_STORAGE_KEY = 'tan_tro_auto_updated_ver';
export const UPDATE_READY_EVENT = 'tan-tro:pwa-update-ready';
export const AUTO_UPDATE_RETRY_COOLDOWN_MS = 25_000;

export function extractVersionManifest(raw: unknown): ParsedVersionManifest {
  if (!raw || typeof raw !== 'object') {
    return { version: null, offlineBundleUrl: null };
  }
  const obj = raw as Record<string, unknown>;
  const version =
    typeof obj.version === 'string' && obj.version.trim().length > 0
      ? obj.version.trim()
      : null;
  const offlineBundleUrl =
    typeof obj.offlineBundleUrl === 'string' && obj.offlineBundleUrl.trim().length > 0
      ? obj.offlineBundleUrl.trim()
      : null;
  return { version, offlineBundleUrl };
}

export interface AppOutdatedStatus {
  status: 'up-to-date' | 'outdated' | 'offline-unknown';
  isOutdated: boolean;
  currentVersion: string;
  latestVersion: string;
}

export function evaluateAppOutdatedStatus(params: {
  currentVersion: string;
  latestVersion: string | null | undefined;
  isOnline: boolean;
}): AppOutdatedStatus {
  const curr = (params.currentVersion || 'dev').trim();
  const latest = (params.latestVersion || '').trim();
  if (!params.isOnline && (!latest || latest === curr)) {
    return {
      status: 'offline-unknown',
      isOutdated: false,
      currentVersion: curr,
      latestVersion: latest || curr,
    };
  }
  if (!latest || latest === 'dev' || curr === 'dev' || latest === curr) {
    return {
      status: 'up-to-date',
      isOutdated: false,
      currentVersion: curr,
      latestVersion: latest || curr,
    };
  }
  return {
    status: 'outdated',
    isOutdated: true,
    currentVersion: curr,
    latestVersion: latest,
  };
}

export function extractAppUrlFromManifest(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.appUrl !== 'string') return null;
  const trimmed = obj.appUrl.trim().replace(/\/+$/, '');
  return /^https?:\/\/.+/.test(trimmed) ? trimmed : null;
}

export function resolveBaseAppUrl(params: {
  windowOrigin?: string | null;
  serverAppUrl?: string | null;
  fallbackUrl: string;
}): string {
  const origin = (params.windowOrigin ?? '').trim().replace(/\/+$/, '');
  const isLocal =
    !origin ||
    origin.includes('localhost') ||
    origin.includes('127.0.0.1');
  if (!isLocal && /^https?:\/\/.+/.test(origin)) {
    return origin;
  }
  const srv = (params.serverAppUrl ?? '').trim().replace(/\/+$/, '');
  if (srv && !srv.includes('localhost') && !srv.includes('127.0.0.1') && /^https?:\/\/.+/.test(srv)) {
    return srv;
  }
  return params.fallbackUrl.trim().replace(/\/+$/, '');
}

export function isStandaloneFileProtocol(protocol?: string | null): boolean {
  const p = (protocol ?? '').toLowerCase().trim();
  return p === 'file:' || p === 'content:';
}

export function isSameOriginAsUrl(
  origin?: string | null,
  targetUrl?: string | null,
): boolean {
  const cleanOrigin = (origin ?? '').trim().replace(/\/+$/, '');
  const cleanTarget = (targetUrl ?? '').trim().replace(/\/+$/, '');
  if (!cleanOrigin || !cleanTarget || cleanOrigin === 'null') return false;
  try {
    return new URL(cleanOrigin).origin === new URL(cleanTarget).origin;
  } catch {
    return cleanOrigin === cleanTarget;
  }
}

export interface VersionCheckEndpoint {
  url: string;
  source: 'same-origin' | 'ai-studio-live';
}

export function buildVersionCheckEndpoints(params: {
  protocol?: string | null;
  origin?: string | null;
  liveAiStudioUrl: string;
  timestampMs?: number;
}): VersionCheckEndpoint[] {
  const ts = params.timestampMs ?? Date.now();
  const cleanLive = params.liveAiStudioUrl.trim().replace(/\/+$/, '');
  const liveEndpoint = cleanLive
    ? `${cleanLive}/version.json?t=${ts}`
    : null;

  if (isStandaloneFileProtocol(params.protocol)) {
    return liveEndpoint ? [{ url: liveEndpoint, source: 'ai-studio-live' }] : [];
  }

  const endpoints: VersionCheckEndpoint[] = [
    { url: `/version.json?t=${ts}`, source: 'same-origin' },
  ];

  const origin = (params.origin ?? '').trim();
  const isLocalHost =
    origin.includes('localhost') || origin.includes('127.0.0.1');
  if (
    liveEndpoint &&
    !isLocalHost &&
    !isSameOriginAsUrl(origin, cleanLive)
  ) {
    endpoints.push({ url: liveEndpoint, source: 'ai-studio-live' });
  }

  return endpoints;
}

export function resolveLiveDownloadUrl(params: {
  protocol?: string | null;
  origin?: string | null;
  liveAiStudioUrl: string;
  offlineBundleUrl: string;
  version: string;
  timestampMs?: number;
}): string {
  const ts = params.timestampMs ?? Date.now();
  const cleanBundle = params.offlineBundleUrl.startsWith('/')
    ? params.offlineBundleUrl
    : `/${params.offlineBundleUrl}`;
  const query = `?v=${encodeURIComponent(params.version)}&t=${ts}`;
  const cleanLive = params.liveAiStudioUrl.trim().replace(/\/+$/, '');

  if (
    isStandaloneFileProtocol(params.protocol) ||
    (!isSameOriginAsUrl(params.origin, cleanLive) &&
      !(params.origin ?? '').includes('localhost') &&
      !(params.origin ?? '').includes('127.0.0.1'))
  ) {
    return cleanLive ? `${cleanLive}${cleanBundle}${query}` : `${cleanBundle}${query}`;
  }
  return `${cleanBundle}${query}`;
}

export function buildAutoUpdatedAppLink(params: {
  windowOrigin?: string | null;
  serverAppUrl?: string | null;
  latestVersion?: string | null;
  fallbackUrl: string;
}): string {
  const baseUrl = resolveBaseAppUrl(params);
  const ver = (params.latestVersion ?? '').trim();
  if (!ver || ver === 'dev') {
    return `${baseUrl}/`;
  }
  return `${baseUrl}/?v=${encodeURIComponent(ver)}`;
}

export function syncBrowserLinkToVersion(
  currentHref: string,
  version: string | null | undefined,
): { updatedHref: string; changed: boolean } {
  const ver = (version ?? '').trim();
  try {
    const parsed = new URL(currentHref);
    const hadCb = parsed.searchParams.has('_cb');
    const prevVer = parsed.searchParams.get('v');
    if (hadCb) {
      parsed.searchParams.delete('_cb');
    }
    if (ver && ver !== 'dev') {
      parsed.searchParams.set('v', ver);
    }
    const nextHref = parsed.toString();
    return {
      updatedHref: nextHref,
      changed: hadCb || (Boolean(ver && ver !== 'dev') && prevVer !== ver),
    };
  } catch {
    return { updatedHref: currentHref, changed: false };
  }
}

export function buildCacheBustReloadUrl(
  currentHref: string,
  targetVersion?: string | null,
  timestampMs = Date.now(),
): string {
  try {
    const parsed = new URL(currentHref);
    if (targetVersion && targetVersion !== 'dev') {
      parsed.searchParams.set('v', targetVersion);
    }
    parsed.searchParams.set('_cb', String(timestampMs));
    return parsed.toString();
  } catch {
    const sep = currentHref.includes('?') ? '&' : '?';
    return `${currentHref}${sep}_cb=${timestampMs}`;
  }
}

export function readRecentAttemptedVersion(
  rawValue: string | null,
  nowMs = Date.now(),
  cooldownMs = AUTO_UPDATE_RETRY_COOLDOWN_MS,
): string | null {
  if (!rawValue) return null;
  if (!rawValue.startsWith('{')) {
    return rawValue;
  }
  try {
    const parsed = JSON.parse(rawValue) as { version?: unknown; at?: unknown };
    if (typeof parsed.version !== 'string') return null;
    if (typeof parsed.at === 'number' && nowMs - parsed.at > cooldownMs) {
      return null;
    }
    return parsed.version;
  } catch {
    return null;
  }
}

export function shouldAutoReloadForVersion(params: {
  serverVersion: string | null;
  currentVersion: string;
  isPlaying: boolean;
  attemptedVersion: string | null;
}): boolean {
  const { serverVersion, currentVersion, isPlaying, attemptedVersion } = params;
  if (!serverVersion || serverVersion === 'dev' || currentVersion === 'dev') {
    return false;
  }
  if (serverVersion === currentVersion) {
    return false;
  }
  if (isPlaying) {
    return false;
  }
  if (attemptedVersion === serverVersion) {
    return false;
  }
  return true;
}

export function shouldReloadOnControllerChange(params: {
  isPlaying: boolean;
  hadControllerBefore: boolean;
  alreadyReloading: boolean;
}): boolean {
  return (
    params.hadControllerBefore &&
    !params.isPlaying &&
    !params.alreadyReloading
  );
}

export function shouldRunPeriodicCheck(
  lastCheckedAt: number,
  now: number,
  minIntervalMs = 15_000,
): boolean {
  if (lastCheckedAt <= 0) return true;
  return now - lastCheckedAt >= minIntervalMs;
}

export function isGameCurrentlyPlaying(): boolean {
  if (typeof document === 'undefined') return false;
  const state = document.body?.dataset?.state;
  return state === 'playing' || state === 'paused' || state === 'gameover';
}

export async function applyServiceWorkerAndCacheUpdate(
  targetVersion?: string | null,
): Promise<void> {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  if (targetVersion) {
    try {
      window.sessionStorage.setItem(
        AUTO_UPDATE_STORAGE_KEY,
        JSON.stringify({ version: targetVersion, at: Date.now() }),
      );
    } catch {
      // Ignore storage failures in private contexts
    }
  }

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          try {
            if (reg.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
          } catch {
            // Ignore individual SW message errors
          }
        }),
      );
    }
  } catch {
    // Ignore SW communication errors
  }

  const nextUrl = buildCacheBustReloadUrl(window.location.href, targetVersion);
  window.location.replace(nextUrl);
}

