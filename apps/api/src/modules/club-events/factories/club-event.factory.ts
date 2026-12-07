import { setSeederFactory, type FactoryCallback } from 'typeorm-extension';
import { ClubEventEntity } from '../persistence/club-event.entity.js';

export interface ClubEventFactoryMeta {
  createdBy?: string;
  title?: string;
  description?: string | null;
  startsAt?: Date;
  endsAt?: Date | null;
  placeName?: string;
  placeAddress?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  workId?: string | null;
  photoMediaId?: string | null;
  photoOwnerId?: string | null;
  capacity?: number | null;
  cancelledAt?: Date | null;
  createdAt?: Date;
}

const FIRST_SERIAL = 1;

const SYNTHETIC_ID_DIGITS = 12;

const FIRST_STARTS_AT = Date.parse('2030-06-01T17:00:00.000Z');

const HOUR_MS = 3_600_000;

export function createClubEventFactory(): FactoryCallback<ClubEventEntity, ClubEventFactoryMeta> {
  let serial = FIRST_SERIAL;

  return (meta) => sampleClubEvent(serial++, meta ?? {});
}

export default setSeederFactory(ClubEventEntity, createClubEventFactory());

function sampleClubEvent(serial: number, meta: ClubEventFactoryMeta): ClubEventEntity {
  return Object.assign(new ClubEventEntity(), {
    createdBy: syntheticId('9401', serial),
    title: `Libro Club ${String(serial)}`,
    description: null,
    startsAt: new Date(FIRST_STARTS_AT + serial * HOUR_MS),
    endsAt: null,
    placeName: `Kaviaren ${String(serial)}`,
    placeAddress: null,
    latitude: null,
    longitude: null,
    workId: null,
    photoMediaId: null,
    photoOwnerId: null,
    capacity: null,
    cancelledAt: null,
    ...meta,
  });
}

function syntheticId(group: string, serial: number): string {
  return `00000000-0000-4000-${group}-${String(serial).padStart(SYNTHETIC_ID_DIGITS, '0')}`;
}
