import { Router, Request, Response } from 'express';
import evaluationService from '../services/EvaluationService';

const router = Router();

// 创建培训评估
router.post('/', async (req: Request, res: Response) => {
  try {
    const {
      training_plan_id,
      course_id,
      user_id,
      evaluator_id,
      evaluation_type,
      dimension_scores,
      overall_score,
      comments,
    } = req.body;

    const created_by = (req as any).user?.id;

    const evaluation = await evaluationService.createEvaluation({
      training_plan_id,
      course_id,
      user_id: user_id || created_by,
      evaluator_id: evaluator_id || created_by,
      evaluation_type,
      dimension_scores,
      overall_score,
      comments,
    });

    res.status(201).json(evaluation);
  } catch (error) {
    console.error('创建评估失败:', error);
    res.status(500).json({ error: '创建评估失败' });
  }
});

// 获取用户的评估记录
router.get('/user/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { type } = req.query;

    const evaluations = await evaluationService.getUserEvaluations(
      userId,
      type as string
    );

    res.json(evaluations);
  } catch (error) {
    console.error('获取评估记录失败:', error);
    res.status(500).json({ error: '获取评估记录失败' });
  }
});

// 获取培训前后对比数据
router.get('/comparison/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { courseId } = req.query;

    const comparison = await evaluationService.getPrePostComparison(
      userId,
      courseId as string
    );

    res.json(comparison);
  } catch (error) {
    console.error('获取对比数据失败:', error);
    res.status(500).json({ error: '获取对比数据失败' });
  }
});

// 获取聚合分析
router.get('/analysis/aggregated', async (req: Request, res: Response) => {
  try {
    const { dimension, departmentId } = req.query;

    const analysis = await evaluationService.getAggregatedAnalysis(
      dimension as string,
      departmentId as string
    );

    res.json(analysis);
  } catch (error) {
    console.error('获取聚合分析失败:', error);
    res.status(500).json({ error: '获取聚合分析失败' });
  }
});

// 获取培训报告
router.get('/report/course/:courseId', async (req: Request, res: Response) => {
  try {
    const { courseId } = req.params;

    const report = await evaluationService.getTrainingReport(courseId);

    res.json(report);
  } catch (error) {
    console.error('获取培训报告失败:', error);
    res.status(500).json({ error: '获取培训报告失败' });
  }
});

// 获取评估详情
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const evaluation = await evaluationService.getEvaluationDetail(id);

    if (!evaluation) {
      return res.status(404).json({ error: '评估不存在' });
    }

    res.json(evaluation);
  } catch (error) {
    console.error('获取评估详情失败:', error);
    res.status(500).json({ error: '获取评估详情失败' });
  }
});

// 更新评估
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { dimension_scores, overall_score, comments } = req.body;

    const evaluation = await evaluationService.updateEvaluation(id, {
      dimension_scores,
      overall_score,
      comments,
    });

    if (!evaluation) {
      return res.status(404).json({ error: '评估不存在' });
    }

    res.json(evaluation);
  } catch (error) {
    console.error('更新评估失败:', error);
    res.status(500).json({ error: '更新评估失败' });
  }
});

// 删除评估
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await evaluationService.deleteEvaluation(id);

    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('删除评估失败:', error);
    res.status(500).json({ error: '删除评估失败' });
  }
});

export default router;
