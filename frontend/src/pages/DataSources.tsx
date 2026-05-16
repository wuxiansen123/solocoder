import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Space,
  Tag,
  message,
  Popconfirm,
  Row,
  Col,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, PlayCircleOutlined, SyncOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { dataSourceApi } from '../services/api';
import { DataSource } from '../types';

const { Option } = Select;

const DataSources: React.FC = () => {
  const [data, setData] = useState<DataSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<DataSource | null>(null);
  const [form] = Form.useForm();
  const [testingId, setTestingId] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const result = await dataSourceApi.getAll({ page: 1, pageSize: 100 });
      setData(result.list);
    } catch (error) {
      message.error('获取数据源列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getStatusTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      connected: { color: 'green', text: '已连接' },
      disconnected: { color: 'default', text: '未连接' },
      error: { color: 'red', text: '连接错误' },
    };
    const { color, text } = statusMap[status] || { color: 'default', text: status };
    return <Tag color={color}>{text}</Tag>;
  };

  const getTypeTag = (type: string) => {
    const typeMap: Record<string, string> = {
      mysql: 'blue',
      postgresql: 'cyan',
      mongodb: 'green',
      elasticsearch: 'orange',
      kafka: 'purple',
      rabbitmq: 'magenta',
      http_api: 'geekblue',
    };
    return <Tag color={typeMap[type] || 'default'}>{type.toUpperCase()}</Tag>;
  };

  const handleCreate = () => {
    setEditingItem(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: DataSource) => {
    setEditingItem(record);
    form.setFieldsValue({
      name: record.name,
      type: record.type,
      host: record.connectionConfig.host,
      port: record.connectionConfig.port,
      username: record.connectionConfig.username,
      password: record.connectionConfig.password,
      database: record.connectionConfig.database,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await dataSourceApi.delete(id);
      message.success('删除成功');
      fetchData();
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleTest = async (id: string) => {
    setTestingId(id);
    try {
      await dataSourceApi.test(id);
      message.success('连接测试成功');
      fetchData();
    } catch (error) {
      message.error('连接测试失败');
    } finally {
      setTestingId(null);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const connectionConfig = {
        host: values.host,
        port: values.port,
        username: values.username,
        password: values.password,
        database: values.database,
      };

      if (editingItem) {
        await dataSourceApi.update(editingItem.id, {
          name: values.name,
          type: values.type,
          connectionConfig,
        });
        message.success('更新成功');
      } else {
        await dataSourceApi.create({
          name: values.name,
          type: values.type,
          connectionConfig,
        });
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchData();
    } catch (error) {
      message.error('操作失败');
    }
  };

  const handleHealthCheck = async () => {
    try {
      await dataSourceApi.triggerHealthCheck();
      message.success('健康检查已触发');
      setTimeout(fetchData, 2000);
    } catch (error) {
      message.error('触发健康检查失败');
    }
  };

  const columns = [
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '类型', dataIndex: 'type', key: 'type', render: getTypeTag },
    {
      title: '主机',
      dataIndex: 'connectionConfig',
      key: 'host',
      render: (config: any) => config?.host || '-',
    },
    { title: '状态', dataIndex: 'status', key: 'status', render: getStatusTag },
    {
      title: '最后检测',
      dataIndex: 'lastCheckTime',
      key: 'lastCheckTime',
      render: (time: string) => (time ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : '-'),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: DataSource) => (
        <Space>
          <Button
            type="link"
            icon={<PlayCircleOutlined />}
            onClick={() => handleTest(record.id)}
            loading={testingId === record.id}
          >
            测试
          </Button>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm title="确定删除?" onConfirm={() => handleDelete(record.id)}>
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
      <Row justify="space-between" style={{ marginBottom: 16 }}>
        <Col>
          <h2>数据源管理</h2>
        </Col>
        <Col>
          <Space>
            <Button icon={<SyncOutlined />} onClick={handleHealthCheck}>
              健康检查
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              新建数据源
            </Button>
          </Space>
        </Col>
      </Row>

      <Card>
        <Table
          columns={columns}
          dataSource={data}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Modal
        title={editingItem ? '编辑数据源' : '新建数据源'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input placeholder="请输入数据源名称" />
          </Form.Item>
          <Form.Item name="type" label="类型" rules={[{ required: true }]}>
            <Select placeholder="请选择数据源类型">
              <Option value="mysql">MySQL</Option>
              <Option value="postgresql">PostgreSQL</Option>
              <Option value="mongodb">MongoDB</Option>
              <Option value="elasticsearch">Elasticsearch</Option>
              <Option value="kafka">Kafka</Option>
              <Option value="rabbitmq">RabbitMQ</Option>
              <Option value="http_api">HTTP API</Option>
            </Select>
          </Form.Item>
          <Form.Item name="host" label="主机地址" rules={[{ required: true }]}>
            <Input placeholder="请输入主机地址，如 localhost" />
          </Form.Item>
          <Form.Item name="port" label="端口" rules={[{ required: true }]}>
            <Input type="number" placeholder="请输入端口" />
          </Form.Item>
          <Form.Item name="username" label="用户名">
            <Input placeholder="请输入用户名" />
          </Form.Item>
          <Form.Item name="password" label="密码">
            <Input.Password placeholder="请输入密码" />
          </Form.Item>
          <Form.Item name="database" label="数据库/Topic名称">
            <Input placeholder="请输入数据库或Topic名称" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default DataSources;
