import React from 'react';
import { Card, Button, Space, Typography, Select, DatePicker, Input } from 'antd';
import { RobotOutlined } from '@ant-design/icons';

const { Text, Title, Paragraph } = Typography;
const { Option } = Select;

interface CardAction {
  type: 'button' | 'select' | 'date' | 'input';
  label: string;
  value?: string;
  options?: { label: string; value: string }[];
  placeholder?: string;
}

interface BotMessageCardProps {
  cardData: {
    title?: string;
    description?: string;
    image_url?: string;
    actions?: CardAction[];
  };
  onAction?: (actionType: string, value: any) => void;
}

const BotMessageCard: React.FC<BotMessageCardProps> = ({ cardData, onAction }) => {
  const handleButtonClick = (value: string) => {
    onAction?.('button', value);
  };

  const handleSelectChange = (value: string) => {
    onAction?.('select', value);
  };

  const handleDateChange = (date: any, dateString: string) => {
    onAction?.('date', dateString);
  };

  const handleInputSubmit = (e: React.FormEvent<HTMLInputElement>) => {
    onAction?.('input', e.currentTarget.value);
  };

  return (
    <Card
      size="small"
      className="max-w-sm border-blue-200"
      extra={<RobotOutlined className="text-blue-500" />}
    >
      {cardData.title && (
        <Title level={5} className="mb-2">{cardData.title}</Title>
      )}
      {cardData.description && (
        <Paragraph className="text-sm mb-3">{cardData.description}</Paragraph>
      )}
      {cardData.image_url && (
        <img
          src={cardData.image_url}
          alt="卡片图片"
          className="w-full rounded mb-3"
        />
      )}
      {cardData.actions && cardData.actions.length > 0 && (
        <Space direction="vertical" className="w-full">
          {cardData.actions.map((action, index) => {
            switch (action.type) {
              case 'button':
                return (
                  <Button
                    key={index}
                    type="primary"
                    block
                    onClick={() => handleButtonClick(action.value || '')}
                  >
                    {action.label}
                  </Button>
                );
              case 'select':
                return (
                  <Select
                    key={index}
                    placeholder={action.placeholder || '请选择'}
                    className="w-full"
                    onChange={handleSelectChange}
                  >
                    {action.options?.map((opt) => (
                      <Option key={opt.value} value={opt.value}>
                        {opt.label}
                      </Option>
                    ))}
                  </Select>
                );
              case 'date':
                return (
                  <DatePicker
                    key={index}
                    placeholder={action.placeholder || '选择日期'}
                    className="w-full"
                    onChange={handleDateChange}
                  />
                );
              case 'input':
                return (
                  <Input
                    key={index}
                    placeholder={action.placeholder || '输入内容'}
                    onPressEnter={handleInputSubmit}
                  />
                );
              default:
                return null;
            }
          })}
        </Space>
      )}
    </Card>
  );
};

export default BotMessageCard;
