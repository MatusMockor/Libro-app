import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProfileAvatarPreset1796256000200 implements MigrationInterface {
  name = 'AddProfileAvatarPreset1796256000200';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles"
            ADD "avatar_preset" text
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles"
            ADD CONSTRAINT "profiles_avatar_check" CHECK (
                    "avatar_preset" IS NULL OR "avatar_media_id" IS NULL
                )
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles" DROP CONSTRAINT "profiles_avatar_check"
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles" DROP COLUMN "avatar_preset"
        `);
  }
}
