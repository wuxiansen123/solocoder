import { Router, Request, Response } from 'express';
import { Op } from 'sequelize';
import { TrainingPlan, Course, Enrollment, User } from '../models';
import { authenticate, requireManagerOrAdmin, AuthRequest } from '../middleware/auth';
import { batchAssignmentService } from '../services/BatchAssignmentService';

const router = Router();

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { status, keyword, page = 1, pageSize = 10 } = req.query;

    const where: any = {};
    if (status) where.status = status;
    if (keyword) {
      where[Op.or] = [
        { name: { [Op.like]: `%${keyword}%` } },
        { description: { [Op.like]: `%${keyword}%` } },
      ];
    }

    const { count, rows } = await TrainingPlan.findAndCountAll({
      where,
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
    console.error('获取培训计划列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const plan = await TrainingPlan.findByPk(id);

    if (!plan) {
      return res.status(404).json({
        code: 404,
        message: '培训计划不存在',
      });
    }

    let courses: any[] = [];
    if (plan.course_ids && plan.course_ids.length > 0) {
      courses = await Course.findAll({
        where: { id: { [Op.in]: plan.course_ids } },
      });
    }

    res.json({
      code: 0,
      data: {
        ...plan.toJSON(),
        courses,
      },
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取培训计划详情错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/', authenticate, requireManagerOrAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const {
      name,
      description,
      cover_url,
      course_ids,
      required_course_count,
      optional_course_count,
      deadline,
      is_periodic,
      period_cycle,
      target_departments,
      target_positions,
    } = req.body;

    const plan = await TrainingPlan.create({
      name,
      description,
      cover_url,
      course_ids: course_ids || [],
      required_course_count: required_course_count || 0,
      optional_course_count: optional_course_count || 0,
      deadline: deadline ? new Date(deadline) : null,
      is_periodic: is_periodic || false,
      period_cycle,
      target_departments,
      target_positions,
      status: 'draft',
      created_by: req.user!.id,
    });

    res.json({
      code: 0,
      data: plan,
      message: '创建成功',
    });
  } catch (error) {
    console.error('创建培训计划错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.put('/:id', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      name,
      description,
      cover_url,
      course_ids,
      required_course_count,
      optional_course_count,
      deadline,
      is_periodic,
      period_cycle,
      target_departments,
      target_positions,
      status,
    } = req.body;

    const plan = await TrainingPlan.findByPk(id);
    if (!plan) {
      return res.status(404).json({
        code: 404,
        message: '培训计划不存在',
      });
    }

    await plan.update({
      name,
      description,
      cover_url,
      course_ids,
      required_course_count,
      optional_course_count,
      deadline: deadline ? new Date(deadline) : null,
      is_periodic,
      period_cycle,
      target_departments,
      target_positions,
      status,
    });

    res.json({
      code: 0,
      data: plan,
      message: '更新成功',
    });
  } catch (error) {
    console.error('更新培训计划错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.delete('/:id', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const plan = await TrainingPlan.findByPk(id);
    if (!plan) {
      return res.status(404).json({
        code: 404,
        message: '培训计划不存在',
      });
    }

    await plan.destroy();

    res.json({
      code: 0,
      message: '删除成功',
    });
  } catch (error) {
    console.error('删除培训计划错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/:id/batch-assign', authenticate, requireManagerOrAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { user_ids, status_channel } = req.body;

    if (!user_ids || !Array.isArray(user_ids) || user_ids.length === 0) {
      return res.status(400).json({
        code: 400,
        message: '请提供有效的用户ID列表',
      });
    }

    const plan = await TrainingPlan.findByPk(id);
    if (!plan) {
      return res.status(404).json({
        code: 404,
        message: '培训计划不存在',
      });
    }

    const existingEnrollments = await Enrollment.findAll({
      where: {
        training_plan_id: id,
        user_id: {
          [Op.in]: user_ids,
        },
      },
      attributes: ['user_id'],
    });

    const existingUserIds = new Set(existingEnrollments.map((e) => e.user_id));
    const newUserIds = user_ids.filter((id: string) => !existingUserIds.has(id));

    if (newUserIds.length === 0) {
      return res.json({
        code: 0,
        data: {
          taskId: null,
          totalCount: 0,
          skippedCount: user_ids.length,
          message: '所有用户已报名',
        },
        message: '所有用户已报名',
      });
    }

    const result = await batchAssignmentService.createBatchJob(
      id,
      newUserIds,
      req.user!.id,
      status_channel || `batch_${id}`
    );

    res.json({
      code: 0,
      data: {
        ...result,
        skippedCount: user_ids.length - newUserIds.length,
      },
      message: '批量指派任务已创建',
    });
  } catch (error) {
    console.error('批量指派错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/batch-progress/:taskId', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;
    const progress = batchAssignmentService.getProgress(taskId);

    if (!progress) {
      return res.status(404).json({
        code: 404,
        message: '任务不存在或已过期',
      });
    }

    res.json({
      code: 0,
      data: progress,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取批量指派进度错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/:id/enroll', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { user_ids } = req.body;

    const plan = await TrainingPlan.findByPk(id);
    if (!plan) {
      return res.status(404).json({
        code: 404,
        message: '培训计划不存在',
      });
    }

    const enrollUsers = user_ids || [req.user!.id];
    const enrollments = [];

    for (const userId of enrollUsers) {
      const [enrollment, created] = await Enrollment.findOrCreate({
        where: {
          user_id: userId,
          training_plan_id: id,
        },
        defaults: {
          enrollment_type: user_ids ? 'assigned' : 'self',
          enrolled_by: user_ids ? req.user!.id : null,
          progress_percentage: 0,
          status: 'enrolled',
        },
      });
      if (created) {
        enrollments.push(enrollment);
      }
    }

    res.json({
      code: 0,
      data: enrollments,
      message: '报名成功',
    });
  } catch (error) {
    console.error('报名培训计划错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/:id/enrollments', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { page = 1, pageSize = 10 } = req.query;

    const { count, rows } = await Enrollment.findAndCountAll({
      where: { training_plan_id: id },
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email', 'username'] },
      ],
      order: [['enrolled_at', 'DESC']],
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
    console.error('获取培训计划报名列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

export default router;
