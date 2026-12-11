import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import packageJson from './package.json' with { type: 'json' };

const buildDate = new Date().toLocaleDateString('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export default defineConfig({
  root: 'src/entrypoints/newtab',
  publicDir: '../../../public',
  base: './',
  plugins: [react(), tailwindcss()],
  define: {
    __BOOKMARKS_CARDS_VERSION__: JSON.stringify(packageJson.version),
    __BOOKMARKS_CARDS_DATE__: JSON.stringify(buildDate),
  },
  build: {
    outDir: '../../../dist',
    emptyOutDir: true,
  },
});
