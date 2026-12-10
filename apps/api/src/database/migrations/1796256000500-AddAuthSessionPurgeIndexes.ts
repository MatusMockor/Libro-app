import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuthSessionPurgeIndexes1796256000500 implements MigrationInterface {
  name = 'AddAuthSessionPurgeIndexes1796256000500';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE INDEX "sessions_expires_at_idx" ON "auth"."sessions" ("expires_at")
        `);
    await queryRunner.query(`
            CREATE INDEX "sessions_revoked_at_idx" ON "auth"."sessions" ("revoked_at")
            WHERE "revoked_at" IS NOT NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX "auth"."sessions_revoked_at_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "auth"."sessions_expires_at_idx"
        `);
  }
}
