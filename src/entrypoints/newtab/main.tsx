import '../../styles/theme.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';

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
