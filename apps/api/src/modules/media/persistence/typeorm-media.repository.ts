import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type EntityManager } from 'typeorm';
import { MediaLimitReachedException } from '../application/media-limit-reached.exception.js';
import type { MediaRepository, UnusedMediaDeletion } from '../application/media-repository.js';
import type { MediaVariant, NewMedia, StoredMedia } from '../domain/media.js';
import type { MediaOrphanCandidate } from '../media-orphans.js';
import { MediaFileEntity } from './media-file.entity.js';

const COUNT_OWNED = `
  SELECT count(*)::int AS owned FROM media.files WHERE owner_id = $1
`;

const LOCK_OWNER = `
  SELECT pg_advisory_xact_lock(hashtextextended('media.files/' || $1::text, 0))
`;

const INSERT_FILE_BELOW_LIMIT = `
  INSERT INTO media.files (id, owner_id, width, height)
  SELECT $1::uuid, $2::uuid, $3::int, $4::int
  WHERE (SELECT count(*) FROM media.files WHERE owner_id = $2) < $5
  RETURNING created_at AS "createdAt"
`;

const INSERT_VARIANTS = `
  INSERT INTO media.file_variants (file_id, name, storage_key, width, height, byte_size)
  SELECT $1::uuid, variant.name, variant.storage_key, variant.width, variant.height, variant.byte_size
  FROM unnest($2::text[], $3::text[], $4::int[], $5::int[], $6::int[])
    AS variant (name, storage_key, width, height, byte_size)
`;

const SELECT_MEDIA = `
  SELECT file.id,
         file.owner_id AS "ownerId",
         file.width,
         file.height,
         file.created_at AS "createdAt",
         json_agg(
           json_build_object(
             'name', variant.name,
             'storageKey', variant.storage_key,
             'width', variant.width,
             'height', variant.height,
             'byteSize', variant.byte_size
           )
           ORDER BY variant.name
         ) AS variants
  FROM media.files AS file
  JOIN media.file_variants AS variant ON variant.file_id = file.id
`;

const SELECT_OWNED = `${SELECT_MEDIA}
  WHERE file.owner_id = $1 AND file.id = $2
  GROUP BY file.id
`;

const SELECT_MANY = `${SELECT_MEDIA}
  WHERE file.id = ANY ($1::uuid[])
  GROUP BY file.id
`;

const MARK_USED = `
  UPDATE media.files SET last_used_at = clock_timestamp() WHERE owner_id = $1 AND id = $2
`;

const SELECT_UNUSED = `
  SELECT id AS "mediaId",
         to_char(last_used_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "lastUsedAt"
  FROM media.files
  WHERE last_used_at < clock_timestamp() - make_interval(secs => $1)
    AND ($2::uuid IS NULL OR id > $2::uuid)
  ORDER BY id
  LIMIT $3
`;

const SELECT_OWNERS = `
  SELECT DISTINCT owner_id AS "ownerId" FROM media.files WHERE id = ANY ($1::uuid[]) ORDER BY owner_id
`;

const LOCK_UNCHANGED = `
  SELECT file.id
  FROM media.files AS file
  JOIN unnest($1::uuid[], $2::timestamptz[]) AS candidate (id, last_used_at)
    ON candidate.id = file.id
  WHERE file.last_used_at <= candidate.last_used_at
  ORDER BY file.id
  FOR UPDATE OF file
`;

const DELETE_VARIANTS_OF = `
  DELETE FROM media.file_variants WHERE file_id = ANY ($1::uuid[])
  RETURNING storage_key AS "storageKey"
`;

const DELETE_FILES = `
  DELETE FROM media.files WHERE id = ANY ($1::uuid[])
`;

const DELETE_OWNED_VARIANTS = `
  DELETE FROM media.file_variants AS variant
  USING media.files AS file
  WHERE variant.file_id = file.id AND file.owner_id = $1 AND file.id = $2
  RETURNING variant.storage_key AS "storageKey"
`;

const DELETE_OWNED_FILE = `
  DELETE FROM media.files WHERE owner_id = $1 AND id = $2 RETURNING id
`;

const INSERT_PENDING_FILE_DELETIONS = `
  INSERT INTO media.pending_file_deletions (storage_key)
  SELECT unnest($1::text[])
  ON CONFLICT (storage_key) DO NOTHING
`;

const DELETE_ALL_OWNED_VARIANTS = `
  DELETE FROM media.file_variants AS variant
  USING media.files AS file
  WHERE variant.file_id = file.id AND file.owner_id = $1
  RETURNING variant.storage_key AS "storageKey"
`;

const DELETE_ALL_OWNED_FILES = `
  DELETE FROM media.files WHERE owner_id = $1
`;

@Injectable()
export class TypeOrmMediaRepository implements MediaRepository {
  constructor(
    @InjectRepository(MediaFileEntity) private readonly files: Repository<MediaFileEntity>,
  ) {}

