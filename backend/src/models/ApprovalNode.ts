import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { ApprovalFlow } from './ApprovalFlow';

export type NodeType = 'start' | 'approver' | 'cc' | 'condition' | 'end';

@Entity('approval_nodes')
export class ApprovalNode {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'flow_id' })
  flowId!: string;

  @ManyToOne(() => ApprovalFlow, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'flow_id' })
  flow!: ApprovalFlow;

  @Column({ name: 'node_key', length: 100 })
  nodeKey!: string;

  @Column({ length: 100 })
  name!: string;

  @Column({ name: 'node_type', length: 20 })
  nodeType!: NodeType;

  @Column({ name: 'approver_config', type: 'jsonb', nullable: true })
  approverConfig?: any;

  @Column({ name: 'timeout_config', type: 'jsonb', nullable: true })
  timeoutConfig?: any;

  @Column({ name: 'reject_target_node_id', nullable: true })
  rejectTargetNodeId?: string;

  @Column({ name: 'condition_expression', type: 'text', nullable: true })
  conditionExpression?: string;

  @Column({ default: 0 })
  order!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
