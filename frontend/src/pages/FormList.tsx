import React, { useState, useEffect } from 'react'
import {
  Card,
  Button,
  Space,
  Tag,
  Input,
  Select,
  Row,
  Col,
  Modal,
  message,
  Popconfirm,
} from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  DatabaseOutlined,
  SettingOutlined,
  SendOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { formAPI, categoryAPI } from '../services/api'
import * as dayjs from 'dayjs'

const { Search } = Input
const { Option } = Select

interface FormItem {
  id: string
  name: string
  description: string
  status: string
  version: number
  category: any
  createdBy: any
  createdAt: string
  updatedAt: string
}

const FormList: React.FC = () => {
  const navigate = useNavigate()
  const [forms, setForms] = useState<FormItem[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [categoryId, setCategoryId] = useState<string>('')

  const loadForms = async () => {
    try {
      setLoading(true)
      const response = await formAPI.list({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        categoryId: categoryId || undefined,
      })
      setForms(response.data.forms)
    } catch (error) {
      message.error('加载表单列表失败')
    } finally {
      setLoading(false)
    }
  }

  const loadCategories = async () => {
    try {
      const response = await categoryAPI.list()
      setCategories(response.data)
    } catch (error) {
      //
    }
  }

  useEffect(() => {
    loadForms()
    loadCategories()
  }, [statusFilter, categoryId])

  const handleCreate = () => {
    navigate('/forms/new')
  }

  const handleEdit = (id: string) => {
    navigate(`/forms/${id}/edit`)
  }

  const handleDelete = async (id: string) => {
    try {
      await formAPI.delete(id)
      message.success('删除成功')
      loadForms()
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleView = (id: string) => {
    navigate(`/forms/${id}/submissions`)
  }

  const handleSettings = (id: string) => {
    navigate(`/forms/${id}/settings`)
  }

  const handleViewData = (id: string) => {
    navigate(`/forms/${id}/submissions`)
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      draft: 'default',
      published: 'success',
      archived: 'error',
    }
    return colors[status] || 'default'
  }

  const getStatusText = (status: string) => {
    const texts: Record<string, string> = {
      draft: '草稿',
      published: '已发布',
      archived: '已归档',
    }
    return texts[status] || status
  }

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16} align="middle">
          <Col flex="auto">
            <Space size="large">
              <Search
                placeholder="搜索表单名称"
                allowClear
                style={{ width: 300 }}
                onSearch={(value) => setKeyword(value)}
              />
              <Select
                placeholder="选择状态"
                style={{ width: 150 }}
                value={statusFilter}
                onChange={setStatusFilter}
                allowClear
              >
                <Option value="all">全部状态</Option>
                <Option value="draft">草稿</Option>
                <Option value="published">已发布</Option>
                <Option value="archived">已归档</Option>
              </Select>
              <Select
                placeholder="选择分类"
                style={{ width: 150 }}
                value={categoryId}
                onChange={setCategoryId}
                allowClear
              >
                {categories.map((cat) => (
                  <Option key={cat.id} value={cat.id}>
                    {cat.name}
                  </Option>
                ))}
              </Select>
            </Space>
          </Col>
          <Col>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              新建表单
            </Button>
          </Col>
        </Row>
      </Card>

      <Row gutter={[16, 16]}>
        {forms.map((form) => (
          <Col xs={24} sm={12} md={8} lg={6} key={form.id}>
            <Card
              className="form-card"
              hoverable
              actions={[
                <EditOutlined key="edit" onClick={() => handleEdit(form.id)} />,
                <DatabaseOutlined key="data" onClick={() => handleViewData(form.id)} />,
                <SettingOutlined key="settings" onClick={() => handleSettings(form.id)} />,
                <Popconfirm
                  key="delete"
                  title="确定要删除这个表单吗？"
                  onConfirm={() => handleDelete(form.id)}
                  okText="确定"
                  cancelText="取消"
                >
                  <DeleteOutlined />
                </Popconfirm>,
              ]}
            >
              <Card.Meta
                title={
                  <Space>
                    <span>{form.name}</span>
                    <Tag color={getStatusColor(form.status)}>
                      {getStatusText(form.status)}
                    </Tag>
                  </Space>
                }
                description={
                  <div>
                    <p style={{ marginBottom: 8, color: '#8c8c8c' }}>
                      {form.description || '暂无描述'}
                    </p>
                    <div style={{ fontSize: 12, color: '#bfbfbf' }}>
                      <p>版本: v{form.version}</p>
                      <p>创建于: {dayjs(form.createdAt).format('YYYY-MM-DD HH:mm')}</p>
                    </div>
                  </div>
                }
              />
            </Card>
          </Col>
        ))}
      </Row>

      {forms.length === 0 && !loading && (
        <Card style={{ textAlign: 'center', padding: '48px 0' }}>
          <div style={{ fontSize: 48, color: '#d9d9d9', marginBottom: 16 }}>
            <CategoryOutlined />
          </div>
          <p style={{ color: '#8c8c8c' }}>暂无表单，点击右上角按钮创建</p>
        </Card>
      )}
    </div>
  )
}

export default FormList
