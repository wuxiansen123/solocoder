import clickhouse from '../config/clickhouse';
import { Logger } from '../utils/logger';
import { FunnelStep } from '../models/Funnel';

interface EventQueryParams {
  eventName: string;
  startTime: Date;
  endTime: Date;
  groupBy?: string;
  filters?: Array<{ field: string; operator: string; value: any }>;
  aggregate?: 'count' | 'uniq' | 'sum' | 'avg';
  aggregateField?: string;
}

interface FunnelAnalyzeParams {
  steps: FunnelStep[];
  startTime: Date;
  endTime: Date;
  timeWindowMinutes: number;
  cohortId?: string;
  dimension?: string;
}

interface RetentionAnalyzeParams {
  startDate: Date;
  endDate: Date;
  periodType: 'daily' | 'weekly' | 'monthly';
  cohortId?: string;
  startEvent?: string;
  returnEvent?: string;
}

class AnalyticsEngine {
  async queryEvents(params: EventQueryParams): Promise<any[]> {
    try {
      const { eventName, startTime, endTime, groupBy, filters = [], aggregate = 'count', aggregateField } = params;

      let selectClause = '';
      let groupByClause = '';

      switch (aggregate) {
        case 'count':
          selectClause = 'count() as value';
          break;
        case 'uniq':
          selectClause = `uniq(${aggregateField || 'user_id'}) as value`;
          break;
        case 'sum':
          selectClause = `sum(toFloat64OrZero(JSONExtractString(properties, '${aggregateField}'))) as value`;
          break;
        case 'avg':
          selectClause = `avg(toFloat64OrZero(JSONExtractString(properties, '${aggregateField}'))) as value`;
          break;
        default:
          selectClause = 'count() as value';
      }

      if (groupBy) {
        if (groupBy === 'hour') {
          selectClause = `toStartOfHour(event_time) as time_bucket, ${selectClause}`;
          groupByClause = 'GROUP BY time_bucket ORDER BY time_bucket';
        } else if (groupBy === 'day') {
          selectClause = `toStartOfDay(event_time) as time_bucket, ${selectClause}`;
          groupByClause = 'GROUP BY time_bucket ORDER BY time_bucket';
        } else if (groupBy === 'week') {
          selectClause = `toStartOfWeek(event_time) as time_bucket, ${selectClause}`;
          groupByClause = 'GROUP BY time_bucket ORDER BY time_bucket';
        } else {
          selectClause = `${groupBy} as dimension_value, ${selectClause}`;
          groupByClause = `GROUP BY dimension_value ORDER BY value DESC`;
        }
      }

      let whereClause = `
        WHERE event_name = {eventName: String}
          AND event_time >= {startTime: DateTime}
          AND event_time <= {endTime: DateTime}
      `;

      filters.forEach((filter, index) => {
        whereClause += ` AND ${this.buildFilterCondition(filter.field, filter.operator, filter.value, index)}`;
      });

      const query = `
        SELECT ${selectClause}
        FROM user_events
        ${whereClause}
        ${groupByClause}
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
      return data.data;
    } catch (error) {
      Logger.error('[AnalyticsEngine] 查询事件失败', error);
      throw error;
    }
  }

  private buildFilterCondition(field: string, operator: string, value: any, index: number): string {
    const paramName = `filter_${index}`;
    switch (operator) {
      case 'eq':
        return `${field} = {${paramName}: String}`;
      case 'ne':
        return `${field} != {${paramName}: String}`;
      case 'gt':
        return `${field} > {${paramName}: Float64}`;
      case 'lt':
        return `${field} < {${paramName}: Float64}`;
      case 'gte':
        return `${field} >= {${paramName}: Float64}`;
      case 'lte':
        return `${field} <= {${paramName}: Float64}`;
      case 'contains':
        return `position(${field}, {${paramName}: String}) > 0`;
      case 'in':
        return `${field} IN {${paramName}: Array(String)}`;
      default:
        return `${field} = {${paramName}: String}`;
    }
  }

  async analyzeFunnel(params: FunnelAnalyzeParams): Promise<any> {
    try {
      const { steps, startTime, endTime, timeWindowMinutes } = params;

      if (steps.length < 2) {
        throw new Error('漏斗分析至少需要2个步骤');
      }

      const stepCTEs = steps.map((step, index) => {
        return `
          step_${index} AS (
            SELECT
              user_id,
              event_time as step_${index}_time
            FROM user_events
            WHERE event_name = '${step.eventName}'
              AND event_time >= '${startTime.toISOString().slice(0, 19).replace('T', ' ')}'
              AND event_time <= '${endTime.toISOString().slice(0, 19).replace('T', ' ')}'
          )
        `;
      }).join(',\n');

      let joinClause = `step_0`;
      for (let i = 1; i < steps.length; i++) {
        joinClause += `
          LEFT JOIN step_${i} ON step_${i - 1}.user_id = step_${i}.user_id
            AND step_${i}.step_${i}_time >= step_${i - 1}.step_${i - 1}_time
            AND step_${i}.step_${i}_time <= step_${i - 1}.step_${i - 1}_time + INTERVAL ${timeWindowMinutes} MINUTE
        `;
      }

      const selectFields = steps.map((_, index) => {
        return `count(DISTINCT step_${index}.user_id) as step_${index}_count`;
      }).join(',\n            ');

      const query = `
        WITH
        ${stepCTEs}
        SELECT
            ${selectFields}
        FROM ${joinClause}
      `;

      const result = await clickhouse.query({ query });
      const data = await result.json();

      const funnelResult = steps.map((step, index) => {
        const count = parseInt(data.data[0][`step_${index}_count`]);
        const prevCount = index > 0 ? parseInt(data.data[0][`step_${index - 1}_count`]) : count;
        return {
          step_index: index,
          step_name: step.name,
          event_name: step.eventName,
          user_count: count,
          conversion_rate: index > 0 ? (count / prevCount) * 100 : 100,
          drop_off_rate: index > 0 ? ((prevCount - count) / prevCount) * 100 : 0,
        };
      });

      return {
        steps: funnelResult,
        total_users: funnelResult[0].user_count,
        final_conversion_rate: (funnelResult[funnelResult.length - 1].user_count / funnelResult[0].user_count) * 100,
      };
    } catch (error) {
      Logger.error('[AnalyticsEngine] 漏斗分析失败', error);
      throw error;
    }
  }

  async analyzeRetention(params: RetentionAnalyzeParams): Promise<any> {
    try {
      const { startDate, endDate, periodType, startEvent = 'page_view', returnEvent = 'page_view' } = params;

      let dateFormat = '%Y-%m-%d';
      let intervalClause = 'day';

      if (periodType === 'weekly') {
        dateFormat = '%Y-%m-%d';
        intervalClause = 'week';
      } else if (periodType === 'monthly') {
        dateFormat = '%Y-%m';
        intervalClause = 'month';
      }

      const query = `
        WITH
        first_events AS (
          SELECT
            user_id,
            min(event_time) as first_event_time
          FROM user_events
          WHERE event_name = '${startEvent}'
            AND event_time >= '${startDate.toISOString().slice(0, 19).replace('T', ' ')}'
            AND event_time <= '${endDate.toISOString().slice(0, 19).replace('T', ' ')}'
          GROUP BY user_id
        ),
        cohort_users AS (
          SELECT
            user_id,
            date_trunc('${intervalClause}', first_event_time) as cohort_date
          FROM first_events
        ),
        return_events AS (
          SELECT
            cu.user_id,
            cu.cohort_date,
            date_diff('${intervalClause}', cu.cohort_date, re.event_time) as period_offset
          FROM cohort_users cu
          JOIN user_events re ON cu.user_id = re.user_id
          WHERE re.event_name = '${returnEvent}'
            AND re.event_time >= cu.cohort_date
        )
        SELECT
            cohort_date,
            count(DISTINCT user_id) as cohort_size,
            countIf(DISTINCT user_id, period_offset = 0) as day_0,
            countIf(DISTINCT user_id, period_offset = 1) as day_1,
            countIf(DISTINCT user_id, period_offset = 3) as day_3,
            countIf(DISTINCT user_id, period_offset = 7) as day_7,
            countIf(DISTINCT user_id, period_offset = 14) as day_14,
            countIf(DISTINCT user_id, period_offset = 30) as day_30
        FROM return_events
        GROUP BY cohort_date
        ORDER BY cohort_date
      `;

      const result = await clickhouse.query({ query });
      const data = await result.json();

      const retentionMatrix = data.data.map((row: any) => ({
        cohort_date: row.cohort_date,
        cohort_size: parseInt(row.cohort_size),
        day_0: parseInt(row.day_0),
        day_1: parseInt(row.day_1),
        day_3: parseInt(row.day_3),
        day_7: parseInt(row.day_7),
        day_14: parseInt(row.day_14),
        day_30: parseInt(row.day_30),
        retention_rates: {
          day_0: (parseInt(row.day_0) / parseInt(row.cohort_size)) * 100,
          day_1: (parseInt(row.day_1) / parseInt(row.cohort_size)) * 100,
          day_3: (parseInt(row.day_3) / parseInt(row.cohort_size)) * 100,
          day_7: (parseInt(row.day_7) / parseInt(row.cohort_size)) * 100,
          day_14: (parseInt(row.day_14) / parseInt(row.cohort_size)) * 100,
          day_30: (parseInt(row.day_30) / parseInt(row.cohort_size)) * 100,
        },
      }));

      return {
        period_type: periodType,
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        retention_matrix: retentionMatrix,
      };
    } catch (error) {
      Logger.error('[AnalyticsEngine] 留存分析失败', error);
      throw error;
    }
  }
}

export const analyticsEngine = new AnalyticsEngine();
