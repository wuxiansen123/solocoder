import { Op } from 'sequelize';
import SkillMatrix from '../models/SkillMatrix';
import SkillAssessment from '../models/SkillAssessment';
import LearningPath from '../models/LearningPath';
import UserLearningPath from '../models/UserLearningPath';
import Course from '../models/Course';
import User from '../models/User';

class SkillService {
  // 创建岗位技能矩阵
  async createSkillMatrix(data: {
    job_title: string;
    department?: string;
    description?: string;
    skill_dimensions: Array<{
      name: string;
      required_score: number;
      weight: number;
      description?: string;
    }>;
    created_by: string;
  }): Promise<SkillMatrix> {
    return SkillMatrix.create(data);
  }

  // 获取所有岗位技能矩阵
  async getAllSkillMatrices(): Promise<SkillMatrix[]> {
    return SkillMatrix.findAll({
      order: [['created_at', 'DESC']],
    });
  }

  // 获取岗位技能矩阵详情
  async getSkillMatrixDetail(matrixId: string): Promise<SkillMatrix | null> {
    return SkillMatrix.findByPk(matrixId);
  }

  // 更新技能矩阵
  async updateSkillMatrix(
    matrixId: string,
    data: {
      job_title?: string;
      department?: string;
      description?: string;
      skill_dimensions?: Array<{
        name: string;
        required_score: number;
        weight: number;
        description?: string;
      }>;
    }
  ): Promise<SkillMatrix | null> {
    const matrix = await SkillMatrix.findByPk(matrixId);
    if (!matrix) {
      return null;
    }

    await matrix.update(data);
    return matrix;
  }

  // 删除技能矩阵
  async deleteSkillMatrix(matrixId: string): Promise<void> {
    await SkillMatrix.destroy({
      where: { id: matrixId },
    });
  }

  // 创建技能评估
  async createSkillAssessment(data: {
    user_id: string;
    skill_matrix_id?: string;
    skill_name: string;
    current_score: number;
    target_score?: number;
    assessment_type?: 'self' | 'manager' | 'peer';
    assessed_by?: string;
    evidence?: string;
  }): Promise<SkillAssessment> {
    return SkillAssessment.create(data);
  }

  // 获取用户技能评估
  async getUserSkillAssessments(
    userId: string,
    matrixId?: string
  ): Promise<SkillAssessment[]> {
    const where: any = { user_id: userId };
    if (matrixId) {
      where.skill_matrix_id = matrixId;
    }

    return SkillAssessment.findAll({
      where,
      include: [
        {
          model: User,
          as: 'assessor',
          attributes: ['id', 'name'],
        },
      ],
      order: [['assessment_date', 'DESC']],
    });
  }

  // 技能差距分析
  async getSkillGapAnalysis(userId: string, matrixId: string): Promise<any> {
    const matrix = await SkillMatrix.findByPk(matrixId);
    if (!matrix) {
      throw new Error('技能矩阵不存在');
    }

    const assessments = await this.getUserSkillAssessments(userId, matrixId);

    const skillDimensions = matrix.skill_dimensions || [];
    const assessmentMap = new Map(
      assessments.map((a) => [a.skill_name, a.current_score])
    );

    const gapAnalysis = skillDimensions.map((dim: any) => {
      const currentScore = assessmentMap.get(dim.name) || 0;
      const gap = dim.required_score - currentScore;
      const gapPercentage = dim.required_score > 0 ? (gap / dim.required_score) * 100 : 0;

      return {
        skill_name: dim.name,
        required_score: dim.required_score,
        current_score: currentScore,
        gap: gap,
        gap_percentage: gapPercentage,
        weight: dim.weight,
        is_met: currentScore >= dim.required_score,
      };
    });

    // 计算总体得分
    const totalWeight = skillDimensions.reduce((sum: number, dim: any) => sum + dim.weight, 0);
    const weightedCurrentScore = gapAnalysis.reduce(
      (sum: number, item: any) => sum + item.current_score * (item.weight / totalWeight), 0
    );
    const weightedRequiredScore = gapAnalysis.reduce(
      (sum: number, item: any) => sum + item.required_score * (item.weight / totalWeight), 0
    );

    return {
      job_title: matrix.job_title,
      department: matrix.department,
      skill_gaps: gapAnalysis,
      overall_current_score: weightedCurrentScore,
      overall_required_score: weightedRequiredScore,
      overall_gap: weightedRequiredScore - weightedCurrentScore,
      skills_met_count: gapAnalysis.filter((item: any) => item.is_met).length,
      total_skills: skillDimensions.length,
    };
  }

