import { randomUUID } from 'node:crypto';
import { describe, expect, vi } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { ProfileFactoryMeta } from '../../../src/modules/profiles/factories/profile.factory.js';
import { ProfileEntity } from '../../../src/modules/profiles/persistence/profile.entity.js';
import type { ReadingEntity } from '../../../src/modules/reading-sessions/persistence/reading.entity.js';
import type {
  ReadingTreePageResponse,
  ReadingTreeResponse,
} from '../../../src/modules/tree/http/reading-tree.response.js';
import { test as treeTest, treeRoute, type TreeReader } from './tree.fixture.js';

const PRIVACY_ROUTE = '/v1/me/reading-privacy';

const EMPTY_PAGE = { items: [], nextOffset: null };

const forestRoute = (userId: string): string => `/v1/profiles/${userId}/forest`;

const sharedTreeRoute = (userId: string, readingId: string): string =>
  `/v1/profiles/${userId}/readings/${readingId}/tree`;

const at = (day: number): Date => new Date(Date.UTC(2026, 9, day, 12));

type Follow = (follower: TreeReader, followee: TreeReader) => Promise<void>;

const test = treeTest.extend('follow', ({ factories }): Follow => {
  return async (follower, followee) => {
    await factories
      .get<ProfileEntity, ProfileFactoryMeta>(ProfileEntity)
      .setMeta({ userId: followee.id })
      .save();
    const response = await follower.send('put', `/v1/profiles/${followee.id}/follow`);
    expect(response.status, 'follow').toBe(204);
  };
});

async function finishedTree(reader: TreeReader, day: number): Promise<ReadingEntity> {
  const reading = await reader.newReading({ startedAt: at(1), finishedAt: at(day) });
  await reader.read(reading, { activeSeconds: 1800, checkpoints: [12] });

  return reading;
}

async function pageOf(viewer: TreeReader, path: string): Promise<ReadingTreePageResponse> {
  const response = await viewer.get(path);
  expect(response.status, `GET ${path}`).toBe(200);

  return response.body as ReadingTreePageResponse;
}

async function shareForest(reader: TreeReader, forest: 'followers' | 'nobody'): Promise<void> {
  const response = await reader.send('put', PRIVACY_ROUTE, { forest });
  expect(response.status, 'privacy').toBe(200);
}

function expectReadingNotFound(response: { status: number; body: unknown }): void {
  expect(response.status).toBe(404);
  expect((response.body as ProblemDetails).code).toBe('reading_not_found');
}

const readingIds = ({ items }: ReadingTreePageResponse): string[] =>
  items.map(({ readingId }) => readingId);

