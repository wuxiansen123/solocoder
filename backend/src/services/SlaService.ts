import SlaPolicy, { SlaMetric, INotifier } from '../models/SlaPolicy';
import SlaViolation from '../models/SlaViolation';
import SlaDailyStat from '../models/SlaDailyStat';
import SyncTask from '../models/SyncTask';
import TaskEngine from './TaskEngine';
import logger from '../utils/logger';
import { Op, QueryTypes } from 'sequelize';
import cron from 'node-cron';
import sequelize from '../config/database';

export interface ISlaEvaluationResult {
  policyId: string;
  metric: SlaMetric;
  threshold: number;
  currentValue: number;
  violated: boolean;
  violationCount: number;
}

export class SlaService {
  async createPolicy(
    taskId: string,
    metric: SlaMetric,
    threshold: number,
    notificationLevel: string,
    notifiers?: INotifier[]
  ): Promise<SlaPolicy> {
    const task = await SyncTask.findByPk(taskId);
    if (!task) {
      throw new Error('Sync task not found');
    }

    const policy = await SlaPolicy.create({
      taskId,
      metric,
      threshold,
      notificationLevel: notificationLevel as any,
      notifiers,
      enabled: true,
    });

    logger.info(`Created SLA policy for task ${taskId}: ${metric} <= ${threshold}`);
    return policy;
  }

  async updatePolicy(
    id: string,
    updates: Partial<{
      threshold: number;
      notificationLevel: string;
      notifiers: INotifier[];
      enabled: boolean;
    }>
  ): Promise<SlaPolicy> {
    const policy = await SlaPolicy.findByPk(id);
    if (!policy) {
      throw new Error('SLA policy not found');
    }

    await policy.update(updates);
    return policy;
  }

  async deletePolicy(id: string): Promise<void> {
    const policy = await SlaPolicy.findByPk(id);
    if (!policy) {
      throw new Error('SLA policy not found');
    }

    await policy.destroy();
    logger.info(`Deleted SLA policy: ${id}`);
  }

  async getPoliciesByTask(taskId: string): Promise<SlaPolicy[]> {
    return await SlaPolicy.findAll({
      where: { taskId },
      order: [['createdAt', 'DESC']],
    });
  }

  async evaluateAllPolicies(): Promise<ISlaEvaluationResult[]> {
    const policies = await SlaPolicy.findAll({ where: { enabled: true } });
    const results: ISlaEvaluationResult[] = [];

    for (const policy of policies) {
      try {
        const result = await this.evaluatePolicy(policy);
        results.push(result);

        if (result.violated) {
          await this.handleViolation(policy, result);
        }
      } catch (error) {
        logger.error(`Failed to evaluate policy ${policy.id}:`, error);
      }
    }

    return results;
  }

  private async evaluatePolicy(policy: SlaPolicy): Promise<ISlaEvaluationResult> {
    const engine = TaskEngine.getTaskEngine(policy.taskId);
    const metrics = engine?.getMetrics() || { latency: 0, tps: 0, totalRows: 0 };

    let currentValue = 0;
    let violated = false;

    switch (policy.metric) {
      case 'latency':
        currentValue = metrics.latency;
        violated = currentValue > policy.threshold;
        break;
      case 'tps':
        currentValue = metrics.tps;
        violated = currentValue < policy.threshold;
        break;
      case 'consistency':
        currentValue = await this.getConsistencyRate(policy.taskId);
        violated = currentValue < policy.threshold;
        break;
    }

    const recentViolations = await SlaViolation.count({
      where: {
        policyId: policy.id,
        createdAt: {
          [Op.gte]: new Date(Date.now() - 60 * 60 * 1000),
        },
      },
    });

    return {
      policyId: policy.id,
      metric: policy.metric,
      threshold: policy.threshold,
      currentValue,
      violated,
      violationCount: recentViolations + (violated ? 1 : 0),
    };
  }

  private async getConsistencyRate(taskId: string): Promise<number> {
    const { DataConsistencyService } = require('./DataConsistencyService');
    try {
      const report = await DataConsistencyService.getLatestReport(taskId);
      return report ? report.consistencyRate * 100 : 100;
    } catch {
      return 100;
    }
  }

