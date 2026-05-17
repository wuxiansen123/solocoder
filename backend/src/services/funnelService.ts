import { clickhouseClient } from '../config/clickhouse';
import Funnel from '../models/Funnel';
import FunnelPendingUser from '../models/FunnelPendingUser';
import { Op, QueryTypes, literal } from 'sequelize';
import sequelize from '../config/database';
import { v4 as uuidv4 } from 'uuid';

interface FunnelStep {
  stepIndex: number;
  eventName: string;
  filters?: Record<string, any>;
}

interface FunnelResult {
  totalUsers: number;
  steps: Array<{
    stepIndex: number;
    eventName: string;
    userCount: number;
    conversionRate: number;
    dropOffRate: number;
  }>;
  pendingUsers: number;
  latencyBufferMinutes: number;
}

class FunnelService {
  private readonly DEFAULT_LATENCY_BUFFER_MINUTES = 5;
  private readonly MAX_PENDING_RECHECKS = 3;
  private readonly BATCH_SIZE = 10000;

  async analyzeFunnel(
    funnelId: string,
    startTime: Date,
    endTime: Date,
    latencyBufferMinutes?: number
  ): Promise<FunnelResult> {
    const funnel = await Funnel.findByPk(funnelId);
    if (!funnel) {
      throw new Error('Funnel not found');
    }

    const bufferMinutes = latencyBufferMinutes ?? this.DEFAULT_LATENCY_BUFFER_MINUTES;
    const adjustedEndTime = new Date(endTime.getTime() + bufferMinutes * 60 * 1000);
    const timeWindowMinutes = funnel.timeWindowMinutes || 60;

    const steps = funnel.steps as FunnelStep[];
    if (steps.length < 2) {
      throw new Error('Funnel must have at least 2 steps');
    }

    await this.processPendingUsers(funnelId, startTime, endTime);

    const userEvents = await this.fetchUserEvents(steps, startTime, adjustedEndTime);

    const result = await this.calculateFunnelConversion(
      funnelId,
      steps,
      userEvents,
      startTime,
      endTime,
      timeWindowMinutes,
      bufferMinutes
    );

    return result;
  }

  private async fetchUserEvents(
    steps: FunnelStep[],
    startTime: Date,
    endTime: Date
  ): Promise<Map<string, Array<{ eventName: string; eventTime: Date; properties: any }>>> {
    const eventNames = [...new Set(steps.map((s) => s.eventName))];

    const query = `
      SELECT
          COALESCE(user_id, anonymous_id) AS unified_user_id,
          event_name,
          event_time,
          properties
      FROM user_events
      WHERE
          event_name IN (${eventNames.map((_, i) => `{n${i}}`).join(', ')})
          AND event_time >= {startTime: DateTime}
          AND event_time <= {endTime: DateTime}
      ORDER BY unified_user_id, event_time
    `;

    const params: Record<string, any> = {
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
    };
    eventNames.forEach((name, i) => {
      params[`n${i}`] = name;
    });

    const result = await clickhouseClient.query({
      query,
      query_params: params,
      format: 'JSONEachRow',
    });

    const rows = await result.json();

    const userEvents = new Map<
      string,
      Array<{ eventName: string; eventTime: Date; properties: any }>
    >();

    for (const row of rows) {
      const userId = row.unified_user_id;
      if (!userEvents.has(userId)) {
        userEvents.set(userId, []);
      }
      userEvents.get(userId)!.push({
        eventName: row.event_name,
        eventTime: new Date(row.event_time),
        properties: row.properties,
      });
    }

    return userEvents;
  }

  private async calculateFunnelConversion(
    funnelId: string,
    steps: FunnelStep[],
    userEvents: Map<string, Array<{ eventName: string; eventTime: Date; properties: any }>>,
    startTime: Date,
    endTime: Date,
    timeWindowMinutes: number,
    latencyBufferMinutes: number
  ): Promise<FunnelResult> {
    const stepCounts = new Array(steps.length).fill(0);
    const pendingUserEntries: any[] = [];
    const currentTime = new Date();

    for (const [userId, events] of userEvents) {
      const userStepTimes = this.findFirstEventTimesPerStep(events, steps);

      if (userStepTimes.size === 0) {
        continue;
      }

      const windowStart = userStepTimes.get(0);
      if (!windowStart) {
        continue;
      }

      const windowEnd = new Date(windowStart.getTime() + timeWindowMinutes * 60 * 1000);

      let convertedSteps = 0;
      let hasGap = false;
      let missingStepIndex = -1;
      let latestEventTime = windowStart;

      for (let i = 0; i < steps.length; i++) {
        const stepTime = userStepTimes.get(i);

        if (!stepTime) {
          hasGap = true;
          missingStepIndex = i;

          const hasLaterStep = Array.from(userStepTimes.keys()).some((idx) => idx > i);
          if (hasLaterStep) {
            const timeSinceLatestEvent = currentTime.getTime() - latestEventTime.getTime();
            const bufferMs = latencyBufferMinutes * 60 * 1000;

            if (timeSinceLatestEvent < bufferMs) {
              pendingUserEntries.push({
                funnelId,
                unifiedUserId: userId,
                missingStepIndex: i,
                detectedEventTime: latestEventTime,
                windowStart,
                windowEnd,
                status: 'pending',
                recheckCount: 0,
              });
            }
          }
          break;
        }

        if (stepTime < windowStart || stepTime > windowEnd) {
          continue;
        }

        latestEventTime = stepTime;
        convertedSteps++;
        stepCounts[i]++;
      }
    }

    if (pendingUserEntries.length > 0) {
      await FunnelPendingUser.bulkCreate(pendingUserEntries, {
        updateOnDuplicate: ['status', 'recheck_count', 'last_rechecked_at'],
      });
    }

    const resultSteps = steps.map((step, index) => ({
      stepIndex: index,
      eventName: step.eventName,
      userCount: stepCounts[index],
      conversionRate: index === 0 ? 100 : stepCounts[index] / Math.max(1, stepCounts[index - 1]) * 100,
      dropOffRate: index === 0 ? 0 : (1 - stepCounts[index] / Math.max(1, stepCounts[index - 1])) * 100,
    }));

    return {
      totalUsers: stepCounts[0],
      steps: resultSteps,
      pendingUsers: pendingUserEntries.length,
      latencyBufferMinutes,
    };
  }

