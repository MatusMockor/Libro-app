import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect } from 'vitest';
import {
  MODERATION_USAGE,
  parseModerationCommand,
  runModerationCommand,
} from '../../../src/cli/moderation-command.js';
import type { ReportFactoryMeta } from '../../../src/modules/moderation/factories/report.factory.js';
import { REPORT_DESK, type ReportDesk } from '../../../src/modules/moderation/index.js';
import { ReportEntity } from '../../../src/modules/moderation/persistence/report.entity.js';
import { storedReports, test as base } from './moderation.fixture.js';

const API_ROOT = resolve(import.meta.dirname, '../../..');

const CLI_TIMEOUT_MS = 60_000;

const CLI_TEST_TIMEOUT_MS = 120_000;

const execute = promisify(execFile);

interface CommandOutput {
  readonly exitCode: number;
  readonly output: string;
}

async function runCommand(...args: readonly string[]): Promise<CommandOutput> {
  try {
    const { stdout, stderr } = await execute(
      'node',
      ['--import', '@oxc-node/core/register', 'src/cli/moderate.ts', ...args],
      { cwd: API_ROOT, env: process.env, timeout: CLI_TIMEOUT_MS },
    );

    return { exitCode: 0, output: `${stdout}${stderr}` };
  } catch (error) {
    const failed = error as { code?: number; stdout?: string; stderr?: string };

    return {
      exitCode: failed.code ?? -1,
      output: `${failed.stdout ?? ''}${failed.stderr ?? ''}`,
    };
  }
}

const test = base.extend('desk', { scope: 'file' }, ({ app }) => app.get<ReportDesk>(REPORT_DESK));

describe('parseModerationCommand', () => {
  test('parses the three commands and refuses anything else', () => {
    const id = randomUUID();

    expect(parseModerationCommand(['reports'])).toEqual({ kind: 'reports' });
    expect(parseModerationCommand(['remove', 'post', id.toUpperCase()])).toEqual({
      kind: 'remove',
      targetType: 'post',
      targetId: id,
    });
    expect(parseModerationCommand(['resolve', id])).toEqual({ kind: 'resolve', reportId: id });
    expect(
      [
        [],
        ['reports', 'extra'],
        ['remove', 'user', id],
        ['remove', 'post', 'not-a-uuid'],
        ['remove', 'post'],
        ['resolve'],
        ['resolve', 'nope'],
        ['delete', id],
      ].map((args) => parseModerationCommand(args)),
    ).toEqual(Array(8).fill(undefined));
  });
});

