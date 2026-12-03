import type { Agent } from 'supertest';
import { describe, expect } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { ActivityPageResponse } from '../../../src/modules/feed/http/activity.response.js';
import type { ReactionPageResponse } from '../../../src/modules/feed/http/reaction.response.js';
import { activityPage, test } from './activity.fixture.js';
import {
  COMMUNITY_ROUTE,
  FOLLOWING_ROUTE,
  POSTS_ROUTE,
  postIds,
  postRoute,
  reactionsRoute,
  type Reader,
} from './feed.fixture.js';

async function blocks(http: Agent, blocker: Reader, blocked: Reader): Promise<void> {
  const response = await http
    .put(`/v1/profiles/${blocked.id}/block`)
    .set('Authorization', blocker.authorization);
  expect(response.status, 'block').toBe(204);
}

const activityIdsOf = ({ items }: ActivityPageResponse): (string | undefined)[] =>
  items.map(({ post, reading }) => post?.id ?? reading?.readingId);

describe('posts of users in a block relation', () => {
  test('are left out of the community feed for both sides', async ({ http, reader, newReader }) => {
    const blocked = await newReader();
    const other = await newReader();
    const own = await reader.post();
    const blockedPost = await blocked.post();
    const otherPost = await other.post();
    await blocks(http, reader, blocked);

    expect(postIds(await reader.page(COMMUNITY_ROUTE))).toEqual([otherPost.id, own.id]);
    expect(postIds(await blocked.page(COMMUNITY_ROUTE))).toEqual([otherPost.id, blockedPost.id]);
  });

  test('are left out of the following feed once the block removed the follow', async ({
    http,
    reader,
    newReader,
  }) => {
    const blocker = await newReader();
    await reader.follows(blocker);
    const own = await reader.post();
    await blocker.post();
    await blocks(http, blocker, reader);

    expect(postIds(await reader.page(FOLLOWING_ROUTE))).toEqual([own.id]);
  });

  test('answer an empty page for the posts of one user', async ({ http, reader, newReader }) => {
    const blocked = await newReader();
    await blocked.post();
    await blocks(http, reader, blocked);

    const pages = [
      await reader.page(`${POSTS_ROUTE}?authorId=${blocked.id}`),
      await blocked.page(`${POSTS_ROUTE}?authorId=${reader.id}`),
    ];

    expect(pages).toEqual([
      { items: [], nextCursor: null },
      { items: [], nextCursor: null },
    ]);
  });

  test('answer 404 post_not_found for the post, its reactions, a like and a reaction', async ({
    http,
    reader,
    newReader,
  }) => {
    const blocker = await newReader();
    const post = await blocker.post();
    await blocks(http, blocker, reader);

    const responses = [
      await reader.get(postRoute(post.id)),
      await reader.get(reactionsRoute(post.id)),
      await reader.like(post.id),
      await reader.react(post.id, 'heart'),
    ];

    expect(responses.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
    expect(responses.map(({ body }) => (body as ProblemDetails).code)).toEqual(
      Array(4).fill('post_not_found'),
    );
    expect(await blocker.find(post.id)).toMatchObject({ likeCount: 0, reactions: [] });
  });

  test('keeps own likes and reactions removable', async ({ http, reader, newReader }) => {
    const blocked = await newReader();
    const post = await blocked.post();
    expect((await reader.like(post.id)).status).toBe(204);
    await blocks(http, reader, blocked);

    expect((await reader.unlike(post.id)).status).toBe(204);
    expect(await blocked.find(post.id)).toMatchObject({ likeCount: 0 });
  });

  test('hides reactions of a user in a block relation from the reactions list', async ({
    http,
    reader,
    newReader,
  }) => {
    const author = await newReader();
    const blocked = await newReader();
    const other = await newReader();
    const post = await author.post();
    expect((await blocked.react(post.id, 'heart')).status).toBe(204);
    expect((await other.react(post.id, 'clap')).status).toBe(204);
    await blocks(http, reader, blocked);

    const response = await reader.get(reactionsRoute(post.id));

    expect(response.status).toBe(200);
    expect((response.body as ReactionPageResponse).items.map(({ userId }) => userId)).toEqual([
      other.id,
    ]);
  });
});

describe('the activity feed of users in a block relation', () => {
  test('leaves out their posts, announcements and reading activity in every tab', async ({
    http,
    readings,
    work,
    reader,
    newReader,
  }) => {
    const official = await newReader({ official: true });
    const friend = await newReader();
    await reader.follows(official, friend);
    await friend.follows(reader);
    const announcement = await official.post();
    const friendsPost = await friend.post();
    const finished = await readings.read(friend, work.id);
    await blocks(http, friend, reader);
    await blocks(http, reader, official);

    const following = await activityPage(reader, 'tab=following&type=all');
    const community = await activityPage(reader, 'tab=community&type=all');
    const announcements = await activityPage(reader, 'tab=community&type=announcements');

    expect(activityIdsOf(following)).toEqual([]);
    expect(activityIdsOf(community)).toEqual([]);
    expect(activityIdsOf(announcements)).toEqual([]);
    expect(activityIdsOf(await activityPage(friend, 'tab=community&type=all'))).toEqual([
      finished.readingId,
      finished.readingId,
      friendsPost.id,
      announcement.id,
    ]);
    expect(activityIdsOf(await activityPage(official, 'tab=community&type=posts'))).toEqual([
      friendsPost.id,
      announcement.id,
    ]);
  });
});
