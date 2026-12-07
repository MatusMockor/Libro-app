import { randomUUID } from 'node:crypto';
import { describe, expect } from 'vitest';
import { EVENT_BUS, type EventBus } from '../../../src/events/event-bus.js';
import { UserDeleted } from '../../../src/modules/auth/index.js';
import { uploadPhoto } from '../media/media.fixture.js';
import {
  arrangeAttendance,
  arrangeEvent,
  attendanceRoute,
  attendeesRoute,
  codeOf,
  daysFromNow,
  storedAttendances,
  storedEvents,
  test,
} from './club-events.fixture.js';

describe('PUT /v1/club-events/:eventId/attendance', () => {
  test('stores the answer idempotently and lets the reader change it', async ({
    reader,
    factories,
    dataSource,
  }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3) });

    await reader.attend(event.id, 'maybe');
    await reader.attend(event.id, 'maybe');
    const maybe = await reader.event(event.id);
    await reader.attend(event.id.toUpperCase(), 'going');

    expect(maybe).toMatchObject({ maybeCount: 1, goingCount: 0, myAttendance: 'maybe' });
    expect(await reader.event(event.id)).toMatchObject({
      maybeCount: 0,
      goingCount: 1,
      myAttendance: 'going',
    });
    expect(await storedAttendances(dataSource)).toEqual([
      { eventId: event.id, userId: reader.id, status: 'going' },
    ]);
  });

  test('keeps the answer time when the same answer is sent again', async ({
    reader,
    factories,
  }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3) });
    await reader.attend(event.id);
    const [before] = (await reader.attendees(event.id)).items;

    await reader.attend(event.id);
    const [after] = (await reader.attendees(event.id)).items;

    expect(after?.respondedAt).toBe(before?.respondedAt);
  });

  test('repeats the stored answer without writing, so a withdrawal committing meanwhile stays', async ({
    reader,
    factories,
    dataSource,
  }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3), capacity: 1 });
    await reader.attend(event.id);
    const withdrawal = dataSource.createQueryRunner();
    await withdrawal.connect();
    await withdrawal.startTransaction();
    await withdrawal.query(
      'DELETE FROM club_events.attendances WHERE event_id = $1 AND user_id = $2',
      [event.id, reader.id],
    );

    const repeated = await reader.put(attendanceRoute(event.id), { status: 'going' });
    await withdrawal.commitTransaction();
    await withdrawal.release();

    expect(repeated.status).toBe(204);
    expect(await storedAttendances(dataSource)).toEqual([]);
  });

  test('answers 409 club_event_cancelled for a cancelled event', async ({ reader, factories }) => {
    const event = await arrangeEvent(factories, {
      startsAt: daysFromNow(3),
      cancelledAt: new Date(),
    });

    const response = await reader.put(attendanceRoute(event.id), { status: 'going' });

    expect(response.status).toBe(409);
    expect(codeOf(response.body)).toBe('club_event_cancelled');
  });

  test('answers 409 club_event_ended for an event that ended or started without an end', async ({
    reader,
    factories,
  }) => {
    const ended = await arrangeEvent(factories, {
      startsAt: daysFromNow(-1),
      endsAt: daysFromNow(-0.9),
    });
    const started = await arrangeEvent(factories, { startsAt: daysFromNow(-0.01) });

    const responses = [
      await reader.put(attendanceRoute(ended.id), { status: 'maybe' }),
      await reader.put(attendanceRoute(started.id), { status: 'going' }),
    ];

    expect(responses.map(({ status }) => status)).toEqual([409, 409]);
    expect(responses.map(({ body }) => codeOf(body))).toEqual([
      'club_event_ended',
      'club_event_ended',
    ]);
  });

  test('answers 409 club_event_full when going would pass the capacity, never for maybe or an existing going', async ({
    reader,
    newMember,
    factories,
  }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3), capacity: 1 });
    await reader.attend(event.id);
    const late = await newMember();

    const full = await late.put(attendanceRoute(event.id), { status: 'going' });
    await late.attend(event.id, 'maybe');
    const again = await reader.put(attendanceRoute(event.id), { status: 'going' });

    expect(full.status).toBe(409);
    expect(codeOf(full.body)).toBe('club_event_full');
    expect(again.status).toBe(204);
    expect(await reader.event(event.id)).toMatchObject({ goingCount: 1, maybeCount: 1 });
  });

  test('never passes the capacity with concurrent answers', async ({
    newMember,
    factories,
    dataSource,
  }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3), capacity: 3 });
    const members = [];
    for (let index = 0; index < 8; index += 1) {
      members.push(await newMember());
    }

    const responses = await Promise.all(
      members.map((member) => member.put(attendanceRoute(event.id), { status: 'going' })),
    );

    expect(responses.filter(({ status }) => status === 204)).toHaveLength(3);
    expect(responses.filter(({ status }) => status === 409)).toHaveLength(5);
    expect(await storedAttendances(dataSource)).toHaveLength(3);
  });

  test('answers 404 club_event_not_found for an unknown event', async ({ reader }) => {
    const response = await reader.put(attendanceRoute(randomUUID()), { status: 'going' });

    expect(response.status).toBe(404);
    expect(codeOf(response.body)).toBe('club_event_not_found');
  });

  test('answers 400 validation_failed for an unknown status', async ({ reader, factories }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3) });

    const response = await reader.put(attendanceRoute(event.id), { status: 'perhaps' });

    expect(response.status).toBe(400);
    expect(codeOf(response.body)).toBe('validation_failed');
  });
});

