import Queue from 'bull';
import { Worker } from 'worker_threads';
import path from 'path';
import ConversationMember from '../models/ConversationMember';
import Message from '../models/Message';
import webSocketService from './WebSocketService';
import OfflineMessage from '../models/OfflineMessage';

const BATCH_SIZE = 50;
const CONCURRENT_BATCHES = 2;
const MAX_CONCURRENT_WORKERS = 4;

interface PushTask {
  messageId: string;
  conversationId: string;
  memberIds: string[];
  senderId: string;
}

class GroupMessageService {
  private highPriorityQueue: Queue.Queue<PushTask>;
  private normalPriorityQueue: Queue.Queue<PushTask>;

  constructor() {
    this.highPriorityQueue = new Queue('high-priority-group-messages', {
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379')
      }
    });

    this.normalPriorityQueue = new Queue('normal-group-messages', {
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379')
      }
    });

    this.initializeQueueProcessors();
  }

  private initializeQueueProcessors(): void {
    this.highPriorityQueue.process(MAX_CONCURRENT_WORKERS, async (job) => {
      await this.processPushTask(job.data, 'high');
    });

    this.normalPriorityQueue.process(MAX_CONCURRENT_WORKERS, async (job) => {
      await this.processPushTask(job.data, 'normal');
    });

    this.highPriorityQueue.on('completed', (job) => {
      console.log(`高优群消息推送完成: ${job.data.messageId}`);
    });

    this.normalPriorityQueue.on('completed', (job) => {
      console.log(`普通群消息推送完成: ${job.data.messageId}`);
    });
  }

  public async enqueueMessage(message: any, conversationId: string, senderId: string): Promise<void> {
    const members = await ConversationMember.findAll({
      where: { conversation_id: conversationId }
    });

    const memberIds = members
      .filter(m => m.user_id.toString() !== senderId)
      .map(m => m.user_id.toString());

    const memberCount = memberIds.length;

    const queue = memberCount >= 500 ? this.highPriorityQueue : this.normalPriorityQueue;

    const batches: string[][] = [];
    for (let i = 0; i < memberIds.length; i += BATCH_SIZE) {
      batches.push(memberIds.slice(i, i + BATCH_SIZE));
    }

    for (const batch of batches) {
      await queue.add({
        messageId: message.id.toString(),
        conversationId,
        memberIds: batch,
        senderId
      }, {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000
        }
      });
    }

    console.log(`群消息已入队: ${message.id}, 成员数: ${memberCount}, 分批数: ${batches.length}`);
  }

  private async processPushTask(task: PushTask, priority: string): Promise<void> {
    try {
      const message = await Message.findByPk(task.messageId);
      if (!message) {
        throw new Error(`消息不存在: ${task.messageId}`);
      }

      const results = await this.pushBatch(message, task.memberIds, task.senderId);

      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;

      console.log(`[${priority}] 群消息推送批次完成: 成功 ${successCount}, 失败 ${failCount}`);
    } catch (error) {
      console.error('推送任务处理失败:', error);
      throw error;
    }
  }

  private async pushBatch(message: any, memberIds: string[], senderId: string): Promise<Array<{ userId: string; success: boolean }>> {
    const results: Array<{ userId: string; success: boolean }> = [];

    const chunks: string[][] = [];
    for (let i = 0; i < memberIds.length; i += CONCURRENT_BATCHES) {
      chunks.push(memberIds.slice(i, i + CONCURRENT_BATCHES));
    }

    for (const chunk of chunks) {
      const promises = chunk.map(async (memberId) => {
        try {
          await this.pushToMember(message, memberId);
          return { userId: memberId, success: true };
        } catch (error) {
          console.error(`推送给用户 ${memberId} 失败:`, error);
          return { userId: memberId, success: false };
        }
      });

      const chunkResults = await Promise.allSettled(promises);
      for (const result of chunkResults) {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          results.push({ userId: 'unknown', success: false });
        }
      }
    }

    return results;
  }

  private async pushToMember(message: any, memberId: string): Promise<void> {
    const isOnline = webSocketService.isUserOnline(BigInt(memberId));

    if (isOnline) {
      webSocketService.sendToUser(BigInt(memberId), {
        type: 'message',
        data: {
          id: message.id.toString(),
          conversation_id: message.conversation_id.toString(),
          sender_id: message.sender_id.toString(),
          type: message.type,
          content: message.content,
          status: 'sent',
          created_at: message.created_at
        }
      });
    } else {
      const existingOfflineMessage = await OfflineMessage.findOne({
        where: { user_id: memberId, message_id: message.id }
      });

      if (!existingOfflineMessage) {
        await OfflineMessage.create({
          user_id: memberId,
          message_id: message.id.toString()
        });
      }
    }
  }

  public getQueueStats(): Promise<{ highPriority: { waiting: number; active: number }; normalPriority: { waiting: number; active: number } }> {
    return Promise.all([
      this.highPriorityQueue.getJobCounts(),
      this.normalPriorityQueue.getJobCounts()
    ]).then(([highStats, normalStats]) => ({
      highPriority: { waiting: highStats.waiting, active: highStats.active },
      normalPriority: { waiting: normalStats.waiting, active: normalStats.active }
    }));
  }
}

export const groupMessageService = new GroupMessageService();
export default groupMessageService;
