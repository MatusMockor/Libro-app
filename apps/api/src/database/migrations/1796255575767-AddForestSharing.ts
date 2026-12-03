import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddForestSharing1796255575767 implements MigrationInterface {
  name = 'AddForestSharing1796255575767';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "reading"."sharing_settings"
            ADD "forest" text NOT NULL DEFAULT 'followers'
        `);
    await queryRunner.query(`
            ALTER TABLE "reading"."sharing_settings"
            ADD CONSTRAINT "sharing_settings_forest_check" CHECK ("forest" IN ('followers', 'nobody'))
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "reading"."sharing_settings" DROP CONSTRAINT "sharing_settings_forest_check"
        `);
    await queryRunner.query(`
            ALTER TABLE "reading"."sharing_settings" DROP COLUMN "forest"
        `);
  }
}
