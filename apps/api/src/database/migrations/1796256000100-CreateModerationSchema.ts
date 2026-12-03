import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateModerationSchema1796256000100 implements MigrationInterface {
  name = 'CreateModerationSchema1796256000100';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createSchema('moderation', true);
    await queryRunner.query(`
            CREATE TABLE "moderation"."reports" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "reporter_id" uuid NOT NULL,
                "target_type" text NOT NULL,
                "target_id" uuid NOT NULL,
                "target_user_id" uuid NOT NULL,
                "reason" text NOT NULL,
                "text" text,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "resolved_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "reports_reporter_id_target_type_target_id_key" UNIQUE ("reporter_id", "target_type", "target_id"),
                CONSTRAINT "reports_target_type_check" CHECK (
                    "target_type" IN ('post', 'user', 'review', 'insight')
                ),
                CONSTRAINT "reports_reason_check" CHECK (
                    "reason" IN ('spam', 'offensive', 'inappropriate', 'other')
                ),
                CONSTRAINT "reports_text_check" CHECK (char_length("text") BETWEEN 1 AND 500),
                CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "reports_target_type_target_id_idx" ON "moderation"."reports" ("target_type", "target_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "reports_target_user_id_idx" ON "moderation"."reports" ("target_user_id")
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX "moderation"."reports_target_user_id_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "moderation"."reports_target_type_target_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "moderation"."reports"
        `);
    await queryRunner.dropSchema('moderation');
  }
}
