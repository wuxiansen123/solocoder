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
  Steps,
  Divider,
  InputNumber,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  StopOutlined,
  ReloadOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { syncTaskApi, dataSourceApi } from '../services/api';
import { SyncTask, DataSource } from '../types';

const { Option } = Select;

const SyncTasks: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<SyncTask[]>([]);
  const [dataSources, setDataSources] = useState<DataSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<SyncTask | null>(null);
  const [form] = Form.useForm();
  const [currentStep, setCurrentStep] = useState(0);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [tasksResult, dsResult] = await Promise.all([
        syncTaskApi.getAll({ page: 1, pageSize: 100 }),
        dataSourceApi.getAll({ page: 1, pageSize: 100 }),
      ]);
      setData(tasksResult.list);
      setDataSources(dsResult.list);
    } catch (error) {
      message.error('获取任务列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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

  const handleCreate = () => {
    setEditingItem(null);
    form.resetFields();
    setCurrentStep(0);
    setModalVisible(true);
  };

  const handleEdit = (record: SyncTask) => {
    setEditingItem(record);
    form.setFieldsValue({
      name: record.name,
      sourceDataSourceId: record.sourceDataSourceId,
      targetDataSourceId: record.targetDataSourceId,
      sourceObjectName: record.sourceObjectName,
      targetObjectName: record.targetObjectName,
      syncType: record.syncType,
      maxTps: record.scheduleConfig?.maxTps || 5000,
      batchSize: record.scheduleConfig?.batchSize || 1000,
    });
    setCurrentStep(0);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await syncTaskApi.delete(id);
      message.success('删除成功');
      fetchData();
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleStart = async (id: string) => {
    setActionLoading(id);
    try {
      await syncTaskApi.start(id);
      message.success('启动成功');
      fetchData();
    } catch (error) {
      message.error('启动失败');
    } finally {
      setActionLoading(null);
    }
  };

  const handlePause = async (id: string) => {
    setActionLoading(id);
    try {
      await syncTaskApi.pause(id);
      message.success('暂停成功');
      fetchData();
    } catch (error) {
      message.error('暂停失败');
    } finally {
      setActionLoading(null);
    }
  };

  const handleResume = async (id: string) => {
    setActionLoading(id);
    try {
      await syncTaskApi.resume(id);
      message.success('恢复成功');
      fetchData();
    } catch (error) {
      message.error('恢复失败');
    } finally {
      setActionLoading(null);
    }
  };

  const handleStop = async (id: string) => {
    setActionLoading(id);
    try {
      await syncTaskApi.stop(id);
      message.success('停止成功');
      fetchData();
    } catch (error) {
      message.error('停止失败');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const scheduleConfig = {
        mode: 'continuous' as const,
        maxTps: values.maxTps,
        batchSize: values.batchSize,
      };

      if (editingItem) {
        await syncTaskApi.update(editingItem.id, {
          name: values.name,
          sourceDataSourceId: values.sourceDataSourceId,
          targetDataSourceId: values.targetDataSourceId,
          sourceObjectName: values.sourceObjectName,
          targetObjectName: values.targetObjectName,
          syncType: values.syncType,
          scheduleConfig,
        });
        message.success('更新成功');
      } else {
        await syncTaskApi.create({
          name: values.name,
          sourceDataSourceId: values.sourceDataSourceId,
          targetDataSourceId: values.targetDataSourceId,
          sourceObjectName: values.sourceObjectName,
          targetObjectName: values.targetObjectName,
          syncType: values.syncType,
          scheduleConfig,
        });
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchData();
    } catch (error) {
      message.error('操作失败');
    }
  };

  const columns = [
    { title: '任务名称', dataIndex: 'name', key: 'name' },
    {
      title: '源数据源',
      dataIndex: 'sourceDataSource',
      key: 'sourceDataSource',
      render: (ds: any) => ds?.name || '-',
    },
    {
      title: '目标数据源',
      dataIndex: 'targetDataSource',
      key: 'targetDataSource',
      render: (ds: any) => ds?.name || '-',
    },
    { title: '源对象', dataIndex: 'sourceObjectName', key: 'sourceObjectName' },
    { title: '目标对象', dataIndex: 'targetObjectName', key: 'targetObjectName' },
    { title: '同步类型', dataIndex: 'syncType', key: 'syncType', render: getSyncTypeTag },
    { title: '状态', dataIndex: 'status', key: 'status', render: getStatusTag },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: SyncTask) => (
        <Space size="small">
          <Button type="link" icon={<EyeOutlined />} onClick={() => navigate(`/sync-tasks/${record.id}`)}>
            详情
          </Button>
          {record.status === 'idle' || record.status === 'stopped' || record.status === 'error' ? (
            <Button
              type="link"
              icon={<PlayCircleOutlined />}
              onClick={() => handleStart(record.id)}
              loading={actionLoading === record.id}
            >
              启动
            </Button>
          ) : null}
          {record.status === 'running' ? (
            <Button
              type="link"
              icon={<PauseCircleOutlined />}
              onClick={() => handlePause(record.id)}
              loading={actionLoading === record.id}
            >
              暂停
            </Button>
          ) : null}
          {record.status === 'paused' ? (
            <Button
              type="link"
              icon={<ReloadOutlined />}
              onClick={() => handleResume(record.id)}
              loading={actionLoading === record.id}
            >
              恢复
            </Button>
          ) : null}
          {record.status === 'running' || record.status === 'paused' ? (
            <Popconfirm title="确定停止?" onConfirm={() => handleStop(record.id)}>
              <Button type="link" danger icon={<StopOutlined />} loading={actionLoading === record.id}>
                停止
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'idle' || record.status === 'stopped' || record.status === 'error' ? (
            <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
              编辑
            </Button>
          ) : null}
          {record.status === 'idle' || record.status === 'stopped' || record.status === 'error' ? (
            <Popconfirm title="确定删除?" onConfirm={() => handleDelete(record.id)}>
              <Button type="link" danger icon={<DeleteOutlined />}>
                删除
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const stepItems = [
    { title: '选择数据源' },
    { title: '配置同步对象' },
    { title: '配置同步参数' },
    { title: '确认提交' },
  ];

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <>
            <Form.Item name="name" label="任务名称" rules={[{ required: true }]}>
              <Input placeholder="请输入任务名称" />
            </Form.Item>
            <Form.Item name="sourceDataSourceId" label="源数据源" rules={[{ required: true }]}>
              <Select placeholder="请选择源数据源">
                {dataSources.map(ds => (
                  <Option key={ds.id} value={ds.id}>{ds.name}</Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item name="targetDataSourceId" label="目标数据源" rules={[{ required: true }]}>
              <Select placeholder="请选择目标数据源">
                {dataSources.map(ds => (
                  <Option key={ds.id} value={ds.id}>{ds.name}</Option>
                ))}
              </Select>
            </Form.Item>
          </>
        );
      case 1:
        return (
          <>
            <Form.Item name="sourceObjectName" label="源对象名称（表/Topic）" rules={[{ required: true }]}>
              <Input placeholder="请输入源对象名称" />
            </Form.Item>
            <Form.Item name="targetObjectName" label="目标对象名称" rules={[{ required: true }]}>
              <Input placeholder="请输入目标对象名称" />
            </Form.Item>
          </>
        );
      case 2:
        return (
          <>
            <Form.Item name="syncType" label="同步类型" rules={[{ required: true }]}>
              <Select placeholder="请选择同步类型">
                <Option value="full">全量同步</Option>
                <Option value="incremental">增量同步</Option>
                <Option value="realtime_cdc">实时CDC</Option>
              </Select>
            </Form.Item>
            <Form.Item name="maxTps" label="最大TPS" initialValue={5000} rules={[{ required: true }]}>
              <InputNumber min={1} max={100000} style={{ width: '100%' }} placeholder="每秒最大处理行数" />
            </Form.Item>
            <Form.Item name="batchSize" label="批量大小" initialValue={1000} rules={[{ required: true }]}>
              <InputNumber min={1} max={10000} style={{ width: '100%' }} placeholder="每批处理行数" />
            </Form.Item>
          </>
        );
      case 3:
        const values = form.getFieldsValue();
        return (
          <div>
            <p><strong>任务名称：</strong>{values.name}</p>
            <p><strong>源数据源：</strong>{dataSources.find(ds => ds.id === values.sourceDataSourceId)?.name}</p>
            <p><strong>目标数据源：</strong>{dataSources.find(ds => ds.id === values.targetDataSourceId)?.name}</p>
            <p><strong>源对象名称：</strong>{values.sourceObjectName}</p>
            <p><strong>目标对象名称：</strong>{values.targetObjectName}</p>
            <p><strong>同步类型：</strong>{values.syncType}</p>
            <p><strong>最大TPS：</strong>{values.maxTps}</p>
            <p><strong>批量大小：</strong>{values.batchSize}</p>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div>
      <Row justify="space-between" style={{ marginBottom: 16 }}>
        <Col>
          <h2>同步任务管理</h2>
        </Col>
        <Col>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            新建任务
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
        title={editingItem ? '编辑同步任务' : '新建同步任务'}
        open={modalVisible}
        onOk={async () => {
          if (currentStep < 3) {
            try {
              await form.validateFields();
              setCurrentStep(currentStep + 1);
            } catch {}
          } else {
            await handleSubmit();
          }
        }}
        onCancel={() => setModalVisible(false)}
        okText={currentStep === 3 ? '提交' : '下一步'}
        cancelText="取消"
        width={700}
      >
        <Steps current={currentStep} items={stepItems} style={{ marginBottom: 32 }} />
        <Divider />
        <Form form={form} layout="vertical">
          {renderStepContent()}
        </Form>
      </Modal>
    </div>
  );
};

export default SyncTasks;
