import type { FaviconResolver } from '../types.ts';

function toSvgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

const CURATED_DOMAIN_SVGS: Record<string, string> = {
  'mail.google.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#EA4335"/><path d="M7 10.5v11h3.5V15l5.5 4.2L21.5 15v6.5H25v-11l-9 6.7-9-6.7z" fill="#fff"/></svg>`,
  ),
  'gmail.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#EA4335"/><path d="M7 10.5v11h3.5V15l5.5 4.2L21.5 15v6.5H25v-11l-9 6.7-9-6.7z" fill="#fff"/></svg>`,
  ),
  'calendar.google.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1A73E8"/><rect x="6" y="10" width="20" height="16" rx="3" fill="#fff"/><text x="16" y="22.5" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" font-weight="700" fill="#1A73E8">23</text></svg>`,
  ),
  'drive.google.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#F8FAFC"/><path d="M12.5 7h7l6.5 11.2-3.5 6.3H9.5L6 18.2 12.5 7z" fill="#34A853"/><path d="M19.5 7L26 18.2h-7.2L12.5 7h7z" fill="#FBBC04"/><path d="M9.5 24.5h13l3.5-6.3H13l-3.5 6.3z" fill="#4285F4"/></svg>`,
  ),
  'docs.google.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#4285F4"/><rect x="9" y="10" width="14" height="2.4" rx="1.2" fill="#fff"/><rect x="9" y="15" width="14" height="2.4" rx="1.2" fill="#fff"/><rect x="9" y="20" width="9.5" height="2.4" rx="1.2" fill="#fff"/></svg>`,
  ),
  'github.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1F2328"/><circle cx="11.5" cy="11" r="2.6" fill="#fff"/><circle cx="20.5" cy="11" r="2.6" fill="#fff"/><circle cx="16" cy="21.5" r="2.6" fill="#fff"/><path d="M11.5 13.6v2.2c0 1.4 1.2 2.4 4.5 2.4s4.5-1 4.5-2.4v-2.2M16 18.2v1.2" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  ),
  'figma.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1E1E1E"/><rect x="10" y="6" width="6" height="6.5" rx="3" fill="#F24E1E"/><rect x="16" y="6" width="6" height="6.5" rx="3" fill="#FF7262"/><rect x="10" y="12.5" width="6" height="6.5" rx="3" fill="#A259FF"/><circle cx="19" cy="15.75" r="3.2" fill="#1ABCFE"/><path d="M10 22.2a3.2 3.2 0 0 1 3.2-3.2H16v3.2a3.2 3.2 0 1 1-6 0z" fill="#0ACF83"/></svg>`,
  ),
  'linear.app': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#5E6AD2"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M9.5 19.5l10-10M12 22.5l10.5-10.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  ),
  'slack.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#4A154B"/><rect x="12" y="7" width="3" height="18" rx="1.5" fill="#36C5F0"/><rect x="17" y="7" width="3" height="18" rx="1.5" fill="#2EB67D"/><rect x="7" y="12" width="18" height="3" rx="1.5" fill="#ECB22E"/><rect x="7" y="17" width="18" height="3" rx="1.5" fill="#E01E5A"/></svg>`,
  ),
  'notion.so': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#111827"/><rect x="6.5" y="6.5" width="19" height="19" rx="3" fill="#fff"/><text x="16" y="21.5" text-anchor="middle" font-family="Georgia,serif" font-size="15" font-weight="700" fill="#111827">N</text></svg>`,
  ),
  'jira.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0052CC"/><path d="M16 7l8.5 8.5-8.5 8.5-3.2-3.2 5.3-5.3-5.3-5.3L16 7z" fill="#fff"/><path d="M11.5 11.5l4.5 4.5-4.5 4.5L7 16l4.5-4.5z" fill="#85B8FF"/></svg>`,
  ),
  'atlassian.net': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0052CC"/><path d="M16 7l8.5 8.5-8.5 8.5-3.2-3.2 5.3-5.3-5.3-5.3L16 7z" fill="#fff"/><path d="M11.5 11.5l4.5 4.5-4.5 4.5L7 16l4.5-4.5z" fill="#85B8FF"/></svg>`,
  ),
  'datadoghq.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#632CA6"/><path d="M7 20l4.5-6 4 4.5 5-8 4.5 9.5" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  ),
  'grafana.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#F46800"/><circle cx="16" cy="16" r="7.5" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M16 16l5-4" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  ),
  'sentry.io': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#362D59"/><path d="M16 8l9 15.5H7L16 8z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><circle cx="16" cy="19.5" r="1.8" fill="#FB4226"/></svg>`,
  ),
  'stackoverflow.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#F48024"/><path d="M9.5 18v5.5h13V18M12 20.5h8M12.3 17l7.8 1.5M13.3 13.5l7.2 3M15.4 10l6.1 4.8" stroke="#fff" stroke-width="2.1" fill="none" stroke-linecap="round"/></svg>`,
  ),
  'developer.mozilla.org': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0B5CAD"/><text x="16" y="20.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="11" font-weight="700" fill="#fff">MDN</text></svg>`,
  ),
  'vercel.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#09090B"/><path d="M16 8l9.5 16h-19L16 8z" fill="#fff"/></svg>`,
  ),
  'news.ycombinator.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#FF6600"/><text x="16" y="22" text-anchor="middle" font-family="system-ui,sans-serif" font-size="16" font-weight="700" fill="#fff">Y</text></svg>`,
  ),
  'youtube.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#FF0000"/><path d="M13 10.5l9.5 5.5-9.5 5.5v-11z" fill="#fff"/></svg>`,
  ),
  'spotify.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1DB954"/><path d="M9.5 13c4.2-1.2 9.4-1 13.2.8M10.5 17c3.5-.9 7.8-.7 11 .7M11.5 21c2.8-.6 6.2-.5 8.8.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  ),
  'looker.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#5A32FA"/><circle cx="13" cy="19" r="3.5" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="20" cy="13" r="4.5" fill="none" stroke="#fff" stroke-width="2.2"/></svg>`,
  ),
  'stripe.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#635BFF"/><text x="16" y="22" text-anchor="middle" font-family="system-ui,sans-serif" font-size="16" font-weight="800" fill="#fff">S</text></svg>`,
  ),
  'cloudflare.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#F38020"/><path d="M10 21h12.5a3.5 3.5 0 0 0 .5-6.9 5 5 0 0 0-9.6-1.1A3.6 3.6 0 0 0 10 21z" fill="#fff"/></svg>`,
  ),
  'aws.amazon.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#232F3E"/><text x="16" y="20" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10.5" font-weight="700" fill="#FF9900">AWS</text></svg>`,
  ),
  'wikipedia.org': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#334155"/><text x="16" y="21.5" text-anchor="middle" font-family="Georgia,serif" font-size="15" font-weight="700" fill="#fff">W</text></svg>`,
  ),
  'reddit.com': toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#FF4500"/><circle cx="16" cy="17.5" r="6.5" fill="#fff"/><circle cx="13.5" cy="17" r="1.2" fill="#FF4500"/><circle cx="18.5" cy="17" r="1.2" fill="#FF4500"/></svg>`,
  ),
};

