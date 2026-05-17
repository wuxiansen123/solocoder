import { Request, Response } from 'express';
import { AlertRule, AlertEvent } from '../models';
import { Op } from 'sequelize';
import esClient from '../config/elasticsearch';

export const getAlertRules = async (req: Request, res: Response) => {
  try {
    const rules = await AlertRule.findAll({
      order: [['createdAt', 'DESC']]
    });

    res.json(rules);
  } catch (error) {
    console.error('Error getting alert rules:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getAlertRule = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const rule = await AlertRule.findByPk(id);

    if (!rule) {
      return res.status(404).json({ error: 'Alert rule not found' });
    }

    res.json(rule);
  } catch (error) {
    console.error('Error getting alert rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createAlertRule = async (req: Request, res: Response) => {
  try {
    const {
      name,
      query,
      interval,
      condition,
      silenceMinutes,
      notifyChannel,
      notifyConfig,
      suppressionConfig,
      escalationConfig,
      enabled
    } = req.body;

    const rule = await AlertRule.create({
      name,
      query,
      interval: interval || 5,
      condition,
      silenceMinutes: silenceMinutes || 60,
      notifyChannel,
      notifyConfig,
      suppressionConfig: suppressionConfig || {},
      escalationConfig: escalationConfig || {},
      enabled: enabled !== false
    });

    res.status(201).json(rule);
  } catch (error) {
    console.error('Error creating alert rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateAlertRule = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      name,
      query,
      interval,
      condition,
      silenceMinutes,
      notifyChannel,
      notifyConfig,
      suppressionConfig,
      escalationConfig,
      enabled
    } = req.body;

    const rule = await AlertRule.findByPk(id);
    if (!rule) {
      return res.status(404).json({ error: 'Alert rule not found' });
    }

    await rule.update({
      name,
      query,
      interval,
      condition,
      silenceMinutes,
      notifyChannel,
      notifyConfig,
      suppressionConfig,
      escalationConfig,
      enabled
    });

    res.json(rule);
  } catch (error) {
    console.error('Error updating alert rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteAlertRule = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const rule = await AlertRule.findByPk(id);
    if (!rule) {
      return res.status(404).json({ error: 'Alert rule not found' });
    }

    await rule.destroy();
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting alert rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getAlertEvents = async (req: Request, res: Response) => {
  try {
    const { ruleId, status, limit = 50 } = req.query;
    
    const where: any = {};
    if (ruleId) where.ruleId = ruleId;
    if (status) where.status = status;

    const events = await AlertEvent.findAll({
      where,
      order: [['triggeredAt', 'DESC']],
      limit: Number(limit)
    });

    res.json(events);
  } catch (error) {
    console.error('Error getting alert events:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateAlertEventStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, acknowledgedBy } = req.body;

    const event = await AlertEvent.findByPk(id);
    if (!event) {
      return res.status(404).json({ error: 'Alert event not found' });
    }

    await event.update({ 
      status, 
      acknowledgedBy,
      acknowledgedAt: status === 'acknowledged' ? new Date() : undefined
    });

    res.json(event);
  } catch (error) {
    console.error('Error updating alert event status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const checkSuppressionConditions = async (rule: any): Promise<{ shouldSuppress: boolean; reason?: string }> => {
  const suppressionConfig = rule.suppressionConfig as any || {};
  const now = new Date();

  if (suppressionConfig.silenceMinutes) {
    const silenceEndTime = new Date(now.getTime() - suppressionConfig.silenceMinutes * 60 * 1000);
    
    const recentEvents = await AlertEvent.count({
      where: {
        ruleId: rule.id,
        triggeredAt: {
          [Op.gte]: silenceEndTime
        }
      }
    });

    if (recentEvents > 0) {
      return { shouldSuppress: true, reason: 'Within silence period' };
    }
  }

  if (suppressionConfig.maxNotificationsPerHour) {
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    
    const recentNotifications = await AlertEvent.count({
      where: {
        ruleId: rule.id,
        notified: true,
        triggeredAt: {
          [Op.gte]: oneHourAgo
        }
      }
    });

    if (recentNotifications >= suppressionConfig.maxNotificationsPerHour) {
      return { shouldSuppress: true, reason: 'Max notifications per hour exceeded' };
    }
  }

  if (suppressionConfig.dependentAlertRuleIds && suppressionConfig.dependentAlertRuleIds.length > 0) {
    const activeDependentAlerts = await AlertEvent.count({
      where: {
        ruleId: { [Op.in]: suppressionConfig.dependentAlertRuleIds },
        status: 'open',
        triggeredAt: {
          [Op.gte]: new Date(now.getTime() - 30 * 60 * 1000)
        }
      }
    });

    if (activeDependentAlerts > 0) {
      return { shouldSuppress: true, reason: 'Dependent alert already active' };
    }
  }

  return { shouldSuppress: false };
};

export const evaluateAlertRules = async () => {
  console.log('Starting alert rule evaluation...');

  try {
    const rules = await AlertRule.findAll({
      where: { enabled: true }
    });

    for (const rule of rules) {
      const now = new Date();
      const startTime = new Date(now.getTime() - rule.interval * 60 * 1000);

      try {
        const suppressionResult = await checkSuppressionConditions(rule);
        if (suppressionResult.shouldSuppress) {
          console.log(`Alert rule "${rule.name}" suppressed: ${suppressionResult.reason}`);
          continue;
        }

        const result = await esClient.count({
          index: 'log-*',
          query: {
            bool: {
              must: [
                { query_string: { query: rule.query } },
                {
                  range: {
                    '@timestamp': {
                      gte: startTime.toISOString(),
                      lte: now.toISOString()
                    }
                  }
                }
              ]
            }
          }
        });

        const count = result.count;
        const condition = rule.condition as any;
        const value = Number(condition.value);
        let triggered = false;

        switch (condition.operator) {
          case 'gt':
            triggered = count > value;
            break;
          case 'lt':
            triggered = count < value;
            break;
          case 'gte':
            triggered = count >= value;
            break;
          case 'lte':
            triggered = count <= value;
            break;
          case 'eq':
            triggered = count === value;
            break;
        }

        if (triggered) {
          console.log(`Alert rule "${rule.name}" triggered! Count: ${count}`);

          await AlertEvent.create({
            ruleId: rule.id,
            ruleName: rule.name,
            queryResult: { count },
            triggeredAt: new Date(),
            notified: true,
            status: 'open'
          });

          await rule.update({ lastTriggeredAt: new Date() });

          sendNotification(rule, count);
        }
      } catch (error) {
        console.error(`Error evaluating rule "${rule.name}":`, error);
      }
    }

    console.log('Alert rule evaluation completed');
  } catch (error) {
    console.error('Error in alert evaluation job:', error);
  }
};

export const checkEscalations = async () => {
  console.log('Checking alert escalations...');

  try {
    const openEvents = await AlertEvent.findAll({
      where: { status: 'open' }
    });

    for (const event of openEvents) {
      const rule = await AlertRule.findByPk(event.ruleId);
      if (!rule) continue;

      const escalationConfig = rule.escalationConfig as any;
      if (!escalationConfig?.enabled || !escalationConfig.autoAckTimeoutMinutes) {
        continue;
      }

      const now = new Date();
      const triggeredAt = new Date(event.triggeredAt);
      const ageInMinutes = (now.getTime() - triggeredAt.getTime()) / (60 * 1000);

      if (ageInMinutes >= escalationConfig.autoAckTimeoutMinutes && !event.escalated) {
        console.log(`Escalating alert "${event.ruleName}" - unacknowledged for ${ageInMinutes} minutes`);

        await event.update({ escalated: true, escalatedAt: new Date() });

        if (escalationConfig.escalateToChannel) {
          console.log(`Escalating to channel: ${escalationConfig.escalateToChannel}`);
        }
      }
    }

    console.log('Alert escalation check completed');
  } catch (error) {
    console.error('Error in alert escalation check:', error);
  }
};

const sendNotification = (rule: AlertRule, count: number) => {
  const message = `Alert: ${rule.name} - Condition met with ${count} matching logs`;
  console.log('Sending notification:', message);

  const config = rule.notifyConfig as any;
  
  switch (rule.notifyChannel) {
    case 'webhook':
      if (config?.webhookUrl) {
        console.log(`Would send webhook to: ${config.webhookUrl}`);
      }
      break;
    case 'email':
      if (config?.email) {
        console.log(`Would send email to: ${config.email}`);
      }
      break;
    case 'slack':
      if (config?.slackChannel) {
        console.log(`Would send Slack message to channel: ${config.slackChannel}`);
      }
      break;
  }
};
