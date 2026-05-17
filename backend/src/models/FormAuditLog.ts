import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { FormDefinition } from './FormDefinition';
import { FormSubmission } from './FormSubmission';
import { User } from './User';

export type AuditAction = 'create' | 'update' | 'delete' | 'publish' | 'submit' | 'view';

@Entity('form_audit_logs')
export class FormAuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'form_id' })
  formId!: string;

  @ManyToOne(() => FormDefinition)
  @JoinColumn({ name: 'form_id' })
  form!: FormDefinition;

  @Column({ name: 'submission_id', nullable: true })
  submissionId?: string;

  @ManyToOne(() => FormSubmission, { nullable: true })
  @JoinColumn({ name: 'submission_id' })
  submission?: FormSubmission;

  @Column({ length: 50 })
  action!: AuditAction;

  @Column({ name: 'operator_id', nullable: true })
  operatorId?: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'operator_id' })
  operator?: User;

  @Column({ type: 'jsonb', nullable: true })
  detail?: any;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
