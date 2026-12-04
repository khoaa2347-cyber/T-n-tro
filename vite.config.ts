import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const now = new Date();
  const buildTime = now.toISOString();
  const appBuildVersion = `v${buildTime.slice(0, 10).replace(/-/g, '')}-${buildTime.slice(11, 19).replace(/:/g, '')}`;
  const liveAiStudioUrl =
    (process.env.SHARED_APP_URL || '').trim().replace(/\/+$/, '') ||
    'https://ais-pre-rru2b4idpourhrib3b7gb6-294057110559.asia-east1.run.app';

  return {
    define: {
      __APP_BUILD_VERSION__: JSON.stringify(appBuildVersion),
      __APP_BUILD_TIME__: JSON.stringify(buildTime),
      __APP_DEV_URL__: JSON.stringify(liveAiStudioUrl),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Tàn Tro Thánh Điện',
          short_name: 'Tàn Tro',
          description:
            'Tựa game hành động 3D Souls-like góc nhìn thứ 3 chơi offline trên điện thoại và PC.',
          theme_color: '#0d0b0e',
          background_color: '#0d0b0e',
          display: 'fullscreen',
          orientation: 'landscape',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/tan-tro-thanh-dien-offline.html', '**/version.json'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/ws/,
            /^\/tan-tro-thanh-dien-offline\.html/,
            /^\/version\.json/,
          ],
          ignoreURLParametersMatching: [/^v$/, /^_cb$/, /^autostart$/, /^chapter$/, /^stage$/],
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^\/(api\/|version\.json|tan-tro-thanh-dien-offline\.html)/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: ({request}) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'html-navigation-cache',
                networkTimeoutSeconds: 4,
                matchOptions: {
                  ignoreSearch: true,
                },
                expiration: {
                  maxEntries: 6,
                  maxAgeSeconds: 60 * 60 * 24 * 14,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Emits version.json and an always-updated self-contained offline HTML game file
      {
        name: 'emit-latest-offline-download',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const reqPath = (req.url ?? '').split('?')[0];
            if (
              reqPath === '/' ||
              reqPath === '/index.html' ||
              reqPath === '/sw.js' ||
              reqPath === '/dev-sw.js' ||
              reqPath === '/manifest.webmanifest'
            ) {
              res.setHeader(
                'Cache-Control',
                'no-store, no-cache, must-revalidate, max-age=0',
              );
              res.setHeader('Pragma', 'no-cache');
              res.setHeader('Expires', '0');
            }
            if (reqPath === '/version.json') {
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
              if (req.method === 'OPTIONS') {
                res.statusCode = 204;
                res.end();
                return;
              }
              const protoHeader = req.headers['x-forwarded-proto'];
              const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
              const proto =
                typeof protoHeader === 'string' && protoHeader.trim()
                  ? protoHeader.split(',')[0].trim()
                  : 'https';
              const host =
                typeof hostHeader === 'string' && hostHeader.trim()
                  ? hostHeader.split(',')[0].trim()
                  : '';
              const liveAppUrl =
                host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')
                  ? `${proto}://${host}`
                  : liveAiStudioUrl;
              const payload = JSON.stringify({
                version: appBuildVersion,
                builtAt: buildTime,
                offlineBundleUrl: '/tan-tro-thanh-dien-offline.html',
                appUrl: liveAppUrl,
              });
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader(
                'Cache-Control',
                'no-store, no-cache, must-revalidate, max-age=0',
              );
              res.end(payload);
              return;
            }
            if (reqPath === '/tan-tro-thanh-dien-offline.html') {
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
              if (req.method === 'OPTIONS') {
                res.statusCode = 204;
                res.end();
                return;
              }
              const offlinePath = path.resolve(
                __dirname,
                'dist/tan-tro-thanh-dien-offline.html',
              );
              if (fs.existsSync(offlinePath)) {
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.setHeader(
                  'Cache-Control',
                  'no-store, no-cache, must-revalidate, max-age=0',
                );
                res.end(fs.readFileSync(offlinePath));
                return;
              }
            }
            next();
          });
        },
        closeBundle(error?: Error): void {
          if (error) return;
          if (process.env.CAPACITOR_BUILD === 'true') return;
          const distDir = path.resolve(__dirname, 'dist');
          const indexPath = path.resolve(distDir, 'index.html');
          if (!fs.existsSync(indexPath)) return;

          const versionPayload = {
            version: appBuildVersion,
            builtAt: buildTime,
            offlineBundleUrl: '/tan-tro-thanh-dien-offline.html',
            appUrl: liveAiStudioUrl,
          };
          fs.writeFileSync(
            path.resolve(distDir, 'version.json'),
            JSON.stringify(versionPayload, null, 2),
            'utf-8',
          );

          let html = fs.readFileSync(indexPath, 'utf-8');
          // Strip PWA manifest & registerSW tags in the standalone offline download copy
          html = html
            .replace(/<link[^>]*rel=["']manifest["'][^>]*>\s*/gi, '')
            .replace(/<script[^>]*vite-plugin-pwa:register-sw[^>]*><\/script>\s*/gi, '');

          // Inline CSS stylesheets from dist/assets
          html = html.replace(
            /<link[^>]*rel=["']stylesheet["'][^>]*href=["']\/?(assets\/[^"']+\.css)["'][^>]*>/gi,
            (_m, relAssetPath: string) => {
              const cssFile = path.resolve(distDir, relAssetPath);
              if (!fs.existsSync(cssFile)) return '';
              const cssContent = fs.readFileSync(cssFile, 'utf-8');
              return `<style>${cssContent}</style>`;
            },
          );

          // Inline bundled JS modules from dist/assets
          html = html.replace(
            /<script[^>]*type=["']module["'][^>]*src=["']\/?(assets\/[^"']+\.js)["'][^>]*><\/script>/gi,
            (_m, relAssetPath: string) => {
              const jsFile = path.resolve(distDir, relAssetPath);
              if (!fs.existsSync(jsFile)) return '';
              const jsContent = fs
                .readFileSync(jsFile, 'utf-8')
                .replace(/<\/script/gi, '<\\/script');
              return `<script type="module">${jsContent}</script>`;
            },
          );

          fs.writeFileSync(
            path.resolve(distDir, 'tan-tro-thanh-dien-offline.html'),
            html,
            'utf-8',
          );
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

