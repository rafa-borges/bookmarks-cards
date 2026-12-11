import BookmarksCards from '../../components/BookmarksCards.tsx';
import { ThemePicker } from '../../components/ThemePicker.tsx';
import { cardClicked } from '../../helpers/card-handlers.ts';
import { useBookmarkCards } from '../../hooks/useBookmarkCards.ts';
import { useFont } from '../../hooks/useFont.ts';
import { useTheme } from '../../hooks/useTheme.ts';

interface AppProps {
  version: string;
}

function App({ version }: AppProps) {
  const { cards } = useBookmarkCards();
  const { theme, setTheme } = useTheme();
  const { font, setFont } = useFont();
  const helpPage =
    'https://github.com/rafa-borges/bookmarks-cards/blob/master/docs/getting-started.md';

  return (
    <>
      <BookmarksCards cards={cards} onCardClick={cardClicked} />
      <footer className="mt-[6px] mb-[12px] flex items-center gap-[8px] text-[10px] leading-[15px] text-text-muted">
        <ThemePicker
          currentTheme={theme}
          onSelectTheme={setTheme}
          currentFont={font}
          onSelectFont={setFont}
        />
        <span>
          {version}
          &nbsp;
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
