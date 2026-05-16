import { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Select,
  InputNumber,
  Switch,
  message,
  Divider,
  Statistic,
  Row,
  Col,
  Popconfirm,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { dataQualityApi } from '../services/api';
import { SlaPolicy, SlaViolation, SlaDailyStat } from '../types';
import dayjs from 'dayjs';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts';

const { Option } = Select;

const SlaManagementPage = () => {
  const { taskId } = useParams<{ taskId: string }>();
  const [loading, setLoading] = useState(false);
  const [policies, setPolicies] = useState<SlaPolicy[]>([]);
  const [violations, setViolations] = useState<SlaViolation[]>([]);
  const [dailyStats, setDailyStats] = useState<SlaDailyStat[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<SlaPolicy | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    if (taskId) {
      loadPolicies();
      loadViolations();
      loadDailyStats();
    }
  }, [taskId]);

  const loadPolicies = async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const data = await dataQualityApi.getSlaPolicies(taskId);
      setPolicies(data);
    } catch (error) {
      message.error('加载SLA策略失败');
      console.error('Failed to load policies:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadViolations = async () => {
    if (!taskId) return;
    try {
      const data = await dataQualityApi.getSlaViolations(taskId, { days: 7 });
      setViolations(data);
    } catch (error) {
      console.error('Failed to load violations:', error);
    }
  };

  const loadDailyStats = async () => {
    if (!taskId) return;
    try {
      const data = await dataQualityApi.getSlaDailyStats(taskId, { days: 30 });
      setDailyStats(data);
    } catch (error) {
      console.error('Failed to load daily stats:', error);
    }
  };

  const handleAdd = () => {
    setEditingPolicy(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (policy: SlaPolicy) => {
    setEditingPolicy(policy);
    form.setFieldsValue({
      metric: policy.metric,
      threshold: policy.threshold,
      evaluationWindowMinutes: policy.evaluationWindowMinutes,
      notificationLevel: policy.notificationLevel,
      enabled: policy.enabled,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await dataQualityApi.deleteSlaPolicy(id);
      message.success('删除SLA策略成功');
      loadPolicies();
    } catch (error) {
      message.error('删除SLA策略失败');
      console.error('Failed to delete policy:', error);
    }
  };

  const handleSubmit = async () => {
    if (!taskId) return;

    try {
      const values = await form.validateFields();

      if (editingPolicy) {
        await dataQualityApi.updateSlaPolicy(editingPolicy.id, values);
        message.success('更新SLA策略成功');
      } else {
        await dataQualityApi.createSlaPolicy({
          ...values,
          taskId,
        });
        message.success('创建SLA策略成功');
      }

      setModalVisible(false);
      loadPolicies();
    } catch (error) {
      message.error('保存SLA策略失败');
      console.error('Failed to save policy:', error);
    }
  };

  const handleEvaluate = async () => {
    try {
      await dataQualityApi.evaluateSlaPolicies();
      message.success('SLA评估完成');
      loadViolations();
    } catch (error) {
      message.error('SLA评估失败');
      console.error('Failed to evaluate policies:', error);
    }
  };

  const policyColumns = [
    {
      title: '监控指标',
      dataIndex: 'metric',
      key: 'metric',
      width: 120,
      render: (metric: string) => {
        const metricMap: Record<string, { color: string; text: string }> = {
          latency: { color: 'blue', text: '延迟' },
          tps: { color: 'green', text: 'TPS' },
          consistency: { color: 'orange', text: '一致性' },
        };
        const info = metricMap[metric] || { color: 'default', text: metric };
        return <Tag color={info.color}>{info.text}</Tag>;
      },
    },
    {
      title: '阈值',
      dataIndex: 'threshold',
      key: 'threshold',
      width: 100,
      render: (threshold: number, record: SlaPolicy) => (
        <span>
          {threshold}
          {record.metric === 'latency' ? ' ms' : record.metric === 'tps' ? ' 条/秒' : ' %'}
        </span>
      ),
    },
    {
      title: '评估窗口',
      dataIndex: 'evaluationWindowMinutes',
      key: 'evaluationWindowMinutes',
      width: 100,
      render: (minutes: number) => `${minutes} 分钟`,
    },
    {
      title: '通知级别',
      dataIndex: 'notificationLevel',
      key: 'notificationLevel',
      width: 100,
      render: (level: string) => {
        const levelMap: Record<string, { color: string; text: string }> = {
          normal: { color: 'green', text: '普通' },
          warning: { color: 'orange', text: '警告' },
          critical: { color: 'red', text: '严重' },
        };
        const info = levelMap[level] || { color: 'default', text: level };
        return <Tag color={info.color}>{info.text}</Tag>;
      },
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 80,
      render: (enabled: boolean) => (
        <Tag color={enabled ? 'green' : 'default'}>{enabled ? '启用' : '禁用'}</Tag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'action',
      fixed: 'right' as const,
      width: 150,
      render: (_: any, record: SlaPolicy) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个SLA策略吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const violationColumns = [
    {
      title: '监控指标',
      dataIndex: 'policyId',
      key: 'policyId',
      width: 100,
      render: (policyId: string) => {
        const policy = policies.find(p => p.id === policyId);
        if (!policy) return '-';
        const metricMap: Record<string, { color: string; text: string }> = {
          latency: { color: 'blue', text: '延迟' },
          tps: { color: 'green', text: 'TPS' },
          consistency: { color: 'orange', text: '一致性' },
        };
        const info = metricMap[policy.metric] || { color: 'default', text: policy.metric };
        return <Tag color={info.color}>{info.text}</Tag>;
      },
    },
    {
      title: '当前值',
      dataIndex: 'metricValue',
      key: 'metricValue',
      width: 100,
      render: (value: number) => value.toFixed(2),
    },
    {
      title: '违规次数',
      dataIndex: 'violationCount',
      key: 'violationCount',
      width: 100,
      render: (count: number) => (
        <Tag color={count > 3 ? 'red' : count > 1 ? 'orange' : 'blue'}>{count} 次</Tag>
      ),
    },
    {
      title: '触发时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss'),
    },
  ];

  const chartData = dailyStats.map(stat => ({
    date: dayjs(stat.statDate).format('MM-DD'),
    avgLatency: stat.avgLatency,
    avgTps: stat.avgTps,
    consistency: stat.consistencyPassRate,
    violations: stat.totalViolations,
  }));

  return (
    <div>
      <Card
        extra={
          <Space>
            <Button icon={<PlayCircleOutlined />} onClick={handleEvaluate}>
              立即评估
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              添加策略
            </Button>
          </Space>
        }
      >
        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col span={6}>
            <Card size="small">
              <Statistic
                title="SLA策略总数"
                value={policies.length}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic
                title="启用策略数"
                value={policies.filter(p => p.enabled).length}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic
                title="近7天违规次数"
                value={violations.length}
                valueStyle={{ color: violations.length > 0 ? '#ff4d4f' : '#52c41a' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic
                title="平均一致性"
                value={dailyStats.length > 0
                  ? (dailyStats.reduce((sum, s) => sum + s.consistencyPassRate, 0) / dailyStats.length).toFixed(1)
                  : 0}
                suffix="%"
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
        </Row>

        <Divider orientation="left">SLA策略列表</Divider>

        <Table
          columns={policyColumns}
          dataSource={policies}
          rowKey="id"
          loading={loading}
          pagination={false}
        />

        <Divider orientation="left">SLA趋势图（近30天）</Divider>

        <Card size="small" style={{ marginBottom: 24 }}>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <RechartsTooltip />
              <Legend />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="avgLatency"
                name="平均延迟(ms)"
                stroke="#8884d8"
                strokeWidth={2}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgTps"
                name="平均TPS"
                stroke="#82ca9d"
                strokeWidth={2}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="consistency"
                name="一致性(%)"
                stroke="#ffc658"
                strokeWidth={2}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="violations"
                name="违规次数"
                stroke="#ff4d4f"
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Divider orientation="left">最近违规记录</Divider>

        <Table
          columns={violationColumns}
          dataSource={violations}
          rowKey="id"
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
          }}
        />
      </Card>

      <Modal
        title={editingPolicy ? '编辑SLA策略' : '添加SLA策略'}
        visible={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
        okText="保存"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            metric: 'latency',
            threshold: 1000,
            evaluationWindowMinutes: 5,
            notificationLevel: 'warning',
            enabled: true,
          }}
        >
          <Form.Item
            name="metric"
            label="监控指标"
            rules={[{ required: true, message: '请选择监控指标' }]}
          >
            <Select>
              <Option value="latency">延迟 (ms)</Option>
              <Option value="tps">TPS (条/秒)</Option>
              <Option value="consistency">一致性 (%)</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="threshold"
            label="阈值"
            rules={[{ required: true, message: '请输入阈值' }]}
          >
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              placeholder="请输入阈值"
            />
          </Form.Item>

          <Form.Item
            name="evaluationWindowMinutes"
            label="评估窗口 (分钟)"
            rules={[{ required: true, message: '请输入评估窗口' }]}
          >
            <InputNumber
              min={1}
              style={{ width: '100%' }}
              placeholder="请输入评估窗口（分钟）"
            />
          </Form.Item>

          <Form.Item
            name="notificationLevel"
            label="通知级别"
            rules={[{ required: true, message: '请选择通知级别' }]}
          >
            <Select>
              <Option value="normal">普通</Option>
              <Option value="warning">警告</Option>
              <Option value="critical">严重</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="enabled"
            label="启用状态"
            valuePropName="checked"
          >
            <Switch checkedChildren="启用" unCheckedChildren="禁用" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default SlaManagementPage;
