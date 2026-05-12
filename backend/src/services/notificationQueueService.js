const logger = require('../utils/logger');
const config = require('../config');
const { client } = require('../config/redis');
const { NotificationRecord } = require('../models');
const { v4: uuidv4 } = require('uuid');

class NotificationQueueService {
  constructor() {
    this.queueName = config.queue.redis.notificationQueue;
    this.retryQueueName = config.queue.redis.retryQueue;
    this.maxRetryCount = config.notification.maxRetryCount || 3;
    this.retryDelayMinutes = config.notification.retryDelayMinutes || 5;
    this.isProcessing = false;
  }

  async enqueueNotification(notificationData) {
    const jobId = uuidv4();
    const job = {
      id: jobId,
      ...notificationData,
      createdAt: new Date().toISOString(),
      retryCount: 0
    };

    try {
      await client.lPush(this.queueName, JSON.stringify(job));
      
      logger.info(`[Queue] 通知已入队: ${jobId}, 类型: ${notificationData.type}, 渠道: ${notificationData.channel}`);
      
      return {
        success: true,
        jobId,
        queueLength: await client.lLen(this.queueName)
      };
    } catch (error) {
      logger.error(`[Queue] 通知入队失败: ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async enqueueBulkNotifications(notifications) {
    const results = [];
    const jobs = notifications.map(data => ({
      id: uuidv4(),
      ...data,
      createdAt: new Date().toISOString(),
      retryCount: 0
    }));

    try {
      const pipeline = client.multi();
      jobs.forEach(job => {
        pipeline.lPush(this.queueName, JSON.stringify(job));
      });
      await pipeline.exec();

      logger.info(`[Queue] 批量通知已入队: ${jobs.length} 条`);
      
      return {
        success: true,
        jobIds: jobs.map(j => j.id),
        count: jobs.length
      };
    } catch (error) {
      logger.error(`[Queue] 批量通知入队失败: ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async dequeueNotification() {
    try {
      const result = await client.rPop(this.queueName);
      
      if (!result) {
        return null;
      }

      const job = JSON.parse(result);
      return job;
    } catch (error) {
      logger.error(`[Queue] 通知出队失败: ${error.message}`);
      return null;
    }
  }

  async enqueueRetry(job, error) {
    job.retryCount = (job.retryCount || 0) + 1;
    job.lastError = error.message;
    job.lastErrorAt = new Date().toISOString();

    if (job.retryCount >= this.maxRetryCount) {
      logger.warn(`[Queue] 通知超过最大重试次数，标记失败: ${job.id}`);
      
      if (job.recordId) {
        await this.updateRecordStatus(job.recordId, 'failed', {
          errorMessage: error.message,
          retryCount: job.retryCount
        });
      }
      
      return false;
    }

    try {
      await client.lPush(this.retryQueueName, JSON.stringify(job));
      
      logger.info(`[Queue] 通知已加入重试队列: ${job.id}, 重试次数: ${job.retryCount}`);
      
      return true;
    } catch (error) {
      logger.error(`[Queue] 通知加入重试队列失败: ${error.message}`);
      return false;
    }
  }

  async processRetryQueue() {
    logger.info('[Queue] 开始处理重试队列');
    
    let processedCount = 0;
    let failedCount = 0;

    while (true) {
      const result = await client.rPop(this.retryQueueName);
      
      if (!result) {
        break;
      }

      const job = JSON.parse(result);
      
      const shouldRetry = await this.shouldRetry(job);
      
      if (shouldRetry) {
        await client.lPush(this.queueName, JSON.stringify(job));
        logger.info(`[Queue] 重试通知已移入主队列: ${job.id}`);
        processedCount++;
      } else {
        if (job.recordId) {
          await this.updateRecordStatus(job.recordId, 'failed', {
            errorMessage: job.lastError || 'Retry timeout',
            retryCount: job.retryCount
          });
        }
        logger.warn(`[Queue] 通知未满足重试条件，丢弃: ${job.id}`);
        failedCount++;
      }
    }

    logger.info(`[Queue] 重试队列处理完成: 成功 ${processedCount}, 失败 ${failedCount}`);
    
    return { processedCount, failedCount };
  }

  async shouldRetry(job) {
    if (!job.lastErrorAt) {
      return true;
    }

    const lastErrorTime = new Date(job.lastErrorAt);
    const now = new Date();
    const delayMs = this.retryDelayMinutes * 60 * 1000;
    const exponentialDelay = delayMs * Math.pow(2, job.retryCount - 1);

    return (now - lastErrorTime) >= exponentialDelay;
  }

  async updateRecordStatus(recordId, status, extraData = {}) {
    try {
      const updateData = { status, ...extraData };
      
      if (status === 'sent') {
        updateData.sentAt = new Date();
      } else if (status === 'delivered') {
        updateData.deliveredAt = new Date();
      } else if (status === 'failed') {
        updateData.failedAt = new Date();
      }

      await NotificationRecord.update(updateData, {
        where: { id: recordId }
      });

      logger.info(`[Queue] 通知记录状态更新: ${recordId} -> ${status}`);
      return true;
    } catch (error) {
      logger.error(`[Queue] 更新通知记录状态失败: ${error.message}`);
      return false;
    }
  }

  async getQueueStats() {
    try {
      const mainQueueLength = await client.lLen(this.queueName);
      const retryQueueLength = await client.lLen(this.retryQueueName);

      const { Op } = require('sequelize');
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const [sentToday, failedToday, pendingToday] = await Promise.all([
        NotificationRecord.count({
          where: {
            status: 'sent',
            createdAt: { [Op.gte]: today }
          }
        }),
        NotificationRecord.count({
          where: {
            status: 'failed',
            createdAt: { [Op.gte]: today }
          }
        }),
        NotificationRecord.count({
          where: {
            status: { [Op.in]: ['pending', 'sending'] },
            createdAt: { [Op.gte]: today }
          }
        })
      ]);

      return {
        mainQueueLength,
        retryQueueLength,
        stats: {
          sentToday,
          failedToday,
          pendingToday,
          successRate: (sentToday + failedToday) > 0 
            ? ((sentToday / (sentToday + failedToday)) * 100).toFixed(2)
            : '0.00'
        }
      };
    } catch (error) {
      logger.error(`[Queue] 获取队列统计失败: ${error.message}`);
      return null;
    }
  }

  async clearQueue() {
    try {
      await client.del(this.queueName);
      await client.del(this.retryQueueName);
      
      logger.info('[Queue] 队列已清空');
      return true;
    } catch (error) {
      logger.error(`[Queue] 清空队列失败: ${error.message}`);
      return false;
    }
  }
}

module.exports = new NotificationQueueService();
