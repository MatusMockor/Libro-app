import { randomUUID } from 'node:crypto';
import { describe, expect } from 'vitest';
import { MAX_WANT_TO_READ } from '../../../src/modules/library/index.js';
import {
  arrangeWantedBook,
  arrangeWantedBooks,
  arrangeWork,
  arrangeWorks,
  codeOf,
  errorsOf,
  storedWantedBooks,
  test,
  wantedBookCount,
  wantToReadRoute,
  workIdsOf,
} from './library.fixture.js';

describe('PUT /v1/me/library/want-to-read/:workId', () => {
  test('puts the book on the want to read shelf with the book summary', async ({
    reader,
    factories,
  }) => {
    const work = await arrangeWork(factories, { title: 'Proces', authors: ['Franz Kafka'] });

    const response = await reader.want(work.id);
    const page = await reader.shelf('want_to_read');

    expect(response.status).toBe(204);
    expect(page.nextOffset).toBeNull();
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toStrictEqual({
      workId: work.id,
      book: {
        id: work.id,
        title: 'Proces',
        authors: [{ id: expect.any(String) as string, name: 'Franz Kafka' }],
      },
      addedAt: expect.any(String) as string,
      readingId: null,
      startedAt: null,
      finishedAt: null,
    });
  });

  test('is idempotent and keeps the time the book was first added', async ({
    reader,
    factories,
  }) => {
    const [first, second] = await arrangeWorks(factories, 2);
    await reader.wants(first ?? '', second ?? '');
    const before = await reader.shelf('want_to_read');

    const response = await reader.want(first ?? '');
    const after = await reader.shelf('want_to_read');

    expect(response.status).toBe(204);
    expect(after).toStrictEqual(before);
    expect(workIdsOf(after)).toEqual([second, first]);
  });

  test('accepts the work id in upper case', async ({ reader, factories }) => {
    const work = await arrangeWork(factories);

    const response = await reader.want(work.id.toUpperCase());

    expect(response.status).toBe(204);
    expect(workIdsOf(await reader.shelf('want_to_read'))).toEqual([work.id]);
  });

  test('answers 404 book_not_found for a book not in the catalogue', async ({
    reader,
    dataSource,
  }) => {
    const workId = randomUUID();

    const response = await reader.want(workId);

    expect(response.status).toBe(404);
    expect(codeOf(response.body)).toBe('book_not_found');
    expect(await storedWantedBooks(dataSource)).toEqual([]);
  });

  test('answers 409 want_to_read_limit_reached for a book over the limit', async ({
    reader,
    factories,
    dataSource,
  }) => {
    await arrangeWantedBooks(factories, dataSource, reader.id, MAX_WANT_TO_READ);
    const work = await arrangeWork(factories);

    const response = await reader.want(work.id);

    expect(response.status).toBe(409);
    expect(response.body).toStrictEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'The want to read shelf holds at most 500 books; remove some before adding more.',
      instance: wantToReadRoute(work.id),
      code: 'want_to_read_limit_reached',
    });
    expect(await wantedBookCount(dataSource, reader.id)).toBe(MAX_WANT_TO_READ);
  });

  test('still answers 204 for a book already on the full shelf', async ({
    reader,
    factories,
    dataSource,
  }) => {
    const work = await arrangeWork(factories);
    await reader.wants(work.id);
    await arrangeWantedBooks(factories, dataSource, reader.id, MAX_WANT_TO_READ - 1);

    const response = await reader.want(work.id);

    expect(response.status).toBe(204);
    expect(await wantedBookCount(dataSource, reader.id)).toBe(MAX_WANT_TO_READ);
  });

  test('adds again after a removal below the limit', async ({ reader, factories, dataSource }) => {
    const removed = await arrangeWork(factories);
    await reader.wants(removed.id);
    await arrangeWantedBooks(factories, dataSource, reader.id, MAX_WANT_TO_READ - 1);
    const work = await arrangeWork(factories);

    await reader.unwant(removed.id);
    const response = await reader.want(work.id);

    expect(response.status).toBe(204);
    expect(await wantedBookCount(dataSource, reader.id)).toBe(MAX_WANT_TO_READ);
  });

  test('lets only one of two concurrent additions take the last place', async ({
    reader,
    factories,
    dataSource,
  }) => {
    await arrangeWantedBooks(factories, dataSource, reader.id, MAX_WANT_TO_READ - 1);
    const [first, second] = await arrangeWorks(factories, 2);

    const responses = await Promise.all([reader.want(first ?? ''), reader.want(second ?? '')]);

    expect(responses.map(({ status }) => status).toSorted()).toEqual([204, 409]);
    expect(await wantedBookCount(dataSource, reader.id)).toBe(MAX_WANT_TO_READ);
  });

  test("does not count other readers' books towards the limit", async ({
    reader,
    newReader,
    factories,
    dataSource,
  }) => {
    const other = await newReader();
    await arrangeWantedBooks(factories, dataSource, other.id, MAX_WANT_TO_READ);
    const work = await arrangeWork(factories);

    const response = await reader.want(work.id);

    expect(response.status).toBe(204);
  });

  test('answers 400 validation_failed for a work id that is not a UUID', async ({ reader }) => {
    const response = await reader.want('kafka');

    expect(response.status).toBe(400);
    expect(errorsOf(response.body)).toEqual([{ path: 'workId', code: 'invalid_format' }]);
  });

  test('answers 401 authentication_required without an access token', async ({ http }) => {
    const response = await http.put(wantToReadRoute(randomUUID()));

    expect(response.status).toBe(401);
    expect(codeOf(response.body)).toBe('authentication_required');
  });
});

describe('DELETE /v1/me/library/want-to-read/:workId', () => {
  test('removes the book, idempotently, and keeps the others', async ({
    reader,
    newReader,
    factories,
  }) => {
    const other = await newReader();
    const [removed, kept] = await arrangeWorks(factories, 2);
    await reader.wants(removed ?? '', kept ?? '');
    await other.wants(removed ?? '');

    const first = await reader.unwant(removed ?? '');
    const second = await reader.unwant(removed ?? '');

    expect([first.status, second.status]).toEqual([204, 204]);
    expect(workIdsOf(await reader.shelf('want_to_read'))).toEqual([kept]);
    expect(workIdsOf(await other.shelf('want_to_read'))).toEqual([removed]);
  });

  test('answers 204 for a book that is not in the catalogue', async ({ reader, factories }) => {
    const workId = randomUUID();
    await arrangeWantedBook(factories, { userId: reader.id, workId });

    const response = await reader.unwant(workId);

    expect(response.status).toBe(204);
    expect((await reader.shelf('want_to_read')).items).toEqual([]);
  });

  test('answers 400 validation_failed for a work id that is not a UUID', async ({ reader }) => {
    const response = await reader.unwant('kafka');

    expect(response.status).toBe(400);
    expect(errorsOf(response.body)).toEqual([{ path: 'workId', code: 'invalid_format' }]);
  });

  test('answers 401 authentication_required without an access token', async ({ http }) => {
    const response = await http.delete(wantToReadRoute(randomUUID()));

    expect(response.status).toBe(401);
    expect(codeOf(response.body)).toBe('authentication_required');
  });
});
