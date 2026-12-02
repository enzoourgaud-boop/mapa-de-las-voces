import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  // chemins relatifs : le jeu marche dans n'importe quel sous-dossier (GitHub Pages, aperçu)
  base: './',
  plugins: [preact()],
  // Phaser pèse à lui seul environ 1,2 Mo (≈ 330 Ko compressé) : c'est attendu
  build: { chunkSizeWarningLimit: 1600 },
  test: { include: ['tests/**/*.test.ts'] },
} as never);
