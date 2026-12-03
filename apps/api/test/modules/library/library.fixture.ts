import type { Agent, Test } from 'supertest';
import type { DataSource } from 'typeorm';
import type { SeederFactoryManager } from 'typeorm-extension';
import { expect } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { WorkFactoryMeta } from '../../../src/modules/books/factories/work.factory.js';
import { WorkEntity } from '../../../src/modules/books/persistence/work.entity.js';
import type { WantToReadFactoryMeta } from '../../../src/modules/library/factories/want-to-read.factory.js';
import type { LibraryPageResponse } from '../../../src/modules/library/http/library-page.response.js';
import { WantToReadEntity } from '../../../src/modules/library/persistence/want-to-read.entity.js';
import type { ReadingFactoryMeta } from '../../../src/modules/reading-sessions/factories/reading.factory.js';
import type { ReadingSessionResponse } from '../../../src/modules/reading-sessions/http/reading-session.response.js';
import { ReadingEntity } from '../../../src/modules/reading-sessions/persistence/reading.entity.js';
import { integrationTest } from '../../support/integration-test.js';
import type { SignIn } from '../../support/sign-in.js';

export const LIBRARY_ROUTE = '/v1/me/library';

export const wantToReadRoute = (workId: string): string =>
  `${LIBRARY_ROUTE}/want-to-read/${workId}`;

export type Shelf = 'want_to_read' | 'reading' | 'read';

export interface Reader {
  readonly id: string;
  get(path: string): Test;
  want(workId: string): Test;
  unwant(workId: string): Test;
  wants(...workIds: readonly string[]): Promise<void>;
  shelf(shelf: Shelf, query?: string): Promise<LibraryPageResponse>;
  startReading(workId: string): Promise<ReadingSessionResponse>;
}

export type NewReader = () => Promise<Reader>;

export interface StoredWantedBook {
  readonly userId: string;
  readonly workId: string;
}

export function codeOf(body: unknown): string | undefined {
  return (body as ProblemDetails).code;
}

export function errorsOf(body: unknown): { path: string; code: string }[] | undefined {
  return (body as ProblemDetails).errors?.map(({ path, code }) => ({ path, code }));
}

export function workIdsOf({ items }: LibraryPageResponse): string[] {
  return items.map(({ workId }) => workId);
}

function readerOf(http: Agent, id: string, authorization: string): Reader {
  const reader: Reader = {
    id,
    get: (path) => http.get(path).set('Authorization', authorization),
    want: (workId) => http.put(wantToReadRoute(workId)).set('Authorization', authorization),
    unwant: (workId) => http.delete(wantToReadRoute(workId)).set('Authorization', authorization),
    wants: async (...workIds) => {
      for (const workId of workIds) {
        const response = await reader.want(workId);
        expect(response.status, `PUT ${wantToReadRoute(workId)}`).toBe(204);
      }
    },
    shelf: async (shelf, query = '') => {
      const path = `${LIBRARY_ROUTE}?shelf=${shelf}${query}`;
      const response = await reader.get(path);
      expect(response.status, `GET ${path}`).toBe(200);

      return response.body as LibraryPageResponse;
    },
    startReading: async (workId) => {
      const response = await http
        .post('/v1/reading-sessions')
        .set('Authorization', authorization)
        .send({ workId });
      expect(response.status, 'start reading').toBe(201);

      return response.body as ReadingSessionResponse;
    },
  };

  return reader;
}

export function arrangeWork(
  factories: SeederFactoryManager,
  meta: WorkFactoryMeta = {},
): Promise<WorkEntity> {
  return factories.get<WorkEntity, WorkFactoryMeta>(WorkEntity).setMeta(meta).save();
}

export async function arrangeWorks(
  factories: SeederFactoryManager,
  count: number,
): Promise<string[]> {
  const workIds: string[] = [];
  for (let made = 0; made < count; made += 1) {
    workIds.push((await arrangeWork(factories)).id);
  }

  return workIds;
}

export function arrangeWantedBook(
  factories: SeederFactoryManager,
  meta: WantToReadFactoryMeta,
): Promise<WantToReadEntity> {
  return factories
    .get<WantToReadEntity, WantToReadFactoryMeta>(WantToReadEntity)
    .setMeta(meta)
    .save();
}

export async function arrangeWantedBooks(
  factories: SeederFactoryManager,
  dataSource: DataSource,
  userId: string,
  count: number,
): Promise<void> {
  const wanted = factories.get<WantToReadEntity, WantToReadFactoryMeta>(WantToReadEntity);
  const rows: WantToReadEntity[] = [];
  for (let made = 0; made < count; made += 1) {
    rows.push(await wanted.make({ userId }));
  }

  await dataSource.getRepository(WantToReadEntity).save(rows, { chunk: 500 });
}

export function arrangeReading(
  factories: SeederFactoryManager,
  meta: ReadingFactoryMeta,
): Promise<ReadingEntity> {
  return factories.get<ReadingEntity, ReadingFactoryMeta>(ReadingEntity).setMeta(meta).save();
}

export function storedWantedBooks(dataSource: DataSource): Promise<StoredWantedBook[]> {
  return dataSource.query<StoredWantedBook[]>(
    `SELECT user_id AS "userId", work_id AS "workId"
     FROM library.want_to_read
     ORDER BY user_id, work_id`,
  );
}

export async function wantedBookCount(dataSource: DataSource, userId: string): Promise<number> {
  const [{ count }] = await dataSource.query<[{ count: number }]>(
    'SELECT count(*)::int AS count FROM library.want_to_read WHERE user_id = $1',
    [userId],
  );

  return count;
}

function newReaderWith(http: Agent, signIn: SignIn): NewReader {
  return async () => {
    const { id, authorization } = await signIn();

    return readerOf(http, id, authorization);
  };
}

export const test = integrationTest()
  .extend('newReader', ({ http, signIn }) => newReaderWith(http, signIn))
  .extend('reader', ({ newReader }) => newReader());
