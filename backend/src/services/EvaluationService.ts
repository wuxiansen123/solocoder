import { Op } from 'sequelize';
import TrainingEvaluation from '../models/TrainingEvaluation';
import User from '../models/User';
import Course from '../models/Course';

class EvaluationService {
  // 创建培训评估
  async createEvaluation(data: {
    training_plan_id?: string;
    course_id?: string;
    user_id: string;
    evaluator_id?: string;
    evaluation_type: 'self' | 'pre' | 'post' | 'manager';
    dimension_scores: Array<{ dimension: string; score: number; comment?: string }>;
    overall_score?: number;
    comments?: string;
  }): Promise<TrainingEvaluation> {
    // 计算总分
    const totalScore = data.dimension_scores.reduce((sum, d) => sum + d.score, 0);
    const avgScore = totalScore / data.dimension_scores.length;

    const evaluation = await TrainingEvaluation.create({
      ...data,
      overall_score: data.overall_score || avgScore,
    });

    return evaluation;
  }

  // 获取用户的评估记录
  async getUserEvaluations(
    userId: string,
    evaluationType?: string
  ): Promise<TrainingEvaluation[]> {
    const where: any = { user_id: userId };
    if (evaluationType) {
      where.evaluation_type = evaluationType;
    }

    return TrainingEvaluation.findAll({
      where,
      include: [
        {
          model: Course,
          as: 'course',
          attributes: ['id', 'title'],
        },
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name'],
        },
        {
          model: User,
          as: 'evaluator',
          attributes: ['id', 'name'],
        },
      ],
      order: [['created_at', 'DESC']],
    });
  }

  // 获取培训前后对比数据
  async getPrePostComparison(
    userId: string,
    courseId?: string
  ): Promise<any> {
    const where: any = {
      user_id: userId,
      evaluation_type: { [Op.in]: ['pre', 'post'] },
    };

    if (courseId) {
      where.course_id = courseId;
    }

    const evaluations = await TrainingEvaluation.findAll({
      where,
      order: [['created_at', 'ASC']],
    });

    const preEval = evaluations.find((e) => e.evaluation_type === 'pre');
    const postEval = evaluations.find((e) => e.evaluation_type === 'post');

    const dimensions: string[] = [];
    const preScores: number[] = [];
    const postScores: number[] = [];

    if (preEval && preEval.dimension_scores) {
      for (const dim of preEval.dimension_scores) {
        dimensions.push(dim.dimension);
        preScores.push(dim.score);
      }
    }

    if (postEval && postEval.dimension_scores) {
      for (let i = 0; i < postEval.dimension_scores.length; i++) {
        const dim = postEval.dimension_scores[i];
        if (i < preScores.length) {
          postScores.push(dim.score);
        } else {
          dimensions.push(dim.dimension);
          preScores.push(0);
          postScores.push(dim.score);
        }
      }
    }

    return {
      dimensions,
      pre_scores: preScores,
      post_scores: postScores,
      improvement: postScores.map((post, i) => post - preScores[i]),
      pre_overall: preEval?.overall_score || 0,
      post_overall: postEval?.overall_score || 0,
      overall_improvement: (postEval?.overall_score || 0) - (preEval?.overall_score || 0),
    };
  }

  // 按部门/岗位聚合分析
  async getAggregatedAnalysis(
    dimension?: string,
    departmentId?: string
  ): Promise<any> {
    const where: any = {
      evaluation_type: 'post',
    };

    const evaluations = await TrainingEvaluation.findAll({
      where,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'department_id'],
          include: [
            {
              model: require('../models/Department').default,
              as: 'department',
              attributes: ['id', 'name'],
            },
          ],
        },
      ],
    });

    // 按部门分组
    const byDepartment: Record<string, any> = {};

    for (const eval of evaluations) {
      const dept = (eval.user as any)?.department;
      const deptId = dept?.id || 'unknown';
      const deptName = dept?.name || '未分配';

      if (!byDepartment[deptId]) {
        byDepartment[deptId] = {
          department_id: deptId,
          department_name: deptName,
          count: 0,
          avg_score: 0,
          dimensions: {},
        };
      }

      byDepartment[deptId].count++;
      byDepartment[deptId].avg_score += eval.overall_score || 0;

      if (eval.dimension_scores) {
        for (const dim of eval.dimension_scores) {
          if (!byDepartment[deptId].dimensions[dim.dimension]) {
            byDepartment[deptId].dimensions[dim.dimension] = {
              total: 0,
              count: 0,
            };
          }
          byDepartment[deptId].dimensions[dim.dimension].total += dim.score;
          byDepartment[deptId].dimensions[dim.dimension].count++;
        }
      }
    }

    // 计算平均值
    for (const deptId of Object.keys(byDepartment)) {
      byDepartment[deptId].avg_score =
        byDepartment[deptId].avg_score / byDepartment[deptId].count;

      for (const dimName of Object.keys(byDepartment[deptId].dimensions)) {
        byDepartment[deptId].dimensions[dimName].avg =
          byDepartment[deptId].dimensions[dimName].total /
          byDepartment[deptId].dimensions[dimName].count;
      }
    }

    return {
      by_department: Object.values(byDepartment),
      total_evaluations: evaluations.length,
    };
  }

  // 获取培训效果评估报告
  async getTrainingReport(courseId: string): Promise<any> {
    const evaluations = await TrainingEvaluation.findAll({
      where: {
        course_id: courseId,
        evaluation_type: { [Op.in]: ['pre', 'post'] },
      },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name'],
        },
      ],
    });

    const preEvals = evaluations.filter((e) => e.evaluation_type === 'pre');
    const postEvals = evaluations.filter((e) => e.evaluation_type === 'post');

    const preAvg =
      preEvals.length > 0
        ? preEvals.reduce((sum, e) => sum + (e.overall_score || 0), 0) /
          preEvals.length
        : 0;

    const postAvg =
      postEvals.length > 0
        ? postEvals.reduce((sum, e) => sum + (e.overall_score || 0), 0) /
          postEvals.length
        : 0;

    return {
      course_id: courseId,
      total_participants: postEvals.length,
      pre_training_avg: preAvg,
      post_training_avg: postAvg,
      improvement_rate: preAvg > 0 ? ((postAvg - preAvg) / preAvg) * 100 : 0,
      evaluations: postEvals,
    };
  }

  // 获取评估详情
  async getEvaluationDetail(evaluationId: string): Promise<TrainingEvaluation | null> {
    return TrainingEvaluation.findByPk(evaluationId, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email'],
        },
        {
          model: User,
          as: 'evaluator',
          attributes: ['id', 'name'],
        },
        {
          model: Course,
          as: 'course',
          attributes: ['id', 'title'],
        },
      ],
    });
  }

  // 更新评估
  async updateEvaluation(
    evaluationId: string,
    data: {
      dimension_scores?: Array<{ dimension: string; score: number; comment?: string }>;
      overall_score?: number;
      comments?: string;
    }
  ): Promise<TrainingEvaluation | null> {
    const evaluation = await TrainingEvaluation.findByPk(evaluationId);
    if (!evaluation) {
      return null;
    }

    let newOverallScore = data.overall_score;
    if (data.dimension_scores && !data.overall_score) {
      const totalScore = data.dimension_scores.reduce((sum, d) => sum + d.score, 0);
      newOverallScore = totalScore / data.dimension_scores.length;
    }

    await evaluation.update({
      ...data,
      overall_score: newOverallScore,
    });

    return evaluation;
  }

  // 删除评估
  async deleteEvaluation(evaluationId: string): Promise<void> {
    await TrainingEvaluation.destroy({
      where: { id: evaluationId },
    });
  }
}

export default new EvaluationService();
