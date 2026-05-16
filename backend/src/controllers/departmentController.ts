import { Response } from 'express';
import { Department, User } from '../models';
import { AuthRequest } from '../middleware/auth';

export const getDepartments = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const departments = await Department.findAll({
      include: [{ model: User, as: 'leader', attributes: ['id', 'username', 'nickname'] }],
      order: [['sort_order', 'ASC'], ['created_at', 'DESC']]
    });

    const buildTree = (parentId: bigint | null): any[] => {
      return departments
        .filter(dept => dept.parent_id === parentId)
        .map(dept => ({
          id: dept.id.toString(),
          name: dept.name,
          parent_id: dept.parent_id?.toString() || null,
          leader_id: dept.leader_id?.toString() || null,
          leader_name: (dept as any).leader?.nickname || (dept as any).leader?.username || null,
          sort_order: dept.sort_order,
          children: buildTree(dept.id),
          created_at: dept.created_at
        }));
    };

    res.json({
      code: 0,
      data: buildTree(null),
      message: '获取成功'
    });
  } catch (error) {
    console.error('获取部门列表错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const createDepartment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user!.role !== 'admin' && req.user!.role !== 'super_admin') {
      res.status(403).json({ code: 403, message: '无权限创建部门' });
      return;
    }

    const { name, parent_id, leader_id, sort_order } = req.body;

    if (!name) {
      res.status(400).json({ code: 400, message: '部门名称不能为空' });
      return;
    }

    if (parent_id) {
      const parentDept = await Department.findByPk(parent_id);
      if (!parentDept) {
        res.status(404).json({ code: 404, message: '父级部门不存在' });
        return;
      }
    }

    if (leader_id) {
      const leader = await User.findByPk(leader_id);
      if (!leader) {
        res.status(404).json({ code: 404, message: '部门负责人不存在' });
        return;
      }
    }

    const department = await Department.create({
      name,
      parent_id: parent_id ? BigInt(parent_id) : null,
      leader_id: leader_id ? BigInt(leader_id) : null,
      sort_order: sort_order || 0
    });

    res.status(201).json({
      code: 0,
      data: {
        id: department.id.toString(),
        name: department.name,
        parent_id: department.parent_id?.toString() || null,
        leader_id: department.leader_id?.toString() || null,
        sort_order: department.sort_order
      },
      message: '创建成功'
    });
  } catch (error) {
    console.error('创建部门错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const updateDepartment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user!.role !== 'admin' && req.user!.role !== 'super_admin') {
      res.status(403).json({ code: 403, message: '无权限更新部门' });
      return;
    }

    const { id } = req.params;
    const { name, parent_id, leader_id, sort_order } = req.body;

    const department = await Department.findByPk(id);
    if (!department) {
      res.status(404).json({ code: 404, message: '部门不存在' });
      return;
    }

    if (parent_id && BigInt(parent_id) === department.id) {
      res.status(400).json({ code: 400, message: '不能将自己设为父级部门' });
      return;
    }

    await department.update({
      name: name || department.name,
      parent_id: parent_id !== undefined ? (parent_id ? BigInt(parent_id) : null) : department.parent_id,
      leader_id: leader_id !== undefined ? (leader_id ? BigInt(leader_id) : null) : department.leader_id,
      sort_order: sort_order !== undefined ? sort_order : department.sort_order
    });

    res.json({
      code: 0,
      data: {
        id: department.id.toString(),
        name: department.name,
        parent_id: department.parent_id?.toString() || null,
        leader_id: department.leader_id?.toString() || null,
        sort_order: department.sort_order
      },
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新部门错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const deleteDepartment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user!.role !== 'admin' && req.user!.role !== 'super_admin') {
      res.status(403).json({ code: 403, message: '无权限删除部门' });
      return;
    }

    const { id } = req.params;

    const department = await Department.findByPk(id);
    if (!department) {
      res.status(404).json({ code: 404, message: '部门不存在' });
      return;
    }

    const childCount = await Department.count({ where: { parent_id: BigInt(id) } });
    if (childCount > 0) {
      res.status(400).json({ code: 400, message: '请先删除子部门' });
      return;
    }

    const userCount = await User.count({ where: { department_id: BigInt(id) } });
    if (userCount > 0) {
      res.status(400).json({ code: 400, message: '请先移除部门下的用户' });
      return;
    }

    await department.destroy();

    res.json({ code: 0, message: '删除成功' });
  } catch (error) {
    console.error('删除部门错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const getDepartmentUsers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await User.findAndCountAll({
      where: { department_id: BigInt(id), is_active: true },
      attributes: { exclude: ['password_hash'] },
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
          nickname: user.nickname,
          avatar_url: user.avatar_url,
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
    console.error('获取部门用户错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};