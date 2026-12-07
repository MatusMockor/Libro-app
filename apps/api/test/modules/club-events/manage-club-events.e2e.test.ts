import { randomUUID } from 'node:crypto';
import { describe, expect } from 'vitest';
import { WorkEntity } from '../../../src/modules/books/persistence/work.entity.js';
import type { WorkFactoryMeta } from '../../../src/modules/books/factories/work.factory.js';
import type { ClubEventResponse } from '../../../src/modules/club-events/http/club-event.response.js';
import { expectedPhoto, uploadPhoto } from '../media/media.fixture.js';
import {
  CLUB_EVENTS_ROUTE,
  arrangeEvent,
  clubEventRoute,
  codeOf,
  errorsOf,
  inDays,
  storedEvents,
  test,
  validEvent,
} from './club-events.fixture.js';

describe('POST /v1/club-events', () => {
  test('creates the event of an official account with all fields', async ({
    team,
    factories,
    http,
    dataSource,
  }) => {
    const work = await factories
      .get<WorkEntity, WorkFactoryMeta>(WorkEntity)
      .setMeta({ title: 'Proces', authors: ['Franz Kafka'] })
      .save();
    const photo = await uploadPhoto(http, team);
    const startsAt = inDays(7);
    const endsAt = inDays(7.1);

    const response = await team.post(CLUB_EVENTS_ROUTE, {
      title: '  Libro Club: Proces  ',
      description: 'Citame Kafku spolu',
      startsAt,
      endsAt,
      placeName: 'Kaviaren Libro',
      placeAddress: 'Obchodna 1, Bratislava',
      latitude: 48.1486,
      longitude: 17.1077,
      workId: work.id.toUpperCase(),
      photoId: photo.id,
      capacity: 12,
    });

    expect(response.status).toBe(201);
    expect(response.body).toStrictEqual({
      id: expect.any(String) as string,
      title: 'Libro Club: Proces',
      description: 'Citame Kafku spolu',
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      placeName: 'Kaviaren Libro',
      placeAddress: 'Obchodna 1, Bratislava',
      latitude: 48.1486,
      longitude: 17.1077,
      book: {
        id: work.id,
        title: 'Proces',
        authors: [{ id: expect.any(String) as string, name: 'Franz Kafka' }],
      },
      photo: expectedPhoto(photo),
      capacity: 12,
      cancelledAt: null,
      goingCount: 0,
      maybeCount: 0,
      myAttendance: null,
      attendeesPreview: [],
    });
    expect(await storedEvents(dataSource)).toEqual([
      expect.objectContaining({ createdBy: team.id, title: 'Libro Club: Proces' }),
    ]);
  });

  test('stores blank optional texts as null and normalises to NFC', async ({ team }) => {
    const event = await team.create(
      validEvent({ title: 'Café s knihou', description: '   ', placeAddress: '' }),
    );

    expect(event.title).toBe('Café s knihou');
    expect(event.description).toBeNull();
    expect(event.placeAddress).toBeNull();
    expect(event.endsAt).toBeNull();
    expect(event.capacity).toBeNull();
    expect(event.latitude).toBeNull();
  });

  test('publishes ClubEventPublished v1 after commit', async ({ team, recorder }) => {
    const event = await team.create();

    expect(recorder.all().map(({ event: published }) => published.name)).toEqual([
      'ClubEventPublished',
    ]);
    expect(recorder.all().map(({ event: published }) => published.payload)).toEqual([
      { eventId: event.id },
    ]);
  });

  test('answers 403 club_event_management_forbidden to an account that is not official', async ({
    reader,
    dataSource,
    recorder,
  }) => {
    const response = await reader.post(CLUB_EVENTS_ROUTE, validEvent());

    expect(response.status).toBe(403);
    expect(codeOf(response.body)).toBe('club_event_management_forbidden');
    expect(await storedEvents(dataSource)).toEqual([]);
    expect(recorder.all()).toEqual([]);
  });

  test.for<[string, object, string, string]>([
    ['a start in the past', { startsAt: inDays(-1) }, 'startsAt', 'custom'],
    ['an end before the start', { endsAt: inDays(6) }, 'endsAt', 'custom'],
    ['a latitude without longitude', { latitude: 48.1 }, 'latitude', 'custom'],
    ['a latitude out of range', { latitude: 91, longitude: 17 }, 'latitude', 'too_big'],
    ['a blank title', { title: '   ' }, 'title', 'too_small'],
    ['a title over 120 characters', { title: 'á'.repeat(121) }, 'title', 'too_big'],
    ['a place name over 100 characters', { placeName: 'x'.repeat(101) }, 'placeName', 'too_big'],
    ['a capacity of 0', { capacity: 0 }, 'capacity', 'too_small'],
    ['a start without offset', { startsAt: '2030-01-01T10:00:00' }, 'startsAt', 'invalid_format'],
    [
      'a start finer than milliseconds',
      { startsAt: '2030-01-01T10:00:00.1234Z' },
      'startsAt',
      'custom',
    ],
    [
      'an end finer than milliseconds',
      { endsAt: '2030-01-01T10:00:00.123456+01:00' },
      'endsAt',
      'custom',
    ],
  ])(
    'answers 400 validation_failed for %s',
    async ([, overrides, path, code], { team, dataSource }) => {
      const response = await team.post(CLUB_EVENTS_ROUTE, validEvent(overrides));

      expect(response.status).toBe(400);
      expect(codeOf(response.body)).toBe('validation_failed');
      expect(errorsOf(response.body)).toContainEqual({ path, code });
      expect(await storedEvents(dataSource)).toEqual([]);
    },
  );

  test('answers 404 book_not_found for a book not in the catalogue', async ({
    team,
    dataSource,
  }) => {
    const response = await team.post(CLUB_EVENTS_ROUTE, validEvent({ workId: randomUUID() }));

    expect(response.status).toBe(404);
    expect(codeOf(response.body)).toBe('book_not_found');
    expect(await storedEvents(dataSource)).toEqual([]);
  });

  test('answers 404 media_not_found for a photo of someone else', async ({
    team,
    reader,
    http,
    dataSource,
  }) => {
    const photo = await uploadPhoto(http, reader);

    const response = await team.post(CLUB_EVENTS_ROUTE, validEvent({ photoId: photo.id }));

    expect(response.status).toBe(404);
    expect(codeOf(response.body)).toBe('media_not_found');
    expect(await storedEvents(dataSource)).toEqual([]);
  });

  test('records who owns the photo and forgets it with the photo', async ({
    team,
    newMember,
    http,
    dataSource,
  }) => {
    const colleague = await newMember({ official: true });
    const photo = await uploadPhoto(http, colleague);
    const created = await team.create();

    const attached = await colleague.patch(clubEventRoute(created.id), { photoId: photo.id });
    const [withPhoto] = await storedEvents(dataSource);
    const removed = await team.patch(clubEventRoute(created.id), { photoId: null });
    const [withoutPhoto] = await storedEvents(dataSource);

    expect([attached.status, removed.status]).toEqual([200, 200]);
    expect(withPhoto).toMatchObject({
      createdBy: team.id,
      photoMediaId: photo.id,
      photoOwnerId: colleague.id,
    });
    expect(withoutPhoto).toMatchObject({ photoMediaId: null, photoOwnerId: null });
  });

  test('answers photo null once the photo was deleted', async ({ team, http }) => {
    const photo = await uploadPhoto(http, team);
    const event = await team.create(validEvent({ photoId: photo.id }));

    expect((await team.delete(`/v1/media/${photo.id}`)).status).toBe(204);

    expect((await team.event(event.id)).photo).toBeNull();
  });
});

