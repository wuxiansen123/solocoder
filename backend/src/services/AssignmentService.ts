import Assignment from '../models/Assignment';
import AssignmentSubmission from '../models/AssignmentSubmission';
import User from '../models/User';
import plagiarismService from './PlagiarismService';

class AssignmentService {
  // 创建作业
  async createAssignment(data: {
    course_id: string;
    title: string;
    description: string;
    type: 'document' | 'code' | 'case';
    deadline?: Date;
    max_score?: number;
    pass_score?: number;
    weight_percentage?: number;
    allow_late_submission?: boolean;
    late_penalty_percentage?: number;
    enable_plagiarism_check?: boolean;
    attachment_urls?: string[];
    created_by: string;
  }): Promise<Assignment> {
    const assignment = await Assignment.create({
      ...data,
      max_score: data.max_score || 100,
      pass_score: data.pass_score || 60,
      weight_percentage: data.weight_percentage || 30,
      allow_late_submission: data.allow_late_submission ?? true,
      late_penalty_percentage: data.late_penalty_percentage || 10,
      enable_plagiarism_check: data.enable_plagiarism_check ?? true,
    });

    return assignment;
  }

  // 获取课程作业列表
  async getAssignmentsByCourse(courseId: string): Promise<Assignment[]> {
    return Assignment.findAll({
      where: { course_id: courseId },
      order: [['created_at', 'DESC']],
    });
  }

  // 提交作业
  async submitAssignment(data: {
    assignment_id: string;
    user_id: string;
    content?: string;
    attachment_urls?: string[];
  }): Promise<AssignmentSubmission> {
    const assignment = await Assignment.findByPk(data.assignment_id);
    if (!assignment) {
      throw new Error('作业不存在');
    }

    // 检查是否逾期
    const now = new Date();
    const isLate = assignment.deadline ? now > assignment.deadline : false;

    // 检查是否已提交
    const existingSubmission = await AssignmentSubmission.findOne({
      where: {
        assignment_id: data.assignment_id,
        user_id: data.user_id,
      },
    });

    let submission: AssignmentSubmission;

    if (existingSubmission) {
      // 更新提交
      submission = await existingSubmission.update({
        content: data.content,
        attachment_urls: data.attachment_urls,
        submission_time: now,
        is_late: isLate,
        resubmit_count: existingSubmission.resubmit_count + 1,
        status: 'submitted',
        score: null, // 重新批改
        feedback: null,
        graded_by: null,
        graded_at: null,
      });
    } else {
      // 首次提交
      submission = await AssignmentSubmission.create({
        ...data,
        submission_time: now,
        is_late: isLate,
        status: 'submitted',
      });
    }

    // 抄袭检测
    if (assignment.enable_plagiarism_check && data.content) {
      const plagiarismResult = await plagiarismService.checkPlagiarism(
        data.assignment_id,
        data.user_id,
        data.content
      );

      const fingerprint = plagiarismService.computeSimHash(data.content);

      await submission.update({
        plagiarism_similarity_score: plagiarismResult.similarityScore,
        plagiarism_detected: plagiarismResult.hasPlagiarism,
        plagiarism_details: {
          matched_submissions: plagiarismResult.matchedSubmissions,
        },
        simhash_fingerprint: fingerprint,
      });
    }

    return submission;
  }

  // 批改作业
  async gradeSubmission(
    submissionId: string,
    gradedBy: string,
    score: number,
    feedback?: string
  ): Promise<AssignmentSubmission> {
    const submission = await AssignmentSubmission.findByPk(submissionId);
    if (!submission) {
      throw new Error('提交记录不存在');
    }

    const assignment = await Assignment.findByPk(submission.assignment_id);
    if (!assignment) {
      throw new Error('作业不存在');
    }

    if (score < 0 || score > assignment.max_score) {
      throw new Error(`分数必须在 0-${assignment.max_score} 之间`);
    }

    // 计算逾期扣分
    let finalScore = score;
    if (submission.is_late && assignment.allow_late_submission) {
      const penalty = Math.round(assignment.max_score * (assignment.late_penalty_percentage / 100));
      finalScore = Math.max(0, score - penalty);
    }

    await submission.update({
      score: finalScore,
      feedback,
      graded_by: gradedBy,
      graded_at: new Date(),
      status: 'graded',
    });

    return submission.reload();
  }

  // 获取作业提交列表
  async getSubmissionsByAssignment(assignmentId: string): Promise<AssignmentSubmission[]> {
    return AssignmentSubmission.findAll({
      where: { assignment_id: assignmentId },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email'],
        },
      ],
      order: [['submission_time', 'DESC']],
    });
  }

  // 获取用户的作业提交
  async getUserSubmissions(
    userId: string,
    courseId?: string
  ): Promise<AssignmentSubmission[]> {
    const where: any = { user_id: userId };

    if (courseId) {
      const assignments = await Assignment.findAll({
        where: { course_id: courseId },
        attributes: ['id'],
      });
      where.assignment_id = assignments.map((a) => a.id);
    }

    return AssignmentSubmission.findAll({
      where,
      include: [
        {
          model: Assignment,
          as: 'assignment',
          attributes: ['id', 'title', 'type', 'deadline', 'max_score'],
        },
      ],
      order: [['submission_time', 'DESC']],
    });
  }

  // 获取作业提交详情
  async getSubmissionDetail(submissionId: string): Promise<AssignmentSubmission | null> {
    return AssignmentSubmission.findByPk(submissionId, {
      include: [
        {
          model: Assignment,
          as: 'assignment',
          attributes: ['id', 'title', 'description', 'type', 'deadline', 'max_score', 'pass_score'],
        },
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email'],
        },
        {
          model: User,
          as: 'grader',
          attributes: ['id', 'name'],
        },
      ],
    });
  }

  // 计算课程总评成绩（作业+考试）
  async calculateCourseGrade(userId: string, courseId: string): Promise<any> {
    // 获取作业成绩
    const submissions = await this.getUserSubmissions(userId, courseId);
    const gradedSubmissions = submissions.filter(
      (s) => s.status === 'graded' && s.score !== null
    );

    let homeworkScore = 0;
    if (gradedSubmissions.length > 0) {
      const totalWeight = gradedSubmissions.reduce(
        (sum, s) => sum + ((s.assignment as any)?.weight_percentage || 30),
        0
      );
      const weightedScore = gradedSubmissions.reduce(
        (sum, s) =>
          sum +
          (s.score || 0) * (((s.assignment as any)?.weight_percentage || 30) / totalWeight),
        0
      );
      homeworkScore = Math.round(weightedScore);
    }

    // 这里可以添加考试成绩计算逻辑
    const examScore = 0;

    // 总评成绩 = 作业30% + 考试70%
    const finalGrade = Math.round(homeworkScore * 0.3 + examScore * 0.7);

    return {
      homeworkScore,
      examScore,
      finalGrade,
      submissions: gradedSubmissions.map((s) => ({
        assignment_id: s.assignment_id,
        title: (s.assignment as any)?.title,
        score: s.score,
        max_score: (s.assignment as any)?.max_score,
        is_late: s.is_late,
      })),
    };
  }
}

export default new AssignmentService();
