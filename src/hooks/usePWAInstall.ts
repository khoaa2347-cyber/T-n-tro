import { useCallback, useEffect, useRef, useState } from 'react';
import { isCapacitorNative } from '../utils/nativeRuntime';
import {
  applyServiceWorkerAndCacheUpdate,
  buildAutoUpdatedAppLink,
  buildVersionCheckEndpoints,
  extractAppUrlFromManifest,
  extractVersionManifest,
  isSameOriginAsUrl,
  isStandaloneFileProtocol,
  resolveBaseAppUrl,
  resolveLiveDownloadUrl,
  shouldRunPeriodicCheck,
  syncBrowserLinkToVersion,
  UPDATE_READY_EVENT,
} from '../utils/pwaAutoUpdate';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface NetworkInformationLike extends EventTarget {
  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
}

export const LIVE_AI_STUDIO_URL: string =
  typeof __APP_DEV_URL__ !== 'undefined' && __APP_DEV_URL__
    ? __APP_DEV_URL__
    : 'https://ais-pre-rru2b4idpourhrib3b7gb6-294057110559.asia-east1.run.app';

export const CURRENT_BUILD_VERSION: string =
  typeof __APP_BUILD_VERSION__ !== 'undefined' ? __APP_BUILD_VERSION__ : 'dev';

