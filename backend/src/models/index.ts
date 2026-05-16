import User from './User';
import Department from './Department';
import CourseCategory from './CourseCategory';
import Course from './Course';
import CourseSection from './CourseSection';
import TrainingPlan from './TrainingPlan';
import Enrollment from './Enrollment';
import LearningRecord from './LearningRecord';
import QuestionBank from './QuestionBank';
import ExamQuestion from './ExamQuestion';
import Exam from './Exam';
import ExamAttempt from './ExamAttempt';
import Certificate from './Certificate';
import CourseDiscussion from './CourseDiscussion';
import DiscussionReply from './DiscussionReply';
import DiscussionLike from './DiscussionLike';
import LiveSession from './LiveSession';
import Assignment from './Assignment';
import AssignmentSubmission from './AssignmentSubmission';
import TrainingEvaluation from './TrainingEvaluation';
import SkillMatrix from './SkillMatrix';
import SkillAssessment from './SkillAssessment';
import LearningPath from './LearningPath';
import UserLearningPath from './UserLearningPath';
import KnowledgeArticle from './KnowledgeArticle';

// 定义模型关联
const setupAssociations = () => {
  // 用户与部门
  User.belongsTo(Department, { foreignKey: 'department_id', as: 'department' });
  Department.hasMany(User, { foreignKey: 'department_id', as: 'users' });
  Department.belongsTo(Department, { foreignKey: 'parent_id', as: 'parent' });
  Department.hasMany(Department, { foreignKey: 'parent_id', as: 'children' });
  Department.belongsTo(User, { foreignKey: 'manager_id', as: 'manager' });

  // 课程与分类
  Course.belongsTo(CourseCategory, { foreignKey: 'category_id', as: 'category' });
  CourseCategory.hasMany(Course, { foreignKey: 'category_id', as: 'courses' });
  CourseCategory.belongsTo(CourseCategory, { foreignKey: 'parent_id', as: 'parent' });
  CourseCategory.hasMany(CourseCategory, { foreignKey: 'parent_id', as: 'children' });
  Course.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

  // 课程与章节
  Course.hasMany(CourseSection, { foreignKey: 'course_id', as: 'sections', onDelete: 'CASCADE' });
  CourseSection.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });

  // 培训计划
  TrainingPlan.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

  // 报名记录
  Enrollment.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
  Enrollment.belongsTo(TrainingPlan, { foreignKey: 'training_plan_id', as: 'trainingPlan' });
  Enrollment.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });
  Enrollment.belongsTo(User, { foreignKey: 'enrolled_by', as: 'enroller' });

  // 学习记录
  LearningRecord.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
  LearningRecord.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });
  LearningRecord.belongsTo(CourseSection, { foreignKey: 'section_id', as: 'section' });

  // 题库相关
  QuestionBank.belongsTo(CourseCategory, { foreignKey: 'category_id', as: 'category' });
  QuestionBank.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
  QuestionBank.hasMany(ExamQuestion, { foreignKey: 'bank_id', as: 'questions', onDelete: 'CASCADE' });
  ExamQuestion.belongsTo(QuestionBank, { foreignKey: 'bank_id', as: 'bank' });
  ExamQuestion.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

  // 考试相关
  Exam.belongsTo(TrainingPlan, { foreignKey: 'training_plan_id', as: 'trainingPlan' });
  Exam.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });
  Exam.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
  ExamAttempt.belongsTo(Exam, { foreignKey: 'exam_id', as: 'exam' });
  ExamAttempt.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
  ExamAttempt.belongsTo(User, { foreignKey: 'graded_by', as: 'grader' });

  // 证书相关
  Certificate.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
  Certificate.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });
  Certificate.belongsTo(TrainingPlan, { foreignKey: 'training_plan_id', as: 'trainingPlan' });
  Certificate.belongsTo(Exam, { foreignKey: 'exam_id', as: 'exam' });
  Certificate.belongsTo(User, { foreignKey: 'issued_by', as: 'issuer' });

  // 课程讨论相关
  CourseDiscussion.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });
  CourseDiscussion.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
  CourseDiscussion.hasMany(DiscussionReply, { foreignKey: 'discussion_id', as: 'replies', onDelete: 'CASCADE' });
  CourseDiscussion.hasMany(DiscussionLike, { foreignKey: 'discussion_id', as: 'likes', onDelete: 'CASCADE' });

  DiscussionReply.belongsTo(CourseDiscussion, { foreignKey: 'discussion_id', as: 'discussion' });
  DiscussionReply.belongsTo(DiscussionReply, { foreignKey: 'parent_id', as: 'parentReply' });
  DiscussionReply.hasMany(DiscussionReply, { foreignKey: 'parent_id', as: 'childReplies', onDelete: 'CASCADE' });
  DiscussionReply.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
  DiscussionReply.hasMany(DiscussionLike, { foreignKey: 'reply_id', as: 'likes', onDelete: 'CASCADE' });

  DiscussionLike.belongsTo(CourseDiscussion, { foreignKey: 'discussion_id', as: 'discussion' });
  DiscussionLike.belongsTo(DiscussionReply, { foreignKey: 'reply_id', as: 'reply' });
  DiscussionLike.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

  // 直播相关
  LiveSession.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });
  LiveSession.belongsTo(CourseSection, { foreignKey: 'section_id', as: 'section' });
  LiveSession.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

  // 作业相关
  Assignment.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });
  Assignment.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
  Assignment.hasMany(AssignmentSubmission, { foreignKey: 'assignment_id', as: 'submissions', onDelete: 'CASCADE' });

  AssignmentSubmission.belongsTo(Assignment, { foreignKey: 'assignment_id', as: 'assignment' });
  AssignmentSubmission.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
  AssignmentSubmission.belongsTo(User, { foreignKey: 'graded_by', as: 'grader' });

  // 培训评估相关
  TrainingEvaluation.belongsTo(TrainingPlan, { foreignKey: 'training_plan_id', as: 'trainingPlan' });
  TrainingEvaluation.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });
  TrainingEvaluation.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
  TrainingEvaluation.belongsTo(User, { foreignKey: 'evaluator_id', as: 'evaluator' });

  // 技能图谱相关
  SkillMatrix.belongsTo(Department, { foreignKey: 'department_id', as: 'department' });
  SkillMatrix.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

  SkillAssessment.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
  SkillAssessment.belongsTo(User, { foreignKey: 'assessed_by', as: 'assessor' });

  // 学习路径相关
  LearningPath.belongsTo(SkillMatrix, { foreignKey: 'target_position_id', as: 'targetPosition' });
  LearningPath.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

  UserLearningPath.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
  UserLearningPath.belongsTo(LearningPath, { foreignKey: 'path_id', as: 'path' });

  // 知识文章相关
  KnowledgeArticle.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });
  KnowledgeArticle.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
};

export {
  User,
  Department,
  CourseCategory,
  Course,
  CourseSection,
  TrainingPlan,
  Enrollment,
  LearningRecord,
  QuestionBank,
  ExamQuestion,
  Exam,
  ExamAttempt,
  Certificate,
  CourseDiscussion,
  DiscussionReply,
  DiscussionLike,
  LiveSession,
  Assignment,
  AssignmentSubmission,
  TrainingEvaluation,
  SkillMatrix,
  SkillAssessment,
  LearningPath,
  UserLearningPath,
  KnowledgeArticle,
  setupAssociations,
};
