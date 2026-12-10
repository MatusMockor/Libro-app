import type { INestApplicationContext } from '@nestjs/common';
import { CLUB_EVENT_MEDIA_REFERENCES } from '../modules/club-events/index.js';
import { POST_MEDIA_REFERENCES } from '../modules/feed/index.js';
import type { MediaOrphans, MediaReferences } from '../modules/media/index.js';
import { AVATAR_MEDIA_REFERENCES } from '../modules/profiles/index.js';
import { REVIEW_MEDIA_REFERENCES } from '../modules/reviews/index.js';

export const MEDIA_REFERENCE_OWNERS: readonly symbol[] = [
  AVATAR_MEDIA_REFERENCES,
  POST_MEDIA_REFERENCES,
  REVIEW_MEDIA_REFERENCES,
  CLUB_EVENT_MEDIA_REFERENCES,
];

export function mediaReferencesOf(app: INestApplicationContext): MediaReferences[] {
  return MEDIA_REFERENCE_OWNERS.map((token) => app.get<MediaReferences>(token));
}

export interface OrphanedMediaPurgeSteps {
  readonly orphans: MediaOrphans;
  readonly references: readonly MediaReferences[];
}

export interface OrphanedMediaPurgeReport {
  readonly candidates: number;
  readonly referenced: number;
  readonly deleted: number;
}

export async function purgeOrphanedMedia({
  orphans,
  references,
}: OrphanedMediaPurgeSteps): Promise<OrphanedMediaPurgeReport> {
  let report: OrphanedMediaPurgeReport = { candidates: 0, referenced: 0, deleted: 0 };
  let cursor: string | null = null;

  for (;;) {
    const page = await orphans.candidates(cursor);
    const referenced = await referencedByAnyOwner(
      references,
      page.candidates.map(({ mediaId }) => mediaId),
    );
    const unused = page.candidates.filter(({ mediaId }) => !referenced.has(mediaId));
    const deleted = await orphans.deleteUnused(unused);
    report = {
      candidates: report.candidates + page.candidates.length,
      referenced: report.referenced + referenced.size,
      deleted: report.deleted + deleted,
    };

    if (page.nextCursor === null) {
      return report;
    }
    cursor = page.nextCursor;
  }
}

async function referencedByAnyOwner(
  references: readonly MediaReferences[],
  mediaIds: readonly string[],
): Promise<ReadonlySet<string>> {
  if (mediaIds.length === 0) {
    return new Set();
  }

  const answers = await Promise.all(references.map((owner) => owner.referencedMedia(mediaIds)));

  return new Set(answers.flatMap((answer) => [...answer]));
}
