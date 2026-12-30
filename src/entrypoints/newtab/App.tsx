import { useCallback, useMemo, useRef, useState } from 'react';
import { BookmarkSearch } from '../../components/BookmarkSearch.tsx';
import BookmarksCards from '../../components/BookmarksCards.tsx';
import { InsightsModal } from '../../components/InsightsModal.tsx';
import {
  APPEARANCE_SECTION_ID,
  SettingsPanel,
  type SettingsSectionTab,
} from '../../components/SettingsPanel.tsx';
import { SpacesSwitcher } from '../../components/SpacesSwitcher.tsx';
import { CARDS_SECTION_ID, CardsSection } from '../../components/settings/CardsSection.tsx';
import {
  SPLIT_VIEW_SECTION_ID,
  SplitViewSection,
} from '../../components/settings/SplitViewSection.tsx';
import { WhatsNewBar } from '../../components/WhatsNewBar.tsx';
import { WhatsNewPopover } from '../../components/WhatsNewPopover.tsx';
import {
  LATEST_WHATS_NEW,
  RECENT_WHATS_NEW,
  type WhatsNewAction,
  type WhatsNewRelease,
} from '../../data/whats-new.ts';
import { buildBookmarkLookup, buildNormalizedUrlSet } from '../../helpers/bookmark-match.ts';
import { cardClicked } from '../../helpers/card-handlers.ts';
import { type OpenTabTarget, switchToOpenTab } from '../../helpers/open-tabs.ts';
import { insertTrendingCard } from '../../helpers/trending-content.ts';
import { useBookmarkCards } from '../../hooks/useBookmarkCards.ts';
import { useBookmarkInsights } from '../../hooks/useBookmarkInsights.ts';
import { useExtensionSettings } from '../../hooks/useExtensionSettings.ts';
import { useFont } from '../../hooks/useFont.ts';
import { useHistoryPermission } from '../../hooks/useHistoryPermission.ts';
import { useOpenTabs } from '../../hooks/useOpenTabs.ts';
import { useSpaceNavigation } from '../../hooks/useSpaceNavigation.ts';
import { useSplitView } from '../../hooks/useSplitView.ts';
import { useTheme } from '../../hooks/useTheme.ts';
import { useTrendingContent } from '../../hooks/useTrendingContent.ts';
import { useWhatsNew } from '../../hooks/useWhatsNew.ts';
import { usePlatform } from '../../platform/PlatformContext.tsx';
import type { OpenLinkOptions } from '../../platform/types.ts';
import type { BookmarkCard } from '../../types/BookmarkCards.ts';

interface AppProps {
  version: string;
  bannerRelease?: WhatsNewRelease | null;
}

