import React, { useState, useEffect, useRef } from 'react';
import { Drawer, Avatar, Input, Button, List, Space, Typography, Tooltip } from 'antd';
import { SendOutlined, UserOutlined, CloseOutlined } from '@ant-design/icons';

const { Text, Title } = Typography;
const { TextArea } = Input;

interface ThreadReply {
  id: string;
  root_message_id: string;
  sender_id: string;
  content: any;
  created_at: string;
  sender?: {
    id: string;
    username: string;
    nickname: string;
    avatar_url?: string;
  };
}

interface ThreadPanelProps {
  visible: boolean;
  rootMessage: any;
  replies: ThreadReply[];
  currentUser: any;
  onClose: () => void;
  onSendReply: (content: string) => void;
}

const ThreadPanel: React.FC<ThreadPanelProps> = ({
  visible,
  rootMessage,
  replies,
  currentUser,
  onClose,
  onSendReply
}) => {
  const [replyContent, setReplyContent] = useState('');
  const repliesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollToBottom();
  }, [replies]);

  const scrollToBottom = () => {
    repliesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendReply = () => {
    if (!replyContent.trim()) return;
    onSendReply(replyContent.trim());
    setReplyContent('');
  };

  const renderReplyContent = (content: any) => {
    if (content?.text) {
      return <div className="text-gray-800">{content.text}</div>;
    }
    return <div className="text-gray-500">不支持的消息类型</div>;
  };

  return (
    <Drawer
      title={
        <div className="flex items-center justify-between">
          <Title level={5} className="m-0">话题线程</Title>
          <Tooltip title="关闭">
            <Button
              type="text"
              icon={<CloseOutlined />}
              onClick={onClose}
            />
          </Tooltip>
        </div>
      }
      placement="right"
      width={400}
      open={visible}
      onClose={onClose}
      closable={false}
    >
      {rootMessage && (
        <div className="border-b border-gray-200 pb-4 mb-4">
          <div className="flex gap-3">
            <Avatar
              src={rootMessage.sender?.avatar_url}
              icon={<UserOutlined />}
              size="small"
            />
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <Text strong>{rootMessage.sender?.nickname || rootMessage.sender?.username}</Text>
                <Text type="secondary" className="text-xs">
                  {new Date(rootMessage.created_at).toLocaleString()}
                </Text>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                {renderReplyContent(rootMessage.content)}
              </div>
              <div className="mt-2 text-xs text-gray-400">
                {replies.length} 条回复
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="overflow-y-auto" style={{ height: 'calc(100vh - 250px)' }}>
        <List
          dataSource={replies}
          renderItem={(reply) => {
            const isOwn = reply.sender_id === currentUser?.id;
            return (
              <List.Item className="border-none py-2">
                <div className={`flex gap-3 w-full ${isOwn ? 'flex-row-reverse' : ''}`}>
                  <Avatar
                    src={reply.sender?.avatar_url}
                    icon={<UserOutlined />}
                    size="small"
                  />
                  <div className={`max-w-xs ${isOwn ? 'text-right' : ''}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <Text type="secondary" className="text-xs">
                        {reply.sender?.nickname || reply.sender?.username}
                      </Text>
                      <Text type="secondary" className="text-xs">
                        {new Date(reply.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </Text>
                    </div>
                    <div
                      className={`rounded-lg px-3 py-2 inline-block ${
                        isOwn
                          ? 'bg-blue-500 text-white text-left'
                          : 'bg-gray-100'
                      }`}
                    >
                      {renderReplyContent(reply.content)}
                    </div>
                  </div>
                </div>
              </List.Item>
            );
          }}
        />
        <div ref={repliesEndRef} />
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-200">
        <div className="flex items-end gap-2">
          <TextArea
            value={replyContent}
            onChange={(e) => setReplyContent(e.target.value)}
            placeholder="输入回复..."
            autoSize={{ minRows: 1, maxRows: 3 }}
            onPressEnter={(e) => {
              if (!e.shiftKey) {
                e.preventDefault();
                handleSendReply();
              }
            }}
            className="flex-1"
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSendReply}
            disabled={!replyContent.trim()}
          />
        </div>
      </div>
    </Drawer>
  );
};

export default ThreadPanel;
