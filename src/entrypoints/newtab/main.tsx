import '../../styles/theme.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initFontSync } from '../../hooks/useFont.ts';
import { initThemeSync } from '../../hooks/useTheme.ts';
import App from './App.tsx';

initThemeSync();
initFontSync();

const version = `${__BOOKMARKS_CARDS_VERSION__} [${__BOOKMARKS_CARDS_DATE__}]`;
const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App version={version} />
  </StrictMode>,
);