function App({ version, bannerRelease = LATEST_WHATS_NEW }: AppProps) {
  const platform = usePlatform();
  const { settings, updateRecentlyClosed, updateTrendingContent, updateSearchPosition } =
    useExtensionSettings();
  const historyPermission = useHistoryPermission();
  const {
    spaces: bookmarkSpaces,
    cards: bookmarkCards,
    allCards: allBookmarkCards,
    isLoading: isBookmarksLoading,
  } = useBookmarkCards({
    recentlyClosed: settings.recentlyClosed,
  });
  const bookmarkLookup = useMemo(() => buildBookmarkLookup(allBookmarkCards), [allBookmarkCards]);
  const mainKeyLinksCard =
    bookmarkCards[0] && !bookmarkCards[0].isVirtual ? bookmarkCards[0] : null;
  const excludedTrendingUrls = useMemo(
    () => buildNormalizedUrlSet(mainKeyLinksCard ? [mainKeyLinksCard] : []),
    [mainKeyLinksCard],
  );
  const { trendingCard } = useTrendingContent({
    enabled: settings.trendingContent.enabled && !isBookmarksLoading,
    limit: settings.trendingContent.limit,
    hasHistoryPermission: historyPermission.hasHistoryPermission,
    bookmarkLookup,
    excludedNormalizedUrls: excludedTrendingUrls,
  });
  const spaces = useMemo(
    () => insertTrendingCard(bookmarkSpaces, trendingCard),
    [bookmarkSpaces, trendingCard],
  );
  const openTabsByUrl = useOpenTabs();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeSettingsSection, setActiveSettingsSection] = useState<string>(APPEARANCE_SECTION_ID);
  const [isInsightsOpen, setIsInsightsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const { activeSpace, slideDirection, selectSpace } = useSpaceNavigation(spaces, {
    disabled: isSettingsOpen || isInsightsOpen || isSearchOpen,
  });
  const { theme, setTheme } = useTheme(activeSpace);
  const { font, setFont } = useFont();
  const insightsState = useBookmarkInsights(bookmarkCards, allBookmarkCards, historyPermission, {
    active: isInsightsOpen,
  });
  const splitViewState = useSplitView();
  const { release, isBannerVisible, dismiss } = useWhatsNew(bannerRelease);
  const footerRef = useRef<HTMLElement>(null);
  const helpPage =
    'https://github.com/rafa-borges/bookmarks-cards/blob/master/docs/getting-started.md';

  const handleCardClick = useCallback(
    (card: BookmarkCard) => cardClicked(card, platform.tabs),
    [platform],
  );

  const handleSwitchToTab = useCallback(
    (target: OpenTabTarget, fallbackUrl: string, title?: string) =>
      switchToOpenTab(platform.tabs, target, fallbackUrl, title),
    [platform],
  );

  const handlePlainLinkClick = useCallback(
    (url: string, title: string): boolean => {
      if (!platform.tabs.interceptPlainLinkClicks) {
        return false;
      }
      void platform.tabs.openLink(url, { title });
      return true;
    },
    [platform],
  );

  const handleSearchOpenLink = useCallback(
    (url: string, options?: OpenLinkOptions) => platform.tabs.openLink(url, options),
    [platform],
  );

  const getFaviconUrl = useCallback(
    (pageUrl: string) => platform.favicons.getFaviconUrl(pageUrl),
    [platform],
  );

  const handleWhatsNewAction = useCallback((action: WhatsNewAction) => {
    if (action.type === 'open-theme-picker') {
      setActiveSettingsSection(APPEARANCE_SECTION_ID);
      setIsSettingsOpen(true);
      footerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
    } else if (action.type === 'open-insights') {
      setIsInsightsOpen(true);
    }
  }, []);

  const settingsSections = useMemo<readonly SettingsSectionTab[]>(
    () => [
      {
        id: CARDS_SECTION_ID,
        label: 'Cards',
        content: (
          <CardsSection
            recentlyClosed={settings.recentlyClosed}
            onUpdateRecentlyClosed={updateRecentlyClosed}
            trendingContent={settings.trendingContent}
            onUpdateTrendingContent={updateTrendingContent}
            hasHistoryPermission={historyPermission.hasHistoryPermission}
            onRequestHistoryPermission={historyPermission.requestHistoryPermission}
            onRevokeHistoryPermission={historyPermission.revokeHistoryPermission}
          />
        ),
      },
      {
        id: SPLIT_VIEW_SECTION_ID,
        label: 'Split View',
        badge:
          splitViewState.isSupported && splitViewState.pausedPairs.length > 0
            ? splitViewState.pausedPairs.length
            : undefined,
        content: (
          <SplitViewSection
            splitViewState={splitViewState}
            bookmarkLookup={bookmarkLookup}
            getFaviconUrl={getFaviconUrl}
          />
        ),
      },
    ],
    [
      bookmarkLookup,
      getFaviconUrl,
      historyPermission.hasHistoryPermission,
      historyPermission.requestHistoryPermission,
      historyPermission.revokeHistoryPermission,
      settings.recentlyClosed,
      settings.trendingContent,
      splitViewState,
      updateRecentlyClosed,
      updateTrendingContent,
    ],
  );

  const unusedBookmarkIds =
    insightsState.hasHistoryPermission && insightsState.dimUnusedOnCards
      ? insightsState.insights.unusedBookmarkIds
      : undefined;

  return (
    <>
      <main className="flex-1">
        {isBannerVisible && release && (
          <WhatsNewBar release={release} onDismiss={dismiss} onAction={handleWhatsNewAction} />
        )}
        <BookmarksCards
          cards={activeSpace.cards}
          keyLinksCard={mainKeyLinksCard}
          isSecondarySpace={!activeSpace.isMain}
          spaceId={activeSpace.id}
          spaceName={activeSpace.name}
          slideDirection={slideDirection}
          onCardClick={handleCardClick}
          unusedBookmarkIds={unusedBookmarkIds}
          openTabsByUrl={openTabsByUrl}
          onSwitchToTab={handleSwitchToTab}
          onOpenLink={handlePlainLinkClick}
          searchPosition={settings.searchPosition}
          searchSlot={
            <BookmarkSearch
              spaces={spaces}
              openTabsByUrl={openTabsByUrl}
              onSwitchToTab={handleSwitchToTab}
              onOpenLink={handleSearchOpenLink}
              onPlainLinkClick={handlePlainLinkClick}
              position={settings.searchPosition}
              isOpen={isSearchOpen}
              onOpenChange={setIsSearchOpen}
            />
          }
        />
      </main>
      <footer
        ref={footerRef}
        className="mt-auto flex flex-wrap items-center justify-between gap-[8px] pt-[6px] text-[10px] leading-[15px] text-text-muted"
      >
        <div className="flex items-center gap-[8px]">
          <SettingsPanel
            currentTheme={theme}
            onSelectTheme={setTheme}
            currentFont={font}
            onSelectFont={setFont}
            searchPosition={settings.searchPosition}
            onSelectSearchPosition={updateSearchPosition}
            activeSpaceName={activeSpace.name}
            isSecondarySpace={!activeSpace.isMain}
            isOpen={isSettingsOpen}
            onOpenChange={setIsSettingsOpen}
            sections={settingsSections}
            activeSectionId={activeSettingsSection}
            onActiveSectionChange={setActiveSettingsSection}
          />
          <InsightsModal
            cards={bookmarkCards}
            insightsState={insightsState}
            isOpen={isInsightsOpen}
            onOpenChange={setIsInsightsOpen}
          />
          <WhatsNewPopover
            versionLabel={version}
            releases={RECENT_WHATS_NEW}
            helpUrl={helpPage}
            onAction={handleWhatsNewAction}
          />
        </div>
        <SpacesSwitcher
          spaces={spaces}
          activeSpaceId={activeSpace.id}
          onSelectSpace={selectSpace}
        />
      </footer>
    </>
  );
}

export default App;
