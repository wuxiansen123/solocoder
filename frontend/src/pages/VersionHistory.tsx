import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Card,
  Button,
  Space,
  Table,
  Tag,
  message,
  Popconfirm,
  Drawer,
  Descriptions,
  Alert,
} from 'antd'
import {
  ArrowLeftOutlined,
  RollbackOutlined,
  EyeOutlined,
  DiffOutlined,
} from '@ant-design/icons'
import { formAPI } from '../services/api'

const VersionHistory: React.FC = () => {
  const { formId } = useParams<{ formId: string }>()
  const navigate = useNavigate()
  const [versions, setVersions] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [detailVisible, setDetailVisible] = useState(false)
  const [currentVersion, setCurrentVersion] = useState<any>(null)
  const [selectedVersions, setSelectedVersions] = useState<string[]>([])

  useEffect(() => {
    loadVersions()
  }, [formId])

  const loadVersions = async () => {
    try {
      setLoading(true)
      const res = await formAPI.getVersions(formId!)
      setVersions(res.data || [])
    } catch (error) {
      message.error('加载版本列表失败')
    } finally {
      setLoading(false)
    }
  }

  const handleRollback = async (version: any) => {
    try {
      setLoading(true)
      await formAPI.rollbackVersion(formId!, version.id)
      message.success('回滚成功')
      loadVersions()
    } catch (error) {
      message.error('回滚失败')
    } finally {
      setLoading(false)
    }
  }

  const viewVersion = (version: any) => {
    setCurrentVersion(version)
    setDetailVisible(true)
  }

  const columns = [
    {
      title: '版本号',
      dataIndex: 'version',
      key: 'version',
      render: (v: number) => <Tag color="blue">v{v}</Tag>,
    },
    {
      title: '变更说明',
      dataIndex: 'changeLog',
      key: 'changeLog',
      ellipsis: true,
      render: (text: string) => text || '无说明',
    },
    {
      title: '发布人',
      dataIndex: ['publishedBy', 'username'],
      key: 'publishedBy',
    },
    {
      title: '发布时间',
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
            onClick={() => viewVersion(record)}
          >
            查看
          </Button>
          <Popconfirm
            title="确认回滚到此版本？"
            description="此操作将覆盖当前表单定义，已提交的数据不会受影响。"
            onConfirm={() => handleRollback(record)}
          >
            <Button size="small" icon={<RollbackOutlined />}>
              回滚
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const renderFieldChanges = () => {
    if (!currentVersion?.schema?.properties) return null
    const fields = Object.entries(currentVersion.schema.properties)
    return (
      <div>
        <h4 style={{ marginTop: 16 }}>字段列表</h4>
        <ul>
          {fields.map(([key, value]: [string, any]) => (
            <li key={key}>
              <strong>{value.title || key}</strong>
              <span style={{ color: '#666', marginLeft: 8 }}>
                ({value.type})
              </span>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div style={{ padding: 24 }}>
      <Space style={{ marginBottom: 24 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(`/forms/${formId}/settings`)}
        >
          返回
        </Button>
        <h2 style={{ margin: 0 }}>版本历史</h2>
      </Space>

      <Alert
        message="提示：版本回滚不会影响已提交的数据，只会影响表单的定义和未来的提交。"
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
      />

      <Card>
        <Table
          columns={columns}
          dataSource={versions}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Drawer
        title={`版本详情 - v${currentVersion?.version}`}
        placement="right"
        width={600}
        onClose={() => setDetailVisible(false)}
        open={detailVisible}
      >
        {currentVersion && (
          <>
            <Descriptions column={1} bordered>
              <Descriptions.Item label="版本号">
                v{currentVersion.version}
              </Descriptions.Item>
              <Descriptions.Item label="变更说明">
                {currentVersion.changeLog || '无'}
              </Descriptions.Item>
              <Descriptions.Item label="发布人">
                {currentVersion.publishedBy?.username || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="发布时间">
                {new Date(currentVersion.createdAt).toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label="表单标题">
                {currentVersion.schema?.title || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="字段数量">
                {Object.keys(currentVersion.schema?.properties || {}).length} 个
              </Descriptions.Item>
            </Descriptions>

            {renderFieldChanges()}
          </>
        )}
      </Drawer>
    </div>
  )
}

export default VersionHistory
