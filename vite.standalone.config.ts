import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import packageJson from './package.json' with { type: 'json' };

export default defineConfig({
  root: 'src/standalone',
  publicDir: '../../public',
  plugins: [tailwindcss()],
  define: {
    __BOOKMARKS_CARDS_VERSION__: JSON.stringify(packageJson.version),
  },
  build: {
    outDir: '../../.output/standalone',
    emptyOutDir: true,
  },
  server: {
    port: 4173,
  },
  preview: {
    port: 4174,
  },
});
