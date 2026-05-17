import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  InputNumber,
  message,
  Popconfirm,
  Tag,
  Card,
  Row,
  Col
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, PoweroffOutlined } from '@ant-design/icons';
import { routesAPI } from '../services/api';

interface Route {
  id: string;
  name: string;
  domain?: string;
  pathPrefix: string;
  targetUrl: string;
  lbStrategy: string;
  timeoutMs: number;
  enabled: boolean;
  plugins: string[];
  priority: number;
}

const Routes: React.FC = () => {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingRoute, setEditingRoute] = useState<Route | null>(null);
  const [form] = Form.useForm();

  const fetchRoutes = async () => {
    try {
      const response = await routesAPI.getAll();
      setRoutes(response.data);
    } catch (error) {
      message.error('获取路由列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoutes();
  }, []);

  const handleAdd = () => {
    setEditingRoute(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: Route) => {
    setEditingRoute(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await routesAPI.delete(id);
      message.success('删除成功');
      fetchRoutes();
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleToggle = async (record: Route) => {
    try {
      if (record.enabled) {
        await routesAPI.disable(record.id);
      } else {
        await routesAPI.enable(record.id);
      }
      message.success('状态更新成功');
      fetchRoutes();
    } catch (error) {
      message.error('状态更新失败');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingRoute) {
        await routesAPI.update(editingRoute.id, values);
        message.success('更新成功');
      } else {
        await routesAPI.create(values);
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchRoutes();
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      message.error(editingRoute ? '更新失败' : '创建失败');
    }
  };

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name'
    },
    {
      title: '域名',
      dataIndex: 'domain',
      key: 'domain',
      render: (domain: string) => domain || '-'
    },
    {
      title: '路径前缀',
      dataIndex: 'pathPrefix',
      key: 'pathPrefix'
    },
    {
      title: '目标地址',
      dataIndex: 'targetUrl',
      key: 'targetUrl',
      ellipsis: true
    },
    {
      title: '负载均衡',
      dataIndex: 'lbStrategy',
      key: 'lbStrategy',
      render: (strategy: string) => {
        const strategyMap: Record<string, string> = {
          round_robin: '轮询',
          least_conn: '最少连接',
          ip_hash: 'IP哈希'
        };
        return strategyMap[strategy] || strategy;
      }
    },
    {
      title: '优先级',
      dataIndex: 'priority',
      key: 'priority',
      sorter: (a: Route, b: Route) => a.priority - b.priority
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean) => (
        <Tag color={enabled ? 'green' : 'red'}>
          {enabled ? '启用' : '禁用'}
        </Tag>
      )
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Route) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Button
            type="link"
            size="small"
            icon={<PoweroffOutlined />}
            onClick={() => handleToggle(record)}
          >
            {record.enabled ? '禁用' : '启用'}
          </Button>
          <Popconfirm
            title="确定要删除这个路由吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              type="link"
              size="small"
              danger
              icon={<DeleteOutlined />}
            >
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
        <h2 style={{ margin: 0 }}>路由管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新建路由
        </Button>
      </div>
      <Table
        columns={columns}
        dataSource={routes}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />
      <Modal
        title={editingRoute ? '编辑路由' : '新建路由'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={700}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            lbStrategy: 'round_robin',
            timeoutMs: 30000,
            priority: 0,
            enabled: true,
            plugins: []
          }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="路由名称"
                rules={[{ required: true, message: '请输入路由名称' }]}
              >
                <Input placeholder="请输入路由名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="domain" label="域名">
                <Input placeholder="例如: api.example.com" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="pathPrefix"
                label="路径前缀"
                rules={[{ required: true, message: '请输入路径前缀' }]}
              >
                <Input placeholder="例如: /api/v1" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="targetUrl"
                label="目标地址"
                rules={[{ required: true, message: '请输入目标地址' }]}
              >
                <Input placeholder="例如: http://localhost:8080" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="lbStrategy" label="负载均衡策略">
                <Select>
                  <Select.Option value="round_robin">轮询</Select.Option>
                  <Select.Option value="least_conn">最少连接</Select.Option>
                  <Select.Option value="ip_hash">IP哈希</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="timeoutMs" label="超时时间(ms)">
                <InputNumber style={{ width: '100%' }} min={1000} max={300000} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="priority" label="优先级">
                <InputNumber style={{ width: '100%' }} min={0} max={100} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="enabled" label="启用状态" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="plugins" label="插件">
            <Select mode="multiple" placeholder="选择插件">
              <Select.Option value="header-transform">Header转换</Select.Option>
              <Select.Option value="path-rewrite">路径重写</Select.Option>
              <Select.Option value="cors">CORS跨域</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default Routes;
