import { Router, Request, Response } from 'express';
import skillService from '../services/SkillService';

const router = Router();

// 技能矩阵路由
router.post('/matrix', async (req: Request, res: Response) => {
  try {
    const { job_title, department, description, skill_dimensions } = req.body;
    const created_by = (req as any).user?.id;

    if (!created_by) {
      return res.status(401).json({ error: '未登录' });
    }

    const matrix = await skillService.createSkillMatrix({
      job_title,
      department,
      description,
      skill_dimensions,
      created_by,
    });

    res.status(201).json(matrix);
  } catch (error) {
    console.error('创建技能矩阵失败:', error);
    res.status(500).json({ error: '创建技能矩阵失败' });
  }
});

router.get('/matrix', async (req: Request, res: Response) => {
  try {
    const matrices = await skillService.getAllSkillMatrices();
    res.json(matrices);
  } catch (error) {
    console.error('获取技能矩阵失败:', error);
    res.status(500).json({ error: '获取技能矩阵失败' });
  }
});

router.get('/matrix/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const matrix = await skillService.getSkillMatrixDetail(id);

    if (!matrix) {
      return res.status(404).json({ error: '技能矩阵不存在' });
    }

    res.json(matrix);
  } catch (error) {
    console.error('获取技能矩阵详情失败:', error);
    res.status(500).json({ error: '获取技能矩阵详情失败' });
  }
});

router.put('/matrix/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { job_title, department, description, skill_dimensions } = req.body;

    const matrix = await skillService.updateSkillMatrix(id, {
      job_title,
      department,
      description,
      skill_dimensions,
    });

    if (!matrix) {
      return res.status(404).json({ error: '技能矩阵不存在' });
    }

    res.json(matrix);
  } catch (error) {
    console.error('更新技能矩阵失败:', error);
    res.status(500).json({ error: '更新技能矩阵失败' });
  }
});

router.delete('/matrix/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await skillService.deleteSkillMatrix(id);
    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('删除技能矩阵失败:', error);
    res.status(500).json({ error: '删除技能矩阵失败' });
  }
});

// 技能评估路由
router.post('/assessment', async (req: Request, res: Response) => {
  try {
    const {
      user_id,
      skill_matrix_id,
      skill_name,
      current_score,
      target_score,
      assessment_type,
      assessed_by,
      evidence,
    } = req.body;

    const currentUser = (req as any).user?.id;

    const assessment = await skillService.createSkillAssessment({
      user_id: user_id || currentUser,
      skill_matrix_id,
      skill_name,
      current_score,
      target_score,
      assessment_type,
      assessed_by: assessed_by || currentUser,
      evidence,
    });

    res.status(201).json(assessment);
  } catch (error) {
    console.error('创建技能评估失败:', error);
    res.status(500).json({ error: '创建技能评估失败' });
  }
});

router.get('/assessment/user/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { matrixId } = req.query;

    const assessments = await skillService.getUserSkillAssessments(
      userId,
      matrixId as string
    );

    res.json(assessments);
  } catch (error) {
    console.error('获取用户技能评估失败:', error);
    res.status(500).json({ error: '获取用户技能评估失败' });
  }
});

// 技能差距分析
router.get('/gap/:userId/:matrixId', async (req: Request, res: Response) => {
  try {
    const { userId, matrixId } = req.params;

    const analysis = await skillService.getSkillGapAnalysis(userId, matrixId);

    res.json(analysis);
  } catch (error) {
    console.error('技能差距分析失败:', error);
    res.status(500).json({ error: '技能差距分析失败' });
  }
});

// 学习路径推荐
router.get('/recommend/:userId/:matrixId', async (req: Request, res: Response) => {
  try {
    const { userId, matrixId } = req.params;

    const recommendations = await skillService.recommendLearningPath(userId, matrixId);

    res.json(recommendations);
  } catch (error) {
    console.error('推荐学习路径失败:', error);
    res.status(500).json({ error: '推荐学习路径失败' });
  }
});

// 学习路径路由
router.post('/learning-path', async (req: Request, res: Response) => {
  try {
    const { name, description, skill_matrix_id, target_skill, courses } = req.body;
    const created_by = (req as any).user?.id;

    if (!created_by) {
      return res.status(401).json({ error: '未登录' });
    }

    const learningPath = await skillService.createLearningPath({
      name,
      description,
      skill_matrix_id,
      target_skill,
      courses,
      created_by,
    });

    res.status(201).json(learningPath);
  } catch (error) {
    console.error('创建学习路径失败:', error);
    res.status(500).json({ error: '创建学习路径失败' });
  }
});

router.get('/learning-path', async (req: Request, res: Response) => {
  try {
    const paths = await skillService.getAllLearningPaths();
    res.json(paths);
  } catch (error) {
    console.error('获取学习路径失败:', error);
    res.status(500).json({ error: '获取学习路径失败' });
  }
});

// 用户学习路径
router.post('/learning-path/start/:pathId', async (req: Request, res: Response) => {
  try {
    const { pathId } = req.params;
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: '未登录' });
    }

    const userPath = await skillService.startLearningPath(userId, pathId);

    res.status(201).json(userPath);
  } catch (error) {
    console.error('开始学习路径失败:', error);
    res.status(500).json({ error: '开始学习路径失败' });
  }
});

router.get('/learning-path/user/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;

    const userPaths = await skillService.getUserLearningPaths(userId);

    res.json(userPaths);
  } catch (error) {
    console.error('获取用户学习路径失败:', error);
    res.status(500).json({ error: '获取用户学习路径失败' });
  }
});

router.put('/learning-path/progress/:pathId', async (req: Request, res: Response) => {
  try {
    const { pathId } = req.params;
    const { courseId, completed } = req.body;
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ error: '未登录' });
    }

    const userPath = await skillService.updateLearningPathProgress(
      userId,
      pathId,
      courseId,
      completed
    );

    if (!userPath) {
      return res.status(404).json({ error: '学习路径不存在' });
    }

    res.json(userPath);
  } catch (error) {
    console.error('更新学习路径进度失败:', error);
    res.status(500).json({ error: '更新学习路径进度失败' });
  }
});

// 技能成长曲线
router.get('/growth/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { skillName } = req.query;

    const growthCurve = await skillService.getSkillGrowthCurve(
      userId,
      skillName as string
    );

    res.json(growthCurve);
  } catch (error) {
    console.error('获取技能成长曲线失败:', error);
    res.status(500).json({ error: '获取技能成长曲线失败' });
  }
});

export default router;
