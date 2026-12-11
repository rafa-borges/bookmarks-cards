import 'bootstrap/dist/css/bootstrap.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadBookmarkCards } from '../../helpers/load-cards.ts';
import App from './App.tsx';

async function main() {
  const cards = await loadBookmarkCards();
  const version = `${__BOOKMARKS_CARDS_VERSION__} [${__BOOKMARKS_CARDS_DATE__}]`;
  const rootElement = document.getElementById('root');

  if (!rootElement) {
    throw new Error('Root element #root not found');
  }

  createRoot(rootElement).render(
    <StrictMode>
      <App cards={cards} version={version} />
    </StrictMode>,
  );
}

main().catch(console.error);
