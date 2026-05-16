import { Router, Request, Response } from 'express';
import discussionService from '../services/DiscussionService';

const router = Router();

// 创建讨论
router.post('/', async (req: Request, res: Response) => {
  try {
    const { course_id, title, content, tags, mentioned_instructors } = req.body;
    const created_by = (req as any).user?.id;

    if (!created_by) {
      return res.status(401).json({ error: '未登录' });
    }

    const discussion = await discussionService.createDiscussion({
      course_id,
      title,
      content,
      created_by,
      tags,
      mentioned_instructors,
    });

    res.status(201).json(discussion);
  } catch (error) {
    console.error('创建讨论失败:', error);
    res.status(500).json({ error: '创建讨论失败' });
  }
});

// 获取课程讨论列表
router.get('/course/:courseId', async (req: Request, res: Response) => {
  try {
    const { courseId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;

    const result = await discussionService.getDiscussionsByCourse(courseId, page, pageSize);

    res.json({
      discussions: result.rows,
      total: result.count,
      page,
      pageSize,
    });
  } catch (error) {
    console.error('获取讨论列表失败:', error);
    res.status(500).json({ error: '获取讨论列表失败' });
  }
});

// 获取讨论详情
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const discussion = await discussionService.getDiscussionDetail(id);

    if (!discussion) {
      return res.status(404).json({ error: '讨论不存在' });
    }

    res.json(discussion);
  } catch (error) {
    console.error('获取讨论详情失败:', error);
    res.status(500).json({ error: '获取讨论详情失败' });
  }
});

// 获取讨论回复
router.get('/:id/replies', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const replies = await discussionService.getReplies(id);

    res.json(replies);
  } catch (error) {
    console.error('获取回复失败:', error);
    res.status(500).json({ error: '获取回复失败' });
  }
});

// 回复讨论
router.post('/:id/replies', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { content, parent_id, mentioned_users } = req.body;
    const created_by = (req as any).user?.id;

    if (!created_by) {
      return res.status(401).json({ error: '未登录' });
    }

    const reply = await discussionService.replyDiscussion({
      discussion_id: id,
      content,
      created_by,
      parent_id,
      mentioned_users,
    });

    res.status(201).json(reply);
  } catch (error) {
    console.error('回复失败:', error);
    res.status(500).json({ error: '回复失败' });
  }
});

// 点赞讨论
router.post('/:id/like', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: '未登录' });
    }

    await discussionService.likeDiscussion(id, userId);

    res.json({ message: '操作成功' });
  } catch (error) {
    console.error('点赞失败:', error);
    res.status(500).json({ error: '点赞失败' });
  }
});

// 设置置顶/精华
router.put('/:id/flag', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { flag, value } = req.body;

    if (!['pinned', 'essence'].includes(flag)) {
      return res.status(400).json({ error: '无效的标记类型' });
    }

    await discussionService.setDiscussionFlag(id, flag as any, value);

    res.json({ message: '设置成功' });
  } catch (error) {
    console.error('设置失败:', error);
    res.status(500).json({ error: '设置失败' });
  }
});

// 更新讨论
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, content, tags } = req.body;

    const discussion = await discussionService.updateDiscussion(id, {
      title,
      content,
      tags,
    });

    if (!discussion) {
      return res.status(404).json({ error: '讨论不存在' });
    }

    res.json(discussion);
  } catch (error) {
    console.error('更新失败:', error);
    res.status(500).json({ error: '更新失败' });
  }
});

// 删除讨论
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await discussionService.deleteDiscussion(id);

    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('删除失败:', error);
    res.status(500).json({ error: '删除失败' });
  }
});

// 全文搜索
router.get('/search/all', async (req: Request, res: Response) => {
  try {
    const { keyword, courseId } = req.query;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;

    if (!keyword) {
      return res.status(400).json({ error: '搜索关键词不能为空' });
    }

    const result = await discussionService.search(
      keyword as string,
      courseId as string,
      page,
      pageSize
    );

    res.json(result);
  } catch (error) {
    console.error('搜索失败:', error);
    res.status(500).json({ error: '搜索失败' });
  }
});

// 热门讨论
router.get('/hot/list', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const discussions = await discussionService.getHotDiscussions(limit);

    res.json(discussions);
  } catch (error) {
    console.error('获取热门讨论失败:', error);
    res.status(500).json({ error: '获取热门讨论失败' });
  }
});

export default router;
