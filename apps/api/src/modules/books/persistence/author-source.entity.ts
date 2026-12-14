import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { AuthorEntity } from './author.entity.js';

@Entity({ schema: 'books', name: 'author_sources' })
@Check('author_sources_source_check', `"source" IN ('open_library', 'nkp_authority')`)
@Index('author_sources_author_id_idx', ['authorId'])
export class AuthorSourceEntity {
  @PrimaryColumn({ type: 'text', primaryKeyConstraintName: 'author_sources_pkey' })
  source: string;

  @PrimaryColumn({
    name: 'external_id',
    type: 'text',
    primaryKeyConstraintName: 'author_sources_pkey',
  })
  externalId: string;

  @Column({ name: 'author_id', type: 'uuid' })
  authorId: string;

  @ManyToOne(() => AuthorEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'author_id', foreignKeyConstraintName: 'author_sources_author_id_fkey' })
  author: Relation<AuthorEntity>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
