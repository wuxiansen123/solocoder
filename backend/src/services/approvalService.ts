import { AppDataSource } from '../config/database';
import { ApprovalFlow } from '../models/ApprovalFlow';
import { ApprovalNode, NodeType } from '../models/ApprovalNode';
import { ApprovalInstance, ApprovalStatus } from '../models/ApprovalInstance';
import { ApprovalRecord, ApprovalAction } from '../models/ApprovalRecord';
import { ApprovalCandidate } from '../models/ApprovalCandidate';
import { FormSubmission } from '../models/FormSubmission';
import { User } from '../models/User';
import { In } from 'typeorm';
import { triggerWebhook } from './webhookQueue';
import { logger } from '../utils/logger';

const flowRepository = AppDataSource.getRepository(ApprovalFlow);
const nodeRepository = AppDataSource.getRepository(ApprovalNode);
const instanceRepository = AppDataSource.getRepository(ApprovalInstance);
const recordRepository = AppDataSource.getRepository(ApprovalRecord);
const candidateRepository = AppDataSource.getRepository(ApprovalCandidate);
const submissionRepository = AppDataSource.getRepository(FormSubmission);
const userRepository = AppDataSource.getRepository(User);

export class ApprovalService {
  async createFlow(formId: string, data: any, userId: string) {
    const flow = flowRepository.create({
      formId,
      name: data.name,
      description: data.description,
      flowDefinition: data.flowDefinition || {},
      createdById: userId,
    });
    await flowRepository.save(flow);

    if (data.nodes && data.nodes.length > 0) {
      for (let i = 0; i < data.nodes.length; i++) {
        const nodeData = data.nodes[i];
        const node = nodeRepository.create({
          flowId: flow.id,
          nodeKey: nodeData.nodeKey || `node_${i}`,
          name: nodeData.name,
          nodeType: nodeData.nodeType,
          approverConfig: nodeData.approverConfig,
          timeoutConfig: nodeData.timeoutConfig,
          rejectTargetNodeId: nodeData.rejectTargetNodeId,
          conditionExpression: nodeData.conditionExpression,
          order: i,
        });
        await nodeRepository.save(node);
      }
    }

    return flow;
  }

  async updateFlow(flowId: string, data: any) {
    const flow = await flowRepository.findOne({ where: { id: flowId } });
    if (!flow) throw new Error('Flow not found');

    flow.name = data.name || flow.name;
    flow.description = data.description !== undefined ? data.description : flow.description;
    flow.flowDefinition = data.flowDefinition || flow.flowDefinition;
    flow.version += 1;
    flow.isEnabled = data.isEnabled !== undefined ? data.isEnabled : flow.isEnabled;
    await flowRepository.save(flow);

    if (data.nodes) {
      await nodeRepository.delete({ flowId });
      for (let i = 0; i < data.nodes.length; i++) {
        const nodeData = data.nodes[i];
        const node = nodeRepository.create({
          flowId,
          nodeKey: nodeData.nodeKey || `node_${i}`,
          name: nodeData.name,
          nodeType: nodeData.nodeType,
          approverConfig: nodeData.approverConfig,
          timeoutConfig: nodeData.timeoutConfig,
          rejectTargetNodeId: nodeData.rejectTargetNodeId,
          conditionExpression: nodeData.conditionExpression,
          order: i,
        });
        await nodeRepository.save(node);
      }
    }

    return flow;
  }

  async getFlowByFormId(formId: string) {
    return flowRepository.findOne({
      where: { formId, isEnabled: true },
      relations: ['nodes'],
      order: { nodes: { order: 'ASC' } },
    });
  }