  async countOwned(ownerId: string): Promise<number> {
    const [row] = await this.files.query<[{ owned: number }]>(COUNT_OWNED, [ownerId]);

    return row.owned;
  }

  add(media: NewMedia, limit: number): Promise<StoredMedia> {
    const { id, ownerId, width, height, variants } = media;

    return this.files.manager.transaction(async (manager) => {
      await manager.query(LOCK_OWNER, [ownerId]);
      const [file] = await manager.query<{ createdAt: Date }[]>(INSERT_FILE_BELOW_LIMIT, [
        id,
        ownerId,
        width,
        height,
        limit,
      ]);
      if (!file) {
        throw new MediaLimitReachedException(limit);
      }

      await manager.query(INSERT_VARIANTS, [id, ...variantColumns(variants)]);

      return { ...media, createdAt: file.createdAt };
    });
  }

  async findOwned(ownerId: string, mediaId: string): Promise<StoredMedia | undefined> {
    const [media] = await this.files.query<StoredMedia[]>(SELECT_OWNED, [ownerId, mediaId]);

    return media;
  }

  async markUsed(ownerId: string, mediaId: string): Promise<boolean> {
    const [, updated] = await this.files.query<[unknown[], number]>(MARK_USED, [ownerId, mediaId]);

    return updated === 1;
  }

  async unusedSince(
    graceSeconds: number,
    afterId: string | null,
    limit: number,
  ): Promise<MediaOrphanCandidate[]> {
    return this.files.query<MediaOrphanCandidate[]>(SELECT_UNUSED, [graceSeconds, afterId, limit]);
  }

  deleteUnused(candidates: readonly MediaOrphanCandidate[]): Promise<UnusedMediaDeletion> {
    const mediaIds = candidates.map(({ mediaId }) => mediaId);
    const lastUsedAts = candidates.map(({ lastUsedAt }) => lastUsedAt);

    return this.files.manager.transaction(async (manager) => {
      const owners = await manager.query<{ ownerId: string }[]>(SELECT_OWNERS, [mediaIds]);
      for (const { ownerId } of owners) {
        await manager.query(LOCK_OWNER, [ownerId]);
      }

      const locked = await manager.query<{ id: string }[]>(LOCK_UNCHANGED, [mediaIds, lastUsedAts]);
      const ids = locked.map(({ id }) => id);
      if (ids.length === 0) {
        return { deletedIds: [], storageKeys: [] };
      }

      const [variants] = await manager.query<DeleteResult<{ storageKey: string }>>(
        DELETE_VARIANTS_OF,
        [ids],
      );
      await manager.query(DELETE_FILES, [ids]);

      return { deletedIds: ids, storageKeys: await pendingDeletionOf(manager, variants) };
    });
  }

  findMany(mediaIds: readonly string[]): Promise<StoredMedia[]> {
    return this.files.query<StoredMedia[]>(SELECT_MANY, [mediaIds]);
  }

  deleteOwned(ownerId: string, mediaId: string): Promise<readonly string[] | undefined> {
    return this.files.manager.transaction(async (manager) => {
      await manager.query(LOCK_OWNER, [ownerId]);
      const [variants] = await manager.query<DeleteResult<{ storageKey: string }>>(
        DELETE_OWNED_VARIANTS,
        [ownerId, mediaId],
      );
      const [, deleted] = await manager.query<DeleteResult<{ id: string }>>(DELETE_OWNED_FILE, [
        ownerId,
        mediaId,
      ]);
      if (deleted !== 1) {
        return undefined;
      }

      return pendingDeletionOf(manager, variants);
    });
  }

  deleteAllOwned(ownerId: string): Promise<readonly string[]> {
    return this.files.manager.transaction(async (manager) => {
      await manager.query(LOCK_OWNER, [ownerId]);
      const [variants] = await manager.query<DeleteResult<{ storageKey: string }>>(
        DELETE_ALL_OWNED_VARIANTS,
        [ownerId],
      );
      await manager.query(DELETE_ALL_OWNED_FILES, [ownerId]);

      return pendingDeletionOf(manager, variants);
    });
  }
}

type DeleteResult<TRow> = [TRow[], number];

async function pendingDeletionOf(
  manager: EntityManager,
  variants: readonly { storageKey: string }[],
): Promise<string[]> {
  const storageKeys = variants.map(({ storageKey }) => storageKey);
  if (storageKeys.length > 0) {
    await manager.query(INSERT_PENDING_FILE_DELETIONS, [storageKeys]);
  }

  return storageKeys;
}

function variantColumns(variants: readonly MediaVariant[]): unknown[][] {
  return [
    variants.map(({ name }) => name),
    variants.map(({ storageKey }) => storageKey),
    variants.map(({ width }) => width),
    variants.map(({ height }) => height),
    variants.map(({ byteSize }) => byteSize),
  ];
}
