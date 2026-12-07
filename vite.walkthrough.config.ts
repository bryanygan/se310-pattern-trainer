import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The walkthrough (walkthrough.html) is a third page, built on its own like the study guide (see vite.guide.config.ts).
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [viteSingleFile()],
  build: {
    emptyOutDir: false,
    rollupOptions: { input: 'walkthrough.html' },
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 10_000,
  },
});
