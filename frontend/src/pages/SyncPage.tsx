import { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Card,
  Row,
  Col,
  Statistic,
  Progress,
  Modal,
  Form,
  Input,
  Select,
  Space,
  Tag,
  message,
  Popconfirm,
  List,
  Descriptions,
} from 'antd';
import {
  PlusOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  DeleteOutlined,
  EditOutlined,
  PlayCircleOutlined,
  BarChartOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import api from '../services/api';

const { Option } = Select;
const { TextArea } = Input;

interface ClusterGroup {
  id: string;
  name: string;
  description?: string;
  app_id: string;
  created_at: string;
  GroupClusters?: GroupCluster[];
}

interface GroupCluster {
  id: string;
  group_id: string;
  env_id: string;
  is_base: boolean;
  override_config: Record<string, any>;
  sync_order: number;
  Environment?: { name: string };
}

interface ConsistencyReport {
  id: string;
  group_id: string;
  baseline_config: Record<string, any>;
  cluster_statuses: any[];
  overall_consistency_rate: number;
  check_time: string;
}

interface SyncTask {
  id: string;
  group_id: string;
  config_keys: string[];
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed';
  started_at?: string;
  completed_at?: string;
  results: any[];
}

function SyncPage() {
  const [groups, setGroups] = useState<ClusterGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [apps, setApps] = useState<any[]>([]);
  const [environments, setEnvironments] = useState<any[]>([]);
  const [reports, setReports] = useState<ConsistencyReport[]>([]);
  const [syncTasks, setSyncTasks] = useState<SyncTask[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>('');
  const [groupModalVisible, setGroupModalVisible] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ClusterGroup | null>(null);
  const [selectedApp, setSelectedApp] = useState<string>('');
  const [form] = Form.useForm();
  const [clusterConfigs, setClusterConfigs] = useState<any[]>([]);

  useEffect(() => {
    fetchGroups();
    fetchApps();
  }, []);

  const fetchGroups = async () => {
    try {
      setLoading(true);
      const response = await api.get('/sync/groups');
      if (response.data.code === 0) {
        setGroups(response.data.data.list || []);
      }
    } catch (error) {
      message.error('Failed to fetch cluster groups');
    } finally {
      setLoading(false);
    }
  };

  const fetchApps = async () => {
    try {
      const response = await api.get('/apps');
      if (response.data.code === 0) {
        setApps(response.data.data.list || []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const fetchEnvironments = async (appId: string) => {
    try {
      const response = await api.get(`/apps/${appId}/environments`);
      if (response.data.code === 0) {
        setEnvironments(response.data.data || []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const fetchReports = async (groupId: string) => {
    try {
      const response = await api.get(`/sync/groups/${groupId}/reports`);
      if (response.data.code === 0) {
        setReports(response.data.data.list || []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const fetchSyncTasks = async (groupId: string) => {
    try {
      const response = await api.get(`/sync/sync-tasks/${groupId}`);
      if (response.data.code === 0) {
        setSyncTasks(response.data.data.list || []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleAddGroup = () => {
    setEditingGroup(null);
    setClusterConfigs([]);
    form.resetFields();
    setGroupModalVisible(true);
  };

  const handleEditGroup = (record: ClusterGroup) => {
    setEditingGroup(record);
    form.setFieldsValue({
      name: record.name,
      description: record.description,
      appId: record.app_id,
    });
    setClusterConfigs(record.GroupClusters?.map((gc) => ({
      envId: gc.env_id,
      isBase: gc.is_base,
      syncOrder: gc.sync_order,
    })) || []);
    setGroupModalVisible(true);
  };

  const handleDeleteGroup = async (id: string) => {
    try {
      await api.delete(`/sync/groups/${id}`);
      message.success('Group deleted successfully');
      fetchGroups();
    } catch (error) {
      message.error('Failed to delete group');
    }
  };

  const handleSaveGroup = async (values: any) => {
    try {
      const data = {
        ...values,
        clusters: clusterConfigs,
      };

      if (editingGroup) {
        await api.put(`/sync/groups/${editingGroup.id}`, data);
        message.success('Group updated successfully');
      } else {
        await api.post('/sync/groups', data);
        message.success('Group created successfully');
      }

      setGroupModalVisible(false);
      fetchGroups();
    } catch (error) {
      message.error('Failed to save group');
    }
  };

  const handleCheckConsistency = async (groupId: string) => {
    try {
      const response = await api.post(`/sync/groups/${groupId}/check-consistency`);
      if (response.data.code === 0) {
        message.success('Consistency check completed');
        setSelectedGroup(groupId);
        fetchReports(groupId);
      }
    } catch (error) {
      message.error('Failed to check consistency');
    }
  };

  const handleSync = async (groupId: string) => {
    try {
      const response = await api.post(`/sync/groups/${groupId}/sync`, {
        configKeys: [],
      });
      if (response.data.code === 0) {
        message.success('Sync completed');
        fetchSyncTasks(groupId);
      }
    } catch (error) {
      message.error('Failed to sync');
    }
  };

  const addClusterConfig = () => {
    setClusterConfigs([
      ...clusterConfigs,
      { envId: '', isBase: false, syncOrder: clusterConfigs.length },
    ]);
  };

  const removeClusterConfig = (index: number) => {
    setClusterConfigs(clusterConfigs.filter((_, i) => i !== index));
  };

  const updateClusterConfig = (index: number, field: string, value: any) => {
    const newConfigs = [...clusterConfigs];
    (newConfigs[index] as any)[field] = value;
    setClusterConfigs(newConfigs);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'success';
      case 'running': return 'processing';
      case 'failed': return 'error';
      default: return 'default';
    }
  };

  const groupColumns = [
    { title: 'Name', dataIndex: 'name', key: 'name' },
    { title: 'Description', dataIndex: 'description', key: 'description', ellipsis: true },
    {
      title: 'Clusters',
      key: 'clusters',
      render: (_: any, record: ClusterGroup) => record.GroupClusters?.length || 0,
    },
    { title: 'Created At', dataIndex: 'created_at', key: 'created_at' },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: ClusterGroup) => (
        <Space>
          <Button
            type="link"
            icon={<BarChartOutlined />}
            onClick={() => {
              setSelectedGroup(record.id);
              fetchReports(record.id);
              fetchSyncTasks(record.id);
            }}
          >
            View
          </Button>
          <Button
            type="link"
            icon={<SyncOutlined />}
            onClick={() => handleCheckConsistency(record.id)}
          >
            Check Consistency
          </Button>
          <Button
            type="link"
            icon={<PlayCircleOutlined />}
            onClick={() => handleSync(record.id)}
          >
            Sync
          </Button>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEditGroup(record)}>
            Edit
          </Button>
          <Popconfirm
            title="Are you sure to delete this group?"
            onConfirm={() => handleDeleteGroup(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <Row gutter={16}>
          <Col span={12}>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAddGroup}>
              New Cluster Group
            </Button>
          </Col>
        </Row>
      </Card>

      <Card title="Cluster Groups">
        <Table
          columns={groupColumns}
          dataSource={groups}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
          expandedRowRender={(record) => (
            <div className="space-y-4">
              <h4 className="font-semibold">Environments</h4>
              <List
                dataSource={record.GroupClusters || []}
                renderItem={(item: any) => (
                  <List.Item>
                    <List.Item.Meta
                      avatar={
                        item.is_base ? (
                          <Tag color="blue">BASE</Tag>
                        ) : (
                          <Tag color="default">OVERRIDE</Tag>
                        )
                      }
                      title={item.Environment?.name || item.env_id}
                      description={`Sync Order: ${item.sync_order}`}
                    />
                  </List.Item>
                )}
              />
            </div>
          )}
        />
      </Card>

      {selectedGroup && (
        <>
          <Card title="Consistency Reports">
            {reports.length > 0 && (
              <div className="space-y-4">
                <Row gutter={16} className="mb-6">
                  <Col span={8}>
                    <Statistic
                      title="Overall Consistency"
                      value={reports[0]?.overall_consistency_rate || 0}
                      suffix="%"
                      valueStyle={{ color: '#52c41a' }}
                    />
                  </Col>
                  <Col span={16}>
                    <Progress
                      percent={reports[0]?.overall_consistency_rate || 0}
                      status="active"
                      strokeColor="#52c41a"
                    />
                  </Col>
                </Row>

                <h4 className="font-semibold mb-3">Cluster Status</h4>
                {reports[0]?.cluster_statuses?.map((status: any, index: number) => (
                  <Card key={index} size="small" className="mb-3">
                    <Row gutter={16} align="middle">
                      <Col span={6}>
                        <strong>{status.envName || status.envId}</strong>
                        {status.isBase && <Tag color="blue" className="ml-2">Base</Tag>}
                      </Col>
                      <Col span={8}>
                        <Progress
                          percent={status.consistencyRate}
                          size="small"
                          status={status.consistencyRate === 100 ? 'success' : 'active'}
                        />
                      </Col>
                      <Col span={10}>
                        {status.differences?.length > 0 ? (
                          <div>
                            <WarningOutlined className="text-orange-500 mr-2" />
                            {status.differences.length} differences found
                          </div>
                        ) : (
                          <div className="text-green-500">
                            <CheckCircleOutlined className="mr-2" />
                            All configurations in sync
                          </div>
                        )}
                      </Col>
                    </Row>
                    {status.differences?.length > 0 && (
                      <div className="mt-3 pl-6">
                        {status.differences.map((diff: any, i: number) => (
                          <div key={i} className="text-sm text-gray-600 mb-1">
                            <code>{diff.key}</code>: expected "{diff.baseValue}", actual "{diff.clusterValue}"
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </Card>

          <Card title="Recent Sync Tasks">
            <Table
              columns={[
                { title: 'Status', dataIndex: 'status', key: 'status', render: (s: string) => <Tag color={getStatusColor(s)}>{s}</Tag> },
                { title: 'Config Keys', dataIndex: 'config_keys', key: 'config_keys', render: (keys: string[]) => keys?.length || 'All' },
                { title: 'Started At', dataIndex: 'started_at', key: 'started_at' },
                { title: 'Completed At', dataIndex: 'completed_at', key: 'completed_at' },
                {
                  title: 'Results',
                  key: 'results',
                  render: (_: any, record: SyncTask) => (
                    <span>
                      {record.results?.filter((r: any) => r.success).length || 0} success,{' '}
                      {record.results?.filter((r: any) => !r.success).length || 0} failed
                    </span>
                  ),
                },
              ]}
              dataSource={syncTasks}
              rowKey="id"
              pagination={{ pageSize: 5 }}
            />
          </Card>
        </>
      )}

      <Modal
        title={editingGroup ? 'Edit Cluster Group' : 'Create Cluster Group'}
        open={groupModalVisible}
        onCancel={() => setGroupModalVisible(false)}
        onOk={() => form.submit()}
        width={700}
      >
        <Form form={form} layout="vertical" onFinish={handleSaveGroup}>
          <Form.Item name="name" label="Group Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <TextArea rows={2} />
          </Form.Item>
          <Form.Item
            name="appId"
            label="Application"
            rules={[{ required: true }]}
          >
            <Select
              onChange={(value) => {
                setSelectedApp(value);
                fetchEnvironments(value);
              }}
            >
              {apps.map((app) => (
                <Option key={app.id} value={app.id}>
                  {app.name}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <strong>Environments / Clusters</strong>
              <Button type="dashed" onClick={addClusterConfig} icon={<PlusOutlined />}>
                Add Environment
              </Button>
            </div>
            {clusterConfigs.map((config, index) => (
              <Card key={index} size="small" className="mb-2">
                <Row gutter={8} align="middle">
                  <Col span={10}>
                    <Select
                      placeholder="Select Environment"
                      style={{ width: '100%' }}
                      value={config.envId || undefined}
                      onChange={(value) => updateClusterConfig(index, 'envId', value)}
                    >
                      {environments.map((env) => (
                        <Option key={env.id} value={env.id}>
                          {env.name}
                        </Option>
                      ))}
                    </Select>
                  </Col>
                  <Col span={6}>
                    <Select
                      value={config.isBase ? 'base' : 'override'}
                      onChange={(value) => updateClusterConfig(index, 'isBase', value === 'base')}
                      style={{ width: '100%' }}
                    >
                      <Option value="base">Base (Source)</Option>
                      <Option value="override">Override (Target)</Option>
                    </Select>
                  </Col>
                  <Col span={6}>
                    <Input
                      type="number"
                      placeholder="Sync Order"
                      value={config.syncOrder}
                      onChange={(e) => updateClusterConfig(index, 'syncOrder', parseInt(e.target.value) || 0)}
                    />
                  </Col>
                  <Col span={2}>
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => removeClusterConfig(index)}
                    />
                  </Col>
                </Row>
              </Card>
            ))}
          </div>
        </Form>
      </Modal>
    </div>
  );
}

export default SyncPage;
