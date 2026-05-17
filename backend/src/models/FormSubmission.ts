import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { FormDefinition } from './FormDefinition';
import { User } from './User';
import { FormAuditLog } from './FormAuditLog';

@Entity('form_submissions')
export class FormSubmission {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'form_id' })
  formId!: string;

  @ManyToOne(() => FormDefinition)
  @JoinColumn({ name: 'form_id' })
  form!: FormDefinition;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  data!: Record<string, any>;

  @Column({ name: 'submitted_by', nullable: true })
  submittedById?: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'submitted_by' })
  submittedBy?: User;

  @Column({ name: 'submitter_ip', length: 45, nullable: true })
  submitterIp?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @OneToMany(() => FormAuditLog, log => log.submission)
  auditLogs!: FormAuditLog[];
}
