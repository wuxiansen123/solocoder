import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { FormDefinition } from './FormDefinition';
import { User } from './User';

@Entity('form_versions')
export class FormVersion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'form_id' })
  formId!: string;

  @ManyToOne(() => FormDefinition, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'form_id' })
  form!: FormDefinition;

  @Column()
  version!: number;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  schema!: any;

  @Column({ type: 'jsonb', nullable: true })
  layout?: any;

  @Column({ name: 'submit_config', type: 'jsonb', nullable: true })
  submitConfig?: any;

  @Column({ type: 'jsonb', nullable: true })
  permission?: any;

  @Column({ name: 'change_log', type: 'text', nullable: true })
  changeLog?: string;

  @Column({ name: 'published_by', nullable: true })
  publishedById?: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'published_by' })
  publishedBy?: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
