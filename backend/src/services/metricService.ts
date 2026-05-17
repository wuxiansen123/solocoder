import clickhouse from '../config/clickhouse';
import redis from '../config/redis';
import { DerivedMetric, AnomalyEvent } from '../models';
import { Logger } from '../utils/logger';

interface MetricValue {
  metric_id: string;
  value: number;
  timestamp: string;
}

interface AlertConfig {
  enabled: boolean;
  upperBound?: number;
  lowerBound?: number;
  percentageChange?: number;
}

class MetricService {
  private CACHE_TTL = 300;

  async calculateMetric(metricId: string, startTime: Date, endTime: Date): Promise<MetricValue> {
    try {
      const cacheKey = `metric:${metricId}:${startTime.toISOString()}:${endTime.toISOString()}`;
      const cachedValue = await redis.get(cacheKey);

      if (cachedValue) {
        return JSON.parse(cachedValue);
      }

      const metric = await DerivedMetric.findByPk(metricId);
      if (!metric) {
        throw new Error(`指标 ${metricId} 不存在`);
      }

      const value = await this.evaluateFormula(metric.formula, startTime, endTime);

      const result: MetricValue = {
        metric_id: metricId,
        value,
        timestamp: new Date().toISOString(),
      };

      await redis.setEx(cacheKey, this.CACHE_TTL, JSON.stringify(result));

      return result;
    } catch (error) {
      Logger.error('[MetricService] 计算指标失败', error);
      throw error;
    }
  }

  private async evaluateFormula(formula: string, startTime: Date, endTime: Date): Promise<number> {
    let processedFormula = formula;

    const eventPlaceholders = formula.match(/\{(\w+)\}/g) || [];

    for (const placeholder of eventPlaceholders) {
      const eventName = placeholder.slice(1, -1);
      const count = await this.getEventCount(eventName, startTime, endTime);
      processedFormula = processedFormula.replace(placeholder, count.toString());
    }

    try {
      return this.safeEval(processedFormula);
    } catch (error) {
      Logger.error('[MetricService] 公式计算失败', { formula: processedFormula, error });
      throw new Error('公式计算失败');
    }
  }

  private safeEval(expression: string): number {
    const sanitized = expression.replace(/[^0-9+\-*/.()\s]/g, '');
    return Function(`"use strict"; return (${sanitized})`)();
  }

  private async getEventCount(eventName: string, startTime: Date, endTime: Date): Promise<number> {
    const query = `
      SELECT count() as count
      FROM user_events
      WHERE event_name = {eventName: String}
        AND event_time >= {startTime: DateTime}
        AND event_time <= {endTime: DateTime}
    `;

    const result = await clickhouse.query({
      query,
      query_params: {
        eventName,
        startTime: startTime.toISOString().slice(0, 19).replace('T', ' '),
        endTime: endTime.toISOString().slice(0, 19).replace('T', ' '),
      },
    });

    const data = await result.json();
    return parseInt(data.data[0].count) || 0;
  }

  async getMetricHistory(metricId: string, startTime: Date, endTime: Date, granularity: string = 'hour'): Promise<any[]> {
    try {
      const metric = await DerivedMetric.findByPk(metricId);
      if (!metric) {
        throw new Error(`指标 ${metricId} 不存在`);
      }

      let dateTrunc = 'toStartOfHour';
      if (granularity === 'day') dateTrunc = 'toStartOfDay';
      if (granularity === 'week') dateTrunc = 'toStartOfWeek';

      const eventPlaceholders = metric.formula.match(/\{(\w+)\}/g) || [];
      const eventNames = eventPlaceholders.map(p => p.slice(1, -1));

      const ctes = eventNames.map((eventName, index) => `
        event_${index} AS (
          SELECT
            ${dateTrunc}(event_time) as time_bucket,
            count() as count
          FROM user_events
          WHERE event_name = '${eventName}'
            AND event_time >= {startTime: DateTime}
            AND event_time <= {endTime: DateTime}
          GROUP BY time_bucket
        )
      `).join(',\n');

      const timeBuckets = eventNames.map((_, index) => `
        event_${index}.time_bucket
      `).join(', ');

      const query = `
        WITH ${ctes}
        SELECT
          time_bucket,
          ${eventNames.map((_, i) => `event_${i}.count as ${eventNames[i]}_count`).join(',\n          ')}
        FROM event_0
        ${eventNames.slice(1).map((_, i) => `
          LEFT JOIN event_${i + 1} ON event_0.time_bucket = event_${i + 1}.time_bucket
        `).join('')}
        ORDER BY time_bucket
      `;

      const result = await clickhouse.query({
        query,
        query_params: {
          startTime: startTime.toISOString().slice(0, 19).replace('T', ' '),
          endTime: endTime.toISOString().slice(0, 19).replace('T', ' '),
        },
      });

      const data = await result.json();

      return data.data.map((row: any) => {
        let formula = metric.formula;
        eventNames.forEach(eventName => {
          formula = formula.replace(`{${eventName}}`, row[`${eventName}_count`] || 0);
        });

        try {
          const value = this.safeEval(formula);
          return {
            time_bucket: row.time_bucket,
            value,
          };
        } catch {
          return {
            time_bucket: row.time_bucket,
            value: 0,
          };
        }
      });
    } catch (error) {
      Logger.error('[MetricService] 获取指标历史失败', error);
      throw error;
    }
  }

