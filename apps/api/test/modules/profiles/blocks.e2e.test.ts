import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import type { SeederFactoryManager } from 'typeorm-extension';
import { describe, expect } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { BlockFactoryMeta } from '../../../src/modules/profiles/factories/block.factory.js';
import type { ProfileFactoryMeta } from '../../../src/modules/profiles/factories/profile.factory.js';
import type {
  ProfileResponse,
  ProfileSummaryPageResponse,
} from '../../../src/modules/profiles/http/profile.response.js';
import { BLOCK_LIST, MAX_BLOCKS, type BlockList } from '../../../src/modules/profiles/index.js';
import { BlockEntity } from '../../../src/modules/profiles/persistence/block.entity.js';
import { ProfileEntity } from '../../../src/modules/profiles/persistence/profile.entity.js';
import {
  blockRoute,
  MY_BLOCKS_ROUTE,
  PROFILES_ROUTE,
  profileRoute,
  test as base,
  type Member,
} from './profiles.fixture.js';

interface StoredBlock {
  readonly blockerId: string;
  readonly blockedId: string;
}

interface StoredFollow {
  readonly followerId: string;
  readonly followeeId: string;
}

function storedBlocks(dataSource: DataSource): Promise<StoredBlock[]> {
  return dataSource.query<StoredBlock[]>(
    `SELECT blocker_id AS "blockerId", blocked_id AS "blockedId"
     FROM profiles.blocks
     ORDER BY created_at`,
  );
}

function storedFollows(dataSource: DataSource): Promise<StoredFollow[]> {
  return dataSource.query<StoredFollow[]>(
    `SELECT follower_id AS "followerId", followee_id AS "followeeId"
     FROM profiles.follows
     ORDER BY created_at`,
  );
}

async function arrangeBlocking(
  factories: SeederFactoryManager,
  dataSource: DataSource,
  blockerId: string,
  count: number,
): Promise<void> {
  const profileFactory = factories.get<ProfileEntity, ProfileFactoryMeta>(ProfileEntity);
  const blockFactory = factories.get<BlockEntity, BlockFactoryMeta>(BlockEntity);
  const blocked: ProfileEntity[] = [];
  const blocks: BlockEntity[] = [];
  for (let made = 0; made < count; made += 1) {
    const profile = await profileFactory.make();
    blocked.push(profile);
    blocks.push(await blockFactory.make({ blockerId, blockedId: profile.userId }));
  }

  await dataSource.getRepository(ProfileEntity).save(blocked, { chunk: 500 });
  await dataSource.getRepository(BlockEntity).save(blocks, { chunk: 500 });
}

async function arrangeBlockedBy(
  factories: SeederFactoryManager,
  dataSource: DataSource,
  blockedId: string,
  count: number,
): Promise<void> {
  const profileFactory = factories.get<ProfileEntity, ProfileFactoryMeta>(ProfileEntity);
  const blockFactory = factories.get<BlockEntity, BlockFactoryMeta>(BlockEntity);
  const blockers: ProfileEntity[] = [];
  const blocks: BlockEntity[] = [];
  for (let made = 0; made < count; made += 1) {
    const profile = await profileFactory.make();
    blockers.push(profile);
    blocks.push(await blockFactory.make({ blockerId: profile.userId, blockedId }));
  }

  await dataSource.getRepository(ProfileEntity).save(blockers, { chunk: 500 });
  await dataSource.getRepository(BlockEntity).save(blocks, { chunk: 500 });
}

async function blocks(blocker: Member, ...members: readonly Member[]): Promise<void> {
  for (const member of members) {
    const response = await blocker.block(member.id);
    expect(response.status, `block ${member.id}`).toBe(204);
  }
}

async function listOf(member: Member, path: string): Promise<ProfileSummaryPageResponse> {
  const response = await member.get(path);
  expect(response.status, path).toBe(200);

  return response.body as ProfileSummaryPageResponse;
}

