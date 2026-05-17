import React, { useState, useEffect } from 'react'
import {
  Card,
  Table,
  Button,
  Space,
  Tag,
  Modal,
  Input,
  message,
  Tabs,
  Descriptions,
  Timeline,
} from 'antd'
import { CheckOutlined, CloseOutlined, SwapOutlined } from '@ant-design/icons'
import { approvalAPI } from '../services/api'

const { TextArea } = Input
const { TabPane } = Tabs

const ApprovalWorkbench: React.FC = () => {
  const [pendingList, setPendingList] = useState<any[]>([])
  const [myList, setMyList] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [visible, setVisible] = useState(false)
  const [currentItem, setCurrentItem] = useState<any>(null)
  const [comment, setComment] = useState('')
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null)
  const [history, setHistory] = useState<any[]>([])

  useEffect(() => {
    loadPendingApprovals()
  }, [])

  const loadPendingApprovals = async () => {
    try {
      setLoading(true)
      const res = await approvalAPI.getPending()
      setPendingList(res.data || [])
    } catch (error) {
      message.error('加载待审批列表失败')
    } finally {
      setLoading(false)
    }
  }

  const handleAction = (item: any, type: 'approve' | 'reject') => {
    setCurrentItem(item)
    setActionType(type)
    setComment('')
    setVisible(true)
  }

  const confirmAction = async () => {
    try {
      setLoading(true)
      if (actionType === 'approve') {
        await approvalAPI.approve(
          currentItem.formId,
          currentItem.id,
          comment
        )
        message.success('审批通过')
      } else {
        await approvalAPI.reject(
          currentItem.formId,
          currentItem.id,
          comment
        )
        message.success('已驳回')
      }
      setVisible(false)
      loadPendingApprovals()
    } catch (error) {
      message.error('操作失败')
    } finally {
      setLoading(false)
    }
  }

  const loadHistory = async (item: any) => {
    try {
      const res = await approvalAPI.getHistory(item.formId, item.id)
      setHistory(res.data || [])
      setCurrentItem(item)
      setVisible(true)
      setActionType(null)
    } catch (error) {
      message.error('加载审批历史失败')
    }
  }

  const pendingColumns = [
    {
      title: '表单名称',
      dataIndex: ['form', 'name'],
      key: 'formName',
    },
    {
      title: '提交人',
      dataIndex: 'submittedBy',
      key: 'submittedBy',
    },
    {
      title: '提交时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (t: string) => new Date(t).toLocaleString(),
    },
    {
      title: '当前节点',
      dataIndex: 'currentNodeName',
      key: 'currentNode',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: Record<string, { color: string; text: string }> = {
          pending: { color: 'orange', text: '待审批' },
          in_progress: { color: 'blue', text: '审批中' },
          approved: { color: 'green', text: '已通过' },
          rejected: { color: 'red', text: '已驳回' },
        }
        const s = statusMap[status] || statusMap.pending
        return <Tag color={s.color}>{s.text}</Tag>
      },
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: any) => (
        <Space>
          <Button
            type="primary"
            size="small"
            icon={<CheckOutlined />}
            onClick={() => handleAction(record, 'approve')}
          >
            通过
          </Button>
          <Button
            danger
            size="small"
            icon={<CloseOutlined />}
            onClick={() => handleAction(record, 'reject')}
          >
            驳回
          </Button>
          <Button size="small" onClick={() => loadHistory(record)}>
            查看历史
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ padding: 24 }}>
      <h2 style={{ marginBottom: 24 }}>审批工作台</h2>

      <Card>
        <Tabs defaultActiveKey="pending">
          <TabPane tab="待我审批" key="pending">
            <Table
              columns={pendingColumns}
              dataSource={pendingList}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 10 }}
            />
          </TabPane>
          <TabPane tab="我发起的" key="my">
            <Table
              columns={pendingColumns}
              dataSource={myList}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 10 }}
            />
          </TabPane>
        </Tabs>
      </Card>

      <Modal
        title={actionType === 'approve' ? '审批通过' : actionType === 'reject' ? '审批驳回' : '审批详情'}
        open={visible}
        onCancel={() => setVisible(false)}
        onOk={actionType ? confirmAction : undefined}
        okText={actionType === 'approve' ? '确认通过' : actionType === 'reject' ? '确认驳回' : undefined}
        cancelText="取消"
        width={700}
      >
        {currentItem && (
          <>
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label="表单名称">
                {currentItem.form?.name}
              </Descriptions.Item>
              <Descriptions.Item label="提交人">
                {currentItem.submittedBy}
              </Descriptions.Item>
              <Descriptions.Item label="提交时间">
                {new Date(currentItem.createdAt).toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label="当前节点">
                {currentItem.currentNodeName}
              </Descriptions.Item>
            </Descriptions>

            {actionType && (
              <div style={{ marginTop: 16 }}>
                <Input.TextArea
                  rows={4}
                  placeholder="请输入审批意见"
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                />
              </div>
            )}

            {!actionType && history.length > 0 && (
              <div style={{ marginTop: 24 }}>
                <h4>审批历史</h4>
                <Timeline>
                  {history.map((item: any, index: number) => (
                    <Timeline.Item key={index}>
                      <p>
                        <strong>{item.approverName}</strong>
                        <span style={{ marginLeft: 8, color: '#666' }}>
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </p>
                      <p>
                        操作: <Tag color={item.action === 'approve' ? 'green' : 'red'}>
                          {item.action === 'approve' ? '通过' : '驳回'}
                        </Tag>
                      </p>
                      {item.comment && <p>意见: {item.comment}</p>}
                    </Timeline.Item>
                  ))}
                </Timeline>
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  )
}

export default ApprovalWorkbench