describe('PATCH /v1/club-events/:eventId', () => {
  test('changes only the fields present and clears the nulled ones', async ({ team }) => {
    const created = await team.create(
      validEvent({ description: 'Prva verzia', capacity: 10, latitude: 48, longitude: 17 }),
    );

    const response = await team.patch(clubEventRoute(created.id), {
      title: 'Libro Club: Zamok',
      description: null,
      latitude: null,
      longitude: null,
    });
    const updated = response.body as ClubEventResponse;

    expect(response.status).toBe(200);
    expect(updated).toStrictEqual({
      ...created,
      title: 'Libro Club: Zamok',
      description: null,
      latitude: null,
      longitude: null,
    });
  });

  test('lets any official account edit the event', async ({ team, newMember }) => {
    const created = await team.create();
    const colleague = await newMember({ official: true });

    const response = await colleague.patch(clubEventRoute(created.id), { capacity: 30 });

    expect(response.status).toBe(200);
    expect((response.body as ClubEventResponse).capacity).toBe(30);
  });

  test('answers 400 validation_failed when the end would not be after the stored start', async ({
    team,
  }) => {
    const created = await team.create(validEvent({ startsAt: inDays(7) }));

    const response = await team.patch(clubEventRoute(created.id), { endsAt: inDays(6) });

    expect(response.status).toBe(400);
    expect(errorsOf(response.body)).toEqual([{ path: 'endsAt', code: 'custom' }]);
    expect((await team.event(created.id)).endsAt).toBeNull();
  });

  test('answers 400 validation_failed when only one coordinate is sent', async ({ team }) => {
    const created = await team.create();

    const response = await team.patch(clubEventRoute(created.id), { longitude: 17 });

    expect(response.status).toBe(400);
    expect(errorsOf(response.body)).toEqual([{ path: 'latitude', code: 'custom' }]);
  });

  test('answers 403 to an account that is not official', async ({ team, reader }) => {
    const created = await team.create();

    const response = await reader.patch(clubEventRoute(created.id), { title: 'Moje' });

    expect(response.status).toBe(403);
    expect(codeOf(response.body)).toBe('club_event_management_forbidden');
  });

  test('answers 404 club_event_not_found for an unknown event', async ({ team }) => {
    const response = await team.patch(clubEventRoute(randomUUID()), { title: 'Nic' });

    expect(response.status).toBe(404);
    expect(codeOf(response.body)).toBe('club_event_not_found');
  });

  test('answers 409 club_event_cancelled for a cancelled event', async ({ team, factories }) => {
    const event = await arrangeEvent(factories, { cancelledAt: new Date() });

    const response = await team.patch(clubEventRoute(event.id), { title: 'Neskoro' });

    expect(response.status).toBe(409);
    expect(codeOf(response.body)).toBe('club_event_cancelled');
  });

  test('keeps the RSVPs when the capacity drops below the readers going', async ({
    team,
    newMember,
  }) => {
    const created = await team.create(validEvent({ capacity: 3 }));
    for (const member of [await newMember(), await newMember()]) {
      await member.attend(created.id);
    }

    const response = await team.patch(clubEventRoute(created.id), { capacity: 1 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ capacity: 1, goingCount: 2 });
  });
});

