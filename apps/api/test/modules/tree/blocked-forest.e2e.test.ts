import { describe, expect } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { ProfileFactoryMeta } from '../../../src/modules/profiles/factories/profile.factory.js';
import { ProfileEntity } from '../../../src/modules/profiles/persistence/profile.entity.js';
import type { ReadingTreePageResponse } from '../../../src/modules/tree/http/reading-tree.response.js';
import { test, type TreeReader } from './tree.fixture.js';

const forestRoute = (userId: string): string => `/v1/profiles/${userId}/forest`;

const sharedTreeRoute = (userId: string, readingId: string): string =>
  `/v1/profiles/${userId}/readings/${readingId}/tree`;

async function sends(reader: TreeReader, path: string): Promise<void> {
  const response = await reader.send('put', path);
  expect(response.status, path).toBe(204);
}

describe('the shared forest of a user in a block relation', () => {
  test('is hidden from a follower once either side blocks', async ({
    factories,
    reader,
    newReader,
  }) => {
    await factories
      .get<ProfileEntity, ProfileFactoryMeta>(ProfileEntity)
      .setMeta({ userId: reader.id })
      .save();
    const follower = await newReader();
    await sends(follower, `/v1/profiles/${reader.id}/follow`);
    const reading = await reader.newReading({
      startedAt: new Date('2026-10-01T12:00:00Z'),
      finishedAt: new Date('2026-10-03T12:00:00Z'),
    });
    await reader.read(reading, { activeSeconds: 1800, checkpoints: [12] });
    const before = await follower.get(forestRoute(reader.id));

    await sends(reader, `/v1/profiles/${follower.id}/block`);
    const forest = await follower.get(forestRoute(reader.id));
    const tree = await follower.get(sharedTreeRoute(reader.id, reading.id));
    const refollow = await follower.send('put', `/v1/profiles/${reader.id}/follow`);

    expect((before.body as ReadingTreePageResponse).items).toHaveLength(1);
    expect(forest.status).toBe(200);
    expect(forest.body).toStrictEqual({ items: [], nextOffset: null });
    expect(tree.status).toBe(404);
    expect((tree.body as ProblemDetails).code).toBe('reading_not_found');
    expect((refollow.body as ProblemDetails).code).toBe('profile_not_found');
  });
});
