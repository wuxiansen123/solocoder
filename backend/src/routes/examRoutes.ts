import { Router, Request, Response } from 'express';
import { Op } from 'sequelize';
import { Exam, ExamAttempt, QuestionBank, ExamQuestion } from '../models';
import { authenticate, requireManagerOrAdmin, AuthRequest } from '../middleware/auth';
import AutoGradingService from '../services/AutoGradingService';

const router = Router();

router.get('/questions/banks', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const banks = await QuestionBank.findAll({
      order: [['created_at', 'DESC']],
    });

    res.json({
      code: 0,
      data: banks,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取题库列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/questions/banks', authenticate, requireManagerOrAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, category_id } = req.body;

    const bank = await QuestionBank.create({
      name,
      description,
      category_id,
      created_by: req.user!.id,
    });

    res.json({
      code: 0,
      data: bank,
      message: '创建成功',
    });
  } catch (error) {
    console.error('创建题库错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/questions', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { bank_id, type, difficulty, page = 1, pageSize = 20 } = req.query;

    const where: any = {};
    if (bank_id) where.bank_id = bank_id;
    if (type) where.type = type;
    if (difficulty) where.difficulty = difficulty;

    const { count, rows } = await ExamQuestion.findAndCountAll({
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
    console.error('获取试题列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/questions', authenticate, requireManagerOrAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { bank_id, type, difficulty, content, answer, explanation, tags, score } = req.body;

    const question = await ExamQuestion.create({
      bank_id,
      type,
      difficulty: difficulty || 'medium',
      content,
      answer,
      explanation,
      tags,
      score: score || 10,
      created_by: req.user!.id,
    });

    res.json({
      code: 0,
      data: question,
      message: '创建成功',
    });
  } catch (error) {
    console.error('创建试题错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.put('/questions/:id', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { type, difficulty, content, answer, explanation, tags, score } = req.body;

    const question = await ExamQuestion.findByPk(id);
    if (!question) {
      return res.status(404).json({
        code: 404,
        message: '试题不存在',
      });
    }

    await question.update({
      type,
      difficulty,
      content,
      answer,
      explanation,
      tags,
      score,
    });

    res.json({
      code: 0,
      data: question,
      message: '更新成功',
    });
  } catch (error) {
    console.error('更新试题错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.delete('/questions/:id', authenticate, requireManagerOrAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const question = await ExamQuestion.findByPk(id);
    if (!question) {
      return res.status(404).json({
        code: 404,
        message: '试题不存在',
      });
    }

    await question.destroy();

    res.json({
      code: 0,
      message: '删除成功',
    });
  } catch (error) {
    console.error('删除试题错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    const { status, page = 1, pageSize = 10 } = req.query;

    const where: any = {};
    if (status) where.status = status;

    const { count, rows } = await Exam.findAndCountAll({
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
    console.error('获取考试列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const exam = await Exam.findByPk(id);

    if (!exam) {
      return res.status(404).json({
        code: 404,
        message: '考试不存在',
      });
    }

    res.json({
      code: 0,
      data: exam,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取考试详情错误:', error);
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
      training_plan_id,
      course_id,
      question_selection_rules,
      fixed_questions,
      duration_minutes,
      passing_score,
      max_attempts,
      start_time,
      end_time,
      enable_anti_cheating,
    } = req.body;

    const exam = await Exam.create({
      title,
      description,
      training_plan_id,
      course_id,
      question_selection_rules: question_selection_rules || {},
      fixed_questions,
      duration_minutes: duration_minutes || 60,
      passing_score: passing_score || 60,
      max_attempts: max_attempts || 3,
      start_time: start_time ? new Date(start_time) : null,
      end_time: end_time ? new Date(end_time) : null,
      enable_anti_cheating: enable_anti_cheating !== false,
      status: 'draft',
      created_by: req.user!.id,
    });

    res.json({
      code: 0,
      data: exam,
      message: '创建成功',
    });
  } catch (error) {
    console.error('创建考试错误:', error);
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
      title,
      description,
      training_plan_id,
      course_id,
      question_selection_rules,
      fixed_questions,
      duration_minutes,
      passing_score,
      max_attempts,
      start_time,
      end_time,
      enable_anti_cheating,
      status,
    } = req.body;

    const exam = await Exam.findByPk(id);
    if (!exam) {
      return res.status(404).json({
        code: 404,
        message: '考试不存在',
      });
    }

    await exam.update({
      title,
      description,
      training_plan_id,
      course_id,
      question_selection_rules,
      fixed_questions,
      duration_minutes,
      passing_score,
      max_attempts,
      start_time: start_time ? new Date(start_time) : null,
      end_time: end_time ? new Date(end_time) : null,
      enable_anti_cheating,
      status,
    });

    res.json({
      code: 0,
      data: exam,
      message: '更新成功',
    });
  } catch (error) {
    console.error('更新考试错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/:id/start', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const exam = await Exam.findByPk(id);
    if (!exam) {
      return res.status(404).json({
        code: 404,
        message: '考试不存在',
      });
    }

    if (exam.status !== 'published') {
      return res.status(400).json({
        code: 400,
        message: '考试未发布',
      });
    }

    const now = new Date();
    if (exam.start_time && now < exam.start_time) {
      return res.status(400).json({
        code: 400,
        message: '考试尚未开始',
      });
    }
    if (exam.end_time && now > exam.end_time) {
      return res.status(400).json({
        code: 400,
        message: '考试已结束',
      });
    }

    const attemptCount = await ExamAttempt.count({
      where: {
        exam_id: id,
        user_id: userId,
      },
    });

    if (attemptCount >= exam.max_attempts) {
      return res.status(400).json({
        code: 400,
        message: `最多只能参加 ${exam.max_attempts} 次考试`,
      });
    }

    let questions: any[] = [];
    if (exam.fixed_questions && exam.fixed_questions.length > 0) {
      questions = await ExamQuestion.findAll({
        where: { id: { [Op.in]: exam.fixed_questions } },
        attributes: ['id', 'type', 'content', 'score'],
      });
    } else if (exam.question_selection_rules && exam.question_selection_rules.bank_id) {
      const rules = exam.question_selection_rules as any;
      questions = await AutoGradingService.selectQuestions(rules.bank_id, rules);
    }

    const questionsWithoutAnswer = questions.map(q => ({
      id: q.id,
      type: q.type,
      content: q.content,
      score: q.score,
    }));

    const attempt = await ExamAttempt.create({
      exam_id: id,
      user_id: userId,
      attempt_number: attemptCount + 1,
      questions: questionsWithoutAnswer,
      is_submitted: false,
      screen_switch_count: 0,
      is_cheating_suspected: false,
    });

    res.json({
      code: 0,
      data: {
        attempt_id: attempt.id,
        questions: questionsWithoutAnswer,
        duration_minutes: exam.duration_minutes,
      },
      message: '开始考试成功',
    });
  } catch (error) {
    console.error('开始考试错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/attempts/:id/submit', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { answers, screen_switch_count } = req.body;
    const userId = req.user!.id;

    const attempt = await ExamAttempt.findByPk(id);
    if (!attempt) {
      return res.status(404).json({
        code: 404,
        message: '考试记录不存在',
      });
    }

    if (attempt.user_id !== userId) {
      return res.status(403).json({
        code: 403,
        message: '无权限操作',
      });
    }

    if (attempt.is_submitted) {
      return res.status(400).json({
        code: 400,
        message: '考试已提交',
      });
    }

    const exam = await Exam.findByPk(attempt.exam_id);
    if (!exam) {
      return res.status(404).json({
        code: 404,
        message: '考试不存在',
      });
    }

    const timeSpent = Math.round((new Date().getTime() - new Date(attempt.started_at).getTime()) / 1000);

    await attempt.update({
      answers,
      is_submitted: true,
      submitted_at: new Date(),
      time_spent_seconds: timeSpent,
      screen_switch_count: screen_switch_count || 0,
      is_cheating_suspected: (screen_switch_count || 0) > 10,
    });

    const result = await AutoGradingService.gradeAttempt(id, exam.passing_score);

    res.json({
      code: 0,
      data: result,
      message: '提交成功',
    });
  } catch (error) {
    console.error('提交考试错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/attempts/my-attempts', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { exam_id, page = 1, pageSize = 10 } = req.query;

    const where: any = {
      user_id: req.user!.id,
    };
    if (exam_id) where.exam_id = exam_id;

    const { count, rows } = await ExamAttempt.findAndCountAll({
      where,
      include: [
        { model: Exam, as: 'exam' },
      ],
      order: [['started_at', 'DESC']],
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
    console.error('获取我的考试记录错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/attempts/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const attempt = await ExamAttempt.findByPk(id, {
      include: [
        { model: Exam, as: 'exam' },
      ],
    });

    if (!attempt) {
      return res.status(404).json({
        code: 404,
        message: '考试记录不存在',
      });
    }

    if (attempt.user_id !== req.user!.id && req.user!.role === 'employee') {
      return res.status(403).json({
        code: 403,
        message: '无权限查看',
      });
    }

    res.json({
      code: 0,
      data: attempt,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取考试记录详情错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

export default router;
