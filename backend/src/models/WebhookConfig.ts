import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { FormDefinition } from './FormDefinition';
import { User } from './User';
import { WebhookLog } from './WebhookLog';

export type WebhookEventType = 'form_submit' | 'data_update' | 'data_delete' | 'approval_change';
export type HttpMethod = 'POST' | 'PUT' | 'PATCH';

@Entity('webhook_configs')
export class WebhookConfig {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 200 })
  name!: string;

  @Column({ name: 'form_id' })
  formId!: string;

  @ManyToOne(() => FormDefinition, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'form_id' })
  form!: FormDefinition;

  @Column({ name: 'event_type', length: 30 })
  eventType!: WebhookEventType;

  @Column({ name: 'target_url', length: 500 })
  targetUrl!: string;

  @Column({ name: 'http_method', length: 10, default: 'POST' })
  httpMethod!: HttpMethod;

  @Column({ type: 'jsonb', nullable: true })
  headers?: any;

  @Column({ name: 'signing_key', length: 200, nullable: true })
  signingKey?: string;

  @Column({ name: 'retry_config', type: 'jsonb', default: () => '\'{"maxRetries": 3, "retryIntervalSeconds": 60}\'::jsonb' })
  retryConfig!: { maxRetries: number; retryIntervalSeconds: number };

  @Column({ name: 'is_enabled', default: true })
  isEnabled!: boolean;

  @Column({ name: 'created_by', nullable: true })
  createdById?: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by' })
  createdBy?: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @OneToMany(() => WebhookLog, log => log.webhook)
  logs!: WebhookLog[];
}
