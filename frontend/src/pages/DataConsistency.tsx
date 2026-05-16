import { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Space,
  Typography,
  Tag,
  Progress,
  Descriptions,
  Modal,
  message,
  Statistic,
  Row,
  Col,
  Divider,
} from 'antd';
import {
  ReloadOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { dataQualityApi } from '../services/api';
import { ConsistencyReport } from '../types';
import dayjs from 'dayjs';

const { Text } = Typography;

const DataConsistencyPage = () => {
  const { taskId } = useParams<{ taskId: string }>();
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [latestReport, setLatestReport] = useState<ConsistencyReport | null>(null);
  const [reportHistory, setReportHistory] = useState<ConsistencyReport[]>([]);
  const [selectedReport, setSelectedReport] = useState<ConsistencyReport | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  useEffect(() => {
    if (taskId) {
      loadLatestReport();
      loadReportHistory();
    }
  }, [taskId]);

  const loadLatestReport = async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const report = await dataQualityApi.getLatestConsistencyReport(taskId);
      setLatestReport(report);
    } catch (error) {
      console.error('Failed to load latest report:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadReportHistory = async () => {
    if (!taskId) return;
    try {
      const data = await dataQualityApi.getConsistencyReportHistory(taskId, { page: 1, pageSize: 20 });
      setReportHistory(data.list || []);
    } catch (error) {
      console.error('Failed to load report history:', error);
    }
  };

  const handleCheckConsistency = async () => {
    if (!taskId) return;
    setChecking(true);
    try {
      message.info('开始数据一致性检查，请稍候...');
      await dataQualityApi.checkConsistency(taskId);
      message.success('数据一致性检查完成');
      await loadLatestReport();
      await loadReportHistory();
    } catch (error) {
      message.error('数据一致性检查失败');
      console.error('Failed to check consistency:', error);
    } finally {
      setChecking(false);
    }
  };

  const getConsistencyStatus = (rate: number) => {
    if (rate >= 0.99) return { status: 'success', color: 'green', text: '优秀' };
    if (rate >= 0.95) return { status: 'warning', color: 'orange', text: '良好' };
    return { status: 'error', color: 'red', text: '需优化' };
  };

  const historyColumns = [
    {
      title: '检查时间',
      dataIndex: 'checkTime',
      key: 'checkTime',
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '源端行数',
      dataIndex: 'totalSourceRows',
      key: 'totalSourceRows',
      render: (val: number) => val.toLocaleString(),
    },
    {
      title: '目标端行数',
      dataIndex: 'totalTargetRows',
      key: 'totalTargetRows',
      render: (val: number) => val.toLocaleString(),
    },
    {
      title: '一致率',
      dataIndex: 'consistencyRate',
      key: 'consistencyRate',
      render: (rate: number) => {
        const status = getConsistencyStatus(rate);
        return (
          <Tag color={status.color}>
            {(rate * 100).toFixed(2)}%
          </Tag>
        );
      },
    },
    {
      title: '不匹配行数',
      dataIndex: 'mismatchRows',
      key: 'mismatchRows',
      render: (val: number) => (
        <Text type={val > 0 ? 'danger' : 'success'}>{val}</Text>
      ),
    },
    {
      title: '目标缺失',
      dataIndex: 'missingInTarget',
      key: 'missingInTarget',
      render: (val: number) => (
        <Text type={val > 0 ? 'danger' : 'success'}>{val}</Text>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'completed' ? 'green' : 'red'}>
          {status === 'completed' ? '完成' : '失败'}
        </Tag>
      ),
    },
  ];

  return (
    <div>
      <Card
        extra={
          <Space>
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              loading={checking}
              onClick={handleCheckConsistency}
            >
              立即检查
            </Button>
          </Space>
        }
      >
        {latestReport && (
          <>
            <Row gutter={16} style={{ marginBottom: 24 }}>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="数据一致率"
                    value={latestReport.consistencyRate * 100}
                    precision={2}
                    suffix="%"
                    valueStyle={{
                      color:
                        latestReport.consistencyRate >= 0.99
                          ? '#3f8600'
                          : latestReport.consistencyRate >= 0.95
                          ? '#faad14'
                          : '#cf1322',
                    }}
                    prefix={
                      latestReport.consistencyRate >= 0.99 ? (
                        <CheckCircleOutlined />
                      ) : latestReport.consistencyRate >= 0.95 ? (
                        <ExclamationCircleOutlined />
                      ) : (
                        <CloseCircleOutlined />
                      )
                    }
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="源端总行数"
                    value={latestReport.totalSourceRows}
                    valueStyle={{ color: '#1890ff' }}
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="目标端总行数"
                    value={latestReport.totalTargetRows}
                    valueStyle={{ color: '#1890ff' }}
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="不匹配行数"
                    value={latestReport.mismatchRows}
                    valueStyle={{ color: latestReport.mismatchRows > 0 ? '#cf1322' : '#3f8600' }}
                  />
                </Card>
              </Col>
            </Row>

            <Row gutter={16} style={{ marginBottom: 24 }}>
              <Col span={12}>
                <Card title="检查进度" size="small">
                  <Progress
                    percent={Math.round((latestReport.matchedRows / latestReport.totalSourceRows) * 100)}
                    status={latestReport.mismatchRows > 0 ? 'exception' : 'success'}
                    strokeColor={{
                      '0%': '#108ee9',
                      '100%': '#87d068',
                    }}
                  />
                  <div style={{ marginTop: 8 }}>
                    <Text>匹配行数: {latestReport.matchedRows.toLocaleString()}</Text>
                    <Text style={{ marginLeft: 16, color: '#ff4d4f' }}>
                      不匹配行数: {latestReport.mismatchRows.toLocaleString()}
                    </Text>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="差异统计" size="small">
                  <Row gutter={8}>
                    <Col span={12}>
                      <div style={{ textAlign: 'center', padding: '8px 0', background: '#fff2e8', borderRadius: 4 }}>
                        <div style={{ fontSize: 20, fontWeight: 'bold', color: '#fa8c16' }}>
                          {latestReport.missingInTarget}
                        </div>
                        <div style={{ fontSize: 12, color: '#8c8c8c' }}>目标端缺失</div>
                      </div>
                    </Col>
                    <Col span={12}>
                      <div style={{ textAlign: 'center', padding: '8px 0', background: '#e6f7ff', borderRadius: 4 }}>
                        <div style={{ fontSize: 20, fontWeight: 'bold', color: '#1890ff' }}>
                          {latestReport.missingInSource}
                        </div>
                        <div style={{ fontSize: 12, color: '#8c8c8c' }}>源端缺失</div>
                      </div>
                    </Col>
                  </Row>
                </Card>
              </Col>
            </Row>

            <Descriptions bordered column={2} size="small" style={{ marginBottom: 24 }}>
              <Descriptions.Item label="检查时间">
                {dayjs(latestReport.checkTime).format('YYYY-MM-DD HH:mm:ss')}
              </Descriptions.Item>
              <Descriptions.Item label="检查状态">
                <Tag color={latestReport.status === 'completed' ? 'green' : 'red'}>
                  {latestReport.status === 'completed' ? '检查完成' : '检查失败'}
                </Tag>
              </Descriptions.Item>
            </Descriptions>
          </>
        )}

        <Divider orientation="left">历史检查记录</Divider>

        <Table
          columns={historyColumns}
          dataSource={reportHistory}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
          }}
          onRow={(record) => ({
            onClick: () => {
              setSelectedReport(record);
              setDetailModalVisible(true);
            },
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      <Modal
        title="检查报告详情"
        visible={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
        ]}
        width={1000}
      >
        {selectedReport && (
          <div>
            <Descriptions bordered column={2} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="检查时间">
                {dayjs(selectedReport.checkTime).format('YYYY-MM-DD HH:mm:ss')}
              </Descriptions.Item>
              <Descriptions.Item label="一致率">
                {(selectedReport.consistencyRate * 100).toFixed(2)}%
              </Descriptions.Item>
              <Descriptions.Item label="源端行数">
                {selectedReport.totalSourceRows.toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label="目标端行数">
                {selectedReport.totalTargetRows.toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label="匹配行数">
                {selectedReport.matchedRows.toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label="不匹配行数">
                {selectedReport.mismatchRows.toLocaleString()}
              </Descriptions.Item>
            </Descriptions>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default DataConsistencyPage;