  async detectAnomalies(metricId: string, currentValue: number): Promise<any> {
    try {
      const metric = await DerivedMetric.findByPk(metricId);
      if (!metric || !metric.alert_config?.enabled) {
        return null;
      }

      const alertConfig = metric.alert_config as AlertConfig;
      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000);

      const history = await this.getMetricHistory(metricId, startTime, endTime, 'hour');
      const values = history.map(h => h.value);

      if (values.length < 10) {
        return null;
      }

      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
      const stdDev = Math.sqrt(variance);

      const zScore = (currentValue - mean) / stdDev;

      let isAnomaly = false;
      let anomalyType: 'spike' | 'drop' | null = null;
      let severity: 'info' | 'warning' | 'critical' = 'info';

      if (alertConfig.upperBound !== undefined && currentValue > alertConfig.upperBound) {
        isAnomaly = true;
        anomalyType = 'spike';
      }

      if (alertConfig.lowerBound !== undefined && currentValue < alertConfig.lowerBound) {
        isAnomaly = true;
        anomalyType = 'drop';
      }

      if (alertConfig.percentageChange !== undefined && values.length > 0) {
        const previousValue = values[values.length - 1];
        const percentageChange = ((currentValue - previousValue) / previousValue) * 100;
        if (Math.abs(percentageChange) > alertConfig.percentageChange) {
          isAnomaly = true;
          anomalyType = percentageChange > 0 ? 'spike' : 'drop';
        }
      }

      if (Math.abs(zScore) > 2) {
        severity = 'warning';
      }
      if (Math.abs(zScore) > 3) {
        severity = 'critical';
      }

      if (isAnomaly && anomalyType) {
        const anomaly = await AnomalyEvent.create({
          metric_id: metricId,
          metric_name: metric.name,
          current_value: currentValue,
          expected_value: mean,
          deviation_percentage: ((currentValue - mean) / mean) * 100,
          anomaly_type: anomalyType,
          severity,
          status: 'unacknowledged',
        });

        Logger.warn('[MetricService] 检测到异常', {
          metricId,
          metricName: metric.name,
          currentValue,
          expectedValue: mean,
          zScore,
          severity,
        });

        return anomaly;
      }

      return null;
    } catch (error) {
      Logger.error('[MetricService] 异常检测失败', error);
      return null;
    }
  }

  async runAlertCheck(): Promise<void> {
    try {
      const metrics = await DerivedMetric.findAll({
        where: { alert_config: { enabled: true } },
      });

      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 60 * 60 * 1000);

      for (const metric of metrics) {
        try {
          const result = await this.calculateMetric(metric.id, startTime, endTime);
          await this.detectAnomalies(metric.id, result.value);
        } catch (error) {
          Logger.error(`[MetricService] 检查指标 ${metric.id} 失败`, error);
        }
      }

      Logger.info('[MetricService] 告警检查完成', { metricsChecked: metrics.length });
    } catch (error) {
      Logger.error('[MetricService] 告警检查失败', error);
    }
  }

  async getAllMetrics(): Promise<DerivedMetric[]> {
    try {
      return await DerivedMetric.findAll({
        order: [['created_at', 'DESC']],
      });
    } catch (error) {
      Logger.error('[MetricService] 获取指标列表失败', error);
      throw error;
    }
  }

  async createMetric(data: any): Promise<DerivedMetric> {
    try {
      return await DerivedMetric.create(data);
    } catch (error) {
      Logger.error('[MetricService] 创建指标失败', error);
      throw error;
    }
  }
}

export const metricService = new MetricService();
