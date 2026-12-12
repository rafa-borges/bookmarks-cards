import { afterEach, describe, expect, it, vi } from 'vitest';
import * as browserInstance from './browser-instance.ts';
import {
  buildOpenTabsMap,
  findOpenTabForUrl,
  loadOpenTabsMap,
  switchToOpenTab,
} from './open-tabs.ts';

describe('open-tabs helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('buildOpenTabsMap', () => {
    it('indexes normalized http/https tab URLs and skips internal browser URLs', () => {
      const tabs = [
        { id: 1, windowId: 10, url: 'chrome://newtab/' },
        { id: 2, windowId: 10, url: 'https://mail.google.com/mail/u/0/#inbox/12345' },
        {
          id: 3,
          windowId: 10,
          pendingUrl: 'https://docs.google.com/document/d/abc123/edit?tab=t.0',
        },
      ] as chrome.tabs.Tab[];

      const map = buildOpenTabsMap(tabs, 10);

      expect(map.size).toBe(2);
      expect(map.get('https://mail.google.com')).toEqual({ tabId: 2, windowId: 10 });
      expect(map.get('https://docs.google.com/document/d/abc123')).toEqual({
        tabId: 3,
        windowId: 10,
      });
    });

    it('prefers a tab in the current window when the same URL is open in multiple windows', () => {
      const tabs = [
        { id: 11, windowId: 20, url: 'https://jira.example.com/browse/ENG-1?utm_source=slack' },
        { id: 12, windowId: 10, url: 'https://jira.example.com/browse/ENG-1' },
        { id: 13, windowId: 30, url: 'https://jira.example.com/browse/ENG-1' },
      ] as chrome.tabs.Tab[];

      const map = buildOpenTabsMap(tabs, 10);

      expect(map.get('https://jira.example.com/browse/ENG-1')).toEqual({
        tabId: 12,
        windowId: 10,
      });
    });
  });

  describe('findOpenTabForUrl', () => {
    it('matches bookmark URLs against normalized open tabs', () => {
      const map = buildOpenTabsMap(
        [
          { id: 5, windowId: 1, url: 'https://mail.google.com/mail/u/0/#inbox' },
        ] as chrome.tabs.Tab[],
        1,
      );

      expect(findOpenTabForUrl('https://mail.google.com/mail/u/0/#sent', map)).toEqual({
        tabId: 5,
        windowId: 1,
      });
      expect(findOpenTabForUrl('https://other.example.com', map)).toBeUndefined();
    });
  });

  describe('loadOpenTabsMap', () => {
    it('queries all tabs and resolves the current window id', async () => {
      const query = vi.fn().mockResolvedValue([
        { id: 101, windowId: 2, url: 'https://example.com/' },
        { id: 102, windowId: 1, url: 'https://example.com/' },
      ]);
      const getCurrent = vi.fn().mockResolvedValue({ id: 99, windowId: 1 });

      vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
        tabs: { query, getCurrent },
      } as unknown as typeof chrome);

      const map = await loadOpenTabsMap();

      expect(query).toHaveBeenCalledWith({});
      expect(getCurrent).toHaveBeenCalled();
      expect(map.get('https://example.com/')).toEqual({ tabId: 102, windowId: 1 });
    });

    it('returns an empty map outside an extension environment', async () => {
      vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);
      const map = await loadOpenTabsMap();
      expect(map.size).toBe(0);
    });
  });

  describe('switchToOpenTab', () => {
    it('activates the target tab and focuses its window', async () => {
      const tabsUpdate = vi.fn().mockResolvedValue({});
      const windowsUpdate = vi.fn().mockResolvedValue({});

      vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
        tabs: { update: tabsUpdate },
        windows: { update: windowsUpdate },
      } as unknown as typeof chrome);

      await switchToOpenTab({ tabId: 42, windowId: 7 }, 'https://example.com');

      expect(tabsUpdate).toHaveBeenCalledWith(42, { active: true });
      expect(windowsUpdate).toHaveBeenCalledWith(7, { focused: true });
    });

    it('logs and does not throw when tabs.update fails', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      const tabsUpdate = vi.fn().mockRejectedValue(new Error('No tab with id'));

      vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
        tabs: { update: tabsUpdate },
      } as unknown as typeof chrome);

      await expect(switchToOpenTab({ tabId: 999, windowId: 1 })).resolves.toBeUndefined();
      expect(consoleError).toHaveBeenCalled();
    });
  });
});
