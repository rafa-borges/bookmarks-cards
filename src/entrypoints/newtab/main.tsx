import '../../styles/theme.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initFontSync } from '../../hooks/useFont.ts';
import { initThemeSync } from '../../hooks/useTheme.ts';
import { createChromePlatform } from '../../platform/chrome/chrome-platform.ts';
import { PlatformProvider } from '../../platform/PlatformContext.tsx';
import App from './App.tsx';

const platform = createChromePlatform();

initThemeSync(platform.storage);
initFontSync(platform.storage);

const version = __BOOKMARKS_CARDS_VERSION__;
const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <PlatformProvider platform={platform}>
      <App version={version} />
    </PlatformProvider>
  </StrictMode>,
);