describe('moderation commands', () => {
  test('lists open reports oldest first with the count per target', async ({
    desk,
    reporter,
    newMember,
    content,
  }) => {
    const second = await newMember();
    const author = await newMember();
    const postId = await content.post(author.id);
    await reporter.reported({ targetType: 'post', targetId: postId, reason: 'spam' });
    await second.reported({
      targetType: 'post',
      targetId: postId,
      reason: 'offensive',
      text: 'Nadavky',
    });
    await reporter.reported({ targetType: 'user', targetId: author.id, reason: 'other' });

    const { exitCode, message } = await runModerationCommand(desk, { kind: 'reports' });
    const lines = message.split('\n');

    expect(exitCode).toBe(0);
    expect(lines[0]).toBe('The oldest 3 of 3 open reports:');
    expect(lines.slice(1).map((line) => line.split(' | ').slice(2))).toEqual([
      [`post ${postId}`, `owner ${author.id}`, 'reason spam', 'open reports of this target 2'],
      [
        `post ${postId}`,
        `owner ${author.id}`,
        'reason offensive',
        'open reports of this target 2',
        'text "Nadavky"',
      ],
      [`user ${author.id}`, `owner ${author.id}`, 'reason other', 'open reports of this target 1'],
    ]);
  });

  test('lists the oldest 200 of more open reports with the total', async ({
    desk,
    dataSource,
    factories,
  }) => {
    const factory = factories.get<ReportEntity, ReportFactoryMeta>(ReportEntity);
    const reports: ReportEntity[] = [];
    for (let made = 0; made < 201; made += 1) {
      reports.push(await factory.make());
    }
    await dataSource.getRepository(ReportEntity).save(reports);

    const { exitCode, message } = await runModerationCommand(desk, { kind: 'reports' });
    const lines = message.split('\n');

    expect(exitCode).toBe(0);
    expect(lines[0]).toBe('The oldest 200 of 201 open reports:');
    expect(lines).toHaveLength(201);
  });

  test('says when there is no open report', async ({ desk }) => {
    expect(await runModerationCommand(desk, { kind: 'reports' })).toEqual({
      exitCode: 0,
      message: 'No open reports',
    });
  });

  test('removes reported content of every kind and resolves its open reports', async ({
    dataSource,
    desk,
    reporter,
    newMember,
    content,
  }) => {
    const author = await newMember();
    await reporter.follows(author);
    const postId = await content.post(author.id);
    const readingId = await content.review(author.id);
    const insightId = await content.insight({ readerId: reporter.id, authorId: author.id });
    await reporter.reported({ targetType: 'post', targetId: postId, reason: 'spam' });
    await reporter.reported({ targetType: 'review', targetId: readingId, reason: 'spam' });
    await reporter.reported({ targetType: 'insight', targetId: insightId, reason: 'spam' });
    await reporter.reported({ targetType: 'user', targetId: author.id, reason: 'spam' });

    const results = [
      await runModerationCommand(desk, { kind: 'remove', targetType: 'post', targetId: postId }),
      await runModerationCommand(desk, {
        kind: 'remove',
        targetType: 'review',
        targetId: readingId,
      }),
      await runModerationCommand(desk, {
        kind: 'remove',
        targetType: 'insight',
        targetId: insightId,
      }),
    ];

    expect(results.map(({ exitCode }) => exitCode)).toEqual([0, 0, 0]);
    expect(results[0]?.message).toBe(`Removed post ${postId} and resolved its open reports`);
    expect((await reporter.get(`/v1/posts/${postId}`)).status).toBe(404);
    expect((await reporter.get(`/v1/readings/${readingId}/review`)).status).toBe(404);
    expect(
      await dataSource.query('SELECT id FROM encouragements.insights WHERE id = $1', [insightId]),
    ).toEqual([]);
    expect(
      (await storedReports(dataSource)).map(({ targetType, resolved }) => [targetType, resolved]),
    ).toEqual([
      ['post', true],
      ['review', true],
      ['insight', true],
      ['user', false],
    ]);
  });

  test('resolves the reports of content already gone and fails for unknown content', async ({
    dataSource,
    desk,
    reporter,
    newMember,
    content,
  }) => {
    const author = await newMember();
    const postId = await content.post(author.id);
    await reporter.reported({ targetType: 'post', targetId: postId, reason: 'spam' });
    await dataSource.query('DELETE FROM feed.posts WHERE id = $1', [postId]);
    const unknown = randomUUID();

    const gone = await runModerationCommand(desk, {
      kind: 'remove',
      targetType: 'post',
      targetId: postId,
    });
    const missing = await runModerationCommand(desk, {
      kind: 'remove',
      targetType: 'review',
      targetId: unknown,
    });

    expect(gone).toEqual({
      exitCode: 0,
      message: `post ${postId} was already gone; resolved its open reports`,
    });
    expect(missing).toEqual({
      exitCode: 1,
      message: `No review ${unknown} was found and no open report names it`,
    });
    expect(await storedReports(dataSource)).toMatchObject([{ resolved: true }]);
  });

  test('resolves one report, once, and fails for an unknown report', async ({
    dataSource,
    desk,
    reporter,
    newMember,
  }) => {
    const user = await newMember();
    await reporter.reported({ targetType: 'user', targetId: user.id, reason: 'spam' });
    const [{ id }] = await dataSource.query<[{ id: string }]>('SELECT id FROM moderation.reports');
    const unknown = randomUUID();

    const results = [
      await runModerationCommand(desk, { kind: 'resolve', reportId: id }),
      await runModerationCommand(desk, { kind: 'resolve', reportId: id }),
      await runModerationCommand(desk, { kind: 'resolve', reportId: unknown }),
    ];

    expect(results).toEqual([
      { exitCode: 0, message: `Report ${id} is resolved` },
      { exitCode: 0, message: `Report ${id} was already resolved; nothing changed` },
      { exitCode: 1, message: `No report has the id ${unknown}` },
    ]);
    expect(await runModerationCommand(desk, { kind: 'reports' })).toMatchObject({
      message: 'No open reports',
    });
  });

  test(
    'runs as the moderation commands',
    { timeout: CLI_TEST_TIMEOUT_MS },
    async ({ reporter, newMember }) => {
      const user = await newMember();
      await reporter.reported({ targetType: 'user', targetId: user.id, reason: 'spam' });

      const reports = await runCommand('reports');
      const unknown = await runCommand('resolve', randomUUID());
      const usage = await runCommand('remove', 'user', user.id);

      expect(reports.exitCode).toBe(0);
      expect(reports.output).toContain(`user ${user.id}`);
      expect(unknown.exitCode).toBe(1);
      expect(unknown.output).toContain('No report has the id');
      expect(usage.exitCode).toBe(1);
      expect(usage.output).toContain(MODERATION_USAGE.split('\n')[0]);
    },
  );
});
