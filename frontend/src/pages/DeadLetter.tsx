import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Space,
  Tag,
  message,
  Row,
  Col,
  Select,
} from 'antd';
import { RestOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { monitorApi } from '../services/api';
import { DeadLetterQueue } from '../types';

const { Option } = Select;

const DeadLetter: React.FC = () => {
  const [data, setDeadLetterData] = useState<DeadLetterQueue[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();

  const fetchData = async () => {
    setLoading(true);
    try {
      const result = await monitorApi.getDeadLetterQueue({ page: 1, pageSize: 100, status: statusFilter });
      setDeadLetterData(result.list);
    } catch (error) {
      message.error('获取死信队列失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter]);

  const handleRetry = async (id: string) => {
    try {
      await monitorApi.retryDeadLetter(id);
      message.success('重试成功');
      fetchData();
    } catch (error) {
      message.error('重试失败');
    }
  };

  const getStatusTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      pending: { color: 'default', text: '待处理' },
      retrying: { color: 'orange', text: '重试中' },
      resolved: { color: 'green', text: '已解决' },
      failed: { color: 'red', text: '失败' },
    };
    const { color, text } = statusMap[status] || { color: 'default', text: status };
    return <Tag color={color}>{text}</Tag>;
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 80, ellipsis: true },
    {
      title: '任务名称',
      dataIndex: 'task',
      key: 'task',
      render: (task: any) => task?.name || '-',
    },
    {
      title: '数据内容',
      dataIndex: 'data',
      key: 'data',
      render: (data: any) => (
        <div style={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {JSON.stringify(data)}
        </div>
      ),
    },
    { title: '失败原因', dataIndex: 'failureReason', key: 'failureReason', ellipsis: true },
    { title: '重试次数', dataIndex: 'retryCount', key: 'retryCount' },
    { title: '状态', dataIndex: 'status', key: 'status', render: getStatusTag },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: DeadLetterQueue) => (
        <Space>
          {record.status !== 'resolved' && (
            <Button type="link" icon={<RestOutlined />} onClick={() => handleRetry(record.id)}>
              重试
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
        <Col>
          <h2 style={{ margin: 0 }}>死信队列</h2>
        </Col>
        <Col>
          <Space>
            <Select
              style={{ width: 150 }}
              placeholder="状态筛选"
              allowClear
              onChange={setStatusFilter}
            >
              <Option value="pending">待处理</Option>
              <Option value="retrying">重试中</Option>
              <Option value="resolved">已解决</Option>
              <Option value="failed">失败</Option>
            </Select>
            <Button onClick={fetchData}>刷新</Button>
          </Space>
        </Col>
      </Row>

      <Card>
        <Table
          columns={columns}
          dataSource={data}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>
    </div>
  );
};

export default DeadLetter;
