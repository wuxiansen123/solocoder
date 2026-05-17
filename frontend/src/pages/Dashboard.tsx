import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Spin } from 'antd';
import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  ApiOutlined,
  ThunderboltOutlined,
  CheckCircleOutlined,
  WarningOutlined
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { routesAPI, appsAPI } from '../services/api';

const Dashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalRoutes: 0,
    totalApps: 0,
    successRate: 99.5,
    avgLatency: 25
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [routesRes, appsRes] = await Promise.all([
          routesAPI.getAll(),
          appsAPI.getAll()
        ]);
        setStats(prev => ({
          ...prev,
          totalRoutes: routesRes.data.length,
          totalApps: appsRes.data.length
        }));
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const requestChartOption = {
    title: { text: '请求量趋势', left: 'center' },
    tooltip: { trigger: 'axis' },
    legend: { data: ['请求数', '错误数'], bottom: 0 },
    xAxis: {
      type: 'category',
      data: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00']
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: '请求数',
        type: 'line',
        smooth: true,
        data: [1200, 1900, 3000, 5000, 4200, 3500, 2800],
        areaStyle: {}
      },
      {
        name: '错误数',
        type: 'line',
        smooth: true,
        data: [10, 15, 25, 40, 35, 28, 20]
      }
    ]
  };

  const latencyChartOption = {
    title: { text: '延迟分布', left: 'center' },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: ['P50', 'P90', 'P95', 'P99', 'P99.9']
    },
    yAxis: { type: 'value', name: 'ms' },
    series: [
      {
        type: 'bar',
        data: [5, 15, 25, 50, 100],
        itemStyle: {
          color: '#1890ff'
        }
      }
    ]
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="路由总数"
              value={stats.totalRoutes}
              prefix={<ApiOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="应用总数"
              value={stats.totalApps}
              prefix={<ApiOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="请求成功率"
              value={stats.successRate}
              suffix="%"
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="平均延迟"
              value={stats.avgLatency}
              suffix="ms"
              prefix={<ThunderboltOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col span={12}>
          <Card>
            <ReactECharts option={requestChartOption} style={{ height: 350 }} />
          </Card>
        </Col>
        <Col span={12}>
          <Card>
            <ReactECharts option={latencyChartOption} style={{ height: 350 }} />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
