import cron from 'node-cron';
import axios from 'axios';
import AlertRule from '../models/AlertRule';
import AlertEvent from '../models/AlertEvent';
import SyncTask from '../models/SyncTask';
import TaskEngine from './TaskEngine';
import logger from '../utils/logger';
import { config } from '../config';

export class AlertService {
  private static instance: AlertService;
  private task?: cron.ScheduledTask;
  private runningEngines: Map<string, TaskEngine> = new Map();

  private constructor() {}

  static getInstance(): AlertService {
    if (!AlertService.instance) {
      AlertService.instance = new AlertService();
    }
    return AlertService.instance;
  }

  start(): void {
    const intervalMs = config.intervals.alertCheck;
    const cronExpr = `*/${Math.floor(intervalMs / 1000)} * * * *`;
    
    this.task = cron.schedule(cronExpr, async () => {
      await this.checkAllRules();
    });

    logger.info('Alert service started');
  }

  stop(): void {
    if (this.task) {
      this.task.stop();
      logger.info('Alert service stopped');
    }
  }

  registerEngine(taskId: string, engine: TaskEngine): void {
    this.runningEngines.set(taskId, engine);
  }

  unregisterEngine(taskId: string): void {
    this.runningEngines.delete(taskId);
  }

  private async checkAllRules(): Promise<void> {
    try {
      const rules = await AlertRule.findAll({ where: { enabled: true } });
      const tasks = await SyncTask.findAll();

      for (const rule of rules) {
        for (const task of tasks) {
          await this.checkRuleForTask(rule, task);
        }
      }
    } catch (error) {
      logger.error('Error checking alert rules:', error);
    }
  }

  private async checkRuleForTask(rule: AlertRule, task: SyncTask): Promise<void> {
    const engine = this.runningEngines.get(task.id);
    let currentValue: number;

    switch (rule.metric) {
      case 'lag':
        currentValue = engine ? engine.getProgress().currentLag : 0;
        break;
      case 'tps':
        currentValue = engine ? engine.getProgress().currentTps : 0;
        break;
      case 'status':
        currentValue = task.status === 'error' ? 1 : 0;
        break;
      default:
        return;
    }

    const isTriggered = this.evaluateCondition(currentValue, rule.operator, Number(rule.threshold));

    if (isTriggered) {
      await this.triggerAlert(rule, task, currentValue);
    } else {
      await this.resolveAlertIfNeeded(rule, task);
    }
  }

  private evaluateCondition(value: number, operator: string, threshold: number): boolean {
    switch (operator) {
      case '>': return value > threshold;
      case '>=': return value >= threshold;
      case '<': return value < threshold;
      case '<=': return value <= threshold;
      case '=': return value === threshold;
      case '!=': return value !== threshold;
      default: return false;
    }
  }

  private async triggerAlert(rule: AlertRule, task: SyncTask, value: number): Promise<void> {
    const existingAlert = await AlertEvent.findOne({
      where: {
        ruleId: rule.id,
        taskId: task.id,
        status: ['triggered', 'acknowledged'],
      },
    });

    if (existingAlert) {
      return;
    }

    const description = `Alert "${rule.name}" triggered for task "${task.name}": ${rule.metric} ${rule.operator} ${rule.threshold} (current: ${value})`;
    
    const alertEvent = await AlertEvent.create({
      ruleId: rule.id,
      taskId: task.id,
      triggerValue: value,
      description,
      status: 'triggered',
    });

    logger.warn(description);
    await this.sendNotification(rule, alertEvent);
  }

  private async resolveAlertIfNeeded(rule: AlertRule, task: SyncTask): Promise<void> {
    const alertEvent = await AlertEvent.findOne({
      where: {
        ruleId: rule.id,
        taskId: task.id,
        status: ['triggered', 'acknowledged'],
      },
    });

    if (alertEvent) {
      await alertEvent.update({
        status: 'resolved',
        resolvedAt: new Date(),
      });

      logger.info(`Alert resolved for task "${task.name}": ${rule.name}`);
    }
  }

  private async sendNotification(rule: AlertRule, alertEvent: AlertEvent): Promise<void> {
    try {
      if (rule.notificationType === 'email') {
        await this.sendEmailNotification(rule, alertEvent);
      } else if (rule.notificationType === 'webhook') {
        await this.sendWebhookNotification(rule, alertEvent);
      }
    } catch (error) {
      logger.error('Failed to send notification:', error);
    }
  }

  private async sendEmailNotification(rule: AlertRule, alertEvent: AlertEvent): Promise<void> {
    const config = rule.notificationConfig as any;
    if (!config?.emails || config.emails.length === 0) {
      return;
    }

    logger.info(`Sending email notification to ${config.emails.join(', ')}: ${alertEvent.description}`);
  }

  private async sendWebhookNotification(rule: AlertRule, alertEvent: AlertEvent): Promise<void> {
    const config = rule.notificationConfig as any;
    if (!config?.url) {
      return;
    }

    try {
      await axios.post(config.url, {
        alertId: alertEvent.id,
        ruleName: rule.name,
        metric: rule.metric,
        triggerValue: alertEvent.triggerValue,
        threshold: rule.threshold,
        description: alertEvent.description,
        triggeredAt: alertEvent.triggeredAt,
      }, {
        headers: config.headers || {},
        timeout: 5000,
      });

      logger.info(`Webhook notification sent to ${config.url}`);
    } catch (error) {
      logger.error('Webhook notification failed:', error);
    }
  }

  async acknowledgeAlert(alertId: string): Promise<void> {
    const alert = await AlertEvent.findByPk(alertId);
    if (alert) {
      await alert.update({ status: 'acknowledged' });
    }
  }

  async resolveAlert(alertId: string): Promise<void> {
    const alert = await AlertEvent.findByPk(alertId);
    if (alert) {
      await alert.update({ status: 'resolved', resolvedAt: new Date() });
    }
  }
}

export default AlertService.getInstance();
