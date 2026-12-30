import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RECENT_WHATS_NEW, WHATS_NEW_STORAGE_KEY } from '../../data/whats-new.ts';
import { EXTENSION_SETTINGS_STORAGE_KEY } from '../../helpers/extension-settings.ts';
import type { BookmarkNode } from '../../platform/types.ts';
import { createTestPlatform, renderWithPlatform } from '../../test/test-platform.tsx';
import App from './App.tsx';

const SPACES_BOOKMARK_TREE: BookmarkNode[] = [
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
                children: [{ id: 'a1', title: 'Old Spec', url: 'https://spec.example.com' }],
              },
            ],
          },
        ],
      },
    ],
  },
];

describe('App integration', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.theme;
    delete document.documentElement.dataset.font;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hides the top announcement bar by default while keeping the footer version panel available', () => {
    const { platform } = createTestPlatform({ scenario: 'fresh' });
    renderWithPlatform(<App version="26.12.2" />, platform);

    expect(
      screen.queryByRole('complementary', { name: /what's new in version/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /what's new \(26\.12\.2/i }));
    expect(screen.getByRole('dialog', { name: /what's new in version/i })).toBeVisible();
    expect(screen.getByText('v26.12.1')).toBeVisible();
    expect(screen.getByText('v26.12.0')).toBeVisible();
  });

  it('dismisses the top bar when a banner release is active, clicking the announcement action opens Settings', () => {
    const { platform } = createTestPlatform({ scenario: 'fresh' });
    const activeBannerRelease = RECENT_WHATS_NEW[0];
    expect(activeBannerRelease).toBeDefined();

    renderWithPlatform(<App version="26.12.2" bannerRelease={activeBannerRelease} />, platform);

    expect(
      screen.getByRole('complementary', { name: /what's new in version 26\.12\.1/i }),
    ).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Extension settings' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open Settings' }));

    expect(
      screen.queryByRole('complementary', { name: /what's new in version/i }),
    ).not.toBeInTheDocument();
    expect(platform.storage.readFastCache(WHATS_NEW_STORAGE_KEY)).toBe(
      activeBannerRelease?.version,
    );
    expect(screen.getByRole('dialog', { name: 'Extension settings' })).toBeVisible();
  });

  it('allows reopening recent release highlights from the footer version and launching Open Settings', () => {
    const { platform } = createTestPlatform({ scenario: 'full' });
    renderWithPlatform(<App version="26.12.2" />, platform);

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
    const { platform } = createTestPlatform({
      scenario: 'full',
      seed: {
        bookmarkTree: SPACES_BOOKMARK_TREE,
        recentlyClosed: [],
        openTabs: [],
      },
    });

    renderWithPlatform(<App version="26.12.1" />, platform);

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
    const { platform } = createTestPlatform({
      scenario: 'full',
      seed: {
        bookmarkTree: SPACES_BOOKMARK_TREE,
        recentlyClosed: [],
        openTabs: [],
      },
    });

    renderWithPlatform(<App version="26.12.1" />, platform);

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
    const searchInput = screen.getByRole('combobox', { name: 'Search bookmarks' });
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
    const { platform } = createTestPlatform({
      scenario: 'full',
      seed: {
        bookmarkTree: SPACES_BOOKMARK_TREE,
        recentlyClosed: [],
        openTabs: [],
        splitViewSupported: false,
      },
    });

    renderWithPlatform(<App version="26.12.2" />, platform);

    expect(await screen.findByRole('link', { name: 'Roadmap' })).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe('glovo');
    expect(screen.queryByRole('button', { name: /split view settings/i })).not.toBeInTheDocument();

    // Switch to Archive and verify it inherits Main's glovo theme
    fireEvent.click(screen.getByRole('tab', { name: 'Archive' }));
    expect(document.documentElement.dataset.theme).toBe('glovo');

    // Open Settings on Archive and assign Nord override
    fireEvent.click(screen.getByRole('button', { name: /settings \(theme: glovo,/i }));
    expect(screen.getByText('Colors · Archive')).toBeVisible();
    expect(screen.queryByText('Using default')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /use default/i })).not.toBeInTheDocument();

    // Split View is a tab inside Settings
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
    const recentlyClosed = Array.from({ length: 7 }, (_, index) => ({
      id: `closed-${index + 1}`,
      title: `Closed Tab ${index + 1}`,
      url: `https://closed.example.com/${index + 1}`,
    }));

    const { platform } = createTestPlatform({
      scenario: 'full',
      seed: {
        bookmarkTree: SPACES_BOOKMARK_TREE,
        recentlyClosed,
        openTabs: [],
      },
    });

    renderWithPlatform(<App version="26.12.1" />, platform);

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
      JSON.parse(platform.storage.readFastCache(EXTENSION_SETTINGS_STORAGE_KEY) ?? '{}'),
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
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    const { platform } = createTestPlatform({
      scenario: 'full',
      hasHistoryPermission: false,
      seed: {
        bookmarkTree: SPACES_BOOKMARK_TREE,
        recentlyClosed: [],
        openTabs: [],
        history: [
          {
            id: 'h0',
            url: 'https://mail.google.com/mail/u/0/#inbox',
            title: 'Inbox (12) - Gmail',
            visitCount: 99,
            lastVisitTime: now - 1000,
            visitTimes: [now - 1000, now - 2000],
          },
          {
            id: 'h1',
            url: 'https://roadmap.example.com',
            title: 'Q4 Roadmap Document - Work Portal',
            visitCount: 20,
            lastVisitTime: now - dayMs,
            visitTimes: [now - dayMs, now - 2 * dayMs, now - 3 * dayMs],
          },
          {
            id: 'h2',
            url: 'https://news.example.com',
            title: 'Daily News - Feed',
            visitCount: 100,
            lastVisitTime: now - 2 * dayMs,
            visitTimes: [now - 2 * dayMs, now - 30 * dayMs],
          },
          {
            id: 'h3',
            url: 'https://docs.example.com/rfc',
            title: 'RFC Doc - Docs',
            visitCount: 5,
            lastVisitTime: now - 3 * dayMs,
            visitTimes: [now - 3 * dayMs, now - 4 * dayMs],
          },
        ],
      },
    });

    const requestSpy = vi.spyOn(platform.history, 'requestPermission');
    const revokeSpy = vi.spyOn(platform.history, 'revokePermission');
    const searchSpy = vi.spyOn(platform.history, 'search');

    renderWithPlatform(<App version="26.12.1" />, platform);

    expect(await screen.findByRole('link', { name: 'Roadmap' })).toBeInTheDocument();
    // Disabled by default: Trending Content does not render and history is not queried
    expect(screen.queryByRole('button', { name: 'Trending Content' })).not.toBeInTheDocument();
    expect(searchSpy).not.toHaveBeenCalled();

    // Open Settings → Cards and toggle Trending Content ON
    fireEvent.click(screen.getByRole('button', { name: /settings \(theme:/i }));
    fireEvent.click(screen.getByRole('tab', { name: 'Cards' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Show Trending Content card' }));

    expect(requestSpy).toHaveBeenCalledOnce();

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
      expect(revokeSpy).toHaveBeenCalledOnce();
      expect(screen.queryByRole('button', { name: 'Trending Content' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('switch', { name: 'Show Trending Content card' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });
});
