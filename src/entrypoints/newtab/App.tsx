import { useCallback, useRef, useState } from 'react';
import BookmarksCards from '../../components/BookmarksCards.tsx';
import { InsightsModal } from '../../components/InsightsModal.tsx';
import { ThemePicker } from '../../components/ThemePicker.tsx';
import { WhatsNewBar } from '../../components/WhatsNewBar.tsx';
import { WhatsNewPopover } from '../../components/WhatsNewPopover.tsx';
import { RECENT_WHATS_NEW, type WhatsNewAction } from '../../data/whats-new.ts';
import { cardClicked } from '../../helpers/card-handlers.ts';
import { switchToOpenTab } from '../../helpers/open-tabs.ts';
import { useBookmarkCards } from '../../hooks/useBookmarkCards.ts';
import { useBookmarkInsights } from '../../hooks/useBookmarkInsights.ts';
import { useFont } from '../../hooks/useFont.ts';
import { useOpenTabs } from '../../hooks/useOpenTabs.ts';
import { useTheme } from '../../hooks/useTheme.ts';
import { useWhatsNew } from '../../hooks/useWhatsNew.ts';

interface AppProps {
  version: string;
}

function App({ version }: AppProps) {
  const { cards } = useBookmarkCards();
  const openTabsByUrl = useOpenTabs();
  const { theme, setTheme } = useTheme();
  const { font, setFont } = useFont();
  const insightsState = useBookmarkInsights(cards);
  const { release, isBannerVisible, dismiss } = useWhatsNew();
  const [isThemePickerOpen, setIsThemePickerOpen] = useState(false);
  const [isInsightsOpen, setIsInsightsOpen] = useState(false);
  const footerRef = useRef<HTMLElement>(null);
  const helpPage =
    'https://github.com/rafa-borges/bookmarks-cards/blob/master/docs/getting-started.md';

  const handleWhatsNewAction = useCallback((action: WhatsNewAction) => {
    if (action.type === 'open-theme-picker') {
      setIsThemePickerOpen(true);
      footerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
    } else if (action.type === 'open-insights') {
      setIsInsightsOpen(true);
    }
  }, []);

  const unusedBookmarkIds =
    insightsState.hasHistoryPermission && insightsState.dimUnusedOnCards
      ? insightsState.insights.unusedBookmarkIds
      : undefined;

  return (
    <>
      {isBannerVisible && release && (
        <WhatsNewBar release={release} onDismiss={dismiss} onAction={handleWhatsNewAction} />
      )}
      <BookmarksCards
        cards={cards}
        onCardClick={cardClicked}
        unusedBookmarkIds={unusedBookmarkIds}
        openTabsByUrl={openTabsByUrl}
        onSwitchToTab={switchToOpenTab}
      />
      <footer
        ref={footerRef}
        className="mt-[6px] mb-[12px] flex items-center gap-[8px] text-[10px] leading-[15px] text-text-muted"
      >
        <ThemePicker
          currentTheme={theme}
          onSelectTheme={setTheme}
          currentFont={font}
          onSelectFont={setFont}
          isOpen={isThemePickerOpen}
          onOpenChange={setIsThemePickerOpen}
        />
        <InsightsModal
          cards={cards}
          insightsState={insightsState}
          isOpen={isInsightsOpen}
          onOpenChange={setIsInsightsOpen}
        />
        <span className="inline-flex items-center gap-[4px]">
          <WhatsNewPopover
            versionLabel={version}
            releases={RECENT_WHATS_NEW}
            onAction={handleWhatsNewAction}
          />
          <a
            className="no-underline"
            href={helpPage}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Getting started documentation"
          >
            ℹ️
          </a>
        </span>
      </footer>
    </>
  );
}

export default App;
