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
  Tabs,
  Switch
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SyncOutlined } from '@ant-design/icons';
import axios from '../services/api';

interface RegistryConfig {
  id: string;
  name: string;
  type: 'consul' | 'nacos' | 'eureka' | 'kubernetes';
  endpoints: string[];
  namespace?: string;
  auth: any;
  healthCheckInterval: number;
  enabled: boolean;
  createdAt: string;
}

interface ServiceInstance {
  id: string;
  registryId: string;
  serviceName: string;
  instanceId: string;
  host: string;
  port: number;
  healthy: boolean;
  lastHeartbeat?: string;
}

const Registry: React.FC = () => {
  const [configs, setConfigs] = useState<RegistryConfig[]>([]);
  const [instances, setInstances] = useState<ServiceInstance[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingConfig, setEditingConfig] = useState<RegistryConfig | null>(null);
  const [form] = Form.useForm();
  const [activeTab, setActiveTab] = useState('configs');

  const fetchData = async () => {
    try {
      const [configsRes, instancesRes] = await Promise.all([
        axios.get('/registry-configs'),
        axios.get('/service-instances')
      ]);
      setConfigs(configsRes.data);
      setInstances(instancesRes.data);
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
    setEditingConfig(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: RegistryConfig) => {
    setEditingConfig(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await axios.delete(`/registry-configs/${id}`);
      message.success('删除成功');
      fetchData();
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingConfig) {
        await axios.put(`/registry-configs/${editingConfig.id}`, values);
        message.success('更新成功');
      } else {
        await axios.post('/registry-configs', values);
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchData();
    } catch (error: any) {
      message.error(error.response?.data?.error || '操作失败');
    }
  };

  const handleSync = async () => {
    try {
      await axios.post('/registry-configs/sync');
      message.success('同步成功');
      fetchData();
    } catch (error) {
      message.error('同步失败');
    }
  };

  const getTypeTag = (type: string) => {
    const colorMap: Record<string, string> = {
      consul: 'blue',
      nacos: 'cyan',
      eureka: 'purple',
      kubernetes: 'orange'
    };
    return <Tag color={colorMap[type] || 'default'}>{type.toUpperCase()}</Tag>;
  };

  const configColumns = [
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '类型', dataIndex: 'type', key: 'type', render: getTypeTag },
    {
      title: '端点',
      dataIndex: 'endpoints',
      key: 'endpoints',
      render: (endpoints: string[]) => endpoints.join(', ')
    },
    { title: '命名空间', dataIndex: 'namespace', key: 'namespace', render: (ns: string) => ns || 'default' },
    {
      title: '健康检查间隔',
      dataIndex: 'healthCheckInterval',
      key: 'healthCheckInterval',
      render: (interval: number) => `${interval}s`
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
      render: (_: any, record: RegistryConfig) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm title="确定要删除这个配置吗？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const instanceColumns = [
    { title: '服务名称', dataIndex: 'serviceName', key: 'serviceName' },
    { title: '实例ID', dataIndex: 'instanceId', key: 'instanceId', ellipsis: true },
    { title: '主机', dataIndex: 'host', key: 'host' },
    { title: '端口', dataIndex: 'port', key: 'port' },
    {
      title: '健康状态',
      dataIndex: 'healthy',
      key: 'healthy',
      render: (healthy: boolean) => <Tag color={healthy ? 'green' : 'red'}>{healthy ? '健康' : '异常'}</Tag>
    },
    {
      title: '最后心跳',
      dataIndex: 'lastHeartbeat',
      key: 'lastHeartbeat',
      render: (time: string) => time ? new Date(time).toLocaleString() : '-'
    }
  ];

  const tabItems = [
    {
      key: 'configs',
      label: '注册中心配置',
      children: (
        <div>
          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>注册中心配置</h3>
            <Space>
              <Button icon={<SyncOutlined />} onClick={handleSync}>
                同步服务
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                新建配置
              </Button>
            </Space>
          </div>
          <Table
            columns={configColumns}
            dataSource={configs}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 10 }}
          />
        </div>
      )
    },
    {
      key: 'instances',
      label: '服务实例',
      children: (
        <div>
          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>服务实例列表</h3>
            <Button icon={<SyncOutlined />} onClick={handleSync}>
              刷新
            </Button>
          </div>
          <Table
            columns={instanceColumns}
            dataSource={instances}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 10 }}
          />
        </div>
      )
    }
  ];

  return (
    <Card>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>服务发现管理</h2>
      </div>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} />

      <Modal
        title={editingConfig ? '编辑注册中心' : '新建注册中心'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical" initialValues={{ healthCheckInterval: 30, enabled: true }}>
          <Form.Item name="name" label="配置名称" rules={[{ required: true }]}>
            <Input placeholder="请输入配置名称" />
          </Form.Item>
          <Form.Item name="type" label="注册中心类型" rules={[{ required: true }]}>
            <Select placeholder="请选择类型">
              <Select.Option value="consul">Consul</Select.Option>
              <Select.Option value="nacos">Nacos</Select.Option>
              <Select.Option value="eureka">Eureka</Select.Option>
              <Select.Option value="kubernetes">Kubernetes</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="endpoints" label="端点地址" rules={[{ required: true }]}>
            <Select mode="tags" placeholder="输入端点地址，按回车添加" />
          </Form.Item>
          <Form.Item name="namespace" label="命名空间">
            <Input placeholder="例如: default" />
          </Form.Item>
          <Form.Item name="healthCheckInterval" label="健康检查间隔(秒)">
            <InputNumber min={5} max={300} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="enabled" label="启用状态" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default Registry;
