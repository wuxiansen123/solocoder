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
  message,
  Popconfirm,
  Tag,
  Card,
  Row,
  Col,
  InputNumber,
  Typography
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, KeyOutlined, CopyOutlined } from '@ant-design/icons';
import { appsAPI } from '../services/api';

const { Text } = Typography;

interface App {
  id: string;
  appName: string;
  apiKey: string;
  authType: string;
  allowedIps: string[];
  allowedReferers: string[];
  status: string;
  createdBy: string;
}

const Apps: React.FC = () => {
  const [apps, setApps] = useState<App[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingApp, setEditingApp] = useState<App | null>(null);
  const [form] = Form.useForm();

  const fetchApps = async () => {
    try {
      const response = await appsAPI.getAll();
      setApps(response.data);
    } catch (error) {
      message.error('获取应用列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApps();
  }, []);

  const handleAdd = () => {
    setEditingApp(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: App) => {
    setEditingApp(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await appsAPI.delete(id);
      message.success('删除成功');
      fetchApps();
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleRegenerateKey = async (id: string) => {
    try {
      const response = await appsAPI.regenerateKey(id);
      message.success('密钥重新生成成功');
      Modal.info({
        title: '新的API密钥',
        content: (
          <div>
            <p>API Key: <Text code copyable>{response.data.apiKey}</Text></p>
            <p>Secret Key: <Text code copyable>{response.data.secretKey}</Text></p>
            <p style={{ color: '#faad14' }}>请妥善保存，之后将无法再次查看完整的Secret Key！</p>
          </div>
        )
      });
      fetchApps();
    } catch (error) {
      message.error('密钥重新生成失败');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingApp) {
        await appsAPI.update(editingApp.id, values);
        message.success('更新成功');
      } else {
        const response = await appsAPI.create(values);
        Modal.info({
          title: 'API密钥信息',
          content: (
            <div>
              <p>API Key: <Text code copyable>{response.data.apiKey}</Text></p>
              <p>Secret Key: <Text code copyable>{response.data.secretKey}</Text></p>
              <p style={{ color: '#faad14' }}>请妥善保存，之后将无法再次查看完整的Secret Key！</p>
            </div>
          )
        });
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchApps();
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      message.error(editingApp ? '更新失败' : '创建失败');
    }
  };

  const columns = [
    {
      title: '应用名称',
      dataIndex: 'appName',
      key: 'appName'
    },
    {
      title: 'API Key',
      dataIndex: 'apiKey',
      key: 'apiKey',
      render: (key: string) => (
        <Space>
          <Text code style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {key}
          </Text>
          <Button
            type="text"
            size="small"
            icon={<CopyOutlined />}
            onClick={() => {
              navigator.clipboard.writeText(key);
              message.success('已复制');
            }}
          />
        </Space>
      )
    },
    {
      title: '认证类型',
      dataIndex: 'authType',
      key: 'authType',
      render: (type: string) => {
        const typeMap: Record<string, string> = {
          apikey: 'API Key',
          jwt: 'JWT',
          oauth2: 'OAuth2.0'
        };
        return <Tag color="blue">{typeMap[type] || type}</Tag>;
      }
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : 'red'}>
          {status === 'active' ? '激活' : '禁用'}
        </Tag>
      )
    },
    {
      title: '创建者',
      dataIndex: 'createdBy',
      key: 'createdBy'
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: App) => (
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
            icon={<KeyOutlined />}
            onClick={() => handleRegenerateKey(record.id)}
          >
            重新生成密钥
          </Button>
          <Popconfirm
            title="确定要删除这个应用吗？"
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
        <h2 style={{ margin: 0 }}>应用管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新建应用
        </Button>
      </div>
      <Table
        columns={columns}
        dataSource={apps}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />
      <Modal
        title={editingApp ? '编辑应用' : '新建应用'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={700}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            authType: 'apikey',
            status: 'active',
            allowedIps: [],
            allowedReferers: []
          }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="appName"
                label="应用名称"
                rules={[{ required: true, message: '请输入应用名称' }]}
              >
                <Input placeholder="请输入应用名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="authType" label="认证类型">
                <Select>
                  <Select.Option value="apikey">API Key</Select.Option>
                  <Select.Option value="jwt">JWT</Select.Option>
                  <Select.Option value="oauth2">OAuth2.0</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="status" label="状态" valuePropName="checked">
                <Switch
                  checkedChildren="激活"
                  unCheckedChildren="禁用"
                  onChange={(checked) => {
                    form.setFieldValue('status', checked ? 'active' : 'inactive');
                  }}
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="allowedIps" label="IP白名单">
            <Select mode="tags" placeholder="输入IP地址，按回车添加" />
          </Form.Item>
          <Form.Item name="allowedReferers" label="Referer白名单">
            <Select mode="tags" placeholder="输入Referer，按回车添加" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default Apps;
