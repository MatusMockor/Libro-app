import { randomUUID } from 'node:crypto';
import { describe, expect } from 'vitest';
import {
  arrangeReading,
  arrangeWantedBook,
  arrangeWork,
  codeOf,
  errorsOf,
  LIBRARY_ROUTE,
  test,
  workIdsOf,
  type Reader,
  type Shelf,
} from './library.fixture.js';

const at = (day: number): Date => new Date(Date.UTC(2026, 9, day, 8, 0, 0));

async function allPages(reader: Reader, shelf: Shelf, limit: number): Promise<string[][]> {
  const pages: string[][] = [];
  let offset: number | null = 0;
  for (let round = 0; round < 20 && offset !== null; round += 1) {
    const page = await reader.shelf(shelf, `&limit=${String(limit)}&offset=${String(offset)}`);
    pages.push(workIdsOf(page));
    offset = page.nextOffset;
  }

  return pages;
}

describe('GET /v1/me/library?shelf=want_to_read', () => {
  test('lists the books newest added first and pages with the offset', async ({
    reader,
    factories,
  }) => {
    const workIds = [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    for (const [index, workId] of workIds.entries()) {
      await arrangeWantedBook(factories, { userId: reader.id, workId, createdAt: at(index + 1) });
    }

    const pages = await allPages(reader, 'want_to_read', 2);

    expect(pages).toEqual([[workIds[4], workIds[3]], [workIds[2], workIds[1]], [workIds[0]]]);
  });

  test('shows book null for a work no longer in the catalogue', async ({ reader, factories }) => {
    const workId = randomUUID();
    await arrangeWantedBook(factories, { userId: reader.id, workId, createdAt: at(3) });

    const { items } = await reader.shelf('want_to_read');

    expect(items).toStrictEqual([
      {
        workId,
        book: null,
        addedAt: at(3).toISOString(),
        readingId: null,
        startedAt: null,
        finishedAt: null,
      },
    ]);
  });

  test('ends paging at the offset limit', async ({ reader, dataSource }) => {
    await dataSource.query(
      `INSERT INTO library.want_to_read (user_id, work_id, created_at)
       SELECT $1, gen_random_uuid(), now() - make_interval(secs => serial)
       FROM generate_series(1, 1002) AS serial`,
      [reader.id],
    );

    const beforeLimit = await reader.shelf('want_to_read', '&limit=1&offset=999');
    const atLimit = await reader.shelf('want_to_read', '&limit=1&offset=1000');

    expect(beforeLimit.nextOffset).toBe(1000);
    expect(atLimit.items).toHaveLength(1);
    expect(atLimit.nextOffset).toBeNull();
  });
});

describe('GET /v1/me/library?shelf=reading', () => {
  test('lists the readings in progress most recently started first', async ({
    reader,
    factories,
  }) => {
    const older = await arrangeWork(factories, { title: 'Proces', authors: ['Franz Kafka'] });
    const newer = await arrangeWork(factories);
    const olderReading = await arrangeReading(factories, {
      userId: reader.id,
      workId: older.id,
      startedAt: at(1),
    });
    const newerReading = await arrangeReading(factories, {
      userId: reader.id,
      workId: newer.id,
      startedAt: at(2),
    });
    await arrangeReading(factories, {
      userId: reader.id,
      workId: randomUUID(),
      startedAt: at(3),
      finishedAt: at(4),
    });

    const page = await reader.shelf('reading');

    expect(page.nextOffset).toBeNull();
    expect(page.items.map(({ readingId }) => readingId)).toEqual([
      newerReading.id,
      olderReading.id,
    ]);
    expect(page.items[1]).toStrictEqual({
      workId: older.id,
      book: {
        id: older.id,
        title: 'Proces',
        authors: [{ id: expect.any(String) as string, name: 'Franz Kafka' }],
      },
      addedAt: null,
      readingId: olderReading.id,
      startedAt: at(1).toISOString(),
      finishedAt: null,
    });
  });

  test('pages with the offset', async ({ reader, factories }) => {
    const workIds = [randomUUID(), randomUUID(), randomUUID()];
    for (const [index, workId] of workIds.entries()) {
      await arrangeReading(factories, { userId: reader.id, workId, startedAt: at(index + 1) });
    }

    const pages = await allPages(reader, 'reading', 2);

    expect(pages).toEqual([[workIds[2], workIds[1]], [workIds[0]]]);
  });
});

describe('GET /v1/me/library?shelf=read', () => {
  test('lists every finished book once, with its latest reading, most recently finished first', async ({
    reader,
    factories,
  }) => {
    const reread = await arrangeWork(factories);
    const once = await arrangeWork(factories);
    await arrangeReading(factories, {
      userId: reader.id,
      workId: reread.id,
      startedAt: at(1),
      finishedAt: at(2),
    });
    const onceReading = await arrangeReading(factories, {
      userId: reader.id,
      workId: once.id,
      startedAt: at(3),
      finishedAt: at(4),
    });
    const latest = await arrangeReading(factories, {
      userId: reader.id,
      workId: reread.id,
      startedAt: at(5),
      finishedAt: at(6),
    });
    await arrangeReading(factories, { userId: reader.id, workId: reread.id, startedAt: at(7) });

    const page = await reader.shelf('read');

    expect(page.nextOffset).toBeNull();
    expect(page.items.map(({ readingId }) => readingId)).toEqual([latest.id, onceReading.id]);
    expect(page.items[0]).toStrictEqual({
      workId: reread.id,
      book: {
        id: reread.id,
        title: reread.title,
        authors: [{ id: expect.any(String) as string, name: expect.any(String) as string }],
      },
      addedAt: null,
      readingId: latest.id,
      startedAt: at(5).toISOString(),
      finishedAt: at(6).toISOString(),
    });
  });

  test('pages by book, not by reading', async ({ reader, factories }) => {
    const workIds = [randomUUID(), randomUUID(), randomUUID()];
    for (const [index, workId] of workIds.entries()) {
      for (const reread of [0, 1]) {
        const day = index * 4 + reread * 2 + 1;
        await arrangeReading(factories, {
          userId: reader.id,
          workId,
          startedAt: at(day),
          finishedAt: at(day + 1),
        });
      }
    }

    const pages = await allPages(reader, 'read', 2);

    expect(pages).toEqual([[workIds[2], workIds[1]], [workIds[0]]]);
  });
});

describe.for(['want_to_read', 'reading', 'read'] as const)(
  'GET /v1/me/library?shelf=%s',
  (shelf) => {
    test("never shows other readers' books", async ({ reader, newReader, factories }) => {
      const other = await newReader();
      const workId = randomUUID();
      await arrangeWantedBook(factories, { userId: other.id, workId });
      await arrangeReading(factories, { userId: other.id, workId, startedAt: at(1) });
      await arrangeReading(factories, {
        userId: other.id,
        workId,
        startedAt: at(1),
        finishedAt: at(2),
      });

      const page = await reader.shelf(shelf);

      expect(page).toStrictEqual({ items: [], nextOffset: null });
    });
  },
);

describe('GET /v1/me/library', () => {
  test.for([
    ['', [{ path: 'shelf', code: 'invalid_value' }]],
    ['shelf=wishlist', [{ path: 'shelf', code: 'invalid_value' }]],
    ['shelf=read&limit=0', [{ path: 'limit', code: 'too_small' }]],
    ['shelf=read&limit=51', [{ path: 'limit', code: 'too_big' }]],
    ['shelf=read&limit=2.5', [{ path: 'limit', code: 'invalid_type' }]],
    ['shelf=read&offset=-1', [{ path: 'offset', code: 'too_small' }]],
    ['shelf=read&offset=1001', [{ path: 'offset', code: 'too_big' }]],
  ] as const)('answers 400 validation_failed for "%s"', async ([query, errors], { reader }) => {
    const response = await reader.get(`${LIBRARY_ROUTE}?${query}`);

    expect(response.status).toBe(400);
    expect(codeOf(response.body)).toBe('validation_failed');
    expect(errorsOf(response.body)).toEqual(errors);
  });

  test('answers 401 authentication_required without an access token', async ({ http }) => {
    const response = await http.get(`${LIBRARY_ROUTE}?shelf=read`);

    expect(response.status).toBe(401);
    expect(codeOf(response.body)).toBe('authentication_required');
  });
});
