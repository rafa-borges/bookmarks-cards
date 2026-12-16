import type { BookmarkSpace } from '../types/BookmarkCards.ts';

export interface SearchableBookmark {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly icon: string;
  readonly cardId: string;
  readonly cardName: string;
  readonly spaceId: string;
  readonly spaceName: string;
  readonly isMainSpace: boolean;
}

export interface BookmarkSearchResult {
  readonly results: SearchableBookmark[];
  readonly totalMatches: number;
}

interface RankedMatch {
  readonly entry: SearchableBookmark;
  readonly rank: number;
  readonly originalIndex: number;
}

export function buildSearchIndex(spaces: readonly BookmarkSpace[]): SearchableBookmark[] {
  const index: SearchableBookmark[] = [];

  for (const space of spaces) {
    for (const card of space.cards) {
      if (card.isVirtual) {
        continue;
      }

      for (const item of card.items) {
        index.push({
          id: item.id,
          name: item.name,
          url: item.url,
          icon: item.icon,
          cardId: card.id,
          cardName: card.name,
          spaceId: space.id,
          spaceName: space.name,
          isMainSpace: space.isMain,
        });
      }
    }
  }

  return index;
}

function getMatchRank(
  entry: SearchableBookmark,
  compactQuery: string,
  tokens: readonly string[],
): number | null {
  const nameLower = entry.name.toLowerCase();
  const cardNameLower = entry.cardName.toLowerCase();
  const spaceNameLower = entry.isMainSpace ? '' : entry.spaceName.toLowerCase();
  const urlLower = entry.url.toLowerCase();

  let allTokensInName = true;
  let allTokensInLabels = true;
  let anyTokenInGroupOrSpace = false;

  for (const token of tokens) {
    const inName = nameLower.includes(token);
    const inGroupOrSpace =
      cardNameLower.includes(token) || (spaceNameLower !== '' && spaceNameLower.includes(token));
    const inUrl = urlLower.includes(token);

    if (!inName && !inGroupOrSpace && !inUrl) {
      return null;
    }

    if (!inName) {
      allTokensInName = false;
    }
    if (!inName && !inGroupOrSpace) {
      allTokensInLabels = false;
    }
    if (inGroupOrSpace) {
      anyTokenInGroupOrSpace = true;
    }
  }

  if (nameLower.startsWith(compactQuery)) {
    return 0;
  }

  if (nameLower.includes(compactQuery)) {
    return 1;
  }

  if (allTokensInName) {
    return 2;
  }

  if (allTokensInLabels && anyTokenInGroupOrSpace) {
    return 3;
  }

  if (anyTokenInGroupOrSpace) {
    return 4;
  }

  return 5;
}

export function searchBookmarks(
  index: readonly SearchableBookmark[],
  query: string,
  maxResults = 15,
): BookmarkSearchResult {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return { results: [], totalMatches: 0 };
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return { results: [], totalMatches: 0 };
  }

  const compactQuery = tokens.join(' ');
  const matches: RankedMatch[] = [];

  for (let i = 0; i < index.length; i++) {
    const entry = index[i];
    if (!entry) {
      continue;
    }

    const rank = getMatchRank(entry, compactQuery, tokens);
    if (rank !== null) {
      matches.push({ entry, rank, originalIndex: i });
    }
  }

  matches.sort((a, b) => {
    if (a.rank !== b.rank) {
      return a.rank - b.rank;
    }
    if (a.entry.isMainSpace !== b.entry.isMainSpace) {
      return a.entry.isMainSpace ? -1 : 1;
    }
    return a.originalIndex - b.originalIndex;
  });

  const limit = Math.max(0, maxResults);
  return {
    results: matches.slice(0, limit).map((match) => match.entry),
    totalMatches: matches.length,
  };
}
