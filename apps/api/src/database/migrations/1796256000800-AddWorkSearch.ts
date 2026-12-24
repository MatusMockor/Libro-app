import type { MigrationInterface, QueryRunner } from 'typeorm';

const REPLACED_INDEXES = [
  { name: 'works_title_search_idx', table: 'works', column: 'title' },
  { name: 'editions_title_search_idx', table: 'editions', column: 'title' },
  { name: 'authors_name_search_idx', table: 'authors', column: 'name' },
];

const CHANGED_WORK_IDS = {
  works: {
    UPDATE: `
                SELECT "id" AS "work_id" FROM (
                    SELECT "id", "title" FROM "new_rows" EXCEPT SELECT "id", "title" FROM "old_rows"
                ) AS "changed"`,
  },
  editions: {
    INSERT: `SELECT "work_id" FROM "new_rows" WHERE "title" IS NOT NULL`,
    UPDATE: `
                SELECT "work_id" FROM (
                    (
                        SELECT "id", "work_id", "title" FROM "new_rows"
                        EXCEPT
                        SELECT "id", "work_id", "title" FROM "old_rows"
                    )
                    UNION ALL
                    (
                        SELECT "id", "work_id", "title" FROM "old_rows"
                        EXCEPT
                        SELECT "id", "work_id", "title" FROM "new_rows"
                    )
                ) AS "changed"
                WHERE "title" IS NOT NULL`,
    DELETE: `SELECT "work_id" FROM "old_rows" WHERE "title" IS NOT NULL`,
  },
  work_authors: {
    INSERT: `SELECT "work_id" FROM "new_rows"`,
    UPDATE: `
                SELECT "work_id" FROM "new_rows"
                UNION ALL
                SELECT "work_id" FROM "old_rows"`,
    DELETE: `SELECT "work_id" FROM "old_rows"`,
  },
  authors: {
    UPDATE: `
                SELECT "work_authors"."work_id"
                FROM (
                    SELECT "id", "name" FROM "new_rows" EXCEPT SELECT "id", "name" FROM "old_rows"
                ) AS "renamed"
                JOIN "books"."work_authors" ON "work_authors"."author_id" = "renamed"."id"`,
  },
};

const TRANSITION_TABLES = {
  INSERT: `REFERENCING NEW TABLE AS "new_rows"`,
  UPDATE: `REFERENCING OLD TABLE AS "old_rows" NEW TABLE AS "new_rows"`,
  DELETE: `REFERENCING OLD TABLE AS "old_rows"`,
};

type ChangeEvent = keyof typeof TRANSITION_TABLES;

interface RefreshTrigger {
  readonly name: string;
  readonly table: string;
  readonly event: ChangeEvent;
  readonly changedWorkIds: string;
}

const REFRESH_TRIGGERS: readonly RefreshTrigger[] = Object.entries(CHANGED_WORK_IDS).flatMap(
  ([table, events]) =>
    Object.entries(events).map(([event, changedWorkIds]) => ({
      name: `${table}_${event.toLowerCase()}_refresh_work_search`,
      table,
      event: event as ChangeEvent,
      changedWorkIds,
    })),
);

const LOCK_CREDITED_AUTHORS = `
                PERFORM 1
                FROM "books"."authors"
                WHERE "id" IN (SELECT "author_id" FROM "new_rows")
                ORDER BY "id"
                FOR SHARE;`;

function lockBeforeRefresh({ table, event }: RefreshTrigger): string {
  return table === 'work_authors' && event !== 'DELETE' ? LOCK_CREDITED_AUTHORS : '';
}

