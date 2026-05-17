import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  message,
  Popconfirm,
  Tag,
  Card,
  Select,
  InputNumber,
  Switch
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SyncOutlined } from '@ant-design/icons';
import axios from '../services/api';

interface MirrorRule {
  id: string;
  routeId: string;
  mirrorTarget: string;
  mirrorPercent: number;
  filters?: any;
  enabled: boolean;
  createdAt: string;
}

const Mirror: React.FC = () => {
  const [rules, setRules] = useState<MirrorRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingRule, setEditingRule] = useState<MirrorRule | null>(null);
  const [routes, setRoutes] = useState<any[]>([]);
  const [form] = Form.useForm();

  const fetchData = async () => {
    try {
      const [rulesRes, routesRes] = await Promise.all([
        axios.get('/mirror-rules'),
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

  const handleEdit = (record: MirrorRule) => {
    setEditingRule(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await axios.delete(`/mirror-rules/${id}`);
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
        await axios.put(`/mirror-rules/${editingRule.id}`, values);
        message.success('更新成功');
      } else {
        await axios.post('/mirror-rules', values);
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchData();
    } catch (error: any) {
      message.error(error.response?.data?.error || '操作失败');
    }
  };

  const handleToggle = async (record: MirrorRule) => {
    try {
      await axios.post(`/mirror-rules/${record.id}/toggle`);
      message.success('状态已更新');
      fetchData();
    } catch (error) {
      message.error('更新失败');
    }
  };

  const columns = [
    { title: '镜像目标', dataIndex: 'mirrorTarget', key: 'mirrorTarget', ellipsis: true },
    {
      title: '关联路由',
      dataIndex: 'routeId',
      key: 'routeId',
      render: (routeId: string) => {
        const route = routes.find(r => r.id === routeId);
        return route ? route.name : routeId;
      }
    },
    {
      title: '流量比例',
      dataIndex: 'mirrorPercent',
      key: 'mirrorPercent',
      render: (percent: number) => `${percent}%`
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean) => <Tag color={enabled ? 'green' : 'red'}>{enabled ? '启用' : '禁用'}</Tag>
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: MirrorRule) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Button type="link" size="small" onClick={() => handleToggle(record)}>
            {record.enabled ? '禁用' : '启用'}
          </Button>
          <Popconfirm title="确定要删除这个镜像规则吗？" onConfirm={() => handleDelete(record.id)}>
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
        <h2 style={{ margin: 0 }}>流量镜像管理</h2>
        <Space>
          <Button icon={<SyncOutlined />} onClick={fetchData}>
            刷新
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            新建镜像规则
          </Button>
        </Space>
      </div>
      <Table
        columns={columns}
        dataSource={rules}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />
      <Modal
        title={editingRule ? '编辑镜像规则' : '新建镜像规则'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical" initialValues={{ mirrorPercent: 100, enabled: true }}>
          <Form.Item name="routeId" label="关联路由" rules={[{ required: true }]}>
            <Select placeholder="请选择路由">
              {routes.map(route => (
                <Select.Option key={route.id} value={route.id}>{route.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="mirrorTarget" label="镜像目标地址" rules={[{ required: true }]}>
            <Input placeholder="例如: http://localhost:8081" />
          </Form.Item>
          <Form.Item name="mirrorPercent" label="流量比例(%)" rules={[{ required: true }]}>
            <InputNumber min={0} max={100} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="enabled" label="启用状态" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default Mirror;
