import { randomUUID } from 'node:crypto';
import { describe, expect } from 'vitest';
import {
  arrangeAttendance,
  arrangeEvent,
  clubEventRoute,
  codeOf,
  daysFromNow,
  errorsOf,
  idsOf,
  test,
} from './club-events.fixture.js';

describe('GET /v1/club-events', () => {
  test('lists the upcoming events soonest first, cancelled ones flagged, and the past ones most recent first', async ({
    reader,
    factories,
  }) => {
    const later = await arrangeEvent(factories, { startsAt: daysFromNow(10) });
    const soon = await arrangeEvent(factories, { startsAt: daysFromNow(2) });
    const cancelled = await arrangeEvent(factories, {
      startsAt: daysFromNow(5),
      cancelledAt: new Date(),
    });
    const running = await arrangeEvent(factories, {
      startsAt: daysFromNow(-0.1),
      endsAt: daysFromNow(0.1),
    });
    const lastWeek = await arrangeEvent(factories, { startsAt: daysFromNow(-7) });
    const yesterday = await arrangeEvent(factories, {
      startsAt: daysFromNow(-1.2),
      endsAt: daysFromNow(-1),
    });

    const upcoming = await reader.page();
    const past = await reader.page('?when=past');

    expect(idsOf(upcoming)).toEqual([running.id, soon.id, cancelled.id, later.id]);
    expect(upcoming.items.map(({ cancelledAt }) => cancelledAt !== null)).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect(upcoming.nextOffset).toBeNull();
    expect(idsOf(past)).toEqual([yesterday.id, lastWeek.id]);
  });

  test('pages with limit and offset', async ({ reader, factories }) => {
    const events = [];
    for (let day = 1; day <= 3; day += 1) {
      events.push(await arrangeEvent(factories, { startsAt: daysFromNow(day) }));
    }

    const first = await reader.page('?limit=2');
    const second = await reader.page(`?limit=2&offset=${String(first.nextOffset)}`);

    expect(idsOf(first)).toEqual(events.slice(0, 2).map(({ id }) => id));
    expect(first.nextOffset).toBe(2);
    expect(idsOf(second)).toEqual([events[2]?.id]);
    expect(second.nextOffset).toBeNull();
  });

  test('answers 400 validation_failed for an unknown when and a limit over 50', async ({
    reader,
  }) => {
    const response = await reader.get('/v1/club-events?when=soon&limit=51');

    expect(response.status).toBe(400);
    expect(errorsOf(response.body)).toEqual([
      { path: 'when', code: 'invalid_value' },
      { path: 'limit', code: 'too_big' },
    ]);
  });

  test('counts everybody, shows my answer and previews followed readers first', async ({
    reader,
    newMember,
    factories,
  }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3) });
    const members = [];
    for (let index = 0; index < 6; index += 1) {
      const member = await newMember();
      await member.attend(event.id);
      members.push(member);
    }
    const maybe = await newMember();
    await maybe.attend(event.id, 'maybe');
    const followed = members[1];
    await reader.follows(followed ?? { id: randomUUID() });
    await reader.attend(event.id, 'maybe');

    const [item] = (await reader.page()).items;

    expect(item).toMatchObject({ goingCount: 6, maybeCount: 2, myAttendance: 'maybe' });
    expect(item?.attendeesPreview.map(({ userId }) => userId)).toEqual(
      [members[1], members[5], members[4], members[3], members[2]].map((member) => member?.id),
    );
    expect(item?.attendeesPreview[0]).toMatchObject({ followedByMe: true });
  });

  test('leaves readers in a block relation out of the preview but keeps them in the counts', async ({
    reader,
    newMember,
    factories,
  }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3) });
    const blocked = await newMember();
    const blocker = await newMember();
    const friend = await newMember();
    for (const member of [blocked, blocker, friend]) {
      await member.attend(event.id);
    }
    await reader.blocks(blocked);
    await blocker.blocks(reader);

    const shown = await reader.event(event.id);

    expect(shown.goingCount).toBe(3);
    expect(shown.attendeesPreview.map(({ userId }) => userId)).toEqual([friend.id]);
  });

  test('leaves a reader without a profile out of the preview', async ({ reader, factories }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3) });
    await arrangeAttendance(factories, { eventId: event.id });

    const shown = await reader.event(event.id);

    expect(shown.goingCount).toBe(1);
    expect(shown.attendeesPreview).toEqual([]);
  });
});

describe('GET /v1/club-events/:eventId', () => {
  test('answers 404 club_event_not_found for an unknown event', async ({ reader }) => {
    const response = await reader.get(clubEventRoute(randomUUID()));

    expect(response.status).toBe(404);
    expect(codeOf(response.body)).toBe('club_event_not_found');
  });

  test('answers 400 validation_failed for an id that is not a UUID', async ({ reader }) => {
    const response = await reader.get(clubEventRoute('nope'));

    expect(response.status).toBe(400);
    expect(errorsOf(response.body)).toEqual([{ path: 'eventId', code: 'invalid_format' }]);
  });

  test('shows a past event too', async ({ reader, factories }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(-30) });

    expect((await reader.event(event.id.toUpperCase())).id).toBe(event.id);
  });
});
