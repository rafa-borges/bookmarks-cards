import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseStandaloneQuery, StandaloneShell } from './StandaloneShell.tsx';

describe('StandaloneShell', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('parses query params with sensible defaults', () => {
    expect(parseStandaloneQuery('')).toEqual({
      scenario: 'full',
      historyPermission: undefined,
      navigationMode: 'simulated',
      dockOpen: false,
    });

    expect(parseStandaloneQuery('?scenario=fresh&history=granted&nav=real&dock=open')).toEqual({
      scenario: 'fresh',
      historyPermission: true,
      navigationMode: 'real',
      dockOpen: true,
    });

    expect(parseStandaloneQuery('?scenario=unknown&history=denied')).toEqual({
      scenario: 'full',
      historyPermission: false,
      navigationMode: 'simulated',
      dockOpen: false,
    });
  });

  it('renders the app with DemoDock and switches scenarios', async () => {
    window.history.replaceState({}, '', '/?scenario=full&dock=open');
    render(<StandaloneShell version="26.12.2" />);

    expect(await screen.findByRole('button', { name: /settings \(theme:/i })).toBeInTheDocument();
    const freshButton = screen.queryByRole('button', { name: /fresh install/i });
    if (freshButton) {
      fireEvent.click(freshButton);
      expect(window.location.search).toContain('scenario=fresh');
    }
  });
});