async function blockedByMeOf(viewer: Member, userId: string, handle: string): Promise<boolean[]> {
  const responses = [
    await viewer.get(profileRoute(userId)),
    await viewer.get(`${PROFILES_ROUTE}/by-handle/${handle}`),
  ];
  expect(responses.map(({ status }) => status)).toEqual([200, 200]);

  return responses.map(({ body }) => (body as ProfileResponse).blockedByMe);
}

const userIdsOf = ({ items }: ProfileSummaryPageResponse): string[] =>
  items.map(({ userId }) => userId);

const test = base.extend('blockList', { scope: 'file' }, ({ app }) =>
  app.get<BlockList>(BLOCK_LIST),
);

describe('PUT /v1/profiles/:userId/block', () => {
  test('answers 401 authentication_required without an access token', async ({ http, member }) => {
    const response = await http.put(blockRoute(member.id));

    expect(response.status).toBe(401);
    expect((response.body as ProblemDetails).code).toBe('authentication_required');
  });

  test('blocks the user and answers 204 again when already blocked', async ({
    member,
    newMember,
    dataSource,
  }) => {
    const jana = await newMember();

    const first = await member.block(jana.id);
    const again = await member.block(jana.id.toUpperCase());

    expect([first.status, again.status]).toEqual([204, 204]);
    expect(await storedBlocks(dataSource)).toEqual([{ blockerId: member.id, blockedId: jana.id }]);
  });

  test('removes the follows in both directions', async ({ member, newMember, dataSource }) => {
    const jana = await newMember();
    const peter = await newMember();
    await member.follows(jana, peter);
    await jana.follows(member, peter);

    await blocks(member, jana);

    expect(await storedFollows(dataSource)).toEqual([
      { followerId: member.id, followeeId: peter.id },
      { followerId: jana.id, followeeId: peter.id },
    ]);
  });

  test('creates the missing profile of the blocker', async ({
    newMember,
    newMemberWithoutProfile,
    dataSource,
  }) => {
    const jana = await newMember();
    const blocker = await newMemberWithoutProfile();

    const response = await blocker.block(jana.id);

    expect(response.status).toBe(204);
    expect(await storedBlocks(dataSource)).toEqual([{ blockerId: blocker.id, blockedId: jana.id }]);
  });

  test('answers 409 cannot_block_self for the own profile', async ({ member, dataSource }) => {
    const response = await member.block(member.id);

    expect(response.status).toBe(409);
    expect(response.body).toStrictEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'A profile cannot block itself.',
      instance: blockRoute(member.id),
      code: 'cannot_block_self',
    });
    expect(await storedBlocks(dataSource)).toEqual([]);
  });

  test('answers 404 profile_not_found for an unknown user or one without a profile', async ({
    member,
    newMemberWithoutProfile,
  }) => {
    const withoutProfile = await newMemberWithoutProfile();

    const responses = [await member.block(randomUUID()), await member.block(withoutProfile.id)];

    expect(responses.map(({ status }) => status)).toEqual([404, 404]);
    expect(responses.map(({ body }) => (body as ProblemDetails).code)).toEqual([
      'profile_not_found',
      'profile_not_found',
    ]);
  });

  test('answers 400 validation_failed for an id that is not a UUID', async ({ member }) => {
    const response = await member.block('jana');

    expect(response.status).toBe(400);
    expect((response.body as ProblemDetails).code).toBe('validation_failed');
  });

  test('answers 409 block_limit_reached at the limit and 204 for an existing block', async ({
    member,
    newMember,
    factories,
    dataSource,
  }) => {
    await arrangeBlocking(factories, dataSource, member.id, MAX_BLOCKS - 1);
    const jana = await newMember();
    const peter = await newMember();
    await blocks(member, jana);

    const overLimit = await member.block(peter.id);
    const existing = await member.block(jana.id);

    expect(overLimit.status).toBe(409);
    expect(overLimit.body).toStrictEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'A profile can block at most 1000 profiles; unblock some before blocking more.',
      instance: blockRoute(peter.id),
      code: 'block_limit_reached',
    });
    expect(existing.status).toBe(204);
    expect(await storedBlocks(dataSource)).toHaveLength(MAX_BLOCKS);
  });
});

