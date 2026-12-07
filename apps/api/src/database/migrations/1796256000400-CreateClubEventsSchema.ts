import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateClubEventsSchema1796256000400 implements MigrationInterface {
  name = 'CreateClubEventsSchema1796256000400';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createSchema('club_events', true);
    await queryRunner.query(`
            CREATE TABLE "club_events"."events" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_by" uuid NOT NULL,
                "title" text NOT NULL,
                "description" text,
                "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "ends_at" TIMESTAMP WITH TIME ZONE,
                "place_name" text NOT NULL,
                "place_address" text,
                "latitude" double precision,
                "longitude" double precision,
                "work_id" uuid,
                "photo_media_id" uuid,
                "photo_owner_id" uuid,
                "capacity" integer,
                "cancelled_at" TIMESTAMP WITH TIME ZONE,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "events_photo_owner_check" CHECK (("photo_media_id" IS NULL) = ("photo_owner_id" IS NULL)),
                CONSTRAINT "events_capacity_check" CHECK (
                    "capacity" BETWEEN 1 AND 10000
                ),
                CONSTRAINT "events_coordinates_check" CHECK (("latitude" IS NULL) = ("longitude" IS NULL)),
                CONSTRAINT "events_longitude_check" CHECK (
                    "longitude" BETWEEN -180 AND 180
                ),
                CONSTRAINT "events_latitude_check" CHECK (
                    "latitude" BETWEEN -90 AND 90
                ),
                CONSTRAINT "events_period_check" CHECK ("ends_at" > "starts_at"),
                CONSTRAINT "events_place_address_check" CHECK (
                    char_length("place_address") BETWEEN 1 AND 200
                ),
                CONSTRAINT "events_place_name_check" CHECK (
                    char_length("place_name") BETWEEN 1 AND 100
                ),
                CONSTRAINT "events_description_check" CHECK (
                    char_length("description") BETWEEN 1 AND 2000
                ),
                CONSTRAINT "events_title_check" CHECK (
                    char_length("title") BETWEEN 1 AND 120
                ),
                CONSTRAINT "events_pkey" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "events_photo_owner_id_idx" ON "club_events"."events" ("photo_owner_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "events_created_by_idx" ON "club_events"."events" ("created_by")
        `);
    await queryRunner.query(`
            CREATE INDEX "events_effective_end_at_idx" ON "club_events"."events" ((coalesce("ends_at", "starts_at")))
        `);
    await queryRunner.query(`
            CREATE INDEX "events_starts_at_id_idx" ON "club_events"."events" ("starts_at", "id")
        `);
    await queryRunner.query(`
            CREATE TABLE "club_events"."attendances" (
                "event_id" uuid NOT NULL,
                "user_id" uuid NOT NULL,
                "status" text NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "attendances_status_check" CHECK ("status" IN ('going', 'maybe')),
                CONSTRAINT "attendances_pkey" PRIMARY KEY ("event_id", "user_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "attendances_user_id_idx" ON "club_events"."attendances" ("user_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "attendances_event_id_status_updated_at_idx" ON "club_events"."attendances" ("event_id", "status", "updated_at")
        `);
    await queryRunner.query(`
            ALTER TABLE "club_events"."attendances"
            ADD CONSTRAINT "attendances_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "club_events"."events"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "club_events"."attendances" DROP CONSTRAINT "attendances_event_id_fkey"
        `);
    await queryRunner.query(`
            DROP INDEX "club_events"."attendances_event_id_status_updated_at_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "club_events"."attendances_user_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "club_events"."attendances"
        `);
    await queryRunner.query(`
            DROP INDEX "club_events"."events_starts_at_id_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "club_events"."events_effective_end_at_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "club_events"."events_created_by_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "club_events"."events_photo_owner_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "club_events"."events"
        `);
    await queryRunner.dropSchema('club_events');
  }
}
