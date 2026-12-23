import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // chemins relatifs : le jeu marche dans n'importe quel sous-dossier (GitHub Pages, aperçu)
  base: './',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'graficos/*.png'],
      manifest: {
        name: 'El Mapa de las Voces',
        short_name: 'Mapa de las Voces',
        description: "Jeu d'exploration pour apprendre l'espagnol.",
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#1a0f2b',
        theme_color: '#1a0f2b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // tout le jeu (Phaser compris, ≈ 1,6 Mo) est mis en cache au premier chargement : il marche ensuite sans connexion
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,mp3,webmanifest}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  // Phaser pèse à lui seul environ 1,2 Mo (≈ 330 Ko compressé) : c'est attendu
  build: { chunkSizeWarningLimit: 1700 },
  test: { include: ['tests/**/*.test.ts'] },
} as never);
