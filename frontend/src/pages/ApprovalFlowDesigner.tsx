import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Card,
  Button,
  Space,
  Input,
  Select,
  Form,
  message,
  Tag,
  Popconfirm,
  Drawer,
  List,
  Avatar,
} from 'antd'
import {
  ArrowLeftOutlined,
  SaveOutlined,
  PlusOutlined,
  DeleteOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { approvalAPI } from '../services/api'

const { Option } = Select

interface ApprovalNode {
  id: string
  name: string
  nodeType: 'approver' | 'cc' | 'condition'
  approverType: 'fixed' | 'role' | 'superior' | 'dynamic'
  approverValue?: string
  order: number
}

const ApprovalFlowDesigner: React.FC = () => {
  const { formId } = useParams<{ formId: string }>()
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const [nodes, setNodes] = useState<ApprovalNode[]>([])
  const [flow, setFlow] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadFlow()
  }, [formId])

  const loadFlow = async () => {
    try {
      const res = await approvalAPI.getFlow(formId!)
      setFlow(res.data)
      if (res.data?.flowDefinition?.nodes) {
        setNodes(res.data.flowDefinition.nodes)
      }
      form.setFieldsValue({
        name: res.data?.name || '默认审批流程',
        description: res.data?.description,
      })
    } catch (error) {
      console.error('加载审批流程失败:', error)
    }
  }

  const addNode = () => {
    const newNode: ApprovalNode = {
      id: `node_${Date.now()}`,
      name: `审批节点 ${nodes.length + 1}`,
      nodeType: 'approver',
      approverType: 'fixed',
      order: nodes.length,
    }
    setNodes([...nodes, newNode])
  }

  const removeNode = (nodeId: string) => {
    setNodes(nodes.filter(n => n.id !== nodeId))
  }

  const updateNode = (nodeId: string, updates: Partial<ApprovalNode>) => {
    setNodes(nodes.map(n =>
      n.id === nodeId ? { ...n, ...updates } : n
    ))
  }

  const saveFlow = async () => {
    try {
      setLoading(true)
      const values = await form.validateFields()
      const flowDefinition = {
        nodes,
        connections: [],
      }

      if (flow) {
        await approvalAPI.updateFlow(formId!, flow.id, {
          ...values,
          flowDefinition,
        })
      } else {
        await approvalAPI.createFlow(formId!, {
          ...values,
          flowDefinition,
        })
      }
      message.success('保存成功')
      loadFlow()
    } catch (error) {
      message.error('保存失败')
    } finally {
      setLoading(false)
    }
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
        <h2 style={{ margin: 0 }}>审批流程设计</h2>
      </Space>

      <Card>
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="流程名称"
            rules={[{ required: true, message: '请输入流程名称' }]}
          >
            <Input placeholder="请输入流程名称" />
          </Form.Item>

          <Form.Item name="description" label="流程描述">
            <Input.TextArea rows={2} placeholder="请输入流程描述" />
          </Form.Item>
        </Form>

        <div style={{ marginTop: 24 }}>
          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>审批节点</h3>
            <Button type="primary" icon={<PlusOutlined />} onClick={addNode}>
              添加节点
            </Button>
          </div>

          <List
            dataSource={nodes}
            renderItem={(node, index) => (
              <Card
                key={node.id}
                size="small"
                style={{ marginBottom: 12 }}
                extra={
                  <Popconfirm
                    title="确认删除此节点？"
                    onConfirm={() => removeNode(node.id)}
                  >
                    <Button type="text" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                }
              >
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Space>
                    <Tag color="blue">第 {index + 1} 步</Tag>
                    <Input
                      value={node.name}
                      onChange={e => updateNode(node.id, { name: e.target.value })}
                      style={{ width: 200 }}
                    />
                  </Space>

                  <Space>
                    <Select
                      value={node.nodeType}
                      onChange={value => updateNode(node.id, { nodeType: value })}
                      style={{ width: 120 }}
                    >
                      <Option value="approver">审批人</Option>
                      <Option value="cc">抄送人</Option>
                      <Option value="condition">条件分支</Option>
                    </Select>

                    {node.nodeType !== 'condition' && (
                      <Select
                        value={node.approverType}
                        onChange={value => updateNode(node.id, { approverType: value })}
                        style={{ width: 150 }}
                      >
                        <Option value="fixed">指定人员</Option>
                        <Option value="role">指定角色</Option>
                        <Option value="superior">直属上级</Option>
                        <Option value="dynamic">表单字段</Option>
                      </Select>
                    )}

                    {node.approverType === 'fixed' && (
                      <Select
                        mode="multiple"
                        placeholder="选择审批人"
                        style={{ width: 200 }}
                        value={node.approverValue ? node.approverValue.split(',') : []}
                        onChange={value => updateNode(node.id, { approverValue: value.join(',') })}
                      >
                        <Option value="user1">用户1</Option>
                        <Option value="user2">用户2</Option>
                        <Option value="user3">用户3</Option>
                      </Select>
                    )}
                  </Space>
                </Space>
              </Card>
            )}
          />

          {nodes.length === 0 && (
            <div style={{ textAlign: 'center', padding: 48, color: '#999' }}>
              暂无审批节点，点击上方按钮添加
            </div>
          )}
        </div>

        <div style={{ marginTop: 24, textAlign: 'right' }}>
          <Space>
            <Button onClick={() => navigate(`/forms/${formId}/settings`)}>
              取消
            </Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={loading}
              onClick={saveFlow}
            >
              保存流程
            </Button>
          </Space>
        </div>
      </Card>
    </div>
  )
}

export default ApprovalFlowDesigner
