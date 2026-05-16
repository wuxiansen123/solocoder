import React, { useState } from 'react';
import { Popover, Tooltip } from 'antd';
import { SmileOutlined } from '@ant-design/icons';
import EmojiPicker from './EmojiPicker';

interface MessageReactionPickerProps {
  onSelect: (emoji: string) => void;
}

const MessageReactionPicker: React.FC<MessageReactionPickerProps> = ({ onSelect }) => {
  const [visible, setVisible] = useState(false);

  const handleEmojiSelect = (emoji: string) => {
    onSelect(emoji);
    setVisible(false);
  };

  return (
    <Popover
      content={
        <div className="p-2">
          <EmojiPicker
            visible={true}
            onSelect={handleEmojiSelect}
            onClose={() => setVisible(false)}
          />
        </div>
      }
      trigger="click"
      open={visible}
      onOpenChange={setVisible}
      placement="top"
    >
      <Tooltip title="添加表情">
        <span className="cursor-pointer text-gray-400 hover:text-blue-500 transition-colors">
          <SmileOutlined />
        </span>
      </Tooltip>
    </Popover>
  );
};

export default MessageReactionPicker;
