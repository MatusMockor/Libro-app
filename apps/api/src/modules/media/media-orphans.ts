export const MEDIA_ORPHANS = Symbol('MEDIA_ORPHANS');

export const MEDIA_ORPHAN_CANDIDATES_PER_PAGE = 100;

export interface MediaOrphanPage {
  readonly mediaIds: readonly string[];
  readonly nextCursor: string | null;
}

export interface MediaOrphans {
  candidates(cursor: string | null): Promise<MediaOrphanPage>;
  deleteUnused(mediaIds: readonly string[]): Promise<number>;
}
