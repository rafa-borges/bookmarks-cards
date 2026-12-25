const EPHEMERAL_QUERY_PARAMS = new Set([
  'fbclid',
  'gclid',
  'ref',
  'source',
  'tab',
  't',
  'sk',
  'usp',
  'pli',
  'authuser',
]);

const NOISE_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  'accounts.google.com',
  'login.microsoftonline.com',
  'accounts.youtube.com',
]);

const NOISE_PATH_PATTERN =
  /\/(callback|oauth2?|login|signin|sign-in|sign_in|logout|sso|auth|saml)(\/|$)/i;
const WORKDAY_NOISE_PATH_PATTERN =
  /\/(?:wday\/authgwy|(?:login|logout)(?:[-.][^/]*)?\.htmld)(?:\/|$)/i;

const GOOGLE_DOCS_PATTERN = /^\/(document|spreadsheets|presentation|forms)\/d\/([^/]+)/;
const GOOGLE_CALENDAR_ACCOUNT_PATTERN = /^\/calendar\/u\/(\d+)(\/|$)/;
const GOOGLE_MAIL_ACCOUNT_PATTERN = /^\/mail\/u\/(\d+)(\/|$)/;
const GOOGLE_DRIVE_HOME_PATTERN =
  /^\/drive(?:\/u\/(\d+))?(?:\/(home|my-drive|recent|starred|shared-with-me|search|trash|quota))?\/?$/;
const GOOGLE_DRIVE_FOLDER_PATTERN = /^\/drive(?:\/u\/\d+)?\/folders\/([^/]+)/;
const FIGMA_PATTERN = /^\/(file|design|board)\/([^/]+)/;

const WORKDAY_IMPL_HOST_PATTERN = /^(?:wd\d+-)?impl\.(?:my)?workday\.com$/;
const WORKDAY_PROD_WD_HOST_PATTERN = /^wd\d+\.(?:my)?workday\.com$/;
const WORKDAY_MYWORKDAY_SUBDOMAIN_PATTERN = /^([a-z0-9-]+)\.myworkday\.com$/;
const WORKDAY_NON_TENANT_SEGMENTS = new Set(['wday', 'ccx', 'api', 'd', 'fx', 'email-universal']);

function normalizeWorkdayUrl(hostname: string, pathname: string): string | null {
  if (hostname.includes('-services')) {
    return null;
  }

  const isImpl = WORKDAY_IMPL_HOST_PATTERN.test(hostname);
  const isProdGeneric =
    hostname === 'myworkday.com' ||
    hostname === 'www.myworkday.com' ||
    WORKDAY_PROD_WD_HOST_PATTERN.test(hostname);
  const customSubdomainMatch =
    !isImpl && !isProdGeneric ? hostname.match(WORKDAY_MYWORKDAY_SUBDOMAIN_PATTERN) : null;
  const customSubdomain = customSubdomainMatch?.[1];

  if (!isImpl && !isProdGeneric && !customSubdomain) {
    return null;
  }

  const segments = pathname.split('/').filter(Boolean);
  const firstSegment = segments[0]?.toLowerCase();

  let tenant: string | undefined;
  if (firstSegment && !WORKDAY_NON_TENANT_SEGMENTS.has(firstSegment)) {
    tenant = firstSegment;
  } else if (customSubdomain) {
    tenant = customSubdomain.toLowerCase();
  }

  if (!tenant) {
    return null;
  }

  return isImpl ? `https://impl.myworkday.com/${tenant}` : `https://myworkday.com/${tenant}`;
}

const MAX_NORMALIZE_CACHE_SIZE = 2000;
const normalizeCache = new Map<string, string | null>();

