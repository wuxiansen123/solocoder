import { Op } from 'sequelize';
import CourseDiscussion from '../models/CourseDiscussion';
import DiscussionReply from '../models/DiscussionReply';
import DiscussionLike from '../models/DiscussionLike';
import KnowledgeArticle from '../models/KnowledgeArticle';
import User from '../models/User';
import Course from '../models/Course';

class DiscussionService {
  // 创建讨论
  async createDiscussion(data: {
    course_id: string;
    title: string;
    content: string;
    created_by: string;
    tags?: string[];
    mentioned_instructors?: string[];
  }): Promise<CourseDiscussion> {
    const discussion = await CourseDiscussion.create({
      ...data,
      last_reply_at: new Date(),
    });

    // 同步到知识库全文搜索
    await KnowledgeArticle.create({
      course_id: data.course_id,
      title: data.title,
      content: data.content,
      article_type: 'discussion',
      source_id: discussion.id,
      created_by: data.created_by,
    });

    return discussion;
  }

  // 获取课程讨论列表
  async getDiscussionsByCourse(
    courseId: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ rows: CourseDiscussion[]; count: number }> {
    const offset = (page - 1) * pageSize;

    return CourseDiscussion.findAndCountAll({
      where: { course_id: courseId },
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'avatar'],
        },
      ],
      order: [
        ['is_pinned', 'DESC'],
        ['is_essence', 'DESC'],
        ['last_reply_at', 'DESC'],
      ],
      limit: pageSize,
      offset,
    });
  }

  // 获取讨论详情
  async getDiscussionDetail(discussionId: string): Promise<CourseDiscussion | null> {
    const discussion = await CourseDiscussion.findByPk(discussionId, {
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'avatar'],
        },
        {
          model: Course,
          as: 'course',
          attributes: ['id', 'title'],
        },
      ],
    });

    if (discussion) {
      // 增加浏览数
      await discussion.increment('view_count');
    }

    return discussion;
  }

  // 获取讨论回复列表
  async getReplies(discussionId: string): Promise<DiscussionReply[]> {
    return DiscussionReply.findAll({
      where: { discussion_id: discussionId },
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'avatar'],
        },
      ],
      order: [['created_at', 'ASC']],
    });
  }

  // 回复讨论
  async replyDiscussion(data: {
    discussion_id: string;
    content: string;
    created_by: string;
    parent_id?: string;
    mentioned_users?: string[];
  }): Promise<DiscussionReply> {
    const reply = await DiscussionReply.create(data);

    // 更新讨论的最后回复时间和回复数
    await CourseDiscussion.increment('reply_count', {
      where: { id: data.discussion_id },
    });

    await CourseDiscussion.update(
      { last_reply_at: new Date() },
      { where: { id: data.discussion_id } }
    );

    return reply;
  }

  // 点赞讨论
  async likeDiscussion(discussionId: string, userId: string): Promise<void> {
    const existingLike = await DiscussionLike.findOne({
      where: { discussion_id: discussionId, user_id: userId },
    });

    if (existingLike) {
      // 取消点赞
      await existingLike.destroy();
      await CourseDiscussion.decrement('like_count', {
        where: { id: discussionId },
      });
    } else {
      // 点赞
      await DiscussionLike.create({
        discussion_id: discussionId,
        user_id: userId,
      });
      await CourseDiscussion.increment('like_count', {
        where: { id: discussionId },
      });
    }
  }

  // 设置置顶/精华
  async setDiscussionFlag(
    discussionId: string,
    flag: 'pinned' | 'essence',
    value: boolean
  ): Promise<void> {
    const updateData: any = {};
    if (flag === 'pinned') {
      updateData.is_pinned = value;
    } else if (flag === 'essence') {
      updateData.is_essence = value;
    }

    await CourseDiscussion.update(updateData, {
      where: { id: discussionId },
    });
  }

  // 删除讨论
  async deleteDiscussion(discussionId: string): Promise<void> {
    await CourseDiscussion.destroy({
      where: { id: discussionId },
    });

    // 同步删除知识库索引
    await KnowledgeArticle.destroy({
      where: { source_id: discussionId, article_type: 'discussion' },
    });
  }

  // 更新讨论时同步知识库
  async updateDiscussion(
    discussionId: string,
    data: { title?: string; content?: string; tags?: string[] }
  ): Promise<CourseDiscussion | null> {
    const discussion = await CourseDiscussion.findByPk(discussionId);
    if (!discussion) {
      return null;
    }

    await discussion.update(data);

    // 更新知识库索引
    if (data.title || data.content) {
      await KnowledgeArticle.update(
        {
          title: data.title || discussion.title,
          content: data.content || discussion.content,
        },
        {
          where: { source_id: discussionId, article_type: 'discussion' },
        }
      );
    }

    return discussion;
  }

  // 全文搜索
  async search(
    keyword: string,
    courseId?: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<any> {
    const offset = (page - 1) * pageSize;

    const where: any = {
      [Op.or]: [
        { title: { [Op.iLike]: `%${keyword}%` } },
        { content: { [Op.iLike]: `%${keyword}%` } },
      ],
    };

    if (courseId) {
      where.course_id = courseId;
    }

    const { rows, count } = await KnowledgeArticle.findAndCountAll({
      where,
      include: [
        {
          model: Course,
          as: 'course',
          attributes: ['id', 'title'],
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'avatar'],
        },
      ],
      order: [['created_at', 'DESC']],
      limit: pageSize,
      offset,
    });

    return {
      results: rows,
      total: count,
      page,
      pageSize,
    };
  }

  // 获取热门讨论
  async getHotDiscussions(limit: number = 10): Promise<CourseDiscussion[]> {
    return CourseDiscussion.findAll({
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'avatar'],
        },
        {
          model: Course,
          as: 'course',
          attributes: ['id', 'title'],
        },
      ],
      order: [
        ['like_count', 'DESC'],
        ['view_count', 'DESC'],
        ['reply_count', 'DESC'],
      ],
      limit,
    });
  }
}

export default new DiscussionService();