  private async handleViolation(policy: SlaPolicy, result: ISlaEvaluationResult): Promise<void> {
    const violation = await SlaViolation.create({
      policyId: policy.id,
      taskId: policy.taskId,
      metricValue: result.currentValue,
      violationCount: result.violationCount,
      notified: false,
    });

    logger.warn(
      `SLA violation detected: policy=${policy.id}, metric=${policy.metric}, ` +
        `value=${result.currentValue}, threshold=${policy.threshold}, count=${result.violationCount}`
    );

    if (policy.notifiers && policy.notifiers.length > 0) {
      await this.sendNotifications(policy, violation);
      await violation.update({ notified: true });
    }

    if (result.violationCount >= 3) {
      await this.escalateViolation(policy, violation);
    }
  }

  private async sendNotifications(policy: SlaPolicy, violation: SlaViolation): Promise<void> {
    if (!policy.notifiers) return;

    for (const notifier of policy.notifiers) {
      try {
        switch (notifier.type) {
          case 'email':
            await this.sendEmailNotification(notifier.target, policy, violation);
            break;
          case 'webhook':
            await this.sendWebhookNotification(notifier.target, policy, violation);
            break;
          case 'slack':
            await this.sendSlackNotification(notifier.target, policy, violation);
            break;
        }
      } catch (error) {
        logger.error(`Failed to send ${notifier.type} notification:`, error);
      }
    }
  }

  private async sendEmailNotification(email: string, policy: SlaPolicy, violation: SlaViolation): Promise<void> {
    const subject = `SLA Violation: ${policy.metric} - Task ${policy.taskId}`;
    const body = `
      SLA Violation Detected

      Metric: ${policy.metric}
      Current Value: ${violation.metricValue}
      Threshold: ${policy.threshold}
      Violation Count: ${violation.violationCount}
      Time: ${new Date().toISOString()}
    `;

    logger.info(`Sending email to ${email}: ${subject}`);
  }

