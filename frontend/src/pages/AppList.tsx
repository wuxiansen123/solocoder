import React, { useEffect, useState } from 'react';
import {
  Card,
  Button,
  Table,
  Space,
  Tag,
  Input,
  Modal,
  Form,
  message,
  Popconfirm,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { App } from '../types';
import { appApi, environmentApi } from '../services/api';

const { Search } = Input;

const AppList: React.FC = () => {
  const [apps, setApps] = useState<App[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<App | null>(null);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const fetchApps = async (search?: string) => {
    setLoading(true);
    try {
      const response = await appApi.getApps({ search, pageSize: 100 });
      if (response.data.code === 0) {
        setApps(response.data.data.apps);
      }
    } catch (error) {
      message.error('获取应用列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApps();
  }, []);

  const handleCreate = () => {
    setEditingApp(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleEdit = (app: App) => {
    setEditingApp(app);
    form.setFieldsValue(app);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      const response = await appApi.deleteApp(id);
      if (response.data.code === 0) {
        message.success('删除成功');
        fetchApps();
      }
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleSubmit = async (values: any) => {
    try {
      if (editingApp) {
        const response = await appApi.updateApp(editingApp.id, values);
        if (response.data.code === 0) {
          message.success('更新成功');
        }
      } else {
        const response = await appApi.createApp(values);
        if (response.data.code === 0) {
          message.success('创建成功');
        }
      }
      setIsModalOpen(false);
      fetchApps();
    } catch (error) {
      message.error(editingApp ? '更新失败' : '创建失败');
    }
  };

  const handleManage = async (app: App) => {
    try {
      const response = await environmentApi.getEnvironments(app.id);
      if (response.data.code === 0 && response.data.data.environments.length > 0) {
        const env = response.data.data.environments[0];
        navigate(`/apps/${app.id}/envs/${env.id}/configs`);
      } else {
        message.warning('请先为应用创建环境');
      }
    } catch (error) {
      message.error('获取环境信息失败');
    }
  };

  const columns = [
    {
      title: '应用ID',
      dataIndex: 'app_id',
      key: 'app_id',
    },
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : 'default'}>
          {status === 'active' ? '启用' : '已归档'}
        </Tag>
      ),
    },
    {
      title: '健康状态',
      dataIndex: 'health_status',
      key: 'health_status',
      render: (status: string) => {
        const colorMap: Record<string, string> = {
          healthy: 'green',
          degraded: 'orange',
          offline: 'red',
          unknown: 'default',
        };
        const textMap: Record<string, string> = {
          healthy: '正常',
          degraded: '异常',
          offline: '离线',
          unknown: '未知',
        };
        return <Tag color={colorMap[status]}>{textMap[status]}</Tag>;
      },
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: App) => (
        <Space size="small">
          <Button type="link" icon={<SettingOutlined />} onClick={() => handleManage(record)}>
            配置
          </Button>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm
            title="确认删除"
            description="确定要删除这个应用吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">应用管理</h2>
        <Space>
          <Search
            placeholder="搜索应用"
            allowClear
            enterButton={<SearchOutlined />}
            onSearch={fetchApps}
            style={{ width: 300 }}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            新建应用
          </Button>
        </Space>
      </div>

      <Card>
        <Table
          columns={columns}
          dataSource={apps}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Modal
        title={editingApp ? '编辑应用' : '新建应用'}
        open={isModalOpen}
        onOk={() => form.submit()}
        onCancel={() => setIsModalOpen(false)}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            name="app_id"
            label="应用ID"
            rules={[{ required: true, message: '请输入应用ID' }]}
          >
            <Input placeholder="例如: order-service" disabled={!!editingApp} />
          </Form.Item>
          <Form.Item
            name="name"
            label="名称"
            rules={[{ required: true, message: '请输入应用名称' }]}
          >
            <Input placeholder="应用名称" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={4} placeholder="应用描述" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default AppList;
