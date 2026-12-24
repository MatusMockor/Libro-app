import { Column, Entity, Index, JoinColumn, OneToOne, PrimaryColumn, type Relation } from 'typeorm';
import { WorkEntity } from './work.entity.js';

@Entity({ schema: 'books', name: 'work_search' })
@Index('work_search_document_idx', { synchronize: false })
export class WorkSearchEntity {
  @PrimaryColumn({ name: 'work_id', type: 'uuid', primaryKeyConstraintName: 'work_search_pkey' })
  workId: string;

  @OneToOne(() => WorkEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'work_id', foreignKeyConstraintName: 'work_search_work_id_fkey' })
  work: Relation<WorkEntity>;

  @Index('work_search_title_idx')
  @Column({ type: 'text', collation: 'C' })
  title: string;

  @Column({ type: 'text' })
  document: string;
}
