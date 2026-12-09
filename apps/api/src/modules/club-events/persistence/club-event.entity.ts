import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ schema: 'club_events', name: 'events' })
@Index('events_starts_at_id_idx', ['startsAt', 'id'])
@Index('events_created_by_idx', ['createdBy'])
@Index('events_photo_owner_id_idx', ['photoOwnerId'])
@Index('events_photo_media_id_idx', ['photoMediaId'])
@Check('events_title_check', 'char_length("title") BETWEEN 1 AND 120')
@Check('events_description_check', 'char_length("description") BETWEEN 1 AND 2000')
@Check('events_place_name_check', 'char_length("place_name") BETWEEN 1 AND 100')
@Check('events_place_address_check', 'char_length("place_address") BETWEEN 1 AND 200')
@Check('events_period_check', '"ends_at" > "starts_at"')
@Check('events_latitude_check', '"latitude" BETWEEN -90 AND 90')
@Check('events_longitude_check', '"longitude" BETWEEN -180 AND 180')
@Check('events_coordinates_check', '("latitude" IS NULL) = ("longitude" IS NULL)')
@Check('events_capacity_check', '"capacity" BETWEEN 1 AND 10000')
@Check('events_photo_owner_check', '("photo_media_id" IS NULL) = ("photo_owner_id" IS NULL)')
export class ClubEventEntity {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'events_pkey' })
  id: string;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt: Date;

  @Column({ name: 'ends_at', type: 'timestamptz', nullable: true })
  endsAt: Date | null;

  @Column({ name: 'place_name', type: 'text' })
  placeName: string;

  @Column({ name: 'place_address', type: 'text', nullable: true })
  placeAddress: string | null;

  @Column({ type: 'double precision', nullable: true })
  latitude: number | null;

  @Column({ type: 'double precision', nullable: true })
  longitude: number | null;

  @Column({ name: 'work_id', type: 'uuid', nullable: true })
  workId: string | null;

  @Column({ name: 'photo_media_id', type: 'uuid', nullable: true })
  photoMediaId: string | null;

  @Column({ name: 'photo_owner_id', type: 'uuid', nullable: true })
  photoOwnerId: string | null;

  @Column({ type: 'integer', nullable: true })
  capacity: number | null;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;

  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt: Date;
}
