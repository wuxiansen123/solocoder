import { performance } from 'perf_hooks';
import { sequelize, PerformanceMetrics } from '../models';
import logger from '../utils/logger';

interface MetricSample {
  value: number;
  timestamp: number;
}

class PerformanceMonitor {
  private samples: Map<string, MetricSample[]>;
  private flushTimer?: NodeJS.Timeout;
  private readonly maxSamples: number = 10000;
  private readonly flushInterval: number = 60000;

  constructor() {
    this.samples = new Map();
    this.startFlushInterval();
  }

  private startFlushInterval(): void {
    this.flushTimer = setInterval(() => {
      this.flushMetrics().catch(error => {
        logger.error('[PerformanceMonitor] Flush failed:', error);
      });
    }, this.flushInterval);
  }

  recordLatency(metricName: string, durationMs: number): void {
    if (!this.samples.has(metricName)) {
      this.samples.set(metricName, []);
    }
    const samples = this.samples.get(metricName)!;
    samples.push({ value: durationMs, timestamp: Date.now() });

    if (samples.length > this.maxSamples) {
      samples.shift();
    }
  }

  recordCount(metricName: string, count: number = 1): void {
    this.recordLatency(metricName, count);
  }

  measure<T>(metricName: string, fn: () => Promise<T>): Promise<T> {
    const start = performance.now();
    return fn().finally(() => {
      const duration = performance.now() - start;
      this.recordLatency(metricName, duration);
    });
  }

  measureSync<T>(metricName: string, fn: () => T): T {
    const start = performance.now();
    try {
      return fn();
    } finally {
      const duration = performance.now() - start;
      this.recordLatency(metricName, duration);
    }
  }

  private calculatePercentiles(values: number[], percentiles: number[]): Record<number, number> {
    if (values.length === 0) {
      return Object.fromEntries(percentiles.map(p => [p, 0]));
    }

    const sorted = [...values].sort((a, b) => a - b);
    const result: Record<number, number> = {};

    for (const p of percentiles) {
      const index = Math.ceil((p / 100) * sorted.length) - 1;
      result[p] = sorted[Math.max(0, index)];
    }

    return result;
  }

  private async flushMetrics(): Promise<void> {
    const now = Date.now();
    const entries = Array.from(this.samples.entries());

    for (const [metricName, samples] of entries) {
      if (samples.length === 0) continue;

      const values = samples.map(s => s.value);
      const percentiles = this.calculatePercentiles(values, [50, 95, 99]);

      const sum = values.reduce((a, b) => a + b, 0);
      const avg = sum / values.length;
      const max = Math.max(...values);
      const min = Math.min(...values);

      await PerformanceMetrics.create({
        metric_name: metricName,
        metric_type: 'latency',
        p50_value: percentiles[50],
        p95_value: percentiles[95],
        p99_value: percentiles[99],
        avg_value: avg,
        max_value: max,
        min_value: min,
        sample_count: values.length,
        measured_at: new Date(),
      });

      this.samples.set(
        metricName,
        samples.filter(s => now - s.timestamp < this.flushInterval)
      );
    }

    logger.debug(`[PerformanceMonitor] Flushed metrics for ${entries.length} metrics`);
  }

  getMetricStats(metricName: string, timeWindowMs: number = 60000): any {
    const samples = this.samples.get(metricName) || [];
    const cutoff = Date.now() - timeWindowMs;
    const recentSamples = samples.filter(s => s.timestamp >= cutoff);

    if (recentSamples.length === 0) {
      return { count: 0, avg: 0, p50: 0, p95: 0, p99: 0 };
    }

    const values = recentSamples.map(s => s.value);
    const percentiles = this.calculatePercentiles(values, [50, 95, 99]);
    const sum = values.reduce((a, b) => a + b, 0);

    return {
      count: values.length,
      avg: sum / values.length,
      p50: percentiles[50],
      p95: percentiles[95],
      p99: percentiles[99],
      max: Math.max(...values),
      min: Math.min(...values),
    };
  }

  getAllMetrics(timeWindowMs: number = 60000): Record<string, any> {
    const result: Record<string, any> = {};
    for (const metricName of this.samples.keys()) {
      result[metricName] = this.getMetricStats(metricName, timeWindowMs);
    }
    return result;
  }

  async getHistoricalMetrics(
    metricName: string,
    startTime: Date,
    endTime: Date
  ): Promise<any[]> {
    const metrics = await PerformanceMetrics.findAll({
      where: {
        metric_name: metricName,
        measured_at: {
          [require('sequelize').Op.between]: [startTime, endTime],
        },
      },
      order: [['measured_at', 'ASC']],
    });

    return metrics.map(m => ({
      measuredAt: m.measured_at,
      p50: m.p50_value,
      p95: m.p95_value,
      p99: m.p99_value,
      avg: m.avg_value,
      max: m.max_value,
      sampleCount: m.sample_count,
    }));
  }

  async generateReport(startTime?: Date, endTime?: Date): Promise<any> {
    const start = startTime || new Date(Date.now() - 3600000);
    const end = endTime || new Date();

    const allMetrics = await PerformanceMetrics.findAll({
      where: {
        measured_at: {
          [require('sequelize').Op.between]: [start, end],
        },
      },
      order: [['metric_name', 'ASC'], ['measured_at', 'ASC']],
    });

    const grouped: Record<string, any[]> = {};
    for (const m of allMetrics) {
      if (!grouped[m.metric_name]) {
        grouped[m.metric_name] = [];
      }
      grouped[m.metric_name].push({
        measuredAt: m.measured_at,
        p50: m.p50_value,
        p95: m.p95_value,
        p99: m.p99_value,
        avg: m.avg_value,
        max: m.max_value,
        sampleCount: m.sample_count,
      });
    }

    const report: any = {
      start_time: start,
      end_time: end,
      metrics: {},
    };

    for (const [name, data] of Object.entries(grouped)) {
      const allValues = data.flatMap(d => [d.avg, d.p50, d.p95, d.p99]).filter(v => v !== null);

      report.metrics[name] = {
        data_points: data.length,
        overall_avg: allValues.length > 0 ? allValues.reduce((a, b) => a + b, 0) / allValues.length : 0,
        max_p99: Math.max(...data.map(d => d.p99 || 0)),
        total_samples: data.reduce((sum, d) => sum + (d.sampleCount || 0), 0),
        trend: data,
      };
    }

    return report;
  }

  shutdown(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }
    this.flushMetrics().catch(error => {
      logger.error('[PerformanceMonitor] Final flush failed:', error);
    });
  }
}

export const performanceMonitor = new PerformanceMonitor();
export default PerformanceMonitor;