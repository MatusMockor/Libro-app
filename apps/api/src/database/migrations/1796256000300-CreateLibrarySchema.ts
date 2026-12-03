import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLibrarySchema1796256000300 implements MigrationInterface {
  name = 'CreateLibrarySchema1796256000300';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createSchema('library', true);
    await queryRunner.query(`
            CREATE TABLE "library"."want_to_read" (
                "user_id" uuid NOT NULL,
                "work_id" uuid NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "want_to_read_pkey" PRIMARY KEY ("user_id", "work_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "want_to_read_user_id_created_at_work_id_idx" ON "library"."want_to_read" ("user_id", "created_at", "work_id")
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX "library"."want_to_read_user_id_created_at_work_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "library"."want_to_read"
        `);
    await queryRunner.dropSchema('library');
  }
}
