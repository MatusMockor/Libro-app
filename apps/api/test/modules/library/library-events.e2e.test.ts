import { describe, expect } from 'vitest';
import { EVENT_BUS, type EventBus } from '../../../src/events/event-bus.js';
import { UserDeleted } from '../../../src/modules/auth/index.js';
import {
  arrangeWork,
  arrangeWorks,
  storedWantedBooks,
  test,
  workIdsOf,
} from './library.fixture.js';

describe('ReadingStarted v1', () => {
  test('moves the book from the want to read shelf to the reading shelf', async ({
    reader,
    newReader,
    factories,
  }) => {
    const other = await newReader();
    const [started, kept] = await arrangeWorks(factories, 2);
    await reader.wants(started ?? '', kept ?? '');
    await other.wants(started ?? '');

    const session = await reader.startReading(started ?? '');

    expect(workIdsOf(await reader.shelf('want_to_read'))).toEqual([kept]);
    expect((await reader.shelf('reading')).items.map(({ readingId }) => readingId)).toEqual([
      session.readingId,
    ]);
    expect(workIdsOf(await other.shelf('want_to_read'))).toEqual([started]);
  });

  test('ignores a book that is not on the want to read shelf', async ({ reader, factories }) => {
    const work = await arrangeWork(factories);

    await reader.startReading(work.id);

    expect((await reader.shelf('want_to_read')).items).toEqual([]);
    expect(workIdsOf(await reader.shelf('reading'))).toEqual([work.id]);
  });
});

describe('UserDeleted v1', () => {
  test("deletes every want to read book of the user, idempotently, and keeps other readers' books", async ({
    app,
    reader,
    newReader,
    factories,
    dataSource,
  }) => {
    const other = await newReader();
    const [first, second] = await arrangeWorks(factories, 2);
    await reader.wants(first ?? '', second ?? '');
    await other.wants(first ?? '');
    const events = app.get<EventBus>(EVENT_BUS);

    await events.publish(UserDeleted.create({ userId: reader.id }));
    const afterFirst = await storedWantedBooks(dataSource);
    await events.publish(UserDeleted.create({ userId: reader.id }));

    expect(afterFirst).toEqual([{ userId: other.id, workId: first }]);
    expect(await storedWantedBooks(dataSource)).toEqual(afterFirst);
  });
});
