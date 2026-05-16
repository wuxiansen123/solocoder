import { Response } from 'express';
import { Group, GroupMember, Conversation, ConversationMember, User } from '../models';
import { AuthRequest } from '../middleware/auth';
import { config } from '../config';

export const createGroup = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { name, avatar_url, announcement, member_ids } = req.body;

    if (!name) {
      res.status(400).json({ code: 400, message: '群组名称不能为空' });
      return;
    }

    const user = await User.findByPk(userId);
    if (!user) {
      res.status(404).json({ code: 404, message: '用户不存在' });
      return;
    }

    const conversation = await Conversation.create({
      type: 'group',
      name,
      avatar_url
    });

    const group = await Group.create({
      conversation_id: conversation.id,
      name,
      avatar_url,
      announcement,
      owner_id: userId
    });

    const allMemberIds = [userId, ...(member_ids || []).map((id: string) => BigInt(id))];
    const uniqueMemberIds = [...new Set(allMemberIds)];

    for (const memberId of uniqueMemberIds) {
      await GroupMember.create({
        group_id: group.id,
        user_id: memberId,
        role: memberId === userId ? 'owner' : 'member'
      });

      await ConversationMember.create({
        conversation_id: conversation.id,
        user_id: memberId
      });
    }

    res.status(201).json({
      code: 0,
      data: {
        id: group.id.toString(),
        conversation_id: conversation.id.toString(),
        name: group.name,
        avatar_url: group.avatar_url,
        announcement: group.announcement,
        owner_id: group.owner_id.toString(),
        member_count: uniqueMemberIds.length,
        created_at: group.created_at
      },
      message: '创建成功'
    });
  } catch (error) {
    console.error('创建群组错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const getGroup = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const group = await Group.findByPk(id, {
      include: [{
        model: GroupMember,
        as: 'members',
        include: [{
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'nickname', 'avatar_url', 'status']
        }]
      }]
    });

    if (!group) {
      res.status(404).json({ code: 404, message: '群组不存在' });
      return;
    }

    const isMember = (group as any).members?.some((m: any) => m.user_id === req.user!.id);
    if (!isMember && req.user!.role !== 'admin' && req.user!.role !== 'super_admin') {
      res.status(403).json({ code: 403, message: '无权限访问' });
      return;
    }

    res.json({
      code: 0,
      data: {
        id: group.id.toString(),
        conversation_id: group.conversation_id.toString(),
        name: group.name,
        avatar_url: group.avatar_url,
        announcement: group.announcement,
        owner_id: group.owner_id.toString(),
        max_members: group.max_members,
        status: group.status,
        member_count: (group as any).members?.length || 0,
        members: (group as any).members?.map((m: any) => ({
          id: m.user.id.toString(),
          username: m.user.username,
          nickname: m.user.nickname,
          avatar_url: m.user.avatar_url,
          status: m.user.status,
          role: m.role,
          mute_expire_at: m.mute_expire_at
        })),
        created_at: group.created_at
      },
      message: '获取成功'
    });
  } catch (error) {
    console.error('获取群组错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const updateGroup = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const { name, avatar_url, announcement } = req.body;

    const group = await Group.findByPk(id);
    if (!group) {
      res.status(404).json({ code: 404, message: '群组不存在' });
      return;
    }

    const groupMember = await GroupMember.findOne({
      where: { group_id: BigInt(id), user_id: userId }
    });

    if (!groupMember || (groupMember.role !== 'owner' && groupMember.role !== 'admin')) {
      res.status(403).json({ code: 403, message: '无权限修改' });
      return;
    }

    await group.update({
      name: name || group.name,
      avatar_url: avatar_url !== undefined ? avatar_url : group.avatar_url,
      announcement: announcement !== undefined ? announcement : group.announcement
    });

    const conversation = await Conversation.findByPk(group.conversation_id);
    if (conversation) {
      await conversation.update({
        name: name || conversation.name,
        avatar_url: avatar_url !== undefined ? avatar_url : conversation.avatar_url
      });
    }

    res.json({
      code: 0,
      data: {
        id: group.id.toString(),
        name: group.name,
        avatar_url: group.avatar_url,
        announcement: group.announcement
      },
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新群组错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const dissolveGroup = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const group = await Group.findByPk(id);
    if (!group) {
      res.status(404).json({ code: 404, message: '群组不存在' });
      return;
    }

    if (group.owner_id !== userId && req.user!.role !== 'admin' && req.user!.role !== 'super_admin') {
      res.status(403).json({ code: 403, message: '无权限解散' });
      return;
    }

    await group.update({ status: 'dissolved' });

    await ConversationMember.destroy({
      where: { conversation_id: group.conversation_id }
    });

    await Conversation.destroy({
      where: { id: group.conversation_id }
    });

    res.json({ code: 0, message: '解散成功' });
  } catch (error) {
    console.error('解散群组错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const addGroupMembers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const { member_ids } = req.body;

    const group = await Group.findByPk(id);
    if (!group) {
      res.status(404).json({ code: 404, message: '群组不存在' });
      return;
    }

    const groupMember = await GroupMember.findOne({
      where: { group_id: BigInt(id), user_id: userId }
    });

    if (!groupMember || (groupMember.role !== 'owner' && groupMember.role !== 'admin')) {
      res.status(403).json({ code: 403, message: '无权限添加成员' });
      return;
    }

    const currentMemberCount = await GroupMember.count({
      where: { group_id: BigInt(id) }
    });

    if (currentMemberCount + member_ids.length > group.max_members) {
      res.status(400).json({ code: 400, message: '超出群组最大成员数限制' });
      return;
    }

    const addedMembers = [];
    for (const memberId of member_ids) {
      const existing = await GroupMember.findOne({
        where: { group_id: BigInt(id), user_id: BigInt(memberId) }
      });

      if (!existing) {
        await GroupMember.create({
          group_id: BigInt(id),
          user_id: BigInt(memberId),
          role: 'member'
        });

        await ConversationMember.create({
          conversation_id: group.conversation_id,
          user_id: BigInt(memberId)
        });

        addedMembers.push(memberId);
      }
    }

    res.json({
      code: 0,
      data: { added_members: addedMembers },
      message: '添加成功'
    });
  } catch (error) {
    console.error('添加群组成员错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const removeGroupMember = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id, member_id } = req.params;

    const group = await Group.findByPk(id);
    if (!group) {
      res.status(404).json({ code: 404, message: '群组不存在' });
      return;
    }

    const groupMember = await GroupMember.findOne({
      where: { group_id: BigInt(id), user_id: userId }
    });

    const targetMember = await GroupMember.findOne({
      where: { group_id: BigInt(id), user_id: BigInt(member_id) }
    });

    if (!targetMember) {
      res.status(404).json({ code: 404, message: '成员不存在' });
      return;
    }

    if (targetMember.role === 'owner') {
      res.status(403).json({ code: 403, message: '不能移除群主' });
      return;
    }

    if (!groupMember || (groupMember.role !== 'owner' && groupMember.role !== 'admin')) {
      if (userId !== BigInt(member_id)) {
        res.status(403).json({ code: 403, message: '无权限移除成员' });
        return;
      }
    }

    await targetMember.destroy();

    await ConversationMember.destroy({
      where: { conversation_id: group.conversation_id, user_id: BigInt(member_id) }
    });

    res.json({ code: 0, message: '移除成功' });
  } catch (error) {
    console.error('移除群组成员错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const updateMemberRole = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id, member_id } = req.params;
    const { role } = req.body;

    if (!['admin', 'member'].includes(role)) {
      res.status(400).json({ code: 400, message: '无效的角色' });
      return;
    }

    const group = await Group.findByPk(id);
    if (!group) {
      res.status(404).json({ code: 404, message: '群组不存在' });
      return;
    }

    if (group.owner_id !== userId) {
      res.status(403).json({ code: 403, message: '只有群主可以修改角色' });
      return;
    }

    const targetMember = await GroupMember.findOne({
      where: { group_id: BigInt(id), user_id: BigInt(member_id) }
    });

    if (!targetMember) {
      res.status(404).json({ code: 404, message: '成员不存在' });
      return;
    }

    if (targetMember.role === 'owner') {
      res.status(403).json({ code: 403, message: '不能修改群主角色' });
      return;
    }

    await targetMember.update({ role });

    res.json({
      code: 0,
      data: {
        member_id,
        role: targetMember.role
      },
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新成员角色错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};