export function usePWAInstall(options?: { enableAutoSync?: boolean }) {
  const enableAutoSync = Boolean(options?.enableAutoSync);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  const [latestVersion, setLatestVersion] = useState<string>(
    CURRENT_BUILD_VERSION,
  );
  const [serverAppUrl, setServerAppUrl] = useState<string | null>(
    LIVE_AI_STUDIO_URL,
  );
  const [hasUpdate, setHasUpdate] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [updateSource, setUpdateSource] = useState<
    'same-origin' | 'ai-studio-live' | null
  >(null);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [downloadState, setDownloadState] = useState<
    'idle' | 'downloading' | 'done' | 'error'
  >('idle');
  const [downloadFilename, setDownloadFilename] = useState<string>('');
  const lastCheckRef = useRef(0);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const handleSwUpdateReady = () => {
      setHasUpdate(true);
      setUpdateReady(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener(UPDATE_READY_EVENT, handleSwUpdateReady);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt,
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener(UPDATE_READY_EVENT, handleSwUpdateReady);
    };
  }, []);

  const applyUpdate = useCallback(
    async (targetVer?: string | null) => {
      if (isCapacitorNative()) {
        return;
      }
      const target = targetVer ?? latestVersion;
      if (updateSource === 'ai-studio-live') {
        const liveHref = buildAutoUpdatedAppLink({
          windowOrigin: LIVE_AI_STUDIO_URL,
          serverAppUrl: LIVE_AI_STUDIO_URL,
          latestVersion: target,
          fallbackUrl: LIVE_AI_STUDIO_URL,
        });
        setIsApplyingUpdate(true);
        window.location.replace(liveHref);
        return;
      }
      setIsApplyingUpdate(true);
      await applyServiceWorkerAndCacheUpdate(target);
    },
    [latestVersion, updateSource],
  );

  const checkForUpdates = useCallback(
    async (opts?: { autoApply?: boolean; force?: boolean }): Promise<{
      latestVersion: string;
      hasUpdate: boolean;
      offlineBundleUrl: string;
      source: 'same-origin' | 'ai-studio-live' | null;
    }> => {
      const now = Date.now();
      if (
        !opts?.force &&
        !shouldRunPeriodicCheck(lastCheckRef.current, now, 10_000)
      ) {
        return {
          latestVersion,
          hasUpdate,
          offlineBundleUrl: '/tan-tro-thanh-dien-offline.html',
          source: updateSource,
        };
      }
      lastCheckRef.current = now;

      setCheckingUpdate(true);
      let resolvedVersion = CURRENT_BUILD_VERSION;
      let offlineBundleUrl = '/tan-tro-thanh-dien-offline.html';
      let updateDetected = false;
      let detectedSource: 'same-origin' | 'ai-studio-live' | null = null;

      const runningNative = isCapacitorNative();
      try {
        if (
          !runningNative &&
          typeof navigator !== 'undefined' &&
          'serviceWorker' in navigator &&
          !isStandaloneFileProtocol(window.location.protocol)
        ) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.update().catch(() => {});
            if (navigator.serviceWorker.controller && reg.waiting) {
              updateDetected = true;
              detectedSource = 'same-origin';
            }
          }
        }

        const endpoints = buildVersionCheckEndpoints({
          protocol: typeof window !== 'undefined' ? window.location.protocol : 'https:',
          origin: typeof window !== 'undefined' ? window.location.origin : '',
          liveAiStudioUrl: LIVE_AI_STUDIO_URL,
          timestampMs: Date.now(),
        });

        for (const endpoint of endpoints) {
          try {
            const res = await fetch(endpoint.url, {
              cache: 'no-store',
              mode: endpoint.source === 'ai-studio-live' ? 'cors' : 'same-origin',
            });
            if (!res.ok) continue;
            const rawJson: unknown = await res.json();
            const parsed = extractVersionManifest(rawJson);
            const nextAppUrl = extractAppUrlFromManifest(rawJson);
            if (nextAppUrl) {
              setServerAppUrl(nextAppUrl);
            }
            if (parsed.offlineBundleUrl) {
              offlineBundleUrl = parsed.offlineBundleUrl;
            }
            if (parsed.version) {
              const differs =
                CURRENT_BUILD_VERSION !== 'dev' &&
                parsed.version !== CURRENT_BUILD_VERSION;
              if (endpoint.source === 'same-origin') {
                resolvedVersion = parsed.version;
                if (differs) {
                  updateDetected = true;
                  detectedSource = 'same-origin';
                }
              } else if (differs) {
                resolvedVersion = parsed.version;
                updateDetected = true;
                detectedSource = 'ai-studio-live';
              } else if (resolvedVersion === CURRENT_BUILD_VERSION) {
                resolvedVersion = parsed.version;
              }
            }
          } catch {
            // Endpoint offline or blocked by CORS/auth — continue gracefully
          }
        }
      } finally {
        setLatestVersion(resolvedVersion);
        if (
          !runningNative &&
          typeof window !== 'undefined' &&
          !isStandaloneFileProtocol(window.location.protocol)
        ) {
          const synced = syncBrowserLinkToVersion(window.location.href, resolvedVersion);
          if (synced.changed) {
            try {
              window.history.replaceState(null, '', synced.updatedHref);
            } catch {
              // Ignore restricted frame errors
            }
          }
        }
        setHasUpdate(runningNative ? false : updateDetected);
        setUpdateSource(runningNative ? null : detectedSource);
        if (!runningNative && updateDetected) {
          setUpdateReady(true);
        }
        setCheckingUpdate(false);
      }

      return {
        latestVersion: resolvedVersion,
        hasUpdate: updateDetected,
        offlineBundleUrl,
        source: detectedSource,
      };
    },
    [hasUpdate, latestVersion, updateSource],
  );

  // Automatic background version check on boot, Wi-Fi reconnect, resume, and periodic check
  useEffect(() => {
    if (!enableAutoSync) return;
    if (typeof window === 'undefined') return;

    const runSync = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      void checkForUpdates({ autoApply: false });
    };

    runSync();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        runSync();
      }
    };

    const navConnection = (
      navigator as unknown as { connection?: NetworkInformationLike }
    )?.connection;

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', runSync);
    window.addEventListener('focus', runSync);
    navConnection?.addEventListener?.('change', runSync);
    const intervalId = window.setInterval(runSync, 45_000);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', runSync);
      window.removeEventListener('focus', runSync);
      navConnection?.removeEventListener?.('change', runSync);
      window.clearInterval(intervalId);
    };
  }, [enableAutoSync, checkForUpdates]);

  const downloadLatestOfflineGame = useCallback(async (): Promise<boolean> => {
    setDownloadState('downloading');
    try {
      const { latestVersion: ver, offlineBundleUrl } = await checkForUpdates({
        force: true,
      });
      const primaryUrl = resolveLiveDownloadUrl({
        protocol: typeof window !== 'undefined' ? window.location.protocol : 'https:',
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        liveAiStudioUrl: LIVE_AI_STUDIO_URL,
        offlineBundleUrl,
        version: ver,
        timestampMs: Date.now(),
      });
      let res = await fetch(primaryUrl, { cache: 'no-store' });
      if (!res.ok && primaryUrl !== offlineBundleUrl) {
        res = await fetch(
          `${offlineBundleUrl}?v=${encodeURIComponent(ver)}&t=${Date.now()}`,
          { cache: 'no-store' },
        );
      }
      if (!res.ok) {
        setDownloadState('error');
        return false;
      }
      const htmlText = await res.text();
      if (!htmlText.includes('TÀN TRO') && !htmlText.includes('id="root"')) {
        setDownloadState('error');
        return false;
      }

      const fileName = `TanTroThanhDien-${ver}.html`;
      const blob = new Blob([htmlText], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = fileName;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);

      setDownloadFilename(fileName);
      setDownloadState('done');
      return true;
    } catch {
      setDownloadState('error');
      return false;
    }
  }, [checkForUpdates]);

  const install = async (): Promise<boolean> => {
    await checkForUpdates({ force: true });
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  const windowOrigin =
    typeof window !== 'undefined' ? window.location.origin : null;
  const windowProtocol =
    typeof window !== 'undefined' ? window.location.protocol : 'https:';
  const isOfflineFile = isStandaloneFileProtocol(windowProtocol);
  const isConnectedToLiveAiStudio = isSameOriginAsUrl(
    windowOrigin,
    LIVE_AI_STUDIO_URL,
  );

  const baseAppUrl = resolveBaseAppUrl({
    windowOrigin: isOfflineFile ? null : windowOrigin,
    serverAppUrl: serverAppUrl ?? LIVE_AI_STUDIO_URL,
    fallbackUrl: LIVE_AI_STUDIO_URL,
  });

  const autoUpdatedLink = buildAutoUpdatedAppLink({
    windowOrigin: isOfflineFile ? null : windowOrigin,
    serverAppUrl: serverAppUrl ?? LIVE_AI_STUDIO_URL,
    latestVersion,
    fallbackUrl: LIVE_AI_STUDIO_URL,
  });

  const liveAiStudioLink = buildAutoUpdatedAppLink({
    windowOrigin: LIVE_AI_STUDIO_URL,
    serverAppUrl: LIVE_AI_STUDIO_URL,
    latestVersion,
    fallbackUrl: LIVE_AI_STUDIO_URL,
  });

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isNativeAndroid: isCapacitorNative(),
    isOfflineFile,
    isConnectedToLiveAiStudio,
    currentVersion: CURRENT_BUILD_VERSION,
    latestVersion,
    baseAppUrl,
    autoUpdatedLink,
    liveAiStudioLink,
    hasUpdate,
    updateReady,
    updateSource,
    isApplyingUpdate,
    checkingUpdate,
    downloadState,
    downloadFilename,
    checkForUpdates,
    applyUpdate,
    downloadLatestOfflineGame,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}
