import cron from 'node-cron';
import { Op } from 'sequelize';
import { TrainingPlan, Enrollment, LearningRecord, Exam, ExamAttempt, User } from '../models';

class CronService {
  private tasks: Map<string, cron.ScheduledTask> = new Map();

  startAllTasks(): void {
    this.scheduleDeadlineReminders();
    this.scheduleExpireTrainings();
    this.scheduleDailyStats();

    console.log('所有定时任务已启动');
  }

  stopAllTasks(): void {
    this.tasks.forEach((task) => task.stop());
    this.tasks.clear();
    console.log('所有定时任务已停止');
  }

  private scheduleDeadlineReminders(): void {
    const task = cron.schedule('0 8 * * *', async () => {
      console.log('执行截止日期提醒任务...');
      try {
        const threeDaysLater = new Date();
        threeDaysLater.setDate(threeDaysLater.getDate() + 3);

        const plans = await TrainingPlan.findAll({
          where: {
            deadline: {
              [Op.lte]: threeDaysLater,
              [Op.gt]: new Date(),
            },
            status: 'active',
          },
        });

        for (const plan of plans) {
          const enrollments = await Enrollment.findAll({
            where: {
              training_plan_id: plan.id,
              status: { [Op.in]: ['enrolled', 'in_progress'] },
            },
            include: [{ model: User, as: 'user' }],
          });

          for (const enrollment of enrollments) {
            console.log(`发送提醒: 用户 ${(enrollment.user as User)?.name}, 培训计划 ${plan.name} 即将截止`);
          }
        }
      } catch (error) {
        console.error('截止日期提醒任务执行失败:', error);
      }
    });

    this.tasks.set('deadline-reminders', task);
  }

  private scheduleExpireTrainings(): void {
    const task = cron.schedule('0 0 * * *', async () => {
      console.log('执行培训过期检查任务...');
      try {
        const now = new Date();

        const plans = await TrainingPlan.findAll({
          where: {
            deadline: {
              [Op.lte]: now,
            },
            status: 'active',
          },
        });

        for (const plan of plans) {
          await Enrollment.update(
            { status: 'expired' },
            {
              where: {
                training_plan_id: plan.id,
                status: { [Op.in]: ['enrolled', 'in_progress'] },
              },
            }
          );

          console.log(`培训计划 ${plan.name} 已截止，标记未完成学员为过期`);
        }
      } catch (error) {
        console.error('培训过期检查任务执行失败:', error);
      }
    });

    this.tasks.set('expire-trainings', task);
  }

  private scheduleDailyStats(): void {
    const task = cron.schedule('0 1 * * *', async () => {
      console.log('执行每日统计任务...');
      try {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0, 0, 0, 0);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const newEnrollments = await Enrollment.count({
          where: {
            enrolled_at: {
              [Op.gte]: yesterday,
              [Op.lt]: today,
            },
          },
        });

        const completedLearnings = await LearningRecord.count({
          where: {
            completed_at: {
              [Op.gte]: yesterday,
              [Op.lt]: today,
            },
            is_completed: true,
          },
        });

        const examAttempts = await ExamAttempt.count({
          where: {
            created_at: {
              [Op.gte]: yesterday,
              [Op.lt]: today,
            },
            is_submitted: true,
          },
        });

        console.log(`每日统计: 新报名 ${newEnrollments}人, 完成学习 ${completedLearnings} 章节, 考试 ${examAttempts} 次`);
      } catch (error) {
        console.error('每日统计任务执行失败:', error);
      }
    });

    this.tasks.set('daily-stats', task);
  }

  runTaskManually(taskName: string): void {
    const task = this.tasks.get(taskName);
    if (task) {
      task.now();
      console.log(`手动执行任务: ${taskName}`);
    } else {
      console.log(`任务不存在: ${taskName}`);
    }
  }
}

export default new CronService();
