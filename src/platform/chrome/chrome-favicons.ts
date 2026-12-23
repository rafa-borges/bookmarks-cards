import type { FaviconResolver } from '../types.ts';

export function createChromeFaviconResolver(
  getBrowser: () => typeof chrome | undefined,
): FaviconResolver {
  return {
    getFaviconUrl(pageUrl: string): string {
      const browser = getBrowser();
      if (!pageUrl || !browser?.runtime?.getURL) {
        return '';
      }

      const url = new URL(browser.runtime.getURL('/_favicon/'));
      url.searchParams.set('pageUrl', pageUrl);
      url.searchParams.set('size', '32');
      return url.toString();
    },
  };
}
