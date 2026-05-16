import { useState, useEffect, useRef } from 'react';
import {
  Card,
  Select,
  Button,
  Space,
  Row,
  Col,
  Statistic,
  Table,
  Tag,
  Modal,
  Form,
  Input,
  message,
  Descriptions,
} from 'antd';
import {
  ArrowRightOutlined,
  PlusOutlined,
  DeleteOutlined,
  EyeOutlined,
  AlertOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import * as d3 from 'd3';
import api from '../services/api';

const { Option } = Select;

interface ConfigDependency {
  id: string;
  app_id: string;
  env_id: string;
  config_key: string;
  dependent_app_id: string;
  dependent_config_key?: string;
  dependency_type: 'hard' | 'soft' | 'reference';
  description?: string;
}

interface GraphNode {
  id: string;
  label: string;
  type: 'config' | 'app';
  appId: string;
  valueType?: string;
}

interface GraphEdge {
  source: string;
  target: string;
  type: string;
}

function DependencyPage() {
  const [apps, setApps] = useState<any[]>([]);
  const [environments, setEnvironments] = useState<any[]>([]);
  const [selectedApp, setSelectedApp] = useState<string>('');
  const [selectedEnv, setSelectedEnv] = useState<string>('');
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [dependencies, setDependencies] = useState<ConfigDependency[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const svgRef = useRef<SVGSVGElement>(null);
  const [impactData, setImpactData] = useState<any>(null);
  const [impactModalVisible, setImpactModalVisible] = useState(false);
  const [selectedConfigKeys, setSelectedConfigKeys] = useState<string[]>([]);

  useEffect(() => {
    fetchApps();
  }, []);

  useEffect(() => {
    if (selectedApp && selectedEnv) {
      fetchDependencyGraph();
      fetchDependencies();
    }
  }, [selectedApp, selectedEnv]);

  useEffect(() => {
    if (nodes.length > 0 && svgRef.current) {
      renderGraph();
    }
  }, [nodes, edges]);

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

  const fetchDependencyGraph = async () => {
    try {
      const response = await api.get(`/dependencies/graph/${selectedApp}/${selectedEnv}`);
      if (response.data.code === 0) {
        setNodes(response.data.data.nodes || []);
        setEdges(response.data.data.edges || []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const fetchDependencies = async () => {
    try {
      const response = await api.get(`/dependencies/${selectedApp}/${selectedEnv}`);
      if (response.data.code === 0) {
        setDependencies(response.data.data || []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleAddDependency = async (values: any) => {
    try {
      await api.post('/dependencies', values);
      message.success('Dependency created successfully');
      setModalVisible(false);
      fetchDependencyGraph();
      fetchDependencies();
    } catch (error) {
      message.error('Failed to create dependency');
    }
  };

  const handleDeleteDependency = async (id: string) => {
    try {
      await api.delete(`/dependencies/${id}`);
      message.success('Dependency deleted successfully');
      fetchDependencyGraph();
      fetchDependencies();
    } catch (error) {
      message.error('Failed to delete dependency');
    }
  };

  const analyzeImpact = async () => {
    try {
      const response = await api.post('/dependencies/impact-analysis', {
        appId: selectedApp,
        envId: selectedEnv,
        configKeys: selectedConfigKeys,
      });
      if (response.data.code === 0) {
        setImpactData(response.data.data);
        setImpactModalVisible(true);
      }
    } catch (error) {
      message.error('Failed to analyze impact');
    }
  };

  const renderGraph = () => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = 800;
    const height = 500;

    svg.attr('width', width).attr('height', height);

    const simulation = d3.forceSimulation(nodes as any)
      .force('link', d3.forceLink(edges).id((d: any) => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2));

    const link = svg.append('g')
      .selectAll('line')
      .data(edges)
      .enter()
      .append('line')
      .attr('stroke', '#999')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', 2);

    const node = svg.append('g')
      .selectAll('circle')
      .data(nodes)
      .enter()
      .append('circle')
      .attr('r', (d: any) => d.type === 'app' ? 20 : 12)
      .attr('fill', (d: any) => d.type === 'app' ? '#1890ff' : '#52c41a')
      .call(d3.drag()
        .on('start', (event: any, d: any) => {
          simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', (event: any, d: any) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on('end', (event: any, d: any) => {
          simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        }));

    const label = svg.append('g')
      .selectAll('text')
      .data(nodes)
      .enter()
      .append('text')
      .text((d: any) => d.label)
      .attr('font-size', 10)
      .attr('dx', 15)
      .attr('dy', 4);

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node
        .attr('cx', (d: any) => d.x)
        .attr('cy', (d: any) => d.y);

      label
        .attr('x', (d: any) => d.x)
        .attr('y', (d: any) => d.y);
    });
  };

  const getDependencyTypeColor = (type: string) => {
    switch (type) {
      case 'hard': return 'red';
      case 'soft': return 'blue';
      case 'reference': return 'green';
      default: return 'default';
    }
  };

  const dependencyColumns = [
    { title: 'Config Key', dataIndex: 'config_key', key: 'config_key' },
    { title: 'Dependent App', dataIndex: 'dependent_app_id', key: 'dependent_app_id' },
    { title: 'Dependent Config', dataIndex: 'dependent_config_key', key: 'dependent_config_key' },
    {
      title: 'Type',
      dataIndex: 'dependency_type',
      key: 'dependency_type',
      render: (type: string) => <Tag color={getDependencyTypeColor(type)}>{type}</Tag>,
    },
    { title: 'Description', dataIndex: 'description', key: 'description', ellipsis: true },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: ConfigDependency) => (
        <Button
          type="link"
          danger
          icon={<DeleteOutlined />}
          onClick={() => handleDeleteDependency(record.id)}
        >
          Delete
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <Space>
          <Select
            placeholder="Select Application"
            style={{ width: 250 }}
            value={selectedApp || undefined}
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
          <Select
            placeholder="Select Environment"
            style={{ width: 200 }}
            value={selectedEnv || undefined}
            onChange={setSelectedEnv}
          >
            {environments.map((env) => (
              <Option key={env.id} value={env.id}>
                {env.name}
              </Option>
            ))}
          </Select>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalVisible(true)}>
            Add Dependency
          </Button>
        </Space>
      </Card>

      <Card title="Dependency Graph">
        <div className="flex justify-center items-center bg-gray-50 rounded-lg p-4 min-h-[500px]">
          <svg ref={svgRef} className="border border-gray-200 rounded bg-white" />
        </div>
        <div className="mt-4 flex justify-center space-x-4">
          <div className="flex items-center">
            <div className="w-4 h-4 rounded-full bg-blue-500 mr-2"></div>
            <span>Application</span>
          </div>
          <div className="flex items-center">
            <div className="w-3 h-3 rounded-full bg-green-500 mr-2"></div>
            <span>Configuration</span>
          </div>
        </div>
      </Card>

      <Card title="Impact Analysis">
        <Row gutter={16}>
          <Col span={18}>
            <Select
              mode="multiple"
              placeholder="Select config keys to analyze impact"
              style={{ width: '100%' }}
              value={selectedConfigKeys}
              onChange={setSelectedConfigKeys}
            >
              {nodes
                .filter((n) => n.type === 'config')
                .map((node) => (
                  <Option key={node.id} value={node.label}>
                    {node.label}
                  </Option>
                ))}
            </Select>
          </Col>
          <Col span={6}>
            <Button
              type="primary"
              icon={<AlertOutlined />}
              onClick={analyzeImpact}
              block
              disabled={selectedConfigKeys.length === 0}
            >
              Analyze Impact
            </Button>
          </Col>
        </Row>
      </Card>

      <Card title="Dependency List">
        <Table
          columns={dependencyColumns}
          dataSource={dependencies}
          rowKey="id"
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Card title="Statistics">
        <Row gutter={16}>
          <Col span={8}>
            <Statistic title="Total Dependencies" value={dependencies.length} />
          </Col>
          <Col span={8}>
            <Statistic
              title="Hard Dependencies"
              value={dependencies.filter((d) => d.dependency_type === 'hard').length}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="Reference Dependencies"
              value={dependencies.filter((d) => d.dependency_type === 'reference').length}
              valueStyle={{ color: '#52c41a' }}
            />
          </Col>
        </Row>
      </Card>

      <Modal
        title="Add Dependency"
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={() => form.submit()}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleAddDependency}>
          <Form.Item name="configKey" label="Config Key" rules={[{ required: true }]}>
            <Input placeholder="e.g., DB_HOST" />
          </Form.Item>
          <Form.Item name="dependentAppId" label="Dependent Application" rules={[{ required: true }]}>
            <Select placeholder="Select dependent application">
              {apps.map((app) => (
                <Option key={app.id} value={app.id}>
                  {app.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="dependentConfigKey" label="Dependent Config Key">
            <Input placeholder="e.g., API_URL (optional)" />
          </Form.Item>
          <Form.Item name="dependencyType" label="Dependency Type" rules={[{ required: true }]}>
            <Select>
              <Option value="hard">Hard (Critical)</Option>
              <Option value="soft">Soft (Recommended)</Option>
              <Option value="reference">Reference (Informational)</Option>
            </Select>
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={3} placeholder="Describe the dependency relationship" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Impact Analysis Results"
        open={impactModalVisible}
        onCancel={() => setImpactModalVisible(false)}
        width={700}
        footer={[
          <Button key="close" onClick={() => setImpactModalVisible(false)}>
            Close
          </Button>,
        ]}
      >
        {impactData && (
          <div className="space-y-6">
            <Descriptions bordered column={2}>
              <Descriptions.Item label="Risk Level">
                <Tag color={impactData.riskLevel === 'critical' ? 'red' : impactData.riskLevel === 'high' ? 'orange' : 'blue'}>
                  {impactData.riskLevel?.toUpperCase()}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Risk Score">
                {impactData.riskScore} / 100
              </Descriptions.Item>
              <Descriptions.Item label="Affected Applications">
                {impactData.affectedApps?.length || 0}
              </Descriptions.Item>
              <Descriptions.Item label="Affected Configurations">
                {impactData.affectedConfigs?.length || 0}
              </Descriptions.Item>
            </Descriptions>

            <div>
              <h4 className="font-semibold mb-3">Risk Factors</h4>
              {impactData.riskFactors?.map((factor: string, index: number) => (
                <div key={index} className="flex items-center mb-2">
                  <AlertOutlined className="text-orange-500 mr-2" />
                  {factor}
                </div>
              ))}
            </div>

            <div>
              <h4 className="font-semibold mb-3">Affected Configurations</h4>
              <Table
                dataSource={impactData.affectedConfigs || []}
                columns={[
                  { title: 'Config Key', dataIndex: 'configKey', key: 'configKey' },
                  { title: 'App ID', dataIndex: 'appId', key: 'appId' },
                  {
                    title: 'Dependency Type',
                    dataIndex: 'dependencyType',
                    key: 'dependencyType',
                    render: (type: string) => <Tag color={getDependencyTypeColor(type)}>{type}</Tag>,
                  },
                ]}
                pagination={false}
                size="small"
              />
            </div>

            {impactData.requiresApproval && (
              <div className="p-4 bg-orange-50 border border-orange-200 rounded flex items-center">
                <AlertOutlined className="text-orange-500 mr-3 text-xl" />
                <div>
                  <strong>Approval Required</strong>
                  <p className="text-sm m-0">
                    Due to high risk level, this change requires approval before release.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default DependencyPage;
