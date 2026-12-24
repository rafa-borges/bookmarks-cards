import './standalone.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '../components/ErrorBoundary.tsx';
import { StandaloneShell } from './StandaloneShell.tsx';

const version = __BOOKMARKS_CARDS_VERSION__;
const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <StandaloneShell version={version} />
    </ErrorBoundary>
  </StrictMode>,
);
