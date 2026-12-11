import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';
import packageJson from './package.json' with { type: 'json' };

const buildDate = new Date().toLocaleDateString('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Bookmarks Cards',
    description:
      'Displays your Chrome bookmarks and recently closed tabs as cards on the New Tab page.',
    permissions: ['bookmarks', 'sessions', 'tabs', 'favicon'],
  },
  vite: () => ({
    plugins: [tailwindcss()],
    define: {
      __BOOKMARKS_CARDS_VERSION__: JSON.stringify(packageJson.version),
      __BOOKMARKS_CARDS_DATE__: JSON.stringify(buildDate),
    },
  }),
});