describe('GET /v1/profiles/:userId/forest', () => {
  test('shows the owner the same forest as /v1/me/forest', async ({ reader }) => {
    await finishedTree(reader, 3);
    await finishedTree(reader, 5);
    await reader.newReading();

    const shared = await pageOf(reader, forestRoute(reader.id));

    expect(shared.items).toHaveLength(2);
    expect(shared).toStrictEqual(await pageOf(reader, '/v1/me/forest'));
  });

  test('shows a follower the forest by default, exactly as the owner sees it', async ({
    reader,
    newReader,
    follow,
  }) => {
    const follower = await newReader();
    await follow(follower, reader);
    const older = await finishedTree(reader, 3);
    const newer = await finishedTree(reader, 5);
    await reader.newReading();

    const shared = await pageOf(follower, forestRoute(reader.id));

    expect(readingIds(shared)).toEqual([newer.id, older.id]);
    expect(shared).toStrictEqual(await pageOf(reader, '/v1/me/forest'));
  });

  test('pages with limit and offset', async ({ reader, newReader, follow }) => {
    const follower = await newReader();
    await follow(follower, reader);
    const oldest = await finishedTree(reader, 2);
    const newest = await finishedTree(reader, 4);

    const first = await pageOf(follower, `${forestRoute(reader.id)}?limit=1`);
    const second = await pageOf(follower, `${forestRoute(reader.id)}?limit=1&offset=1`);

    expect([readingIds(first), first.nextOffset]).toEqual([[newest.id], 1]);
    expect([readingIds(second), second.nextOffset]).toEqual([[oldest.id], null]);
  });

  test('answers a follower an empty page while the forest is shared with nobody, at once and back', async ({
    reader,
    newReader,
    follow,
  }) => {
    const follower = await newReader();
    await follow(follower, reader);
    const reading = await finishedTree(reader, 3);

    await shareForest(reader, 'nobody');
    const hidden = await pageOf(follower, forestRoute(reader.id));
    const own = await pageOf(reader, forestRoute(reader.id));
    await shareForest(reader, 'followers');
    const shownAgain = await pageOf(follower, forestRoute(reader.id));

    expect(hidden).toStrictEqual(EMPTY_PAGE);
    expect(readingIds(own)).toEqual([reading.id]);
    expect(readingIds(shownAgain)).toEqual([reading.id]);
  });

  test('answers an empty page to a reader who does not follow the owner', async ({
    reader,
    newReader,
  }) => {
    const stranger = await newReader();
    await finishedTree(reader, 3);

    expect(await pageOf(stranger, forestRoute(reader.id))).toStrictEqual(EMPTY_PAGE);
  });

  test('answers an empty page for an unknown user', async ({ reader }) => {
    expect(await pageOf(reader, forestRoute(randomUUID()))).toStrictEqual(EMPTY_PAGE);
  });

  test('accepts the user id in upper case', async ({ reader, newReader, follow }) => {
    const follower = await newReader();
    await follow(follower, reader);
    const reading = await finishedTree(reader, 3);

    const shared = await pageOf(follower, forestRoute(reader.id.toUpperCase()));

    expect(readingIds(shared)).toEqual([reading.id]);
  });

  test('computes a shared page with the same number of queries for one tree or twenty', async ({
    reader,
    newReader,
    follow,
    dataSource,
  }) => {
    const follower = await newReader();
    await follow(follower, reader);
    for (let day = 1; day <= 20; day += 1) {
      await finishedTree(reader, day);
    }
    const queries = vi.spyOn(dataSource.logger, 'logQuery');
    const countQueries = async (viewer: TreeReader, path: string): Promise<number> => {
      queries.mockClear();
      await pageOf(viewer, path);
      return queries.mock.calls.length;
    };

    const firstRead = await countQueries(follower, `${forestRoute(reader.id)}?limit=20`);
    const oneTree = await countQueries(follower, `${forestRoute(reader.id)}?limit=1`);
    const twentyTrees = await countQueries(follower, `${forestRoute(reader.id)}?limit=20`);
    const own = await countQueries(reader, `${forestRoute(reader.id)}?limit=20`);
    queries.mockRestore();

    expect({ firstRead, oneTree, twentyTrees, own }).toEqual({
      firstRead: 9,
      oneTree: 7,
      twentyTrees: 7,
      own: 5,
    });
  });

  test('answers hidden and unknown forests with the same queries', async ({
    reader,
    newReader,
    follow,
    dataSource,
  }) => {
    const follower = await newReader();
    const stranger = await newReader();
    await follow(follower, reader);
    await finishedTree(reader, 3);
    await shareForest(reader, 'nobody');
    const queries = vi.spyOn(dataSource.logger, 'logQuery');
    const countQueries = async (viewer: TreeReader, path: string): Promise<number> => {
      queries.mockClear();
      await pageOf(viewer, path);
      return queries.mock.calls.length;
    };

    const counts = {
      sharedWithNobody: await countQueries(follower, forestRoute(reader.id)),
      notFollowed: await countQueries(stranger, forestRoute(reader.id)),
      unknownUser: await countQueries(follower, forestRoute(randomUUID())),
    };
    queries.mockRestore();

    expect(counts).toEqual({ sharedWithNobody: 3, notFollowed: 3, unknownUser: 3 });
  });

  test('answers 401 authentication_required without an access token', async ({ http }) => {
    const response = await http.get(forestRoute(randomUUID()));

    expect(response.status).toBe(401);
    expect((response.body as ProblemDetails).code).toBe('authentication_required');
  });

  test.for([
    ['a user id that is not a UUID', '/v1/profiles/nope/forest', 'userId', 'invalid_format'],
    ['limit=21', `${forestRoute(randomUUID())}?limit=21`, 'limit', 'too_big'],
    ['offset=1001', `${forestRoute(randomUUID())}?offset=1001`, 'offset', 'too_big'],
  ] as const)('answers 400 validation_failed for %s', async ([, path, field, code], { reader }) => {
    const response = await reader.get(path);
    const problem = response.body as ProblemDetails;

    expect(response.status).toBe(400);
    expect(problem.code).toBe('validation_failed');
    expect(problem.errors?.map((error) => ({ path: error.path, code: error.code }))).toEqual([
      { path: field, code },
    ]);
  });
});

