import { useCallback, useEffect } from 'react';
import { useAppServices } from '../services/app-services-context';
import { usePagedBooks, type BookList } from './use-paged-books';

export interface BookPicker {
  readonly shelf: BookList;
  readonly results: BookList | undefined;
  readonly search: (query: string) => Promise<void>;
  readonly loadMoreResults: () => Promise<void>;
  readonly loadMoreShelf: () => Promise<void>;
  readonly retryShelf: () => void;
}

export function useBookPicker(): BookPicker {
  const { books, library } = useAppServices().reading;
  const shelf = usePagedBooks();
  const results = usePagedBooks();
  const loadShelf = shelf.load;

  const retryShelf = useCallback(() => {
    void loadShelf((offset) => library.readingShelf(offset));
  }, [loadShelf, library]);

  useEffect(retryShelf, [retryShelf]);

  const loadResults = results.load;
  const search = useCallback(
    (query: string) => loadResults((offset) => books.search(query, offset)),
    [loadResults, books],
  );

  return {
    shelf: shelf.list ?? { status: 'loading' },
    results: results.list,
    search,
    loadMoreResults: results.loadMore,
    loadMoreShelf: shelf.loadMore,
    retryShelf,
  };
}
