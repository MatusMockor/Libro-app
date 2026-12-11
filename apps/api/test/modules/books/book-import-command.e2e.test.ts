import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect } from 'vitest';
import { BOOK_IMPORT_USAGE, parseBookImportCommand } from '../../../src/cli/book-import-command.js';
import { syntheticIsbn13 } from '../../../src/modules/books/factories/synthetic-isbn13.js';
import { test as base } from '../../support/integration-test.js';
import { catalogueTotals } from './catalogue-snapshot.js';
import { DumpDirectory, type MarcBook } from './marc-dump.js';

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
      ['--import', '@oxc-node/core/register', 'src/cli/import-books.ts', ...args],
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

const BOOKS: readonly MarcBook[] = [
  { title: 'Matky', isbns: [syntheticIsbn13(21)], author: { name: 'Rankov, Pavol,' } },
  { title: 'Die Verwandlung', isbns: [syntheticIsbn13(22)], language: 'ger' },
];

const test = base.extend('dumps', async ({}, { onCleanup }) => {
  const dumps = await DumpDirectory.create();
  onCleanup(() => dumps.remove());

  return dumps;
});

describe('parseBookImportCommand', () => {
  test('parses the source, the file, the languages and --restart', () => {
    expect(parseBookImportCommand(['nkp_skc', 'skc.xml.gz'])).toEqual({
      source: 'nkp_skc',
      input: resolve('skc.xml.gz'),
      languages: ['sk', 'cs', 'en'],
      restart: false,
    });
    expect(
      parseBookImportCommand(['--restart', 'nkp_cnb', '--languages', 'SK, cs', 'cnb.xml']),
    ).toEqual({
      source: 'nkp_cnb',
      input: resolve('cnb.xml'),
      languages: ['sk', 'cs'],
      restart: true,
    });
  });

  test('refuses anything else', () => {
    expect(
      [
        [],
        ['nkp_cnb'],
        ['unknown', 'file.xml'],
        ['nkp_cnb', 'a.xml', 'b.xml'],
        ['nkp_cnb', '--other'],
        ['nkp_cnb', 'a.xml', '--languages'],
        ['nkp_cnb', 'a.xml', '--languages', 'slo'],
        ['nkp_cnb', 'a.xml', '--languages', 'xx'],
        ['nkp_cnb', 'a.xml', '--languages', 'cs', '--languages'],
        ['nkp_cnb', 'a.xml', '--languages', 'cs', '--languages', 'sk'],
        ['nkp_cnb', 'a.xml', '--languages', '--restart'],
      ].map((args) => parseBookImportCommand(args)),
    ).toEqual(Array(11).fill(undefined));
  });
});

describe('pnpm books:import', () => {
  test(
    'imports a dump, logs the counts and adds nothing when run again',
    { timeout: CLI_TEST_TIMEOUT_MS },
    async ({ dataSource, dumps }) => {
      const input = await dumps.xml('cnb.xml', BOOKS);

      const first = await runCommand('nkp_cnb', input);
      const second = await runCommand('nkp_cnb', input);

      expect(first.exitCode).toBe(0);
      expect(first.output).toContain(
        'Imported 2 records of nkp_cnb: 1 works created, 0 merged into existing works, 0 already in the catalogue, 1 filtered, 0 malformed, 0 conflicting',
      );
      expect(second.exitCode).toBe(0);
      expect(second.output).toContain(
        '0 works created, 0 merged into existing works, 1 already in the catalogue',
      );
      expect(await catalogueTotals(dataSource)).toEqual({ works: 1, editions: 1, authors: 1 });
    },
  );

  test(
    'prints the usage and exits with 1 for wrong arguments or a missing file',
    { timeout: CLI_TEST_TIMEOUT_MS },
    async ({ dumps }) => {
      const usage = await runCommand('nkp_cnb');
      const missing = await runCommand('nkp_cnb', `${await dumps.xml('cnb.xml', [])}.missing`);

      expect(usage).toMatchObject({ exitCode: 1 });
      expect(usage.output).toContain(BOOK_IMPORT_USAGE);
      expect(missing.exitCode).toBe(1);
      expect(missing.output).toContain('ENOENT');
    },
  );
});
