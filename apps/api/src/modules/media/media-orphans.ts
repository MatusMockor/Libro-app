export const MEDIA_ORPHANS = Symbol('MEDIA_ORPHANS');

export const MEDIA_ORPHAN_CANDIDATES_PER_PAGE = 100;

export interface MediaOrphanCandidate {
  readonly mediaId: string;
  readonly lastUsedAt: string;
}

export interface MediaOrphanPage {
  readonly candidates: readonly MediaOrphanCandidate[];
  readonly nextCursor: string | null;
}

export interface MediaOrphans {
  candidates(cursor: string | null): Promise<MediaOrphanPage>;
  deleteUnused(candidates: readonly MediaOrphanCandidate[]): Promise<number>;
}
