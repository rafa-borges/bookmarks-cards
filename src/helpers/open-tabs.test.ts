// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { OpenTabRecord } from '../platform/types.ts';
import { createTestPlatform } from '../test/test-platform.tsx';
import {
  buildOpenTabsMap,
  findOpenTabForUrl,
  loadOpenTabsMap,
  switchToOpenTab,
} from './open-tabs.ts';

describe('open-tabs helpers', () => {
  describe('buildOpenTabsMap', () => {
    it('indexes normalized http/https tab URLs and skips internal browser URLs', () => {
      const tabs: OpenTabRecord[] = [
        { id: 1, windowId: 10, url: 'chrome://newtab/' },
        { id: 2, windowId: 10, url: 'https://mail.google.com/mail/u/0/#inbox/12345' },
        {
          id: 3,
          windowId: 10,
          pendingUrl: 'https://docs.google.com/document/d/abc123/edit?tab=t.0',
        },
      ];

      const map = buildOpenTabsMap(tabs, 10);

      expect(map.size).toBe(2);
      expect(map.get('https://mail.google.com')).toEqual({ tabId: 2, windowId: 10 });
      expect(map.get('https://docs.google.com/document/d/abc123')).toEqual({
        tabId: 3,
        windowId: 10,
      });
    });

    it('prefers a tab in the current window when the same URL is open in multiple windows', () => {
      const tabs: OpenTabRecord[] = [
        { id: 11, windowId: 20, url: 'https://jira.example.com/browse/ENG-1?utm_source=slack' },
        { id: 12, windowId: 10, url: 'https://jira.example.com/browse/ENG-1' },
        { id: 13, windowId: 30, url: 'https://jira.example.com/browse/ENG-1' },
      ];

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
        [{ id: 5, windowId: 1, url: 'https://mail.google.com/mail/u/0/#inbox' }],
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
    it('queries open tabs from TabsProvider and resolves the current window preference', async () => {
      const queryOpenTabs = vi.fn().mockResolvedValue({
        tabs: [
          { id: 101, windowId: 2, url: 'https://example.com/' },
          { id: 102, windowId: 1, url: 'https://example.com/' },
        ],
        currentWindowId: 1,
      });

      const { platform } = createTestPlatform({
        overrides: {
          tabs: {
            interceptPlainLinkClicks: false,
            queryOpenTabs,
            subscribe: () => () => {},
            openLink: vi.fn(),
            openGroup: vi.fn(),
            switchToTab: vi.fn(),
          },
        },
      });

      const map = await loadOpenTabsMap(platform.tabs);

      expect(queryOpenTabs).toHaveBeenCalledOnce();
      expect(map.get('https://example.com/')).toEqual({ tabId: 102, windowId: 1 });
    });
  });

  describe('switchToOpenTab', () => {
    it('delegates tab switching to TabsProvider', async () => {
      const switchToTab = vi.fn().mockResolvedValue(undefined);
      const { platform } = createTestPlatform({
        overrides: {
          tabs: {
            interceptPlainLinkClicks: false,
            queryOpenTabs: vi.fn(),
            subscribe: () => () => {},
            openLink: vi.fn(),
            openGroup: vi.fn(),
            switchToTab,
          },
        },
      });

      await switchToOpenTab(
        platform.tabs,
        { tabId: 42, windowId: 7 },
        'https://example.com',
        'Example',
      );

      expect(switchToTab).toHaveBeenCalledWith(
        { tabId: 42, windowId: 7 },
        'https://example.com',
        'Example',
      );
    });
  });
});
