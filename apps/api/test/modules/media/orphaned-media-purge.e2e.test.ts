import { access } from 'node:fs/promises';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { describe, expect } from 'vitest';
import {
  mediaReferencesOf,
  purgeOrphanedMedia,
  type OrphanedMediaPurgeReport,
} from '../../../src/cli/orphaned-media-purge.js';
import {
  MEDIA_LIBRARY,
  MEDIA_ORPHAN_CANDIDATES_PER_PAGE,
  MEDIA_ORPHANS,
  ORPHANED_MEDIA_GRACE_SECONDS,
  type MediaLibrary,
  type MediaOrphans,
} from '../../../src/modules/media/index.js';
import { arrangeEvent } from '../club-events/club-events.fixture.js';
import { arrangePhoto } from '../feed/activity.fixture.js';
import { POSTS_ROUTE } from '../feed/feed.fixture.js';
import { ME_PROFILE_ROUTE } from '../profiles/profiles.fixture.js';
import { arrangeReview } from '../reviews/reviews.fixture.js';
import { jpeg } from './images.js';
import { test, type Uploader } from './media.fixture.js';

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

async function upload(uploader: Uploader): Promise<string> {
  const media = await uploader.uploaded(await jpeg({ width: 64, height: 48 }));

  return media.id;
}

async function statusesOf(uploader: Uploader, mediaIds: readonly string[]): Promise<number[]> {
  const responses = await Promise.all(mediaIds.map((mediaId) => uploader.get(mediaId)));

  return responses.map(({ status }) => status);
}

describe('purging orphaned media', () => {
  test('deletes old unreferenced media with their files', async ({
    app,
    dataSource,
    mediaRoot,
    uploader,
  }) => {
    const mediaId = await upload(uploader);
    await lastUsedAgo(dataSource, [mediaId], BEYOND_GRACE_SECONDS);

    const report = await purgeOf(app)();

    expect(report).toStrictEqual({ candidates: 1, referenced: 0, deleted: 1 });
    expect(await pendingStorageKeys(dataSource)).toEqual([]);
    expect(await exists(join(mediaRoot, mediaId))).toBe(false);
    expect(await statusesOf(uploader, [mediaId])).toEqual([404]);
  });

  test('keeps media used as an avatar, a post photo, a review photo or a club event photo', async ({
    app,
    dataSource,
    factories,
    http,
    uploader,
  }) => {
    const avatar = await upload(uploader);
    const postPhoto = await upload(uploader);
    const reviewPhoto = await upload(uploader);
    const eventPhoto = await upload(uploader);
    const orphan = await upload(uploader);
    const profile = await http
      .patch(ME_PROFILE_ROUTE)
      .set('Authorization', uploader.authorization)
      .send({ avatarMediaId: avatar });
    const post = await http
      .post(POSTS_ROUTE)
      .set('Authorization', uploader.authorization)
      .send({ photoIds: [postPhoto] });
    await arrangeReview(factories, { userId: uploader.id, photoMediaId: reviewPhoto });
    await arrangeEvent(factories, {
      createdBy: uploader.id,
      photoMediaId: eventPhoto,
      photoOwnerId: uploader.id,
    });
    await lastUsedAgo(
      dataSource,
      [avatar, postPhoto, reviewPhoto, eventPhoto, orphan],
      BEYOND_GRACE_SECONDS,
    );

    const report = await purgeOf(app)();

    expect(profile.status).toBe(200);
    expect(post.status).toBe(201);
    expect(report).toStrictEqual({ candidates: 5, referenced: 4, deleted: 1 });
    expect(
      await statusesOf(uploader, [avatar, postPhoto, reviewPhoto, eventPhoto, orphan]),
    ).toEqual([200, 200, 200, 200, 404]);
  });

  test('keeps media uploaded or last used within the grace period', async ({
    app,
    dataSource,
    mediaRoot,
    uploader,
  }) => {
    const fresh = await upload(uploader);
    const recent = await upload(uploader);
    await lastUsedAgo(dataSource, [recent], WITHIN_GRACE_SECONDS);

    const report = await purgeOf(app)();

    expect(report).toStrictEqual(NOTHING_PURGED);
    expect(await exists(join(mediaRoot, recent, 'large.webp'))).toBe(true);
    expect(await statusesOf(uploader, [fresh, recent])).toEqual([200, 200]);
  });

  test('keeps an old photo that a write validated recently through MEDIA_LIBRARY.findOwned', async ({
    app,
    dataSource,
    uploader,
  }) => {
    const mediaId = await upload(uploader);
    await lastUsedAgo(dataSource, [mediaId], BEYOND_GRACE_SECONDS);

    const validated = await app.get<MediaLibrary>(MEDIA_LIBRARY).findOwned(uploader.id, mediaId);
    const report = await purgeOf(app)();

    expect(validated?.id).toBe(mediaId);
    expect(report).toStrictEqual(NOTHING_PURGED);
  });

  test('never deletes a candidate attached after it was listed, however long the purge paused', async ({
    app,
    dataSource,
    http,
    uploader,
  }) => {
    const orphans = app.get<MediaOrphans>(MEDIA_ORPHANS);
    const mediaId = await upload(uploader);
    await lastUsedAgo(dataSource, [mediaId], BEYOND_GRACE_SECONDS + SECONDS_PER_HOUR);
    const page = await orphans.candidates(null);
    const attached = await http
      .patch(ME_PROFILE_ROUTE)
      .set('Authorization', uploader.authorization)
      .send({ avatarMediaId: mediaId });
    await lastUsedAgo(dataSource, [mediaId], BEYOND_GRACE_SECONDS);

    const deleted = await orphans.deleteUnused(page.candidates);

    expect(page.candidates.map(({ mediaId: id }) => id)).toEqual([mediaId]);
    expect(attached.status).toBe(200);
    expect(deleted).toBe(0);
    expect(await statusesOf(uploader, [mediaId])).toEqual([200]);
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
    const purge = purgeOf(app);

    const report = await purge();

    expect(report).toStrictEqual({ candidates: count, referenced: 0, deleted: count });
    expect(await purge()).toStrictEqual(NOTHING_PURGED);
  });

  test('changes nothing when run again', async ({ app, dataSource, uploader }) => {
    const mediaId = await upload(uploader);
    await lastUsedAgo(dataSource, [mediaId], BEYOND_GRACE_SECONDS);
    const purge = purgeOf(app);
    const first = await purge();

    const second = await purge();

    expect(first.deleted).toBe(1);
    expect(second).toStrictEqual(NOTHING_PURGED);
  });
});
