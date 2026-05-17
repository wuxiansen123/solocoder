import React, { useState, useEffect, useRef } from 'react'
import {
  Layout,
  Card,
  Button,
  Input,
  Form,
  Select,
  Switch,
  Space,
  message,
  Modal,
  Divider,
  Collapse,
  Tag,
} from 'antd'
import {
  SaveOutlined,
  EyeOutlined,
  UndoOutlined,
  RedoOutlined,
  SendOutlined,
  DeleteOutlined,
  CopyOutlined,
  DragOutlined,
  CloseOutlined,
  AlignLeftOutlined,
} from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import { formAPI } from '../services/api'

const { Sider, Content } = Layout

const FIELD_TYPES = [
  { type: 'input', label: '单行文本', icon: <AlignLeftOutlined /> },
  { type: 'textarea', label: '多行文本', icon: <AlignLeftOutlined /> },
  { type: 'number', label: '数字输入', icon: <span>#</span> },
  { type: 'select', label: '下拉选择', icon: <span>▼</span> },
  { type: 'radio', label: '单选框', icon: <span>○</span> },
  { type: 'checkbox', label: '多选框', icon: <span>☑</span> },
  { type: 'date', label: '日期选择', icon: <span>📅</span> },
  { type: 'time', label: '时间选择', icon: <span>🕐</span> },
  { type: 'subtable', label: '子表格', icon: <span>📋</span> },
  { type: 'divider', label: '分割线', icon: <span>─</span> },
}

interface FormFieldConfig {
  label: string
  value: string
}

interface FormFieldOption {
  label: string
  value: string
}

interface FormField {
  id: string
  type: string
  label: string
  name: string
  placeholder?: string
  required?: boolean
  options?: FormFieldOption[]
  defaultValue?: any
  min?: number
  max?: number
  pattern?: string
  visible?: boolean
  choices?: FormFieldConfig[]
}

interface FormSchema {
  title: string
  description: string
  type: string
  properties: Record<string, any>
  required: string[]
  fieldOrder: string[]
}

const FormDesigner: React.FC = () => {
  const navigate = useNavigate()
  const { id } = useParams()
  const [formName, setFormName] = useState('新建表单')
  const [formDescription, setFormDescription] = useState('')
  const [fields, setFields] = useState<FormField[]>([])
  const [selectedField, setSelectedField] = useState<FormField | null>(null)
  const [history, setHistory] = useState<FormField[][]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [loading, setLoading] = useState(false)
  const [previewVisible, setPreviewVisible] = useState(false)
  const [formVersion, setFormVersion] = useState(1)

  const dragItem = useRef<any>(null)
  const dragOverItem = useRef<any>(null)

  useEffect(() => {
    if (id) {
      loadForm()
    } else {
      pushHistory([])
    }
  }, [id])

  const loadForm = async () => {
    try {
      setLoading(true)
      const response = await formAPI.get(id!)
      const data = response.data
      setFormName(data.name)
      setFormDescription(data.description || '')
      setFormVersion(data.version)

      if (data.schema?.properties) {
        const fieldOrder = data.schema.fieldOrder || Object.keys(data.schema.properties)
        const loadedFields: FormField[] = fieldOrder.map((key: string) => {
          const value = data.schema.properties[key]
          return {
            id: key,
            type: value['x-type'] || value.type,
            label: value.title,
            name: key,
            placeholder: value.description,
            required: data.schema.required?.includes(key) || false,
            options: value.enum?.map((e: string) => ({ label: e, value: e })) || [],
            defaultValue: value.default,
            min: value.minLength,
            max: value.maxLength,
            pattern: value.pattern,
          }
        })
        setFields(loadedFields)
        pushHistory(loadedFields)
      }
    } catch (error) {
      message.error('加载表单失败')
    } finally {
      setLoading(false)
    }
  }

  const pushHistory = (newFields: FormField[]) => {
    const newHistory = history.slice(0, historyIndex + 1)
    const deepCopy = JSON.parse(JSON.stringify(newFields))
    newHistory.push(deepCopy)
    setHistory(newHistory)
    setHistoryIndex(newHistory.length - 1)
  }

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevIndex = historyIndex - 1
      const snapshot = JSON.parse(JSON.stringify(history[prevIndex]))
      setHistoryIndex(prevIndex)
      setFields(snapshot)
      if (selectedField) {
        const updatedSelected = snapshot.find((f: FormField) => f.id === selectedField.id)
        setSelectedField(updatedSelected || null)
      }
    }
  }

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1
      const snapshot = JSON.parse(JSON.stringify(history[nextIndex]))
      setHistoryIndex(nextIndex)
      setFields(snapshot)
      if (selectedField) {
        const updatedSelected = snapshot.find((f: FormField) => f.id === selectedField.id)
        setSelectedField(updatedSelected || null)
      }
    }
  }

  const handleDragStart = (e: React.DragEvent, field: any, index: number) => {
    dragItem.current = { field, index }
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    dragOverItem.current = index
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    if (!dragItem.current || dragOverItem.current === null) return

    const copyFields = [...fields]
    const draggedField = dragItem.current.field
    const draggedIndex = dragItem.current.index
    const targetIndex = dragOverItem.current

    if (draggedField.isNew) {
      const newField: FormField = {
        id: `field_${Date.now()}`,
        type: draggedField.type,
        label: draggedField.label,
        name: `field_${Date.now()}`,
        placeholder: `请输入${draggedField.label}`,
        required: false,
        options: ['select', 'radio', 'checkbox'].includes(draggedField.type)
          ? [{ label: '选项1', value: 'option1' }, { label: '选项2', value: 'option2' }]
          : [],
      }
      copyFields.splice(targetIndex, 0, newField)
    } else {
      const [removed] = copyFields.splice(draggedIndex, 1)
      copyFields.splice(targetIndex, 0, removed)
    }

    setFields(copyFields)
    pushHistory(copyFields)
    dragItem.current = null
    dragOverItem.current = null
  }

  const handleDragStartFromPanel = (e: React.DragEvent, fieldType: any) => {
    e.dataTransfer.setData('text/plain', JSON.stringify({ ...fieldType, isNew: true }))
    dragItem.current = { field: { ...fieldType, isNew: true }, index: fields.length }
    e.dataTransfer.effectAllowed = 'copy'
  }

  const handleDropOnCanvas = (e: React.DragEvent) => {
    e.preventDefault()
    const data = e.dataTransfer.getData('text/plain')
    if (!data) {
      handleDrop(e)
      return
    }

    const fieldType = JSON.parse(data)
    const newField: FormField = {
      id: `field_${Date.now()}`,
      type: fieldType.type,
      label: fieldType.label,
      name: `field_${Date.now()}`,
      placeholder: `请输入${fieldType.label}`,
      required: false,
      options: ['select', 'radio', 'checkbox'].includes(fieldType.type)
        ? [{ label: '选项1', value: 'option1' }, { label: '选项2', value: 'option2' }]
        : [],
    }

    const newFields = [...fields, newField]
    setFields(newFields)
    pushHistory(newFields)
    setSelectedField(newField)
  }

  const handleSelectField = (field: FormField) => {
    setSelectedField(field)
  }

  const handleDeleteField = (fieldId: string) => {
    const field = fields.find(f => f.id === fieldId)
    const newFields = fields.filter(f => f.id !== fieldId)
    setFields(newFields)
    pushHistory(newFields)

    if (selectedField?.id === fieldId) {
      setSelectedField(null)
    }
  }

  const handleDuplicateField = (field: FormField) => {
    const index = fields.findIndex(f => f.id === field.id)
    const newField: FormField = {
      ...field,
      id: `field_${Date.now()}`,
      name: `${field.name}_copy`,
    }
    const newFields = [...fields]
    newFields.splice(index + 1, 0, newField)
    setFields(newFields)
    pushHistory(newFields)
  }

  const convertFieldOptions = (oldType: string, newType: string, oldOptions?: FormFieldOption[]) => {
    const needOptions = ['select', 'radio', 'checkbox'].includes(newType)
    if (!needOptions) return undefined

    const hadOptions = ['select', 'radio', 'checkbox'].includes(oldType)
    if (hadOptions && oldOptions?.length) {
      return oldOptions
    }

    return [
      { label: '选项1', value: 'option1' },
      { label: '选项2', value: 'option2' },
    ]
  }

  const updateSelectedField = (updates: Partial<FormField>) => {
    if (!selectedField) return

    const newFields = fields.map(f => {
      if (f.id === selectedField.id) {
        const updatedField = { ...f, ...updates }
        if (updates.type && updates.type !== f.type) {
          updatedField.options = convertFieldOptions(f.type, updates.type, f.options)
        }
        return updatedField
      }
      return f
    })

    setFields(newFields)
    pushHistory(newFields)
    setSelectedField(newFields.find(f => f.id === selectedField.id) || null)
  }

  const buildSchema = (): FormSchema => {
    const properties: Record<string, any> = {}
    const required: string[] = []
    const fieldOrder: string[] = []

    const sortedFields = [...fields].filter(f => f.name && f.name.trim())

    for (const field of sortedFields) {
      const fieldName = field.name.trim()
      if (!fieldName) continue

      fieldOrder.push(fieldName)

      const property: any = {
        type: field.type === 'number' ? 'number' : 'string',
        title: field.label,
        description: field.placeholder,
        default: field.defaultValue,
        'x-type': field.type,
      }

      if (field.options?.length) {
        property.enum = field.options.map(o => o.value)
      }
      if (field.min !== undefined) property.minLength = field.min
      if (field.max !== undefined) property.maxLength = field.max
      if (field.pattern) property.pattern = field.pattern

      properties[fieldName] = property

      if (field.required) {
        required.push(fieldName)
      }
    }

    return {
      title: formName,
      description: formDescription,
      type: 'object',
      properties,
      required,
      fieldOrder,
    }
  }

  const handleSave = async (publish = false) => {
    try {
      setLoading(true)

      const schema = buildSchema()
      const formData = {
        name: formName,
        description: formDescription,
        schema,
        layout: { labelPosition: 'top', labelWidth: 100, columnCount: 1 },
        submitConfig: {},
        permission: {},
        version: formVersion,
      }

      let response
      if (id) {
        response = await formAPI.update(id, formData)
      } else {
        response = await formAPI.create(formData)
      }

      if (publish) {
        await formAPI.publish(id || response.data.id, { version: response.data.version })
        message.success('表单发布成功')
      } else {
        message.success('保存成功')
      }

      navigate('/forms')
    } catch (error: any) {
      message.error(error.response?.data?.message || '保存失败')
    } finally {
      setLoading(false)
    }
  }

  const renderFieldPreview = (field: FormField) => {
    switch (field.type) {
      case 'textarea':
        return <Input.TextArea placeholder={field.placeholder} rows={3} />
      case 'number':
        return <Input type="number" placeholder={field.placeholder} />
      case 'select':
        return (
          <Select placeholder={field.placeholder} style={{ width: '100%' }}>
            {field.options?.map((opt) => (
              <Select.Option key={opt.value} value={opt.value}>
                {opt.label}
              </Select.Option>
            ))}
          </Select>
        )
      case 'radio':
        return (
          <Space>
            {field.options?.map((opt) => (
              <span key={opt.value}>
                <input type="radio" name={field.name} /> {opt.label}
              </span>
            ))}
          </Space>
        )
      case 'checkbox':
        return (
          <Space>
            {field.options?.map((opt) => (
              <span key={opt.value}>
                <input type="checkbox" /> {opt.label}
              </span>
            ))}
          </Space>
        )
      case 'date':
        return <Input type="date" placeholder={field.placeholder} />
      case 'time':
        return <Input type="time" placeholder={field.placeholder} />
      case 'divider':
        return <Divider />
      default:
        return <Input placeholder={field.placeholder} />
    }
  }

  return (
    <Layout style={{ background: '#fff', height: 'calc(100vh - 112px)' }}>
      <Card
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          borderRadius: 0,
          borderTop: 'none',
          borderLeft: 'none',
          borderRight: 'none',
        }}
        bodyStyle={{ padding: '12px 24px' }}
      >
        <Space size="large" style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space>
            <Input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              style={{ width: 300 }}
              placeholder="表单名称"
            />
            <Button icon={<UndoOutlined />} onClick={handleUndo} disabled={historyIndex <= 0}>
              撤销
            </Button>
            <Button icon={<RedoOutlined />} onClick={handleRedo} disabled={historyIndex >= history.length - 1}>
              重做
            </Button>
          </Space>
          <Space>
            <Button icon={<EyeOutlined />} onClick={() => setPreviewVisible(true)}>
              预览
            </Button>
            <Button icon={<SaveOutlined />} onClick={() => handleSave(false)} loading={loading}>
              保存
            </Button>
            <Button type="primary" icon={<SendOutlined />} onClick={() => handleSave(true)} loading={loading}>
              发布
            </Button>
          </Space>
        </Space>
      </Card>

      <Layout style={{ height: '100%' }}>
        <Sider width={240} theme="light" style={{ padding: 16, overflowY: 'auto' }}>
          <h4 style={{ marginBottom: 16 }}>组件库</h4>
          {FIELD_TYPES.map((item) => (
            <div
              key={item.type}
              className="draggable-item"
              draggable
              onDragStart={(e) => handleDragStartFromPanel(e, item)}
            >
              <Space>
                <DragOutlined style={{ color: '#8c8c8c' }} />
                {item.icon}
                {item.label}
              </Space>
            </div>
          ))}
        </Sider>

        <Content
          style={{
            padding: 24,
            overflowY: 'auto',
            background: '#f5f5f5',
          }}
        >
          <div
            className="droppable-area"
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDropOnCanvas}
          >
            {fields.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 48, color: '#8c8c8c' }}>
                <p style={{ fontSize: 48, marginBottom: 16 }}>📋</p>
                <p>从左侧拖拽组件到这里开始设计表单</p>
              </div>
            ) : (
              fields.map((field, index) => (
                <div
                  key={field.id}
                  className={`canvas-field ${selectedField?.id === field.id ? 'selected' : ''}`}
                  draggable
                  onDragStart={(e) => handleDragStart(e, field, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDrop={handleDrop}
                  onClick={() => handleSelectField(field)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ marginBottom: 8 }}>
                        <strong>{field.label}</strong>
                        {field.required && <span style={{ color: '#f5222d', marginLeft: 4 }}>*</span>}
                        <Tag color="blue" style={{ marginLeft: 8 }}>{field.type}</Tag>
                      </div>
                      {field.type !== 'divider' && renderFieldPreview(field)}
                    </div>
                    <Space>
                      <Button
                        type="text"
                        size="small"
                        icon={<CopyOutlined />}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDuplicateField(field)
                        }}
                      />
                      <Button
                        type="text"
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteField(field.id)
                        }}
                      />
                    </Space>
                  </div>
                </div>
              ))
            )}
          </div>
        </Content>

        <Sider width={300} theme="light" className="property-panel">
          {selectedField ? (
            <div style={{ padding: 16 }}>
              <h4 style={{ marginBottom: 16 }}>字段属性</h4>
              <Form layout="vertical">
                <Form.Item label="字段类型">
                  <Select
                    value={selectedField.type}
                    onChange={(value) => updateSelectedField({ type: value })}
                    style={{ width: '100%' }}
                  >
                    {FIELD_TYPES.map((t) => (
                      <Select.Option key={t.type} value={t.type}>{t.label}</Select.Option>
                    ))}
                  </Select>
                </Form.Item>
                <Form.Item label="字段标签">
                  <Input
                    value={selectedField.label}
                    onChange={(e) => updateSelectedField({ label: e.target.value })}
                  />
                </Form.Item>
                <Form.Item label="字段名称">
                  <Input
                    value={selectedField.name}
                    onChange={(e) => updateSelectedField({ name: e.target.value })}
                  />
                </Form.Item>
                <Form.Item label="占位符">
                  <Input
                    value={selectedField.placeholder}
                    onChange={(e) => updateSelectedField({ placeholder: e.target.value })}
                  />
                </Form.Item>
                <Form.Item label="默认值">
                  <Input
                    value={selectedField.defaultValue}
                    onChange={(e) => updateSelectedField({ defaultValue: e.target.value })}
                  />
                </Form.Item>
                <Form.Item label="必填">
                  <Switch
                    checked={selectedField.required}
                    onChange={(checked) => updateSelectedField({ required: checked })}
                  />
                </Form.Item>

                {['select', 'radio', 'checkbox'].includes(selectedField.type) && (
                  <Form.Item label="选项配置">
                    {selectedField.options?.map((opt, idx) => (
                      <Space key={idx} style={{ marginBottom: 8, width: '100%' }}>
                        <Input
                          placeholder="显示文字"
                          value={opt.label}
                          onChange={(e) => {
                            const newOptions = [...(selectedField.options || [])]
                            newOptions[idx].label = e.target.value
                            updateSelectedField({ options: newOptions })
                          }}
                          style={{ flex: 1 }}
                        />
                        <Input
                          placeholder="值"
                          value={opt.value}
                          onChange={(e) => {
                            const newOptions = [...(selectedField.options || [])]
                            newOptions[idx].value = e.target.value
                            updateSelectedField({ options: newOptions })
                          }}
                          style={{ flex: 1 }}
                        />
                        <Button
                          type="text"
                          danger
                          size="small"
                          icon={<CloseOutlined />}
                          onClick={() => {
                            const newOptions = selectedField.options?.filter((_, i) => i !== idx)
                            updateSelectedField({ options: newOptions })
                          }}
                        />
                      </Space>
                    ))}
                    <Button
                      type="dashed"
                      block
                      onClick={() => {
                        const newOptions = [...(selectedField.options || []), { label: '新选项', value: `option${Date.now()}` }]
                        updateSelectedField({ options: newOptions })
                      }}
                    >
                      添加选项
                    </Button>
                  </Form.Item>
                )}

                {['input', 'textarea'].includes(selectedField.type) && (
                  <>
                    <Form.Item label="最小长度">
                      <Input
                        type="number"
                        value={selectedField.min}
                        onChange={(e) => updateSelectedField({ min: parseInt(e.target.value) })}
                      />
                    </Form.Item>
                    <Form.Item label="最大长度">
                      <Input
                        type="number"
                        value={selectedField.max}
                        onChange={(e) => updateSelectedField({ max: parseInt(e.target.value) })}
                      />
                    </Form.Item>
                  </>
                )}
              </Form>
            </div>
          ) : (
            <div style={{ padding: 24, textAlign: 'center', color: '#8c8c8c' }}>
              <p>点击画布中的字段以编辑属性</p>
            </div>
          )}
        </Sider>
      </Layout>

      <Modal
        title="表单预览"
        open={previewVisible}
        onCancel={() => setPreviewVisible(false)}
        footer={null}
        width={600}
      >
        <Form layout="vertical">
          {fields.map((field) => (
            <Form.Item
              key={field.id}
              label={
                <span>
                  {field.label}
                  {field.required && <span style={{ color: '#f5222d' }}>*</span>}
                </span>
              }
              required={field.required}
            >
              {renderFieldPreview(field)}
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </Layout>
  )
}

export default FormDesigner
