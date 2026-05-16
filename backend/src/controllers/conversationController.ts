import { Response } from 'express';
import { Op } from 'sequelize';
import { Conversation, ConversationMember, User, Message, Group } from '../models';
import { AuthRequest } from '../middleware/auth';

export const getConversations = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;

    const conversationMembers = await ConversationMember.findAll({
      where: { user_id: userId },
      include: [{
        model: Conversation,
        as: 'conversation',
        include: [
          {
            model: Group,
            as: 'group',
            attributes: ['id', 'name', 'avatar_url']
          }
        ]
      }],
      order: [['is_pinned', 'DESC']]
    });

    const conversations = [];
    for (const member of conversationMembers) {
      const conversation = (member as any).conversation;
      
      const otherMembers = await ConversationMember.findAll({
        where: {
          conversation_id: conversation.id,
          user_id: { [Op.ne]: userId }
        },
        include: [{
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'nickname', 'avatar_url', 'status']
        }]
      });

      const lastMessage = await Message.findOne({
        where: { conversation_id: conversation.id },
        order: [['created_at', 'DESC']]
      });

      let displayName = '';
      let displayAvatar = '';
      
      if (conversation.type === 'private' && otherMembers.length > 0) {
        const otherUser = (otherMembers[0] as any).user;
        displayName = otherUser.nickname || otherUser.username;
        displayAvatar = otherUser.avatar_url;
      } else if (conversation.type === 'group') {
        const group = (conversation as any).group;
        if (group) {
          displayName = group.name;
          displayAvatar = group.avatar_url;
        }
      }

      conversations.push({
        id: conversation.id.toString(),
        type: conversation.type,
        name: displayName,
        avatar_url: displayAvatar,
        unread_count: member.unread_count,
        is_pinned: member.is_pinned,
        is_muted: member.is_muted,
        last_message: lastMessage ? {
          id: lastMessage.id.toString(),
          sender_id: lastMessage.sender_id.toString(),
          type: lastMessage.type,
          content: lastMessage.content,
          created_at: lastMessage.created_at
        } : null,
        members: otherMembers.map(m => ({
          id: (m as any).user.id.toString(),
          username: (m as any).user.username,
          nickname: (m as any).user.nickname,
          avatar_url: (m as any).user.avatar_url,
          status: (m as any).user.status
        })),
        joined_at: member.joined_at
      });
    }

    conversations.sort((a, b) => {
      if (a.last_message && b.last_message) {
        return new Date(b.last_message.created_at).getTime() - new Date(a.last_message.created_at).getTime();
      }
      return b.joined_at.getTime() - a.joined_at.getTime();
    });

    res.json({
      code: 0,
      data: conversations,
      message: '获取成功'
    });
  } catch (error) {
    console.error('获取会话列表错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const getOrCreatePrivateConversation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { target_user_id } = req.body;

    if (!target_user_id) {
      res.status(400).json({ code: 400, message: '目标用户ID不能为空' });
      return;
    }

    const targetUser = await User.findByPk(target_user_id);
    if (!targetUser) {
      res.status(404).json({ code: 404, message: '目标用户不存在' });
      return;
    }

    const member1Conversations = await ConversationMember.findAll({
      where: { user_id: userId },
      attributes: ['conversation_id']
    });

    const conversationIds = member1Conversations.map(m => m.conversation_id);

    let conversation = null;
    for (const convId of conversationIds) {
      const member2 = await ConversationMember.findOne({
        where: { conversation_id: convId, user_id: BigInt(target_user_id) }
      });
      if (member2) {
        conversation = await Conversation.findByPk(convId);
        if (conversation && conversation.type === 'private') {
          break;
        }
      }
    }

    if (!conversation) {
      conversation = await Conversation.create({ type: 'private' });
      
      await ConversationMember.bulkCreate([
        { conversation_id: conversation.id, user_id: userId },
        { conversation_id: conversation.id, user_id: BigInt(target_user_id) }
      ]);
    }

    res.json({
      code: 0,
      data: {
        id: conversation.id.toString(),
        type: conversation.type,
        target_user: {
          id: targetUser.id.toString(),
          username: targetUser.username,
          nickname: targetUser.nickname,
          avatar_url: targetUser.avatar_url,
          status: targetUser.status
        }
      },
      message: '获取成功'
    });
  } catch (error) {
    console.error('创建私聊会话错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const updateConversationSettings = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const { is_pinned, is_muted } = req.body;

    const member = await ConversationMember.findOne({
      where: { conversation_id: BigInt(id), user_id: userId }
    });

    if (!member) {
      res.status(404).json({ code: 404, message: '会话不存在' });
      return;
    }

    await member.update({
      is_pinned: is_pinned !== undefined ? is_pinned : member.is_pinned,
      is_muted: is_muted !== undefined ? is_muted : member.is_muted
    });

    res.json({
      code: 0,
      data: {
        conversation_id: id,
        is_pinned: member.is_pinned,
        is_muted: member.is_muted
      },
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新会话设置错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const markAsRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const member = await ConversationMember.findOne({
      where: { conversation_id: BigInt(id), user_id: userId }
    });

    if (!member) {
      res.status(404).json({ code: 404, message: '会话不存在' });
      return;
    }

    await member.update({ unread_count: 0, last_read_at: new Date() });

    res.json({ code: 0, message: '标记已读成功' });
  } catch (error) {
    console.error('标记已读错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const deleteConversation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const member = await ConversationMember.findOne({
      where: { conversation_id: BigInt(id), user_id: userId }
    });

    if (!member) {
      res.status(404).json({ code: 404, message: '会话不存在' });
      return;
    }

    await member.destroy();

    const remainingMembers = await ConversationMember.count({
      where: { conversation_id: BigInt(id) }
    });

    if (remainingMembers === 0) {
      await Conversation.destroy({ where: { id: BigInt(id) } });
    }

    res.json({ code: 0, message: '删除成功' });
  } catch (error) {
    console.error('删除会话错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};