import { Inject, Injectable } from '@nestjs/common';
import { ORPHANED_MEDIA_GRACE_SECONDS } from '../domain/media-limits.js';
import {
  MEDIA_ORPHAN_CANDIDATES_PER_PAGE,
  type MediaOrphanCandidate,
  type MediaOrphanPage,
  type MediaOrphans,
} from '../media-orphans.js';
import { distinctIdBatch } from '../../../shared/id-batch.js';
import { MediaFileDeletionService } from './media-file-deletion.service.js';
import { MEDIA_REPOSITORY, type MediaRepository } from './media-repository.js';

@Injectable()
export class MediaOrphansService implements MediaOrphans {
  constructor(
    @Inject(MEDIA_REPOSITORY) private readonly media: MediaRepository,
    private readonly fileDeletions: MediaFileDeletionService,
  ) {}

  async candidates(cursor: string | null): Promise<MediaOrphanPage> {
    const candidates = await this.media.unusedSince(
      ORPHANED_MEDIA_GRACE_SECONDS,
      cursor,
      MEDIA_ORPHAN_CANDIDATES_PER_PAGE,
    );
    const last = candidates.at(-1);

    return {
      candidates,
      nextCursor:
        candidates.length === MEDIA_ORPHAN_CANDIDATES_PER_PAGE && last !== undefined
          ? last.mediaId
          : null,
    };
  }

  async deleteUnused(candidates: readonly MediaOrphanCandidate[]): Promise<number> {
    distinctIdBatch(
      candidates.map(({ mediaId }) => mediaId),
      MEDIA_ORPHAN_CANDIDATES_PER_PAGE,
    );
    if (candidates.length === 0) {
      return 0;
    }

    const { deletedIds, storageKeys } = await this.media.deleteUnused(candidates);
    await this.fileDeletions.afterRowsDeleted(storageKeys);

    return deletedIds.length;
  }
}
