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
  Select,
  message,
  Popconfirm,
  Switch,
  Tabs,
  Upload,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  UploadOutlined,
  DownloadOutlined,
  SyncOutlined,
  RocketOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { ConfigItem, Environment } from '../types';
import { configApi, environmentApi, releaseApi } from '../services/api';

const { Search } = Input;
const { Option } = Select;
const { TextArea } = Input;

const ConfigPage: React.FC = () => {
  const { appId, envId } = useParams<{ appId: string; envId: string }>();
  const [configs, setConfigs] = useState<ConfigItem[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReleaseModalOpen, setIsReleaseModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<ConfigItem | null>(null);
  const [syncPreview, setSyncPreview] = useState<any>(null);
  const [form] = Form.useForm();
  const [releaseForm] = Form.useForm();
  const [syncForm] = Form.useForm();
  const navigate = useNavigate();

  const fetchConfigs = async (search?: string) => {
    if (!appId || !envId) return;
    setLoading(true);
    try {
      const response = await configApi.getConfigs(appId, envId);
      if (response.data.code === 0) {
        let data = response.data.data.configs;
        if (search) {
          data = data.filter((c: ConfigItem) => c.key.toLowerCase().includes(search.toLowerCase()));
        }
        setConfigs(data);
      }
    } catch (error) {
      message.error('获取配置列表失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchEnvironments = async () => {
    if (!appId) return;
    try {
      const response = await environmentApi.getEnvironments(appId);
      if (response.data.code === 0) {
        setEnvironments(response.data.data.environments);
      }
    } catch (error) {
      message.error('获取环境列表失败');
    }
  };

  useEffect(() => {
    fetchConfigs();
    fetchEnvironments();
  }, [appId, envId]);

  const handleCreate = () => {
    setEditingConfig(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleEdit = (config: ConfigItem) => {
    setEditingConfig(config);
    form.setFieldsValue(config);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      const response = await configApi.deleteConfig(id);
      if (response.data.code === 0) {
        message.success('删除成功');
        fetchConfigs();
      }
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleSubmit = async (values: any) => {
    try {
      if (editingConfig) {
        const response = await configApi.updateConfig(editingConfig.id, values);
        if (response.data.code === 0) {
          message.success('更新成功');
        }
      } else {
        const response = await configApi.createConfig(appId!, envId!, values);
        if (response.data.code === 0) {
          message.success('创建成功');
        }
      }
      setIsModalOpen(false);
      fetchConfigs();
    } catch (error) {
      message.error(editingConfig ? '更新失败' : '创建失败');
    }
  };

  const handleRelease = async (values: any) => {
    try {
      const response = await releaseApi.createRelease(appId!, envId!, values);
      if (response.data.code === 0) {
        message.success('发布成功');
        setIsReleaseModalOpen(false);
      }
    } catch (error) {
      message.error('发布失败');
    }
  };

  const handleSyncPreview = async (values: any) => {
    try {
      const response = await configApi.getSyncPreview(appId!, values.fromEnv, values.toEnv);
      if (response.data.code === 0) {
        setSyncPreview(response.data.data);
      }
    } catch (error) {
      message.error('获取同步预览失败');
    }
  };

  const handleSync = async (values: any) => {
    try {
      const response = await configApi.syncConfig(appId!, values);
      if (response.data.code === 0) {
        message.success('同步成功');
        setIsSyncModalOpen(false);
        setSyncPreview(null);
        fetchConfigs();
      }
    } catch (error) {
      message.error('同步失败');
    }
  };

  const handleExport = async (format: string) => {
    try {
      const response = await configApi.exportConfig(appId!, envId!, format);
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `config-${appId}-${envId}.${format}`;
      a.click();
      window.URL.revokeObjectURL(url);
      message.success('导出成功');
    } catch (error) {
      message.error('导出失败');
    }
  };

  const columns = [
    {
      title: '配置键',
      dataIndex: 'key',
      key: 'key',
      width: 250,
    },
    {
      title: '值',
      dataIndex: 'value',
      key: 'value',
      ellipsis: true,
      render: (value: any, record: ConfigItem) => (
        <span>
          {record.is_sensitive ? '******' : String(value)}
        </span>
      ),
    },
    {
      title: '类型',
      dataIndex: 'value_type',
      key: 'value_type',
      width: 100,
      render: (type: string) => <Tag>{type}</Tag>,
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '敏感',
      dataIndex: 'is_sensitive',
      key: 'is_sensitive',
      width: 80,
      render: (isSensitive: boolean) => (
        <Tag color={isSensitive ? 'red' : 'default'}>{isSensitive ? '是' : '否'}</Tag>
      ),
    },
    {
      title: '版本',
      dataIndex: 'version',
      key: 'version',
      width: 80,
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      key: 'updated_at',
      width: 180,
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      render: (_: any, record: ConfigItem) => (
        <Space size="small">
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm
            title="确认删除"
            description="确定要删除这个配置吗？"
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

  const tabItems = [
    {
      key: 'configs',
      label: '配置列表',
      children: (
        <>
          <div className="flex justify-between items-center mb-4">
            <Space>
              <Select
                placeholder="选择环境"
                value={envId}
                onChange={(value) => navigate(`/apps/${appId}/envs/${value}/configs`)}
                style={{ width: 150 }}
              >
                {environments.map((env) => (
                  <Option key={env.id} value={env.id}>
                    {env.name}
                  </Option>
                ))}
              </Select>
              <Search
                placeholder="搜索配置"
                allowClear
                enterButton={<SearchOutlined />}
                onSearch={(value) => fetchConfigs(value)}
                style={{ width: 300 }}
              />
            </Space>
            <Space>
              <Button icon={<UploadOutlined />} onClick={() => handleExport('json')}>
                导出
              </Button>
              <Button icon={<SyncOutlined />} onClick={() => setIsSyncModalOpen(true)}>
                同步
              </Button>
              <Button icon={<RocketOutlined />} onClick={() => setIsReleaseModalOpen(true)}>
                发布
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
                新建配置
              </Button>
            </Space>
          </div>

          <Table
            columns={columns}
            dataSource={configs}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 20 }}
            scroll={{ x: 1200 }}
          />
        </>
      ),
    },
  ];

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">配置管理</h2>
      <Tabs items={tabItems} defaultActiveKey="configs" />

      <Modal
        title={editingConfig ? '编辑配置' : '新建配置'}
        open={isModalOpen}
        onOk={() => form.submit()}
        onCancel={() => setIsModalOpen(false)}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="key" label="配置键" rules={[{ required: true, message: '请输入配置键' }]}>
            <Input placeholder="例如: db.host" disabled={!!editingConfig} />
          </Form.Item>
          <Form.Item name="value" label="值" rules={[{ required: true, message: '请输入配置值' }]}>
            <TextArea rows={4} placeholder="配置值" />
          </Form.Item>
          <Form.Item name="value_type" label="值类型" initialValue="string">
            <Select>
              <Option value="string">字符串</Option>
              <Option value="int">整数</Option>
              <Option value="float">浮点数</Option>
              <Option value="bool">布尔</Option>
              <Option value="json">JSON</Option>
              <Option value="yaml">YAML</Option>
              <Option value="properties">Properties</Option>
            </Select>
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input placeholder="配置描述" />
          </Form.Item>
          <Form.Item name="is_sensitive" label="是否敏感" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="发布配置"
        open={isReleaseModalOpen}
        onOk={() => releaseForm.submit()}
        onCancel={() => setIsReleaseModalOpen(false)}
      >
        <Form form={releaseForm} layout="vertical" onFinish={handleRelease}>
          <Form.Item name="release_type" label="发布类型" initialValue="full">
            <Select>
              <Option value="full">全量发布</Option>
              <Option value="gray">灰度发布</Option>
            </Select>
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(prev, curr) => prev.release_type !== curr.release_type}>
            {({ getFieldValue }) =>
              getFieldValue('release_type') === 'gray' ? (
                <Form.Item name="gray_percent" label="灰度百分比" initialValue={10}>
                  <Select>
                    <Option value={10}>10%</Option>
                    <Option value={30}>30%</Option>
                    <Option value={50}>50%</Option>
                    <Option value={100}>100%</Option>
                  </Select>
                </Form.Item>
              ) : null
            }
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="同步配置"
        open={isSyncModalOpen}
        onOk={() => syncForm.submit()}
        onCancel={() => {
          setIsSyncModalOpen(false);
          setSyncPreview(null);
        }}
        width={600}
      >
        <Form form={syncForm} layout="vertical" onFinish={handleSync}>
          <Form.Item name="fromEnv" label="源环境" rules={[{ required: true }]}>
            <Select onChange={handleSyncPreview}>
              {environments.map((env) => (
                <Option key={env.name} value={env.name}>
                  {env.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="toEnv" label="目标环境" rules={[{ required: true }]}>
            <Select onChange={handleSyncPreview}>
              {environments.map((env) => (
                <Option key={env.name} value={env.name}>
                  {env.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="strategy" label="冲突策略" initialValue="overwrite">
            <Select>
              <Option value="overwrite">覆盖</Option>
              <Option value="skip">跳过</Option>
            </Select>
          </Form.Item>
          {syncPreview && (
            <div className="border rounded p-4 bg-gray-50">
              <p className="font-bold mb-2">同步预览:</p>
              <p>新增: {syncPreview.toAdd?.length || 0} 项</p>
              <p>更新: {syncPreview.toUpdate?.length || 0} 项</p>
              <p>删除: {syncPreview.toDelete?.length || 0} 项</p>
            </div>
          )}
        </Form>
      </Modal>
    </div>
  );
};

export default ConfigPage;
