import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.trimera.universe',
  appName: 'Trimera Universe',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