  private findFirstEventTimesPerStep(
    events: Array<{ eventName: string; eventTime: Date; properties: any }>,
    steps: FunnelStep[]
  ): Map<number, Date> {
    const stepTimes = new Map<number, Date>();
    const matchedEventIndices = new Set<number>();

    for (let stepIndex = 0; stepIndex < steps.length; stepIndex++) {
      const step = steps[stepIndex];

      for (let eventIndex = 0; eventIndex < events.length; eventIndex++) {
        if (matchedEventIndices.has(eventIndex)) {
          continue;
        }

        const event = events[eventIndex];

        if (event.eventName !== step.eventName) {
          continue;
        }

        if (!this.matchEventFilters(event.properties, step.filters)) {
          continue;
        }

        if (!stepTimes.has(stepIndex)) {
          stepTimes.set(stepIndex, event.eventTime);
          matchedEventIndices.add(eventIndex);
        }
      }
    }

    return stepTimes;
  }

  private matchEventFilters(properties: any, filters?: Record<string, any>): boolean {
    if (!filters || Object.keys(filters).length === 0) {
      return true;
    }

    for (const [key, value] of Object.entries(filters)) {
      const propValue = properties?.[key];

      if (propValue === undefined || propValue === null) {
        return false;
      }

      if (typeof value === 'object' && value !== null) {
        if (value.$gt !== undefined && !(propValue > value.$gt)) return false;
        if (value.$gte !== undefined && !(propValue >= value.$gte)) return false;
        if (value.$lt !== undefined && !(propValue < value.$lt)) return false;
        if (value.$lte !== undefined && !(propValue <= value.$lte)) return false;
        if (value.$in !== undefined && !value.$in.includes(propValue)) return false;
        if (value.$contains !== undefined && !propValue.includes?.(value.$contains)) return false;
      } else if (propValue !== value) {
        return false;
      }
    }

    return true;
  }

  private async processPendingUsers(
    funnelId: string,
    startTime: Date,
    endTime: Date
  ): Promise<void> {
    const pendingUsers = await FunnelPendingUser.findAll({
      where: {
        funnelId,
        status: 'pending',
        createdAt: {
          [Op.between]: [startTime, endTime],
        },
      },
    });

    for (const pending of pendingUsers) {
      if (pending.recheckCount >= this.MAX_PENDING_RECHECKS) {
        await pending.update({ status: 'dropped' });
        continue;
      }

      const funnel = await Funnel.findByPk(funnelId);
      if (!funnel) continue;

      const steps = funnel.steps as FunnelStep[];
      const missingStep = steps[pending.missingStepIndex];

      const query = `
        SELECT COUNT(*) as count
        FROM user_events
        WHERE
            COALESCE(user_id, anonymous_id) = {userId}
            AND event_name = {eventName}
            AND event_time >= {windowStart: DateTime}
            AND event_time <= {windowEnd: DateTime}
      `;

      const result = await clickhouseClient.query({
        query,
        query_params: {
          userId: pending.unifiedUserId,
          eventName: missingStep.eventName,
          windowStart: pending.windowStart.toISOString(),
          windowEnd: pending.windowEnd.toISOString(),
        },
        format: 'JSONEachRow',
      });

      const rows = await result.json();
      const hasEvent = Number(rows[0]?.count || 0) > 0;

      if (hasEvent) {
        await pending.update({
          status: 'converted',
          lastRecheckedAt: new Date(),
          recheckCount: pending.recheckCount + 1,
        });
      } else {
        await pending.update({
          lastRecheckedAt: new Date(),
          recheckCount: pending.recheckCount + 1,
        });
      }
    }
  }

  async getPendingUsers(
    funnelId: string,
    page: number = 1,
    pageSize: number = 100
  ): Promise<{ users: any[]; total: number }> {
    const offset = (page - 1) * pageSize;

    const { count, rows } = await FunnelPendingUser.findAndCountAll({
      where: {
        funnelId,
        status: 'pending',
      },
      order: [['createdAt', 'DESC']],
      limit: pageSize,
      offset,
    });

    return {
      users: rows,
      total: count,
    };
  }
}

export default new FunnelService();
