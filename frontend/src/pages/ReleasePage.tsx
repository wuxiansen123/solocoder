import React, { useEffect, useState } from 'react';
import {
  Card,
  Button,
  Table,
  Space,
  Tag,
  message,
  Popconfirm,
  Descriptions,
  Modal,
  Empty,
} from 'antd';
import {
  RollbackOutlined,
  CheckOutlined,
  DiffOutlined,
} from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { ConfigRelease } from '../types';
import { releaseApi } from '../services/api';

const ReleasePage: React.FC = () => {
  const { appId, envId } = useParams<{ appId: string; envId: string }>();
  const [releases, setReleases] = useState<ConfigRelease[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRelease1, setSelectedRelease1] = useState<string | null>(null);
  const [selectedRelease2, setSelectedRelease2] = useState<string | null>(null);
  const [diffModalVisible, setDiffModalVisible] = useState(false);
  const [diffResult, setDiffResult] = useState<any[]>([]);

  const fetchReleases = async () => {
    if (!appId || !envId) return;
    setLoading(true);
    try {
      const response = await releaseApi.getReleases(appId, envId);
      if (response.data.code === 0) {
        setReleases(response.data.data.releases);
      }
    } catch (error) {
      message.error('获取发布列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReleases();
  }, [appId, envId]);

  const handleApprove = async (id: string) => {
    try {
      const response = await releaseApi.approveRelease(id);
      if (response.data.code === 0) {
        message.success('审批通过');
        fetchReleases();
      }
    } catch (error) {
      message.error('审批失败');
    }
  };

  const handleRollback = async (id: string) => {
    try {
      const response = await releaseApi.rollbackRelease(id);
      if (response.data.code === 0) {
        message.success('回滚成功');
        fetchReleases();
      }
    } catch (error) {
      message.error('回滚失败');
    }
  };

  const handleCompare = async () => {
    if (!selectedRelease1 || !selectedRelease2) {
      message.warning('请选择两个版本进行对比');
      return;
    }
    try {
      const response = await releaseApi.getDiff(appId!, envId!, selectedRelease1, selectedRelease2);
      if (response.data.code === 0) {
        setDiffResult(response.data.data.diff);
        setDiffModalVisible(true);
      }
    } catch (error) {
      message.error('获取版本差异失败');
    }
  };

  const columns = [
    {
      title: '版本号',
      dataIndex: 'version',
      key: 'version',
      width: 200,
      render: (version: string) => <Tag color="blue">{version}</Tag>,
    },
    {
      title: '发布类型',
      dataIndex: 'release_type',
      key: 'release_type',
      width: 100,
      render: (type: string) => {
        const colorMap: Record<string, string> = {
          full: 'green',
          gray: 'orange',
          rollback: 'purple',
        };
        const textMap: Record<string, string> = {
          full: '全量',
          gray: '灰度',
          rollback: '回滚',
        };
        return <Tag color={colorMap[type]}>{textMap[type]}</Tag>;
      },
    },
    {
      title: '审批状态',
      dataIndex: 'approval_status',
      key: 'approval_status',
      width: 100,
      render: (status: string) => {
        const colorMap: Record<string, string> = {
          pending: 'orange',
          approved: 'green',
          rejected: 'red',
        };
        const textMap: Record<string, string> = {
          pending: '待审批',
          approved: '已通过',
          rejected: '已拒绝',
        };
        return <Tag color={colorMap[status]}>{textMap[status]}</Tag>;
      },
    },
    {
      title: '发布状态',
      dataIndex: 'publish_status',
      key: 'publish_status',
      width: 100,
      render: (status: string) => {
        const colorMap: Record<string, string> = {
          releasing: 'orange',
          released: 'green',
          rolling_back: 'purple',
          rolled_back: 'default',
        };
        const textMap: Record<string, string> = {
          releasing: '发布中',
          released: '已发布',
          rolling_back: '回滚中',
          rolled_back: '已回滚',
        };
        return <Tag color={colorMap[status]}>{textMap[status]}</Tag>;
      },
    },
    {
      title: '灰度百分比',
      dataIndex: 'gray_percent',
      key: 'gray_percent',
      width: 100,
      render: (percent: number) => `${percent}%`,
    },
    {
      title: '发布时间',
      dataIndex: 'started_at',
      key: 'started_at',
      width: 180,
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      render: (_: any, record: ConfigRelease) => (
        <Space size="small">
          {record.approval_status === 'pending' && (
            <Popconfirm
              title="确认审批"
              description="确定要通过这个发布吗？"
              onConfirm={() => handleApprove(record.id)}
              okText="确定"
              cancelText="取消"
            >
              <Button type="link" icon={<CheckOutlined />}>
                审批
              </Button>
            </Popconfirm>
          )}
          {record.publish_status === 'released' && (
            <Popconfirm
              title="确认回滚"
              description="确定要回滚这个版本吗？"
              onConfirm={() => handleRollback(record.id)}
              okText="确定"
              cancelText="取消"
            >
              <Button type="link" danger icon={<RollbackOutlined />}>
                回滚
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const rowSelection = {
    selectedRowKeys: [selectedRelease1, selectedRelease2].filter(Boolean) as string[],
    onChange: (selectedRowKeys: React.Key[]) => {
      const keys = selectedRowKeys as string[];
      if (keys.length >= 1) setSelectedRelease1(keys[0]);
      if (keys.length >= 2) setSelectedRelease2(keys[1]);
    },
    getCheckboxProps: () => ({ disabled: false }),
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">发布管理</h2>
        <Space>
          <Button
            icon={<DiffOutlined />}
            onClick={handleCompare}
            disabled={!selectedRelease1 || !selectedRelease2}
          >
            版本对比
          </Button>
        </Space>
      </div>

      <Card>
        <Table
          columns={columns}
          dataSource={releases}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 20 }}
          rowSelection={{
            type: 'checkbox',
            ...rowSelection,
            selections: [
              Table.SELECTION_ALL,
              Table.SELECTION_INVERT,
              {
                key: 'clear',
                text: '清空选择',
                onSelect: () => {
                  setSelectedRelease1(null);
                  setSelectedRelease2(null);
                },
              },
            ],
          }}
        />
      </Card>

      <Modal
        title="版本差异对比"
        open={diffModalVisible}
        onCancel={() => setDiffModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDiffModalVisible(false)}>
            关闭
          </Button>,
        ]}
        width={800}
      >
        {diffResult.length === 0 ? (
          <Empty description="两个版本之间没有差异" />
        ) : (
          <div>
            {diffResult.map((item, index) => (
              <Card key={index} size="small" className="mb-2">
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="配置键">{item.key}</Descriptions.Item>
                  <Descriptions.Item label="变更类型">
                    <Tag
                      color={
                        item.type === 'added'
                          ? 'green'
                          : item.type === 'removed'
                          ? 'red'
                          : 'orange'
                      }
                    >
                      {item.type === 'added' ? '新增' : item.type === 'removed' ? '删除' : '修改'}
                    </Tag>
                  </Descriptions.Item>
                  {item.old_value && (
                    <Descriptions.Item label="旧值">
                      <pre className="bg-gray-100 p-2 rounded text-xs">
                        {JSON.stringify(item.old_value, null, 2)}
                      </pre>
                    </Descriptions.Item>
                  )}
                  {item.new_value && (
                    <Descriptions.Item label="新值">
                      <pre className="bg-gray-100 p-2 rounded text-xs">
                        {JSON.stringify(item.new_value, null, 2)}
                      </pre>
                    </Descriptions.Item>
                  )}
                </Descriptions>
              </Card>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ReleasePage;
