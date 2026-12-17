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

  it('dismisses the top bar when clicking the announcement action and opens Settings', () => {
    render(<App version="26.12.2" />);

    expect(
      screen.getByRole('complementary', { name: /what's new in version 26\.12\.1/i }),
    ).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Extension settings' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open Settings' }));

    expect(
      screen.queryByRole('complementary', { name: /what's new in version/i }),
    ).not.toBeInTheDocument();
    expect(window.localStorage.getItem(WHATS_NEW_STORAGE_KEY)).toBe(LATEST_WHATS_NEW?.version);
    expect(screen.getByRole('dialog', { name: 'Extension settings' })).toBeVisible();
  });

  it('allows reopening recent release highlights from the footer version and launching Open Settings', () => {
    if (LATEST_WHATS_NEW) {
      window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, LATEST_WHATS_NEW.version);
    }

    render(<App version="26.12.2" />);

    expect(
      screen.queryByRole('complementary', { name: /what's new in version/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /what's new \(26\.12\.2/i }));
    expect(screen.getByRole('dialog', { name: /what's new in version/i })).toBeVisible();
    expect(screen.getByText('v26.12.1')).toBeVisible();
    expect(screen.getByText('v26.12.0')).toBeVisible();
    expect(screen.queryByText('v3.3.0')).not.toBeInTheDocument();
    expect(screen.queryByText('v3.2.1')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open Settings' }));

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

    render(<App version="26.12.1" />);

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

    render(<App version="26.12.1" />);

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

  it('supports per-space custom themes with inheritance from Main and moves Split View into Settings', async () => {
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

    render(<App version="26.12.2" />);

    expect(await screen.findByRole('link', { name: 'Roadmap' })).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe('glovo');
    // Split View is no longer a standalone footer button
    expect(screen.queryByRole('button', { name: /split view settings/i })).not.toBeInTheDocument();

    // Switch to Archive and verify it inherits Main's glovo theme
    fireEvent.click(screen.getByRole('tab', { name: 'Archive' }));
    expect(document.documentElement.dataset.theme).toBe('glovo');

    // Open Settings on Archive and assign Nord override (no Default/Use default controls)
    fireEvent.click(screen.getByRole('button', { name: /settings \(theme: glovo,/i }));
    expect(screen.getByText('Colors · Archive')).toBeVisible();
    expect(screen.queryByText('Using default')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /use default/i })).not.toBeInTheDocument();

    // Split View is now a tab inside Settings
    const splitViewTab = screen.getByRole('tab', { name: 'Split View' });
    expect(splitViewTab).toBeVisible();
    fireEvent.click(splitViewTab);
    expect(screen.getByText(/requires chrome 155 or later/i)).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Appearance' }));

    fireEvent.click(screen.getByRole('radio', { name: 'Nord' }));
    expect(document.documentElement.dataset.theme).toBe('nord');
    expect(screen.getByRole('button', { name: /settings \(theme: nord,/i })).toBeInTheDocument();

    // Switch back to Main: theme reverts to glovo
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Main' }));
    expect(document.documentElement.dataset.theme).toBe('glovo');
    expect(screen.getByRole('button', { name: /settings \(theme: glovo,/i })).toBeInTheDocument();

    // Update Main default theme to Red Light
    fireEvent.click(screen.getByRole('button', { name: /settings \(theme: glovo,/i }));
    expect(screen.getByText('Colors')).toBeVisible();
    expect(screen.queryByText('Default')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Red Light' }));
    expect(document.documentElement.dataset.theme).toBe('red-light');

    // Switch back to Archive: keeps Nord override
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Archive' }));
    expect(document.documentElement.dataset.theme).toBe('nord');
  });

  it('configures Recently Closed live from Settings Cards tab and resets Open Settings to Appearance', async () => {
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

    render(<App version="26.12.1" />);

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

    // Close Settings while on Cards tab, then launch Open Settings from What's New
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    fireEvent.click(screen.getByRole('button', { name: /what's new \(26\.12\.1/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Settings' }));

    expect(screen.getByRole('tab', { name: 'Appearance' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('enables Trending Content from Settings with optional history permission, renders first after Key Links, and syncs revocation', async () => {
    if (LATEST_WHATS_NEW) {
      window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, LATEST_WHATS_NEW.version);
    }

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const permissionsRequest = vi.fn().mockResolvedValue(true);
    const permissionsRemove = vi.fn().mockResolvedValue(true);
    const historySearch = vi.fn().mockResolvedValue([
      {
        id: 'h0',
        url: 'https://mail.google.com/mail/u/0/#inbox', // Key Link -> must be excluded from Trending
        title: 'Inbox (12) - Gmail',
        visitCount: 99,
        lastVisitTime: now - 1000,
      },
      {
        id: 'h1',
        url: 'https://roadmap.example.com', // Also bookmarked in Daily Work -> uses bookmark title
        title: 'Q4 Roadmap Document - Work Portal',
        visitCount: 20,
        lastVisitTime: now - dayMs,
      },
      {
        id: 'h2',
        url: 'https://news.example.com',
        title: 'Daily News - Feed',
        visitCount: 100, // High lifetime visits, only 1 in last 10 days
        lastVisitTime: now - 2 * dayMs,
      },
      {
        id: 'h3',
        url: 'https://docs.example.com/rfc',
        title: 'RFC Doc - Docs',
        visitCount: 5,
        lastVisitTime: now - 3 * dayMs,
      },
    ]);
    const getVisits = vi.fn().mockImplementation(async ({ url }: { url: string }) => {
      if (url === 'https://roadmap.example.com') {
        return [
          { id: 'v1', visitTime: now - dayMs },
          { id: 'v2', visitTime: now - 2 * dayMs },
          { id: 'v3', visitTime: now - 3 * dayMs },
        ];
      }
      if (url === 'https://docs.example.com/rfc') {
        return [
          { id: 'v4', visitTime: now - 3 * dayMs },
          { id: 'v5', visitTime: now - 4 * dayMs },
        ];
      }
      return [
        { id: 'v6', visitTime: now - 2 * dayMs },
        { id: 'v7', visitTime: now - 30 * dayMs },
      ];
    });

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
      permissions: {
        contains: vi.fn().mockResolvedValue(false),
        request: permissionsRequest,
        remove: permissionsRemove,
      },
      history: {
        search: historySearch,
        getVisits,
      },
      storage: {
        sync: {
          get: vi.fn().mockResolvedValue({}),
          set: vi.fn().mockResolvedValue(undefined),
        },
      },
    } as unknown as typeof chrome);

    render(<App version="26.12.1" />);

    expect(await screen.findByRole('link', { name: 'Roadmap' })).toBeInTheDocument();
    // Disabled by default: Trending Content does not render and history is not queried
    expect(screen.queryByRole('button', { name: 'Trending Content' })).not.toBeInTheDocument();
    expect(historySearch).not.toHaveBeenCalled();

    // Open Settings → Cards and toggle Trending Content ON
    fireEvent.click(screen.getByRole('button', { name: /settings \(theme:/i }));
    fireEvent.click(screen.getByRole('tab', { name: 'Cards' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Show Trending Content card' }));

    expect(permissionsRequest).toHaveBeenCalledWith({ permissions: ['history'] });

    const trendingHeader = await screen.findByRole('button', { name: 'Trending Content' });
    // Granting history permission for Trending Content must NOT automatically dim unused bookmarks
    expect(screen.getByRole('link', { name: 'Gmail' })).not.toHaveAttribute('data-unused');
    const workHeader = screen.getByRole('button', { name: 'Daily Work' });
    // Trending Content must appear BEFORE the first bookmark folder card
    expect(
      trendingHeader.compareDocumentPosition(workHeader) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // Top item is Roadmap (3 visits), then RFC Doc (2 visits), then Daily News (1 visit)
    const trendingSection = trendingHeader.closest('section');
    expect(trendingSection).not.toBeNull();
    const trendingLinks = Array.from(trendingSection?.querySelectorAll('a') ?? []);
    expect(trendingLinks.map((link) => link.getAttribute('href'))).toEqual([
      'https://roadmap.example.com',
      'https://docs.example.com/rfc',
      'https://news.example.com',
    ]);
    // Bookmarked link uses the bookmark title ('Roadmap') instead of page title ('Q4 Roadmap Document')
    expect(trendingLinks[0]).toHaveTextContent('Roadmap');
    expect(trendingLinks[0]).not.toHaveTextContent('Q4 Roadmap Document');
    expect(
      trendingLinks.map((link) => link.querySelector('[data-item-badge="true"]')?.textContent),
    ).toEqual(['3', '2', '1']);

    // Switch to Archive space: Trending Content does NOT appear on secondary spaces
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Archive' }));
    expect(screen.queryByRole('button', { name: 'Trending Content' })).not.toBeInTheDocument();

    // Back to Main, revoke history access from Settings: Trending Content disappears immediately
    fireEvent.click(screen.getByRole('tab', { name: 'Main' }));
    expect(screen.getByRole('button', { name: 'Trending Content' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /settings \(theme:/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Revoke history access' }));

    await waitFor(() => {
      expect(permissionsRemove).toHaveBeenCalledWith({ permissions: ['history'] });
      expect(screen.queryByRole('button', { name: 'Trending Content' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('switch', { name: 'Show Trending Content card' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });
});
