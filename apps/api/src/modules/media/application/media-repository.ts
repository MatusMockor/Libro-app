import type { NewMedia, StoredMedia } from '../domain/media.js';
import type { MediaOrphanCandidate } from '../media-orphans.js';

export interface UnusedMediaDeletion {
  readonly deletedIds: readonly string[];
  readonly storageKeys: readonly string[];
}

export const MEDIA_REPOSITORY = Symbol('MEDIA_REPOSITORY');

export interface MediaRepository {
  countOwned(ownerId: string): Promise<number>;
  add(media: NewMedia, limit: number): Promise<StoredMedia>;
  findOwned(ownerId: string, mediaId: string): Promise<StoredMedia | undefined>;
  markUsed(ownerId: string, mediaId: string): Promise<boolean>;
  unusedSince(
    graceSeconds: number,
    afterId: string | null,
    limit: number,
  ): Promise<MediaOrphanCandidate[]>;
  deleteUnused(candidates: readonly MediaOrphanCandidate[]): Promise<UnusedMediaDeletion>;
  findMany(mediaIds: readonly string[]): Promise<StoredMedia[]>;
  deleteOwned(ownerId: string, mediaId: string): Promise<readonly string[] | undefined>;
  deleteAllOwned(ownerId: string): Promise<readonly string[]>;
}
