import React, { useState, useEffect, useRef } from 'react';
import {
  Layout,
  Avatar,
  List,
  Input,
  Button,
  Badge,
  Space,
  Typography,
  Dropdown,
  Menu,
  Modal,
  Select,
  message,
  Tooltip,
  Popover
} from 'antd';
import {
  MessageOutlined,
  TeamOutlined,
  UserOutlined,
  SearchOutlined,
  SendOutlined,
  PaperClipOutlined,
  SettingOutlined,
  LogoutOutlined,
  MoreOutlined,
  PlusOutlined,
  PhoneOutlined,
  VideoCameraOutlined,
  CommentOutlined,
  PushpinOutlined,
  DeleteOutlined,
  RollbackOutlined,
  SmileOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { conversationAPI, messageAPI, userAPI, fileAPI, groupAPI } from '../services/api';
import wsService from '../services/websocket';
import VideoCallPanel from '../components/VideoCallPanel';
import MessageReactionPicker from '../components/MessageReactionPicker';
import ThreadPanel from '../components/ThreadPanel';
import PinnedMessages from '../components/PinnedMessages';
import BotMessageCard from '../components/BotMessageCard';
import EmojiPicker from '../components/EmojiPicker';

const { Sider, Content, Header } = Layout;
const { TextArea } = Input;
const { Title, Text } = Typography;
const { Option } = Select;

interface Conversation {
  id: string;
  type: 'private' | 'group';
  name: string;
  avatar_url?: string;
  unread_count: number;
  last_message?: {
    id: string;
    content: any;
    created_at: string;
  };
  members?: any[];
}

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  type: string;
  content: any;
  status: string;
  created_at: string;
  sender?: {
    id: string;
    username: string;
    nickname: string;
    avatar_url?: string;
  };
}

interface MessageReaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
  user?: {
    nickname: string;
  };
}

interface ThreadReply {
  id: string;
  root_message_id: string;
  sender_id: string;
  content: any;
  created_at: string;
  sender?: any;
}

interface PinnedMessage {
  id: string;
  message_id: string;
  conversation_id: string;
  pinned_by: string;
  created_at: string;
  message?: any;
}

