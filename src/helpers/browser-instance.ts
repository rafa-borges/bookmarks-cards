export function getBrowserInstance(): typeof chrome | undefined {
  const globalWithBrowser = globalThis as typeof globalThis & {
    chrome?: typeof chrome;
    browser?: typeof chrome;
  };
  return globalWithBrowser.chrome ?? globalWithBrowser.browser;
}
