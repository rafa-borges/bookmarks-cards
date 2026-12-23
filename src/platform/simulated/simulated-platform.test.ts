import { afterEach, describe, expect, it, vi } from 'vitest';
import { SIMULATED_SCENARIOS } from './scenarios.ts';
import { createSimulatedPlatform } from './simulated-platform.ts';

describe('createSimulatedPlatform', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('loads all 4 scenarios with valid offline SVG favicons', async () => {
    for (const meta of SIMULATED_SCENARIOS) {
      const { platform } = createSimulatedPlatform({
        scenario: meta.id,
        persistence: 'memory',
      });

      const tree = await platform.bookmarks.getTree();
      expect(tree.length).toBeGreaterThan(0);

      const curatedIcon = platform.favicons.getFaviconUrl('https://github.com/rafa-borges');
      expect(curatedIcon).toMatch(/^data:image\/svg\+xml;utf8,/);

      const fallbackIcon = platform.favicons.getFaviconUrl('https://custom-internal.example.org');
      expect(fallbackIcon).toMatch(/^data:image\/svg\+xml;utf8,/);
    }
  });

  it('mutates bookmarks reactively and emits action events', async () => {
    const { platform, controller } = createSimulatedPlatform({
      scenario: 'full',
      persistence: 'memory',
    });

    const bookmarkListener = vi.fn();
    const actionListener = vi.fn();
    const unsubBookmarks = platform.bookmarks.subscribe(bookmarkListener);
    const unsubActions = controller.subscribeActions(actionListener);

    const created = await platform.bookmarks.create({
      parentId: 'folder-eng',
      title: 'New Spec',
      url: 'https://spec.example.com',
    });

    expect(created.title).toBe('New Spec');
    expect(bookmarkListener).toHaveBeenCalledTimes(1);
    expect(actionListener).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'bookmark-add',
        title: 'Added bookmark',
      }),
    );

    const treeAfterAdd = await platform.bookmarks.getTree();
    const engFolder = treeAfterAdd[0]?.children?.[0]?.children?.find(
      (node) => node.id === 'folder-eng',
    );
    expect(engFolder?.children?.some((node) => node.id === created.id)).toBe(true);

    await platform.bookmarks.remove(created.id);
    expect(bookmarkListener).toHaveBeenCalledTimes(2);
    const treeAfterRemove = await platform.bookmarks.getTree();
    const engFolderAfterRemove = treeAfterRemove[0]?.children?.[0]?.children?.find(
      (node) => node.id === 'folder-eng',
    );
    expect(engFolderAfterRemove?.children?.some((node) => node.id === created.id)).toBe(false);

    unsubBookmarks();
    unsubActions();
  });

  it('simulates open tabs, tab groups, closing into Recently Closed, and navigation mode toggle', async () => {
    const { platform, controller } = createSimulatedPlatform({
      scenario: 'full',
      persistence: 'memory',
    });

    const actions: string[] = [];
    controller.subscribeActions((event) => actions.push(event.kind));

    expect(platform.tabs.interceptPlainLinkClicks).toBe(true);
    await platform.tabs.openLink('https://vitest.dev/guide/', { title: 'Vitest Guide' });

    const { tabs } = await platform.tabs.queryOpenTabs();
    const vitestTab = tabs.find((tab) => tab.url === 'https://vitest.dev/guide/');
    expect(vitestTab).toBeDefined();

    await platform.tabs.openGroup(['https://one.example.com', 'https://two.example.com'], {
      title: 'Test Card',
    });
    expect(actions).toContain('open-group');

    const closed = controller.simulateCloseTab(vitestTab?.id);
    expect(closed?.url).toBe('https://vitest.dev/guide/');

    const recentlyClosed = await platform.sessions.getRecentlyClosed(10);
    expect(recentlyClosed[0]?.url).toBe('https://vitest.dev/guide/');

    controller.setNavigationMode('real');
    expect(platform.tabs.interceptPlainLinkClicks).toBe(false);
  });

  it('simulates history permission, visits, and split view pause/restore/dismiss', async () => {
    const { platform, controller } = createSimulatedPlatform({
      scenario: 'fresh',
      persistence: 'memory',
    });

    expect(await platform.history.hasPermission()).toBe(false);
    expect(await platform.history.search({ text: '' })).toEqual([]);

    const granted = await platform.history.requestPermission();
    expect(granted).toBe(true);
    expect(await platform.history.hasPermission()).toBe(true);
    expect((await platform.history.search({ text: '' })).length).toBeGreaterThan(0);

    controller.simulateVisit('https://fresh-visit.example.com', 'Fresh Visit');
    const visits = await platform.history.getVisits?.('https://fresh-visit.example.com');
    expect(visits).toHaveLength(1);

    const paused = controller.simulateSplitViewPause();
    expect(paused).not.toBeNull();
    const splitState = await platform.splitView.getState();
    expect(splitState.pausedPairs).toHaveLength(1);

    if (paused) {
      await platform.splitView.restorePair(1, paused.id);
    }
    expect((await platform.splitView.getState()).pausedPairs).toHaveLength(0);
  });

  it('persists mutations to namespaced localStorage and resets cleanly', async () => {
    const bundle1 = createSimulatedPlatform({
      scenario: 'full',
      persistence: 'localStorage',
    });

    await bundle1.platform.bookmarks.create({
      parentId: 'folder-eng',
      title: 'Persisted Bookmark',
      url: 'https://persisted.example.com',
    });

    // New instance with the same scenario should restore the persisted bookmark
    const bundle2 = createSimulatedPlatform({
      scenario: 'full',
      persistence: 'localStorage',
    });
    const restoredTree = await bundle2.platform.bookmarks.getTree();
    const engFolder = restoredTree[0]?.children?.[0]?.children?.find(
      (node) => node.id === 'folder-eng',
    );
    expect(engFolder?.children?.some((node) => node.title === 'Persisted Bookmark')).toBe(true);

    // Reset should remove the persisted bookmark
    bundle2.controller.resetScenario();
    const resetTree = await bundle2.platform.bookmarks.getTree();
    const resetEngFolder = resetTree[0]?.children?.[0]?.children?.find(
      (node) => node.id === 'folder-eng',
    );
    expect(resetEngFolder?.children?.some((node) => node.title === 'Persisted Bookmark')).toBe(
      false,
    );
  });
});
