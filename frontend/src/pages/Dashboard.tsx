import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Tag, Table } from 'antd';
import {
  DashboardOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';
import { monitorApi } from '../services/api';
import { DashboardSummary, TaskMetrics, AlertEvent } from '../types';

const Dashboard: React.FC = () => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [, setTaskMetrics] = useState<TaskMetrics[]>([]);
  const [recentAlerts, setRecentAlerts] = useState<AlertEvent[]>([]);
  const [lagHistory, setLagHistory] = useState<{ time: string; value: number }[]>([]);
  const [tpsHistory, setTpsHistory] = useState<{ time: string; value: number }[]>([]);

  const fetchDashboard = async () => {
    try {
      const data = await monitorApi.getDashboard();
      setSummary(data.summary);
      setTaskMetrics(data.taskMetrics);
      setRecentAlerts(data.recentAlerts);

      const now = dayjs().format('HH:mm:ss');
      setLagHistory(prev => [...prev.slice(-59), { time: now, value: data.summary.averageLag }]);
      setTpsHistory(prev => [...prev.slice(-59), { time: now, value: data.summary.totalTps }]);
    } catch (error) {
      console.error('获取仪表盘数据失败:', error);
    }
  };

  useEffect(() => {
    fetchDashboard();
    const interval = setInterval(fetchDashboard, 5000);
    return () => clearInterval(interval);
  }, []);

  const getStatusTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      triggered: { color: 'red', text: '已触发' },
      acknowledged: { color: 'orange', text: '已确认' },
      resolved: { color: 'green', text: '已解决' },
    };
    const { color, text } = statusMap[status] || { color: 'default', text: status };
    return <Tag color={color}>{text}</Tag>;
  };

  const lagChartOption = {
    title: { text: '同步延迟趋势 (ms)', left: 'center' },
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: lagHistory.map(item => item.time),
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: '延迟',
        type: 'line',
        smooth: true,
        data: lagHistory.map(item => item.value),
        areaStyle: { color: 'rgba(255, 159, 64, 0.3)' },
        itemStyle: { color: '#ff9f40' },
      },
    ],
  };

  const tpsChartOption = {
    title: { text: 'TPS趋势 (行/秒)', left: 'center' },
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: tpsHistory.map(item => item.time),
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: 'TPS',
        type: 'line',
        smooth: true,
        data: tpsHistory.map(item => item.value),
        areaStyle: { color: 'rgba(102, 127, 234, 0.3)' },
        itemStyle: { color: '#667eea' },
      },
    ],
  };

  const alertColumns = [
    { title: '告警规则', dataIndex: 'rule', key: 'rule', render: (rule: any) => rule?.name || '-' },
    { title: '触发值', dataIndex: 'triggerValue', key: 'triggerValue' },
    { title: '描述', dataIndex: 'description', key: 'description' },
    { title: '状态', dataIndex: 'status', key: 'status', render: getStatusTag },
    {
      title: '触发时间',
      dataIndex: 'triggeredAt',
      key: 'triggeredAt',
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss'),
    },
  ];

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>监控仪表盘</h2>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="总任务数"
              value={summary?.totalTasks || 0}
              prefix={<DashboardOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="运行中"
              value={summary?.runningTasks || 0}
              valueStyle={{ color: '#3f8600' }}
              prefix={<PlayCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="已暂停"
              value={summary?.pausedTasks || 0}
              valueStyle={{ color: '#cf9b30' }}
              prefix={<PauseCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="异常任务"
              value={summary?.errorTasks || 0}
              valueStyle={{ color: '#cf1322' }}
              prefix={<ExclamationCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={8}>
          <Card>
            <Statistic
              title="平均延迟 (ms)"
              value={summary?.averageLag || 0}
              precision={2}
              prefix={<ExclamationCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="总TPS"
              value={summary?.totalTps || 0}
              prefix={<PlayCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="死信队列数"
              value={summary?.deadLetterCount || 0}
              valueStyle={{ color: summary?.deadLetterCount ? '#cf1322' : undefined }}
              prefix={<CloseCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={12}>
          <Card>
            <ReactECharts option={lagChartOption} style={{ height: 300 }} />
          </Card>
        </Col>
        <Col span={12}>
          <Card>
            <ReactECharts option={tpsChartOption} style={{ height: 300 }} />
          </Card>
        </Col>
      </Row>

      <Card title="最近告警">
        <Table
          columns={alertColumns}
          dataSource={recentAlerts}
          rowKey="id"
          pagination={false}
        />
      </Card>
    </div>
  );
};

export default Dashboard;
