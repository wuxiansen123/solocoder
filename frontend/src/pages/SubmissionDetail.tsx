import React, { useState, useEffect } from 'react'
import { Form, Input, Button, Card, Space, message, Select, Switch } from 'antd'
import { SaveOutlined, ArrowLeftOutlined } from '@ant-design/icons'
import { useParams, useNavigate } from 'react-router-dom'
import { submissionAPI, formAPI } from '../services/api'
import * as dayjs from 'dayjs'

const { Option } = Select

const SubmissionDetail: React.FC = () => {
  const { id: formId, submissionId } = useParams<{ id: string; submissionId: string }>()
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const [formSchema, setFormSchema] = useState<any>(null)
  const [initialData, setInitialData] = useState<any>({})

  useEffect(() => {
    if (formId) {
      loadFormSchema()
      if (submissionId) {
        loadSubmission()
      }
    }
  }, [formId, submissionId])

  const loadFormSchema = async () => {
    try {
      const response = await formAPI.get(formId!)
      setFormSchema(response.data.schema)
    } catch (error) {
      message.error('加载表单结构失败')
    }
  }

  const loadSubmission = async () => {
    try {
      const response = await submissionAPI.get(formId!, submissionId!)
      setInitialData(response.data.data || {})
      form.setFieldsValue(response.data.data || {})
    } catch (error) {
      message.error('加载数据失败')
    }
  }

  const handleSubmit = async (values: any) => {
    try {
      setLoading(true)
      if (submissionId) {
        await submissionAPI.update(formId!, submissionId, values)
        message.success('更新成功')
      } else {
        await submissionAPI.submit(formId!, values)
        message.success('提交成功')
      }
      navigate(`/forms/${formId}/submissions`)
    } catch (error: any) {
      if (error.response?.data?.errors) {
        const errors = error.response.data.errors
        errors.forEach((err: any) => {
          form.setFields([
            {
              name: err.field,
              errors: [err.message || '验证失败'],
            },
          ])
        })
      } else {
        message.error('保存失败')
      }
    } finally {
      setLoading(false)
    }
  }

  const renderField = (key: string, field: any) => {
    const type = field['x-type'] || field.type

    switch (type) {
      case 'textarea':
        return <Input.TextArea rows={4} />
      case 'number':
        return <Input type="number" />
      case 'select':
        return (
          <Select style={{ width: '100%' }}>
            {field.enum?.map((opt: string) => (
              <Option key={opt} value={opt}>
                {opt}
              </Option>
            ))}
          </Select>
        )
      case 'date':
        return <Input type="date" />
      case 'time':
        return <Input type="time" />
      case 'switch':
        return <Switch />
      default:
        return <Input />
    }
  }

  if (!formSchema) {
    return <Card style={{ textAlign: 'center', padding: 48 }}>加载中...</Card>
  }

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
            返回
          </Button>
          <h2 style={{ margin: 0 }}>
            {submissionId ? '编辑数据' : '新增数据'} - {formSchema.title}
          </h2>
        </Space>
      </Card>

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={initialData}
        >
          {Object.entries(formSchema.properties || {}).map(([key, field]: any) => (
            <Form.Item
              key={key}
              name={key}
              label={field.title || key}
              required={formSchema.required?.includes(key)}
              rules={[
                {
                  required: formSchema.required?.includes(key),
                  message: `${field.title || key}不能为空`,
                },
                field.minLength ? { min: field.minLength, message: `最少${field.minLength}个字符` } : null,
                field.maxLength ? { max: field.maxLength, message: `最多${field.maxLength}个字符` } : null,
              ].filter(Boolean)}
            >
              {renderField(key, field)}
            </Form.Item>
          ))}

          <Form.Item style={{ marginTop: 24 }}>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading} icon={<SaveOutlined />}>
                保存
              </Button>
              <Button onClick={() => navigate(-1)}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  )
}

export default SubmissionDetail
