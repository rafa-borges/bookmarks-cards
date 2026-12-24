import { describe, expect, it, vi } from 'vitest';
import { createChromePlatform } from './chrome-platform.ts';

function createEventStub<T extends (...args: never[]) => void>() {
  const listeners = new Set<T>();
  return {
    addListener: vi.fn((listener: T) => {
      listeners.add(listener);
    }),
    removeListener: vi.fn((listener: T) => {
      listeners.delete(listener);
    }),
    emit: (...args: Parameters<T>) => {
      for (const listener of listeners) {
        listener(...args);
      }
    },
    get listenerCount() {
      return listeners.size;
    },
  };
}

describe('createChromePlatform', () => {
  it('wraps bookmarks tree, create, remove, and all 5 change events', async () => {
    const onCreated = createEventStub<() => void>();
    const onRemoved = createEventStub<() => void>();
    const onChanged = createEventStub<() => void>();
    const onMoved = createEventStub<() => void>();
    const onChildrenReordered = createEventStub<() => void>();

    const mockChrome = {
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                title: 'Bookmarks Bar',
                children: [{ id: 'b1', title: 'GitHub', url: 'https://github.com' }],
              },
            ],
          },
        ]),
        create: vi.fn().mockResolvedValue({
          id: 'b2',
          parentId: '1',
          title: 'Docs',
          url: 'https://docs.example.com',
        }),
        remove: vi.fn().mockResolvedValue(undefined),
        onCreated,
        onRemoved,
        onChanged,
        onMoved,
        onChildrenReordered,
      },
    } as unknown as typeof chrome;

    const platform = createChromePlatform(mockChrome);

    const tree = await platform.bookmarks.getTree();
    expect(tree[0]?.children?.[0]?.children?.[0]).toMatchObject({
      id: 'b1',
      title: 'GitHub',
      url: 'https://github.com',
    });

    const created = await platform.bookmarks.create({
      parentId: '1',
      title: 'Docs',
      url: 'https://docs.example.com',
    });
    expect(created.id).toBe('b2');
    expect(mockChrome.bookmarks.create).toHaveBeenCalledWith({
      parentId: '1',
      index: undefined,
      title: 'Docs',
      url: 'https://docs.example.com',
    });

    await platform.bookmarks.remove('b2');
    expect(mockChrome.bookmarks.remove).toHaveBeenCalledWith('b2');

    const listener = vi.fn();
    const unsub = platform.bookmarks.subscribe(listener);
    onCreated.emit();
    onRemoved.emit();
    onChanged.emit();
    onMoved.emit();
    onChildrenReordered.emit();
    expect(listener).toHaveBeenCalledTimes(5);

    unsub();
    expect(onCreated.listenerCount).toBe(0);
    expect(onChildrenReordered.listenerCount).toBe(0);
  });

  it('wraps sessions recently closed and filters out chrome:// URLs', async () => {
    const onChanged = createEventStub<() => void>();
    const mockChrome = {
      sessions: {
        getRecentlyClosed: vi
          .fn()
          .mockResolvedValue([
            { tab: { sessionId: 's1', title: 'Extensions', url: 'chrome://extensions' } },
            { tab: { sessionId: 's2', title: 'Vitest', url: 'https://vitest.dev' } },
            { window: { tabs: [] } },
          ]),
        onChanged,
      },
    } as unknown as typeof chrome;

    const platform = createChromePlatform(mockChrome);
    expect(platform.sessions.isAvailable).toBe(true);

    const closed = await platform.sessions.getRecentlyClosed(10);
    expect(closed).toEqual([{ id: 's2', title: 'Vitest', url: 'https://vitest.dev' }]);

    const listener = vi.fn();
    const unsub = platform.sessions.subscribe(listener);
    onChanged.emit();
    expect(listener).toHaveBeenCalledTimes(1);
    unsub();
    expect(onChanged.listenerCount).toBe(0);
  });

  it('invokes chrome.permissions.request synchronously in the same turn and wraps history APIs', async () => {
    const onAdded = createEventStub<(permissions: chrome.permissions.Permissions) => void>();
    const onRemoved = createEventStub<(permissions: chrome.permissions.Permissions) => void>();
    const onVisited = createEventStub<() => void>();
    const onVisitRemoved = createEventStub<() => void>();

    let resolveRequest!: (granted: boolean) => void;
    const requestMock = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveRequest = resolve;
        }),
    );

    const mockChrome = {
      permissions: {
        contains: vi.fn().mockResolvedValue(false),
        request: requestMock,
        remove: vi.fn().mockResolvedValue(true),
        onAdded,
        onRemoved,
      },
      history: {
        search: vi.fn().mockResolvedValue([
          {
            id: 'h1',
            url: 'https://react.dev',
            title: 'React',
            visitCount: 9,
            lastVisitTime: 100,
          },
        ]),
        getVisits: vi.fn().mockResolvedValue([{ visitTime: 100 }]),
        onVisited,
        onVisitRemoved,
      },
    } as unknown as typeof chrome;

    const platform = createChromePlatform(mockChrome);

    // Synchronous invocation check — must fire before any microtask/await
    const promise = platform.history.requestPermission();
    expect(requestMock).toHaveBeenCalledTimes(1);
    expect(requestMock).toHaveBeenCalledWith({ permissions: ['history'] });
    resolveRequest(true);
    await expect(promise).resolves.toBe(true);

    const permListener = vi.fn();
    const unsubPerm = platform.history.subscribePermission(permListener);
    onAdded.emit({ permissions: ['history'] });
    onRemoved.emit({ permissions: ['history'] });
    expect(permListener).toHaveBeenNthCalledWith(1, true);
    expect(permListener).toHaveBeenNthCalledWith(2, false);
    unsubPerm();

    const items = await platform.history.search({ text: '', maxResults: 50 });
    expect(items).toHaveLength(1);
    expect(items[0]?.url).toBe('https://react.dev');

    const visits = await platform.history.getVisits?.('https://react.dev');
    expect(visits).toEqual([{ visitTime: 100 }]);
    expect(mockChrome.history.getVisits).toHaveBeenCalledWith({ url: 'https://react.dev' });

    const historyListener = vi.fn();
    const unsubHist = platform.history.subscribeHistory(historyListener);
    onVisited.emit();
    onVisitRemoved.emit();
    expect(historyListener).toHaveBeenCalledTimes(2);
    unsubHist();
  });

  it('wraps tabs query, openGroup, switchToTab, openLink, and favicons', async () => {
    const mockChrome = {
      runtime: {
        getURL: (path: string) => `chrome-extension://ext-id${path}`,
      },
      tabs: {
        query: vi
          .fn()
          .mockResolvedValue([{ id: 10, windowId: 2, url: 'https://github.com', title: 'GitHub' }]),
        getCurrent: vi.fn().mockResolvedValue({ id: 1, windowId: 2 }),
        create: vi.fn().mockResolvedValueOnce({ id: 21 }).mockResolvedValueOnce({ id: 22 }),
        group: vi.fn().mockResolvedValue(99),
        update: vi.fn().mockResolvedValue({}),
      },
      windows: {
        update: vi.fn().mockResolvedValue({}),
      },
    } as unknown as typeof chrome;

    const platform = createChromePlatform(mockChrome);
    expect(platform.tabs.interceptPlainLinkClicks).toBe(false);

    const queried = await platform.tabs.queryOpenTabs();
    expect(queried).toEqual({
      tabs: [
        { id: 10, windowId: 2, url: 'https://github.com', pendingUrl: undefined, title: 'GitHub' },
      ],
      currentWindowId: 2,
    });

    await platform.tabs.openGroup(['https://a.example', 'https://b.example'], { title: 'Work' });
    expect(mockChrome.tabs.create).toHaveBeenCalledTimes(2);
    expect(mockChrome.tabs.group).toHaveBeenCalledWith({ tabIds: [21, 22] });

    await platform.tabs.switchToTab({ tabId: 10, windowId: 2 });
    expect(mockChrome.tabs.update).toHaveBeenCalledWith(10, { active: true });
    expect(mockChrome.windows.update).toHaveBeenCalledWith(2, { focused: true });

    await platform.tabs.openLink('https://example.com', { newTab: false });
    expect(mockChrome.tabs.update).toHaveBeenCalledWith({ url: 'https://example.com' });

    const faviconUrl = platform.favicons.getFaviconUrl('https://github.com');
    expect(faviconUrl).toBe(
      'chrome-extension://ext-id/_favicon/?pageUrl=https%3A%2F%2Fgithub.com&size=32',
    );
  });

  it('wraps storage sync/local/session and onChanged events', async () => {
    const onChanged =
      createEventStub<
        (changes: Record<string, chrome.storage.StorageChange>, area: string) => void
      >();
    const syncStore: Record<string, unknown> = { theme: 'nord' };

    const mockChrome = {
      storage: {
        sync: {
          get: vi.fn(async () => ({ ...syncStore })),
          set: vi.fn(async (items: Record<string, unknown>) => {
            Object.assign(syncStore, items);
          }),
        },
        local: {
          get: vi.fn(async () => ({})),
          set: vi.fn(async () => {}),
        },
        onChanged,
      },
    } as unknown as typeof chrome;

    const platform = createChromePlatform(mockChrome);
    expect(await platform.storage.get('sync', 'theme')).toEqual({ theme: 'nord' });

    const listener = vi.fn();
    const unsub = platform.storage.subscribe(listener);
    onChanged.emit({ theme: { oldValue: 'nord', newValue: 'dark' } }, 'sync');
    expect(listener).toHaveBeenCalledWith(
      { theme: { oldValue: 'nord', newValue: 'dark' } },
      'sync',
    );
    unsub();
    expect(onChanged.listenerCount).toBe(0);
  });

  it('dispatches Split View restore/dismiss mutations via runtime.sendMessage and falls back when no receiver exists', async () => {
    const sendMessage = vi.fn().mockResolvedValue({ ok: true, restored: true });
    const mockChrome = {
      runtime: { sendMessage },
      tabs: {
        createSplit: vi.fn(),
        unsplit: vi.fn(),
      },
      storage: {
        session: {
          get: vi.fn().mockResolvedValue({}),
          set: vi.fn().mockResolvedValue(undefined),
        },
      },
    } as unknown as typeof chrome;

    const platform = createChromePlatform(mockChrome);
    await platform.splitView.restorePair(1, '10:11');
    await platform.splitView.dismissPair('10:11');

    expect(sendMessage).toHaveBeenNthCalledWith(1, {
      type: 'bookmarks-cards:split-view',
      action: 'restore-pair',
      windowId: 1,
      pairId: '10:11',
    });
    expect(sendMessage).toHaveBeenNthCalledWith(2, {
      type: 'bookmarks-cards:split-view',
      action: 'dismiss-pair',
      pairId: '10:11',
    });

    // Missing receiver falls back to direct local session mutation without throwing
    sendMessage.mockRejectedValueOnce(
      new Error('Could not establish connection. Receiving end does not exist.'),
    );
    await expect(platform.splitView.dismissPair('10:11')).resolves.toBeUndefined();
  });
});
