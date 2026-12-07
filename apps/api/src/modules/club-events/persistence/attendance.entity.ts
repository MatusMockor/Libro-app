import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import type { AttendanceStatus } from '../domain/attendance.js';
import { ClubEventEntity } from './club-event.entity.js';

@Entity({ schema: 'club_events', name: 'attendances' })
@Index('attendances_event_id_status_updated_at_idx', ['eventId', 'status', 'updatedAt'])
@Index('attendances_user_id_idx', ['userId'])
@Check('attendances_status_check', `"status" IN ('going', 'maybe')`)
export class AttendanceEntity {
  @PrimaryColumn({ name: 'event_id', type: 'uuid', primaryKeyConstraintName: 'attendances_pkey' })
  eventId: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid', primaryKeyConstraintName: 'attendances_pkey' })
  userId: string;

  @Column({ type: 'text' })
  status: AttendanceStatus;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;

  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt: Date;

  @ManyToOne(() => ClubEventEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id', foreignKeyConstraintName: 'attendances_event_id_fkey' })
  event: Relation<ClubEventEntity>;
}
