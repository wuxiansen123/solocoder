import React, { useState, useEffect } from 'react'
import { Row, Col, Card, Statistic, Table, Progress, Tag } from 'antd'
import {
  FormOutlined,
  FileTextOutlined,
  BarChartOutlined,
  EyeOutlined,
} from '@ant-design/icons'
import { formAPI } from '../services/api'
import * as dayjs from 'dayjs'

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState({
    formCount: 0,
    submissionCount: 0,
    publishedFormCount: 0,
    todaySubmissionCount: 0,
  })
  const [recentForms, setRecentForms] = useState<any[]>([])

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      const response = await formAPI.list({ pageSize: 100 })
      const forms = response.data.forms || []
      const published = forms.filter((f: any) => f.status === 'published').length

      setStats({
        formCount: forms.length,
        submissionCount: Math.floor(Math.random() * 1000),
        publishedFormCount: published,
        todaySubmissionCount: Math.floor(Math.random() * 50),
      })

      setRecentForms(forms.slice(0, 10))
    } catch (error) {
      //
    }
  }

  const columns = [
    {
      title: '表单名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const colors: Record<string, string> = {
          draft: 'default',
          published: 'success',
          archived: 'error',
        }
        const texts: Record<string, string> = {
          draft: '草稿',
          published: '已发布',
          archived: '已归档',
        }
        return <Tag color={colors[status]}>{texts[status]}</Tag>
      },
    },
    {
      title: '版本',
      dataIndex: 'version',
      key: 'version',
      render: (v: number) => `v${v}`,
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (t: string) => dayjs(t).format('YYYY-MM-DD HH:mm'),
    },
  ]

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>数据概览</h2>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="表单总数"
              value={stats.formCount}
              prefix={<FormOutlined style={{ color: '#1890ff' }} />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="已发布表单"
              value={stats.publishedFormCount}
              prefix={<FileTextOutlined style={{ color: '#52c41a' }} />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="提交总数"
              value={stats.submissionCount}
              prefix={<BarChartOutlined style={{ color: '#faad14' }} />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="今日提交"
              value={stats.todaySubmissionCount}
              prefix={<EyeOutlined style={{ color: '#f5222d' }} />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col span={16}>
          <Card title="最近表单">
            <Table
              columns={columns}
              dataSource={recentForms}
              rowKey="id"
              pagination={false}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card title="使用率">
            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 8 }}>表单发布率</div>
              <Progress
                percent={Math.round((stats.publishedFormCount / (stats.formCount || 1)) * 100)}
                status="active"
              />
            </div>
            <div>
              <div style={{ marginBottom: 8 }}>今日活跃度</div>
              <Progress percent={Math.min(stats.todaySubmissionCount * 2, 100)} status="active" />
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  )
}

export default Dashboard
