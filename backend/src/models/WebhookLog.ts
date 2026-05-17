import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { WebhookConfig } from './WebhookConfig';

export type WebhookLogStatus = 'pending' | 'success' | 'failed' | 'retrying';

@Entity('webhook_logs')
export class WebhookLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'webhook_id' })
  webhookId!: string;

  @ManyToOne(() => WebhookConfig, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'webhook_id' })
  webhook!: WebhookConfig;

  @Column({ name: 'event_type', length: 30, nullable: true })
  eventType?: string;

  @Column({ name: 'request_url', length: 500 })
  requestUrl!: string;

  @Column({ name: 'request_method', length: 10 })
  requestMethod!: string;

  @Column({ name: 'request_headers', type: 'jsonb', nullable: true })
  requestHeaders?: any;

  @Column({ name: 'request_body', type: 'jsonb', nullable: true })
  requestBody?: any;

  @Column({ name: 'response_status', nullable: true })
  responseStatus?: number;

  @Column({ name: 'response_body', type: 'text', nullable: true })
  responseBody?: string;

  @Column({ name: 'retry_count', default: 0 })
  retryCount!: number;

  @Column({ length: 20, default: 'pending' })
  status!: WebhookLogStatus;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @Column({ name: 'completed_at', nullable: true })
  completedAt?: Date;
}
