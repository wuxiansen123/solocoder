import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Card,
  Button,
  Space,
  Table,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  message,
  Popconfirm,
  Drawer,
  Descriptions,
} from 'antd'
import {
  ArrowLeftOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
} from '@ant-design/icons'
import { webhookAPI } from '../services/api'

const { Option } = Select

const WebhookConfig: React.FC = () => {
  const { formId } = useParams<{ formId: string }>()
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const [webhooks, setWebhooks] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [editingWebhook, setEditingWebhook] = useState<any>(null)
  const [logsVisible, setLogsVisible] = useState(false)
  const [logs, setLogs] = useState<any[]>([])
  const [currentWebhook, setCurrentWebhook] = useState<any>(null)

  useEffect(() => {
    loadWebhooks()
  }, [formId])

  const loadWebhooks = async () => {
    try {
      setLoading(true)
      const res = await webhookAPI.list(formId!)
      setWebhooks(res.data || [])
    } catch (error) {
      message.error('加载Webhook列表失败')
    } finally {
      setLoading(false)
    }
  }

  const handleAdd = () => {
    setEditingWebhook(null)
    form.resetFields()
    setModalVisible(true)
  }

  const handleEdit = (webhook: any) => {
    setEditingWebhook(webhook)
    form.setFieldsValue(webhook)
    setModalVisible(true)
  }

  const handleSave = async () => {
    try {
      const values = await form.validateFields()
      setLoading(true)

      if (editingWebhook) {
        await webhookAPI.update(formId!, editingWebhook.id, values)
        message.success('更新成功')
      } else {
        await webhookAPI.create(formId!, values)
        message.success('创建成功')
      }

      setModalVisible(false)
      loadWebhooks()
    } catch (error) {
      message.error('保存失败')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await webhookAPI.delete(formId!, id)
      message.success('删除成功')
      loadWebhooks()
    } catch (error) {
      message.error('删除失败')
    }
  }

  const loadLogs = async (webhook: any) => {
    try {
      const res = await webhookAPI.getLogs(formId!, webhook.id)
      setLogs(res.data || [])
      setCurrentWebhook(webhook)
      setLogsVisible(true)
    } catch (error) {
      message.error('加载日志失败')
    }
  }

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '事件类型',
      dataIndex: 'eventType',
      key: 'eventType',
      render: (type: string) => {
        const typeMap: Record<string, string> = {
          form_submit: '表单提交',
          data_update: '数据更新',
          data_delete: '数据删除',
          approval_change: '审批变更',
        }
        return <Tag color="blue">{typeMap[type] || type}</Tag>
      },
    },
    {
      title: '目标URL',
      dataIndex: 'targetUrl',
      key: 'targetUrl',
      ellipsis: true,
    },
    {
      title: '请求方法',
      dataIndex: 'httpMethod',
      key: 'httpMethod',
      render: (method: string) => <Tag color="green">{method}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'isEnabled',
      key: 'isEnabled',
      render: (enabled: boolean) => (
        <Tag color={enabled ? 'green' : 'red'}>
          {enabled ? '启用' : '禁用'}
        </Tag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (t: string) => new Date(t).toLocaleString(),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: any) => (
        <Space>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => loadLogs(record)}
          >
            日志
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除此Webhook？"
            onConfirm={() => handleDelete(record.id)}
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const logColumns = [
    {
      title: '触发时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (t: string) => new Date(t).toLocaleString(),
    },
    {
      title: '状态',
      dataIndex: 'success',
      key: 'success',
      render: (s: boolean) => (
        <Tag color={s ? 'green' : 'red'}>{s ? '成功' : '失败'}</Tag>
      ),
    },
    {
      title: '响应状态码',
      dataIndex: 'statusCode',
      key: 'statusCode',
    },
    {
      title: '重试次数',
      dataIndex: 'retryCount',
      key: 'retryCount',
    },
  ]

  return (
    <div style={{ padding: 24 }}>
      <Space style={{ marginBottom: 24 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(`/forms/${formId}/settings`)}
        >
          返回
        </Button>
        <h2 style={{ margin: 0 }}>Webhook配置</h2>
      </Space>

      <Card>
        <div style={{ marginBottom: 16, textAlign: 'right' }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            添加Webhook
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={webhooks}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Modal
        title={editingWebhook ? '编辑Webhook' : '添加Webhook'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={handleSave}
        okText="保存"
        cancelText="取消"
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="名称"
            rules={[{ required: true, message: '请输入名称' }]}
          >
            <Input placeholder="请输入Webhook名称" />
          </Form.Item>

          <Form.Item
            name="eventType"
            label="触发事件"
            rules={[{ required: true, message: '请选择触发事件' }]}
          >
            <Select placeholder="请选择触发事件">
              <Option value="form_submit">表单提交</Option>
              <Option value="data_update">数据更新</Option>
              <Option value="data_delete">数据删除</Option>
              <Option value="approval_change">审批变更</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="targetUrl"
            label="目标URL"
            rules={[{ required: true, message: '请输入目标URL' }]}
          >
            <Input placeholder="https://example.com/webhook" />
          </Form.Item>

          <Form.Item name="httpMethod" label="请求方法">
            <Select placeholder="选择请求方法">
              <Option value="POST">POST</Option>
              <Option value="PUT">PUT</Option>
              <Option value="GET">GET</Option>
            </Select>
          </Form.Item>

          <Form.Item name="signingKey" label="签名密钥">
            <Input placeholder="用于HMAC-SHA256签名验证的密钥" />
          </Form.Item>

          <Form.Item name="isEnabled" label="启用状态" valuePropName="checked">
            <Switch />
          </Form.Item>

          <Form.Item label="重试配置">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="最大重试次数">3次</Descriptions.Item>
              <Descriptions.Item label="重试间隔">60秒</Descriptions.Item>
            </Descriptions>
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={`Webhook日志 - ${currentWebhook?.name}`}
        placement="right"
        width={800}
        onClose={() => setLogsVisible(false)}
        open={logsVisible}
      >
        <Table
          columns={logColumns}
          dataSource={logs}
          rowKey="id"
          pagination={{ pageSize: 10 }}
        />
      </Drawer>
    </div>
  )
}

export default WebhookConfig
