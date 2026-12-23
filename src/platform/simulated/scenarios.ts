import { LATEST_WHATS_NEW, WHATS_NEW_STORAGE_KEY } from '../../data/whats-new.ts';
import type {
  BookmarkNode,
  ClosedTabRecord,
  HistoryItemRecord,
  OpenTabRecord,
  PausedSplitPairRecord,
  SplitViewSettingsRecord,
} from '../types.ts';

export type SimulatedScenarioId = 'full' | 'fresh' | 'cleanup' | 'spaces';

export interface SimulatedHistoryEntry extends HistoryItemRecord {
  readonly url: string;
  readonly title: string;
  readonly visitCount: number;
  readonly typedCount?: number;
  readonly lastVisitTime: number;
  readonly visitTimes: readonly number[];
}

export interface SimulatedScenarioSeed {
  readonly id: SimulatedScenarioId;
  readonly label: string;
  readonly description: string;
  readonly bookmarkTree: readonly BookmarkNode[];
  readonly openTabs: readonly OpenTabRecord[];
  readonly recentlyClosed: readonly ClosedTabRecord[];
  readonly history: readonly SimulatedHistoryEntry[];
  readonly hasHistoryPermission: boolean;
  readonly splitViewSupported: boolean;
  readonly splitViewSettings: SplitViewSettingsRecord;
  readonly pausedSplitPairs: readonly PausedSplitPairRecord[];
  readonly initialSyncStorage?: Readonly<Record<string, unknown>>;
}

export interface SimulatedScenarioMeta {
  readonly id: SimulatedScenarioId;
  readonly label: string;
  readonly description: string;
}

