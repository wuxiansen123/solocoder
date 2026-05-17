import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { ApprovalInstance } from './ApprovalInstance';
import { ApprovalNode } from './ApprovalNode';
import { User } from './User';

@Entity('approval_candidates')
export class ApprovalCandidate {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'instance_id' })
  instanceId!: string;

  @ManyToOne(() => ApprovalInstance, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'instance_id' })
  instance!: ApprovalInstance;

  @Column({ name: 'node_id' })
  nodeId!: string;

  @ManyToOne(() => ApprovalNode, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'node_id' })
  node!: ApprovalNode;

  @Column({ name: 'user_id' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ name: 'has_voted', default: false })
  hasVoted!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
