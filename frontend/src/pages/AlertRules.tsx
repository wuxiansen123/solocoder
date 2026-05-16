import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Space,
  Tag,
  message,
  Popconfirm,
  Row,
  Col,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { monitorApi } from '../services/api';
import { AlertRule } from '../types';

const { Option } = Select;

const AlertRules: React.FC = () => {
  const [data, setData] = useState<AlertRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<AlertRule | null>(null);
  const [form] = Form.useForm();

  const fetchData = async () => {
    setLoading(true);
    try {
      const result = await monitorApi.getAlertRules({ page: 1, pageSize: 100 });
      setData(result.list);
    } catch (error) {
      message.error('获取告警规则失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreate = () => {
    setEditingItem(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: AlertRule) => {
    setEditingItem(record);
    form.setFieldsValue({
      name: record.name,
      metric: record.metric,
      operator: record.operator,
      threshold: record.threshold,
      notificationType: record.notificationType,
      notificationConfig: record.notificationConfig,
      enabled: record.enabled,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await monitorApi.deleteAlertRule(id);
      message.success('删除成功');
      fetchData();
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (editingItem) {
        await monitorApi.updateAlertRule(editingItem.id, values);
        message.success('更新成功');
      } else {
        await monitorApi.createAlertRule(values);
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchData();
    } catch (error) {
      message.error('操作失败');
    }
  };

  const getMetricText = (metric: string) => {
    const map: Record<string, string> = {
      lag: '同步延迟',
      tps: 'TPS',
      status: '任务状态',
    };
    return map[metric] || metric;
  };

  const getOperatorText = (operator: string) => {
    const map: Record<string, string> = {
      '>': '大于',
      '>=': '大于等于',
      '<': '小于',
      '<=': '小于等于',
      '=': '等于',
      '!=': '不等于',
    };
    return map[operator] || operator;
  };

  const getNotificationTypeText = (type: string) => {
    const map: Record<string, string> = {
      email: '邮件',
      webhook: 'Webhook',
    };
    return map[type] || type;
  };

  const columns = [
    { title: '规则名称', dataIndex: 'name', key: 'name' },
    {
      title: '监控指标',
      dataIndex: 'metric',
      key: 'metric',
      render: getMetricText,
    },
    {
      title: '运算符',
      dataIndex: 'operator',
      key: 'operator',
      render: getOperatorText,
    },
    { title: '阈值', dataIndex: 'threshold', key: 'threshold' },
    {
      title: '通知方式',
      dataIndex: 'notificationType',
      key: 'notificationType',
      render: getNotificationTypeText,
    },
    {
      title: '启用状态',
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean) => (
        <Tag color={enabled ? 'green' : 'default'}>{enabled ? '已启用' : '已禁用'}</Tag>
      ),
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
      render: (_: any, record: AlertRule) => (
        <Space>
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
          <h2>告警规则</h2>
        </Col>
        <Col>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            新建规则
          </Button>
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
        title={editingItem ? '编辑告警规则' : '新建告警规则'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="规则名称" rules={[{ required: true }]}>
            <Input placeholder="请输入规则名称" />
          </Form.Item>
          <Form.Item name="metric" label="监控指标" rules={[{ required: true }]}>
            <Select placeholder="请选择监控指标">
              <Option value="lag">同步延迟 (ms)</Option>
              <Option value="tps">TPS (行/秒)</Option>
              <Option value="status">任务状态</Option>
            </Select>
          </Form.Item>
          <Form.Item name="operator" label="运算符" rules={[{ required: true }]}>
            <Select placeholder="请选择运算符">
              <Option value=">">大于</Option>
              <Option value=">=">大于等于</Option>
              <Option value="<">小于</Option>
              <Option value="<=">小于等于</Option>
              <Option value="=">等于</Option>
              <Option value="!=">不等于</Option>
            </Select>
          </Form.Item>
          <Form.Item name="threshold" label="阈值" rules={[{ required: true }]}>
            <Input type="number" placeholder="请输入阈值" />
          </Form.Item>
          <Form.Item name="notificationType" label="通知方式" rules={[{ required: true }]}>
            <Select placeholder="请选择通知方式">
              <Option value="email">邮件</Option>
              <Option value="webhook">Webhook</Option>
            </Select>
          </Form.Item>
          <Form.Item name="enabled" label="启用状态" valuePropName="checked">
            <Switch defaultChecked />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default AlertRules;
