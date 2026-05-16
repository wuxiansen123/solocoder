import { Router, Request, Response } from 'express';
import { Op } from 'sequelize';
import { Enrollment, LearningRecord, Course, CourseSection, User, TrainingPlan } from '../models';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/section-progress', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { course_id, section_id } = req.query;
    const userId = req.user!.id;

    const record = await LearningRecord.findOne({
      where: {
        user_id: userId,
        course_id: course_id as string,
        section_id: section_id as string,
      },
    });

    res.json({
      code: 0,
      data: record || {
        watched_duration_seconds: 0,
        total_duration_seconds: 0,
        completion_percentage: 0,
        is_completed: false,
      },
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取章节学习进度错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/my-enrollments', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { status, type, page = 1, pageSize = 10 } = req.query;

    const where: any = {
      user_id: req.user!.id,
    };
    if (status) where.status = status;

    const { count, rows } = await Enrollment.findAndCountAll({
      where,
      include: [
        { model: Course, as: 'course' },
        { model: TrainingPlan, as: 'trainingPlan' },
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
    console.error('获取我的报名列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/start-learning', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { course_id, section_id } = req.body;
    const userId = req.user!.id;

    const [record, created] = await LearningRecord.findOrCreate({
      where: {
        user_id: userId,
        course_id,
        section_id,
      },
      defaults: {
        watched_duration_seconds: 0,
        total_duration_seconds: 0,
        completion_percentage: 0,
        is_completed: false,
        first_access_at: new Date(),
        last_access_at: new Date(),
      },
    });

    if (!created) {
      await record.update({
        last_access_at: new Date(),
      });
    }

    res.json({
      code: 0,
      data: record,
      created,
      message: '开始学习成功',
    });
  } catch (error) {
    console.error('开始学习错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/record-progress', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { 
      course_id, 
      section_id, 
      watched_duration_seconds, 
      duration_increment = 0,
      total_duration_seconds, 
      completion_percentage, 
      is_completed 
    } = req.body;
    const userId = req.user!.id;

    const existingRecord = await LearningRecord.findOne({
      where: {
        user_id: userId,
        course_id,
        section_id,
      },
    });

    if (!existingRecord) {
      const newRecord = await LearningRecord.create({
        user_id: userId,
        course_id,
        section_id,
        watched_duration_seconds: Math.max(watched_duration_seconds, duration_increment),
        total_duration_seconds,
        completion_percentage,
        is_completed,
        first_access_at: new Date(),
        last_access_at: new Date(),
        completed_at: is_completed ? new Date() : null,
      });

      return res.json({
        code: 0,
        data: newRecord,
        message: '记录成功',
      });
    }

    const newWatchedDuration = Math.max(
      existingRecord.watched_duration_seconds + duration_increment,
      watched_duration_seconds
    );
    const newCompletionPercentage = Math.max(
      existingRecord.completion_percentage,
      completion_percentage
    );
    const newIsCompleted = existingRecord.is_completed || is_completed;

    await existingRecord.update({
      watched_duration_seconds: newWatchedDuration,
      total_duration_seconds,
      completion_percentage: newCompletionPercentage,
      is_completed: newIsCompleted,
      last_access_at: new Date(),
      completed_at: newIsCompleted ? (existingRecord.completed_at || new Date()) : null,
    });

    res.json({
      code: 0,
      data: existingRecord,
      message: '记录成功',
    });
  } catch (error) {
    console.error('记录学习进度错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/course-progress/:courseId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { courseId } = req.params;
    const userId = req.user!.id;

    const records = await LearningRecord.findAll({
      where: {
        user_id: userId,
        course_id: courseId,
      },
      include: [
        { model: CourseSection, as: 'section' },
      ],
    });

    const sections = await CourseSection.findAll({
      where: { course_id: courseId },
      order: [['sort_order', 'ASC']],
    });

    const totalSections = sections.length;
    const completedSections = records.filter(r => r.is_completed).length;
    const progressPercentage = totalSections > 0 ? Math.round((completedSections / totalSections) * 100) : 0;

    res.json({
      code: 0,
      data: {
        course_id: courseId,
        total_sections: totalSections,
        completed_sections: completedSections,
        progress_percentage: progressPercentage,
        records,
      },
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取课程学习进度错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/plan-progress/:planId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { planId } = req.params;
    const userId = req.user!.id;

    const enrollment = await Enrollment.findOne({
      where: {
        user_id: userId,
        training_plan_id: planId,
      },
      include: [
        { model: TrainingPlan, as: 'trainingPlan' },
      ],
    });

    if (!enrollment) {
      return res.status(404).json({
        code: 404,
        message: '未报名该培训计划',
      });
    }

    const plan = enrollment.trainingPlan as TrainingPlan;
    const courseIds = plan.course_ids || [];

    const courseProgresses = [];
    let totalCompletedCourses = 0;

    for (const courseId of courseIds) {
      const records = await LearningRecord.findAll({
        where: {
          user_id: userId,
          course_id: courseId,
        },
      });

      const sections = await CourseSection.findAll({
        where: { course_id: courseId },
      });

      const totalSections = sections.length;
      const completedSections = records.filter(r => r.is_completed).length;
      const progressPercentage = totalSections > 0 ? Math.round((completedSections / totalSections) * 100) : 0;
      const isCompleted = progressPercentage >= 100 && totalSections > 0;

      if (isCompleted) {
        totalCompletedCourses++;
      }

      const course = await Course.findByPk(courseId);
      courseProgresses.push({
        course_id: courseId,
        course_name: course?.title,
        total_sections: totalSections,
        completed_sections: completedSections,
        progress_percentage: progressPercentage,
        is_completed: isCompleted,
      });
    }

    const planProgress = courseIds.length > 0 ? Math.round((totalCompletedCourses / courseIds.length) * 100) : 0;

    await enrollment.update({
      progress_percentage: planProgress,
      status: planProgress >= 100 ? 'completed' : enrollment.status === 'enrolled' ? 'in_progress' : enrollment.status,
      completed_at: planProgress >= 100 ? new Date() : enrollment.completed_at,
    });

    res.json({
      code: 0,
      data: {
        plan_id: planId,
        plan_name: plan.name,
        total_courses: courseIds.length,
        completed_courses: totalCompletedCourses,
        progress_percentage: planProgress,
        enrollment_status: enrollment.status,
        course_progresses: courseProgresses,
      },
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取培训计划学习进度错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/my-learning-records', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { page = 1, pageSize = 20 } = req.query;

    const { count, rows } = await LearningRecord.findAndCountAll({
      where: {
        user_id: req.user!.id,
      },
      include: [
        { model: Course, as: 'course' },
        { model: CourseSection, as: 'section' },
      ],
      order: [['last_access_at', 'DESC']],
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
    console.error('获取学习记录错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

export default router;
