import { Request } from 'express';
import { createHash } from 'crypto';
import CanaryRule, { MatchCondition, CanaryRuleAttributes } from '../models/CanaryRule';
import { Op } from 'sequelize';
import redisClient from '../config/redis';

export class CanaryService {
  private static readonly CACHE_KEY = 'gateway:canary:rules';
  private static readonly ERROR_RATE_KEY_PREFIX = 'gateway:canary:error_rate:';
  private static readonly ROLLBACK_COUNT_KEY = 'gateway:canary:rollback_count:';

  static async loadRules(): Promise<void> {
    const rules = await CanaryRule.findAll({
      where: { status: { [Op.in]: ['running', 'paused'] } }
    });
    
    const pipeline = redisClient.multi();
    pipeline.del(this.CACHE_KEY);
    
    for (const rule of rules) {
      pipeline.hSet(this.CACHE_KEY, rule.id, JSON.stringify(rule.toJSON()));
    }
    
    await pipeline.exec();
  }

  static async getRulesForRoute(routeId: string): Promise<CanaryRuleAttributes[]> {
    const cached = await redisClient.hGetAll(this.CACHE_KEY);
    const rules: CanaryRuleAttributes[] = [];
    
    for (const ruleJson of Object.values(cached)) {
      const rule = JSON.parse(ruleJson) as CanaryRuleAttributes;
      if (rule.routeId === routeId && rule.status === 'running') {
        rules.push(rule);
      }
    }
    
    return rules;
  }

  static matchCanary(req: Request, rules: CanaryRuleAttributes[]): CanaryRuleAttributes | null {
    for (const rule of rules) {
      if (this.matchConditions(req, rule.matchConditions)) {
        if (this.matchPercentage(req, rule.trafficPercent)) {
          return rule;
        }
      }
    }
    return null;
  }

  private static matchConditions(req: Request, conditions: MatchCondition[]): boolean {
    if (conditions.length === 0) {
      return true;
    }

    for (const condition of conditions) {
      if (!this.matchSingleCondition(req, condition)) {
        return false;
      }
    }
    return true;
  }

  private static matchSingleCondition(req: Request, condition: MatchCondition): boolean {
    const { type, field, operator, value } = condition;

    switch (type) {
      case 'header': {
        const headerValue = req.headers[field?.toLowerCase() || ''];
        return this.compareValue(String(headerValue || ''), String(value), operator);
      }

      case 'cookie': {
        const cookieValue = req.cookies?.[field || ''];
        return this.compareValue(String(cookieValue || ''), String(value), operator);
      }

      case 'ip': {
        const clientIp = this.getClientIp(req);
        if (Array.isArray(value)) {
          return value.includes(clientIp);
        }
        if (operator === 'range') {
          return this.isIpInRange(clientIp, String(value));
        }
        return clientIp === String(value);
      }

      case 'userId': {
        const userId = (req as any).authContext?.userId;
        if (!userId) return false;
        if (Array.isArray(value)) {
          return value.includes(userId);
        }
        return this.compareValue(String(userId), String(value), operator);
      }

      case 'percentage': {
        return true;
      }

      default:
        return false;
    }
  }

  private static compareValue(actual: string, expected: string, operator: string): boolean {
    switch (operator) {
      case 'equals':
        return actual === expected;
      case 'contains':
        return actual.includes(expected);
      case 'regex':
        return new RegExp(expected).test(actual);
      case 'greater':
        return parseFloat(actual) > parseFloat(expected);
      case 'less':
        return parseFloat(actual) < parseFloat(expected);
      default:
        return false;
    }
  }

  private static matchPercentage(req: Request, percent: number): boolean {
    if (percent >= 100) return true;
    if (percent <= 0) return false;

    const requestId = (req as any).traceId || this.getClientIp(req) + Date.now();
    const hash = createHash('md5').update(requestId).digest('hex');
    const hashNum = parseInt(hash.substring(0, 8), 16);
    return (hashNum % 100) < percent;
  }

  private static getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'] as string;
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || req.socket.remoteAddress || '';
  }

  private static isIpInRange(ip: string, range: string): boolean {
    try {
      const [cidr, prefix] = range.split('/');
      if (!prefix) return ip === range;

      const ipNum = this.ipToNumber(ip);
      const cidrNum = this.ipToNumber(cidr);
      const mask = 0xffffffff << (32 - parseInt(prefix));
      return (ipNum & mask) === (cidrNum & mask);
    } catch {
      return false;
    }
  }

  private static ipToNumber(ip: string): number {
    return ip.split('.').reduce((acc, octet, index) => {
      return acc + (parseInt(octet) << (24 - index * 8));
    }, 0);
  }

  static async recordRequest(ruleId: string, statusCode: number): Promise<void> {
    const errorKey = `${this.ERROR_RATE_KEY_PREFIX}${ruleId}:errors`;
    const totalKey = `${this.ERROR_RATE_KEY_PREFIX}${ruleId}:total`;

    const pipeline = redisClient.multi();
    pipeline.incr(totalKey);
    if (statusCode >= 500) {
      pipeline.incr(errorKey);
    }
    pipeline.expire(errorKey, 300);
    pipeline.expire(totalKey, 300);
    await pipeline.exec();
  }

  static async checkErrorRate(ruleId: string, threshold: number): Promise<{ errorRate: number; shouldRollback: boolean }> {
    const errorKey = `${this.ERROR_RATE_KEY_PREFIX}${ruleId}:errors`;
    const totalKey = `${this.ERROR_RATE_KEY_PREFIX}${ruleId}:total`;

    const [errors, total] = await Promise.all([
      redisClient.get(errorKey),
      redisClient.get(totalKey)
    ]);

    const errorCount = parseInt(errors || '0');
    const totalCount = parseInt(total || '0');

    if (totalCount === 0) {
      return { errorRate: 0, shouldRollback: false };
    }

    const errorRate = (errorCount / totalCount) * 100;
    return { errorRate, shouldRollback: errorRate >= threshold };
  }

  static async autoRollbackMonitor(): Promise<void> {
    const rules = await CanaryRule.findAll({
      where: { status: 'running' }
    });

    for (const rule of rules) {
      if (!rule.monitorConfig.enabled) continue;

      const { errorRate, shouldRollback } = await this.checkErrorRate(
        rule.id,
        rule.monitorConfig.errorThreshold
      );

      if (shouldRollback) {
        const rollbackCountKey = `${this.ROLLBACK_COUNT_KEY}${rule.id}`;
        const consecutiveFailures = await redisClient.incr(rollbackCountKey);
        await redisClient.expire(rollbackCountKey, 300);

        if (consecutiveFailures >= 3) {
          await rule.update({
            status: 'rolledback',
            trafficPercent: 0,
            rollbackStatus: `Auto-rolled back due to error rate ${errorRate.toFixed(2)}% exceeding threshold ${rule.monitorConfig.errorThreshold}%`
          });
          await this.loadRules();
          console.log(`Canary rule ${rule.id} auto-rolled back due to high error rate: ${errorRate.toFixed(2)}%`);
        }
      } else {
        await redisClient.del(`${this.ROLLBACK_COUNT_KEY}${rule.id}`);
      }
    }
  }

  static async startAutoRollbackMonitor(): Promise<void> {
    setInterval(() => {
      this.autoRollbackMonitor().catch(err => {
        console.error('Canary auto-rollback monitor error:', err);
      });
    }, 60000);

    console.log('Canary auto-rollback monitor started');
  }
}