const Chat: React.FC = () => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [searchUser, setSearchUser] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const [showVideoCall, setShowVideoCall] = useState(false);
  const [incomingCall, setIncomingCall] = useState<{
    type: 'audio' | 'video';
    callerName: string;
    callerAvatar?: string;
  } | null>(null);
  const [callType, setCallType] = useState<'audio' | 'video'>('video');

  const [messageReactions, setMessageReactions] = useState<Map<string, MessageReaction[]>>(new Map());
  const [showThreadPanel, setShowThreadPanel] = useState(false);
  const [selectedThreadMessage, setSelectedThreadMessage] = useState<any>(null);
  const [threadReplies, setThreadReplies] = useState<ThreadReply[]>([]);

  const [pinnedMessages, setPinnedMessages] = useState<PinnedMessage[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const [typingUsers, setTypingUsers] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setCurrentUser(JSON.parse(userStr));
    }

    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    if (!wsService.isConnected()) {
      wsService.connect(token).catch(console.error);
    }

    loadConversations();
    loadAllUsers();

    wsService.on('message', handleNewMessage);
    wsService.on('message_ack', handleMessageAck);
    wsService.on('message_read', handleMessageRead);
    wsService.on('reaction_add', handleReactionAdd);
    wsService.on('reaction_remove', handleReactionRemove);
    wsService.on('thread_reply', handleThreadReply);
    wsService.on('typing', handleTyping);
    wsService.on('call_invite', handleCallInvite);
    wsService.on('call_accept', handleCallAccept);
    wsService.on('call_reject', handleCallReject);
    wsService.on('call_end', handleCallEnd);

    return () => {
      wsService.off('message', handleNewMessage);
      wsService.off('message_ack', handleMessageAck);
      wsService.off('message_read', handleMessageRead);
      wsService.off('reaction_add', handleReactionAdd);
      wsService.off('reaction_remove', handleReactionRemove);
      wsService.off('thread_reply', handleThreadReply);
      wsService.off('typing', handleTyping);
      wsService.off('call_invite', handleCallInvite);
      wsService.off('call_accept', handleCallAccept);
      wsService.off('call_reject', handleCallReject);
      wsService.off('call_end', handleCallEnd);
    };
  }, [navigate]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadConversations = async () => {
    try {
      const response = await conversationAPI.getConversations();
      if (response.data.code === 0) {
        setConversations(response.data.data);
      }
    } catch (error) {
      console.error('加载会话列表失败:', error);
    }
  };

  const loadAllUsers = async () => {
    try {
      const response = await userAPI.search({});
      if (response.data.code === 0) {
        setAllUsers(response.data.data.list);
      }
    } catch (error) {
      console.error('加载用户列表失败:', error);
    }
  };

  const loadMessages = async (conversationId: string) => {
    try {
      const response = await messageAPI.getMessages({
        conversation_id: conversationId,
        limit: 50
      });
      if (response.data.code === 0) {
        setMessages(response.data.data);
      }
    } catch (error) {
      console.error('加载消息失败:', error);
    }
  };

  const handleNewMessage = (data: any) => {
    if (data.conversation_id === selectedConversation?.id) {
      setMessages(prev => [...prev, data]);
    }
    setConversations(prev => prev.map(conv => {
      if (conv.id === data.conversation_id) {
        return {
          ...conv,
          last_message: data,
          unread_count: selectedConversation?.id === data.conversation_id ? conv.unread_count : conv.unread_count + 1
        };
      }
      return conv;
    }));
  };

  const handleMessageAck = (data: any) => {
    console.log('消息确认:', data);
  };

  const handleMessageRead = (data: any) => {
    console.log('消息已读:', data);
  };

  const handleReactionAdd = (data: any) => {
    setMessageReactions(prev => {
      const newMap = new Map(prev);
      const reactions = newMap.get(data.message_id) || [];
      if (!reactions.find(r => r.id === data.id)) {
        reactions.push(data);
        newMap.set(data.message_id, reactions);
      }
      return newMap;
    });
  };

  const handleReactionRemove = (data: any) => {
    setMessageReactions(prev => {
      const newMap = new Map(prev);
      const reactions = newMap.get(data.message_id) || [];
      const filtered = reactions.filter(r => r.id !== data.id);
      if (filtered.length > 0) {
        newMap.set(data.message_id, filtered);
      } else {
        newMap.delete(data.message_id);
      }
      return newMap;
    });
  };

  const handleThreadReply = (data: any) => {
    if (selectedThreadMessage?.id === data.root_message_id) {
      setThreadReplies(prev => [...prev, data]);
    }
  };

  const handleTyping = (data: any) => {
    if (data.conversation_id === selectedConversation?.id && data.user_id !== currentUser?.id) {
      setTypingUsers(prev => {
        const newMap = new Map(prev);
        if (data.is_typing) {
          newMap.set(data.user_id, data.user_name || '用户');
        } else {
          newMap.delete(data.user_id);
        }
        return newMap;
      });
    }
  };

  const handleCallInvite = (data: any) => {
    setIncomingCall({
      type: data.type,
      callerName: data.caller_name,
      callerAvatar: data.caller_avatar
    });
  };

  const handleCallAccept = (data: any) => {
    message.success('通话已接通');
    setIncomingCall(null);
  };

  const handleCallReject = (data: any) => {
    message.info('通话已拒绝');
    setIncomingCall(null);
  };

  const handleCallEnd = (data: any) => {
    message.info('通话已结束');
    setShowVideoCall(false);
    setIncomingCall(null);
  };

  const selectConversation = async (conversation: Conversation) => {
    setSelectedConversation(conversation);
    await loadMessages(conversation.id);
    if (conversation.unread_count > 0) {
      try {
        await conversationAPI.markAsRead(conversation.id);
        setConversations(prev => prev.map(conv =>
          conv.id === conversation.id ? { ...conv, unread_count: 0 } : conv
        ));
      } catch (error) {
        console.error('标记已读失败:', error);
      }
    }
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || !selectedConversation) return;

    const content = { text: inputMessage.trim() };
    const client_msg_id = `client_${Date.now()}`;

    const tempMessage: Message = {
      id: client_msg_id,
      conversation_id: selectedConversation.id,
      sender_id: currentUser.id,
      type: 'text',
      content,
      status: 'sending',
      created_at: new Date().toISOString(),
      sender: currentUser
    };

    setMessages(prev => [...prev, tempMessage]);
    setInputMessage('');

    try {
      const response = await messageAPI.sendMessage({
        conversation_id: selectedConversation.id,
        type: 'text',
        content,
        client_msg_id
      });

      if (response.data.code === 0) {
        setMessages(prev => prev.map(msg =>
          msg.id === client_msg_id ? { ...response.data.data, status: 'sent' } : msg
        ));
      }
    } catch (error) {
      console.error('发送消息失败:', error);
      setMessages(prev => prev.map(msg =>
        msg.id === client_msg_id ? { ...msg, status: 'failed' } : msg
      ));
      message.error('消息发送失败');
    }
  };

  const handleSearchUser = async (value: string) => {
    setSearchUser(value);
    if (value.trim()) {
      try {
        const response = await userAPI.search({ q: value });
        if (response.data.code === 0) {
          setSearchResults(response.data.data.list);
        }
      } catch (error) {
        console.error('搜索用户失败:', error);
      }
    } else {
      setSearchResults([]);
    }
  };

  const startChatWithUser = async (user: any) => {
    try {
      const response = await conversationAPI.getOrCreatePrivate({
        target_user_id: user.id
      });
      if (response.data.code === 0) {
        const newConversation = {
          ...response.data.data,
          name: user.nickname || user.username,
          avatar_url: user.avatar_url,
          unread_count: 0
        };
        setConversations(prev => {
          const exists = prev.find(c => c.id === newConversation.id);
          return exists ? prev : [newConversation, ...prev];
        });
        setSelectedConversation(newConversation);
        await loadMessages(newConversation.id);
        setSearchUser('');
        setSearchResults([]);
      }
    } catch (error) {
      console.error('创建会话失败:', error);
    }
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim() || selectedMembers.length === 0) {
      message.error('请输入群组名称并选择成员');
      return;
    }

    try {
      const response = await groupAPI.createGroup({
        name: groupName,
        member_ids: selectedMembers
      });
      if (response.data.code === 0) {
        message.success('群组创建成功');
        setShowCreateGroup(false);
        setGroupName('');
        setSelectedMembers([]);
        await loadConversations();
      }
    } catch (error) {
      console.error('创建群组失败:', error);
      message.error('创建群组失败');
    }
  };

  const addReaction = (messageId: string, emoji: string) => {
    wsService.send('reaction_add', {
      message_id: messageId,
      emoji
    });
  };

  const openThread = (message: any) => {
    setSelectedThreadMessage(message);
    setThreadReplies([]);
    setShowThreadPanel(true);
  };

  const sendThreadReply = (content: string) => {
    if (!selectedThreadMessage) return;
    wsService.send('thread_reply', {
      root_message_id: selectedThreadMessage.id,
      conversation_id: selectedConversation?.id,
      content: { text: content }
    });
  };

  const pinMessage = (messageId: string) => {
    wsService.send('message_pin', {
      message_id: messageId,
      conversation_id: selectedConversation?.id
    });
    message.success('消息已置顶');
  };

  const recallMessage = (messageId: string) => {
    Modal.confirm({
      title: '确认撤回',
      content: '确定要撤回这条消息吗？',
      onOk: () => {
        wsService.send('message_recall', { message_id: messageId });
        message.success('消息已撤回');
      }
    });
  };

  const startCall = (type: 'audio' | 'video') => {
    setCallType(type);
    setShowVideoCall(true);
    wsService.send('call_invite', {
      conversation_id: selectedConversation?.id,
      type
    });
  };

  const acceptCall = () => {
    wsService.send('call_accept', {});
    setIncomingCall(null);
    setShowVideoCall(true);
  };

  const rejectCall = () => {
    wsService.send('call_reject', {});
    setIncomingCall(null);
  };

  const endCall = () => {
    wsService.send('call_end', {});
    setShowVideoCall(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedConversation) return;

    setUploading(true);
    try {
      const response = await fileAPI.uploadFile(file);
      if (response.data.code === 0) {
        const fileData = response.data.data;
        const isImage = file.type.startsWith('image/');
        
        await messageAPI.sendMessage({
          conversation_id: selectedConversation.id,
          type: isImage ? 'image' : 'file',
          content: {
            file_id: fileData.id,
            filename: fileData.filename,
            file_size: fileData.file_size,
            url: fileData.url,
            mime_type: fileData.mime_type
          }
        });
        message.success('文件发送成功');
      }
    } catch (error) {
      console.error('文件上传失败:', error);
      message.error('文件上传失败');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleLogout = () => {
    Modal.confirm({
      title: '确认退出',
      content: '确定要退出登录吗？',
      onOk: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        wsService.disconnect();
        navigate('/login');
      }
    });
  };

  const renderMessageContent = (message: Message) => {
    if (message.type === 'system' && message.content?.type === 'recall') {
      return <div className="text-gray-400 text-sm italic">{message.content.text}</div>;
    }

    switch (message.type) {
      case 'text':
        return <div className="text-gray-800">{message.content.text}</div>;
      case 'image':
        return (
          <img
            src={message.content.url}
            alt="图片"
            className="max-w-sm rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
          />
        );
      case 'file':
        return (
          <a
            href={message.content.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 hover:underline flex items-center gap-2"
          >
            <PaperClipOutlined />
            {message.content.filename}
          </a>
        );
      case 'card':
        return (
          <BotMessageCard
            cardData={message.content}
            onAction={(actionType, value) => {
              wsService.send('bot_action', { actionType, value });
            }}
          />
        );
      case 'system':
        return (
          <div className="text-gray-400 text-sm text-center py-2">
            {message.content.text}
          </div>
        );
      default:
        return <div className="text-gray-500">不支持的消息类型</div>;
    }
  };

  const getMessageMenu = (message: Message) => (
    <Menu>
      <Menu.Item key="reaction" icon={<SmileOutlined />}>
        <MessageReactionPicker onSelect={(emoji) => addReaction(message.id, emoji)} />
      </Menu.Item>
      <Menu.Item key="thread" icon={<CommentOutlined />} onClick={() => openThread(message)}>
        回复线程
      </Menu.Item>
      <Menu.Item key="pin" icon={<PushpinOutlined />} onClick={() => pinMessage(message.id)}>
        置顶消息
      </Menu.Item>
      {message.sender_id === currentUser?.id && (
        <Menu.Item key="recall" icon={<RollbackOutlined />} onClick={() => recallMessage(message.id)}>
          撤回消息
        </Menu.Item>
      )}
    </Menu>
  );

  const userMenu = (
    <Menu>
      <Menu.Item key="profile" icon={<UserOutlined />}>
        个人设置
      </Menu.Item>
      <Menu.Item key="logout" icon={<LogoutOutlined />} onClick={handleLogout}>
        退出登录
      </Menu.Item>
    </Menu>
  );

  return (
    <Layout className="h-screen">
      <Sider width={280} className="bg-white border-r border-gray-200">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <Title level={4} className="m-0">消息</Title>
            <Tooltip title="创建群组">
              <Button
                type="text"
                icon={<PlusOutlined />}
                onClick={() => setShowCreateGroup(true)}
              />
            </Tooltip>
          </div>
          <Input
            prefix={<SearchOutlined />}
            placeholder="搜索用户"
            value={searchUser}
            onChange={(e) => handleSearchUser(e.target.value)}
          />
        </div>

        {searchResults.length > 0 && (
          <div className="border-b border-gray-200 max-h-40 overflow-y-auto">
            <List
              dataSource={searchResults}
              renderItem={(user) => (
                <List.Item
                  className="cursor-pointer hover:bg-gray-50 px-4 py-2"
                  onClick={() => startChatWithUser(user)}
                >
                  <Space>
                    <Avatar src={user.avatar_url} icon={<UserOutlined />} />
                    <div>
                      <div>{user.nickname || user.username}</div>
                      {user.department_name && (
                        <Text type="secondary" className="text-xs">
                          {user.department_name}
                        </Text>
                      )}
                    </div>
                  </Space>
                </List.Item>
              )}
            />
          </div>
        )}

        <div className="overflow-y-auto" style={{ height: 'calc(100vh - 130px)' }}>
          <List
            dataSource={conversations}
            renderItem={(conversation) => (
              <List.Item
                className={`cursor-pointer px-4 py-3 hover:bg-gray-50 ${
                  selectedConversation?.id === conversation.id ? 'bg-blue-50' : ''
                }`}
                onClick={() => selectConversation(conversation)}
              >
                <div className="w-full flex items-center gap-3">
                  <Badge count={conversation.unread_count} size="small">
                    <Avatar
                      src={conversation.avatar_url}
                      icon={conversation.type === 'group' ? <TeamOutlined /> : <UserOutlined />}
                    />
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center">
                      <Text strong className="block truncate">
                        {conversation.name}
                      </Text>
                      {conversation.last_message && (
                        <Text type="secondary" className="text-xs">
                          {new Date(conversation.last_message.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </Text>
                      )}
                    </div>
                    {conversation.last_message && (
                      <Text type="secondary" className="text-xs block truncate">
                        {conversation.last_message.content.text || '图片/文件'}
                      </Text>
                    )}
                  </div>
                </div>
              </List.Item>
            )}
          />
        </div>
      </Sider>

      <Layout>
        <Header className="bg-white border-b border-gray-200 px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar
              src={selectedConversation?.avatar_url}
              icon={selectedConversation?.type === 'group' ? <TeamOutlined /> : <UserOutlined />}
            />
            <div>
              <Text strong>{selectedConversation?.name || '选择一个会话'}</Text>
              {selectedConversation && (
                <Text type="secondary" className="text-xs block">
                  {selectedConversation.type === 'group' ? '群聊' : '私聊'}
                </Text>
              )}
            </div>
          </div>
          <div className="flex items-center gap-4">
            {selectedConversation && (
              <Space>
                <Tooltip title="语音通话">
                  <Button
                    type="text"
                    icon={<PhoneOutlined />}
                    onClick={() => startCall('audio')}
                  />
                </Tooltip>
                <Tooltip title="视频通话">
                  <Button
                    type="text"
                    icon={<VideoCameraOutlined />}
                    onClick={() => startCall('video')}
                  />
                </Tooltip>
              </Space>
            )}
            <Dropdown overlay={userMenu}>
              <div className="flex items-center gap-2 cursor-pointer">
                <Avatar src={currentUser?.avatar_url} icon={<UserOutlined />} />
                <Text>{currentUser?.nickname || currentUser?.username}</Text>
              </div>
            </Dropdown>
          </div>
        </Header>

        <Content className="bg-gray-50 overflow-y-auto" style={{ height: 'calc(100vh - 140px)' }}>
          {selectedConversation ? (
            <div className="p-6">
              <PinnedMessages
                pinnedMessages={pinnedMessages}
                onMessageClick={(messageId) => {
                  const element = document.getElementById(`message-${messageId}`);
                  element?.scrollIntoView({ behavior: 'smooth' });
                }}
              />
              
              <div className="space-y-4 mt-4">
                {messages.map((message) => {
                  const isOwn = message.sender_id === currentUser?.id;
                  const reactions = messageReactions.get(message.id) || [];
                  
                  if (message.type === 'system') {
                    return (
                      <div key={message.id} className="flex justify-center">
                        {renderMessageContent(message)}
                      </div>
                    );
                  }
                  
                  return (
                    <div
                      key={message.id}
                      id={`message-${message.id}`}
                      className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`flex gap-3 max-w-lg ${isOwn ? 'flex-row-reverse' : ''}`}>
                        <Avatar
                          src={message.sender?.avatar_url}
                          icon={<UserOutlined />}
                          size="small"
                        />
                        <div>
                          {!isOwn && (
                            <Text type="secondary" className="text-xs block mb-1">
                              {message.sender?.nickname || message.sender?.username}
                            </Text>
                          )}
                          <div className="relative group">
                            <div
                              className={`rounded-lg px-4 py-2 ${
                                isOwn
                                  ? 'bg-blue-500 text-white'
                                  : 'bg-white border border-gray-200'
                              }`}
                            >
                              {renderMessageContent(message)}
                            </div>
                            
                            {reactions.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {reactions.map((reaction, idx) => (
                                  <Tooltip key={idx} title={reaction.user?.nickname || '用户'}>
                                    <span className="bg-gray-100 rounded-full px-2 py-0.5 text-sm cursor-pointer hover:bg-gray-200">
                                      {reaction.emoji}
                                    </span>
                                  </Tooltip>
                                ))}
                              </div>
                            )}
                            
                            <Dropdown
                              overlay={getMessageMenu(message)}
                              trigger={['hover']}
                              placement={isOwn ? 'bottomLeft' : 'bottomRight'}
                            >
                              <span className="absolute top-0 right-0 opacity-0 group-hover:opacity-100 cursor-pointer p-1 text-gray-400 hover:text-gray-600">
                                <MoreOutlined />
                              </span>
                            </Dropdown>
                          </div>
                          <Text type="secondary" className="text-xs block mt-1">
                            {new Date(message.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                            {isOwn && ` · ${message.status === 'sent' ? '已发送' : message.status === 'sending' ? '发送中' : '失败'}`}
                          </Text>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
              
              {typingUsers.size > 0 && (
                <div className="text-gray-400 text-sm mt-2">
                  {Array.from(typingUsers.values()).join(', ')} 正在输入...
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex items-center justify-center">
              <div className="text-center text-gray-400">
                <MessageOutlined style={{ fontSize: 64, marginBottom: 16 }} />
                <p>选择一个会话开始聊天</p>
              </div>
            </div>
          )}
        </Content>

        {selectedConversation && (
          <div className="bg-white border-t border-gray-200 p-4">
            <div className="flex items-end gap-3">
              <input
                type="file"
                id="file-upload"
                className="hidden"
                onChange={handleFileUpload}
                disabled={uploading}
              />
              <label htmlFor="file-upload">
                <Button
                  icon={<PaperClipOutlined />}
                  loading={uploading}
                  disabled={uploading}
                  className="cursor-pointer"
                />
              </label>
              <Popover
                content={
                  <EmojiPicker
                    visible={true}
                    onSelect={(emoji) => {
                      setInputMessage(prev => prev + emoji);
                      setShowEmojiPicker(false);
                    }}
                    onClose={() => setShowEmojiPicker(false)}
                  />
                }
                trigger="click"
                open={showEmojiPicker}
                onOpenChange={setShowEmojiPicker}
                placement="topLeft"
              >
                <Button icon={<SmileOutlined />} />
              </Popover>
              <TextArea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onFocus={() => {
                  wsService.sendTyping(selectedConversation.id, true);
                }}
                onBlur={() => {
                  wsService.sendTyping(selectedConversation.id, false);
                }}
                placeholder="输入消息..."
                autoSize={{ minRows: 1, maxRows: 4 }}
                onPressEnter={(e) => {
                  if (!e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                    wsService.sendTyping(selectedConversation.id, false);
                  }
                }}
                className="flex-1"
              />
              <Button
                type="primary"
                icon={<SendOutlined />}
                onClick={sendMessage}
                disabled={!inputMessage.trim()}
              >
                发送
              </Button>
            </div>
          </div>
        )}

        {showVideoCall && (
          <VideoCallPanel
            visible={showVideoCall}
            callType={callType}
            callerName={currentUser?.nickname || '我'}
            callerAvatar={currentUser?.avatar_url}
            onAccept={() => {}}
            onReject={endCall}
            onEnd={endCall}
          />
        )}

        {incomingCall && (
          <VideoCallPanel
            visible={true}
            callType={incomingCall.type}
            callerName={incomingCall.callerName}
            callerAvatar={incomingCall.callerAvatar}
            onAccept={acceptCall}
            onReject={rejectCall}
            onEnd={endCall}
            isIncoming={true}
          />
        )}

        <ThreadPanel
          visible={showThreadPanel}
          rootMessage={selectedThreadMessage}
          replies={threadReplies}
          currentUser={currentUser}
          onClose={() => setShowThreadPanel(false)}
          onSendReply={sendThreadReply}
        />
      </Layout>

      <Modal
        title="创建群组"
        open={showCreateGroup}
        onOk={handleCreateGroup}
        onCancel={() => setShowCreateGroup(false)}
      >
        <div className="space-y-4">
          <div>
            <label className="block mb-2">群组名称</label>
            <Input
              placeholder="请输入群组名称"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
          </div>
          <div>
            <label className="block mb-2">选择成员</label>
            <Select
              mode="multiple"
              placeholder="选择群组成员"
              value={selectedMembers}
              onChange={setSelectedMembers}
              className="w-full"
            >
              {allUsers
                .filter((user) => user.id !== currentUser?.id)
                .map((user) => (
                  <Option key={user.id} value={user.id}>
                    {user.nickname || user.username}
                  </Option>
                ))}
            </Select>
          </div>
        </div>
      </Modal>
    </Layout>
  );
};

export default Chat;