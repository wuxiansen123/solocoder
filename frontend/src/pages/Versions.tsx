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
  Select
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SyncOutlined } from '@ant-design/icons';
import axios from '../services/api';

interface ApiVersion {
  id: string;
  routeId: string;
  version: string;
  openApiUrl?: string;
  compatibilityStatus: 'compatible' | 'breaking' | 'unknown';
  deprecationDate?: string;
  createdAt: string;
}

const Versions: React.FC = () => {
  const [versions, setVersions] = useState<ApiVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingVersion, setEditingVersion] = useState<ApiVersion | null>(null);
  const [routes, setRoutes] = useState<any[]>([]);
  const [form] = Form.useForm();

  const fetchData = async () => {
    try {
      const [versionsRes, routesRes] = await Promise.all([
        axios.get('/api-versions'),
        axios.get('/routes')
      ]);
      setVersions(versionsRes.data);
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
    setEditingVersion(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: ApiVersion) => {
    setEditingVersion(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await axios.delete(`/api-versions/${id}`);
      message.success('删除成功');
      fetchData();
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingVersion) {
        await axios.put(`/api-versions/${editingVersion.id}`, values);
        message.success('更新成功');
      } else {
        await axios.post('/api-versions', values);
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchData();
    } catch (error: any) {
      message.error(error.response?.data?.error || '操作失败');
    }
  };

  const handleSyncOpenApi = async () => {
    try {
      await axios.post('/api-versions/sync-openapi');
      message.success('同步成功');
      fetchData();
    } catch (error) {
      message.error('同步失败');
    }
  };

  const getCompatibilityTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      compatible: { color: 'green', text: '兼容' },
      breaking: { color: 'red', text: '不兼容' },
      unknown: { color: 'default', text: '未知' }
    };
    const { color, text } = statusMap[status] || { color: 'default', text: status };
    return <Tag color={color}>{text}</Tag>;
  };

  const columns = [
    { title: '版本号', dataIndex: 'version', key: 'version' },
    {
      title: '关联路由',
      dataIndex: 'routeId',
      key: 'routeId',
      render: (routeId: string) => {
        const route = routes.find(r => r.id === routeId);
        return route ? route.name : routeId;
      }
    },
    { title: 'OpenAPI地址', dataIndex: 'openApiUrl', key: 'openApiUrl', ellipsis: true },
    {
      title: '兼容性',
      dataIndex: 'compatibilityStatus',
      key: 'compatibilityStatus',
      render: getCompatibilityTag
    },
    {
      title: '废弃日期',
      dataIndex: 'deprecationDate',
      key: 'deprecationDate',
      render: (date: string) => date ? new Date(date).toLocaleDateString() : '-'
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: ApiVersion) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm title="确定要删除这个版本吗？" onConfirm={() => handleDelete(record.id)}>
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
        <h2 style={{ margin: 0 }}>API版本管理</h2>
        <Space>
          <Button icon={<SyncOutlined />} onClick={handleSyncOpenApi}>
            同步OpenAPI
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            新建版本
          </Button>
        </Space>
      </div>
      <Table
        columns={columns}
        dataSource={versions}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />
      <Modal
        title={editingVersion ? '编辑版本' : '新建版本'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="version" label="版本号" rules={[{ required: true }]}>
            <Input placeholder="例如: v1.0.0" />
          </Form.Item>
          <Form.Item name="routeId" label="关联路由" rules={[{ required: true }]}>
            <Select placeholder="请选择路由">
              {routes.map(route => (
                <Select.Option key={route.id} value={route.id}>{route.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="openApiUrl" label="OpenAPI文档地址">
            <Input placeholder="例如: http://service-name/openapi.json" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default Versions;
