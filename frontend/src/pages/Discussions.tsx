import { useState, useEffect } from 'react';
import {
  Card,
  List,
  Avatar,
  Button,
  Space,
  Tag,
  Input,
  Modal,
  Form,
  message,
  Empty,
  Typography,
  Row,
  Col,
  Pagination,
  Tooltip,
} from 'antd';
import {
  MessageOutlined,
  LikeOutlined,
  EyeOutlined,
  StarOutlined,
  PushpinOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { discussionApi } from '../services/api';
import { CourseDiscussion } from '../types';
const { Title, Text } = Typography;
const { TextArea } = Input;
const Discussions = () => {
 const { courseId } = useParams<{ courseId: string }>();
 const navigate = useNavigate();
 const [discussions, setDiscussions] = useState<CourseDiscussion[]>([]);
 const [loading, setLoading] = useState(false);
 const [total, setTotal] = useState(0);
 const [page, setPage] = useState(1);
 const [pageSize, setPageSize] = useState(10);
 const [createModalVisible, setCreateModalVisible] = useState(false);
 const [searchKeyword, setSearchKeyword] = useState('');
 const [form] = Form.useForm();
 const userStr = localStorage.getItem('user');
 const user = userStr ? JSON.parse(userStr) : null;
 useEffect(() => {
 if (courseId) {
 fetchDiscussions();
 }
 }, [courseId, page, pageSize]);
 const fetchDiscussions = async () => {
 if (!courseId)
 return;
 setLoading(true);
 try {
 const response = await discussionApi.getByCourse(courseId, { page, pageSize });
 setDiscussions(response.data.data.discussions);
 setTotal(response.data.data.total);
 }
 catch (error) {
 message.error('获取讨论列表失败');
 }
 finally {
 setLoading(false);
 }
 };
 const handleCreateDiscussion = async (values: any) => {
 try {
 await discussionApi.create({
 course_id: courseId!,
 title: values.title,
 content: values.content,
 tags: values.tags?.split(',').map((t: string) => t.trim()).filter(Boolean),
 });
 message.success('发布成功');
 setCreateModalVisible(false);
 form.resetFields();
 fetchDiscussions();
 }
 catch (error) {
 message.error('发布失败');
 }
 };
 const handleLike = async (id: string) => {
 try {
 await discussionApi.like(id);
 fetchDiscussions();
 }
 catch (error) {
 message.error('操作失败');
 }
 };
 const getStatusIcon = (item: CourseDiscussion) => {
 const icons = [];
 if (item.is_pinned) {
 icons.push(<Tooltip key="pinned" title="置顶"><PushpinOutlined style={{ color: '#1890ff' }} /></Tooltip>);
 }
 if (item.is_essence) {
 icons.push(<Tooltip key="essence" title="精华"><StarOutlined style={{ color: '#faad14' }} /></Tooltip>);
 }
 return icons;
 };
 return (<div style={{ padding: '24px' }}>
 <Card>
 <Row justify="space-between" align="middle" style={{ marginBottom: '16px' }}>
 <Col>
 <Title level={4}>课程讨论区</Title>
 </Col>
 <Col>
 <Space>
 <Input prefix={<SearchOutlined />} placeholder="搜索讨论" value={searchKeyword} onChange={(e) => setSearchKeyword(e.target.value)} style={{ width: 200 }}/>
 <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModalVisible(true)}>
 发起讨论
 </Button>
 </Space>
 </Col>
 </Row>

 {discussions.length === 0 && !loading ? (<Empty description="暂无讨论，快来发起第一个讨论吧！"/>) : (<List dataSource={discussions} loading={loading} pagination={false} renderItem={(item) => (<List.Item key={item.id} actions={[<Space key="actions">
 <span><EyeOutlined /> {item.view_count}</span>,
 <span><MessageOutlined /> {item.reply_count}</span>,
 <span onClick={() => handleLike(item.id)} style={{ cursor: 'pointer' }}><LikeOutlined /> {item.like_count}</span>
 </Space>]} onClick={() => navigate(`/discussions/${item.id}`)} style={{ cursor: 'pointer' }}>
 <List.Item.Meta avatar={<Avatar src={item.creator?.avatar_url || undefined}>{item.creator?.name?.charAt(0)}</Avatar>} title={<Space>
 {getStatusIcon(item)}
 <span style={{ fontWeight: 500 }}>{item.title}</span>
 {item.tags?.map((tag, idx) => (<Tag key={idx} size="small">{tag}</Tag>))}
 </Space>} description={<Space direction="vertical" size="small">
 <Text type="secondary" ellipsis={{ rows: 2 }}>{item.content}</Text>
 <Text type="secondary" style={{ fontSize: 12 }}>
 {item.creator?.name} 发布于 {new Date(item.created_at).toLocaleString()}
 </Text>
 </Space>}/>
 </List.Item>)}/>)}

 {total > 0 && (<Row justify="end" style={{ marginTop: '16px' }}>
 <Pagination current={page} pageSize={pageSize} total={total} onChange={(p, ps) => { setPage(p); setPageSize(ps || 10); }} showSizeChanger showQuickJumper showTotal={(t) => `共 ${t} 条`}/>
 </Row>)}
 </Card>

 <Modal title="发起讨论" open={createModalVisible} onCancel={() => setCreateModalVisible(false)} onOk={() => form.submit()} width={600}>
 <Form form={form} layout="vertical" onFinish={handleCreateDiscussion}>
 <Form.Item name="title" label="标题" rules={[{ required: true, message: '请输入标题' }]}>
 <Input placeholder="请输入讨论标题"/>
 </Form.Item>
 <Form.Item name="content" label="内容" rules={[{ required: true, message: '请输入内容' }]}>
 <TextArea rows={6} placeholder="请输入讨论内容"/>
 </Form.Item>
 <Form.Item name="tags" label="标签">
 <Input placeholder="多个标签用逗号分隔"/>
 </Form.Item>
 </Form>
 </Modal>
 </div>);
};
export default Discussions;
