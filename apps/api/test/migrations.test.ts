import type { DataSource } from 'typeorm';
import { verify } from '@node-rs/argon2';
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import cliDataSource from '../src/database/data-source.js';

const EXTENSIONS = ['pg_trgm', 'postgis', 'unaccent', 'vector'];
const MODULE_TABLES = [
  'auth.deleted_accounts',
  'auth.identities',
  'auth.password_reset_tokens',
  'auth.refresh_tokens',
  'auth.sessions',
  'auth.sign_in_nonces',
  'auth.users',
  'books.author_sources',
  'books.authors',
  'books.catalogue_imports',
  'books.editions',
  'books.work_authors',
  'books.work_search',
  'books.work_sources',
  'books.works',
  'club_events.attendances',
  'club_events.events',
  'encouragements.congratulations',
  'encouragements.insights',
  'feed.activities',
  'feed.likes',
  'feed.post_photos',
  'feed.posts',
  'feed.reactions',
  'media.file_variants',
  'media.files',
  'media.pending_file_deletions',
  'moderation.reports',
  'profiles.blocks',
  'profiles.follows',
  'profiles.profiles',
  'profiles.top_books',
  'reading.checkpoints',
  'reading.marked_parts',
  'reading.readings',
  'reading.session_participants',
  'reading.sessions',
  'reading.sharing_settings',
  'reviews.reviews',
  'tree.finished_trees',
];
const MODULE_SCHEMAS = [
  'auth',
  'books',
  'club_events',
  'encouragements',
  'feed',
  'media',
  'moderation',
  'profiles',
  'reading',
  'reviews',
  'tree',
];

async function installedExtensions(dataSource: DataSource): Promise<string[]> {
  const rows: { extname: string }[] = await dataSource.query(
    'SELECT extname FROM pg_extension WHERE extname = ANY($1) ORDER BY extname',
    [EXTENSIONS],
  );

  return rows.map((row) => row.extname);
}

async function moduleTables(dataSource: DataSource): Promise<string[]> {
  const rows: { name: string }[] = await dataSource.query(
    `SELECT table_schema || '.' || table_name AS name
     FROM information_schema.tables
     WHERE table_schema = ANY($1)
     ORDER BY name`,
    [MODULE_SCHEMAS],
  );

  return rows.map((row) => row.name);
}

async function schemaExists(dataSource: DataSource, schema: string): Promise<boolean> {
  const rows: unknown[] = await dataSource.query(
    'SELECT 1 FROM information_schema.schemata WHERE schema_name = $1',
    [schema],
  );

  return rows.length > 0;
}

const CATALOGUE_SEARCH_INDEXES = [
  'authors_name_search_idx',
  'editions_title_search_idx',
  'works_title_search_idx',
];

async function catalogueSearchIndexes(dataSource: DataSource): Promise<string[]> {
  const rows = await dataSource.query<{ name: string }[]>(
    `SELECT indexname AS name FROM pg_indexes
     WHERE schemaname = 'books' AND indexname LIKE '%search%' ORDER BY name`,
  );

  return rows.map(({ name }) => name);
}

async function catalogueRoutines(dataSource: DataSource): Promise<string[]> {
  const rows = await dataSource.query<{ name: string }[]>(
    `SELECT tgname AS name FROM pg_trigger
     JOIN pg_class ON pg_class.oid = tgrelid
     WHERE relnamespace = 'books'::regnamespace AND NOT tgisinternal
     UNION
     SELECT proname FROM pg_proc WHERE pronamespace = 'books'::regnamespace
     ORDER BY name`,
  );

  return rows.map(({ name }) => name);
}

interface StoredPassword {
  email: string;
  passwordHash: string | null;
}

const GOOGLE_ONLY_USERS = 9;

const PASSWORD_USERS = [
  { email: 'password-a@example.test', passwordHash: 'a-password-hash' },
  { email: 'password-z@example.test', passwordHash: 'z-password-hash' },
];

