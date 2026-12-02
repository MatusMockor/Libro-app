import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuthPasswordResetTokens1796253889266 implements MigrationInterface {
  name = 'AddAuthPasswordResetTokens1796253889266';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "auth"."password_reset_tokens" (
                "token_hash" character(64) NOT NULL,
                "user_id" uuid NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "password_reset_tokens_token_hash_check" CHECK ("token_hash" ~ '^[0-9a-f]{64}$'),
                CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("token_hash")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "password_reset_tokens_user_id_idx" ON "auth"."password_reset_tokens" ("user_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "password_reset_tokens_expires_at_idx" ON "auth"."password_reset_tokens" ("expires_at")
        `);
    await queryRunner.query(`
            ALTER TABLE "auth"."password_reset_tokens"
            ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "auth"."password_reset_tokens" DROP CONSTRAINT "password_reset_tokens_user_id_fkey"
        `);
    await queryRunner.query(`
            DROP INDEX "auth"."password_reset_tokens_expires_at_idx"
        `);
    await queryRunner.query(`
            DROP INDEX "auth"."password_reset_tokens_user_id_idx"
        `);
    await queryRunner.query(`
            DROP TABLE "auth"."password_reset_tokens"
        `);
  }
}
