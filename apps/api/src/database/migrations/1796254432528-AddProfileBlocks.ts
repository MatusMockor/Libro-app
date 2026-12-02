import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProfileBlocks1796254432528 implements MigrationInterface {
  name = 'AddProfileBlocks1796254432528';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "profiles"."blocks" (
                "blocker_id" uuid NOT NULL,
                "blocked_id" uuid NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "blocks_not_self_check" CHECK ("blocker_id" <> "blocked_id"),
                CONSTRAINT "blocks_pkey" PRIMARY KEY ("blocker_id", "blocked_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "blocks_blocked_id_idx" ON "profiles"."blocks" ("blocked_id")
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."blocks"
            ADD CONSTRAINT "blocks_blocker_id_fkey" FOREIGN KEY ("blocker_id") REFERENCES "profiles"."profiles"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."blocks"
            ADD CONSTRAINT "blocks_blocked_id_fkey" FOREIGN KEY ("blocked_id") REFERENCES "profiles"."profiles"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "profiles"."blocks" DROP CONSTRAINT "blocks_blocked_id_fkey"
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."blocks" DROP CONSTRAINT "blocks_blocker_id_fkey"
        `);
    await queryRunner.query(`
            DROP INDEX "profiles"."blocks_blocked_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "profiles"."blocks"
        `);
  }
}