describe('DELETE /v1/club-events/:eventId/attendance', () => {
  test('removes the answer and answers 204 also without one', async ({
    reader,
    factories,
    dataSource,
  }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3) });
    await reader.attend(event.id);

    const first = await reader.delete(attendanceRoute(event.id));
    const second = await reader.delete(attendanceRoute(event.id));
    const unknown = await reader.delete(attendanceRoute(randomUUID()));

    expect([first.status, second.status, unknown.status]).toEqual([204, 204, 204]);
    expect(await storedAttendances(dataSource)).toEqual([]);
  });
});

describe('GET /v1/club-events/:eventId/attendees', () => {
  test('lists the readers of one answer, most recent first, without block relations', async ({
    reader,
    newMember,
    factories,
  }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3) });
    const first = await newMember({ displayName: 'Prva' });
    const blocked = await newMember();
    const second = await newMember();
    const maybe = await newMember();
    await first.attend(event.id);
    await blocked.attend(event.id);
    await second.attend(event.id);
    await maybe.attend(event.id, 'maybe');
    await reader.blocks(blocked);

    const going = await reader.attendees(event.id);
    const maybes = await reader.attendees(event.id, '?status=maybe');
    const paged = await reader.attendees(event.id, '?limit=1');

    expect(going.items).toStrictEqual([
      {
        userId: second.id,
        user: expect.objectContaining({ userId: second.id }) as object,
        status: 'going',
        respondedAt: expect.any(String) as string,
      },
      {
        userId: first.id,
        user: expect.objectContaining({ displayName: 'Prva' }) as object,
        status: 'going',
        respondedAt: expect.any(String) as string,
      },
    ]);
    expect(going.nextOffset).toBeNull();
    expect(maybes.items.map(({ userId }) => userId)).toEqual([maybe.id]);
    expect(paged.items.map(({ userId }) => userId)).toEqual([second.id]);
    expect(paged.nextOffset).toBe(1);
  });

  test('shows a reader without a profile with user null', async ({ reader, factories }) => {
    const event = await arrangeEvent(factories, { startsAt: daysFromNow(3) });
    const attendance = await arrangeAttendance(factories, { eventId: event.id });

    const page = await reader.attendees(event.id);

    expect(page.items).toMatchObject([{ userId: attendance.userId, user: null }]);
  });

  test('answers 404 club_event_not_found for an unknown event', async ({ reader }) => {
    const response = await reader.get(attendeesRoute(randomUUID()));

    expect(response.status).toBe(404);
    expect(codeOf(response.body)).toBe('club_event_not_found');
  });
});

describe('account deletion of a photo owner', () => {
  test('removes the photo the user attached to an event that stays', async ({
    app,
    team,
    newMember,
    http,
    dataSource,
  }) => {
    const colleague = await newMember({ official: true });
    const created = await team.create();
    const photo = await uploadPhoto(http, colleague);
    expect(
      (await colleague.patch(`/v1/club-events/${created.id}`, { photoId: photo.id })).status,
    ).toBe(200);

    await app.get<EventBus>(EVENT_BUS).publish(UserDeleted.create({ userId: colleague.id }));

    expect(await storedEvents(dataSource)).toMatchObject([
      { id: created.id, photoMediaId: null, photoOwnerId: null },
    ]);
  });
});

describe('account deletion', () => {
  test('erases the answers and the events of the user, idempotently', async ({
    app,
    team,
    reader,
    factories,
    dataSource,
  }) => {
    const own = await team.create();
    const other = await arrangeEvent(factories, { startsAt: daysFromNow(4) });
    await reader.attend(own.id);
    await team.attend(other.id);
    await reader.attend(other.id, 'maybe');
    const bus = app.get<EventBus>(EVENT_BUS);

    await bus.publish(UserDeleted.create({ userId: team.id }));
    await bus.publish(UserDeleted.create({ userId: team.id }));

    expect((await storedEvents(dataSource)).map(({ id }) => id)).toEqual([other.id]);
    expect(await storedAttendances(dataSource)).toEqual([
      { eventId: other.id, userId: reader.id, status: 'maybe' },
    ]);
  });
});
