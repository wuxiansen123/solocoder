import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { ApprovalFlow } from './ApprovalFlow';
import { FormDefinition } from './FormDefinition';
import { FormSubmission } from './FormSubmission';
import { User } from './User';
import { ApprovalNode } from './ApprovalNode';
import { ApprovalRecord } from './ApprovalRecord';

export type ApprovalStatus = 'pending' | 'in_progress' | 'approved' | 'rejected' | 'transferred';

@Entity('approval_instances')
export class ApprovalInstance {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'flow_id' })
  flowId!: string;

  @ManyToOne(() => ApprovalFlow, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'flow_id' })
  flow!: ApprovalFlow;

  @Column({ name: 'form_id' })
  formId!: string;

  @ManyToOne(() => FormDefinition, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'form_id' })
  form!: FormDefinition;

  @Column({ name: 'submission_id' })
  submissionId!: string;

  @ManyToOne(() => FormSubmission, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'submission_id' })
  submission!: FormSubmission;

  @Column({ name: 'current_node_id', nullable: true })
  currentNodeId?: string;

  @ManyToOne(() => ApprovalNode, { nullable: true })
  @JoinColumn({ name: 'current_node_id' })
  currentNode?: ApprovalNode;

  @Column({ length: 20, default: 'pending' })
  status!: ApprovalStatus;

  @Column({ name: 'initiator_id', nullable: true })
  initiatorId?: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'initiator_id' })
  initiator?: User;

  @CreateDateColumn({ name: 'started_at' })
  startedAt!: Date;

  @Column({ name: 'completed_at', nullable: true })
  completedAt?: Date;

  @OneToMany(() => ApprovalRecord, record => record.instance)
  records!: ApprovalRecord[];
}
