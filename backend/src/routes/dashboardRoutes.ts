import { Router, Request, Response } from 'express';
import { Op, fn, col, literal } from 'sequelize';
import { Enrollment, LearningRecord, ExamAttempt, Course, User, TrainingPlan, Certificate, Department } from '../models';
import { authenticate, requireManagerOrAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/overview', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const totalUsers = await User.count({ where: { is_active: true } });
    const totalCourses = await Course.count({ where: { status: 'published' } });
    const totalPlans = await TrainingPlan.count({ where: { status: 'active' } });
    const totalCertificates = await Certificate.count();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayActiveUsers = await LearningRecord.count({
      where: {
        last_access_at: {
          [Op.gte]: today,
          [Op.lt]: tomorrow,
        },
      },
      distinct: true,
      col: 'user_id',
    });

    const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const nextMonthStart = new Date(today.getFullYear(), today.getMonth() + 1, 1);

    const thisMonthEnrollments = await Enrollment.count({
      where: {
        enrolled_at: {
          [Op.gte]: thisMonthStart,
          [Op.lt]: nextMonthStart,
        },
      },
    });

    res.json({
      code: 0,
      data: {
        total_users: totalUsers,
        total_courses: totalCourses,
        total_plans: totalPlans,
        total_certificates: totalCertificates,
        today_active_users: todayActiveUsers,
        this_month_enrollments: thisMonthEnrollments,
      },
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取概览数据错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/completion-stats', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { days = 30 } = req.query;

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - Number(days));

    const enrollments = await Enrollment.findAll({
      attributes: [
        [fn('DATE', col('enrolled_at')), 'date'],
        [fn('COUNT', col('id')), 'count'],
      ],
      where: {
        enrolled_at: {
          [Op.gte]: startDate,
          [Op.lte]: endDate,
        },
      },
      group: [fn('DATE', col('enrolled_at'))],
      order: [[fn('DATE', col('enrolled_at')), 'ASC']],
    });

    const completions = await Enrollment.findAll({
      attributes: [
        [fn('DATE', col('completed_at')), 'date'],
        [fn('COUNT', col('id')), 'count'],
      ],
      where: {
        status: 'completed',
        completed_at: {
          [Op.gte]: startDate,
          [Op.lte]: endDate,
        },
      },
      group: [fn('DATE', col('completed_at'))],
      order: [[fn('DATE', col('completed_at')), 'ASC']],
    });

    const enrollmentsMap = new Map();
    enrollments.forEach((e: any) => {
      enrollmentsMap.set(e.dataValues.date, e.dataValues.count);
    });

    const completionsMap = new Map();
    completions.forEach((c: any) => {
      completionsMap.set(c.dataValues.date, c.dataValues.count);
    });

    const dailyData = [];
    const current = new Date(startDate);
    while (current <= endDate) {
      const dateStr = current.toISOString().split('T')[0];
      dailyData.push({
        date: dateStr,
        enrollments: Number(enrollmentsMap.get(dateStr) || 0),
        completions: Number(completionsMap.get(dateStr) || 0),
      });
      current.setDate(current.getDate() + 1);
    }

    res.json({
      code: 0,
      data: dailyData,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取完成统计错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/course-completion-rank', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { limit = 10 } = req.query;

    const courses = await Course.findAll({
      where: { status: 'published' },
      attributes: ['id', 'title'],
      limit: Number(limit),
    });

    const courseStats = [];
    for (const course of courses) {
      const totalEnrollments = await Enrollment.count({
        where: { course_id: course.id },
      });

      const completedEnrollments = await Enrollment.count({
        where: {
          course_id: course.id,
          status: 'completed',
        },
      });

      courseStats.push({
        course_id: course.id,
        course_title: course.title,
        total_enrollments: totalEnrollments,
        completed_enrollments: completedEnrollments,
        completion_rate: totalEnrollments > 0 ? Math.round((completedEnrollments / totalEnrollments) * 100) : 0,
      });
    }

    courseStats.sort((a, b) => b.completion_rate - a.completion_rate);

    res.json({
      code: 0,
      data: courseStats.slice(0, Number(limit)),
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取课程完成率排名错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/exam-pass-rate', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { days = 30 } = req.query;

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - Number(days));

    const totalAttempts = await ExamAttempt.count({
      where: {
        submitted_at: {
          [Op.gte]: startDate,
          [Op.lte]: endDate,
        },
        is_submitted: true,
      },
    });

    const passedAttempts = await ExamAttempt.count({
      where: {
        submitted_at: {
          [Op.gte]: startDate,
          [Op.lte]: endDate,
        },
        is_submitted: true,
        is_passed: true,
      },
    });

    const passRate = totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 100) : 0;

    res.json({
      code: 0,
      data: {
        total_attempts: totalAttempts,
        passed_attempts: passedAttempts,
        pass_rate: passRate,
      },
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取考试通过率错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/department-training-coverage', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const departments = await Department.findAll({
      attributes: ['id', 'name'],
    });

    const coverageData = [];
    for (const dept of departments) {
      const deptUsers = await User.count({
        where: {
          department_id: dept.id,
          is_active: true,
        },
      });

      const trainedUsers = await Enrollment.count({
        where: {
          status: { [Op.in]: ['in_progress', 'completed'] },
        },
        include: [
          {
            model: User,
            as: 'user',
            where: { department_id: dept.id },
            attributes: [],
          },
        ],
        distinct: true,
        col: 'user_id',
      });

      coverageData.push({
        department_id: dept.id,
        department_name: dept.name,
        total_users: deptUsers,
        trained_users: trainedUsers,
        coverage_rate: deptUsers > 0 ? Math.round((trainedUsers / deptUsers) * 100) : 0,
      });
    }

    res.json({
      code: 0,
      data: coverageData,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取部门培训覆盖率错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/my-stats', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;

    const totalEnrollments = await Enrollment.count({
      where: { user_id: userId },
    });

    const completedEnrollments = await Enrollment.count({
      where: {
        user_id: userId,
        status: 'completed',
      },
    });

    const inProgressEnrollments = await Enrollment.count({
      where: {
        user_id: userId,
        status: 'in_progress',
      },
    });

    const totalExamAttempts = await ExamAttempt.count({
      where: {
        user_id: userId,
        is_submitted: true,
      },
    });

    const passedExamAttempts = await ExamAttempt.count({
      where: {
        user_id: userId,
        is_submitted: true,
        is_passed: true,
      },
    });

    const totalCertificates = await Certificate.count({
      where: { user_id: userId },
    });

    const totalLearningTime = await LearningRecord.sum('watched_duration_seconds', {
      where: { user_id: userId },
    });

    res.json({
      code: 0,
      data: {
        total_enrollments: totalEnrollments,
        completed_enrollments: completedEnrollments,
        in_progress_enrollments: inProgressEnrollments,
        total_exam_attempts: totalExamAttempts,
        passed_exam_attempts: passedExamAttempts,
        exam_pass_rate: totalExamAttempts > 0 ? Math.round((passedExamAttempts / totalExamAttempts) * 100) : 0,
        total_certificates: totalCertificates,
        total_learning_hours: Math.round((totalLearningTime || 0) / 3600 * 10) / 10,
      },
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取我的学习统计错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

export default router;
