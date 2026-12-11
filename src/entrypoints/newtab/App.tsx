import BookmarksCards from '../../components/BookmarksCards.tsx';
import { cardClicked } from '../../helpers/card-handlers.ts';
import type { BookmarkCard } from '../../types/BookmarkCards.ts';

interface AppProps {
  version: string;
  cards: BookmarkCard[];
}

function App({ version, cards }: AppProps) {
  const helpPage =
    'https://github.com/rafa-borges/bookmarks-cards/blob/master/docs/getting-started.md';

  return (
    <>
      <BookmarksCards cards={cards} onCardClick={cardClicked} />
      <p className="mt-[3px] mb-[16px] text-[10px] leading-[15px] text-text-muted">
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
      </p>
    </>
  );
}

export default App;
