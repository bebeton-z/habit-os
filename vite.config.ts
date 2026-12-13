import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

/** Deployed under https://bebeton-z.github.io/habit-os/ */
const BASE = '/habit-os/';

export default defineConfig({
  base: BASE,
  plugins: [
    svelte(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        id: BASE,
        name: 'Habit & Body OS',
        short_name: 'Habit OS',
        description: 'Personal habit and body metrics tracker with an AI assistant.',
        theme_color: '#09090b',
        background_color: '#09090b',
        display: 'standalone',
        orientation: 'portrait',
        start_url: BASE,
        scope: BASE,
        icons: [
          {
            src: 'icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          },
          {
            src: 'icons/icon-maskable.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,webmanifest}'],
        importScripts: ['notification-click.js'],
        navigateFallback: `${BASE}index.html`
      },
      devOptions: {
        enabled: false
      }
    })
  ],
  server: {
    host: true
  }
});
