import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';
import packageJson from './package.json' with { type: 'json' };

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Bookmarks Cards',
    description:
      'Displays your Chrome bookmarks and recently closed tabs as cards on the New Tab page.',
    icons: {
      16: 'icons/icon-16.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
    permissions: ['bookmarks', 'sessions', 'tabs', 'favicon', 'storage'],
    optional_permissions: ['history'],
  },
  vite: () => ({
    plugins: [tailwindcss()],
    define: {
      __BOOKMARKS_CARDS_VERSION__: JSON.stringify(packageJson.version),
    },
  }),
});