function computeNormalizedUrl(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  const port =
    (parsed.protocol === 'http:' && parsed.port === '80') ||
    (parsed.protocol === 'https:' && parsed.port === '443')
      ? ''
      : parsed.port;
  const origin = `${parsed.protocol}//${hostname}${port ? `:${port}` : ''}`;

  if (hostname === 'calendar.google.com') {
    const accountMatch = parsed.pathname.match(GOOGLE_CALENDAR_ACCOUNT_PATTERN);
    const account = accountMatch?.[1];
    return account && account !== '0'
      ? `https://calendar.google.com/calendar/u/${account}`
      : 'https://calendar.google.com';
  }

  if (hostname === 'mail.google.com' || hostname === 'gmail.com' || hostname === 'www.gmail.com') {
    const accountMatch = parsed.pathname.match(GOOGLE_MAIL_ACCOUNT_PATTERN);
    const account = accountMatch?.[1];
    return account && account !== '0'
      ? `https://mail.google.com/mail/u/${account}`
      : 'https://mail.google.com';
  }

  if (hostname === 'drive.google.com') {
    const folderMatch = parsed.pathname.match(GOOGLE_DRIVE_FOLDER_PATTERN);
    if (folderMatch?.[1]) {
      return `https://drive.google.com/drive/folders/${folderMatch[1]}`;
    }
    const homeMatch = parsed.pathname.match(GOOGLE_DRIVE_HOME_PATTERN);
    if (homeMatch || parsed.pathname === '/') {
      const account = homeMatch?.[1];
      return account && account !== '0'
        ? `https://drive.google.com/drive/u/${account}`
        : 'https://drive.google.com';
    }
  }

  if (hostname === 'docs.google.com') {
    const match = parsed.pathname.match(GOOGLE_DOCS_PATTERN);
    if (match?.[1] && match[2]) {
      return `${origin}/${match[1]}/d/${match[2]}`;
    }
  }

  if (hostname === 'www.figma.com' || hostname === 'figma.com') {
    const match = parsed.pathname.match(FIGMA_PATTERN);
    if (match?.[1] && match[2]) {
      return `https://www.figma.com/${match[1]}/${match[2]}`;
    }
  }

  const normalizedWorkday = normalizeWorkdayUrl(hostname, parsed.pathname);
  if (normalizedWorkday) {
    return normalizedWorkday;
  }

  const cleanPath =
    parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, '') : parsed.pathname;

  const keptParams: Array<[string, string]> = [];
  for (const [key, value] of parsed.searchParams.entries()) {
    const lowerKey = key.toLowerCase();
    if (lowerKey.startsWith('utm_') || EPHEMERAL_QUERY_PARAMS.has(lowerKey)) {
      continue;
    }
    keptParams.push([key, value]);
  }
  keptParams.sort(([a], [b]) => a.localeCompare(b));

  const query =
    keptParams.length > 0
      ? `?${keptParams.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')}`
      : '';

  return `${origin}${cleanPath}${query}`;
}

export function normalizeUrl(rawUrl: string): string | null {
  if (normalizeCache.has(rawUrl)) {
    return normalizeCache.get(rawUrl) ?? null;
  }

  const result = computeNormalizedUrl(rawUrl);
  if (normalizeCache.size >= MAX_NORMALIZE_CACHE_SIZE) {
    const oldestKey = normalizeCache.keys().next().value;
    if (oldestKey !== undefined) {
      normalizeCache.delete(oldestKey);
    }
  }
  normalizeCache.set(rawUrl, result);
  return result;
}

export function isNoiseUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return true;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return true;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    NOISE_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.')
  ) {
    return true;
  }

  if (
    NOISE_PATH_PATTERN.test(parsed.pathname) ||
    WORKDAY_NOISE_PATH_PATTERN.test(parsed.pathname)
  ) {
    return true;
  }

  // Exclude search engine & code search result pages
  if (
    ((hostname === 'www.google.com' ||
      hostname.startsWith('www.google.') ||
      hostname === 'www.bing.com' ||
      hostname === 'github.com') &&
      parsed.pathname === '/search') ||
    (hostname === 'duckduckgo.com' && parsed.searchParams.has('q'))
  ) {
    return true;
  }

  return false;
}

export function getDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function formatRelativeTime(timestampMs: number, now: number = Date.now()): string {
  const diffMs = Math.max(0, now - timestampMs);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) {
    return `${Math.max(1, minutes)}m ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return `${days}d ago`;
  }
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}
