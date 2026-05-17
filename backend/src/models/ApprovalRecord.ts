import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { ApprovalInstance } from './ApprovalInstance';
import { ApprovalNode } from './ApprovalNode';
import { User } from './User';

export type ApprovalAction = 'approve' | 'reject' | 'transfer' | 'add_sign' | 'cc' | 'auto_approve';

@Entity('approval_records')
export class ApprovalRecord {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'instance_id' })
  instanceId!: string;

  @ManyToOne(() => ApprovalInstance, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'instance_id' })
  instance!: ApprovalInstance;

  @Column({ name: 'node_id', nullable: true })
  nodeId?: string;

  @ManyToOne(() => ApprovalNode, { nullable: true })
  @JoinColumn({ name: 'node_id' })
  node?: ApprovalNode;

  @Column({ name: 'approver_id', nullable: true })
  approverId?: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'approver_id' })
  approver?: User;

  @Column({ length: 20 })
  action!: ApprovalAction;

  @Column({ type: 'text', nullable: true })
  comment?: string;

  @Column({ name: 'signature_image', length: 500, nullable: true })
  signatureImage?: string;

  @Column({ name: 'is_signed', default: false })
  isSigned!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
