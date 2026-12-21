import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ["**/*.{js,css,html,wasm,task,jpg,mp4,webmanifest}"],
        maximumFileSizeToCacheInBytes: 32 * 1024 * 1024,
      },
      manifest: {
        name: 'Fitness Coach',
        short_name: 'FitCoach',
        description: 'Training plan, diet and form check',
        start_url: '/',
        display: 'standalone',
        background_color: '#0f1115',
        theme_color: '#0f1115',
      },
    }),
  ],
  server: { host: true, port: 5173 },
});
