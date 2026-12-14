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
import { WorkEntity } from './work.entity.js';

@Entity({ schema: 'books', name: 'work_sources' })
@Check('work_sources_source_check', `"source" IN ('open_library', 'nkp_cnb', 'nkp_skc')`)
@Index('work_sources_work_id_idx', ['workId'])
export class WorkSourceEntity {
  @PrimaryColumn({ type: 'text', primaryKeyConstraintName: 'work_sources_pkey' })
  source: string;

  @PrimaryColumn({
    name: 'external_id',
    type: 'text',
    primaryKeyConstraintName: 'work_sources_pkey',
  })
  externalId: string;

  @Column({ name: 'work_id', type: 'uuid' })
  workId: string;

  @ManyToOne(() => WorkEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'work_id', foreignKeyConstraintName: 'work_sources_work_id_fkey' })
  work: Relation<WorkEntity>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
