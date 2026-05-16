import { useState, useEffect } from 'react';
import {
  Card,
  List,
  Avatar,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  DatePicker,
  Select,
  message,
  Typography,
  Row,
  Col,
  Empty,
  Statistic,
} from 'antd';
import {
  VideoCameraOutlined,
  ClockCircleOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  UserOutlined,
  MessageOutlined,
  RiseOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { liveApi } from '../services/api';
import { LiveSession } from '../types';
const { Title, Text, Paragraph } = Typography;
const LiveSessions = () => {
 const { courseId } = useParams<{ courseId: string }>();
 const navigate = useNavigate();
 const [sessions, setSessions] = useState<LiveSession[]>([]);
 const [upcoming, setUpcoming] = useState<LiveSession[]>([]);
 const [loading, setLoading] = useState(false);
 const [createModalVisible, setCreateModalVisible] = useState(false);
 const [form] = Form.useForm();
 const userStr = localStorage.getItem('user');
 const user = userStr ? JSON.parse(userStr) : null;
 useEffect(() => {
 if (courseId) {
 fetchSessions();
 fetchUpcoming();
 }
 }, [courseId]);
 const fetchSessions = async () => {
 if (!courseId)
 return;
 setLoading(true);
 try {
 const response = await liveApi.getByCourse(courseId);
 setSessions(response.data.data);
 }
 catch (error) {
 message.error('获取直播列表失败');
 }
 finally {
 setLoading(false);
 }
 };
 const fetchUpcoming = async () => {
 try {
 const response = await liveApi.getUpcoming(24);
 setUpcoming(response.data.data);
 }
 catch (error) {
 console.error('获取即将开始的直播失败');
 }
 };
 const handleCreateSession = async (values: any) => {
 try {
 await liveApi.create({
 course_id: courseId!,
 title: values.title,
 description: values.description,
 start_time: values.start_time?.toISOString(),
 end_time: values.end_time?.toISOString(),
 platform: values.platform,
 });
 message.success('创建直播成功');
 setCreateModalVisible(false);
 form.resetFields();
 fetchSessions();
 }
 catch (error) {
 message.error('创建直播失败');
 }
 };
 const handleStartLive = async (session: LiveSession) => {
 try {
 await liveApi.start(session.id);
 message.success('直播已开始');
 fetchSessions();
 navigate(`/live/${session.id}`);
 }
 catch (error) {
 message.error('开始直播失败');
 }
 };
 const getStatusTag = (status: string) => {
 switch (status) {
 case 'scheduled':
 return <Tag color="blue">即将开始</Tag>;
 case 'live':
 return <Tag color="red" icon={<RiseOutlined />}>直播中</Tag>;
 case 'ended':
 return <Tag color="default">已结束</Tag>;
 default:
 return null;
 }
 };
 const getPlatformTag = (platform: string) => {
 switch (platform) {
 case 'tencent':
 return <Tag color="blue">腾讯会议</Tag>;
 case 'dingtalk':
 return <Tag color="blue">钉钉直播</Tag>;
 case 'webrtc':
 return <Tag color="purple">WebRTC</Tag>;
 default:
 return null;
 }
 };
 return (<div style={{ padding: '24px' }}>
 {upcoming.length > 0 && (<Card title="即将开始的直播" style={{ marginBottom: '16px' }}>
 <List dataSource={upcoming} size="small" renderItem={(item) => (<List.Item actions={[<Button type="primary" size="small" onClick={() => navigate(`/live/${item.id}`)}>
 进入直播间
 </Button>]}>
 <List.Item.Meta avatar={<Avatar icon={<VideoCameraOutlined />} style={{ backgroundColor: '#ff4d4f' }}/>} title={<Space>
 <span style={{ fontWeight: 500 }}>{item.title}</span>
 {getStatusTag(item.status)}
 </Space>} description={<Text type="secondary">
 <ClockCircleOutlined /> {new Date(item.start_time).toLocaleString()}
 </Text>}/>
 </List.Item>)}/>
 </Card>)}

 <Card>
 <Row justify="space-between" align="middle" style={{ marginBottom: '16px' }}>
 <Col>
 <Title level={4}>直播课程</Title>
 </Col>
 <Col>
 {user?.role === 'admin' && (<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModalVisible(true)}>
 创建直播
 </Button>)}
 </Col>
 </Row>

 {sessions.length === 0 && !loading ? (<Empty description="暂无直播课程"/>) : (<List dataSource={sessions} loading={loading} renderItem={(item) => (<List.Item actions={[item.status === 'live' ? (<Button type="primary" icon={<PlayCircleOutlined />} onClick={() => navigate(`/live/${item.id}`)}>
 进入直播
 </Button>) : item.status === 'scheduled' && user?.role === 'admin' ? (<Button type="primary" onClick={() => handleStartLive(item)}>
 开始直播
 </Button>) : null]}>
 <List.Item.Meta avatar={<Avatar icon={<VideoCameraOutlined />} style={{ backgroundColor: item.status === 'live' ? '#ff4d4f' : '#1890ff' }}/>} title={<Space>
 <span style={{ fontWeight: 500 }}>{item.title}</span>
 {getStatusTag(item.status)}
 {getPlatformTag(item.platform)}
 {item.has_recording && <Tag color="green">有回放</Tag>}
 </Space>} description={<Space direction="vertical" size="small" style={{ width: '100%' }}>
 <Paragraph ellipsis={{ rows: 2 }} style={{ marginBottom: 0 }}>
 {item.description}
 </Paragraph>
 <Space wrap>
 <Text type="secondary" style={{ fontSize: 12 }}>
 <ClockCircleOutlined /> 开始时间：{new Date(item.start_time).toLocaleString()}
 </Text>
 {item.duration && (<Text type="secondary" style={{ fontSize: 12 }}>
 时长：{Math.floor(item.duration / 60)} 分钟
 </Text>)}
 </Space>
 {item.status === 'live' && (<Row gutter={16} style={{ marginTop: '8px' }}>
 <Col span={8}>
 <Statistic title="在线观众" value={item.viewer_count || 0} prefix={<UserOutlined />} valueStyle={{ fontSize: 14 }}/>
 </Col>
 <Col span={8}>
 <Statistic title="消息数" value={item.message_count || 0} prefix={<MessageOutlined />} valueStyle={{ fontSize: 14 }}/>
 </Col>
 <Col span={8}>
 <Statistic title="峰值人数" value={item.peak_viewer_count || 0} prefix={<RiseOutlined />} valueStyle={{ fontSize: 14 }}/>
 </Col>
 </Row>)}
 </Space>}/>
 </List.Item>)}/>)}
 </Card>

 <Modal title="创建直播" open={createModalVisible} onCancel={() => setCreateModalVisible(false)} onOk={() => form.submit()} width={700}>
 <Form form={form} layout="vertical" onFinish={handleCreateSession}>
 <Form.Item name="title" label="直播标题" rules={[{ required: true, message: '请输入直播标题' }]}>
 <Input placeholder="请输入直播标题"/>
 </Form.Item>
 <Form.Item name="description" label="直播描述">
 <Input.TextArea rows={3} placeholder="请输入直播描述"/>
 </Form.Item>
 <Row gutter={16}>
 <Col span={12}>
 <Form.Item name="start_time" label="开始时间" rules={[{ required: true, message: '请选择开始时间' }]}>
 <DatePicker showTime style={{ width: '100%' }} placeholder="选择开始时间"/>
 </Form.Item>
 </Col>
 <Col span={12}>
 <Form.Item name="end_time" label="结束时间">
 <DatePicker showTime style={{ width: '100%' }} placeholder="选择结束时间"/>
 </Form.Item>
 </Col>
 </Row>
 <Form.Item name="platform" label="直播平台" rules={[{ required: true, message: '请选择直播平台' }]}>
 <Select placeholder="请选择直播平台">
 <Select.Option value="tencent">腾讯会议</Select.Option>
 <Select.Option value="dingtalk">钉钉直播</Select.Option>
 <Select.Option value="webrtc">WebRTC (内置)</Select.Option>
 </Select>
 </Form.Item>
 </Form>
 </Modal>
 </div>);
};
export default LiveSessions;
