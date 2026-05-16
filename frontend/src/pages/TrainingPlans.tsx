import { useState, useEffect } from 'react';
import { Table, Button, Space, Modal, Form, Input, Select, Card, message, Tag, Popconfirm, DatePicker } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, UserAddOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { trainingPlanApi, courseApi } from '../services/api';
import { TrainingPlan, Course } from '../types';

const { Option } = Select;
const { TextArea } = Input;

export default function TrainingPlans() {
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPlan, setEditingPlan] = useState<TrainingPlan | null>(null);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  useEffect(() => {
    loadPlans();
    loadCourses();
  }, [pagination.current, pagination.pageSize]);

  const loadPlans = async () => {
    setLoading(true);
    trainingPlanApi.getAll({ page: pagination.current, pageSize: pagination.pageSize })
      .then((response) => {
        if (response.data.code === 0) {
          setPlans(response.data.data.list);
          setPagination({
            ...pagination,
            total: response.data.data.total,
          });
        }
      })
      .catch(() => message.error('加载培训计划失败'))
      .finally(() => setLoading(false));
  };

  const loadCourses = async () => {
    courseApi.getAll({ status: 'published', pageSize: 100 })
      .then((response) => {
        if (response.data.code === 0) {
          setCourses(response.data.data.list);
        }
      });
  };

  const handleAdd = () => {
    setEditingPlan(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: TrainingPlan) => {
    setEditingPlan(record);
    form.setFieldsValue({
      ...record,
      deadline: record.deadline ? dayjs(record.deadline) : undefined,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    trainingPlanApi.delete(id)
      .then((response) => {
        if (response.data.code === 0) {
          message.success('删除成功');
          loadPlans();
        }
      })
      .catch(() => message.error('删除失败'));
  };

  const handleEnroll = async (planId: string) => {
    trainingPlanApi.enroll(planId)
      .then((response) => {
        if (response.data.code === 0) {
          message.success('报名成功');
        }
      })
      .catch(() => message.error('报名失败'));
  };

  const handleSubmit = async (values: any) => {
    const submitData = {
      ...values,
      deadline: values.deadline ? values.deadline.toISOString() : undefined,
    };

    if (editingPlan) {
      trainingPlanApi.update(editingPlan.id, submitData)
        .then((response) => {
          if (response.data.code === 0) {
            message.success('更新成功');
            setModalVisible(false);
            loadPlans();
          }
        })
        .catch(() => message.error('更新失败'));
    } else {
      trainingPlanApi.create(submitData)
        .then((response) => {
          if (response.data.code === 0) {
            message.success('创建成功');
            setModalVisible(false);
            loadPlans();
          }
        })
        .catch(() => message.error('创建失败'));
    }
  };

  const columns = [
    { title: '计划名称', dataIndex: 'name', key: 'name' },
    { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true },
    {
      title: '课程数量',
      key: 'course_count',
      render: (_: any, record: TrainingPlan) => record.course_ids?.length || 0,
    },
    { title: '必修课程数', dataIndex: 'required_course_count', key: 'required_course_count' },
    { title: '截止日期', dataIndex: 'deadline', key: 'deadline', render: (date: string) => date ? dayjs(date).format('YYYY-MM-DD') : '-' },
    {
      title: '周期性',
      dataIndex: 'is_periodic',
      key: 'is_periodic',
      render: (is_periodic: boolean) => is_periodic ? <Tag color="blue">是</Tag> : <Tag>否</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: any = {
          draft: { color: 'default', text: '草稿' },
          active: { color: 'green', text: '进行中' },
          ended: { color: 'orange', text: '已结束' },
        };
        return <Tag color={statusMap[status]?.color}>{statusMap[status]?.text}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: TrainingPlan) => (
        <Space>
          <Button icon={<UserAddOutlined />} size="small" onClick={() => handleEnroll(record.id)}>
            报名
          </Button>
          <Button icon={<EditOutlined />} size="small" onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm title="确定要删除吗？" onConfirm={() => handleDelete(record.id)}>
            <Button icon={<DeleteOutlined />} size="small" danger>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card
      title="培训计划"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新增计划
        </Button>
      }
    >
      <Table
        columns={columns}
        dataSource={plans}
        rowKey="id"
        loading={loading}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          onChange: (page, pageSize) => setPagination({ ...pagination, current: page, pageSize }),
        }}
      />

      <Modal
        title={editingPlan ? '编辑培训计划' : '新增培训计划'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="name" label="计划名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <TextArea rows={3} />
          </Form.Item>
          <Form.Item name="course_ids" label="选择课程" rules={[{ required: true }]}>
            <Select mode="multiple" placeholder="请选择课程">
              {courses.map((course) => (
                <Option key={course.id} value={course.id}>
                  {course.title}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="required_course_count" label="必修课程数" rules={[{ required: true }]}>
            <Input type="number" />
          </Form.Item>
          <Form.Item name="optional_course_count" label="选修课程数">
            <Input type="number" />
          </Form.Item>
          <Form.Item name="deadline" label="截止日期">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="is_periodic" label="是否周期性" rules={[{ required: true }]}>
            <Select>
              <Option value={false}>否</Option>
              <Option value={true}>是</Option>
            </Select>
          </Form.Item>
          <Form.Item name="period_cycle" label="周期">
            <Select>
              <Option value="monthly">每月</Option>
              <Option value="quarterly">每季</Option>
              <Option value="yearly">每年</Option>
            </Select>
          </Form.Item>
          <Form.Item name="status" label="状态" rules={[{ required: true }]}>
            <Select>
              <Option value="draft">草稿</Option>
              <Option value="active">进行中</Option>
              <Option value="ended">已结束</Option>
            </Select>
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                提交
              </Button>
              <Button onClick={() => setModalVisible(false)}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