  private async sendWebhookNotification(url: string, policy: SlaPolicy, violation: SlaViolation): Promise<void> {
    const axios = require('axios');
    try {
      await axios.post(url, {
        event: 'sla_violation',
        policyId: policy.id,
        taskId: policy.taskId,
        metric: policy.metric,
        currentValue: violation.metricValue,
        threshold: policy.threshold,
        violationCount: violation.violationCount,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Webhook notification failed:', error);
    }
  }

  private async sendSlackNotification(webhookUrl: string, policy: SlaPolicy, violation: SlaViolation): Promise<void> {
    const axios = require('axios');
    const message = {
      attachments: [
        {
          color: 'danger',
          title: `SLA Violation: ${policy.metric}`,
          fields: [
            { title: 'Task ID', value: policy.taskId, short: true },
            { title: 'Current Value', value: violation.metricValue.toString(), short: true },
            { title: 'Threshold', value: policy.threshold.toString(), short: true },
            { title: 'Violation Count', value: violation.violationCount.toString(), short: true },
          ],
          ts: Math.floor(Date.now() / 1000),
        },
      ],
    };

    try {
      await axios.post(webhookUrl, message);
    } catch (error) {
      logger.error('Slack notification failed:', error);
    }
  }

  private async escalateViolation(policy: SlaPolicy, violation: SlaViolation): Promise<void> {
    logger.error(
      `SLA violation escalated: policy=${policy.id}, count=${violation.violationCount}`
    );
  }

  async generateDailyStats(taskId: string, date: Date): Promise<void> {
    const policies = await this.getPoliciesByTask(taskId);
    if (policies.length === 0) return;

    const engine = TaskEngine.getTaskEngine(taskId);
    const metrics = engine?.getMetrics() || { latency: 0, tps: 0, totalRows: 0 };

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const violations = await SlaViolation.count({
      where: {
        taskId,
        createdAt: {
          [Op.gte]: startOfDay,
          [Op.lt]: endOfDay,
        },
      },
    });

    const consistencyRate = await this.getConsistencyRate(taskId);

    await SlaDailyStat.upsert({
      taskId,
      statDate: date,
      avgLatency: metrics.latency,
      minTps: metrics.tps,
      maxTps: metrics.tps,
      avgTps: metrics.tps,
      consistencyPassRate: consistencyRate,
      totalViolations: violations,
    });

    logger.info(`Generated daily SLA stats for task ${taskId}`);
  }

  async getDailyStats(taskId: string, days: number = 30): Promise<SlaDailyStat[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    return await SlaDailyStat.findAll({
      where: {
        taskId,
        statDate: {
          [Op.gte]: startDate,
        },
      },
      order: [['statDate', 'ASC']],
    });
  }

  async getViolations(taskId: string, days: number = 7): Promise<SlaViolation[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    return await SlaViolation.findAll({
      where: {
        taskId,
        createdAt: {
          [Op.gte]: startDate,
        },
      },
      include: [{ model: SlaPolicy, as: 'policy' }],
      order: [['createdAt', 'DESC']],
    });
  }

  async generateDailyStatsForAllTasks(date?: Date): Promise<{ success: number; failed: number }> {
    const targetDate = date || new Date();
    const tasks = await SyncTask.findAll({
      where: {
        status: { [Op.in]: ['running', 'idle', 'paused'] },
      },
    });

    let success = 0;
    let failed = 0;

    for (const task of tasks) {
      try {
        await this.generateDailyStats(task.id, targetDate);
        success++;
      } catch (error) {
        logger.error(`Failed to generate daily SLA stats for task ${task.id}:`, error);
        failed++;
      }
    }

    logger.info(`Generated daily SLA stats: ${success} success, ${failed} failed`);
    return { success, failed };
  }

  async getAggregatedDailyStats(
    startDate: Date,
    endDate: Date,
    taskIds?: string[]
  ): Promise<Array<{ statDate: string; taskId: string; avgLatency: number; avgTps: number; consistencyPassRate: number }>> {
    const whereClause: any = {
      statDate: {
        [Op.gte]: startDate,
        [Op.lte]: endDate,
      },
    };

    if (taskIds && taskIds.length > 0) {
      whereClause.taskId = { [Op.in]: taskIds };
    }

    const results = await sequelize.query(
      `
      SELECT 
        stat_date as "statDate",
        task_id as "taskId",
        AVG(avg_latency) as "avgLatency",
        AVG(avg_tps) as "avgTps",
        AVG(consistency_pass_rate) as "consistencyPassRate"
      FROM sla_daily_stats
      WHERE ${taskIds && taskIds.length > 0 ? 'task_id IN (:taskIds) AND ' : ''}stat_date BETWEEN :startDate AND :endDate
      GROUP BY stat_date, task_id
      ORDER BY stat_date, task_id
      `,
      {
        type: QueryTypes.SELECT,
        replacements: {
          startDate: startDate.toISOString().split('T')[0],
          endDate: endDate.toISOString().split('T')[0],
          taskIds,
        },
      }
    );

    return results as any;
  }

  scheduleDailyStatsGeneration(): void {
    cron.schedule('0 2 * * *', async () => {
      logger.info('Starting daily SLA stats generation...');
      try {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        await this.generateDailyStatsForAllTasks(yesterday);
        logger.info('Daily SLA stats generation completed');
      } catch (error) {
        logger.error('Daily SLA stats generation failed:', error);
      }
    });

    logger.info('Scheduled daily SLA stats generation at 2:00 AM');
  }

  async createPartitionForMonth(year: number, month: number): Promise<void> {
    const partitionName = `sla_daily_stats_${year}_${String(month).padStart(2, '0')}`;
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = month === 12 
      ? `${year + 1}-01-01` 
      : `${year}-${String(month + 1).padStart(2, '0')}-01`;

    try {
      await sequelize.query(
        `
        CREATE TABLE IF NOT EXISTS ${partitionName}
        PARTITION OF sla_daily_stats
        FOR VALUES FROM ('${startDate}') TO ('${endDate}')
        `
      );
      logger.info(`Created partition ${partitionName}`);
    } catch (error) {
      logger.error(`Failed to create partition ${partitionName}:`, error);
    }
  }

  async initializePartitions(): Promise<void> {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    for (let i = -1; i <= 2; i++) {
      let year = currentYear;
      let month = currentMonth + i;
      
      if (month > 12) {
        month -= 12;
        year += 1;
      } else if (month < 1) {
        month += 12;
        year -= 1;
      }

      await this.createPartitionForMonth(year, month);
    }
  }
}

const slaService = new SlaService();

slaService.scheduleDailyStatsGeneration();

export default slaService;
