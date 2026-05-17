import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from './User';

export type TemplateCategory = 'hr' | 'admin' | 'finance' | 'tech' | 'other';

@Entity('form_templates')
export class FormTemplate {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 200 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ length: 100 })
  category!: TemplateCategory;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  schema!: any;

  @Column({ type: 'jsonb', nullable: true })
  layout?: any;

  @Column({ name: 'preview_image', length: 500, nullable: true })
  previewImage?: string;

  @Column({ name: 'usage_count', default: 0 })
  usageCount!: number;

  @Column({ name: 'is_public', default: true })
  isPublic!: boolean;

  @Column({ name: 'created_by', nullable: true })
  createdById?: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by' })
  createdBy?: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
