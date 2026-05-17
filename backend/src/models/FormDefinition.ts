import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { User } from './User';
import { FormSubmission } from './FormSubmission';
import { FormAuditLog } from './FormAuditLog';
import { ExportJob } from './ExportJob';
import { FormCategory } from './FormCategory';

export type FormStatus = 'draft' | 'published' | 'archived';

export interface FormLayout {
  labelPosition: 'top' | 'left';
  labelWidth: number;
  columnCount: number;
}

export interface FormSubmitConfig {
  limitPerUser: number | null;
  startTime: string | null;
  endTime: string | null;
  confirmMessage: string;
  redirectUrl: string | null;
}

export interface FormPermission {
  submitRoles: string[];
  viewRoles: string[];
  adminRoles: string[];
}

export interface FormSchema {
  title: string;
  description: string;
  type: string;
  properties: Record<string, any>;
  required: string[];
}

@Entity('form_definitions')
export class FormDefinition {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 200 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'category_id', nullable: true })
  categoryId?: string;

  @ManyToOne(() => FormCategory, { nullable: true })
  @JoinColumn({ name: 'category_id' })
  category?: FormCategory;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  schema!: FormSchema;

  @Column({ default: 1 })
  version!: number;

  @Column({ length: 20, default: 'draft' })
  status!: FormStatus;

  @Column({ type: 'jsonb', default: () => "'{\"labelPosition\": \"top\", \"labelWidth\": 100, \"columnCount\": 1}'::jsonb" })
  layout!: FormLayout;

  @Column({ name: 'submit_config', type: 'jsonb', default: () => "'{\"limitPerUser\": null, \"startTime\": null, \"endTime\": null, \"confirmMessage\": \"提交成功\", \"redirectUrl\": null}'::jsonb" })
  submitConfig!: FormSubmitConfig;

  @Column({ type: 'jsonb', default: () => "'{\"submitRoles\": [], \"viewRoles\": [], \"adminRoles\": []}'::jsonb" })
  permission!: FormPermission;

  @Column({ name: 'compiled_validator', type: 'jsonb', nullable: true })
  compiledValidator?: any;

  @Column({ name: 'created_by', nullable: true })
  createdById?: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'created_by' })
  createdBy?: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @OneToMany(() => FormSubmission, submission => submission.form)
  submissions!: FormSubmission[];

  @OneToMany(() => FormAuditLog, log => log.form)
  auditLogs!: FormAuditLog[];

  @OneToMany(() => ExportJob, job => job.form)
  exportJobs!: ExportJob[];
}
