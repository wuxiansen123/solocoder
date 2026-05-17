import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Card,
  Button,
  Space,
  Grid,
  Tag,
  message,
  Modal,
  Input,
  Select,
  Form,
} from 'antd'
import {
  PlusOutlined,
  FormOutlined,
  FileTextOutlined,
  DollarOutlined,
  CloudServerOutlined,
} from '@ant-design/icons'
import { templateAPI, formAPI } from '../services/api'

const { Option } = Select
const { useBreakpoint } = Grid

const categoryIcons: Record<string, React.ReactNode> = {
  hr: <FormOutlined />,
  admin: <FileTextOutlined />,
  finance: <DollarOutlined />,
  it: <CloudServerOutlined />,
}

const categoryNames: Record<string, string> = {
  hr: '人事类',
  admin: '行政类',
  finance: '财务类',
  it: '技术类',
}

const TemplateMarket: React.FC = () => {
  const navigate = useNavigate()
  const [templates, setTemplates] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [applyModalVisible, setApplyModalVisible] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null)
  const [form] = Form.useForm()
  const screens = useBreakpoint()

  useEffect(() => {
    loadTemplates()
  }, [selectedCategory])

  const loadTemplates = async () => {
    try {
      setLoading(true)
      const params: any = { isPublic: true }
      if (selectedCategory !== 'all') {
        params.category = selectedCategory
      }
      const res = await templateAPI.list(params)
      setTemplates(res.data || [])
    } catch (error) {
      message.error('加载模板列表失败')
    } finally {
      setLoading(false)
    }
  }

  const handleApply = (template: any) => {
    setSelectedTemplate(template)
    form.setFieldsValue({
      name: template.name + ' (副本)',
      category: template.category,
    })
    setApplyModalVisible(true)
  }

  const confirmApply = async () => {
    try {
      const values = await form.validateFields()
      setLoading(true)

      const applyRes = await templateAPI.apply(selectedTemplate.id, values)
      const formData = {
        name: values.name,
        description: selectedTemplate.description,
        categoryId: values.category,
        schema: applyRes.data.schema,
        layout: applyRes.data.layout,
        status: 'draft',
        version: 1,
      }

      await formAPI.create(formData)
      message.success('模板应用成功，表单已创建')
      setApplyModalVisible(false)
      navigate('/forms')
    } catch (error) {
      message.error('应用模板失败')
    } finally {
      setLoading(false)
    }
  }

  const categories = [
    { key: 'all', name: '全部', icon: <FileTextOutlined /> },
    { key: 'hr', name: '人事类', icon: <FormOutlined /> },
    { key: 'admin', name: '行政类', icon: <FileTextOutlined /> },
    { key: 'finance', name: '财务类', icon: <DollarOutlined /> },
    { key: 'it', name: '技术类', icon: <CloudServerOutlined /> },
  ]

  return (
    <div style={{ padding: 24 }}>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, marginBottom: 16 }}>模板市场</h2>
        <Space wrap>
          {categories.map(cat => (
            <Button
              key={cat.key}
              type={selectedCategory === cat.key ? 'primary' : 'default'}
              icon={cat.icon}
              onClick={() => setSelectedCategory(cat.key)}
            >
              {cat.name}
            </Button>
          ))}
        </Space>
      </div>

      <Grid.Row gutter={[16, 16]}>
        {templates.map(template => (
          <Grid.Col
            key={template.id}
            xs={24}
            sm={12}
            md={8}
            lg={6}
            xl={6}
          >
            <Card
              hoverable
              cover={
                <div
                  style={{
                    height: 120,
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontSize: 48,
                  }}
                >
                  {categoryIcons[template.category] || <FileTextOutlined />}
                </div>
              }
              actions={[
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => handleApply(template)}
                  block
                >
                  使用模板
                </Button>,
              ]}
            >
              <Card.Meta
                title={template.name}
                description={
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Tag color="blue" style={{ marginBottom: 8 }}>
                      {categoryNames[template.category] || '其他'}
                    </Tag>
                    <p style={{ margin: 0, color: '#666', fontSize: 12 }}>
                      {template.description || '暂无描述'}
                    </p>
                    <p style={{ margin: 0, color: '#999', fontSize: 11 }}>
                      使用次数: {template.usageCount || 0}
                    </p>
                  </Space>
                }
              />
            </Card>
          </Grid.Col>
        ))}
      </Grid.Row>

      {templates.length === 0 && !loading && (
        <div style={{ textAlign: 'center', padding: 48, color: '#999' }}>
          暂无模板
        </div>
      )}

      <Modal
        title="使用模板创建表单"
        open={applyModalVisible}
        onCancel={() => setApplyModalVisible(false)}
        onOk={confirmApply}
        okText="创建表单"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="表单名称"
            rules={[{ required: true, message: '请输入表单名称' }]}
          >
            <Input placeholder="请输入表单名称" />
          </Form.Item>
          <Form.Item name="category" label="分类">
            <Select placeholder="请选择分类">
              <Option value="hr">人事类</Option>
              <Option value="admin">行政类</Option>
              <Option value="finance">财务类</Option>
              <Option value="it">技术类</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default TemplateMarket
