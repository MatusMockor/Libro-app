import type { MigrationInterface, QueryRunner } from 'typeorm';

export class TrackMediaUse1796256000500 implements MigrationInterface {
  name = 'TrackMediaUse1796256000500';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "media"."files"
            ADD "last_used_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
        `);
    await queryRunner.query(`
            UPDATE "media"."files" SET "last_used_at" = "created_at"
        `);
    await queryRunner.query(`
            CREATE INDEX "profiles_avatar_media_id_idx" ON "profiles"."profiles" ("avatar_media_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "post_photos_media_id_idx" ON "feed"."post_photos" ("media_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "reviews_photo_media_id_idx" ON "reviews"."reviews" ("photo_media_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "events_photo_media_id_idx" ON "club_events"."events" ("photo_media_id")
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX "club_events"."events_photo_media_id_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "reviews"."reviews_photo_media_id_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "feed"."post_photos_media_id_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "profiles"."profiles_avatar_media_id_idx"
        `);
    await queryRunner.query(`
            ALTER TABLE "media"."files" DROP COLUMN "last_used_at"
        `);
  }
}
