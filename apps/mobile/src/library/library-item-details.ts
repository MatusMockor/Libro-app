import { fill, formatDate } from '../profile/text-format';
import type { LibraryItem, Shelf } from './library-shelves';

type ShelfDetail = (item: LibraryItem) => string;

const DETAILS: Readonly<Record<Shelf, ShelfDetail>> = {
  want_to_read: (item) => dated('library.addedOn', item.addedAt),
  reading: (item) => dated('library.startedOn', item.startedAt),
  read: (item) => dated('library.finishedOn', item.finishedAt),
};

export function detailOf(shelf: Shelf, item: LibraryItem): string {
  return DETAILS[shelf](item);
}

function dated(
  key: 'library.addedOn' | 'library.startedOn' | 'library.finishedOn',
  iso: string | null,
): string {
  return iso === null ? '' : fill(key, { date: formatDate(iso) });
}