  // 推荐学习路径
  async recommendLearningPath(userId: string, matrixId: string): Promise<any> {
    const gapAnalysis = await this.getSkillGapAnalysis(userId, matrixId);

    // 找出差距最大的技能
    const gapsToImprove = gapAnalysis.skill_gaps
      .filter((item: any) => !item.is_met)
      .sort((a: any, b: any) => b.gap - a.gap);

    // 查找相关课程
    const recommendedCourses: any[] = [];

    for (const gap of gapsToImprove) {
      const courses = await Course.findAll({
        where: {
          title: { [Op.iLike]: `%${gap.skill_name}%` },
          status: 'published',
        },
        limit: 3,
      });

      if (courses.length > 0) {
        recommendedCourses.push({
          skill_name: gap.skill_name,
          gap: gap.gap,
          recommended_courses: courses.map((c) => ({
            id: c.id,
            title: c.title,
            description: c.description,
          })),
        }));
      }
    }

    return {
      gap_analysis: gapAnalysis,
      recommendations: recommendedCourses,
    };
  }

  // 创建学习路径
  async createLearningPath(data: {
    name: string;
    description?: string;
    skill_matrix_id?: string;
    target_skill?: string;
    courses: Array<{
      course_id: string;
      order_index: number;
      is_required?: boolean;
    }>;
    created_by: string;
  }): Promise<LearningPath> {
    return LearningPath.create(data);
  }

  // 获取所有学习路径
  async getAllLearningPaths(): Promise<LearningPath[]> {
    return LearningPath.findAll({
      include: [
        {
          model: SkillMatrix,
          as: 'skillMatrix',
          attributes: ['id', 'job_title'],
        },
      ],
      order: [['created_at', 'DESC']],
    });
  }

  // 用户开始学习路径
  async startLearningPath(userId: string, pathId: string): Promise<UserLearningPath> {
    const existing = await UserLearningPath.findOne({
      where: { user_id: userId, learning_path_id: pathId },
    });

    if (existing) {
      return existing;
    }

    return UserLearningPath.create({
      user_id: userId,
      learning_path_id: pathId,
      progress: 0,
      status: 'in_progress',
    });
  }

  // 获取用户学习路径进度
  async getUserLearningPaths(userId: string): Promise<any[]> {
    const userPaths = await UserLearningPath.findAll({
      where: { user_id: userId },
      include: [
        {
          model: LearningPath,
          as: 'learningPath',
          include: [
            {
              model: SkillMatrix,
              as: 'skillMatrix',
              attributes: ['id', 'job_title'],
            },
          ],
        },
      ],
      order: [['start_date', 'DESC']],
    });

    return userPaths;
  }

  // 更新学习路径进度
  async updateLearningPathProgress(
    userId: string,
    pathId: string,
    courseId: string,
    completed: boolean
  ): Promise<UserLearningPath | null> {
    const userPath = await UserLearningPath.findOne({
      where: { user_id: userId, learning_path_id: pathId },
    });

    if (!userPath) {
      return null;
    }

    // 这里可以根据完成的课程更新进度
    // 假设有5门课程，每完成一门进度增加20%
    const learningPath = await LearningPath.findByPk(pathId);
    const totalCourses = learningPath?.courses?.length || 1;
    const progressPerCourse = 100 / totalCourses;

    let newProgress = userPath.progress;
    if (completed) {
      newProgress = Math.min(100, newProgress + progressPerCourse);
    }

    let newStatus = userPath.status;
    if (newProgress >= 100) {
      newStatus = 'completed';
    }

    await userPath.update({
      progress: newProgress,
      status: newStatus,
      completion_date: newStatus === 'completed' ? new Date() : null,
    });

    return userPath;
  }

  // 获取技能成长曲线
  async getSkillGrowthCurve(userId: string, skillName?: string): Promise<any> {
    const where: any = { user_id: userId };
    if (skillName) {
      where.skill_name = skillName;
    }

    const assessments = await SkillAssessment.findAll({
      where,
      order: [['assessment_date', 'ASC']],
    });

    // 按技能分组
    const bySkill: Record<string, any[]> = {};
    for (const assessment of assessments) {
      if (!bySkill[assessment.skill_name]) {
        bySkill[assessment.skill_name] = [];
      }
      bySkill[assessment.skill_name].push({
        date: assessment.assessment_date,
        score: assessment.current_score,
      });
    }

    return {
      user_id: userId,
      skill_growth: Object.entries(bySkill).map(([skill, data]) => ({
        skill_name: skill,
        history: data,
      })),
    };
  }
}

export default new SkillService();
