import React, { useState, useEffect } from 'react'
import {
  Table,
  Card,
  Button,
  Space,
  Input,
  Select,
  Modal,
  message,
  Drawer,
  Descriptions,
  Tag,
  Popconfirm,
} from 'antd'
import {
  SearchOutlined,
  PlusOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  DownloadOutlined,
  FilterOutlined,
} from '@ant-design/icons'
import { useParams, useNavigate } from 'react-router-dom'
import { submissionAPI, formAPI, exportAPI } from '../services/api'
import * as dayjs from 'dayjs'

const { Option } = Select

const SubmissionList: React.FC = () => {
  const { id: formId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [submissions, setSubmissions] = useState<any[]>([])
  const [form, setForm] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [selectedSubmission, setSelectedSubmission] = useState<any>(null)
  const [drawerVisible, setDrawerVisible] = useState(false)
  const [columns, setColumns] = useState<any[]>([])
  const [filters, setFilters] = useState<any[]>([])
  const [exportLoading, setExportLoading] = useState(false)

  useEffect(() => {
    if (formId) {
      loadForm()
      loadSubmissions()
    }
  }, [formId, page, pageSize])

  const loadForm = async () => {
    try {
      const response = await formAPI.get(formId!)
      setForm(response.data)

      const props = response.data.schema?.properties || {}
      const cols = Object.keys(props).map((key) => ({
        title: props[key].title || key,
        dataIndex: ['data', key],
        key,
        ellipsis: true,
      }))

      setColumns([
        {
          title: 'ID',
          dataIndex: 'id',
          key: 'id',
          width: 100,
        },
        ...cols,
        {
          title: '提交时间',
          dataIndex: 'createdAt',
          key: 'createdAt',
          width: 180,
          render: (t: string) => dayjs(t).format('YYYY-MM-DD HH:mm'),
        },
        {
          title: '操作',
          key: 'actions',
          width: 150,
          fixed: 'right',
          render: (_: any, record: any) => (
            <Space>
              <Button
                type="text"
                size="small"
                icon={<EyeOutlined />}
                onClick={() => viewDetail(record)}
              >
                查看
              </Button>
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                onClick={() => editSubmission(record)}
              >
                编辑
              </Button>
              <Popconfirm
                title="确定要删除这条记录吗？"
                onConfirm={() => deleteSubmission(record.id)}
                okText="确定"
                cancelText="取消"
              >
                <Button type="text" size="small" danger icon={<DeleteOutlined />}>
                  删除
                </Button>
              </Popconfirm>
            </Space>
          ),
        },
      ])
    } catch (error) {
      message.error('加载表单信息失败')
    }
  }

  const loadSubmissions = async () => {
    try {
      setLoading(true)
      const response = await submissionAPI.search(formId!, {
        page,
        pageSize,
        filters,
      })
      setSubmissions(response.data.submissions || [])
      setTotal(response.data.total || 0)
    } catch (error) {
      message.error('加载数据失败')
    } finally {
      setLoading(false)
    }
  }

  const viewDetail = (submission: any) => {
    setSelectedSubmission(submission)
    setDrawerVisible(true)
  }

  const editSubmission = (submission: any) => {
    navigate(`/forms/${formId}/submissions/${submission.id}`)
  }

  const deleteSubmission = async (id: string) => {
    try {
      await submissionAPI.delete(formId!, id)
      message.success('删除成功')
      loadSubmissions()
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleExport = async () => {
    try {
      setExportLoading(true)
      const response = await exportAPI.create(formId!, {
        format: 'excel',
        filters,
      })
      message.success('导出任务已创建，稍后请在导出记录中查看')
    } catch (error) {
      message.error('创建导出任务失败')
    } finally {
      setExportLoading(false)
    }
  }

  const renderDetailValue = (key: string, value: any) => {
    if (Array.isArray(value)) {
      return value.join(', ')
    }
    if (typeof value === 'object') {
      return JSON.stringify(value)
    }
    return String(value || '-')
  }

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Space size="large" style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space>
            <h2 style={{ margin: 0 }}>{form?.name || '数据管理'}</h2>
            <Tag color="blue">{total} 条记录</Tag>
          </Space>
          <Space>
            <Button icon={<DownloadOutlined />} onClick={handleExport} loading={exportLoading}>
              导出数据
            </Button>
          </Space>
        </Space>
      </Card>

      <Card>
        <Table
          columns={columns}
          dataSource={submissions}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (t) => `共 ${t} 条`,
            onChange: (p, ps) => {
              setPage(p)
              setPageSize(ps)
            },
          }}
          scroll={{ x: 1200 }}
        />
      </Card>

      <Drawer
        title="数据详情"
        width={600}
        open={drawerVisible}
        onClose={() => setDrawerVisible(false)}
      >
        {selectedSubmission && (
          <Descriptions column={1} bordered>
            <Descriptions.Item label="提交ID">{selectedSubmission.id}</Descriptions.Item>
            <Descriptions.Item label="提交时间">
              {dayjs(selectedSubmission.createdAt).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
            {Object.entries(selectedSubmission.data || {}).map(([key, value]) => (
              <Descriptions.Item key={key} label={key}>
                {renderDetailValue(key, value)}
              </Descriptions.Item>
            ))}
          </Descriptions>
        )}
      </Drawer>
    </div>
  )
}

export default SubmissionList
