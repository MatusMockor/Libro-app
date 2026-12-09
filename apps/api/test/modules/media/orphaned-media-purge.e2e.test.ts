import { access } from 'node:fs/promises';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import type { SeederFactoryManager } from 'typeorm-extension';
import { describe, expect } from 'vitest';
import {
  mediaReferencesOf,
  purgeOrphanedMedia,
  type OrphanedMediaPurgeReport,
} from '../../../src/cli/orphaned-media-purge.js';
import type { ClubEventFactoryMeta } from '../../../src/modules/club-events/factories/club-event.factory.js';
import { ClubEventEntity } from '../../../src/modules/club-events/persistence/club-event.entity.js';
import type { PostFactoryMeta } from '../../../src/modules/feed/factories/post.factory.js';
import { PostEntity } from '../../../src/modules/feed/persistence/post.entity.js';
import type { MediaFileFactoryMeta } from '../../../src/modules/media/factories/media-file.factory.js';
import {
  MEDIA_LIBRARY,
  MEDIA_ORPHAN_CANDIDATES_PER_PAGE,
  MEDIA_ORPHANS,
  ORPHANED_MEDIA_GRACE_SECONDS,
  type MediaLibrary,
  type MediaOrphans,
} from '../../../src/modules/media/index.js';
import { MediaFileEntity } from '../../../src/modules/media/persistence/media-file.entity.js';
import type { ProfileFactoryMeta } from '../../../src/modules/profiles/factories/profile.factory.js';
import { ProfileEntity } from '../../../src/modules/profiles/persistence/profile.entity.js';
import type { ReviewFactoryMeta } from '../../../src/modules/reviews/factories/review.factory.js';
import { ReviewEntity } from '../../../src/modules/reviews/persistence/review.entity.js';
import { jpeg } from './images.js';
import { test } from './media.fixture.js';

const SECONDS_PER_HOUR = 60 * 60;

const BEYOND_GRACE_SECONDS = ORPHANED_MEDIA_GRACE_SECONDS + SECONDS_PER_HOUR;

const WITHIN_GRACE_SECONDS = ORPHANED_MEDIA_GRACE_SECONDS - SECONDS_PER_HOUR;

const NOTHING_PURGED: OrphanedMediaPurgeReport = { candidates: 0, referenced: 0, deleted: 0 };

function purgeOf(app: INestApplication): () => Promise<OrphanedMediaPurgeReport> {
  return () =>
    purgeOrphanedMedia({
      orphans: app.get<MediaOrphans>(MEDIA_ORPHANS),
      references: mediaReferencesOf(app),
    });
}

async function lastUsedAgo(
  dataSource: DataSource,
  mediaIds: readonly string[],
  seconds: number,
): Promise<void> {
  await dataSource.query(
    `UPDATE media.files
     SET created_at = now() - make_interval(secs => $2),
         last_used_at = now() - make_interval(secs => $2)
     WHERE id = ANY ($1::uuid[])`,
    [mediaIds, seconds],
  );
}

async function storedMediaIds(dataSource: DataSource): Promise<string[]> {
  const rows = await dataSource.query<{ id: string }[]>('SELECT id FROM media.files ORDER BY id');

  return rows.map(({ id }) => id);
}

async function pendingStorageKeys(dataSource: DataSource): Promise<string[]> {
  const rows = await dataSource.query<{ storageKey: string }[]>(
    'SELECT storage_key AS "storageKey" FROM media.pending_file_deletions',
  );

  return rows.map(({ storageKey }) => storageKey);
}

function exists(path: string): Promise<boolean> {
  return access(path).then(
    () => true,
    () => false,
  );
}

async function arrangePhoto(factories: SeederFactoryManager, ownerId: string): Promise<string> {
  const media = await factories
    .get<MediaFileEntity, MediaFileFactoryMeta>(MediaFileEntity)
    .setMeta({ ownerId })
    .save();

  return media.id;
}

