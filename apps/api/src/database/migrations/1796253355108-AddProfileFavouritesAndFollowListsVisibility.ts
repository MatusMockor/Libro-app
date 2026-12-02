import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProfileFavouritesAndFollowListsVisibility1796253355108 implements MigrationInterface {
  name = 'AddProfileFavouritesAndFollowListsVisibility1796253355108';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles"
            ADD "favourite_quote" text
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles"
            ADD "favourite_cafe" text
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles"
            ADD "follow_lists_visibility" text NOT NULL DEFAULT 'everyone'
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles"
            ADD CONSTRAINT "profiles_follow_lists_visibility_check" CHECK (
                    "follow_lists_visibility" IN ('everyone', 'nobody')
                )
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles"
            ADD CONSTRAINT "profiles_favourite_cafe_check" CHECK (
                    char_length("favourite_cafe") BETWEEN 1 AND 100
                )
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles"
            ADD CONSTRAINT "profiles_favourite_quote_check" CHECK (
                    char_length("favourite_quote") BETWEEN 1 AND 300
                )
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles" DROP CONSTRAINT "profiles_favourite_quote_check"
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles" DROP CONSTRAINT "profiles_favourite_cafe_check"
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles" DROP CONSTRAINT "profiles_follow_lists_visibility_check"
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles" DROP COLUMN "follow_lists_visibility"
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles" DROP COLUMN "favourite_cafe"
        `);
    await queryRunner.query(`
            ALTER TABLE "profiles"."profiles" DROP COLUMN "favourite_quote"
        `);
  }
}
