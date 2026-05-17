import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { FormDefinition } from './FormDefinition';
import { User } from './User';
import { ApprovalNode } from './ApprovalNode';
import { ApprovalInstance } from './ApprovalInstance';

@Entity('approval_flows')
export class ApprovalFlow {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'form_id' })
  formId!: string;

  @ManyToOne(() => FormDefinition, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'form_id' })
  form!: FormDefinition;

  @Column({ length: 200 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'flow_definition', type: 'jsonb', default: () => "'{}'::jsonb" })
  flowDefinition!: any;

  @Column({ name: 'is_enabled', default: true })
  isEnabled!: boolean;

  @Column({ default: 1 })
  version!: number;

  @Column({ name: 'created_by', nullable: true })
  createdById?: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by' })
  createdBy?: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @OneToMany(() => ApprovalNode, node => node.flow)
  nodes!: ApprovalNode[];

  @OneToMany(() => ApprovalInstance, instance => instance.flow)
  instances!: ApprovalInstance[];
}
