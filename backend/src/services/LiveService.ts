import { Op } from 'sequelize';
import LiveSession from '../models/LiveSession';
import User from '../models/User';
import Course from '../models/Course';

class LiveService {
  // 创建直播会话
  async createLiveSession(data: {
    course_id: string;
    title: string;
    description?: string;
    start_time: Date;
    end_time?: Date;
    platform: 'tencent' | 'dingtalk' | 'webrtc';
    stream_key?: string;
    playback_url?: string;
    created_by: string;
  }): Promise<LiveSession> {
    const session = await LiveSession.create({
      ...data,
      status: 'scheduled',
    });

    return session;
  }

  // 获取课程直播列表
  async getLiveSessionsByCourse(courseId: string): Promise<LiveSession[]> {
    return LiveSession.findAll({
      where: { course_id: courseId },
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'avatar'],
        },
      ],
      order: [['start_time', 'DESC']],
    });
  }

  // 获取即将开始的直播
  async getUpcomingLiveSessions(hours: number = 24): Promise<LiveSession[]> {
    const now = new Date();
    const end = new Date(now.getTime() + hours * 60 * 60 * 1000);

    return LiveSession.findAll({
      where: {
        start_time: {
          [Op.between]: [now, end],
        },
        status: 'scheduled',
      },
      include: [
        {
          model: Course,
          as: 'course',
          attributes: ['id', 'title'],
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name'],
        },
      ],
      order: [['start_time', 'ASC']],
    });
  }

  // 获取直播详情
  async getLiveSessionDetail(sessionId: string): Promise<LiveSession | null> {
    return LiveSession.findByPk(sessionId, {
      include: [
        {
          model: Course,
          as: 'course',
          attributes: ['id', 'title'],
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'avatar'],
        },
      ],
    });
  }

  // 开始直播
  async startLiveSession(sessionId: string): Promise<LiveSession | null> {
    const session = await LiveSession.findByPk(sessionId);
    if (!session) {
      return null;
    }

    await session.update({
      status: 'live',
      actual_start_time: new Date(),
    });

    return session;
  }

  // 结束直播
  async endLiveSession(sessionId: string): Promise<LiveSession | null> {
    const session = await LiveSession.findByPk(sessionId);
    if (!session) {
      return null;
    }

    const now = new Date();
    const duration = session.actual_start_time
      ? Math.floor((now.getTime() - session.actual_start_time.getTime()) / 1000)
      : 0;

    await session.update({
      status: 'ended',
      actual_end_time: now,
      duration,
    });

    return session;
  }

  // 更新直播回放
  async updatePlaybackUrl(sessionId: string, playbackUrl: string): Promise<LiveSession | null> {
    const session = await LiveSession.findByPk(sessionId);
    if (!session) {
      return null;
    }

    await session.update({
      playback_url: playbackUrl,
      has_recording: true,
    });

    return session;
  }

  // 更新直播统计
  async updateLiveStats(sessionId: string, data: {
    viewer_count?: number;
    peak_viewer_count?: number;
    message_count?: number;
    hand_raise_count?: number;
  }): Promise<LiveSession | null> {
    const session = await LiveSession.findByPk(sessionId);
    if (!session) {
      return null;
    }

    const newPeak = Math.max(session.peak_viewer_count || 0, data.viewer_count || 0);

    await session.update({
      viewer_count: data.viewer_count,
      peak_viewer_count: newPeak,
      message_count: data.message_count,
      hand_raise_count: data.hand_raise_count,
    });

    return session;
  }

  // 删除直播会话
  async deleteLiveSession(sessionId: string): Promise<void> {
    await LiveSession.destroy({
      where: { id: sessionId },
    });
  }

  // 获取用户参与的直播
  async getUserLiveSessions(userId: string): Promise<LiveSession[]> {
    // 这里可以添加用户参与记录的关联查询
    return LiveSession.findAll({
      include: [
        {
          model: Course,
          as: 'course',
          attributes: ['id', 'title'],
        },
      ],
      order: [['start_time', 'DESC']],
      limit: 20,
    });
  }

  // 生成WebRTC配置
  generateWebRtcConfig(sessionId: string): any {
    return {
      sessionId,
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
      sdpSemantics: 'unified-plan',
    };
  }
}

export default new LiveService();