describe('purging orphaned media', () => {
  test('deletes old unreferenced media with their files', async ({
    app,
    dataSource,
    mediaRoot,
    uploader,
  }) => {
    const media = await uploader.uploaded(await jpeg({ width: 64, height: 48 }));
    await lastUsedAgo(dataSource, [media.id], BEYOND_GRACE_SECONDS);

    const report = await purgeOf(app)();

    expect(report).toStrictEqual({ candidates: 1, referenced: 0, deleted: 1 });
    expect(await storedMediaIds(dataSource)).toEqual([]);
    expect(await pendingStorageKeys(dataSource)).toEqual([]);
    expect(await exists(join(mediaRoot, media.id))).toBe(false);
    expect(await app.get<MediaLibrary>(MEDIA_LIBRARY).findOwned(uploader.id, media.id)).toBe(
      undefined,
    );
  });

  test('keeps media used as an avatar, a post photo, a review photo or a club event photo', async ({
    app,
    dataSource,
    factories,
    uploader,
  }) => {
    const owner = uploader.id;
    const avatar = await arrangePhoto(factories, owner);
    const postPhoto = await arrangePhoto(factories, owner);
    const reviewPhoto = await arrangePhoto(factories, owner);
    const eventPhoto = await arrangePhoto(factories, owner);
    const orphan = await arrangePhoto(factories, owner);
    await factories
      .get<ProfileEntity, ProfileFactoryMeta>(ProfileEntity)
      .setMeta({ userId: owner, avatarMediaId: avatar })
      .save();
    await factories
      .get<PostEntity, PostFactoryMeta>(PostEntity)
      .setMeta({ authorId: owner, photoIds: [postPhoto] })
      .save();
    await factories
      .get<ReviewEntity, ReviewFactoryMeta>(ReviewEntity)
      .setMeta({ userId: owner, photoMediaId: reviewPhoto })
      .save();
    await factories
      .get<ClubEventEntity, ClubEventFactoryMeta>(ClubEventEntity)
      .setMeta({ createdBy: owner, photoMediaId: eventPhoto, photoOwnerId: owner })
      .save();
    await lastUsedAgo(
      dataSource,
      [avatar, postPhoto, reviewPhoto, eventPhoto, orphan],
      BEYOND_GRACE_SECONDS,
    );

    const report = await purgeOf(app)();

    expect(report).toStrictEqual({ candidates: 5, referenced: 4, deleted: 1 });
    expect(await storedMediaIds(dataSource)).toEqual(
      [avatar, postPhoto, reviewPhoto, eventPhoto].sort(),
    );
  });

  test('keeps media uploaded or last used within the grace period', async ({
    app,
    dataSource,
    mediaRoot,
    uploader,
  }) => {
    const fresh = await uploader.uploaded(await jpeg({ width: 64, height: 48 }));
    const recent = await uploader.uploaded(await jpeg({ width: 64, height: 48 }));
    await lastUsedAgo(dataSource, [recent.id], WITHIN_GRACE_SECONDS);

    const report = await purgeOf(app)();

    expect(report).toStrictEqual(NOTHING_PURGED);
    expect(await storedMediaIds(dataSource)).toEqual([fresh.id, recent.id].sort());
    expect(await exists(join(mediaRoot, recent.id, 'large.webp'))).toBe(true);
  });

  test('keeps an old photo that a write validated recently through MEDIA_LIBRARY.findOwned', async ({
    app,
    dataSource,
    uploader,
  }) => {
    const media = await uploader.uploaded(await jpeg({ width: 64, height: 48 }));
    await lastUsedAgo(dataSource, [media.id], BEYOND_GRACE_SECONDS);

    const validated = await app.get<MediaLibrary>(MEDIA_LIBRARY).findOwned(uploader.id, media.id);
    const report = await purgeOf(app)();

    expect(validated?.id).toBe(media.id);
    expect(report).toStrictEqual(NOTHING_PURGED);
    expect(await storedMediaIds(dataSource)).toEqual([media.id]);
  });

  test('never deletes a candidate validated after it was listed', async ({
    app,
    dataSource,
    uploader,
  }) => {
    const orphans = app.get<MediaOrphans>(MEDIA_ORPHANS);
    const media = await uploader.uploaded(await jpeg({ width: 64, height: 48 }));
    await lastUsedAgo(dataSource, [media.id], BEYOND_GRACE_SECONDS);
    const page = await orphans.candidates(null);
    await app.get<MediaLibrary>(MEDIA_LIBRARY).findOwned(uploader.id, media.id);

    const deleted = await orphans.deleteUnused(page.mediaIds);

    expect(page).toStrictEqual({ mediaIds: [media.id], nextCursor: null });
    expect(deleted).toBe(0);
    expect(await storedMediaIds(dataSource)).toEqual([media.id]);
  });

  test('pages through more candidates than fit on one page', async ({
    app,
    dataSource,
    factories,
    uploader,
  }) => {
    const count = MEDIA_ORPHAN_CANDIDATES_PER_PAGE + 1;
    const mediaIds: string[] = [];
    for (let index = 0; index < count; index += 1) {
      mediaIds.push(await arrangePhoto(factories, uploader.id));
    }
    await lastUsedAgo(dataSource, mediaIds, BEYOND_GRACE_SECONDS);

    const report = await purgeOf(app)();

    expect(report).toStrictEqual({ candidates: count, referenced: 0, deleted: count });
    expect(await storedMediaIds(dataSource)).toEqual([]);
  });

  test('changes nothing when run again', async ({ app, dataSource, uploader }) => {
    const media = await uploader.uploaded(await jpeg({ width: 64, height: 48 }));
    await lastUsedAgo(dataSource, [media.id], BEYOND_GRACE_SECONDS);
    const purge = purgeOf(app);
    const first = await purge();

    const second = await purge();

    expect(first.deleted).toBe(1);
    expect(second).toStrictEqual(NOTHING_PURGED);
  });
});