export class AddWorkSearch1796256000800 implements MigrationInterface {
  name = 'AddWorkSearch1796256000800';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            LOCK TABLE "books"."works", "books"."authors", "books"."work_authors", "books"."editions"
            IN SHARE ROW EXCLUSIVE MODE
        `);
    await this.createFilledTable(queryRunner);
    await this.createTriggers(queryRunner);
    for (const { name } of REPLACED_INDEXES) {
      await queryRunner.query(`DROP INDEX "books"."${name}"`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const { name, table, column } of REPLACED_INDEXES) {
      await queryRunner.query(`
            CREATE INDEX "${name}" ON "books"."${table}"
            USING gin ("books"."search_normalise"("${column}") public.gin_trgm_ops)
        `);
    }
    for (const { name, table } of REFRESH_TRIGGERS.toReversed()) {
      await queryRunner.query(`DROP TRIGGER "${name}" ON "books"."${table}"`);
      await queryRunner.query(`DROP FUNCTION "books"."${name}"()`);
    }
    await queryRunner.query(`DROP TRIGGER "works_insert_add_work_search" ON "books"."works"`);
    await queryRunner.query(`DROP FUNCTION "books"."works_insert_add_work_search"()`);
    await queryRunner.query(`DROP FUNCTION "books"."refresh_work_search"(uuid[])`);
    await queryRunner.query(`DROP TABLE "books"."work_search"`);
  }

  private async createFilledTable(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "books"."work_search" (
                "work_id" uuid NOT NULL,
                "title" text COLLATE "C" NOT NULL,
                "document" text NOT NULL
            )
        `);
    await queryRunner.query(`
            INSERT INTO "books"."work_search" ("work_id", "title", "document")
            SELECT
                "works"."id",
                "books"."search_normalise"("works"."title"),
                "books"."search_normalise"(
                    concat_ws(' ', '', "works"."title", "edition_titles"."titles", "credits"."names")
                )
            FROM "books"."works"
            LEFT JOIN (
                SELECT "work_id", string_agg(DISTINCT "title", ' ') AS "titles"
                FROM "books"."editions"
                WHERE "title" IS NOT NULL
                GROUP BY "work_id"
            ) AS "edition_titles" ON "edition_titles"."work_id" = "works"."id"
            LEFT JOIN (
                SELECT
                    "work_authors"."work_id",
                    string_agg("authors"."name", ' ' ORDER BY "work_authors"."position") AS "names"
                FROM "books"."work_authors"
                JOIN "books"."authors" ON "authors"."id" = "work_authors"."author_id"
                GROUP BY "work_authors"."work_id"
            ) AS "credits" ON "credits"."work_id" = "works"."id"
        `);
    await queryRunner.query(`
            ALTER TABLE "books"."work_search"
            ADD CONSTRAINT "work_search_pkey" PRIMARY KEY ("work_id")
        `);
    await queryRunner.query(`
            ALTER TABLE "books"."work_search"
            ADD CONSTRAINT "work_search_work_id_fkey" FOREIGN KEY ("work_id")
            REFERENCES "books"."works"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            CREATE INDEX "work_search_title_idx" ON "books"."work_search" ("title")
        `);
    await queryRunner.query(`
            CREATE INDEX "work_search_document_idx" ON "books"."work_search"
            USING gin ("document" public.gin_trgm_ops)
        `);
    await queryRunner.query(`ANALYZE "books"."work_search"`);
  }

  private async createTriggers(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE FUNCTION "books"."refresh_work_search"("work_ids" uuid[]) RETURNS void
            LANGUAGE plpgsql SET search_path = '' AS $$
            BEGIN
                PERFORM 1
                FROM "books"."work_search"
                WHERE "work_id" = ANY ("work_ids")
                ORDER BY "work_id"
                FOR UPDATE;

                UPDATE "books"."work_search"
                SET "title" = "current"."title", "document" = "current"."document"
                FROM (
                    SELECT
                        "works"."id",
                        "books"."search_normalise"("works"."title") AS "title",
                        "books"."search_normalise"(concat_ws(
                            ' ',
                            '',
                            "works"."title",
                            (
                                SELECT string_agg(DISTINCT "editions"."title", ' ')
                                FROM "books"."editions"
                                WHERE "editions"."work_id" = "works"."id"
                            ),
                            (
                                SELECT string_agg("authors"."name", ' ' ORDER BY "work_authors"."position")
                                FROM "books"."work_authors"
                                JOIN "books"."authors" ON "authors"."id" = "work_authors"."author_id"
                                WHERE "work_authors"."work_id" = "works"."id"
                            )
                        )) AS "document"
                    FROM "books"."works"
                    WHERE "works"."id" = ANY ("work_ids")
                ) AS "current"
                WHERE "work_search"."work_id" = "current"."id"
                    AND ("work_search"."title", "work_search"."document")
                        IS DISTINCT FROM ("current"."title", "current"."document");
            END
            $$
        `);
    await queryRunner.query(`
            CREATE FUNCTION "books"."works_insert_add_work_search"() RETURNS trigger
            LANGUAGE plpgsql SET search_path = '' AS $$
            BEGIN
                INSERT INTO "books"."work_search" ("work_id", "title", "document")
                SELECT
                    "id",
                    "books"."search_normalise"("title"),
                    "books"."search_normalise"(concat_ws(' ', '', "title"))
                FROM "new_rows";

                RETURN NULL;
            END
            $$
        `);
    await queryRunner.query(`
            CREATE TRIGGER "works_insert_add_work_search"
            AFTER INSERT ON "books"."works"
            ${TRANSITION_TABLES.INSERT}
            FOR EACH STATEMENT EXECUTE FUNCTION "books"."works_insert_add_work_search"()
        `);
    for (const trigger of REFRESH_TRIGGERS) {
      await this.createRefreshTrigger(queryRunner, trigger);
    }
  }

  private async createRefreshTrigger(
    queryRunner: QueryRunner,
    trigger: RefreshTrigger,
  ): Promise<void> {
    const { name, table, event, changedWorkIds } = trigger;
    await queryRunner.query(`
            CREATE FUNCTION "books"."${name}"() RETURNS trigger
            LANGUAGE plpgsql SET search_path = '' AS $$
            DECLARE
                "changed_work_ids" uuid[];
            BEGIN${lockBeforeRefresh(trigger)}
                "changed_work_ids" := ARRAY(
                    SELECT DISTINCT "affected"."work_id" FROM (${changedWorkIds}
                    ) AS "affected"
                );
                IF cardinality("changed_work_ids") > 0 THEN
                    PERFORM "books"."refresh_work_search"("changed_work_ids");
                END IF;

                RETURN NULL;
            END
            $$
        `);
    await queryRunner.query(`
            CREATE TRIGGER "${name}"
            AFTER ${event} ON "books"."${table}"
            ${TRANSITION_TABLES[event]}
            FOR EACH STATEMENT EXECUTE FUNCTION "books"."${name}"()
        `);
  }
}
