import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  NewWantedBook,
  WantToReadRepository,
} from '../application/want-to-read-repository.js';
import type { LibraryPageQuery } from '../domain/shelf.js';
import {
  decideWantToRead,
  type WantedBook,
  type WantToReadInsert,
  type WantToReadOutcome,
} from '../domain/want-to-read.js';
import { WantToReadEntity } from './want-to-read.entity.js';

const LOCK_WANT_TO_READ_OF = `
  SELECT pg_advisory_xact_lock(hashtextextended('library.want_to_read/' || $1::text, 0))
`;

const INSERT_WANTED_BOOK = `
  WITH inserted AS (
    INSERT INTO library.want_to_read (user_id, work_id, created_at)
    SELECT $1, $2, clock_timestamp()
    WHERE (SELECT count(*) FROM library.want_to_read WHERE user_id = $1) < $3
    ON CONFLICT (user_id, work_id) DO NOTHING
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM inserted) AS inserted,
         EXISTS (
           SELECT 1 FROM library.want_to_read WHERE user_id = $1 AND work_id = $2
         ) AS existed
`;

const DELETE_WANTED_BOOK = `
  DELETE FROM library.want_to_read WHERE user_id = $1 AND work_id = $2
`;

const SELECT_WANTED_BOOKS = `
  SELECT work_id AS "workId", created_at AS "addedAt"
  FROM library.want_to_read
  WHERE user_id = $1
  ORDER BY created_at DESC, work_id DESC
  LIMIT $2 OFFSET $3
`;

const DELETE_ALL_OF_USER = `
  DELETE FROM library.want_to_read WHERE user_id = $1
`;

@Injectable()
export class TypeOrmWantToReadRepository implements WantToReadRepository {
  constructor(
    @InjectRepository(WantToReadEntity) private readonly wanted: Repository<WantToReadEntity>,
  ) {}

  add({ userId, workId, limit }: NewWantedBook): Promise<WantToReadOutcome> {
    return this.wanted.manager.transaction(async (manager) => {
      await manager.query(LOCK_WANT_TO_READ_OF, [userId]);
      const [insert] = await manager.query<[WantToReadInsert]>(INSERT_WANTED_BOOK, [
        userId,
        workId,
        limit,
      ]);

      return decideWantToRead(insert);
    });
  }

  async remove(userId: string, workId: string): Promise<void> {
    await this.wanted.query(DELETE_WANTED_BOOK, [userId, workId]);
  }

  list(userId: string, { limit, offset }: LibraryPageQuery): Promise<WantedBook[]> {
    return this.wanted.query<WantedBook[]>(SELECT_WANTED_BOOKS, [userId, limit, offset]);
  }

  async deleteAllOf(userId: string): Promise<void> {
    await this.wanted.query(DELETE_ALL_OF_USER, [userId]);
  }
}
