import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  Switch,
  message,
  Popconfirm,
  Tag,
  Card
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, PlayCircleOutlined, PauseCircleOutlined, RollbackOutlined } from '@ant-design/icons';
import axios from '../services/api';

interface CanaryRule {
  id: string;
  routeId: string;
  name: string;
  versionTag: string;
  trafficPercent: number;
  targetUrl?: string;
  serviceName?: string;
  matchConditions: any[];
  monitorConfig: any;
  status: 'draft' | 'running' | 'paused' | 'rolledback';
  createdAt: string;
}

const Canary: React.FC = () => {
  const [rules, setRules] = useState<CanaryRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingRule, setEditingRule] = useState<CanaryRule | null>(null);
  const [routes, setRoutes] = useState<any[]>([]);
  const [form] = Form.useForm();

  const fetchData = async () => {
    try {
      const [rulesRes, routesRes] = await Promise.all([
        axios.get('/canary-rules'),
        axios.get('/routes')
      ]);
      setRules(rulesRes.data);
      setRoutes(routesRes.data);
    } catch (error) {
      message.error('获取数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAdd = () => {
    setEditingRule(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: CanaryRule) => {
    setEditingRule(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await axios.delete(`/canary-rules/${id}`);
      message.success('删除成功');
      fetchData();
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingRule) {
        await axios.put(`/canary-rules/${editingRule.id}`, values);
        message.success('更新成功');
      } else {
        await axios.post('/canary-rules', values);
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchData();
    } catch (error: any) {
      message.error(error.response?.data?.error || '操作失败');
    }
  };

  const handlePause = async (id: string) => {
    try {
      await axios.post(`/canary-rules/${id}/pause`);
      message.success('已暂停');
      fetchData();
    } catch (error) {
      message.error('暂停失败');
    }
  };

  const handleResume = async (id: string) => {
    try {
      await axios.post(`/canary-rules/${id}/resume`);
      message.success('已恢复');
      fetchData();
    } catch (error) {
      message.error('恢复失败');
    }
  };

  const handleRollback = async (id: string) => {
    try {
      await axios.post(`/canary-rules/${id}/rollback`);
      message.success('已回滚');
      fetchData();
    } catch (error) {
      message.error('回滚失败');
    }
  };

  const getStatusTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      draft: { color: 'default', text: '草稿' },
      running: { color: 'green', text: '运行中' },
      paused: { color: 'orange', text: '已暂停' },
      rolledback: { color: 'red', text: '已回滚' }
    };
    const { color, text } = statusMap[status] || { color: 'default', text: status };
    return <Tag color={color}>{text}</Tag>;
  };

  const columns = [
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '版本标签', dataIndex: 'versionTag', key: 'versionTag' },
    {
      title: '流量比例',
      dataIndex: 'trafficPercent',
      key: 'trafficPercent',
      render: (percent: number) => `${percent}%`
    },
    {
      title: '目标地址',
      dataIndex: 'targetUrl',
      key: 'targetUrl',
      render: (url: string, record: CanaryRule) => url || record.serviceName || '-'
    },
    { title: '状态', dataIndex: 'status', key: 'status', render: getStatusTag },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: CanaryRule) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          {record.status === 'running' ? (
            <Button type="link" size="small" icon={<PauseCircleOutlined />} onClick={() => handlePause(record.id)}>
              暂停
            </Button>
          ) : record.status === 'paused' ? (
            <Button type="link" size="small" icon={<PlayCircleOutlined />} onClick={() => handleResume(record.id)}>
              恢复
            </Button>
          ) : null}
          {record.status === 'running' && (
            <Popconfirm title="确定要回滚这个灰度规则吗？" onConfirm={() => handleRollback(record.id)}>
              <Button type="link" size="small" danger icon={<RollbackOutlined />}>
                回滚
              </Button>
            </Popconfirm>
          )}
          <Popconfirm title="确定要删除这个灰度规则吗？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <Card>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>灰度发布管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新建灰度规则
        </Button>
      </div>
      <Table
        columns={columns}
        dataSource={rules}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />
      <Modal
        title={editingRule ? '编辑灰度规则' : '新建灰度规则'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={700}
      >
        <Form form={form} layout="vertical" initialValues={{ trafficPercent: 10, status: 'draft' }}>
          <Form.Item name="name" label="规则名称" rules={[{ required: true }]}>
            <Input placeholder="请输入规则名称" />
          </Form.Item>
          <Form.Item name="routeId" label="关联路由" rules={[{ required: true }]}>
            <Select placeholder="请选择路由">
              {routes.map(route => (
                <Select.Option key={route.id} value={route.id}>{route.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="versionTag" label="版本标签" rules={[{ required: true }]}>
            <Input placeholder="例如: v2.0.0" />
          </Form.Item>
          <Form.Item name="trafficPercent" label="流量比例(%)" rules={[{ required: true }]}>
            <InputNumber min={0} max={100} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="目标配置">
            <Space>
              <Form.Item name="targetUrl" noStyle>
                <Input placeholder="目标URL (例如: http://localhost:8081)" style={{ width: 300 }} />
              </Form.Item>
              <span>或</span>
              <Form.Item name="serviceName" noStyle>
                <Input placeholder="服务名称 (service://)" style={{ width: 200 }} />
              </Form.Item>
            </Space>
          </Form.Item>
          <Form.Item name="status" label="状态" valuePropName="checked">
            <Switch checkedChildren="运行" unCheckedChildren="草稿" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default Canary;
