import type { components } from '@libro/contracts';
import type { Outcome } from '../auth/outcome';
import type { Page, PageCursor } from '../profile/paging';

export type LibraryItem = components['schemas']['LibraryItem'];

export const SHELVES = ['want_to_read', 'reading', 'read'] as const;

export type Shelf = (typeof SHELVES)[number];

export interface LibraryShelves {
  shelf(shelf: Shelf, cursor: PageCursor | undefined): Promise<Outcome<Page<LibraryItem>>>;
  wantToRead(workId: string): Promise<Outcome<void>>;
  removeFromWantToRead(workId: string): Promise<Outcome<void>>;
}