describe('POST /v1/club-events/:eventId/cancel', () => {
  test('cancels the event idempotently and publishes ClubEventCancelled once', async ({
    team,
    recorder,
  }) => {
    const created = await team.create();
    recorder.clear();

    const first = await team.post(`${clubEventRoute(created.id)}/cancel`);
    const second = await team.post(`${clubEventRoute(created.id)}/cancel`);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect((first.body as ClubEventResponse).cancelledAt).toEqual(expect.any(String));
    expect((second.body as ClubEventResponse).cancelledAt).toBe(
      (first.body as ClubEventResponse).cancelledAt,
    );
    expect(recorder.all().map(({ event }) => [event.name, event.version, event.payload])).toEqual([
      ['ClubEventCancelled', 1, { eventId: created.id }],
    ]);
  });

  test('answers 403 to an account that is not official', async ({ team, reader, recorder }) => {
    const created = await team.create();
    recorder.clear();

    const response = await reader.post(`${clubEventRoute(created.id)}/cancel`);

    expect(response.status).toBe(403);
    expect((await team.event(created.id)).cancelledAt).toBeNull();
    expect(recorder.all()).toEqual([]);
  });

  test('answers 404 club_event_not_found for an unknown event', async ({ team }) => {
    const response = await team.post(`${clubEventRoute(randomUUID())}/cancel`);

    expect(response.status).toBe(404);
    expect(codeOf(response.body)).toBe('club_event_not_found');
  });
});
