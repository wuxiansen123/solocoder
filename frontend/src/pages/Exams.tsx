import { useState, useEffect } from 'react';
import { Table, Button, Space, Modal, Form, Input, Select, Card, message, Tag, Popconfirm } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { examApi } from '../services/api';
import { Exam } from '../types';

const { Option } = Select;

export default function Exams() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const navigate = useNavigate();

  useEffect(() => {
    loadExams();
  }, [pagination.current, pagination.pageSize]);

  const loadExams = async () => {
    setLoading(true);
    examApi.getAll({ page: pagination.current, pageSize: pagination.pageSize })
      .then((response) => {
        if (response.data.code === 0) {
          setExams(response.data.data.list);
          setPagination({
            ...pagination,
            total: response.data.data.total,
          });
        }
      })
      .catch(() => message.error('加载考试失败'))
      .finally(() => setLoading(false));
  };

  const handleAdd = () => {
    setEditingExam(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: Exam) => {
    setEditingExam(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    examApi['delete'] ? examApi['delete'](id)
      .then((response) => {
        if (response.data.code === 0) {
          message.success('删除成功');
          loadExams();
        }
      })
      .catch(() => message.error('删除失败')) : message.error('删除功能暂不可用');
  };

  const handleStart = (id: string) => {
    navigate(`/exam/${id}`);
  };

  const handleSubmit = async (values: any) => {
    if (editingExam) {
      examApi.update(editingExam.id, values)
        .then((response) => {
          if (response.data.code === 0) {
            message.success('更新成功');
            setModalVisible(false);
            loadExams();
          }
        })
        .catch(() => message.error('更新失败'));
    } else {
      examApi.create(values)
        .then((response) => {
          if (response.data.code === 0) {
            message.success('创建成功');
            setModalVisible(false);
            loadExams();
          }
        })
        .catch(() => message.error('创建失败'));
    }
  };

  const columns = [
    { title: '考试名称', dataIndex: 'title', key: 'title' },
    { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true },
    { title: '时长(分钟)', dataIndex: 'duration_minutes', key: 'duration_minutes' },
    { title: '及格分数', dataIndex: 'passing_score', key: 'passing_score' },
    { title: '最大尝试次数', dataIndex: 'max_attempts', key: 'max_attempts' },
    {
      title: '防作弊',
      dataIndex: 'enable_anti_cheating',
      key: 'enable_anti_cheating',
      render: (enable: boolean) => enable ? <Tag color="red">已启用</Tag> : <Tag>未启用</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: any = {
          draft: { color: 'default', text: '草稿' },
          published: { color: 'green', text: '已发布' },
          ended: { color: 'orange', text: '已结束' },
        };
        return <Tag color={statusMap[status]?.color}>{statusMap[status]?.text}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Exam) => (
        <Space>
          {record.status === 'published' && (
            <Button icon={<PlayCircleOutlined />} size="small" type="primary" onClick={() => handleStart(record.id)}>
              开始考试
            </Button>
          )}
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
      title="考试管理"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新增考试
        </Button>
      }
    >
      <Table
        columns={columns}
        dataSource={exams}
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
        title={editingExam ? '编辑考试' : '新增考试'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="title" label="考试名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="duration_minutes" label="考试时长(分钟)" rules={[{ required: true }]}>
            <Input type="number" />
          </Form.Item>
          <Form.Item name="passing_score" label="及格分数" rules={[{ required: true }]}>
            <Input type="number" />
          </Form.Item>
          <Form.Item name="max_attempts" label="最大尝试次数" rules={[{ required: true }]}>
            <Input type="number" />
          </Form.Item>
          <Form.Item name="enable_anti_cheating" label="启用防作弊" rules={[{ required: true }]}>
            <Select>
              <Option value={false}>否</Option>
              <Option value={true}>是</Option>
            </Select>
          </Form.Item>
          <Form.Item name="status" label="状态" rules={[{ required: true }]}>
            <Select>
              <Option value="draft">草稿</Option>
              <Option value="published">已发布</Option>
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
