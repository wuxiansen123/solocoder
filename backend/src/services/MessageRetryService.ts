import cron from 'node-cron';
import Message from '../models/Message';
import ConversationMember from '../models/ConversationMember';
import webSocketService from './WebSocketService';
import OfflineMessage from '../models/OfflineMessage';

const MAX_RETRY_COUNT = 3;
const RETRY_INTERVAL_MINUTES = 1;

interface DeadLetterMessage {
  message_id: string;
  reason: string;
  retry_count: number;
  created_at: Date;
}

class MessageRetryService {
  private deadLetterQueue: DeadLetterMessage[] = [];

  public initialize(): void {
    this.startRetryScheduler();
    console.log('消息重试投递服务已启动');
  }

  private startRetryScheduler(): void {
    cron.schedule(`*/${RETRY_INTERVAL_MINUTES} * * * *`, async () => {
      await this.processRetryQueue();
    });
  }

  private async processRetryQueue(): Promise<void> {
    try {
      const pendingMessages = await Message.findAll({
        where: {
          status: 'sending',
          retry_count: { [Symbol.for('lt')]: MAX_RETRY_COUNT }
        },
        include: [{
          model: ConversationMember,
          as: 'conversation_members',
          where: { user_id: { [Symbol.for('ne')]: Message.sequelize.col('messages.sender_id') } }
        }]
      });

      for (const message of pendingMessages) {
        await this.retryMessage(message);
      }
    } catch (error) {
      console.error('处理重试队列错误:', error);
    }
  }

  private async retryMessage(message: any): Promise<void> {
    try {
      const currentRetryCount = message.retry_count || 0;

      await message.update({
        retry_count: currentRetryCount + 1,
        last_retry_at: new Date()
      });

      const members = await ConversationMember.findAll({
        where: { conversation_id: message.conversation_id }
      });

      for (const member of members) {
        if (member.user_id !== message.sender_id) {
          const isOnline = webSocketService.isUserOnline(BigInt(member.user_id));
          
          if (isOnline) {
            webSocketService.sendToUser(BigInt(member.user_id), {
              type: 'message',
              data: {
                id: message.id.toString(),
                conversation_id: message.conversation_id.toString(),
                sender_id: message.sender_id.toString(),
                type: message.type,
                content: message.content,
                status: 'sent',
                created_at: message.created_at,
                is_retry: true,
                retry_count: currentRetryCount + 1
              }
            });
          } else {
            const existingOfflineMessage = await OfflineMessage.findOne({
              where: { user_id: member.user_id, message_id: message.id }
            });
            
            if (!existingOfflineMessage) {
              await OfflineMessage.create({
                user_id: member.user_id,
                message_id: message.id.toString()
              });
            }
          }
        }
      }

      console.log(`消息 ${message.id} 重试投递成功 (第 ${currentRetryCount + 1} 次)`);
    } catch (error) {
      console.error(`消息重试投递失败 (${message.id}):`, error);
      
      if ((message.retry_count || 0) + 1 >= MAX_RETRY_COUNT) {
        this.addToDeadLetterQueue(message.id.toString(), error instanceof Error ? error.message : '未知错误');
      }
    }
  }

  private addToDeadLetterQueue(messageId: string, reason: string): void {
    this.deadLetterQueue.push({
      message_id: messageId,
      reason,
      retry_count: MAX_RETRY_COUNT,
      created_at: new Date()
    });

    console.error(`消息 ${messageId} 已移入死信队列，原因: ${reason}`);
  }

  public getDeadLetterMessages(): DeadLetterMessage[] {
    return this.deadLetterQueue;
  }

  public clearDeadLetterQueue(): void {
    this.deadLetterQueue = [];
  }

  public async recoverMessagesAfterRestart(): Promise<void> {
    console.log('服务重启后恢复消息投递...');
    
    try {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const pendingMessages = await Message.findAll({
        where: {
          status: 'sending',
          created_at: { [Symbol.for('gt')]: fiveMinutesAgo }
        }
      });

      for (const message of pendingMessages) {
        const existingDelivered = await Message.findOne({
          where: {
            client_msg_id: message.client_msg_id,
            status: 'delivered',
            conversation_id: message.conversation_id,
            sender_id: message.sender_id
          }
        });

        if (existingDelivered) {
          console.log(`检测到重复消息 ${message.client_msg_id}，标记为已投递`);
          await message.update({ status: 'delivered' });
          continue;
        }

        await this.retryMessage(message);
      }

      console.log(`消息恢复完成，共处理 ${pendingMessages.length} 条消息`);
    } catch (error) {
      console.error('恢复消息投递失败:', error);
    }
  }
}

export const messageRetryService = new MessageRetryService();
export default messageRetryService;
