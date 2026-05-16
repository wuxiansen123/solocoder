import { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Card,
  Row,
  Col,
  Statistic,
  Tag,
  Select,
  Modal,
  message,
  Progress,
  Space,
  Tabs,
  List,
  Descriptions,
} from 'antd';
import {
  WarningOutlined,
  CheckCircleOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  SettingOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import api from '../services/api';

const { Option } = Select;
const { TabPane } = Tabs;

interface ConfigDrift {
  id: string;
  app_id: string;
  instance_id: string;
  env_id: string;
  config_key: string;
  expected_value?: string;
  actual_value?: string;
  drift_type: 'value' | 'extra' | 'missing';
  detection_time: string;
  status: 'detected' | 'resolved' | 'ignored';
  self_healing_attempted: boolean;
  App?: { app_id: string; name: string };
  Environment?: { name: string };
}

interface SelfHealingPolicy {
  id?: string;
  strategy: 'auto' | 'approval' | 'ignore';
  drift_types: string[];
  max_attempts: number;
  cooldown_minutes: number;
  enabled: boolean;
}

function DriftPage() {
  const [drifts, setDrifts] = useState<ConfigDrift[]>([]);
  const [loading, setLoading] = useState(false);
  const [apps, setApps] = useState<any[]>([]);
  const [selectedApp, setSelectedApp] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedDriftType, setSelectedDriftType] = useState<string>('');
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedDrift, setSelectedDrift] = useState<ConfigDrift | null>(null);
  const [policyModalVisible, setPolicyModalVisible] = useState(false);
  const [selectedEnv, setSelectedEnv] = useState<string>('');
  const [environments, setEnvironments] = useState<any[]>([]);
  const [policy, setPolicy] = useState<SelfHealingPolicy>({
    strategy: 'manual',
    drift_types: ['value', 'extra', 'missing'],
    max_attempts: 3,
    cooldown_minutes: 60,
    enabled: true,
  });
  const [statistics, setStatistics] = useState({
    total: 0,
    resolved: 0,
    unresolved: 0,
    selfHealingRate: 0,
  });

  useEffect(() => {
    fetchDrifts();
    fetchApps();
    fetchStatistics();
  }, []);

  const fetchDrifts = async (params?: any) => {
    try {
      setLoading(true);
      const response = await api.get('/drifts', { params });
      if (response.data.code === 0) {
        setDrifts(response.data.data.list || []);
      }
    } catch (error) {
      message.error('Failed to fetch drifts');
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

  const fetchStatistics = async () => {
    try {
      const response = await api.get('/drifts/statistics');
      if (response.data.code === 0) {
        setStatistics(response.data.data);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleResolve = async (id: string) => {
    try {
      await api.post(`/drifts/${id}/resolve`);
      message.success('Drift marked as resolved');
      fetchDrifts();
      fetchStatistics();
    } catch (error) {
      message.error('Failed to resolve drift');
    }
  };

  const handleIgnore = async (id: string) => {
    try {
      await api.post(`/drifts/${id}/ignore`);
      message.success('Drift marked as ignored');
      fetchDrifts();
      fetchStatistics();
    } catch (error) {
      message.error('Failed to ignore drift');
    }
  };

  const handleDetectDrift = async (appId: string, envId: string, instanceId: string) => {
    try {
      await api.post(`/drifts/detect/${appId}/${envId}`, { instanceId });
      message.success('Drift detection completed');
      fetchDrifts();
      fetchStatistics();
    } catch (error) {
      message.error('Failed to detect drift');
    }
  };

  const getDriftTypeColor = (type: string) => {
    switch (type) {
      case 'value': return 'orange';
      case 'extra': return 'blue';
      case 'missing': return 'red';
      default: return 'default';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'resolved': return 'success';
      case 'ignored': return 'default';
      default: return 'warning';
    }
  };

  const columns = [
    {
      title: 'Application',
      dataIndex: ['App', 'name'],
      key: 'app',
      render: (name: string, record: ConfigDrift) => name || record.app_id,
    },
    {
      title: 'Environment',
      dataIndex: ['Environment', 'name'],
      key: 'env',
      render: (name: string, record: ConfigDrift) => name || record.env_id,
    },
    { title: 'Instance', dataIndex: 'instance_id', key: 'instance_id', ellipsis: true },
    { title: 'Config Key', dataIndex: 'config_key', key: 'config_key' },
    {
      title: 'Drift Type',
      dataIndex: 'drift_type',
      key: 'drift_type',
      render: (type: string) => <Tag color={getDriftTypeColor(type)}>{type}</Tag>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => <Tag color={getStatusColor(status)}>{status}</Tag>,
    },
    {
      title: 'Self Healing',
      dataIndex: 'self_healing_attempted',
      key: 'self_healing',
      render: (attempted: boolean) =>
        attempted ? <Tag color="success">Attempted</Tag> : <Tag color="default">Pending</Tag>,
    },
    { title: 'Detection Time', dataIndex: 'detection_time', key: 'detection_time' },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: ConfigDrift) => (
        <Space>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => {
              setSelectedDrift(record);
              setDetailVisible(true);
            }}
          >
            View
          </Button>
          {record.status === 'detected' && (
            <>
              <Button type="link" onClick={() => handleResolve(record.id)}>
                Resolve
              </Button>
              <Button type="link" onClick={() => handleIgnore(record.id)}>
                Ignore
              </Button>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <Row gutter={16}>
          <Col span={6}>
            <Statistic
              title="Total Drifts"
              value={statistics.total}
              prefix={<WarningOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="Resolved"
              value={statistics.resolved}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="Unresolved"
              value={statistics.unresolved}
              prefix={<SyncOutlined spin />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="Self Healing Rate"
              value={statistics.selfHealingRate}
              suffix="%"
              prefix={<ThunderboltOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Col>
        </Row>
      </Card>

      <Card>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Config Drifts</h3>
          <Space>
            <Select
              placeholder="Select Application"
              style={{ width: 200 }}
              value={selectedApp || undefined}
              onChange={(value) => {
                setSelectedApp(value);
                fetchEnvironments(value);
              }}
              allowClear
            >
              {apps.map((app) => (
                <Option key={app.id} value={app.id}>
                  {app.name}
                </Option>
              ))}
            </Select>
            <Select
              placeholder="Status"
              style={{ width: 150 }}
              value={selectedStatus || undefined}
              onChange={setSelectedStatus}
              allowClear
            >
              <Option value="detected">Detected</Option>
              <Option value="resolved">Resolved</Option>
              <Option value="ignored">Ignored</Option>
            </Select>
            <Select
              placeholder="Drift Type"
              style={{ width: 150 }}
              value={selectedDriftType || undefined}
              onChange={setSelectedDriftType}
              allowClear
            >
              <Option value="value">Value Drift</Option>
              <Option value="extra">Extra Config</Option>
              <Option value="missing">Missing Config</Option>
            </Select>
            <Button
              type="primary"
              icon={<SyncOutlined />}
              onClick={() => fetchDrifts({ appId: selectedApp, status: selectedStatus, driftType: selectedDriftType })}
            >
              Refresh
            </Button>
            <Button
              icon={<SettingOutlined />}
              onClick={() => setPolicyModalVisible(true)}
            >
              Self Healing Policy
            </Button>
          </Space>
        </div>

        <Table
          columns={columns}
          dataSource={drifts}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Card title="Resolution Rate">
        <Row gutter={16}>
          <Col span={12}>
            <div className="mb-4">
              <h4>Drift Resolution</h4>
              <Progress
                percent={statistics.total > 0 ? Math.round((statistics.resolved / statistics.total) * 100) : 100}
                status="active"
              />
            </div>
          </Col>
          <Col span={12}>
            <div className="mb-4">
              <h4>Self Healing Success</h4>
              <Progress percent={statistics.selfHealingRate} status="active" />
            </div>
          </Col>
        </Row>
      </Card>

      <Modal
        title="Drift Details"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>
            Close
          </Button>,
        ]}
        width={700}
      >
        {selectedDrift && (
          <Tabs defaultActiveKey="details">
            <TabPane tab="Details" key="details">
              <Descriptions column={1} bordered>
                <Descriptions.Item label="Config Key">{selectedDrift.config_key}</Descriptions.Item>
                <Descriptions.Item label="Drift Type">
                  <Tag color={getDriftTypeColor(selectedDrift.drift_type)}>{selectedDrift.drift_type}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="Status">
                  <Tag color={getStatusColor(selectedDrift.status)}>{selectedDrift.status}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="Instance">{selectedDrift.instance_id}</Descriptions.Item>
                <Descriptions.Item label="Detection Time">{selectedDrift.detection_time}</Descriptions.Item>
                {selectedDrift.expected_value !== undefined && (
                  <Descriptions.Item label="Expected Value">
                    <code>{selectedDrift.expected_value}</code>
                  </Descriptions.Item>
                )}
                {selectedDrift.actual_value !== undefined && (
                  <Descriptions.Item label="Actual Value">
                    <code>{selectedDrift.actual_value}</code>
                  </Descriptions.Item>
                )}
              </Descriptions>
            </TabPane>
            <TabPane tab="Resolution History" key="history">
              <List
                dataSource={[]}
                renderItem={() => (
                  <List.Item>
                    <List.Item.Meta
                      title="Auto Resolved"
                      description="Self healing mechanism corrected the drift"
                    />
                  </List.Item>
                )}
              />
            </TabPane>
          </Tabs>
        )}
      </Modal>

      <Modal
        title="Self Healing Policy"
        open={policyModalVisible}
        onCancel={() => setPolicyModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setPolicyModalVisible(false)}>
            Cancel
          </Button>,
          <Button key="save" type="primary">
            Save Policy
          </Button>,
        ]}
      >
        <div className="space-y-4">
          <div>
            <label className="block mb-2 font-medium">Strategy</label>
            <Select
              value={policy.strategy}
              onChange={(value: any) => setPolicy({ ...policy, strategy: value })}
              style={{ width: '100%' }}
            >
              <Option value="auto">Auto-heal (Automatic)</Option>
              <Option value="approval">Approval Required</Option>
              <Option value="ignore">Ignore Drifts</Option>
            </Select>
          </div>
          <div>
            <label className="block mb-2 font-medium">Max Retry Attempts</label>
            <Select
              value={policy.max_attempts}
              onChange={(value) => setPolicy({ ...policy, max_attempts: value })}
              style={{ width: '100%' }}
            >
              {[1, 2, 3, 5, 10].map((n) => (
                <Option key={n} value={n}>
                  {n}
                </Option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block mb-2 font-medium">Cooldown (minutes)</label>
            <Select
              value={policy.cooldown_minutes}
              onChange={(value) => setPolicy({ ...policy, cooldown_minutes: value })}
              style={{ width: '100%' }}
            >
              {[15, 30, 60, 120, 360].map((n) => (
                <Option key={n} value={n}>
                  {n}
                </Option>
              ))}
            </Select>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default DriftPage;
