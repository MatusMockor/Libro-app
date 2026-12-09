import { Inject, Injectable } from '@nestjs/common';
import { ORPHANED_MEDIA_GRACE_SECONDS } from '../domain/media-limits.js';
import {
  MEDIA_ORPHAN_CANDIDATES_PER_PAGE,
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
    const mediaIds = await this.media.unusedSince(
      ORPHANED_MEDIA_GRACE_SECONDS,
      cursor,
      MEDIA_ORPHAN_CANDIDATES_PER_PAGE,
    );
    const last = mediaIds.at(-1);

    return {
      mediaIds,
      nextCursor:
        mediaIds.length === MEDIA_ORPHAN_CANDIDATES_PER_PAGE && last !== undefined ? last : null,
    };
  }

  async deleteUnused(mediaIds: readonly string[]): Promise<number> {
    const distinct = distinctIdBatch(mediaIds, MEDIA_ORPHAN_CANDIDATES_PER_PAGE);
    if (distinct.length === 0) {
      return 0;
    }

    const { deletedIds, storageKeys } = await this.media.deleteUnused(
      distinct,
      ORPHANED_MEDIA_GRACE_SECONDS,
    );
    await this.fileDeletions.afterRowsDeleted(storageKeys);

    return deletedIds.length;
  }
}
