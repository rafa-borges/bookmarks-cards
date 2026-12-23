import type {
  OpenGroupOptions,
  OpenLinkOptions,
  OpenTabRecord,
  OpenTabTarget,
  TabsProvider,
  Unsubscribe,
} from '../types.ts';

interface ChromeEventLike {
  addListener: (listener: () => void) => void;
  removeListener: (listener: () => void) => void;
}

export function createChromeTabsProvider(
  getBrowser: () => typeof chrome | undefined,
): TabsProvider {
  return {
    interceptPlainLinkClicks: false,

    async queryOpenTabs(): Promise<{ tabs: OpenTabRecord[]; currentWindowId?: number }> {
      const browser = getBrowser();
      if (!browser?.tabs?.query) {
        return { tabs: [] };
      }

      const [rawTabs, currentTab] = await Promise.all([
        browser.tabs.query({}),
        browser.tabs.getCurrent
          ? browser.tabs.getCurrent().catch(() => undefined)
          : Promise.resolve(undefined),
      ]);

      const tabs: OpenTabRecord[] = [];
      for (const tab of rawTabs) {
        if (typeof tab.id !== 'number' || typeof tab.windowId !== 'number') {
          continue;
        }
        tabs.push({
          id: tab.id,
          windowId: tab.windowId,
          url: tab.url,
          pendingUrl: tab.pendingUrl,
          title: tab.title,
        });
      }

      return {
        tabs,
        currentWindowId: currentTab?.windowId,
      };
    },

    subscribe(listener: () => void): Unsubscribe {
      const browser = getBrowser();
      const candidateEvents: Array<ChromeEventLike | undefined> = [
        browser?.tabs?.onCreated,
        browser?.tabs?.onUpdated,
        browser?.tabs?.onRemoved,
        browser?.tabs?.onReplaced,
      ];
      const events = candidateEvents.filter((event): event is ChromeEventLike =>
        Boolean(event?.addListener),
      );
      for (const event of events) {
        event.addListener(listener);
      }
      return () => {
        for (const event of events) {
          event.removeListener(listener);
        }
      };
    },

    async openLink(url: string, options?: OpenLinkOptions): Promise<void> {
      const browser = getBrowser();
      if (options?.newTab) {
        if (browser?.tabs?.create) {
          await browser.tabs.create({ url });
        } else {
          window.open(url, '_blank', 'noopener,noreferrer');
        }
        return;
      }

      if (browser?.tabs?.update) {
        await browser.tabs.update({ url });
      } else {
        window.location.assign(url);
      }
    },

    async openGroup(urls: readonly string[], _options?: OpenGroupOptions): Promise<void> {
      const browser = getBrowser();
      if (!browser?.tabs?.create || urls.length === 0) {
        return;
      }

      const createdTabs = await Promise.all(
        urls.map((url) => browser.tabs.create({ url, active: false })),
      );

      const tabIds = createdTabs
        .map((tab) => tab.id)
        .filter((id): id is number => typeof id === 'number');

      if (tabIds.length > 0 && browser.tabs.group) {
        const [firstTabId, ...restTabIds] = tabIds;
        if (firstTabId !== undefined) {
          await browser.tabs.group({ tabIds: [firstTabId, ...restTabIds] });
        }
      }
    },

    async switchToTab(target: OpenTabTarget, fallbackUrl?: string): Promise<void> {
      const browser = getBrowser();
      if (!browser?.tabs?.update) {
        if (fallbackUrl) {
          window.location.assign(fallbackUrl);
        }
        return;
      }

      try {
        await browser.tabs.update(target.tabId, { active: true });
        if (browser.windows?.update) {
          await browser.windows.update(target.windowId, { focused: true });
        }
      } catch (error) {
        console.error('Failed to switch to open tab, navigating instead:', error);
        if (fallbackUrl) {
          window.location.assign(fallbackUrl);
        }
      }
    },
  };
}