  async startApproval(formId: string, submissionId: string, initiatorId: string) {
    const flow = await this.getFlowByFormId(formId);
    if (!flow) {
      logger.info(`No approval flow configured for form ${formId}, skipping approval`);
      return null;
    }

    const startNode = flow.nodes.find(n => n.nodeType === 'start');
    if (!startNode) {
      throw new Error('Start node not found in approval flow');
    }

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const instance = instanceRepository.create({
        flowId: flow.id,
        formId,
        submissionId,
        status: 'in_progress',
        initiatorId,
      });
      await instanceRepository.save(instance);

      const nextNode = await this.getNextNode(flow.id, startNode.id, {});
      if (nextNode) {
        instance.currentNodeId = nextNode.id;
        await instanceRepository.save(instance);
        await this.generateCandidates(instance.id, nextNode.id, {});
      }

      await queryRunner.commitTransaction();

      const submission = await submissionRepository.findOne({ where: { id: submissionId } });
      await triggerWebhook(formId, 'approval_change', {
        instanceId: instance.id,
        status: 'in_progress',
        data: submission?.data,
      }, submissionId);

      return instance;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async getNextNode(flowId: string, currentNodeId: string, data: any): Promise<ApprovalNode | null> {
    const nodes = await nodeRepository.find({
      where: { flowId },
      order: { order: 'ASC' },
    });

    const currentIndex = nodes.findIndex(n => n.id === currentNodeId);
    if (currentIndex === -1 || currentIndex === nodes.length - 1) return null;

    let nextIndex = currentIndex + 1;
    while (nextIndex < nodes.length) {
      const nextNode = nodes[nextIndex];
      
      if (nextNode.nodeType === 'condition') {
        const conditionMet = this.evaluateCondition(nextNode.conditionExpression, data);
        if (conditionMet) {
          return nodes[nextIndex + 1] || null;
        }
        nextIndex += 2;
      } else {
        return nextNode;
      }
    }

    return null;
  }

  private evaluateCondition(expression: string | undefined, data: any): boolean {
    if (!expression) return true;
    
    try {
      const fn = new Function('data', `return ${expression};`);
      return fn(data);
    } catch (error) {
      logger.error('Condition evaluation error:', error);
      return true;
    }
  }

  private async generateCandidates(instanceId: string, nodeId: string, data: any) {
    const node = await nodeRepository.findOne({ where: { id: nodeId } });
    if (!node || !node.approverConfig) return;

    const config = node.approverConfig;
    let approverIds: string[] = [];

    switch (config.type) {
      case 'fixed':
        approverIds = config.userIds || [];
        break;
      case 'role':
        const users = await userRepository.find({ where: { role: In(config.roles || []) } });
        approverIds = users.map(u => u.id);
        break;
      case 'dynamic':
        const fieldValue = data[config.fieldName];
        if (fieldValue) {
          approverIds = Array.isArray(fieldValue) ? fieldValue : [fieldValue];
        }
        break;
    }

    for (const userId of approverIds) {
      const candidate = candidateRepository.create({
        instanceId,
        nodeId,
        userId,
        hasVoted: false,
      });
      await candidateRepository.save(candidate);
    }
  }

  async approve(instanceId: string, approverId: string, comment?: string) {
    const instance = await instanceRepository.findOne({
      where: { id: instanceId },
      relations: ['flow', 'submission'],
    });
    if (!instance) throw new Error('Approval instance not found');
    if (instance.status !== 'in_progress') throw new Error('Approval not in progress');

    const candidate = await candidateRepository.findOne({
      where: { instanceId, nodeId: instance.currentNodeId!, userId: approverId, hasVoted: false },
    });
    if (!candidate) throw new Error('Not an approver or already voted');

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      candidate.hasVoted = true;
      await candidateRepository.save(candidate);

      const record = recordRepository.create({
        instanceId,
        nodeId: instance.currentNodeId,
        approverId,
        action: 'approve',
        comment,
      });
      await recordRepository.save(record);

      const remainingCandidates = await candidateRepository.count({
        where: { instanceId, nodeId: instance.currentNodeId!, hasVoted: false },
      });

      if (remainingCandidates === 0) {
        const nextNode = await this.getNextNode(instance.flowId, instance.currentNodeId!, instance.submission.data);
        
        if (nextNode && nextNode.nodeType !== 'end') {
          instance.currentNodeId = nextNode.id;
          await instanceRepository.save(instance);
          await this.generateCandidates(instanceId, nextNode.id, instance.submission.data);
        } else {
          instance.status = 'approved';
          instance.completedAt = new Date();
          await instanceRepository.save(instance);
        }
      }

      await queryRunner.commitTransaction();

      await triggerWebhook(instance.formId, 'approval_change', {
        instanceId,
        status: instance.status,
        approverId,
        action: 'approve',
      }, instance.submissionId);

      return instance;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async reject(instanceId: string, approverId: string, comment?: string) {
    const instance = await instanceRepository.findOne({
      where: { id: instanceId },
      relations: ['flow', 'submission', 'currentNode'],
    });
    if (!instance) throw new Error('Approval instance not found');
    if (instance.status !== 'in_progress') throw new Error('Approval not in progress');

    const candidate = await candidateRepository.findOne({
      where: { instanceId, nodeId: instance.currentNodeId!, userId: approverId, hasVoted: false },
    });
    if (!candidate) throw new Error('Not an approver or already voted');

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      candidate.hasVoted = true;
      await candidateRepository.save(candidate);

      const record = recordRepository.create({
        instanceId,
        nodeId: instance.currentNodeId,
        approverId,
        action: 'reject',
        comment,
      });
      await recordRepository.save(record);

      const rejectTargetNodeId = instance.currentNode?.rejectTargetNodeId;
      if (rejectTargetNodeId) {
        instance.currentNodeId = rejectTargetNodeId;
        await candidateRepository.delete({ instanceId });
        await this.generateCandidates(instanceId, rejectTargetNodeId, instance.submission.data);
      } else {
        instance.status = 'rejected';
        instance.completedAt = new Date();
        await instanceRepository.save(instance);
      }

      await queryRunner.commitTransaction();

      await triggerWebhook(instance.formId, 'approval_change', {
        instanceId,
        status: instance.status,
        approverId,
        action: 'reject',
      }, instance.submissionId);

      return instance;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async transfer(instanceId: string, approverId: string, targetUserId: string, comment?: string) {
    const instance = await instanceRepository.findOne({ where: { id: instanceId } });
    if (!instance || instance.status !== 'in_progress') throw new Error('Invalid approval instance');

    const candidate = await candidateRepository.findOne({
      where: { instanceId, nodeId: instance.currentNodeId!, userId: approverId, hasVoted: false },
    });
    if (!candidate) throw new Error('Not an approver or already voted');

    candidate.hasVoted = true;
    await candidateRepository.save(candidate);

    const newCandidate = candidateRepository.create({
      instanceId,
      nodeId: instance.currentNodeId!,
      userId: targetUserId,
      hasVoted: false,
    });
    await candidateRepository.save(newCandidate);

    const record = recordRepository.create({
      instanceId,
      nodeId: instance.currentNodeId,
      approverId,
      action: 'transfer',
      comment: `${comment} -> 转交给用户 ${targetUserId}`,
    });
    await recordRepository.save(record);

    return instance;
  }

  async getApprovalInstances(formId: string, userId?: string, status?: ApprovalStatus) {
    const where: any = { formId };
    if (userId) where.initiatorId = userId;
    if (status) where.status = status;

    return instanceRepository.find({
      where,
      relations: ['initiator', 'currentNode'],
      order: { startedAt: 'DESC' },
    });
  }

  async getPendingApprovals(userId: string) {
    const candidates = await candidateRepository.find({
      where: { userId, hasVoted: false },
      relations: ['instance', 'instance.initiator', 'node'],
    });

    return candidates.filter(c => c.instance.status === 'in_progress');
  }

  async getApprovalHistory(instanceId: string) {
    return recordRepository.find({
      where: { instanceId },
      relations: ['approver', 'node'],
      order: { createdAt: 'ASC' },
    });
  }
}

export const approvalService = new ApprovalService();
