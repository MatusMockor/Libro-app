import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ schema: 'library', name: 'want_to_read' })
@Index('want_to_read_user_id_created_at_work_id_idx', ['userId', 'createdAt', 'workId'])
export class WantToReadEntity {
  @PrimaryColumn({ name: 'user_id', type: 'uuid', primaryKeyConstraintName: 'want_to_read_pkey' })
  userId: string;

  @PrimaryColumn({ name: 'work_id', type: 'uuid', primaryKeyConstraintName: 'want_to_read_pkey' })
  workId: string;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;
}
