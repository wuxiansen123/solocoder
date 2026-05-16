import { useState, useEffect } from 'react';
import { Table, Button, Space, Modal, Form, Input, Select, Card, message, Tag, Popconfirm, Drawer, List } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, UnorderedListOutlined } from '@ant-design/icons';
import { courseApi } from '../services/api';
import { Course, CourseSection } from '../types';

const { Option } = Select;
const { TextArea } = Input;

export default function Courses() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [currentCourse, setCurrentCourse] = useState<Course | null>(null);
  const [sections, setSections] = useState<CourseSection[]>([]);
  const [sectionModalVisible, setSectionModalVisible] = useState(false);
  const [editingSection, setEditingSection] = useState<CourseSection | null>(null);
  const [form] = Form.useForm();
  const [sectionForm] = Form.useForm();
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  useEffect(() => {
    loadCourses();
  }, [pagination.current, pagination.pageSize]);

  const loadCourses = async () => {
    setLoading(true);
    courseApi.getAll({ page: pagination.current, pageSize: pagination.pageSize })
      .then((response) => {
        if (response.data.code === 0) {
          setCourses(response.data.data.list);
          setPagination({
            ...pagination,
            total: response.data.data.total,
          });
        }
      })
      .catch(() => message.error('加载课程失败'))
      .finally(() => setLoading(false));
  };

  const handleAdd = () => {
    setEditingCourse(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: Course) => {
    setEditingCourse(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    courseApi.delete(id)
      .then((response) => {
        if (response.data.code === 0) {
          message.success('删除成功');
          loadCourses();
        }
      })
      .catch(() => message.error('删除失败'));
  };

  const handleSubmit = async (values: any) => {
    if (editingCourse) {
      courseApi.update(editingCourse.id, values)
        .then((response) => {
          if (response.data.code === 0) {
            message.success('更新成功');
            setModalVisible(false);
            loadCourses();
          }
        })
        .catch(() => message.error('更新失败'));
    } else {
      courseApi.create(values)
        .then((response) => {
          if (response.data.code === 0) {
            message.success('创建成功');
            setModalVisible(false);
            loadCourses();
          }
        })
        .catch(() => message.error('创建失败'));
    }
  };

  const handleManageSections = (record: Course) => {
    setCurrentCourse(record);
    loadSections(record.id);
    setDrawerVisible(true);
  };

  const loadSections = async (courseId: string) => {
    courseApi.getSections(courseId)
      .then((response) => {
        if (response.data.code === 0) {
          setSections(response.data.data);
        }
      });
  };

  const handleAddSection = () => {
    setEditingSection(null);
    sectionForm.resetFields();
    setSectionModalVisible(true);
  };

  const handleEditSection = (record: CourseSection) => {
    setEditingSection(record);
    sectionForm.setFieldsValue(record);
    setSectionModalVisible(true);
  };

  const handleDeleteSection = async (id: string) => {
    courseApi.deleteSection(id)
      .then((response) => {
        if (response.data.code === 0) {
          message.success('删除成功');
          if (currentCourse) loadSections(currentCourse.id);
        }
      })
      .catch(() => message.error('删除失败'));
  };

  const handleSubmitSection = async (values: any) => {
    if (!currentCourse) return;

    if (editingSection) {
      courseApi.updateSection(editingSection.id, values)
        .then((response) => {
          if (response.data.code === 0) {
            message.success('更新成功');
            setSectionModalVisible(false);
            loadSections(currentCourse.id);
          }
        })
        .catch(() => message.error('更新失败'));
    } else {
      courseApi.createSection(currentCourse.id, values)
        .then((response) => {
          if (response.data.code === 0) {
            message.success('创建成功');
            setSectionModalVisible(false);
            loadSections(currentCourse.id);
          }
        })
        .catch(() => message.error('创建失败'));
    }
  };

  const columns = [
    { title: '课程名称', dataIndex: 'title', key: 'title' },
    { title: '类型', dataIndex: 'type', key: 'type', render: (type: string) => (
        <Tag color={type === 'online' ? 'blue' : 'green'}>
          {type === 'online' ? '线上课程' : '线下课程'}
        </Tag>
    ) },
    { title: '讲师', dataIndex: 'instructor_name', key: 'instructor_name' },
    { title: '时长(分钟)', dataIndex: 'duration_minutes', key: 'duration_minutes' },
    { title: '学分', dataIndex: 'credits', key: 'credits' },
    { title: '状态', dataIndex: 'status', key: 'status', render: (status: string) => {
        const statusMap: any = {
          draft: { color: 'default', text: '草稿' },
          published: { color: 'green', text: '已发布' },
          archived: { color: 'orange', text: '已归档' },
        };
        return <Tag color={statusMap[status]?.color}>{statusMap[status]?.text}</Tag>;
    } },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Course) => (
        <Space>
          <Button icon={<UnorderedListOutlined />} size="small" onClick={() => handleManageSections(record)}>
            章节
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
      title="课程管理"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新增课程
        </Button>
      }
    >
      <Table
        columns={columns}
        dataSource={courses}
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
        title={editingCourse ? '编辑课程' : '新增课程'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="title" label="课程名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="课程描述">
            <TextArea rows={4} />
          </Form.Item>
          <Form.Item name="type" label="课程类型" rules={[{ required: true }]}>
            <Select>
              <Option value="online">线上课程</Option>
              <Option value="offline">线下课程</Option>
            </Select>
          </Form.Item>
          <Form.Item name="instructor_name" label="讲师姓名">
            <Input />
          </Form.Item>
          <Form.Item name="duration_minutes" label="课程时长(分钟)">
            <Input type="number" />
          </Form.Item>
          <Form.Item name="credits" label="学分">
            <Input type="number" />
          </Form.Item>
          <Form.Item name="status" label="状态" rules={[{ required: true }]}>
            <Select>
              <Option value="draft">草稿</Option>
              <Option value="published">已发布</Option>
              <Option value="archived">已归档</Option>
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

      <Drawer
        title={`${currentCourse?.title} - 章节管理`}
        width={600}
        open={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        extra={
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={handleAddSection}>
            新增章节
          </Button>
        }
      >
        <List
          dataSource={sections}
          renderItem={(item) => (
            <List.Item
              actions={[
              <Button icon={<EditOutlined />} size="small" onClick={() => handleEditSection(item)}>
                编辑
              </Button>,
              <Popconfirm title="确定要删除吗？" onConfirm={() => handleDeleteSection(item.id)}>
                <Button icon={<DeleteOutlined />} size="small" danger>
                  删除
                </Button>
              </Popconfirm>,
            ]}
            >
              <List.Item.Meta
                title={item.title}
                description={`类型: ${item.type === 'video' ? '视频' : item.type === 'document' ? '文档' : item.type === 'quiz' ? '测验' : '文本'} | 排序: ${item.sort_order}`}
              />
            </List.Item>
          )}
        />
      </Drawer>

      <Modal
        title={editingSection ? '编辑章节' : '新增章节'}
        open={sectionModalVisible}
        onCancel={() => setSectionModalVisible(false)}
        footer={null}
      >
        <Form form={sectionForm} layout="vertical" onFinish={handleSubmitSection}>
          <Form.Item name="title" label="章节标题" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="type" label="类型" rules={[{ required: true }]}>
            <Select>
              <Option value="video">视频</Option>
              <Option value="document">文档</Option>
              <Option value="quiz">测验</Option>
              <Option value="text">文本</Option>
            </Select>
          </Form.Item>
          <Form.Item name="content_url" label="内容URL">
            <Input />
          </Form.Item>
          <Form.Item name="content" label="文本内容">
            <TextArea rows={4} />
          </Form.Item>
          <Form.Item name="duration_seconds" label="时长(秒)">
            <Input type="number" />
          </Form.Item>
          <Form.Item name="sort_order" label="排序">
            <Input type="number" />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                提交
              </Button>
              <Button onClick={() => setSectionModalVisible(false)}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
