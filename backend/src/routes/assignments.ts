import { Router, Request, Response } from 'express';
import assignmentService from '../services/AssignmentService';

const router = Router();

// 创建作业
router.post('/', async (req: Request, res: Response) => {
  try {
    const {
      course_id,
      title,
      description,
      type,
      deadline,
      max_score,
      pass_score,
      weight_percentage,
      allow_late_submission,
      late_penalty_percentage,
      enable_plagiarism_check,
      attachment_urls,
    } = req.body;

    const created_by = (req as any).user?.id;

    if (!created_by) {
      return res.status(401).json({ error: '未登录' });
    }

    const assignment = await assignmentService.createAssignment({
      course_id,
      title,
      description,
      type,
      deadline: deadline ? new Date(deadline) : undefined,
      max_score,
      pass_score,
      weight_percentage,
      allow_late_submission,
      late_penalty_percentage,
      enable_plagiarism_check,
      attachment_urls,
      created_by,
    });

    res.status(201).json(assignment);
  } catch (error) {
    console.error('创建作业失败:', error);
    res.status(500).json({ error: '创建作业失败' });
  }
});

// 获取课程作业列表
router.get('/course/:courseId', async (req: Request, res: Response) => {
  try {
    const { courseId } = req.params;
    const assignments = await assignmentService.getAssignmentsByCourse(courseId);

    res.json(assignments);
  } catch (error) {
    console.error('获取作业列表失败:', error);
    res.status(500).json({ error: '获取作业列表失败' });
  }
});

// 提交作业
router.post('/submit', async (req: Request, res: Response) => {
  try {
    const { assignment_id, content, attachment_urls } = req.body;
    const user_id = (req as any).user?.id;

    if (!user_id) {
      return res.status(401).json({ error: '未登录' });
    }

    const submission = await assignmentService.submitAssignment({
      assignment_id,
      user_id,
      content,
      attachment_urls,
    });

    res.status(201).json(submission);
  } catch (error) {
    console.error('提交作业失败:', error);
    res.status(500).json({ error: '提交作业失败' });
  }
});

// 批改作业
router.post('/grade/:submissionId', async (req: Request, res: Response) => {
  try {
    const { submissionId } = req.params;
    const { score, feedback } = req.body;
    const graded_by = (req as any).user?.id;

    if (!graded_by) {
      return res.status(401).json({ error: '未登录' });
    }

    const submission = await assignmentService.gradeSubmission(
      submissionId,
      graded_by,
      score,
      feedback
    );

    res.json(submission);
  } catch (error) {
    console.error('批改作业失败:', error);
    res.status(500).json({ error: '批改作业失败' });
  }
});

// 获取作业提交列表
router.get('/:assignmentId/submissions', async (req: Request, res: Response) => {
  try {
    const { assignmentId } = req.params;
    const submissions = await assignmentService.getSubmissionsByAssignment(assignmentId);

    res.json(submissions);
  } catch (error) {
    console.error('获取提交列表失败:', error);
    res.status(500).json({ error: '获取提交列表失败' });
  }
});

// 获取用户的作业提交
router.get('/user/submissions', async (req: Request, res: Response) => {
  try {
    const user_id = (req as any).user?.id;
    const { courseId } = req.query;

    if (!user_id) {
      return res.status(401).json({ error: '未登录' });
    }

    const submissions = await assignmentService.getUserSubmissions(
      user_id,
      courseId as string
    );

    res.json(submissions);
  } catch (error) {
    console.error('获取用户提交失败:', error);
    res.status(500).json({ error: '获取用户提交失败' });
  }
});

// 获取作业提交详情
router.get('/submission/:submissionId', async (req: Request, res: Response) => {
  try {
    const { submissionId } = req.params;
    const submission = await assignmentService.getSubmissionDetail(submissionId);

    if (!submission) {
      return res.status(404).json({ error: '提交记录不存在' });
    }

    res.json(submission);
  } catch (error) {
    console.error('获取提交详情失败:', error);
    res.status(500).json({ error: '获取提交详情失败' });
  }
});

// 计算课程总评成绩
router.get('/grade/course/:courseId', async (req: Request, res: Response) => {
  try {
    const { courseId } = req.params;
    const user_id = (req as any).user?.id;

    if (!user_id) {
      return res.status(401).json({ error: '未登录' });
    }

    const grade = await assignmentService.calculateCourseGrade(user_id, courseId);

    res.json(grade);
  } catch (error) {
    console.error('计算成绩失败:', error);
    res.status(500).json({ error: '计算成绩失败' });
  }
});

export default router;