export const SIMULATED_SCENARIOS: readonly SimulatedScenarioMeta[] = [
  {
    id: 'full',
    label: 'Full Workspace',
    description:
      'Spaces, nested cards, open tabs, recently closed, trending content, insights, and a paused split view.',
  },
  {
    id: 'fresh',
    label: 'New User',
    description:
      'Minimal bookmark bar, What’s New banner visible, history permission not yet granted.',
  },
  {
    id: 'cleanup',
    label: 'Heavy Insights',
    description:
      'Many stale bookmarks (>30 days unvisited) and frequent unbookmarked history links for Insights testing.',
  },
  {
    id: 'spaces',
    label: 'Multi-Space',
    description: 'Multiple spaces including an empty [Sandbox] space for switcher and theme tests.',
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export function isSimulatedScenarioId(
  value: string | null | undefined,
): value is SimulatedScenarioId {
  return value === 'full' || value === 'fresh' || value === 'cleanup' || value === 'spaces';
}

function makeHistoryEntry(
  id: string,
  url: string,
  title: string,
  now: number,
  recentDaysAgo: readonly number[],
  extraOlderVisits = 0,
  typedCount = 0,
): SimulatedHistoryEntry {
  const visitTimes: number[] = [];
  for (const daysAgo of recentDaysAgo) {
    visitTimes.push(now - daysAgo * DAY_MS - HOUR_MS);
  }
  for (let index = 0; index < extraOlderVisits; index++) {
    visitTimes.push(now - (18 + index * 3) * DAY_MS);
  }
  visitTimes.sort((a, b) => b - a);
  const lastVisitTime = visitTimes[0] ?? now - DAY_MS;

  return {
    id,
    url,
    title,
    visitCount: visitTimes.length,
    typedCount,
    lastVisitTime,
    visitTimes,
  };
}

function buildFullScenario(now: number): SimulatedScenarioSeed {
  const oldDate = now - 75 * DAY_MS;
  const recentDate = now - 5 * DAY_MS;

  const bookmarkTree: BookmarkNode[] = [
    {
      id: '0',
      title: '',
      children: [
        {
          id: '1',
          parentId: '0',
          title: 'Bookmarks Bar',
          children: [
            {
              id: 'kl-gmail',
              parentId: '1',
              index: 0,
              title: 'Gmail',
              url: 'https://mail.google.com/mail/u/0/#inbox',
              dateAdded: oldDate,
            },
            {
              id: 'kl-cal',
              parentId: '1',
              index: 1,
              title: 'Calendar',
              url: 'https://calendar.google.com/calendar/u/0/r',
              dateAdded: oldDate,
            },
            {
              id: 'kl-gh',
              parentId: '1',
              index: 2,
              title: 'GitHub',
              url: 'https://github.com/rafa-borges/bookmarks-cards',
              dateAdded: oldDate,
            },
            {
              id: 'kl-linear',
              parentId: '1',
              index: 3,
              title: 'Linear',
              url: 'https://linear.app/acme/team/ENG/active',
              dateAdded: oldDate,
            },
            {
              id: 'kl-figma',
              parentId: '1',
              index: 4,
              title: 'Figma',
              url: 'https://www.figma.com/files/recent',
              dateAdded: oldDate,
            },
            {
              id: 'kl-drive',
              parentId: '1',
              index: 5,
              title: 'Drive',
              url: 'https://drive.google.com/drive/my-drive',
              dateAdded: oldDate,
            },
            {
              id: 'folder-eng',
              parentId: '1',
              index: 6,
              title: 'Engineering',
              children: [
                {
                  id: 'eng-prs',
                  parentId: 'folder-eng',
                  index: 0,
                  title: 'Open Pull Requests',
                  url: 'https://github.com/pulls',
                  dateAdded: oldDate,
                },
                {
                  id: 'eng-vercel',
                  parentId: 'folder-eng',
                  index: 1,
                  title: 'Vercel Deployments',
                  url: 'https://vercel.com/dashboard',
                  dateAdded: oldDate,
                },
                {
                  id: 'eng-mdn',
                  parentId: 'folder-eng',
                  index: 2,
                  title: 'MDN Web Docs',
                  url: 'https://developer.mozilla.org/en-US/',
                  dateAdded: oldDate,
                },
                {
                  id: 'eng-cf',
                  parentId: 'folder-eng',
                  index: 3,
                  title: 'Cloudflare Workers',
                  url: 'https://dash.cloudflare.com/',
                  dateAdded: oldDate,
                },
                {
                  id: 'eng-legacy',
                  parentId: 'folder-eng',
                  index: 4,
                  title: 'Legacy Jenkins CI',
                  url: 'https://jenkins.legacy.example.com/jobs',
                  dateAdded: oldDate,
                },
                {
                  id: 'folder-obs',
                  parentId: 'folder-eng',
                  index: 5,
                  title: 'Observability',
                  children: [
                    {
                      id: 'obs-dd',
                      parentId: 'folder-obs',
                      index: 0,
                      title: 'Datadog APM',
                      url: 'https://app.datadoghq.com/apm/home',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'obs-sentry',
                      parentId: 'folder-obs',
                      index: 1,
                      title: 'Sentry Issues',
                      url: 'https://sentry.io/issues/',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'obs-grafana',
                      parentId: 'folder-obs',
                      index: 2,
                      title: 'Grafana Dashboards',
                      url: 'https://grafana.com/dashboards',
                      dateAdded: oldDate,
                    },
                  ],
                },
              ],
            },
            {
              id: 'folder-design',
              parentId: '1',
              index: 7,
              title: 'Design & Product',
              children: [
                {
                  id: 'des-notion',
                  parentId: 'folder-design',
                  index: 0,
                  title: 'Product Roadmap',
                  url: 'https://www.notion.so/acme/roadmap',
                  dateAdded: oldDate,
                },
                {
                  id: 'des-jira',
                  parentId: 'folder-design',
                  index: 1,
                  title: 'Sprint Board',
                  url: 'https://acme.atlassian.net/jira/boards/4',
                  dateAdded: oldDate,
                },
                {
                  id: 'des-slack',
                  parentId: 'folder-design',
                  index: 2,
                  title: 'Team Slack',
                  url: 'https://app.slack.com/client/T01/C01',
                  dateAdded: oldDate,
                },
                {
                  id: 'des-docs',
                  parentId: 'folder-design',
                  index: 3,
                  title: 'Q4 Design Review',
                  url: 'https://docs.google.com/document/d/q4-review/edit',
                  dateAdded: recentDate,
                },
                {
                  id: 'folder-systems',
                  parentId: 'folder-design',
                  index: 4,
                  title: 'Design Systems',
                  children: [
                    {
                      id: 'sys-tokens',
                      parentId: 'folder-systems',
                      index: 0,
                      title: 'Color & Type Tokens',
                      url: 'https://tokens.design.example.com/',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'sys-icons',
                      parentId: 'folder-systems',
                      index: 1,
                      title: 'Icon Library',
                      url: 'https://icons.design.example.com/',
                      dateAdded: oldDate,
                    },
                  ],
                },
              ],
            },
            {
              id: 'folder-data',
              parentId: '1',
              index: 8,
              title: 'Analytics & Billing',
              children: [
                {
                  id: 'data-looker',
                  parentId: 'folder-data',
                  index: 0,
                  title: 'Looker KPIs',
                  url: 'https://acme.looker.com/dashboards/12',
                  dateAdded: oldDate,
                },
                {
                  id: 'data-stripe',
                  parentId: 'folder-data',
                  index: 1,
                  title: 'Stripe Dashboard',
                  url: 'https://dashboard.stripe.com/payments',
                  dateAdded: oldDate,
                },
                {
                  id: 'data-aws',
                  parentId: 'folder-data',
                  index: 2,
                  title: 'AWS Cost Explorer',
                  url: 'https://console.aws.amazon.com/cost-management',
                  dateAdded: oldDate,
                },
                {
                  id: 'data-old-kpi',
                  parentId: 'folder-data',
                  index: 3,
                  title: '2024 Q1 Funnel Sheet',
                  url: 'https://sheets.legacy.example.com/q1-2024',
                  dateAdded: oldDate,
                },
              ],
            },
            {
              id: 'space-personal',
              parentId: '1',
              index: 9,
              title: '[Personal]',
              children: [
                {
                  id: 'folder-reading',
                  parentId: 'space-personal',
                  index: 0,
                  title: 'Reading & News',
                  children: [
                    {
                      id: 'per-hn',
                      parentId: 'folder-reading',
                      index: 0,
                      title: 'Hacker News',
                      url: 'https://news.ycombinator.com/',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'per-wiki',
                      parentId: 'folder-reading',
                      index: 1,
                      title: 'Wikipedia',
                      url: 'https://en.wikipedia.org/wiki/Main_Page',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'per-reddit',
                      parentId: 'folder-reading',
                      index: 2,
                      title: 'r/webdev',
                      url: 'https://www.reddit.com/r/webdev/',
                      dateAdded: oldDate,
                    },
                  ],
                },
                {
                  id: 'folder-media',
                  parentId: 'space-personal',
                  index: 1,
                  title: 'Media',
                  children: [
                    {
                      id: 'per-yt',
                      parentId: 'folder-media',
                      index: 0,
                      title: 'YouTube',
                      url: 'https://www.youtube.com/',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'per-spot',
                      parentId: 'folder-media',
                      index: 1,
                      title: 'Spotify Web',
                      url: 'https://open.spotify.com/',
                      dateAdded: oldDate,
                    },
                  ],
                },
              ],
            },
            {
              id: 'space-archive',
              parentId: '1',
              index: 10,
              title: '[Archive]',
              children: [
                {
                  id: 'folder-2025',
                  parentId: 'space-archive',
                  index: 0,
                  title: '2025 Launches',
                  children: [
                    {
                      id: 'arc-v1',
                      parentId: 'folder-2025',
                      index: 0,
                      title: 'MV3 Migration Notes',
                      url: 'https://notes.archive.example.com/mv3',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'arc-post',
                      parentId: 'folder-2025',
                      index: 1,
                      title: 'Launch Retro',
                      url: 'https://notes.archive.example.com/retro-2025',
                      dateAdded: oldDate,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ];

  const openTabs: OpenTabRecord[] = [
    { id: 101, windowId: 1, title: 'Gmail', url: 'https://mail.google.com/mail/u/0/#inbox' },
    {
      id: 102,
      windowId: 1,
      title: 'Bookmarks Cards Repo',
      url: 'https://github.com/rafa-borges/bookmarks-cards',
    },
    {
      id: 103,
      windowId: 1,
      title: 'Linear Active Cycle',
      url: 'https://linear.app/acme/team/ENG/active',
    },
    { id: 104, windowId: 1, title: 'Vercel Deployments', url: 'https://vercel.com/dashboard' },
    { id: 105, windowId: 1, title: 'Product Roadmap', url: 'https://www.notion.so/acme/roadmap' },
  ];

  const recentlyClosed: ClosedTabRecord[] = [
    { id: 'rc-1', title: 'Pull Requests · GitHub', url: 'https://github.com/pulls' },
    { id: 'rc-2', title: 'Sentry — Production Issues', url: 'https://sentry.io/issues/' },
    {
      id: 'rc-3',
      title: 'Tailwind CSS v4 Theme Variables',
      url: 'https://tailwindcss.com/docs/theme',
    },
    { id: 'rc-4', title: 'Vitest Testing Guide', url: 'https://vitest.dev/guide/' },
    { id: 'rc-5', title: 'Datadog APM Services', url: 'https://app.datadoghq.com/apm/home' },
    {
      id: 'rc-6',
      title: 'Stack Overflow — React Portals',
      url: 'https://stackoverflow.com/questions/react-portals',
    },
  ];

  const history: SimulatedHistoryEntry[] = [
    // Frequently visited bookmarked links (powers Trending Content + marks bookmarks as active)
    makeHistoryEntry(
      'h1',
      'https://github.com/pulls',
      'Open Pull Requests · GitHub',
      now,
      [0, 0, 1, 1, 2, 3, 4, 6, 8],
      10,
      4,
    ),
    makeHistoryEntry(
      'h2',
      'https://www.notion.so/acme/roadmap',
      'Product Roadmap — Notion',
      now,
      [0, 1, 2, 3, 5, 7, 9],
      8,
      2,
    ),
    makeHistoryEntry(
      'h3',
      'https://vercel.com/dashboard',
      'Dashboard — Vercel',
      now,
      [0, 1, 2, 4, 6, 8],
      6,
      1,
    ),
    makeHistoryEntry(
      'h4',
      'https://app.datadoghq.com/apm/home',
      'APM Home | Datadog',
      now,
      [1, 2, 3, 5, 7],
      5,
      1,
    ),
    makeHistoryEntry(
      'h5',
      'https://developer.mozilla.org/en-US/',
      'MDN Web Docs',
      now,
      [0, 2, 4, 7],
      6,
    ),
    makeHistoryEntry(
      'h6',
      'https://acme.looker.com/dashboards/12',
      'Looker KPIs',
      now,
      [1, 4, 8],
      4,
    ),
    makeHistoryEntry(
      'h7',
      'https://dashboard.stripe.com/payments',
      'Stripe Payments',
      now,
      [2, 5],
      3,
    ),
    makeHistoryEntry(
      'h8',
      'https://acme.atlassian.net/jira/boards/4',
      'Sprint Board - Jira',
      now,
      [0, 3, 6],
      4,
    ),
    makeHistoryEntry('h9', 'https://app.slack.com/client/T01/C01', 'Slack', now, [0, 1, 2], 5),
    makeHistoryEntry('h10', 'https://sentry.io/issues/', 'Sentry Issues', now, [1, 3, 6], 4),
    makeHistoryEntry(
      'h11',
      'https://mail.google.com/mail/u/0/#inbox',
      'Inbox - Gmail',
      now,
      [0, 0, 1, 2, 3, 4],
      12,
    ),
    makeHistoryEntry(
      'h12',
      'https://calendar.google.com/calendar/u/0/r',
      'Google Calendar',
      now,
      [0, 1, 2, 4],
      8,
    ),
    makeHistoryEntry(
      'h13',
      'https://github.com/rafa-borges/bookmarks-cards',
      'rafa-borges/bookmarks-cards',
      now,
      [0, 0, 1, 2, 3],
      10,
    ),
    makeHistoryEntry(
      'h14',
      'https://linear.app/acme/team/ENG/active',
      'Linear ENG',
      now,
      [0, 1, 3],
      7,
    ),
    makeHistoryEntry('h15', 'https://www.figma.com/files/recent', 'Figma', now, [1, 4], 5),
    makeHistoryEntry(
      'h16',
      'https://drive.google.com/drive/my-drive',
      'Google Drive',
      now,
      [2, 5],
      4,
    ),
    makeHistoryEntry('h17', 'https://dash.cloudflare.com/', 'Cloudflare Dashboard', now, [3, 9], 2),
    makeHistoryEntry('h18', 'https://grafana.com/dashboards', 'Grafana', now, [4], 2),
    makeHistoryEntry(
      'h19',
      'https://console.aws.amazon.com/cost-management',
      'AWS Cost Explorer',
      now,
      [6],
      2,
    ),
    // Frequently visited UNBOOKMARKED links (powers Trending Content + Insights "Add" suggestions!)
    makeHistoryEntry(
      'h-add-1',
      'https://tailwindcss.com/docs/theme',
      'Theme variables - Tailwind CSS',
      now,
      [0, 0, 1, 2, 3, 5, 7, 8],
      6,
      3,
    ),
    makeHistoryEntry(
      'h-add-2',
      'https://vitest.dev/guide/',
      'Getting Started | Vitest',
      now,
      [0, 1, 2, 4, 6, 9],
      5,
      2,
    ),
    makeHistoryEntry(
      'h-add-3',
      'https://stackoverflow.com/questions/react-portals',
      'Stack Overflow',
      now,
      [0, 1, 3, 5, 8],
      7,
      1,
    ),
    makeHistoryEntry(
      'h-add-4',
      'https://wxt.dev/guide/essentials/config/manifest.html',
      'WXT Manifest Guide',
      now,
      [1, 2, 4, 6],
      4,
      2,
    ),
    makeHistoryEntry(
      'h-add-5',
      'https://react.dev/reference/react',
      'React Reference Overview',
      now,
      [0, 2, 5, 8],
      5,
      1,
    ),
  ];

  const pausedSplitPairs: PausedSplitPairRecord[] = [
    {
      id: '102:103',
      windowId: 1,
      leftTabId: 102,
      rightTabId: 103,
      leftTitle: 'Bookmarks Cards Repo',
      rightTitle: 'Linear Active Cycle',
      leftUrl: 'https://github.com/rafa-borges/bookmarks-cards',
      rightUrl: 'https://linear.app/acme/team/ENG/active',
      pausedAt: now - 15 * 60 * 1000,
    },
  ];

  return {
    id: 'full',
    label: 'Full Workspace',
    description: SIMULATED_SCENARIOS[0]?.description ?? '',
    bookmarkTree,
    openTabs,
    recentlyClosed,
    history,
    hasHistoryPermission: true,
    splitViewSupported: true,
    splitViewSettings: { enabled: true },
    pausedSplitPairs,
    initialSyncStorage: LATEST_WHATS_NEW
      ? { [WHATS_NEW_STORAGE_KEY]: LATEST_WHATS_NEW.version }
      : undefined,
  };
}

function buildFreshScenario(now: number): SimulatedScenarioSeed {
  const recentDate = now - 2 * DAY_MS;

  const bookmarkTree: BookmarkNode[] = [
    {
      id: '0',
      title: '',
      children: [
        {
          id: '1',
          parentId: '0',
          title: 'Bookmarks Bar',
          children: [
            {
              id: 'fr-gmail',
              parentId: '1',
              index: 0,
              title: 'Gmail',
              url: 'https://mail.google.com/',
              dateAdded: recentDate,
            },
            {
              id: 'fr-cal',
              parentId: '1',
              index: 1,
              title: 'Calendar',
              url: 'https://calendar.google.com/',
              dateAdded: recentDate,
            },
            {
              id: 'fr-gh',
              parentId: '1',
              index: 2,
              title: 'GitHub',
              url: 'https://github.com/',
              dateAdded: recentDate,
            },
            {
              id: 'fr-start',
              parentId: '1',
              index: 3,
              title: 'Getting Started',
              children: [
                {
                  id: 'fr-mdn',
                  parentId: 'fr-start',
                  index: 0,
                  title: 'MDN Web Docs',
                  url: 'https://developer.mozilla.org/',
                  dateAdded: recentDate,
                },
                {
                  id: 'fr-wiki',
                  parentId: 'fr-start',
                  index: 1,
                  title: 'Wikipedia',
                  url: 'https://en.wikipedia.org/',
                  dateAdded: recentDate,
                },
                {
                  id: 'fr-hn',
                  parentId: 'fr-start',
                  index: 2,
                  title: 'Hacker News',
                  url: 'https://news.ycombinator.com/',
                  dateAdded: recentDate,
                },
              ],
            },
          ],
        },
      ],
    },
  ];

  const history: SimulatedHistoryEntry[] = [
    makeHistoryEntry(
      'fr-h1',
      'https://tailwindcss.com/docs',
      'Tailwind CSS Docs',
      now,
      [0, 1, 2, 3, 4],
      4,
      2,
    ),
    makeHistoryEntry('fr-h2', 'https://react.dev/', 'React', now, [0, 1, 3, 5, 6], 3, 1),
  ];

  return {
    id: 'fresh',
    label: 'New User',
    description: SIMULATED_SCENARIOS[1]?.description ?? '',
    bookmarkTree,
    openTabs: [{ id: 201, windowId: 1, title: 'Gmail', url: 'https://mail.google.com/' }],
    recentlyClosed: [{ id: 'fr-rc1', title: 'Wikipedia', url: 'https://en.wikipedia.org/' }],
    history,
    hasHistoryPermission: false,
    splitViewSupported: true,
    splitViewSettings: { enabled: false },
    pausedSplitPairs: [],
  };
}

function buildCleanupScenario(now: number): SimulatedScenarioSeed {
  const staleDate = now - 120 * DAY_MS;

  const bookmarkTree: BookmarkNode[] = [
    {
      id: '0',
      title: '',
      children: [
        {
          id: '1',
          parentId: '0',
          title: 'Bookmarks Bar',
          children: [
            {
              id: 'cl-mail',
              parentId: '1',
              index: 0,
              title: 'Gmail',
              url: 'https://mail.google.com/',
              dateAdded: staleDate,
            },
            {
              id: 'cl-gh',
              parentId: '1',
              index: 1,
              title: 'GitHub',
              url: 'https://github.com/',
              dateAdded: staleDate,
            },
            {
              id: 'cl-old-portal',
              parentId: '1',
              index: 2,
              title: 'Old Intranet',
              url: 'https://intranet.old.example.com/',
              dateAdded: staleDate,
            },
            {
              id: 'cl-work',
              parentId: '1',
              index: 3,
              title: 'Daily Work',
              children: [
                {
                  id: 'cl-linear',
                  parentId: 'cl-work',
                  index: 0,
                  title: 'Linear',
                  url: 'https://linear.app/',
                  dateAdded: staleDate,
                },
                {
                  id: 'cl-stale-1',
                  parentId: 'cl-work',
                  index: 1,
                  title: 'Deprecated Wiki',
                  url: 'https://wiki.deprecated.example.com/',
                  dateAdded: staleDate,
                },
                {
                  id: 'cl-stale-2',
                  parentId: 'cl-work',
                  index: 2,
                  title: '2023 OKR Tracker',
                  url: 'https://okr-2023.example.com/',
                  dateAdded: staleDate,
                },
                {
                  id: 'cl-stale-3',
                  parentId: 'cl-work',
                  index: 3,
                  title: 'Legacy Build Server',
                  url: 'https://ci-v1.example.com/',
                  dateAdded: staleDate,
                },
              ],
            },
            {
              id: 'cl-refs',
              parentId: '1',
              index: 4,
              title: 'Saved References',
              children: [
                {
                  id: 'cl-mdn',
                  parentId: 'cl-refs',
                  index: 0,
                  title: 'MDN Web Docs',
                  url: 'https://developer.mozilla.org/',
                  dateAdded: staleDate,
                },
                {
                  id: 'cl-stale-4',
                  parentId: 'cl-refs',
                  index: 1,
                  title: 'Old Conference Schedule',
                  url: 'https://conf2023.example.com/schedule',
                  dateAdded: staleDate,
                },
                {
                  id: 'cl-stale-5',
                  parentId: 'cl-refs',
                  index: 2,
                  title: 'Archived RFC #14',
                  url: 'https://rfc-archive.example.com/14',
                  dateAdded: staleDate,
                },
                {
                  id: 'cl-stale-6',
                  parentId: 'cl-refs',
                  index: 3,
                  title: 'Unused Vendor Portal',
                  url: 'https://vendor-portal.example.com/login',
                  dateAdded: staleDate,
                },
              ],
            },
          ],
        },
      ],
    },
  ];

  const history: SimulatedHistoryEntry[] = [
    makeHistoryEntry('cl-h1', 'https://mail.google.com/', 'Gmail', now, [0, 1, 2, 3], 6),
    makeHistoryEntry('cl-h2', 'https://github.com/', 'GitHub', now, [0, 1, 2], 8),
    makeHistoryEntry('cl-h3', 'https://linear.app/', 'Linear', now, [0, 2, 4], 5),
    makeHistoryEntry('cl-h4', 'https://developer.mozilla.org/', 'MDN Web Docs', now, [1, 5], 3),
    // Unbookmarked high-frequency candidates
    makeHistoryEntry(
      'cl-add-1',
      'https://vercel.com/dashboard',
      'Vercel Dashboard',
      now,
      [0, 0, 1, 2, 3, 5, 7],
      8,
      4,
    ),
    makeHistoryEntry(
      'cl-add-2',
      'https://app.datadoghq.com/apm/home',
      'Datadog APM',
      now,
      [0, 1, 2, 4, 6, 8],
      6,
      2,
    ),
    makeHistoryEntry(
      'cl-add-3',
      'https://sentry.io/issues/',
      'Sentry Issues',
      now,
      [0, 1, 3, 5, 7],
      5,
      2,
    ),
    makeHistoryEntry(
      'cl-add-4',
      'https://dashboard.stripe.com/payments',
      'Stripe Payments',
      now,
      [1, 2, 4, 6, 9],
      5,
      1,
    ),
    makeHistoryEntry(
      'cl-add-5',
      'https://www.figma.com/files/recent',
      'Figma Workspace',
      now,
      [0, 2, 4, 7],
      4,
      2,
    ),
    makeHistoryEntry(
      'cl-add-6',
      'https://dash.cloudflare.com/',
      'Cloudflare Dashboard',
      now,
      [1, 3, 6],
      4,
      1,
    ),
    makeHistoryEntry(
      'cl-add-7',
      'https://vitest.dev/guide/',
      'Vitest Guide',
      now,
      [0, 1, 4, 8],
      3,
      1,
    ),
  ];

  return {
    id: 'cleanup',
    label: 'Heavy Insights',
    description: SIMULATED_SCENARIOS[2]?.description ?? '',
    bookmarkTree,
    openTabs: [
      { id: 301, windowId: 1, title: 'GitHub', url: 'https://github.com/' },
      { id: 302, windowId: 1, title: 'Linear', url: 'https://linear.app/' },
    ],
    recentlyClosed: [
      { id: 'cl-rc1', title: 'Vercel Dashboard', url: 'https://vercel.com/dashboard' },
      { id: 'cl-rc2', title: 'Sentry Issues', url: 'https://sentry.io/issues/' },
    ],
    history,
    hasHistoryPermission: true,
    splitViewSupported: false,
    splitViewSettings: { enabled: false },
    pausedSplitPairs: [],
    initialSyncStorage: LATEST_WHATS_NEW
      ? { [WHATS_NEW_STORAGE_KEY]: LATEST_WHATS_NEW.version }
      : undefined,
  };
}

function buildSpacesScenario(now: number): SimulatedScenarioSeed {
  const oldDate = now - 40 * DAY_MS;

  const bookmarkTree: BookmarkNode[] = [
    {
      id: '0',
      title: '',
      children: [
        {
          id: '1',
          parentId: '0',
          title: 'Bookmarks Bar',
          children: [
            {
              id: 'sp-mail',
              parentId: '1',
              index: 0,
              title: 'Gmail',
              url: 'https://mail.google.com/',
              dateAdded: oldDate,
            },
            {
              id: 'sp-cal',
              parentId: '1',
              index: 1,
              title: 'Calendar',
              url: 'https://calendar.google.com/',
              dateAdded: oldDate,
            },
            {
              id: 'sp-gh',
              parentId: '1',
              index: 2,
              title: 'GitHub',
              url: 'https://github.com/',
              dateAdded: oldDate,
            },
            {
              id: 'sp-core',
              parentId: '1',
              index: 3,
              title: 'Core Tools',
              children: [
                {
                  id: 'sp-notion',
                  parentId: 'sp-core',
                  index: 0,
                  title: 'Notion',
                  url: 'https://www.notion.so/',
                  dateAdded: oldDate,
                },
                {
                  id: 'sp-slack',
                  parentId: 'sp-core',
                  index: 1,
                  title: 'Slack',
                  url: 'https://app.slack.com/',
                  dateAdded: oldDate,
                },
              ],
            },
            {
              id: 'space-work',
              parentId: '1',
              index: 4,
              title: '[Work]',
              children: [
                {
                  id: 'sp-w-eng',
                  parentId: 'space-work',
                  index: 0,
                  title: 'Platform',
                  children: [
                    {
                      id: 'sp-w-dd',
                      parentId: 'sp-w-eng',
                      index: 0,
                      title: 'Datadog',
                      url: 'https://app.datadoghq.com/',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'sp-w-aws',
                      parentId: 'sp-w-eng',
                      index: 1,
                      title: 'AWS Console',
                      url: 'https://console.aws.amazon.com/',
                      dateAdded: oldDate,
                    },
                  ],
                },
                {
                  id: 'sp-w-pm',
                  parentId: 'space-work',
                  index: 1,
                  title: 'Planning',
                  children: [
                    {
                      id: 'sp-w-lin',
                      parentId: 'sp-w-pm',
                      index: 0,
                      title: 'Linear',
                      url: 'https://linear.app/',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'sp-w-fig',
                      parentId: 'sp-w-pm',
                      index: 1,
                      title: 'Figma',
                      url: 'https://www.figma.com/',
                      dateAdded: oldDate,
                    },
                  ],
                },
              ],
            },
            {
              id: 'space-research',
              parentId: '1',
              index: 5,
              title: '[Research]',
              children: [
                {
                  id: 'sp-r-docs',
                  parentId: 'space-research',
                  index: 0,
                  title: 'References',
                  children: [
                    {
                      id: 'sp-r-mdn',
                      parentId: 'sp-r-docs',
                      index: 0,
                      title: 'MDN Web Docs',
                      url: 'https://developer.mozilla.org/',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'sp-r-so',
                      parentId: 'sp-r-docs',
                      index: 1,
                      title: 'Stack Overflow',
                      url: 'https://stackoverflow.com/',
                      dateAdded: oldDate,
                    },
                    {
                      id: 'sp-r-hn',
                      parentId: 'sp-r-docs',
                      index: 2,
                      title: 'Hacker News',
                      url: 'https://news.ycombinator.com/',
                      dateAdded: oldDate,
                    },
                  ],
                },
              ],
            },
            {
              id: 'space-sandbox',
              parentId: '1',
              index: 6,
              title: '[Sandbox]',
              children: [],
            },
          ],
        },
      ],
    },
  ];

  return {
    id: 'spaces',
    label: 'Multi-Space',
    description: SIMULATED_SCENARIOS[3]?.description ?? '',
    bookmarkTree,
    openTabs: [{ id: 401, windowId: 1, title: 'Linear', url: 'https://linear.app/' }],
    recentlyClosed: [],
    history: [
      makeHistoryEntry('sp-h1', 'https://linear.app/', 'Linear', now, [0, 1, 2, 3], 4),
      makeHistoryEntry(
        'sp-h2',
        'https://developer.mozilla.org/',
        'MDN Web Docs',
        now,
        [0, 2, 5],
        3,
      ),
    ],
    hasHistoryPermission: true,
    splitViewSupported: true,
    splitViewSettings: { enabled: false },
    pausedSplitPairs: [],
    initialSyncStorage: LATEST_WHATS_NEW
      ? { [WHATS_NEW_STORAGE_KEY]: LATEST_WHATS_NEW.version }
      : undefined,
  };
}

export function getSimulatedScenarioSeed(
  scenarioId: SimulatedScenarioId,
  now: number = Date.now(),
): SimulatedScenarioSeed {
  switch (scenarioId) {
    case 'fresh':
      return buildFreshScenario(now);
    case 'cleanup':
      return buildCleanupScenario(now);
    case 'spaces':
      return buildSpacesScenario(now);
    default:
      return buildFullScenario(now);
  }
}
