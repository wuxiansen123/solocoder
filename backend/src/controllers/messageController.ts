import { Response } from 'express';
import { Op } from 'sequelize';
import { Message, ConversationMember, User } from '../models';
import { AuthRequest } from '../middleware/auth';
import { sequelize } from '../config/database';

export const getMessages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { conversation_id, before, limit = 50 } = req.query;

    if (!conversation_id) {
      res.status(400).json({ code: 400, message: '会话ID不能为空' });
      return;
    }

    const member = await ConversationMember.findOne({
      where: { conversation_id: BigInt(conversation_id as string), user_id: userId }
    });

    if (!member) {
      res.status(403).json({ code: 403, message: '无权限访问该会话' });
      return;
    }

    const where: any = {
      conversation_id: BigInt(conversation_id as string),
      status: { [Op.ne]: 'deleted' }
    };

    if (before) {
      where.id = { [Op.lt]: BigInt(before as string) };
    }

    const messages = await Message.findAll({
      where,
      include: [{
        model: User,
        as: 'sender',
        attributes: ['id', 'username', 'nickname', 'avatar_url']
      }],
      order: [['created_at', 'DESC']],
      limit: Number(limit)
    });

    const reversedMessages = messages.reverse();

    res.json({
      code: 0,
      data: reversedMessages.map(msg => ({
        id: msg.id.toString(),
        conversation_id: msg.conversation_id.toString(),
        sender_id: msg.sender_id.toString(),
        sender: (msg as any).sender ? {
          id: (msg as any).sender.id.toString(),
          username: (msg as any).sender.username,
          nickname: (msg as any).sender.nickname,
          avatar_url: (msg as any).sender.avatar_url
        } : null,
        type: msg.type,
        content: msg.content,
        reference_message_id: msg.reference_message_id?.toString() || null,
        status: msg.status,
        created_at: msg.created_at
      })),
      message: '获取成功'
    });
  } catch (error) {
    console.error('获取消息错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const sendMessage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { conversation_id, type, content, reference_message_id, client_msg_id } = req.body;

    if (!conversation_id || !type || !content) {
      res.status(400).json({ code: 400, message: '参数不完整' });
      return;
    }

    const member = await ConversationMember.findOne({
      where: { conversation_id: BigInt(conversation_id), user_id: userId }
    });

    if (!member) {
      res.status(403).json({ code: 403, message: '无权限发送消息' });
      return;
    }

    if (reference_message_id) {
      const refMsg = await Message.findByPk(reference_message_id);
      if (!refMsg || refMsg.conversation_id.toString() !== conversation_id) {
        res.status(400).json({ code: 400, message: '引用的消息不存在' });
        return;
      }
    }

    const message = await Message.create({
      conversation_id: BigInt(conversation_id),
      sender_id: userId,
      type,
      content,
      reference_message_id: reference_message_id ? BigInt(reference_message_id) : null,
      client_msg_id,
      status: 'sent'
    });

    await ConversationMember.update(
      { unread_count: sequelize.literal('unread_count + 1') },
      {
        where: {
          conversation_id: BigInt(conversation_id),
          user_id: { [Op.ne]: userId }
        }
      }
    );

    const sender = await User.findByPk(userId, {
      attributes: ['id', 'username', 'nickname', 'avatar_url']
    });

    res.status(201).json({
      code: 0,
      data: {
        id: message.id.toString(),
        conversation_id: message.conversation_id.toString(),
        sender_id: message.sender_id.toString(),
        sender: sender ? {
          id: sender.id.toString(),
          username: sender.username,
          nickname: sender.nickname,
          avatar_url: sender.avatar_url
        } : null,
        type: message.type,
        content: message.content,
        reference_message_id: message.reference_message_id?.toString() || null,
        status: message.status,
        created_at: message.created_at
      },
      message: '发送成功'
    });
  } catch (error) {
    console.error('发送消息错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const updateMessage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const { content } = req.body;

    const message = await Message.findByPk(id);

    if (!message) {
      res.status(404).json({ code: 404, message: '消息不存在' });
      return;
    }

    if (message.sender_id !== userId) {
      res.status(403).json({ code: 403, message: '无权限修改消息' });
      return;
    }

    const editHistory = message.edit_history || [];
    editHistory.push({
      content: message.content,
      edited_at: new Date()
    });

    await message.update({
      content,
      edit_history: editHistory
    });

    res.json({
      code: 0,
      data: {
        id: message.id.toString(),
        content: message.content,
        edited: true
      },
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新消息错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const deleteMessage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const message = await Message.findByPk(id);

    if (!message) {
      res.status(404).json({ code: 404, message: '消息不存在' });
      return;
    }

    if (message.sender_id !== userId) {
      res.status(403).json({ code: 403, message: '无权限删除消息' });
      return;
    }

    await message.update({ status: 'deleted' });

    res.json({ code: 0, message: '删除成功' });
  } catch (error) {
    console.error('删除消息错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};

export const searchMessages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { q, conversation_id, from, to, page = 1, limit = 20 } = req.query;

    if (!q) {
      res.status(400).json({ code: 400, message: '搜索关键词不能为空' });
      return;
    }

    const memberConversations = await ConversationMember.findAll({
      where: { user_id: userId },
      attributes: ['conversation_id']
    });

    const conversationIds = memberConversations.map(m => m.conversation_id);

    const where: any = {
      conversation_id: { [Op.in]: conversationIds },
      status: { [Op.ne]: 'deleted' },
      [Op.or]: [
        sequelize.literal(`content->>'text' ILIKE '%${q}%'`),
        sequelize.literal(`content->>'filename' ILIKE '%${q}%'`)
      ]
    };

    if (conversation_id) {
      where.conversation_id = BigInt(conversation_id as string);
    }

    if (from) {
      where.created_at = { [Op.gte]: new Date(from as string) };
    }

    if (to) {
      where.created_at = { ...where.created_at, [Op.lte]: new Date(to as string) };
    }

    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await Message.findAndCountAll({
      where,
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'username', 'nickname', 'avatar_url']
        }
      ],
      order: [['created_at', 'DESC']],
      limit: Number(limit),
      offset
    });

    res.json({
      code: 0,
      data: {
        list: rows.map(msg => ({
          id: msg.id.toString(),
          conversation_id: msg.conversation_id.toString(),
          sender_id: msg.sender_id.toString(),
          sender: (msg as any).sender ? {
            id: (msg as any).sender.id.toString(),
            username: (msg as any).sender.username,
            nickname: (msg as any).sender.nickname,
            avatar_url: (msg as any).sender.avatar_url
          } : null,
          type: msg.type,
          content: msg.content,
          created_at: msg.created_at
        })),
        total: count,
        page: Number(page),
        limit: Number(limit)
      },
      message: '搜索成功'
    });
  } catch (error) {
    console.error('搜索消息错误:', error);
    res.status(500).json({ code: 500, message: '服务器错误' });
  }
};