describe('DELETE /v1/profiles/:userId/block', () => {
  test('unblocks the user and answers 204 again when not blocked', async ({
    member,
    newMember,
    dataSource,
  }) => {
    const jana = await newMember();
    await blocks(member, jana);

    const first = await member.unblock(jana.id);
    const again = await member.unblock(jana.id);

    expect([first.status, again.status]).toEqual([204, 204]);
    expect(await storedBlocks(dataSource)).toEqual([]);
  });

  test('keeps the block of the other direction', async ({ member, newMember, dataSource }) => {
    const jana = await newMember();
    await blocks(member, jana);
    await blocks(jana, member);

    expect((await member.unblock(jana.id)).status).toBe(204);
    expect(await storedBlocks(dataSource)).toEqual([{ blockerId: jana.id, blockedId: member.id }]);
  });

  test('answers 409 cannot_block_self and 404 profile_not_found', async ({ member }) => {
    const responses = [await member.unblock(member.id), await member.unblock(randomUUID())];

    expect(responses.map(({ body }) => (body as ProblemDetails).code)).toEqual([
      'cannot_block_self',
      'profile_not_found',
    ]);
  });
});

describe('following while blocked', () => {
  test('answers 404 profile_not_found to both sides, whoever blocked', async ({
    member,
    newMember,
    dataSource,
  }) => {
    const jana = await newMember();
    await blocks(member, jana);

    const responses = [await member.follow(jana.id), await jana.follow(member.id)];

    expect(responses.map(({ status }) => status)).toEqual([404, 404]);
    expect(responses.map(({ body }) => (body as ProblemDetails).code)).toEqual([
      'profile_not_found',
      'profile_not_found',
    ]);
    expect(await storedFollows(dataSource)).toEqual([]);
  });

  test('follows again after unblocking', async ({ member, newMember, dataSource }) => {
    const jana = await newMember();
    await blocks(member, jana);
    expect((await member.unblock(jana.id)).status).toBe(204);

    await member.follows(jana);
    await jana.follows(member);

    expect(await storedFollows(dataSource)).toHaveLength(2);
  });

  test('never leaves a follow next to a block when both race', async ({
    member,
    newMember,
    dataSource,
  }) => {
    const jana = await newMember();

    const [follow, block] = await Promise.all([jana.follow(member.id), member.block(jana.id)]);

    expect([204, 404]).toContain(follow.status);
    expect(block.status).toBe(204);
    expect(await storedFollows(dataSource)).toEqual([]);
  });
});

describe('profiles of blocked users', () => {
  test('leaves users in a block relation out of search, both ways', async ({
    member,
    newMember,
  }) => {
    const blocked = await newMember({ handle: 'jana.blocked' });
    const blocker = await newMember({ handle: 'jana.blocker' });
    const other = await newMember({ handle: 'jana.other' });
    await blocks(member, blocked);
    await blocks(blocker, member);

    const page = await listOf(member, `${PROFILES_ROUTE}?q=jana`);

    expect(userIdsOf(page)).toEqual([other.id]);
  });

  test('keeps the profile of a blocked user reachable directly', async ({ member, newMember }) => {
    const jana = await newMember();
    await blocks(member, jana);

    const responses = [
      await member.get(profileRoute(jana.id)),
      await jana.get(profileRoute(member.id)),
    ];

    expect(responses.map(({ status }) => status)).toEqual([200, 200]);
  });

  test('says in blockedByMe whether the viewer blocks the profile, by id and by handle', async ({
    member,
    newMember,
  }) => {
    const jana = await newMember({ handle: 'jana' });
    await blocks(member, jana);

    const blocked = await blockedByMeOf(member, jana.id, 'jana');
    const unblocked = await member.unblock(jana.id);
    const afterUnblock = await blockedByMeOf(member, jana.id, 'jana');

    expect(blocked).toEqual([true, true]);
    expect(unblocked.status).toBe(204);
    expect(afterUnblock).toEqual([false, false]);
  });

  test('answers blockedByMe false when only the other user blocks the viewer', async ({
    member,
    newMember,
  }) => {
    const jana = await newMember({ handle: 'jana' });
    await blocks(jana, member);

    expect(await blockedByMeOf(member, jana.id, 'jana')).toEqual([false, false]);
  });

  test('answers blockedByMe false on the own profile', async ({ member }) => {
    const own = await member.profile();

    expect(own.blockedByMe).toBe(false);
    expect(await blockedByMeOf(member, member.id, own.handle)).toEqual([false, false]);
  });
});

