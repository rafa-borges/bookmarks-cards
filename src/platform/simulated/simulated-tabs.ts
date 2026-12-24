import type {
  OpenGroupOptions,
  OpenLinkOptions,
  OpenTabRecord,
  OpenTabTarget,
  TabsProvider,
  Unsubscribe,
} from '../types.ts';
import { formatHostLabel, type SimulatedRuntimeContext } from './simulated-state.ts';

export function createSimulatedTabsProvider(ctx: SimulatedRuntimeContext): TabsProvider {
  return {
    get interceptPlainLinkClicks(): boolean {
      return ctx.getNavigationMode() === 'simulated';
    },

    async queryOpenTabs(): Promise<{ tabs: OpenTabRecord[]; currentWindowId?: number }> {
      return {
        tabs: ctx.getState().openTabs.map((tab) => ({ ...tab })),
        currentWindowId: 1,
      };
    },

    subscribe(listener: () => void): Unsubscribe {
      ctx.tabListeners.add(listener);
      return () => {
        ctx.tabListeners.delete(listener);
      };
    },

    async openLink(url: string, linkOptions?: OpenLinkOptions): Promise<void> {
      const label = linkOptions?.title || formatHostLabel(url);
      if (ctx.getNavigationMode() === 'real') {
        ctx.emitAction(
          'open-link',
          linkOptions?.newTab ? 'Opened in new tab' : 'Navigating to link',
          label,
          url,
        );
        if (linkOptions?.newTab) {
          window.open(url, '_blank', 'noopener,noreferrer');
        } else {
          window.location.assign(url);
        }
        return;
      }

      ctx.addSimulatedTab(url, label);
      ctx.emitAction(
        'open-link',
        linkOptions?.newTab ? 'Opened in simulated new tab' : 'Opened simulated tab',
        label,
        url,
      );
    },

    async openGroup(urls: readonly string[], groupOptions?: OpenGroupOptions): Promise<void> {
      if (urls.length === 0) {
        return;
      }
      const groupName = groupOptions?.title ?? 'Card';
      if (ctx.getNavigationMode() === 'real') {
        for (const url of urls) {
          window.open(url, '_blank', 'noopener,noreferrer');
        }
        ctx.emitAction(
          'open-group',
          `Opened ${urls.length} ${urls.length === 1 ? 'tab' : 'tabs'}`,
          `Opened all links from "${groupName}" in browser tabs`,
        );
        return;
      }

      for (const url of urls) {
        ctx.addSimulatedTab(url);
      }
      ctx.emitAction(
        'open-group',
        `Opened ${urls.length} ${urls.length === 1 ? 'tab' : 'tabs'} in tab group`,
        `Simulated Chrome tab group for "${groupName}"`,
      );
    },

    async switchToTab(target: OpenTabTarget, fallbackUrl?: string, title?: string): Promise<void> {
      const match = ctx.getState().openTabs.find((tab) => tab.id === target.tabId);
      const label =
        title ||
        match?.title ||
        (fallbackUrl ? formatHostLabel(fallbackUrl) : `Tab #${target.tabId}`);
      const url = match?.url ?? fallbackUrl;

      if (ctx.getNavigationMode() === 'real' && url) {
        ctx.emitAction('switch-tab', 'Opened active link', label, url);
        window.open(url, '_blank', 'noopener,noreferrer');
        return;
      }

      ctx.emitAction(
        'switch-tab',
        'Switched to open tab',
        `${label} (Window ${target.windowId})`,
        url,
      );
    },
  };
}
