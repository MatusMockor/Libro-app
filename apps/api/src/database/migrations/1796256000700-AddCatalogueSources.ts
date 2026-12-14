import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCatalogueSources1796256000700 implements MigrationInterface {
  name = 'AddCatalogueSources1796256000700';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "books"."author_sources" (
                "source" text NOT NULL,
                "external_id" text NOT NULL,
                "author_id" uuid NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "author_sources_source_check" CHECK ("source" IN ('open_library', 'nkp_authority')),
                CONSTRAINT "author_sources_pkey" PRIMARY KEY ("source", "external_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "author_sources_author_id_idx" ON "books"."author_sources" ("author_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "books"."catalogue_imports" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "source" text NOT NULL,
                "input" text NOT NULL,
                "input_fingerprint" text NOT NULL,
                "languages" text array NOT NULL,
                "status" text NOT NULL DEFAULT 'running',
                "position" integer NOT NULL DEFAULT '0',
                "records_read" integer NOT NULL DEFAULT '0',
                "works_created" integer NOT NULL DEFAULT '0',
                "works_merged" integer NOT NULL DEFAULT '0',
                "records_existing" integer NOT NULL DEFAULT '0',
                "records_filtered" integer NOT NULL DEFAULT '0',
                "records_malformed" integer NOT NULL DEFAULT '0',
                "records_conflicting" integer NOT NULL DEFAULT '0',
                "started_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "finished_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "catalogue_imports_position_check" CHECK ("position" >= 0),
                CONSTRAINT "catalogue_imports_status_check" CHECK (
                    "status" IN ('running', 'completed', 'abandoned')
                ),
                CONSTRAINT "catalogue_imports_source_check" CHECK (
                    "source" IN ('open_library', 'nkp_cnb', 'nkp_skc')
                ),
                CONSTRAINT "catalogue_imports_pkey" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "catalogue_imports_running_source_input_key" ON "books"."catalogue_imports" ("source", "input")
            WHERE "status" = 'running'
        `);
    await queryRunner.query(`
            CREATE TABLE "books"."work_sources" (
                "source" text NOT NULL,
                "external_id" text NOT NULL,
                "work_id" uuid NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "work_sources_source_check" CHECK (
                    "source" IN ('open_library', 'nkp_cnb', 'nkp_skc')
                ),
                CONSTRAINT "work_sources_pkey" PRIMARY KEY ("source", "external_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "work_sources_work_id_idx" ON "books"."work_sources" ("work_id")
        `);
    await queryRunner.query(`
            ALTER TABLE "books"."author_sources"
            ADD CONSTRAINT "author_sources_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "books"."authors"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "books"."work_sources"
            ADD CONSTRAINT "work_sources_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "books"."works"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "books"."work_sources" DROP CONSTRAINT "work_sources_work_id_fkey"
        `);
    await queryRunner.query(`
            ALTER TABLE "books"."author_sources" DROP CONSTRAINT "author_sources_author_id_fkey"
        `);
    await queryRunner.query(`
            DROP INDEX "books"."work_sources_work_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "books"."work_sources"
        `);
    await queryRunner.query(`
            DROP INDEX "books"."catalogue_imports_running_source_input_key"
        `);
    await queryRunner.query(`
            DROP TABLE "books"."catalogue_imports"
        `);
    await queryRunner.query(`
            DROP INDEX "books"."author_sources_author_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "books"."author_sources"
        `);
  }
}
