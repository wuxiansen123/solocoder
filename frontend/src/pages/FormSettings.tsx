import React, { useState, useEffect } from 'react'
import { Card, Form, Input, Button, Switch, Space, Tabs, message, InputNumber, Divider, Row, Col } from 'antd'
import { SaveOutlined, ArrowLeftOutlined, LinkOutlined, QrcodeOutlined, CheckCircleOutlined, ThunderboltOutlined, HistoryOutlined } from '@ant-design/icons'
import { useParams, useNavigate } from 'react-router-dom'
import { formAPI } from '../services/api'

const { TabPane } = Tabs
const { TextArea } = Input

const FormSettings: React.FC = () => {
  const { id: formId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (formId) {
      loadForm()
    }
  }, [formId])

  const loadForm = async () => {
    try {
      const response = await formAPI.get(formId!)
      const data = response.data
      form.setFieldsValue({
        name: data.name,
        description: data.description,
        limitPerUser: data.submitConfig?.limitPerUser,
        startTime: data.submitConfig?.startTime,
        endTime: data.submitConfig?.endTime,
        confirmMessage: data.submitConfig?.confirmMessage,
        redirectUrl: data.submitConfig?.redirectUrl,
        labelPosition: data.layout?.labelPosition,
        labelWidth: data.layout?.labelWidth,
        columnCount: data.layout?.columnCount,
      })
    } catch (error) {
      message.error('加载配置失败')
    }
  }

  const handleSubmit = async (values: any) => {
    try {
      setLoading(true)
      const response = await formAPI.get(formId!)
      const current = response.data

      await formAPI.update(formId!, {
        name: values.name,
        description: values.description,
        submitConfig: {
          limitPerUser: values.limitPerUser,
          startTime: values.startTime,
          endTime: values.endTime,
          confirmMessage: values.confirmMessage,
          redirectUrl: values.redirectUrl,
        },
        layout: {
          labelPosition: values.labelPosition,
          labelWidth: values.labelWidth,
          columnCount: values.columnCount,
        },
        version: current.version,
      })

      message.success('保存成功')
    } catch (error) {
      message.error('保存失败')
    } finally {
      setLoading(false)
    }
  }

  const formLink = `${window.location.origin}/form/${formId}`

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
            返回
          </Button>
          <h2 style={{ margin: 0 }}>表单设置</h2>
        </Space>
      </Card>

      <Form form={form} layout="vertical" onFinish={handleSubmit}>
        <Tabs defaultActiveKey="basic">
          <TabPane tab="基本设置" key="basic">
            <Card>
              <Form.Item name="name" label="表单名称" rules={[{ required: true }]}>
                <Input placeholder="请输入表单名称" />
              </Form.Item>
              <Form.Item name="description" label="表单描述">
                <TextArea rows={4} placeholder="请输入表单描述" />
              </Form.Item>
            </Card>
          </TabPane>

          <TabPane tab="布局设置" key="layout">
            <Card>
              <Form.Item name="columnCount" label="列数" initialValue={1}>
                <InputNumber min={1} max={4} />
              </Form.Item>
            </Card>
          </TabPane>

          <TabPane tab="提交设置" key="submit">
            <Card>
              <Form.Item name="limitPerUser" label="每人限提交次数">
                <InputNumber min={0} placeholder="0表示不限制" />
              </Form.Item>
              <Form.Item name="startTime" label="开始时间">
                <Input type="datetime-local" />
              </Form.Item>
              <Form.Item name="endTime" label="结束时间">
                <Input type="datetime-local" />
              </Form.Item>
              <Divider />
              <Form.Item name="confirmMessage" label="提交成功提示语" initialValue="提交成功">
                <Input placeholder="提交成功后显示的提示语" />
              </Form.Item>
              <Form.Item name="redirectUrl" label="跳转链接">
                <Input placeholder="提交成功后跳转到该链接，留空则不跳转" />
              </Form.Item>
            </Card>
          </TabPane>

          <TabPane tab="发布与分享" key="share">
            <Card>
              <h4 style={{ marginBottom: 16 }}>表单链接</h4>
              <Space.Compact style={{ width: '100%', marginBottom: 24 }}>
                <Input value={formLink} readOnly />
                <Button
                  icon={<LinkOutlined />}
                  onClick={() => {
                    navigator.clipboard.writeText(formLink)
                    message.success('链接已复制')
                  }}
                >
                  复制链接
                </Button>
              </Space.Compact>

              <h4 style={{ marginBottom: 16 }}>二维码</h4>
              <div
                style={{
                  width: 200,
                  height: 200,
                  border: '1px solid #d9d9d9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#f5f5f5',
                }}
              >
                <QrcodeOutlined style={{ fontSize: 64, color: '#8c8c8c' }} />
              </div>
            </Card>
          </TabPane>

          <TabPane tab="高级功能" key="advanced">
            <Card>
              <Row gutter={[16, 16]}>
                <Col xs={24} sm={12} md={8}>
                  <Card
                    hoverable
                    onClick={() => navigate(`/forms/${formId}/approval-flow`)}
                    style={{ cursor: 'pointer' }}
                  >
                    <Card.Meta
                      avatar={<CheckCircleOutlined style={{ fontSize: 32, color: '#1890ff' }} />}
                      title="审批流程"
                      description="配置表单提交后的审批流程、审批节点和审批人"
                    />
                  </Card>
                </Col>
                <Col xs={24} sm={12} md={8}>
                  <Card
                    hoverable
                    onClick={() => navigate(`/forms/${formId}/webhooks`)}
                    style={{ cursor: 'pointer' }}
                  >
                    <Card.Meta
                      avatar={<ThunderboltOutlined style={{ fontSize: 32, color: '#52c41a' }} />}
                      title="Webhook集成"
                      description="配置表单事件的回调通知和数据同步"
                    />
                  </Card>
                </Col>
                <Col xs={24} sm={12} md={8}>
                  <Card
                    hoverable
                    onClick={() => navigate(`/forms/${formId}/versions`)}
                    style={{ cursor: 'pointer' }}
                  >
                    <Card.Meta
                      avatar={<HistoryOutlined style={{ fontSize: 32, color: '#fa8c16' }} />}
                      title="版本管理"
                      description="查看表单历史版本、版本对比和回滚"
                    />
                  </Card>
                </Col>
              </Row>
            </Card>
          </TabPane>
        </Tabs>

        <Card style={{ marginTop: 16 }}>
          <Button type="primary" htmlType="submit" loading={loading} icon={<SaveOutlined />}>
            保存设置
          </Button>
        </Card>
      </Form>
    </div>
  )
}

export default FormSettings
