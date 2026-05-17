import clickhouse from '../config/clickhouse';
import { Session } from '../models';
import { Logger } from '../utils/logger';

interface SessionQueryParams {
  startTime: Date;
  endTime: Date;
  userId?: string;
  minDuration?: number;
  limit?: number;
  offset?: number;
}

interface TimelineEvent {
  event_id: string;
  event_name: string;
  event_time: string;
  properties: any;
  page: any;
  device: any;
  time_since_prev: number;
  is_long_interval: boolean;
}

class SessionService {
  private SESSION_TIMEOUT = 1800;

  async querySessions(params: SessionQueryParams): Promise<{ sessions: any[]; total: number }> {
    try {
      const { startTime, endTime, userId, minDuration = 0, limit = 50, offset = 0 } = params;

      let whereClause = `
        WHERE event_time >= {startTime: DateTime}
          AND event_time <= {endTime: DateTime}
      `;

      if (userId) {
        whereClause += ` AND user_id = {userId: String}`;
      }

      const query = `
        SELECT
          user_id,
          event_time,
          neighbor(event_time, -1) as prev_event_time,
          toUnixTimestamp(event_time) - toUnixTimestamp(neighbor(event_time, -1)) as time_diff
        FROM user_events
        ${whereClause}
        ORDER BY user_id, event_time
      `;

      const result = await clickhouse.query({
        query,
        query_params: {
          startTime: startTime.toISOString().slice(0, 19).replace('T', ' '),
          endTime: endTime.toISOString().slice(0, 19).replace('T', ' '),
          userId: userId || '',
        },
      });

      const data = await result.json();

      const sessions: any[] = [];
      let currentSession: any = null;

      for (const row of data.data) {
        const timeDiff = row.time_diff;

        if (!currentSession || timeDiff > this.SESSION_TIMEOUT || row.user_id !== currentSession.user_id) {
          if (currentSession) {
            currentSession.duration_seconds = Math.floor((new Date(currentSession.session_end).getTime() - new Date(currentSession.session_start).getTime()) / 1000);
            if (currentSession.duration_seconds >= minDuration) {
              sessions.push(currentSession);
            }
          }

          currentSession = {
            session_id: `${row.user_id}-${row.event_time}`,
            user_id: row.user_id,
            session_start: row.event_time,
            session_end: row.event_time,
            event_count: 1,
            events: [row],
          };
        } else {
          currentSession.session_end = row.event_time;
          currentSession.event_count++;
          currentSession.events.push(row);
        }
      }

      if (currentSession) {
        currentSession.duration_seconds = Math.floor((new Date(currentSession.session_end).getTime() - new Date(currentSession.session_start).getTime()) / 1000);
        if (currentSession.duration_seconds >= minDuration) {
          sessions.push(currentSession);
        }
      }

      const paginatedSessions = sessions.slice(offset, offset + limit);

      return {
        sessions: paginatedSessions.map(s => ({
          ...s,
          events: undefined,
        })),
        total: sessions.length,
      };
    } catch (error) {
      Logger.error('[SessionService] 查询会话失败', error);
      throw error;
    }
  }

  async getSessionTimeline(sessionId: string): Promise<TimelineEvent[]> {
    try {
      const [userId, timestampStr] = sessionId.split('-');
      const sessionStart = new Date(timestampStr);

      const query = `
        SELECT
          event_id,
          event_name,
          event_time,
          properties,
          page,
          device
        FROM user_events
        WHERE user_id = {userId: String}
          AND event_time >= {startTime: DateTime}
        ORDER BY event_time ASC
      `;

      const result = await clickhouse.query({
        query,
        query_params: {
          userId,
          startTime: sessionStart.toISOString().slice(0, 19).replace('T', ' '),
        },
      });

      const data = await result.json();

      const events: TimelineEvent[] = [];
      let prevEventTime: Date | null = null;

      for (const row of data.data) {
        const currentEventTime = new Date(row.event_time);
        let timeSincePrev = 0;

        if (prevEventTime) {
          timeSincePrev = Math.floor((currentEventTime.getTime() - prevEventTime.getTime()) / 1000);
        }

        const isLongInterval = timeSincePrev > 600;

        events.push({
          event_id: row.event_id,
          event_name: row.event_name,
          event_time: row.event_time,
          properties: JSON.parse(row.properties || '{}'),
          page: JSON.parse(row.page || '{}'),
          device: JSON.parse(row.device || '{}'),
          time_since_prev: timeSincePrev,
          is_long_interval: isLongInterval,
        });

        prevEventTime = currentEventTime;

        if (timeSincePrev > this.SESSION_TIMEOUT && events.length > 1) {
          break;
        }
      }

      return events;
    } catch (error) {
      Logger.error('[SessionService] 获取会话时间线失败', error);
      throw error;
    }
  }

  async getSessionStats(params: SessionQueryParams): Promise<any> {
    try {
      const { sessions } = await this.querySessions({
        ...params,
        limit: 10000,
      });

      const totalSessions = sessions.length;
      const totalDuration = sessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0);
      const totalEvents = sessions.reduce((sum, s) => sum + (s.event_count || 0), 0);

      return {
        total_sessions: totalSessions,
        total_duration_seconds: totalDuration,
        total_events: totalEvents,
        avg_duration_seconds: totalSessions > 0 ? Math.round(totalDuration / totalSessions) : 0,
        avg_events_per_session: totalSessions > 0 ? Math.round(totalEvents / totalSessions) : 0,
      };
    } catch (error) {
      Logger.error('[SessionService] 获取会话统计失败', error);
      throw error;
    }
  }

  async getUserSessions(userId: string, limit: number = 20): Promise<any[]> {
    try {
      const result = await this.querySessions({
        startTime: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        endTime: new Date(),
        userId,
        limit,
      });

      return result.sessions;
    } catch (error) {
      Logger.error('[SessionService] 获取用户会话失败', error);
      throw error;
    }
  }
}

export const sessionService = new SessionService();
