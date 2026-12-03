import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const base = '/'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['pwa-192.png', 'pwa-512.png'],
      manifest: {
        id: base,
        name: 'PratapSetu Developer Workspace',
        short_name: 'PratapSetu',
        description: 'A private, offline-capable developer workspace.',
        start_url: base,
        scope: base,
        display: 'standalone',
        theme_color: '#263e31',
        background_color: '#f1f5f2',
        icons: [
          { src: `${base}pwa-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
          {
            src: `${base}pwa-512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,avif,png,svg}'],
        navigateFallback: `${base}index.html`,
        navigateFallbackDenylist: [/\.[^/]+$/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  base,
})
