import { Op, fn, col } from 'sequelize';
import Message from '../models/Message';
import User from '../models/User';
import Conversation from '../models/Conversation';
import CallLog from '../models/CallLog';
import StatsDaily from '../models/StatsDaily';
import { generateId } from '../utils/snowflake';
import cron from 'node-cron';

class StatsService {
  private isInitialized = false;

  initialize(): void {
    if (this.isInitialized) return;

    cron.schedule('*/5 * * * *', async () => {
      await this.aggregateRealtimeStats();
    });

    cron.schedule('0 0 * * *', async () => {
      await this.aggregateDailyStats();
    });

    this.isInitialized = true;
  }

  async aggregateRealtimeStats(): Promise<void> {
    const now = new Date();
    const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);

    const messageCount = await Message.count({
      where: { created_at: { [Op.gte]: fiveMinutesAgo } }
    });

    const activeUsers = await Message.findAll({
      attributes: ['sender_id'],
      where: { created_at: { [Op.gte]: fiveMinutesAgo } },
      group: ['sender_id'],
      distinct: true
    });

    console.log(`Real-time stats: ${messageCount} messages, ${activeUsers.length} active users`);
  }

  async aggregateDailyStats(): Promise<void> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const messageCount = await Message.count({
      where: {
        created_at: {
          [Op.gte]: yesterday,
          [Op.lt]: today
        }
      }
    });

    const activeUsers = await Message.findAll({
      attributes: ['sender_id'],
      where: {
        created_at: {
          [Op.gte]: yesterday,
          [Op.lt]: today
        }
      },
      group: ['sender_id'],
      distinct: true
    });

    const callCount = await CallLog.count({
      where: {
        created_at: {
          [Op.gte]: yesterday,
          [Op.lt]: today
        }
      }
    });

    const totalCallDuration = await CallLog.sum('duration', {
      where: {
        created_at: {
          [Op.gte]: yesterday,
          [Op.lt]: today
        }
      }
    });

    const statsDate = yesterday.toISOString().split('T')[0];

    await StatsDaily.upsert({
      id: generateId().toString(),
      stat_date: statsDate,
      metric_name: 'messages',
      metric_value: { count: messageCount },
      created_at: new Date()
    });

    await StatsDaily.upsert({
      id: generateId().toString(),
      stat_date: statsDate,
      metric_name: 'active_users',
      metric_value: { count: activeUsers.length },
      created_at: new Date()
    });

    await StatsDaily.upsert({
      id: generateId().toString(),
      stat_date: statsDate,
      metric_name: 'calls',
      metric_value: { count: callCount, duration: totalCallDuration || 0 },
      created_at: new Date()
    });

    console.log(`Daily stats for ${statsDate} aggregated`);
  }

  async getMessageStats(startDate: Date, endDate: Date): Promise<any> {
    const messages = await Message.findAll({
      attributes: [
        [fn('DATE', col('created_at')), 'date'],
        [fn('COUNT', col('id')), 'count']
      ],
      where: {
        created_at: {
          [Op.gte]: startDate,
          [Op.lt]: endDate
        }
      },
      group: [fn('DATE', col('created_at'))],
      order: [[fn('DATE', col('created_at')), 'ASC']]
    });

    return messages.map((m: any) => ({
      date: m.dataValues.date,
      count: m.dataValues.count
    }));
  }

  async getActiveUsersStats(startDate: Date, endDate: Date): Promise<any> {
    const activeUsers = await Message.findAll({
      attributes: [
        [fn('DATE', col('created_at')), 'date'],
        [fn('COUNT', fn('DISTINCT', col('sender_id'))), 'count']
      ],
      where: {
        created_at: {
          [Op.gte]: startDate,
          [Op.lt]: endDate
        }
      },
      group: [fn('DATE', col('created_at'))],
      order: [[fn('DATE', col('created_at')), 'ASC']]
    });

    return activeUsers.map((a: any) => ({
      date: a.dataValues.date,
      count: a.dataValues.count
    }));
  }

  async getMessageTypeDistribution(startDate: Date, endDate: Date): Promise<any> {
    const distribution = await Message.findAll({
      attributes: [
        'type',
        [fn('COUNT', col('id')), 'count']
      ],
      where: {
        created_at: {
          [Op.gte]: startDate,
          [Op.lt]: endDate
        }
      },
      group: ['type']
    });

    return distribution.map((d: any) => ({
      type: d.dataValues.type,
      count: d.dataValues.count
    }));
  }

  async getTopConversations(startDate: Date, endDate: Date, limit: number = 10): Promise<any> {
    const topConversations = await Message.findAll({
      attributes: [
        'conversation_id',
        [fn('COUNT', col('id')), 'message_count']
      ],
      where: {
        created_at: {
          [Op.gte]: startDate,
          [Op.lt]: endDate
        }
      },
      group: ['conversation_id'],
      order: [[fn('COUNT', col('id')), 'DESC']],
      limit
    });

    const result = [];
    for (const tc of topConversations) {
      const conversation = await Conversation.findByPk(tc.dataValues.conversation_id);
      result.push({
        conversation_id: tc.dataValues.conversation_id,
        conversation_name: conversation?.name || 'Unknown',
        message_count: tc.dataValues.message_count
      });
    }

    return result;
  }

  async getTopUsers(startDate: Date, endDate: Date, limit: number = 10): Promise<any> {
    const topUsers = await Message.findAll({
      attributes: [
        'sender_id',
        [fn('COUNT', col('id')), 'message_count']
      ],
      where: {
        created_at: {
          [Op.gte]: startDate,
          [Op.lt]: endDate
        }
      },
      group: ['sender_id'],
      order: [[fn('COUNT', col('id')), 'DESC']],
      limit
    });

    const result = [];
    for (const tu of topUsers) {
      const user = await User.findByPk(tu.dataValues.sender_id);
      result.push({
        user_id: tu.dataValues.sender_id,
        user_name: user?.nickname || user?.username || 'Unknown',
        message_count: tu.dataValues.message_count
      });
    }

    return result;
  }

  async getCallStats(startDate: Date, endDate: Date): Promise<any> {
    const calls = await CallLog.findAll({
      attributes: [
        [fn('DATE', col('created_at')), 'date'],
        [fn('COUNT', col('id')), 'count'],
        [fn('SUM', col('duration')), 'total_duration']
      ],
      where: {
        created_at: {
          [Op.gte]: startDate,
          [Op.lt]: endDate
        }
      },
      group: [fn('DATE', col('created_at'))],
      order: [[fn('DATE', col('created_at')), 'ASC']]
    });

    return calls.map((c: any) => ({
      date: c.dataValues.date,
      count: c.dataValues.count,
      total_duration: c.dataValues.total_duration || 0
    }));
  }

  async getHourlyHeatmap(startDate: Date, endDate: Date): Promise<any[]> {
    const heatmap: any[] = [];

    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour++) {
        const count = await Message.count({
          where: {
            created_at: {
              [Op.and]: [
                fn('EXTRACT', `DOW FROM created_at`) == day,
                fn('EXTRACT', `HOUR FROM created_at`) == hour
              ]
            }
          }
        });

        heatmap.push({ day, hour, count });
      }
    }

    return heatmap;
  }

  async getDashboardStats(): Promise<any> {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const monthAgo = new Date(today);
    monthAgo.setMonth(monthAgo.getMonth() - 1);

    const todayMessages = await Message.count({
      where: { created_at: { [Op.gte]: today } }
    });

    const yesterdayMessages = await Message.count({
      where: {
        created_at: {
          [Op.gte]: yesterday,
          [Op.lt]: today
        }
      }
    });

    const weekMessages = await Message.count({
      where: { created_at: { [Op.gte]: weekAgo } }
    });

    const monthMessages = await Message.count({
      where: { created_at: { [Op.gte]: monthAgo } }
    });

    const totalUsers = await User.count({ where: { is_active: true } });

    const onlineUsers = await User.count({ where: { status: 'online' } });

    const totalConversations = await Conversation.count();

    return {
      messages: {
        today: todayMessages,
        yesterday: yesterdayMessages,
        week: weekMessages,
        month: monthMessages,
        growth: yesterdayMessages > 0
          ? ((todayMessages - yesterdayMessages) / yesterdayMessages * 100).toFixed(1)
          : 0
      },
      users: {
        total: totalUsers,
        online: onlineUsers,
        online_percentage: totalUsers > 0 ? (onlineUsers / totalUsers * 100).toFixed(1) : 0
      },
      conversations: {
        total: totalConversations
      }
    };
  }
}

export default new StatsService();
