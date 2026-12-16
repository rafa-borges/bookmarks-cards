import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LATEST_WHATS_NEW, WHATS_NEW_STORAGE_KEY } from '../../data/whats-new.ts';
import * as browserInstance from '../../helpers/browser-instance.ts';
import { EXTENSION_SETTINGS_STORAGE_KEY } from '../../helpers/extension-settings.ts';
import App from './App.tsx';

describe('App What’s New integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('dismisses the top bar when clicking the announcement action and opens Insights from the footer popover', () => {
    render(<App version="26.12.0" />);

    expect(
      screen.getByRole('complementary', { name: /what's new in version 26\.12\.0/i }),
    ).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Bookmark Insights' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'How it works' }));

    expect(
      screen.queryByRole('complementary', { name: /what's new in version/i }),
    ).not.toBeInTheDocument();
    expect(window.localStorage.getItem(WHATS_NEW_STORAGE_KEY)).toBe(LATEST_WHATS_NEW?.version);

    fireEvent.click(screen.getByRole('button', { name: /what's new \(26\.12\.0/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Insights' }));
    expect(screen.getByRole('dialog', { name: 'Bookmark Insights' })).toBeVisible();
  });

  it('allows reopening recent release highlights from the footer version and launching Try themes', () => {
    if (LATEST_WHATS_NEW) {
      window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, LATEST_WHATS_NEW.version);
    }

    render(<App version="26.12.0" />);

    expect(
      screen.queryByRole('complementary', { name: /what's new in version/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /what's new \(26\.12\.0/i }));
    expect(screen.getByRole('dialog', { name: /what's new in version/i })).toBeVisible();
    expect(screen.getByText('v26.12.0')).toBeVisible();
    expect(screen.getByText('v3.3.0')).toBeVisible();
    expect(screen.getByText('v3.2.1')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Try themes' }));

    expect(
      screen.queryByRole('dialog', { name: /what's new in version/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Extension settings' })).toBeVisible();
  });

  it('switches between Main and [Archive] spaces via bottom-right switcher and keyboard while pinning Key Links', async () => {
    if (LATEST_WHATS_NEW) {
      window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, LATEST_WHATS_NEW.version);
    }

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                parentId: '0',
                title: 'Bookmarks Bar',
                children: [
                  { id: 'k1', title: 'Gmail', url: 'https://mail.google.com' },
                  {
                    id: 'f1',
                    parentId: '1',
                    title: 'Daily Work',
                    children: [{ id: 'w1', title: 'Roadmap', url: 'https://roadmap.example.com' }],
                  },
                  {
                    id: 's1',
                    parentId: '1',
                    title: '[Archive]',
                    children: [
                      {
                        id: 'af1',
                        parentId: 's1',
                        title: '2025 Projects',
                        children: [
                          { id: 'a1', title: 'Old Spec', url: 'https://spec.example.com' },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ]),
      },
    } as unknown as typeof chrome);

    render(<App version="26.12.0" />);

    expect(await screen.findByRole('link', { name: 'Roadmap' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gmail' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Old Spec' })).not.toBeInTheDocument();

    const footer = screen.getByRole('contentinfo');
    const archiveTab = screen.getByRole('tab', { name: 'Archive' });
    expect(footer).toContainElement(archiveTab);
    fireEvent.click(archiveTab);

    // Key Links stays pinned, Archive card appears, Main card disappears
    expect(screen.getByRole('link', { name: 'Gmail' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Old Spec' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Roadmap' })).not.toBeInTheDocument();

    // Pressing ArrowLeft switches back to Main
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByRole('link', { name: 'Roadmap' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Old Spec' })).not.toBeInTheDocument();

    // Opening Settings disables space keyboard navigation
    fireEvent.click(screen.getByRole('button', { name: /settings \(theme:/i }));
    expect(screen.getByRole('dialog', { name: 'Extension settings' })).toBeVisible();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('link', { name: 'Roadmap' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Old Spec' })).not.toBeInTheDocument();
  });

  it('opens Quick Bookmark Search across spaces and disables space navigation while search is open', async () => {
    if (LATEST_WHATS_NEW) {
      window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, LATEST_WHATS_NEW.version);
    }

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                parentId: '0',
                title: 'Bookmarks Bar',
                children: [
                  { id: 'k1', title: 'Gmail', url: 'https://mail.google.com' },
                  {
                    id: 'f1',
                    parentId: '1',
                    title: 'Daily Work',
                    children: [{ id: 'w1', title: 'Roadmap', url: 'https://roadmap.example.com' }],
                  },
                  {
                    id: 's1',
                    parentId: '1',
                    title: '[Archive]',
                    children: [
                      {
                        id: 'af1',
                        parentId: 's1',
                        title: '2025 Projects',
                        children: [
                          { id: 'a1', title: 'Old Spec', url: 'https://spec.example.com' },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ]),
      },
    } as unknown as typeof chrome);

    render(<App version="26.12.0" />);

    expect(await screen.findByRole('link', { name: 'Roadmap' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    // Open search via `/`
    fireEvent.keyDown(window, { key: '/' });
    expect(screen.getByRole('dialog', { name: 'Search bookmarks' })).toBeVisible();

    // Space navigation shortcuts must be disabled while search is open
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('link', { name: 'Roadmap' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Old Spec' })).not.toBeInTheDocument();

    // Searching finds bookmarks from secondary spaces with Space badge
    const searchInput = screen.getByRole('searchbox', { name: 'Search bookmarks' });
    fireEvent.change(searchInput, { target: { value: 'spec' } });

    const specResult = screen.getByRole('link', { name: /Old Spec/ });
    expect(specResult).toHaveAttribute('href', 'https://spec.example.com');
    expect(specResult).toHaveTextContent('2025 Projects');
    expect(specResult.querySelector('[data-space-badge="true"]')).toHaveTextContent('Archive');

    // Escape closes search and re-enables space navigation
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('link', { name: 'Old Spec' })).toBeInTheDocument();
  });

  it('supports per-space custom themes with inheritance from Main and one-click reset', async () => {
    if (LATEST_WHATS_NEW) {
      window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, LATEST_WHATS_NEW.version);
    }

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                parentId: '0',
                title: 'Bookmarks Bar',
                children: [
                  {
                    id: 'f1',
                    parentId: '1',
                    title: 'Daily Work',
                    children: [{ id: 'w1', title: 'Roadmap', url: 'https://roadmap.example.com' }],
                  },
                  {
                    id: 's1',
                    parentId: '1',
                    title: '[Archive]',
                    children: [
                      {
                        id: 'af1',
                        parentId: 's1',
                        title: '2025 Projects',
                        children: [
                          { id: 'a1', title: 'Old Spec', url: 'https://spec.example.com' },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ]),
      },
    } as unknown as typeof chrome);

    render(<App version="26.12.0" />);

    expect(await screen.findByRole('link', { name: 'Roadmap' })).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe('glovo');

    // Switch to Archive and verify it inherits Main's glovo theme
    fireEvent.click(screen.getByRole('tab', { name: 'Archive' }));
    expect(document.documentElement.dataset.theme).toBe('glovo');

    // Open Settings on Archive and assign Nord override
    fireEvent.click(screen.getByRole('button', { name: /settings \(theme: glovo,/i }));
    expect(screen.getByText('Colors · Archive')).toBeVisible();
    expect(screen.getByText('Using default')).toBeVisible();

    fireEvent.click(screen.getByRole('radio', { name: 'Nord' }));
    expect(document.documentElement.dataset.theme).toBe('nord');
    expect(screen.getByRole('button', { name: /settings \(theme: nord,/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Use default theme for Archive' })).toBeVisible();

    // Switch back to Main: theme reverts to glovo
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Main' }));
    expect(document.documentElement.dataset.theme).toBe('glovo');
    expect(screen.getByRole('button', { name: /settings \(theme: glovo,/i })).toBeInTheDocument();

    // Update Main default theme to Orchid
    fireEvent.click(screen.getByRole('button', { name: /settings \(theme: glovo,/i }));
    expect(screen.getByText('Colors')).toBeVisible();
    expect(screen.getByText('Default')).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: 'Orchid' }));
    expect(document.documentElement.dataset.theme).toBe('orchid');

    // Switch back to Archive: keeps Nord override until reset
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Archive' }));
    expect(document.documentElement.dataset.theme).toBe('nord');

    // Reset Archive back to default: immediately inherits Main's Orchid
    fireEvent.click(screen.getByRole('button', { name: /settings \(theme: nord,/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Use default theme for Archive' }));
    expect(document.documentElement.dataset.theme).toBe('orchid');
    expect(screen.getByText('Using default')).toBeVisible();
    expect(screen.getByRole('button', { name: /settings \(theme: orchid,/i })).toBeInTheDocument();
  });

  it('configures Recently Closed live from Settings Cards tab and resets Try themes to Appearance', async () => {
    if (LATEST_WHATS_NEW) {
      window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, LATEST_WHATS_NEW.version);
    }

    const sessions = Array.from({ length: 7 }, (_, index) => ({
      lastModified: 100 - index,
      tab: {
        sessionId: `closed-${index + 1}`,
        title: `Closed Tab ${index + 1}`,
        url: `https://closed.example.com/${index + 1}`,
      },
    }));

    const getRecentlyClosed = vi.fn().mockResolvedValue(sessions);
    const storageSyncSet = vi.fn().mockResolvedValue(undefined);

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                parentId: '0',
                title: 'Bookmarks Bar',
                children: [
                  { id: 'k1', title: 'Gmail', url: 'https://mail.google.com' },
                  {
                    id: 'f1',
                    parentId: '1',
                    title: 'Daily Work',
                    children: [{ id: 'w1', title: 'Roadmap', url: 'https://roadmap.example.com' }],
                  },
                ],
              },
            ],
          },
        ]),
      },
      sessions: {
        getRecentlyClosed,
      },
      storage: {
        sync: {
          get: vi.fn().mockResolvedValue({}),
          set: storageSyncSet,
        },
      },
    } as unknown as typeof chrome);

    render(<App version="26.12.0" />);

    // Default limit is 5
    expect(await screen.findByRole('link', { name: 'Closed Tab 5' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Closed Tab 6' })).not.toBeInTheDocument();

    // Open Settings and switch to Cards tab
    fireEvent.click(screen.getByRole('button', { name: /settings \(theme:/i }));
    const cardsTab = screen.getByRole('tab', { name: 'Cards' });
    fireEvent.click(cardsTab);
    expect(cardsTab).toHaveAttribute('aria-selected', 'true');

    // Increment item count from 5 to 6 and verify live update
    fireEvent.click(screen.getByRole('button', { name: 'Increase Recently Closed items' }));
    expect(await screen.findByRole('link', { name: 'Closed Tab 6' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Closed Tab 7' })).not.toBeInTheDocument();
    expect(
      JSON.parse(window.localStorage.getItem(EXTENSION_SETTINGS_STORAGE_KEY) ?? '{}'),
    ).toMatchObject({
      recentlyClosed: { enabled: true, limit: 6 },
    });

    // Toggle Recently Closed off and verify card disappears immediately
    fireEvent.click(screen.getByRole('switch', { name: 'Show Recently Closed card' }));
    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Closed Tab 1' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Increase Recently Closed items' })).toBeDisabled();

    // Close Settings while on Cards tab, then launch Try themes from What's New
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    fireEvent.click(screen.getByRole('button', { name: /what's new \(26\.12\.0/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Try themes' }));

    expect(screen.getByRole('tab', { name: 'Appearance' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
});
