import { User } from './User';
import { Department } from './Department';
import { Contact } from './Contact';
import { Conversation } from './Conversation';
import { ConversationMember } from './ConversationMember';
import { Group } from './Group';
import { GroupMember } from './GroupMember';
import { Message } from './Message';
import { OfflineMessage } from './OfflineMessage';
import { File } from './File';
import { ApiApp } from './ApiApp';

// 定义关系
User.belongsTo(Department, { foreignKey: 'department_id', as: 'department' });
Department.hasMany(User, { foreignKey: 'department_id', as: 'users' });
Department.belongsTo(Department, { foreignKey: 'parent_id', as: 'parent' });
Department.hasMany(Department, { foreignKey: 'parent_id', as: 'children' });
Department.belongsTo(User, { foreignKey: 'leader_id', as: 'leader' });

Contact.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Contact.belongsTo(User, { foreignKey: 'contact_user_id', as: 'contactUser' });
User.hasMany(Contact, { foreignKey: 'user_id', as: 'contacts' });

Conversation.hasMany(ConversationMember, { foreignKey: 'conversation_id', as: 'members' });
ConversationMember.belongsTo(Conversation, { foreignKey: 'conversation_id', as: 'conversation' });
ConversationMember.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
User.hasMany(ConversationMember, { foreignKey: 'user_id', as: 'conversationMembers' });

Group.belongsTo(Conversation, { foreignKey: 'conversation_id', as: 'conversation' });
Group.hasMany(GroupMember, { foreignKey: 'group_id', as: 'members' });
GroupMember.belongsTo(Group, { foreignKey: 'group_id', as: 'group' });
GroupMember.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Message.belongsTo(Conversation, { foreignKey: 'conversation_id', as: 'conversation' });
Message.belongsTo(User, { foreignKey: 'sender_id', as: 'sender' });
Message.belongsTo(Message, { foreignKey: 'reference_message_id', as: 'referenceMessage' });
Conversation.hasMany(Message, { foreignKey: 'conversation_id', as: 'messages' });

OfflineMessage.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
OfflineMessage.belongsTo(Message, { foreignKey: 'message_id', as: 'message' });

File.belongsTo(Message, { foreignKey: 'message_id', as: 'message' });
File.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

export {
  User,
  Department,
  Contact,
  Conversation,
  ConversationMember,
  Group,
  GroupMember,
  Message,
  OfflineMessage,
  File,
  ApiApp
};