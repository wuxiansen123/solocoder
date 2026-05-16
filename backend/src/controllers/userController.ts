import { Request, Response } from 'express';
import { Op } from 'sequelize';
import { User, Contact, Department } from '../models';
import { AuthRequest } from '../middleware/auth';

export const searchUsers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { q, department_id, page = 1, limit = 20 } = req.query;

    const where: any = { is_active: true };

    if (q) {
      where[Op.or] = [
        { username: { [Op.iLike]: `%${q}%` } },
        { nickname: { [Op.iLike]: `%${q}%` } },
        { email: { [Op.iLike]: `%${q}%` } },
        { position: { [Op.iLike]: `%${q}%` } }
      ];
    }

    if (department_id) {
      where.department_id = BigInt(department_id as string);
    }

    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await User.findAndCountAll({
      where,
      attributes: { exclude: ['password_hash'] },
      include: [{ model: Department, as: 'department', attributes: ['id', 'name'] }],
      limit: Number(limit),
      offset,
      order: [['created_at', 'DESC']]
    });

    res.json({
      code: 0,
      data: {
        list: rows.map(user => ({
          id: user.id.toString(),
          username: user.username,
          email: user.email,
          phone: user.phone,
          nickname: user.nickname,
          avatar_url: user.avatar_url,
          department_id: user.department_id?.toString() || null,
          department_name: (user as any).department?.name || null,
          position: user.position,
          status: user.status
        })),
        total: count,
        page: Number(page),
        limit: Number(limit)
      },
      message: '获取成功'
    });
  } catch (error) {
    console.error('搜索用户错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const getUserById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const user = await User.findByPk(id, {
      attributes: { exclude: ['password_hash'] },
      include: [{ model: Department, as: 'department', attributes: ['id', 'name'] }]
    });

    if (!user) {
      res.status(404).json({ code: 404, message: '用户不存在' });
      return;
    }

    res.json({
      code: 0,
      data: {
        id: user.id.toString(),
        username: user.username,
        email: user.email,
        phone: user.phone,
        nickname: user.nickname,
        avatar_url: user.avatar_url,
        department_id: user.department_id?.toString() || null,
        department_name: (user as any).department?.name || null,
        position: user.position,
        status: user.status,
        role: user.role,
        created_at: user.created_at
      },
      message: '获取成功'
    });
  } catch (error) {
    console.error('获取用户错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const getContacts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;

    const contacts = await Contact.findAll({
      where: { user_id: userId },
      include: [{
        model: User,
        as: 'contactUser',
        attributes: { exclude: ['password_hash'] }
      }],
      order: [['created_at', 'DESC']]
    });

    res.json({
      code: 0,
      data: contacts.map(contact => ({
        id: contact.id.toString(),
        contact_user_id: contact.contact_user_id.toString(),
        group_name: contact.group_name,
        remark_name: contact.remark_name,
        is_blocked: contact.is_blocked,
        user: {
          id: (contact as any).contactUser.id.toString(),
          username: (contact as any).contactUser.username,
          nickname: (contact as any).contactUser.nickname,
          avatar_url: (contact as any).contactUser.avatar_url,
          status: (contact as any).contactUser.status
        }
      })),
      message: '获取成功'
    });
  } catch (error) {
    console.error('获取联系人错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const addContact = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { contact_user_id, group_name, remark_name } = req.body;

    if (BigInt(contact_user_id) === userId) {
      res.status(400).json({ code: 400, message: '不能添加自己为联系人' });
      return;
    }

    const contactUser = await User.findByPk(contact_user_id);
    if (!contactUser) {
      res.status(404).json({ code: 404, message: '用户不存在' });
      return;
    }

    const existingContact = await Contact.findOne({
      where: { user_id: userId, contact_user_id: BigInt(contact_user_id) }
    });

    if (existingContact) {
      res.status(400).json({ code: 400, message: '该用户已经是您的联系人' });
      return;
    }

    const contact = await Contact.create({
      user_id: userId,
      contact_user_id: BigInt(contact_user_id),
      group_name: group_name || '默认分组',
      remark_name
    });

    res.json({
      code: 0,
      data: {
        id: contact.id.toString(),
        contact_user_id: contact.contact_user_id.toString(),
        group_name: contact.group_name,
        remark_name: contact.remark_name
      },
      message: '添加成功'
    });
  } catch (error) {
    console.error('添加联系人错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const updateContact = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const { group_name, remark_name } = req.body;

    const contact = await Contact.findOne({
      where: { id: BigInt(id), user_id: userId }
    });

    if (!contact) {
      res.status(404).json({ code: 404, message: '联系人不存在' });
      return;
    }

    await contact.update({
      group_name: group_name || contact.group_name,
      remark_name: remark_name !== undefined ? remark_name : contact.remark_name
    });

    res.json({
      code: 0,
      data: {
        id: contact.id.toString(),
        group_name: contact.group_name,
        remark_name: contact.remark_name
      },
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新联系人错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const deleteContact = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const contact = await Contact.findOne({
      where: { id: BigInt(id), user_id: userId }
    });

    if (!contact) {
      res.status(404).json({ code: 404, message: '联系人不存在' });
      return;
    }

    await contact.destroy();

    res.json({ code: 0, message: '删除成功' });
  } catch (error) {
    console.error('删除联系人错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};