import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aphraneck.fitcoach',
  appName: 'FitCoach',
  webDir: 'dist',
  plugins: { SystemBars: { insetsHandling: 'native' } },
};
export default config;
