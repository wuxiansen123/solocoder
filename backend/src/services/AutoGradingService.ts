import { ExamAttempt, ExamQuestion } from '../models';

export interface QuestionAnswer {
  questionId: string;
  answer: any;
  type: string;
}

export interface GradingResult {
  score: number;
  totalScore: number;
  isPassed: boolean;
  details: {
    questionId: string;
    isCorrect: boolean;
    score: number;
    maxScore: number;
    explanation?: string;
  }[];
}

class AutoGradingService {
  private compareAnswers(questionType: string, userAnswer: any, correctAnswer: any): boolean {
    switch (questionType) {
      case 'single_choice':
        return userAnswer === correctAnswer;

      case 'multiple_choice':
        if (!Array.isArray(userAnswer) || !Array.isArray(correctAnswer)) {
          return false;
        }
        const sortedUserAnswer = [...userAnswer].sort();
        const sortedCorrectAnswer = [...correctAnswer].sort();
        return (
          sortedUserAnswer.length === sortedCorrectAnswer.length &&
          sortedUserAnswer.every((val, idx) => val === sortedCorrectAnswer[idx])
        );

      case 'judgment':
        return Boolean(userAnswer) === Boolean(correctAnswer);

      case 'short_answer':
        return false;

      default:
        return false;
    }
  }

  private isAutoGradable(questionType: string): boolean {
    return ['single_choice', 'multiple_choice', 'judgment'].includes(questionType);
  }

  async gradeAttempt(attemptId: string, passingScore: number): Promise<GradingResult> {
    const attempt = await ExamAttempt.findByPk(attemptId);
    if (!attempt) {
      throw new Error('考试记录不存在');
    }

    if (!attempt.answers) {
      throw new Error('未找到答题记录');
    }

    const questions = attempt.questions as any[];
    const answers = attempt.answers as Record<string, any>;

    let totalScore = 0;
    let earnedScore = 0;
    const details: GradingResult['details'] = [];

    for (const question of questions) {
      const questionId = question.id;
      const userAnswer = answers[questionId];
      const maxScore = question.score || 0;

      totalScore += maxScore;

      if (this.isAutoGradable(question.type)) {
        const isCorrect = this.compareAnswers(question.type, userAnswer, question.answer);
        const score = isCorrect ? maxScore : 0;
        earnedScore += score;

        details.push({
          questionId,
          isCorrect,
          score,
          maxScore,
          explanation: question.explanation,
        });
      } else {
        details.push({
          questionId,
          isCorrect: false,
          score: 0,
          maxScore,
          explanation: '简答题需要手动评分',
        });
      }
    }

    const isPassed = earnedScore >= passingScore;

    await attempt.update({
      score: earnedScore,
      is_passed: isPassed,
      graded_at: new Date(),
    });

    return {
      score: earnedScore,
      totalScore,
      isPassed,
      details,
    };
  }

  async gradeShortAnswer(
    attemptId: string,
    questionId: string,
    score: number,
    graderId: string
  ): Promise<void> {
    const attempt = await ExamAttempt.findByPk(attemptId);
    if (!attempt) {
      throw new Error('考试记录不存在');
    }

    const questions = attempt.questions as any[];
    const question = questions.find((q) => q.id === questionId);

    if (!question) {
      throw new Error('问题不存在');
    }

    if (question.type !== 'short_answer') {
      throw new Error('只能对简答题进行手动评分');
    }

    if (score < 0 || score > question.score) {
      throw new Error(`分数必须在0到${question.score}之间`);
    }

    const currentScore = attempt.score || 0;
    const newScore = currentScore + score;

    const exam = await Exam.findByPk(attempt.exam_id);
    const isPassed = newScore >= (exam?.passing_score || 60);

    await attempt.update({
      score: newScore,
      is_passed: isPassed,
      graded_at: new Date(),
      graded_by: graderId,
    });
  }

  async selectQuestions(
    bankId: string,
    selectionRules: {
      counts: Record<string, number>;
      difficulty?: Record<string, number>;
    }
  ): Promise<any[]> {
    const { counts, difficulty } = selectionRules;
    const selectedQuestions: any[] = [];

    for (const [type, count] of Object.entries(counts)) {
      if (count <= 0) continue;

      let query = ExamQuestion.findAll({
        where: {
          bank_id: bankId,
          type,
        },
        order: [['created_at', 'DESC']],
        raw: true,
      });

      const questions = await query;
      const shuffled = questions.sort(() => Math.random() - 0.5);
      selectedQuestions.push(...shuffled.slice(0, count));
    }

    return selectedQuestions.map((q) => ({
      id: q.id,
      type: q.type,
      difficulty: q.difficulty,
      content: q.content,
      score: q.score,
      answer: q.answer,
      explanation: q.explanation,
    }));
  }
}

export default new AutoGradingService();
