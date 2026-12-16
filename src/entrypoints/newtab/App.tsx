import { useCallback, useRef, useState } from 'react';
import { BookmarkSearch } from '../../components/BookmarkSearch.tsx';
import BookmarksCards from '../../components/BookmarksCards.tsx';
import { InsightsModal } from '../../components/InsightsModal.tsx';
import { SettingsPanel } from '../../components/SettingsPanel.tsx';
import { SpacesSwitcher } from '../../components/SpacesSwitcher.tsx';
import { SplitViewPopover } from '../../components/SplitViewPopover.tsx';
import { WhatsNewBar } from '../../components/WhatsNewBar.tsx';
import { WhatsNewPopover } from '../../components/WhatsNewPopover.tsx';
import { RECENT_WHATS_NEW, type WhatsNewAction } from '../../data/whats-new.ts';
import { cardClicked } from '../../helpers/card-handlers.ts';
import { switchToOpenTab } from '../../helpers/open-tabs.ts';
import { useBookmarkCards } from '../../hooks/useBookmarkCards.ts';
import { useBookmarkInsights } from '../../hooks/useBookmarkInsights.ts';
import { useFont } from '../../hooks/useFont.ts';
import { useOpenTabs } from '../../hooks/useOpenTabs.ts';
import { useSpaceNavigation } from '../../hooks/useSpaceNavigation.ts';
import { useSplitView } from '../../hooks/useSplitView.ts';
import { useTheme } from '../../hooks/useTheme.ts';
import { useWhatsNew } from '../../hooks/useWhatsNew.ts';

interface AppProps {
  version: string;
}

function App({ version }: AppProps) {
  const { spaces, cards, allCards } = useBookmarkCards();
  const openTabsByUrl = useOpenTabs();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isInsightsOpen, setIsInsightsOpen] = useState(false);
  const [isSplitViewOpen, setIsSplitViewOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const { activeSpace, slideDirection, selectSpace } = useSpaceNavigation(spaces, {
    disabled: isSettingsOpen || isInsightsOpen || isSplitViewOpen || isSearchOpen,
  });
  const { theme, isSpaceOverride, setTheme, resetSpaceTheme } = useTheme(activeSpace);
  const { font, setFont } = useFont();
  const insightsState = useBookmarkInsights(cards, allCards);
  const splitViewState = useSplitView();
  const { release, isBannerVisible, dismiss } = useWhatsNew();
  const footerRef = useRef<HTMLElement>(null);
  const helpPage =
    'https://github.com/rafa-borges/bookmarks-cards/blob/master/docs/getting-started.md';

  const handleWhatsNewAction = useCallback((action: WhatsNewAction) => {
    if (action.type === 'open-theme-picker') {
      setIsSettingsOpen(true);
      footerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
    } else if (action.type === 'open-insights') {
      setIsInsightsOpen(true);
    }
  }, []);

  const unusedBookmarkIds =
    insightsState.hasHistoryPermission && insightsState.dimUnusedOnCards
      ? insightsState.insights.unusedBookmarkIds
      : undefined;

  const mainKeyLinksCard = cards[0] ?? null;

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
          onCardClick={cardClicked}
          unusedBookmarkIds={unusedBookmarkIds}
          openTabsByUrl={openTabsByUrl}
          onSwitchToTab={switchToOpenTab}
          searchSlot={
            <BookmarkSearch
              spaces={spaces}
              openTabsByUrl={openTabsByUrl}
              onSwitchToTab={switchToOpenTab}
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
            activeSpaceName={activeSpace.name}
            isSecondarySpace={!activeSpace.isMain}
            isSpaceThemeOverride={isSpaceOverride}
            onResetSpaceTheme={resetSpaceTheme}
            hasSecondarySpaces={spaces.length > 1}
            isOpen={isSettingsOpen}
            onOpenChange={setIsSettingsOpen}
          />
          <InsightsModal
            cards={cards}
            insightsState={insightsState}
            isOpen={isInsightsOpen}
            onOpenChange={setIsInsightsOpen}
          />
          <SplitViewPopover
            splitViewState={splitViewState}
            bookmarkCards={allCards}
            isOpen={isSplitViewOpen}
            onOpenChange={setIsSplitViewOpen}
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
