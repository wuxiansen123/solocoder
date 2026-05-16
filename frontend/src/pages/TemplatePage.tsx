import { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Space,
  Tag,
  Popconfirm,
  message,
  Card,
  Row,
  Col,
  Statistic,
  Progress,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  FileTextOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import api from '../services/api';

const { TextArea } = Input;
const { Option } = Select;

interface ConfigTemplateItem {
  key: string;
  valueType: string;
  defaultValue?: string;
  required?: boolean;
  description?: string;
}

interface ConfigTemplate {
  id: string;
  name: string;
  description?: string;
  app_type: string;
  config_items: ConfigTemplateItem[];
  version: string;
  status: 'draft' | 'published' | 'deprecated';
  created_at: string;
}

interface ComplianceReport {
  id: string;
  compliance_rate: number;
  non_compliant_items: any[];
  scan_time: string;
}

function TemplatePage() {
  const [templates, setTemplates] = useState<ConfigTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ConfigTemplate | null>(null);
  const [form] = Form.useForm();
  const [configItems, setConfigItems] = useState<ConfigTemplateItem[]>([]);
  const [apps, setApps] = useState<any[]>([]);
  const [complianceReports, setComplianceReports] = useState<ComplianceReport[]>([]);
  const [selectedApp, setSelectedApp] = useState<string>('');
  const [selectedEnv, setSelectedEnv] = useState<string>('');
  const [environments, setEnvironments] = useState<any[]>([]);

  useEffect(() => {
    fetchTemplates();
    fetchApps();
  }, []);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const response = await api.get('/templates');
      if (response.data.code === 0) {
        setTemplates(response.data.data.list || []);
      }
    } catch (error) {
      message.error('Failed to fetch templates');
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

  const handleAdd = () => {
    setEditingTemplate(null);
    setConfigItems([]);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: ConfigTemplate) => {
    setEditingTemplate(record);
    setConfigItems(record.config_items || []);
    form.setFieldsValue({
      name: record.name,
      description: record.description,
      app_type: record.app_type,
      version: record.version,
      status: record.status,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/templates/${id}`);
      message.success('Template deleted successfully');
      fetchTemplates();
    } catch (error) {
      message.error('Failed to delete template');
    }
  };

  const handleSave = async (values: any) => {
    try {
      if (editingTemplate) {
        await api.put(`/templates/${editingTemplate.id}`, { ...values, config_items: configItems });
        message.success('Template updated successfully');
      } else {
        await api.post('/templates', { ...values, config_items: configItems });
        message.success('Template created successfully');
      }
      setModalVisible(false);
      fetchTemplates();
    } catch (error) {
      message.error('Failed to save template');
    }
  };

  const handleApplyTemplate = async (templateId: string, appId: string, envId: string) => {
    try {
      await api.post(`/templates/${templateId}/apply/${appId}`, { sync_strategy: 'manual', envId });
      message.success('Template applied successfully');
    } catch (error) {
      message.error('Failed to apply template');
    }
  };

  const handleCheckCompliance = async (appId: string, envId: string) => {
    try {
      await api.post(`/templates/scan-compliance/${appId}/${envId}`);
      message.success('Compliance scan completed');
    } catch (error) {
      message.error('Failed to scan compliance');
    }
  };

  const addConfigItem = () => {
    setConfigItems([
      ...configItems,
      { key: '', valueType: 'string', required: false, description: '' },
    ]);
  };

  const removeConfigItem = (index: number) => {
    setConfigItems(configItems.filter((_, i) => i !== index);
  };

  const updateConfigItem = (index: number, field: string, value: any) => {
    const newItems = [...configItems];
    (newItems[index] as any)[field] = value;
    setConfigItems(newItems);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published': return 'success';
      case 'deprecated': return 'error';
      default: return 'default';
    }
  };

  const columns = [
    { title: 'Name', dataIndex: 'name', key: 'name' },
    { title: 'Description', dataIndex: 'description', key: 'description', ellipsis: true },
    {
      title: 'App Type',
      dataIndex: 'app_type',
      key: 'app_type',
      render: (type: string) => <Tag color="blue">{type}</Tag>,
    },
    { title: 'Version', dataIndex: 'version', key: 'version' },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => <Tag color={getStatusColor(status)}>{status}</Tag>,
    },
    {
      title: 'Config Items',
      dataIndex: 'config_items',
      key: 'config_items',
      render: (items: any[]) => items?.length || 0,
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: ConfigTemplate) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            Edit
          </Button>
          <Popconfirm
            title="Are you sure to delete this template?"
            onConfirm={() => handleDelete(record.id)}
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
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              New Template
            </Button>
          </Col>
        </Row>
      </Card>

      <Card title="Config Templates">
        <Table
          columns={columns}
          dataSource={templates}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Card title="Apply Template & Compliance Check">
        <Row gutter={16} className="mb-4">
          <Col span={8}>
            <Select
              placeholder="Select Application"
              style={{ width: '100%' }}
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
          </Col>
          <Col span={8}>
            <Select
              placeholder="Select Environment"
              style={{ width: '100%' }}
              value={selectedEnv || undefined}
              onChange={setSelectedEnv}
            >
              {environments.map((env) => (
                <Option key={env.id} value={env.id}>
                  {env.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col span={8}>
            <Space>
              <Select
              placeholder="Select Template"
              style={{ width: 200 }}
            >
              {templates.map((t) => (
                <Option key={t.id} value={t.id}>
                  {t.name}
                </Option>
              ))}
            </Select>
              <Button type="primary" icon={<FileTextOutlined />} onClick={() => {}}>
                Apply
              </Button>
              <Button icon={<CheckCircleOutlined />} onClick={() => handleCheckCompliance(selectedApp, selectedEnv)}>
                Check Compliance
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      <Card title="Compliance Statistics">
        <Row gutter={16}>
          <Col span={8}>
          <Statistic
            title="Total Templates"
            value={templates.length}
            prefix={<FileTextOutlined />}
          />
        </Col>
          <Col span={8}>
          <Statistic
            title="Published"
            value={templates.filter((t) => t.status === 'published').length}
            valueStyle={{ color: '#3f8600' }}
            prefix={<CheckCircleOutlined />}
          />
        </Col>
          <Col span={8}>
          <Statistic
            title="Compliance Rate"
            value={95.5}
            precision={2}
            suffix="%"
            valueStyle={{ color: '#1890ff' }}
            prefix={<PlayCircleOutlined />}
          />
        </Col>
        </Row>
        <div className="mt-6">
          <h4>Overall Compliance</h4>
          <Progress percent={95} status="active" />
        </div>
      </Card>

      <Modal
        title={editingTemplate ? 'Edit Template' : 'Create Template'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={() => form.submit()}
        width={800}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item name="name" label="Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <TextArea rows={3} />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="app_type" label="App Type" rules={[{ required: true }]}>
                <Select>
                  <Option value="nodejs">Node.js</Option>
                  <Option value="spring-boot">Spring Boot</Option>
                  <Option value="nginx">Nginx</Option>
                  <Option value="python">Python</Option>
                  <Option value="other">Other</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="version" label="Version" initialValue="1.0.0">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="status" label="Status" initialValue="draft">
            <Select>
              <Option value="draft">Draft</Option>
              <Option value="published">Published</Option>
              <Option value="deprecated">Deprecated</Option>
            </Select>
          </Form.Item>

          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <strong>Config Items</strong>
              <Button type="dashed" onClick={addConfigItem} icon={<PlusOutlined />}>
                Add Item
              </Button>
            </div>
            {configItems.map((item, index) => (
              <Card key={index} size="small" className="mb-2">
                <Row gutter={8}>
                  <Col span={6}>
                    <Input
                      placeholder="Key"
                      value={item.key}
                      onChange={(e) => updateConfigItem(index, 'key', e.target.value)}
                    />
                  </Col>
                  <Col span={5}>
                    <Select
                      value={item.valueType}
                      onChange={(value) => updateConfigItem(index, 'valueType', value)}
                      style={{ width: '100%' }}
                    >
                      <Option value="string">String</Option>
                      <Option value="int">Integer</Option>
                      <Option value="float">Float</Option>
                      <Option value="bool">Boolean</Option>
                      <Option value="json">JSON</Option>
                    </Select>
                  </Col>
                  <Col span={6}>
                    <Input
                      placeholder="Default Value"
                      value={item.defaultValue}
                      onChange={(e) => updateConfigItem(index, 'defaultValue', e.target.value)}
                    />
                  </Col>
                  <Col span={5}>
                    <Select
                      value={item.required ? 'required' : 'optional'}
                      onChange={(value) => updateConfigItem(index, 'required', value === 'required')}
                      style={{ width: '100%' }}
                    >
                      <Option value="optional">Optional</Option>
                      <Option value="required">Required</Option>
                    </Select>
                  </Col>
                  <Col span={2}>
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => removeConfigItem(index)}
                    />
                  </Col>
                </Row>
                <div className="mt-2">
                  <Input
                    placeholder="Description"
                    value={item.description}
                    onChange={(e) => updateConfigItem(index, 'description', e.target.value)}
                  />
                </div>
              </Card>
            ))}
          </div>
        </Form>
      </Modal>
    </div>
  );
}

export default TemplatePage;