async function arrangePasswordAndGoogleOnlyUsers(dataSource: DataSource): Promise<void> {
  await dataSource.query(
    `INSERT INTO auth.users (email, password_hash)
     SELECT email, password_hash FROM unnest($1::text[], $2::text[]) AS users (email, password_hash)`,
    [
      PASSWORD_USERS.map(({ email }) => email),
      PASSWORD_USERS.map(({ passwordHash }) => passwordHash),
    ],
  );
  await dataSource.query(
    `INSERT INTO auth.users (email, password_hash)
     SELECT 'google-only-' || n || '@example.test', NULL FROM generate_series(1, $1::int) AS n`,
    [GOOGLE_ONLY_USERS],
  );
  await dataSource.query(
    `INSERT INTO auth.identities (provider, subject, user_id)
     SELECT 'google', 'subject-' || email, id FROM auth.users WHERE email LIKE 'google-only-%'`,
  );
}

function storedPasswords(dataSource: DataSource): Promise<StoredPassword[]> {
  return dataSource.query<StoredPassword[]>(
    'SELECT email, password_hash AS "passwordHash" FROM auth.users ORDER BY email',
  );
}

async function tableExists(dataSource: DataSource, table: string): Promise<boolean> {
  const [row] = await dataSource.query<{ exists: boolean }[]>(
    'SELECT to_regclass($1) IS NOT NULL AS exists',
    [table],
  );

  return row?.exists === true;
}

async function revertUntilTableIsGone(dataSource: DataSource, table: string): Promise<void> {
  for (let step = 0; step < dataSource.migrations.length; step += 1) {
    if (!(await tableExists(dataSource, table))) {
      return;
    }

    await dataSource.undoLastMigration();
  }
}

async function passwordHashIsNullable(dataSource: DataSource): Promise<boolean> {
  const [column] = await dataSource.query<{ nullable: boolean }[]>(
    `SELECT is_nullable = 'YES' AS nullable
     FROM information_schema.columns
     WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = 'password_hash'`,
  );

  return column?.nullable === true;
}

async function revertAllMigrations(dataSource: DataSource): Promise<void> {
  for (let step = 0; step < dataSource.migrations.length; step += 1) {
    await dataSource.undoLastMigration();
  }
}

