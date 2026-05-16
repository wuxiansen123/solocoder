import React from 'react';
import { Tag, Avatar, Tooltip, Space } from 'antd';
import { PushpinOutlined, UserOutlined } from '@ant-design/icons';

interface PinnedMessage {
  id: string;
  message_id: string;
  conversation_id: string;
  pinned_by: string;
  created_at: string;
  message?: {
    id: string;
    sender_id: string;
    content: any;
    created_at: string;
    sender?: {
      nickname: string;
      avatar_url?: string;
    };
  };
}

interface PinnedMessagesProps {
  pinnedMessages: PinnedMessage[];
  onMessageClick: (messageId: string) => void;
}

const PinnedMessages: React.FC<PinnedMessagesProps> = ({ pinnedMessages, onMessageClick }) => {
  if (pinnedMessages.length === 0) return null;

  return (
    <div className="bg-yellow-50 border-b border-yellow-200 p-3">
      <div className="flex items-center gap-2 mb-2">
        <PushpinOutlined className="text-yellow-600" />
        <span className="text-sm font-medium text-yellow-700">置顶消息 ({pinnedMessages.length})</span>
      </div>
      <div className="space-y-2">
        {pinnedMessages.slice(0, 3).map((pinned) => (
          <div
            key={pinned.id}
            className="flex items-center gap-2 p-2 bg-white rounded cursor-pointer hover:bg-yellow-100 transition-colors"
            onClick={() => pinned.message && onMessageClick(pinned.message_id)}
          >
            <Avatar
              size={24}
              src={pinned.message?.sender?.avatar_url}
              icon={<UserOutlined />}
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs text-gray-500">{pinned.message?.sender?.nickname}</div>
              <div className="text-sm truncate text-gray-700">
                {pinned.message?.content?.text || '图片/文件消息'}
              </div>
            </div>
          </div>
        ))}
        {pinnedMessages.length > 3 && (
          <div className="text-xs text-yellow-600 text-center cursor-pointer hover:underline">
            还有 {pinnedMessages.length - 3} 条置顶消息
          </div>
        )}
      </div>
    </div>
  );
};

export default PinnedMessages;
