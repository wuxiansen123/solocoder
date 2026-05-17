import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { FormDefinition } from './FormDefinition';
import { FormSubmission } from './FormSubmission';
import { FormAuditLog } from './FormAuditLog';
import { ExportJob } from './ExportJob';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true, length: 50 })
  username!: string;

  @Column({ unique: true, length: 100 })
  email!: string;

  @Column({ name: 'password_hash', length: 255 })
  passwordHash!: string;

  @Column({ name: 'full_name', length: 100, nullable: true })
  fullName?: string;

  @Column({ length: 20, default: 'user' })
  role!: string;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @OneToMany(() => FormDefinition, form => form.createdBy)
  forms!: FormDefinition[];

  @OneToMany(() => FormSubmission, submission => submission.submittedBy)
  submissions!: FormSubmission[];

  @OneToMany(() => FormAuditLog, log => log.operator)
  auditLogs!: FormAuditLog[];

  @OneToMany(() => ExportJob, job => job.createdBy)
  exportJobs!: ExportJob[];
}