describe('database migrations', () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    dataSource = await cliDataSource.initialize();
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  it('enables the required extensions', async () => {
    await dataSource.runMigrations();

    expect(await installedExtensions(dataSource)).toEqual(EXTENSIONS);
  });

  it('creates the module schemas with their tables', async () => {
    await dataSource.runMigrations();

    expect(await moduleTables(dataSource)).toEqual(MODULE_TABLES);
  });

  it('keeps Google-only users with an unusable password when the identities migration is reverted', async () => {
    await dataSource.runMigrations();
    await arrangePasswordAndGoogleOnlyUsers(dataSource);
    onTestFinished(async () => {
      await dataSource.runMigrations();
      await dataSource.query('DELETE FROM auth.users');
    });

    await revertUntilTableIsGone(dataSource, 'auth.identities');
    const stored = await storedPasswords(dataSource);
    const googleOnly = stored.filter(({ email }) => email.startsWith('google-only-'));
    const googleOnlyHashes = googleOnly.map(({ passwordHash }) => passwordHash ?? '');

    expect(await tableExists(dataSource, 'auth.identities')).toBe(false);
    expect(await passwordHashIsNullable(dataSource)).toBe(false);
    expect(stored.filter(({ email }) => email.startsWith('password-'))).toStrictEqual(
      PASSWORD_USERS,
    );
    expect(googleOnly).toHaveLength(GOOGLE_ONLY_USERS);
    expect(new Set(googleOnlyHashes).size).toBe(GOOGLE_ONLY_USERS);
    for (const passwordHash of googleOnlyHashes) {
      expect(passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
      expect(await verify(passwordHash, '')).toBe(false);
    }

    await dataSource.runMigrations();
    expect(await moduleTables(dataSource)).toEqual(MODULE_TABLES);
  });

  it('keeps the posts without text, their likes and reactions when the photos migration is reverted', async () => {
    await dataSource.runMigrations();
    const [textOnly, photoOnly] = await dataSource.query<[{ id: string }, { id: string }]>(
      `INSERT INTO feed.posts (author_id, text, created_at)
       VALUES (gen_random_uuid(), 'Text only', now() - interval '1 minute'),
              (gen_random_uuid(), NULL, now())
       RETURNING id`,
    );
    await dataSource.query(
      `INSERT INTO feed.post_photos (post_id, position, media_id) VALUES ($1, 1, gen_random_uuid())`,
      [photoOnly.id],
    );
    await dataSource.query(
      `INSERT INTO feed.likes (post_id, user_id) VALUES ($1, gen_random_uuid())`,
      [photoOnly.id],
    );
    await dataSource.query(
      `INSERT INTO feed.reactions (post_id, user_id, reaction) VALUES ($1, gen_random_uuid(), 'heart')`,
      [photoOnly.id],
    );
    onTestFinished(async () => {
      await dataSource.runMigrations();
      await dataSource.query('DELETE FROM feed.posts');
    });

    await revertUntilTableIsGone(dataSource, 'feed.post_photos');

    expect(await tableExists(dataSource, 'feed.post_photos')).toBe(false);
    expect(
      await dataSource.query(
        `SELECT post.id,
                post.text,
                (SELECT count(*)::int FROM feed.likes WHERE post_id = post.id) AS likes,
                (SELECT count(*)::int FROM feed.reactions WHERE post_id = post.id) AS reactions
         FROM feed.posts AS post
         ORDER BY post.created_at`,
      ),
    ).toEqual([
      { id: textOnly.id, text: 'Text only', likes: 0, reactions: 0 },
      { id: photoOnly.id, text: '📷', likes: 1, reactions: 1 },
    ]);

    await dataSource.runMigrations();
    expect(await moduleTables(dataSource)).toEqual(MODULE_TABLES);
  });

  it('fills the search rows of the existing catalogue and restores the old indexes when reverted', async () => {
    await dataSource.runMigrations();
    onTestFinished(async () => {
      await dataSource.runMigrations();
      await dataSource.query('TRUNCATE books.works, books.authors CASCADE');
    });
    await revertUntilTableIsGone(dataSource, 'books.work_search');

    expect(await tableExists(dataSource, 'books.work_search')).toBe(false);
    expect(await catalogueSearchIndexes(dataSource)).toEqual(CATALOGUE_SEARCH_INDEXES);
    expect(await catalogueRoutines(dataSource)).toEqual(['search_normalise']);

    await dataSource.query(
      `WITH work AS (
         INSERT INTO books.works (title) VALUES ('Dobré znamenia'), ('Šťastie') RETURNING id, title
       ), author AS (
         INSERT INTO books.authors (name) VALUES ('Terry Pratchett'), ('Neil Gaiman')
         RETURNING id, name
       ), credit AS (
         INSERT INTO books.work_authors (work_id, author_id, position)
         SELECT work.id, author.id, CASE author.name WHEN 'Terry Pratchett' THEN 1 ELSE 2 END
         FROM work CROSS JOIN author WHERE work.title = 'Dobré znamenia'
       )
       INSERT INTO books.editions (work_id, language, title)
       SELECT work.id, 'en', edition.title
       FROM work CROSS JOIN (VALUES ('Good Omens'), ('Good Omens'), (NULL)) AS edition (title)
       WHERE work.title = 'Dobré znamenia'`,
    );
    await dataSource.runMigrations();

    expect(
      await dataSource.query('SELECT title, document FROM books.work_search ORDER BY title'),
    ).toEqual([
      {
        title: 'dobre znamenia',
        document: ' dobre znamenia good omens terry pratchett neil gaiman',
      },
      { title: 'stastie', document: ' stastie' },
    ]);
    expect(await catalogueSearchIndexes(dataSource)).toEqual([
      'work_search_document_idx',
      'work_search_pkey',
      'work_search_title_idx',
    ]);
  });

  it('removes the extensions and module schemas when every migration is reverted', async () => {
    await dataSource.runMigrations();
    await revertAllMigrations(dataSource);

    expect(await installedExtensions(dataSource)).toEqual([]);
    for (const schema of MODULE_SCHEMAS) {
      expect(await schemaExists(dataSource, schema)).toBe(false);
    }
    expect(await dataSource.showMigrations()).toBe(true);
  });

  it('re-applies every migration after a full revert', async () => {
    await revertAllMigrations(dataSource);
    await dataSource.runMigrations();

    expect(await installedExtensions(dataSource)).toEqual(EXTENSIONS);
    expect(await moduleTables(dataSource)).toEqual(MODULE_TABLES);
    expect(await dataSource.showMigrations()).toBe(false);
  });
});
