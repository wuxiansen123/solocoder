import { Router, Request, Response } from 'express';
import { Op } from 'sequelize';
import { Course, CourseSection, CourseCategory } from '../models';
import { authenticate, requireManagerOrAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/categories', async (req: Request, res: Response) => {
  try {
    const categories = await CourseCategory.findAll({
      where: { is_active: true },
      order: [['sort_order', 'ASC'], ['created_at', 'DESC']],
    });

    res.json({
      code: 0,
      data: categories,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取课程分类错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/categories', authenticate, requireManagerOrAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, parent_id, sort_order } = req.body;

    const category = await CourseCategory.create({
      name,
      description,
      parent_id,
      sort_order: sort_order || 0,
      is_active: true,
    });

    res.json({
      code: 0,
      data: category,
      message: '创建成功',
    });
  } catch (error) {
    console.error('创建课程分类错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const { category_id, type, status, keyword, page = 1, pageSize = 10 } = req.query;

    const where: any = {};
    if (category_id) where.category_id = category_id;
    if (type) where.type = type;
    if (status) where.status = status;
    if (keyword) {
      where[Op.or] = [
        { title: { [Op.like]: `%${keyword}%` } },
        { description: { [Op.like]: `%${keyword}%` } },
      ];
    }

    const { count, rows } = await Course.findAndCountAll({
      where,
      include: [
        { model: CourseCategory, as: 'category' },
      ],
      order: [['created_at', 'DESC']],
      limit: Number(pageSize),
      offset: (Number(page) - 1) * Number(pageSize),
    });

    res.json({
      code: 0,
      data: {
        list: rows,
        total: count,
        page: Number(page),
        pageSize: Number(pageSize),
      },
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取课程列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const course = await Course.findByPk(id, {
      include: [
        { model: CourseCategory, as: 'category' },
        { model: CourseSection, as: 'sections', order: [['sort_order', 'ASC']] },
      ],
    });

    if (!course) {
      return res.status(404).json({
        code: 404,
        message: '课程不存在',
      });
    }

    res.json({
      code: 0,
      data: course,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取课程详情错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/', authenticate, requireManagerOrAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const {
      title,
      description,
      category_id,
      type,
      instructor_name,
      cover_url,
      duration_minutes,
      credits,
      applicable_positions,
    } = req.body;

    const course = await Course.create({
      title,
      description,
      category_id,
      type: type || 'online',
      instructor_name,
      cover_url,
      duration_minutes: duration_minutes || 0,
      credits: credits || 0,
      applicable_positions,
      status: 'draft',
      created_by: req.user!.id,
    });

    res.json({
      code: 0,
      data: course,
      message: '创建成功',
    });
  } catch (error) {
    console.error('创建课程错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.put('/:id', authenticate, requireManagerOrAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      category_id,
      type,
      instructor_name,
      cover_url,
      duration_minutes,
      credits,
      applicable_positions,
      status,
    } = req.body;

    const course = await Course.findByPk(id);
    if (!course) {
      return res.status(404).json({
        code: 404,
        message: '课程不存在',
      });
    }

    await course.update({
      title,
      description,
      category_id,
      type,
      instructor_name,
      cover_url,
      duration_minutes,
      credits,
      applicable_positions,
      status,
    });

    res.json({
      code: 0,
      data: course,
      message: '更新成功',
    });
  } catch (error) {
    console.error('更新课程错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.delete('/:id', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const course = await Course.findByPk(id);
    if (!course) {
      return res.status(404).json({
        code: 404,
        message: '课程不存在',
      });
    }

    await course.destroy();

    res.json({
      code: 0,
      message: '删除成功',
    });
  } catch (error) {
    console.error('删除课程错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/:courseId/sections', async (req: Request, res: Response) => {
  try {
    const { courseId } = req.params;

    const sections = await CourseSection.findAll({
      where: { course_id: courseId },
      order: [['sort_order', 'ASC']],
    });

    res.json({
      code: 0,
      data: sections,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取课程章节错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/:courseId/sections', authenticate, requireManagerOrAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { courseId } = req.params;
    const { title, description, type, content_url, content, duration_seconds, sort_order, is_free } = req.body;

    const section = await CourseSection.create({
      course_id: courseId,
      title,
      description,
      type: type || 'video',
      content_url,
      content,
      duration_seconds: duration_seconds || 0,
      sort_order: sort_order || 0,
      is_free: is_free || false,
    });

    res.json({
      code: 0,
      data: section,
      message: '创建成功',
    });
  } catch (error) {
    console.error('创建课程章节错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.put('/sections/:id', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, description, type, content_url, content, duration_seconds, sort_order, is_free } = req.body;

    const section = await CourseSection.findByPk(id);
    if (!section) {
      return res.status(404).json({
        code: 404,
        message: '章节不存在',
      });
    }

    await section.update({
      title,
      description,
      type,
      content_url,
      content,
      duration_seconds,
      sort_order,
      is_free,
    });

    res.json({
      code: 0,
      data: section,
      message: '更新成功',
    });
  } catch (error) {
    console.error('更新课程章节错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.delete('/sections/:id', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const section = await CourseSection.findByPk(id);
    if (!section) {
      return res.status(404).json({
        code: 404,
        message: '章节不存在',
      });
    }

    await section.destroy();

    res.json({
      code: 0,
      message: '删除成功',
    });
  } catch (error) {
    console.error('删除课程章节错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

export default router;
