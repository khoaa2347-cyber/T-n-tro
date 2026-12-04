import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary';
import './index.css';
import {isCapacitorNative} from './utils/nativeRuntime';
import {
  shouldRunPeriodicCheck,
  syncBrowserLinkToVersion,
  UPDATE_READY_EVENT,
} from './utils/pwaAutoUpdate';

const BUILD_VER =
  typeof __APP_BUILD_VERSION__ !== 'undefined' ? __APP_BUILD_VERSION__ : 'dev';
const RUNNING_NATIVE_APP =
  typeof window !== 'undefined' && isCapacitorNative(window);

if (typeof window !== 'undefined' && !RUNNING_NATIVE_APP) {
  const synced = syncBrowserLinkToVersion(window.location.href, BUILD_VER);
  if (synced.changed) {
    try {
      window.history.replaceState(null, '', synced.updatedHref);
    } catch {
      // Ignore history replaceState errors in restricted frames
    }
  }
}

if (
  typeof window !== 'undefined' &&
  !RUNNING_NATIVE_APP &&
  (window.location.protocol === 'http:' || window.location.protocol === 'https:') &&
  'serviceWorker' in navigator
) {
  const hadInitialController = Boolean(navigator.serviceWorker.controller);
  let lastSwCheckAt = 0;

  const warmOfflineNavigationShell = () => {
    if (!('caches' in window) || !navigator.onLine) return;
    void window.caches
      .open('html-navigation-cache')
      .then((cache) =>
        fetch('/', {cache: 'no-store'}).then((res) => {
          if (res.ok) {
            return cache.put('/', res);
          }
          return undefined;
        }),
      )
      .catch(() => {});
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadInitialController && navigator.onLine !== false) {
      window.dispatchEvent(new CustomEvent(UPDATE_READY_EVENT));
    }
  });

  const triggerSwCheck = (registration?: ServiceWorkerRegistration) => {
    if (navigator.onLine === false) return;
    const now = Date.now();
    if (!shouldRunPeriodicCheck(lastSwCheckAt, now, 15_000)) return;
    lastSwCheckAt = now;

    const resolveReg = registration
      ? Promise.resolve(registration)
      : navigator.serviceWorker.getRegistration();

    void resolveReg
      .then((reg) => {
        if (!reg) return;
        void reg.update().catch(() => {});
        if (reg.waiting && hadInitialController) {
          window.dispatchEvent(new CustomEvent(UPDATE_READY_EVENT));
        }
      })
      .catch(() => {});
  };

  registerSW({
    immediate: true,
    onRegisteredSW(swUrl, registration) {
      if (!registration) return;
      // Ensure mobile browsers never HTTP-cache sw.js when checking for app updates
      if (registration.updateViaCache !== 'none') {
        void navigator.serviceWorker
          .register(swUrl, {
            scope: registration.scope,
            updateViaCache: 'none',
            type: import.meta.env.DEV ? 'module' : 'classic',
          })
          .catch(() => {});
      }
      warmOfflineNavigationShell();
      triggerSwCheck(registration);

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (
            installing.state === 'installed' &&
            hadInitialController &&
            navigator.serviceWorker.controller
          ) {
            window.dispatchEvent(new CustomEvent(UPDATE_READY_EVENT));
          }
        });
      });
    },
    onNeedRefresh() {
      if (navigator.onLine !== false) {
        window.dispatchEvent(new CustomEvent(UPDATE_READY_EVENT));
      }
    },
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      triggerSwCheck();
    }
  });
  window.addEventListener('online', () => {
    warmOfflineNavigationShell();
    triggerSwCheck();
  });
  window.addEventListener('focus', () => triggerSwCheck());
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);


