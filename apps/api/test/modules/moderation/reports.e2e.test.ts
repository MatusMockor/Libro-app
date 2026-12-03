import { randomUUID } from 'node:crypto';
import { describe, expect } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import { runModerationCommand } from '../../../src/cli/moderation-command.js';
import { REPORT_DESK, type ReportDesk } from '../../../src/modules/moderation/index.js';
import { REPORTS_ROUTE, storedReports, test } from './moderation.fixture.js';

const codeOf = (body: unknown): string | undefined => (body as ProblemDetails).code;

describe('POST /v1/reports', () => {
  test('answers 401 authentication_required without an access token', async ({ http }) => {
    const response = await http
      .post(REPORTS_ROUTE)
      .send({ targetType: 'user', targetId: randomUUID(), reason: 'spam' });

    expect(response.status).toBe(401);
    expect(codeOf(response.body)).toBe('authentication_required');
  });

  test('stores a report of a post with its author', async ({
    dataSource,
    reporter,
    newMember,
    content,
  }) => {
    const author = await newMember();
    const postId = await content.post(author.id);

    const response = await reporter.report({
      targetType: 'post',
      targetId: postId.toUpperCase(),
      reason: 'offensive',
      text: '  Café spam  ',
    });

    expect(response.status).toBe(204);
    expect(response.body).toEqual({});
    expect(await storedReports(dataSource)).toEqual([
      {
        reporterId: reporter.id,
        targetType: 'post',
        targetId: postId,
        targetUserId: author.id,
        reason: 'offensive',
        text: 'Café spam',
        resolved: false,
      },
    ]);
  });

  test('stores a report of a user, a blank text as none', async ({
    dataSource,
    reporter,
    newMember,
  }) => {
    const user = await newMember();

    await reporter.reported({ targetType: 'user', targetId: user.id, reason: 'spam', text: '  ' });

    expect(await storedReports(dataSource)).toMatchObject([
      { targetType: 'user', targetId: user.id, targetUserId: user.id, text: null },
    ]);
  });

  test('stores a report of a user even when blocked', async ({
    dataSource,
    reporter,
    newMember,
  }) => {
    const user = await newMember();
    await reporter.blocks(user);

    await reporter.reported({ targetType: 'user', targetId: user.id, reason: 'other' });

    expect(await storedReports(dataSource)).toHaveLength(1);
  });

  test('stores a report of a review the reporter may see', async ({
    dataSource,
    reporter,
    newMember,
    content,
  }) => {
    const reader = await newMember();
    await reporter.follows(reader);
    const readingId = await content.review(reader.id);

    await reporter.reported({ targetType: 'review', targetId: readingId, reason: 'inappropriate' });

    expect(await storedReports(dataSource)).toMatchObject([
      { targetType: 'review', targetId: readingId, targetUserId: reader.id },
    ]);
  });

  test("stores a report of an insight on the reporter's own reading", async ({
    dataSource,
    reporter,
    newMember,
    content,
  }) => {
    const author = await newMember();
    const insightId = await content.insight({ readerId: reporter.id, authorId: author.id });

    await reporter.reported({ targetType: 'insight', targetId: insightId, reason: 'offensive' });

    expect(await storedReports(dataSource)).toMatchObject([
      { targetType: 'insight', targetId: insightId, targetUserId: author.id },
    ]);
  });

  test('stores one report per reporter and target, answering 204 again', async ({
    dataSource,
    reporter,
    newMember,
  }) => {
    const user = await newMember();

    await reporter.reported({ targetType: 'user', targetId: user.id, reason: 'spam' });
    await reporter.reported({ targetType: 'user', targetId: user.id, reason: 'other' });

    expect(await storedReports(dataSource)).toMatchObject([{ reason: 'spam' }]);
  });

  test('answers 204 again for a report of content removed since', async ({
    app,
    dataSource,
    reporter,
    newMember,
    content,
  }) => {
    const author = await newMember();
    const postId = await content.post(author.id);
    const report = { targetType: 'post', targetId: postId, reason: 'spam' };
    await reporter.reported(report);
    const removal = await runModerationCommand(app.get<ReportDesk>(REPORT_DESK), {
      kind: 'remove',
      targetType: 'post',
      targetId: postId,
    });

    const again = await reporter.report(report);

    expect(removal.exitCode).toBe(0);
    expect(again.status).toBe(204);
    expect(await storedReports(dataSource)).toMatchObject([{ targetId: postId, resolved: true }]);
  });

  test('answers the 404 of the owning module for unknown or invisible content', async ({
    dataSource,
    reporter,
    newMember,
    newMemberWithoutProfile,
    content,
  }) => {
    const stranger = await newMember();
    const blocker = await newMember();
    const other = await newMember();
    await blocker.blocks(reporter);
    const blockedPost = await content.post(blocker.id);
    const hiddenReview = await content.review(stranger.id);
    const foreignInsight = await content.insight({ readerId: stranger.id, authorId: other.id });
    const withoutProfile = await newMemberWithoutProfile();

    const responses = await Promise.all(
      [
        { targetType: 'post', targetId: randomUUID() },
        { targetType: 'post', targetId: blockedPost },
        { targetType: 'user', targetId: randomUUID() },
        { targetType: 'user', targetId: withoutProfile.id },
        { targetType: 'review', targetId: hiddenReview },
        { targetType: 'insight', targetId: foreignInsight },
      ].map((target) => reporter.report({ ...target, reason: 'spam' })),
    );

    expect(responses.map(({ status }) => status)).toEqual(Array(6).fill(404));
    expect(responses.map(({ body }) => codeOf(body))).toEqual([
      'post_not_found',
      'post_not_found',
      'profile_not_found',
      'profile_not_found',
      'review_not_found',
      'insight_not_found',
    ]);
    expect(await storedReports(dataSource)).toEqual([]);
  });

  test('answers 409 cannot_report_own_content for own content and the own profile', async ({
    dataSource,
    reporter,
    newMember,
    content,
  }) => {
    const reader = await newMember();
    const targets = [
      { targetType: 'user', targetId: reporter.id },
      { targetType: 'post', targetId: await content.post(reporter.id) },
      { targetType: 'review', targetId: await content.review(reporter.id) },
      {
        targetType: 'insight',
        targetId: await content.insight({ readerId: reader.id, authorId: reporter.id }),
      },
    ];

    const responses = await Promise.all(
      targets.map((target) => reporter.report({ ...target, reason: 'spam' })),
    );

    expect(responses.map(({ status }) => status)).toEqual(Array(4).fill(409));
    expect(responses[0]?.body).toStrictEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'You cannot report your own content or profile.',
      instance: REPORTS_ROUTE,
      code: 'cannot_report_own_content',
    });
    expect(responses.map(({ body }) => codeOf(body))).toEqual(
      Array(4).fill('cannot_report_own_content'),
    );
    expect(await storedReports(dataSource)).toEqual([]);
  });

  test('answers 400 validation_failed for invalid input', async ({ reporter, newMember }) => {
    const user = await newMember();
    const valid = { targetType: 'user', targetId: user.id, reason: 'spam' };

    const responses = await Promise.all(
      [
        { ...valid, targetType: 'book' },
        { ...valid, reason: 'boring' },
        { ...valid, targetId: 'jana' },
        { ...valid, text: 'á'.repeat(501) },
        { targetType: 'user', targetId: user.id },
      ].map((body) => reporter.report(body)),
    );
    const withNul = await reporter.report({ ...valid, text: 'spam\u0000here' });
    const longest = await reporter.report({ ...valid, text: 'á'.repeat(500) });

    expect(responses.map(({ status }) => status)).toEqual(Array(5).fill(400));
    expect(responses.map(({ body }) => codeOf(body))).toEqual(Array(5).fill('validation_failed'));
    expect(withNul.status).toBe(400);
    expect(withNul.body).toMatchObject({
      code: 'validation_failed',
      errors: [{ path: 'text', code: 'invalid_format' }],
    });
    expect(longest.status).toBe(204);
  });
});
