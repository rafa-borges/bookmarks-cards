import { useCallback, useRef, useState } from 'react';
import BookmarksCards from '../../components/BookmarksCards.tsx';
import { ThemePicker } from '../../components/ThemePicker.tsx';
import { WhatsNewBar } from '../../components/WhatsNewBar.tsx';
import { WhatsNewPopover } from '../../components/WhatsNewPopover.tsx';
import type { WhatsNewAction } from '../../data/whats-new.ts';
import { cardClicked } from '../../helpers/card-handlers.ts';
import { useBookmarkCards } from '../../hooks/useBookmarkCards.ts';
import { useFont } from '../../hooks/useFont.ts';
import { useTheme } from '../../hooks/useTheme.ts';
import { useWhatsNew } from '../../hooks/useWhatsNew.ts';

interface AppProps {
  version: string;
}

function App({ version }: AppProps) {
  const { cards } = useBookmarkCards();
  const { theme, setTheme } = useTheme();
  const { font, setFont } = useFont();
  const { release, isBannerVisible, dismiss } = useWhatsNew();
  const [isThemePickerOpen, setIsThemePickerOpen] = useState(false);
  const footerRef = useRef<HTMLElement>(null);
  const helpPage =
    'https://github.com/rafa-borges/bookmarks-cards/blob/master/docs/getting-started.md';

  const handleWhatsNewAction = useCallback((action: WhatsNewAction) => {
    if (action.type === 'open-theme-picker') {
      setIsThemePickerOpen(true);
      footerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
    }
  }, []);

  return (
    <>
      {isBannerVisible && release && (
        <WhatsNewBar release={release} onDismiss={dismiss} onAction={handleWhatsNewAction} />
      )}
      <BookmarksCards cards={cards} onCardClick={cardClicked} />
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
        <span className="inline-flex items-center gap-[4px]">
          <WhatsNewPopover
            versionLabel={version}
            release={release}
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
