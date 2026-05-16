import { Request, Response } from 'express';
import Message from '../models/Message';
import User from '../models/User';
import Conversation from '../models/Conversation';
import ConversationMember from '../models/ConversationMember';
import Group from '../models/Group';
import GroupMember from '../models/GroupMember';
import WebhookService from '../services/WebhookService';
import { generateId } from '../utils/snowflake';
import sequelize from '../config/database';

export const sendMessage = async (req: Request, res: Response) => {
  const transaction = await sequelize.transaction();

  try {
    const { conversation_id, user_id, type, content, client_msg_id } = req.body;

    if (!conversation_id || !user_id || !type || !content) {
      return res.status(400).json({
        code: 400,
        message: 'Missing required fields'
      });
    }

    const user = await User.findByPk(user_id);
    if (!user) {
      return res.status(404).json({
        code: 404,
        message: 'User not found'
      });
    }

    const conversation = await Conversation.findByPk(conversation_id);
    if (!conversation) {
      return res.status(404).json({
        code: 404,
        message: 'Conversation not found'
      });
    }

    const isMember = await ConversationMember.findOne({
      where: { conversation_id, user_id }
    });

    if (!isMember) {
      return res.status(403).json({
        code: 403,
        message: 'Not a member of this conversation'
      });
    }

    const messageId = generateId();
    const message = await Message.create(
      {
        id: messageId,
        conversation_id,
        sender_id: user_id,
        type,
        content,
        status: 'sent',
        client_msg_id
      },
      { transaction }
    );

    await conversation.update(
      { last_message_id: messageId, last_message_time: new Date() },
      { transaction }
    );

    const members = await ConversationMember.findAll({
      where: { conversation_id },
      transaction
    });

    for (const member of members) {
      if (member.user_id !== user_id) {
        await member.increment('unread_count', { transaction });
      }
    }

    await transaction.commit();

    const messageWithSender = await Message.findByPk(messageId, {
      include: [{ model: User, as: 'sender', attributes: ['id', 'nickname', 'avatar'] }]
    });

    await WebhookService.triggerMessageCreated(messageWithSender);

    res.json({
      code: 0,
      data: messageWithSender,
      message: 'Message sent successfully'
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Send message error:', error);
    res.status(500).json({
      code: 500,
      message: 'Internal server error'
    });
  }
};

export const getMessageHistory = async (req: Request, res: Response) => {
  try {
    const { conversation_id, before, limit = 50 } = req.query;

    if (!conversation_id) {
      return res.status(400).json({
        code: 400,
        message: 'conversation_id is required'
      });
    }

    const whereClause: any = { conversation_id };
    if (before) {
      whereClause.id = { [sequelize.Sequelize.Op.lt]: before };
    }

    const messages = await Message.findAll({
      where: whereClause,
      include: [{ model: User, as: 'sender', attributes: ['id', 'nickname', 'avatar'] }],
      order: [['id', 'DESC']],
      limit: Number(limit)
    });

    res.json({
      code: 0,
      data: messages.reverse(),
      message: 'Success'
    });
  } catch (error) {
    console.error('Get message history error:', error);
    res.status(500).json({
      code: 500,
      message: 'Internal server error'
    });
  }
};

export const createGroup = async (req: Request, res: Response) => {
  const transaction = await sequelize.transaction();

  try {
    const { name, avatar, owner_id, member_ids, announcement } = req.body;

    if (!name || !owner_id || !member_ids) {
      return res.status(400).json({
        code: 400,
        message: 'Missing required fields'
      });
    }

    const owner = await User.findByPk(owner_id);
    if (!owner) {
      return res.status(404).json({
        code: 404,
        message: 'Owner not found'
      });
    }

    const group = await Group.create(
      {
        name,
        avatar,
        announcement,
        owner_id,
        max_members: 500,
        status: 'active'
      },
      { transaction }
    );

    const conversation = await Conversation.create(
      {
        type: 'group',
        name,
        avatar,
        group_id: group.id
      },
      { transaction }
    );

    const allMemberIds = [...new Set([owner_id, ...member_ids])];

    for (const memberId of allMemberIds) {
      const role = memberId === owner_id ? 'owner' : 'member';
      await GroupMember.create(
        {
          group_id: group.id,
          user_id: memberId,
          role,
          muted_until: null
        },
        { transaction }
      );

      await ConversationMember.create(
        {
          conversation_id: conversation.id,
          user_id: memberId,
          unread_count: 0,
          pinned_at: null,
          muted_until: null
        },
        { transaction }
      );
    }

    await transaction.commit();

    const groupWithMembers = await Group.findByPk(group.id, {
      include: [
        {
          model: GroupMember,
          as: 'members',
          include: [{ model: User, as: 'user', attributes: ['id', 'nickname', 'avatar'] }]
        }
      ]
    });

    await WebhookService.triggerGroupCreated(groupWithMembers);

    res.json({
      code: 0,
      data: groupWithMembers,
      message: 'Group created successfully'
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Create group error:', error);
    res.status(500).json({
      code: 500,
      message: 'Internal server error'
    });
  }
};

export const searchUsers = async (req: Request, res: Response) => {
  try {
    const { q, department_id, limit = 20 } = req.query;

    const whereClause: any = { is_active: true };
    if (q) {
      whereClause[sequelize.Sequelize.Op.or] = [
        { nickname: { [sequelize.Sequelize.Op.iLike]: `%${q}%` } },
        { username: { [sequelize.Sequelize.Op.iLike]: `%${q}%` } },
        { email: { [sequelize.Sequelize.Op.iLike]: `%${q}%` } },
        { position: { [sequelize.Sequelize.Op.iLike]: `%${q}%` } }
      ];
    }
    if (department_id) {
      whereClause.department_id = department_id;
    }

    const users = await User.findAll({
      where: whereClause,
      attributes: ['id', 'username', 'nickname', 'email', 'avatar', 'position', 'status'],
      limit: Number(limit)
    });

    res.json({
      code: 0,
      data: users,
      message: 'Success'
    });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({
      code: 500,
      message: 'Internal server error'
    });
  }
};