describe('GET /v1/me/blocks', () => {
  test('answers 401 authentication_required without an access token', async ({ http }) => {
    const response = await http.get(MY_BLOCKS_ROUTE);

    expect(response.status).toBe(401);
  });

  test('lists the profiles the user blocks, most recent block first, paged', async ({
    member,
    newMember,
  }) => {
    const jana = await newMember({ handle: 'jana', displayName: 'Jana' });
    const peter = await newMember();
    const blockedMe = await newMember();
    await blocks(member, jana, peter);
    await blocks(blockedMe, member);

    const first = await listOf(member, `${MY_BLOCKS_ROUTE}?limit=1`);
    const second = await listOf(member, `${MY_BLOCKS_ROUTE}?limit=1&offset=1`);

    expect(first).toStrictEqual({
      items: [
        {
          userId: peter.id,
          handle: expect.any(String) as string,
          displayName: null,
          avatar: null,
          avatarPreset: null,
          official: false,
          followedByMe: false,
        },
      ],
      nextOffset: 1,
    });
    expect(second).toMatchObject({
      items: [{ userId: jana.id, handle: 'jana' }],
      nextOffset: null,
    });
  });
});

describe('BLOCK_LIST public interface', () => {
  test('answers the users in a block relation either way', async ({
    blockList,
    member,
    newMember,
  }) => {
    const blocked = await newMember();
    const blocker = await newMember();
    const both = await newMember();
    await newMember();
    await blocks(member, blocked, both);
    await blocks(blocker, member);
    await blocks(both, member);

    const ids = await blockList.blockedEitherWay(member.id);

    expect(ids.toSorted()).toEqual([blocked.id, blocker.id, both.id].toSorted());
    expect(await blockList.blockedEitherWay(randomUUID())).toEqual([]);
  });

  test('answers every user who blocked the user, also beyond the block limit', async ({
    http,
    blockList,
    member,
    newMember,
    factories,
    dataSource,
  }) => {
    const oldestBlocker = await newMember();
    await factories
      .get<BlockEntity, BlockFactoryMeta>(BlockEntity)
      .setMeta({
        blockerId: oldestBlocker.id,
        blockedId: member.id,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      })
      .save();
    await arrangeBlockedBy(factories, dataSource, member.id, MAX_BLOCKS);

    const ids = await blockList.blockedEitherWay(member.id);

    expect(ids).toHaveLength(MAX_BLOCKS + 1);
    expect(ids).toContain(oldestBlocker.id);

    const post = await http
      .post('/v1/posts')
      .set('Authorization', oldestBlocker.authorization)
      .send({ text: 'A post of the oldest blocker' });
    expect(post.status).toBe(201);
    const { id: postId } = post.body as { id: string };
    const detail = await member.get(`/v1/posts/${postId}`);
    const community = await member.get('/v1/feed/community');
    const { items } = community.body as { items: { id: string }[] };

    expect(detail.status).toBe(404);
    expect((detail.body as ProblemDetails).code).toBe('post_not_found');
    expect(community.status).toBe(200);
    expect(items.map(({ id }) => id)).not.toContain(postId);
  });
});
