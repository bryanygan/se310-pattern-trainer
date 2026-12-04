import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The study guide (guide.html) is a second page. vite-plugin-singlefile only inlines everything for a
// single-entry build, so the guide gets its own build into the same dist/ folder (run after the main one).
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [viteSingleFile()],
  build: {
    emptyOutDir: false,
    rollupOptions: { input: 'guide.html' },
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 10_000,
  },
});
