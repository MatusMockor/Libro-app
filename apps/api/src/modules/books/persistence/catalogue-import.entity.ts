import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ schema: 'books', name: 'catalogue_imports' })
@Check('catalogue_imports_source_check', `"source" IN ('open_library', 'nkp_cnb', 'nkp_skc')`)
@Check('catalogue_imports_status_check', `"status" IN ('running', 'completed', 'abandoned')`)
@Check('catalogue_imports_position_check', '"position" >= 0')
@Index('catalogue_imports_running_source_input_key', ['source', 'input'], {
  unique: true,
  where: `"status" = 'running'`,
})
export class CatalogueImportEntity {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'catalogue_imports_pkey' })
  id: string;

  @Column({ type: 'text' })
  source: string;

  @Column({ type: 'text' })
  input: string;

  @Column({ name: 'input_fingerprint', type: 'text' })
  inputFingerprint: string;

  @Column({ type: 'text', array: true })
  languages: string[];

  @Column({ type: 'text', default: 'running' })
  status: string;

  @Column({ type: 'integer', default: 0 })
  position: number;

  @Column({ name: 'records_read', type: 'integer', default: 0 })
  recordsRead: number;

  @Column({ name: 'works_created', type: 'integer', default: 0 })
  worksCreated: number;

  @Column({ name: 'works_merged', type: 'integer', default: 0 })
  worksMerged: number;

  @Column({ name: 'records_existing', type: 'integer', default: 0 })
  recordsExisting: number;

  @Column({ name: 'records_filtered', type: 'integer', default: 0 })
  recordsFiltered: number;

  @Column({ name: 'records_malformed', type: 'integer', default: 0 })
  recordsMalformed: number;

  @Column({ name: 'records_conflicting', type: 'integer', default: 0 })
  recordsConflicting: number;

  @CreateDateColumn({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt: Date | null;
}