describe('GET /v1/profiles/:userId/readings/:readingId/tree', () => {
  test('shows the owner and a follower the same tree as the reading tree endpoint', async ({
    reader,
    newReader,
    follow,
  }) => {
    const follower = await newReader();
    await follow(follower, reader);
    const reading = await finishedTree(reader, 3);

    const own = await reader.get(treeRoute(reading.id));
    const ownShared = await reader.get(sharedTreeRoute(reader.id, reading.id));
    const followerShared = await follower.get(sharedTreeRoute(reader.id, reading.id));

    expect(own.status).toBe(200);
    expect((own.body as ReadingTreeResponse).finished).toBe(true);
    expect([ownShared.status, followerShared.status]).toEqual([200, 200]);
    expect(ownShared.body).toStrictEqual(own.body);
    expect(followerShared.body).toStrictEqual(own.body);
  });

  test('answers 404 reading_not_found to a follower while the forest is shared with nobody, at once and back', async ({
    reader,
    newReader,
    follow,
  }) => {
    const follower = await newReader();
    await follow(follower, reader);
    const reading = await finishedTree(reader, 3);
    const route = sharedTreeRoute(reader.id, reading.id);

    await shareForest(reader, 'nobody');
    const hidden = await follower.get(route);
    const own = await reader.get(route);
    await shareForest(reader, 'followers');
    const shownAgain = await follower.get(route);

    expectReadingNotFound(hidden);
    expect(own.status).toBe(200);
    expect(shownAgain.status).toBe(200);
  });

  test('answers 404 reading_not_found to a reader who does not follow the owner', async ({
    reader,
    newReader,
  }) => {
    const stranger = await newReader();
    const reading = await finishedTree(reader, 3);

    expectReadingNotFound(await stranger.get(sharedTreeRoute(reader.id, reading.id)));
  });

  test('answers 404 reading_not_found for an unfinished reading, also to the owner', async ({
    reader,
    newReader,
    follow,
    dataSource,
  }) => {
    const follower = await newReader();
    await follow(follower, reader);
    const growing = await reader.newReading();
    await reader.read(growing, { activeSeconds: 1800, checkpoints: [12] });
    const route = sharedTreeRoute(reader.id, growing.id);

    expectReadingNotFound(await follower.get(route));
    expectReadingNotFound(await reader.get(route));
    expect(await dataSource.query('SELECT reading_id FROM tree.finished_trees')).toEqual([]);
  });

  test('answers 404 reading_not_found for an unknown reading or a reading of another user', async ({
    reader,
    newReader,
    follow,
  }) => {
    const follower = await newReader();
    const other = await newReader();
    await follow(follower, reader);
    const othersReading = await finishedTree(other, 3);

    expectReadingNotFound(await follower.get(sharedTreeRoute(reader.id, randomUUID())));
    expectReadingNotFound(await follower.get(sharedTreeRoute(reader.id, othersReading.id)));
    expectReadingNotFound(await follower.get(sharedTreeRoute(randomUUID(), othersReading.id)));
  });

  test('answers unfinished and unknown readings with the same queries, without loading sessions', async ({
    reader,
    newReader,
    follow,
    dataSource,
  }) => {
    const follower = await newReader();
    await follow(follower, reader);
    const growing = await reader.newReading();
    await reader.read(growing, { activeSeconds: 1800, checkpoints: [12] });
    const queries = vi.spyOn(dataSource.logger, 'logQuery');
    const countQueries = async (path: string): Promise<number> => {
      queries.mockClear();
      expectReadingNotFound(await follower.get(path));
      return queries.mock.calls.length;
    };

    const counts = {
      unfinished: await countQueries(sharedTreeRoute(reader.id, growing.id)),
      unknown: await countQueries(sharedTreeRoute(reader.id, randomUUID())),
    };
    queries.mockRestore();

    expect(counts).toEqual({ unfinished: 4, unknown: 4 });
  });

  test('answers 401 authentication_required without an access token', async ({ http }) => {
    const response = await http.get(sharedTreeRoute(randomUUID(), randomUUID()));

    expect(response.status).toBe(401);
    expect((response.body as ProblemDetails).code).toBe('authentication_required');
  });

  test('answers 400 validation_failed for a reading id that is not a UUID', async ({ reader }) => {
    const response = await reader.get(`/v1/profiles/${reader.id}/readings/nope/tree`);
    const problem = response.body as ProblemDetails;

    expect(response.status).toBe(400);
    expect(problem.code).toBe('validation_failed');
    expect(problem.errors?.map(({ path }) => path)).toEqual(['readingId']);
  });
});
