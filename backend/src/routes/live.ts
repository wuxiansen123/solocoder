import { Router, Request, Response } from 'express';
import liveService from '../services/LiveService';

const router = Router();

// 创建直播会话
router.post('/', async (req: Request, res: Response) => {
  try {
    const {
      course_id,
      title,
      description,
      start_time,
      end_time,
      platform,
      stream_key,
      playback_url,
    } = req.body;

    const created_by = (req as any).user?.id;

    if (!created_by) {
      return res.status(401).json({ error: '未登录' });
    }

    const session = await liveService.createLiveSession({
      course_id,
      title,
      description,
      start_time: new Date(start_time),
      end_time: end_time ? new Date(end_time) : undefined,
      platform,
      stream_key,
      playback_url,
      created_by,
    });

    res.status(201).json(session);
  } catch (error) {
    console.error('创建直播失败:', error);
    res.status(500).json({ error: '创建直播失败' });
  }
});

// 获取课程直播列表
router.get('/course/:courseId', async (req: Request, res: Response) => {
  try {
    const { courseId } = req.params;
    const sessions = await liveService.getLiveSessionsByCourse(courseId);

    res.json(sessions);
  } catch (error) {
    console.error('获取直播列表失败:', error);
    res.status(500).json({ error: '获取直播列表失败' });
  }
});

// 获取即将开始的直播
router.get('/upcoming/list', async (req: Request, res: Response) => {
  try {
    const hours = parseInt(req.query.hours as string) || 24;
    const sessions = await liveService.getUpcomingLiveSessions(hours);

    res.json(sessions);
  } catch (error) {
    console.error('获取即将开始的直播失败:', error);
    res.status(500).json({ error: '获取即将开始的直播失败' });
  }
});

// 获取直播详情
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const session = await liveService.getLiveSessionDetail(id);

    if (!session) {
      return res.status(404).json({ error: '直播不存在' });
    }

    res.json(session);
  } catch (error) {
    console.error('获取直播详情失败:', error);
    res.status(500).json({ error: '获取直播详情失败' });
  }
});

// 开始直播
router.post('/:id/start', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const session = await liveService.startLiveSession(id);

    if (!session) {
      return res.status(404).json({ error: '直播不存在' });
    }

    res.json(session);
  } catch (error) {
    console.error('开始直播失败:', error);
    res.status(500).json({ error: '开始直播失败' });
  }
});

// 结束直播
router.post('/:id/end', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const session = await liveService.endLiveSession(id);

    if (!session) {
      return res.status(404).json({ error: '直播不存在' });
    }

    res.json(session);
  } catch (error) {
    console.error('结束直播失败:', error);
    res.status(500).json({ error: '结束直播失败' });
  }
});

// 更新直播回放
router.put('/:id/playback', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { playback_url } = req.body;

    const session = await liveService.updatePlaybackUrl(id, playback_url);

    if (!session) {
      return res.status(404).json({ error: '直播不存在' });
    }

    res.json(session);
  } catch (error) {
    console.error('更新回放失败:', error);
    res.status(500).json({ error: '更新回放失败' });
  }
});

// 更新直播统计
router.put('/:id/stats', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { viewer_count, peak_viewer_count, message_count, hand_raise_count } = req.body;

    const session = await liveService.updateLiveStats(id, {
      viewer_count,
      peak_viewer_count,
      message_count,
      hand_raise_count,
    });

    if (!session) {
      return res.status(404).json({ error: '直播不存在' });
    }

    res.json(session);
  } catch (error) {
    console.error('更新直播统计失败:', error);
    res.status(500).json({ error: '更新直播统计失败' });
  }
});

// 获取WebRTC配置
router.get('/:id/webrtc-config', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const config = liveService.generateWebRtcConfig(id);

    res.json(config);
  } catch (error) {
    console.error('获取WebRTC配置失败:', error);
    res.status(500).json({ error: '获取WebRTC配置失败' });
  }
});

// 删除直播
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await liveService.deleteLiveSession(id);

    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('删除直播失败:', error);
    res.status(500).json({ error: '删除直播失败' });
  }
});

// 获取用户参与的直播
router.get('/user/:userId/sessions', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const sessions = await liveService.getUserLiveSessions(userId);

    res.json(sessions);
  } catch (error) {
    console.error('获取用户直播失败:', error);
    res.status(500).json({ error: '获取用户直播失败' });
  }
});

export default router;
