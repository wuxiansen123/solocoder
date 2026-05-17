import { Request, Response } from 'express';
import { User } from '../models';
import { Logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export const identifyUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { user_id, anonymous_id, properties = {}, tags = [] } = req.body;

    if (!user_id && !anonymous_id) {
      res.status(400).json({ error: 'user_id 和 anonymous_id 不能同时为空' });
      return;
    }

    let user: any = null;

    if (user_id) {
      user = await User.findOne({
        where: sequelize.literal(`user_ids @> ARRAY['${user_id}']::text[]`),
      });
    }

    if (!user && anonymous_id) {
      user = await User.findOne({
        where: sequelize.literal(`anonymous_ids @> ARRAY['${anonymous_id}']::text[]`),
      });
    }

    if (!user) {
      const unifiedUserId = uuidv4();
      user = await User.create({
        unified_user_id: unifiedUserId,
        anonymous_ids: anonymous_id ? [anonymous_id] : [],
        user_ids: user_id ? [user_id] : [],
        properties,
        tags,
      });
    } else {
      const updateData: any = {};

      if (anonymous_id && !user.anonymous_ids.includes(anonymous_id)) {
        updateData.anonymous_ids = [...user.anonymous_ids, anonymous_id];
      }

      if (user_id && !user.user_ids.includes(user_id)) {
        updateData.user_ids = [...user.user_ids, user_id];
      }

      if (Object.keys(properties).length > 0) {
        updateData.properties = { ...user.properties, ...properties };
      }

      if (tags.length > 0) {
        updateData.tags = [...new Set([...user.tags, ...tags])];
      }

      if (Object.keys(updateData).length > 0) {
        await user.update(updateData);
      }
    }

    res.json({ success: true, data: user });
  } catch (error) {
    Logger.error('用户识别失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const updateUserProperties = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;
    const { properties, tags } = req.body;

    const user = await User.findOne({
      where: { unified_user_id: userId },
    });

    if (!user) {
      res.status(404).json({ error: '用户不存在' });
      return;
    }

    const updateData: any = {};

    if (properties) {
      updateData.properties = { ...user.properties, ...properties };
    }

    if (tags) {
      updateData.tags = [...new Set([...user.tags, ...tags])];
    }

    await user.update(updateData);

    res.json({ success: true, data: user });
  } catch (error) {
    Logger.error('更新用户属性失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = 1, limit = 20, status, tags, register_start, register_end } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const where: any = {};
    if (status) where.status = status;
    if (tags) {
      const tagArray = Array.isArray(tags) ? tags : [tags];
      where[sequelize.Op.and] = tagArray.map((tag: string) =>
        sequelize.literal(`tags @> ARRAY['${tag}']::text[]`)
      );
    }
    if (register_start) {
      where.register_time = { [sequelize.Op.gte]: new Date(register_start as string) };
    }
    if (register_end) {
      where.register_time = {
        ...where.register_time,
        [sequelize.Op.lte]: new Date(register_end as string),
      };
    }

    const { count, rows } = await User.findAndCountAll({
      where,
      limit: Number(limit),
      offset,
      order: [['created_at', 'DESC']],
    });

    res.json({
      success: true,
      data: rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: count,
        pages: Math.ceil(count / Number(limit)),
      },
    });
  } catch (error) {
    Logger.error('获取用户列表失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

export const getUserById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;

    const user = await User.findOne({
      where: { unified_user_id: userId },
    });

    if (!user) {
      res.status(404).json({ error: '用户不存在' });
      return;
    }

    res.json({ success: true, data: user });
  } catch (error) {
    Logger.error('获取用户详情失败', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
};

import sequelize from '../config/database';

export default {
  identifyUser,
  updateUserProperties,
  getUsers,
  getUserById,
};