const MONOGRAM_PALETTE = [
  '#2563EB',
  '#7C3AED',
  '#0891B2',
  '#059669',
  '#D97706',
  '#DC2626',
  '#4F46E5',
  '#DB2777',
  '#0D9488',
  '#475569',
] as const;

const monogramCache = new Map<string, string>();

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index++) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function normalizeHostname(pageUrl: string): string {
  try {
    return new URL(pageUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function lookupCuratedIcon(hostname: string): string | undefined {
  if (!hostname) {
    return undefined;
  }
  if (CURATED_DOMAIN_SVGS[hostname]) {
    return CURATED_DOMAIN_SVGS[hostname];
  }

  const parts = hostname.split('.');
  for (let index = 1; index < parts.length - 1; index++) {
    const suffix = parts.slice(index).join('.');
    if (CURATED_DOMAIN_SVGS[suffix]) {
      return CURATED_DOMAIN_SVGS[suffix];
    }
  }
  return undefined;
}

function buildMonogramSvg(hostname: string): string {
  const key = hostname || 'link';
  const cached = monogramCache.get(key);
  if (cached) {
    return cached;
  }

  const label =
    (key.split('.')[0] ?? 'L')
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, 1)
      .toUpperCase() || 'L';
  const bg = MONOGRAM_PALETTE[hashString(key) % MONOGRAM_PALETTE.length] ?? '#2563EB';
  const uri = toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${bg}"/><text x="16" y="21.5" text-anchor="middle" font-family="system-ui,sans-serif" font-size="15" font-weight="700" fill="#fff">${label}</text></svg>`,
  );
  monogramCache.set(key, uri);
  return uri;
}

export function createSimulatedFaviconResolver(): FaviconResolver {
  return {
    getFaviconUrl(pageUrl: string): string {
      if (!pageUrl) {
        return '';
      }
      const hostname = normalizeHostname(pageUrl);
      return lookupCuratedIcon(hostname) ?? buildMonogramSvg(hostname);
    },
  };
}
