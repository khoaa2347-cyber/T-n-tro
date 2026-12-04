import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tantrothanhdien.game',
  appName: 'Tàn Tro Thánh Điện',
  webDir: 'dist',
  backgroundColor: '#0d0b0e',
  server: {
    androidScheme: 'https',
    allowNavigation: ['*'],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
