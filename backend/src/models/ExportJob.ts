import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { FormDefinition } from './FormDefinition';
import { User } from './User';

export type ExportJobStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type ExportFormat = 'csv' | 'excel';

@Entity('export_jobs')
export class ExportJob {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'form_id' })
  formId!: string;

  @ManyToOne(() => FormDefinition)
  @JoinColumn({ name: 'form_id' })
  form!: FormDefinition;

  @Column({ length: 20, default: 'pending' })
  status!: ExportJobStatus;

  @Column({ length: 10 })
  format!: ExportFormat;

  @Column({ name: 'file_url', length: 500, nullable: true })
  fileUrl?: string;

  @Column({ type: 'jsonb', nullable: true })
  filters?: any;

  @Column({ name: 'total_rows', default: 0 })
  totalRows!: number;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage?: string;

  @Column({ name: 'created_by', nullable: true })
  createdById?: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'created_by' })
  createdBy?: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @Column({ name: 'completed_at', nullable: true })
  completedAt?: Date;
}
