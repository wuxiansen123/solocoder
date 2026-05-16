import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Card, Descriptions, Table, Statistic, Row, Col, Button, Space, Tag, message, Tabs } from 'antd';
import {
  ArrowLeftOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
  StopOutlined,
  CheckCircleOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';
import { syncTaskApi, monitorApi } from '../services/api';
import { SyncTask, TaskExecution, TaskMetrics } from '../types';
import DataConsistencyPage from './DataConsistency';
import SlaManagementPage from './SLAManagement';

const TaskDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [task, setTask] = useState<SyncTask | null>(null);
  const [metrics, setMetrics] = useState<TaskMetrics | null>(null);
  const [executions, setExecutions] = useState<TaskExecution[]>([]);
  const [lagHistory, setLagHistory] = useState<{ time: string; value: number }[]>([]);
  const [tpsHistory, setTpsHistory] = useState<{ time: string; value: number }[]>([]);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchData = async () => {
    if (!id) return;
    try {
      const [taskData, executionsData, metricsData] = await Promise.all([
        syncTaskApi.get(id),
        syncTaskApi.getExecutions(id, { page: 1, pageSize: 20 }),
        monitorApi.getTaskMetrics(id),
      ]);
      setTask(taskData);
      setExecutions(executionsData.list);
      setMetrics(metricsData);

      const now = dayjs().format('HH:mm:ss');
      setLagHistory(prev => [...prev.slice(-59), { time: now, value: metricsData.currentLag }]);
      setTpsHistory(prev => [...prev.slice(-59), { time: now, value: metricsData.currentTps }]);
    } catch (error) {
      message.error('获取任务详情失败');
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [id]);

  const handleStart = async () => {
    if (!id) return;
    setActionLoading(true);
    try {
      await syncTaskApi.start(id);
      message.success('启动成功');
      fetchData();
    } catch (error) {
      message.error('启动失败');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePause = async () => {
    if (!id) return;
    setActionLoading(true);
    try {
      await syncTaskApi.pause(id);
      message.success('暂停成功');
      fetchData();
    } catch (error) {
      message.error('暂停失败');
    } finally {
      setActionLoading(false);
    }
  };

  const handleResume = async () => {
    if (!id) return;
    setActionLoading(true);
    try {
      await syncTaskApi.resume(id);
      message.success('恢复成功');
      fetchData();
    } catch (error) {
      message.error('恢复失败');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStop = async () => {
    if (!id) return;
    setActionLoading(true);
    try {
      await syncTaskApi.stop(id);
      message.success('停止成功');
      fetchData();
    } catch (error) {
      message.error('停止失败');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      idle: { color: 'default', text: '空闲' },
      running: { color: 'green', text: '运行中' },
      paused: { color: 'orange', text: '已暂停' },
      error: { color: 'red', text: '异常' },
      stopped: { color: 'default', text: '已停止' },
    };
    const { color, text } = statusMap[status] || { color: 'default', text: status };
    return <Tag color={color}>{text}</Tag>;
  };

  const getSyncTypeTag = (type: string) => {
    const typeMap: Record<string, { color: string; text: string }> = {
      full: { color: 'blue', text: '全量同步' },
      incremental: { color: 'cyan', text: '增量同步' },
      realtime_cdc: { color: 'purple', text: '实时CDC' },
    };
    const { color, text } = typeMap[type] || { color: 'default', text: type };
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

  const executionColumns = [
    {
      title: '开始时间',
      dataIndex: 'startTime',
      key: 'startTime',
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '结束时间',
      dataIndex: 'endTime',
      key: 'endTime',
      render: (time: string) => time ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : '-',
    },
    { title: '处理行数', dataIndex: 'totalRows', key: 'totalRows' },
    { title: '成功行数', dataIndex: 'successRows', key: 'successRows' },
    { title: '失败行数', dataIndex: 'failedRows', key: 'failedRows' },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: Record<string, string> = {
          running: 'processing',
          completed: 'success',
          failed: 'error',
        };
        return <Tag color={statusMap[status]}>{status}</Tag>;
      },
    },
  ];

  if (!task) {
    return <div>加载中...</div>;
  }

  const tabItems = [
    {
      key: 'overview',
      label: '概览',
      children: (
        <>
          <Card title="基本信息" style={{ marginBottom: 16 }}>
            <Descriptions column={2}>
              <Descriptions.Item label="任务名称">{task.name}</Descriptions.Item>
              <Descriptions.Item label="状态">{getStatusTag(task.status)}</Descriptions.Item>
              <Descriptions.Item label="同步类型">{getSyncTypeTag(task.syncType)}</Descriptions.Item>
              <Descriptions.Item label="源数据源">{task.sourceDataSource?.name}</Descriptions.Item>
              <Descriptions.Item label="目标数据源">{task.targetDataSource?.name}</Descriptions.Item>
              <Descriptions.Item label="源对象">{task.sourceObjectName}</Descriptions.Item>
              <Descriptions.Item label="目标对象">{task.targetObjectName}</Descriptions.Item>
              <Descriptions.Item label="创建时间">{dayjs(task.createdAt).format('YYYY-MM-DD HH:mm:ss')}</Descriptions.Item>
            </Descriptions>

            <Space style={{ marginTop: 16 }}>
              {(task.status === 'idle' || task.status === 'stopped' || task.status === 'error') && (
                <Button type="primary" icon={<PlayCircleOutlined />} onClick={handleStart} loading={actionLoading}>
                  启动
                </Button>
              )}
              {task.status === 'running' && (
                <Button icon={<PauseCircleOutlined />} onClick={handlePause} loading={actionLoading}>
                  暂停
                </Button>
              )}
              {task.status === 'paused' && (
                <Button icon={<ReloadOutlined />} onClick={handleResume} loading={actionLoading}>
                  恢复
                </Button>
              )}
              {(task.status === 'running' || task.status === 'paused') && (
                <Button danger icon={<StopOutlined />} onClick={handleStop} loading={actionLoading}>
                  停止
                </Button>
              )}
            </Space>
          </Card>

          <Row gutter={16} style={{ marginBottom: 16 }}>
            <Col span={8}>
              <Card>
                <Statistic title="当前延迟 (ms)" value={metrics?.currentLag || 0} precision={2} />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic title="当前 TPS" value={metrics?.currentTps || 0} />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic title="处理总行数" value={metrics?.totalRows || 0} />
              </Card>
            </Col>
          </Row>

          <Row gutter={16} style={{ marginBottom: 16 }}>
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

          <Card title="执行历史">
            <Table
              columns={executionColumns}
              dataSource={executions}
              rowKey="id"
              pagination={{ pageSize: 10 }}
            />
          </Card>
        </>
      ),
    },
    {
      key: 'consistency',
      label: (
        <span>
          <CheckCircleOutlined />
          数据一致性
        </span>
      ),
      children: <DataConsistencyPage />,
    },
    {
      key: 'sla',
      label: (
        <span>
          <SafetyOutlined />
          SLA管理
        </span>
      ),
      children: <SlaManagementPage />,
    },
  ];

  const handleTabChange = (key: string) => {
    if (key === 'consistency') {
      navigate(`/sync-tasks/${id}/consistency`);
    } else if (key === 'sla') {
      navigate(`/sync-tasks/${id}/sla`);
    } else if (key === 'overview') {
      navigate(`/sync-tasks/${id}`);
    }
  };

  const getActiveTab = () => {
    const path = location.pathname;
    if (path.includes('/consistency')) return 'consistency';
    if (path.includes('/sla')) return 'sla';
    return 'overview';
  };

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/sync-tasks')}>
          返回
        </Button>
        <h2 style={{ margin: 0 }}>任务详情 - {task.name}</h2>
      </Space>

      <Tabs activeKey={getActiveTab()} items={tabItems} onChange={handleTabChange} />
    </div>
  );
};

export default TaskDetail;
