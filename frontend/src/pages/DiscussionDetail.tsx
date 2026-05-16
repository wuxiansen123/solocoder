import { useState, useEffect } from 'react';
import {
  Card,
  Avatar,
  Button,
  Space,
  Tag,
  Input,
  message,
  Typography,
  Row,
  Col,
  List,
  Divider,
  Tooltip,
} from 'antd';
import {
  LikeOutlined,
  EyeOutlined,
  MessageOutlined,
  ArrowLeftOutlined,
  SendOutlined,
  PushpinOutlined,
  StarOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { discussionApi } from '../services/api';
import { CourseDiscussion, DiscussionReply } from '../types';
const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;
const DiscussionDetail = () => {
 const { id } = useParams<{ id: string }>();
 const navigate = useNavigate();
 const [discussion, setDiscussion] = useState<CourseDiscussion | null>(null);
 const [replies, setReplies] = useState<DiscussionReply[]>([]);
 const [loading, setLoading] = useState(false);
 const [replyContent, setReplyContent] = useState('');
 const [submitting, setSubmitting] = useState(false);
 const userStr = localStorage.getItem('user');
 const user = userStr ? JSON.parse(userStr) : null;
 useEffect(() => {
 if (id) {
 fetchDiscussion();
 fetchReplies();
 }
 }, [id]);
 const fetchDiscussion = async () => {
 if (!id)
 return;
 setLoading(true);
 try {
 const response = await discussionApi.get(id);
 setDiscussion(response.data.data);
 }
 catch (error) {
 message.error('获取讨论详情失败');
 }
 finally {
 setLoading(false);
 }
 };
 const fetchReplies = async () => {
 if (!id)
 return;
 try {
 const response = await discussionApi.getReplies(id);
 setReplies(response.data.data);
 }
 catch (error) {
 message.error('获取回复列表失败');
 }
 };
 const handleReply = async () => {
 if (!replyContent.trim()) {
 message.warning('请输入回复内容');
 return;
 }
 setSubmitting(true);
 try {
 await discussionApi.reply(id!, { content: replyContent });
 message.success('回复成功');
 setReplyContent('');
 fetchReplies();
 if (discussion) {
 setDiscussion({
 ...discussion,
 reply_count: discussion.reply_count + 1,
 });
 }
 }
 catch (error) {
 message.error('回复失败');
 }
 finally {
 setSubmitting(false);
 }
 };
 const handleLike = async () => {
 if (!id)
 return;
 try {
 await discussionApi.like(id);
 fetchDiscussion();
 }
 catch (error) {
 message.error('操作失败');
 }
 };
 if (!discussion) {
 return null;
 }
 return (<div style={{ padding: '24px' }}>
 <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ marginBottom: '16px' }}>
 返回
 </Button>

 <Card loading={loading}>
 <Space direction="vertical" style={{ width: '100%' }} size="large">
 <div>
 <Space direction="vertical" style={{ width: '100%' }}>
 <Row justify="space-between" align="middle">
 <Col>
 <Space>
 <Avatar src={discussion.creator?.avatar_url || undefined} size="large">
 {discussion.creator?.name?.charAt(0)}
 </Avatar>
 <div>
 <div style={{ fontWeight: 500 }}>{discussion.creator?.name}</div>
 <Text type="secondary" style={{ fontSize: 12 }}>
 发布于 {new Date(discussion.created_at).toLocaleString()}
 </Text>
 </div>
 </Space>
 </Col>
 <Col>
 <Space>
 {discussion.is_pinned && (<Tooltip title="置顶"><Tag icon={<PushpinOutlined />} color="blue">置顶</Tag></Tooltip>)}
 {discussion.is_essence && (<Tooltip title="精华"><Tag icon={<StarOutlined />} color="gold">精华</Tag></Tooltip>)}
 </Space>
 </Col>
 </Row>

 <Title level={3} style={{ marginTop: '16px', marginBottom: '8px' }}>
 {discussion.title}
 </Title>

 {discussion.tags && (<Space wrap style={{ marginBottom: '16px' }}>
 {discussion.tags.map((tag, idx) => (<Tag key={idx}>{tag}</Tag>))}
 </Space>)}

 <Paragraph style={{ fontSize: 15, lineHeight: 1.8 }}>
 {discussion.content}
 </Paragraph>
 </Space>
 </div>

 <Row justify="end">
 <Space size="large">
 <span><EyeOutlined /> 浏览 {discussion.view_count}</span>
 <span onClick={handleLike} style={{ cursor: 'pointer' }}><LikeOutlined /> 点赞 {discussion.like_count}</span>
 <span><MessageOutlined /> 回复 {discussion.reply_count}</span>
 </Space>
 </Row>
 </Space>
 </Card>

 <Divider />

 <Card title={`回复 (${replies.length})`}>
 <Space direction="vertical" style={{ width: '100%' }} size="large">
 <Space.Compact style={{ width: '100%' }}>
 <TextArea rows={3} placeholder="写下你的回复..." value={replyContent} onChange={(e) => setReplyContent(e.target.value)}/>
 <Button type="primary" icon={<SendOutlined />} onClick={handleReply} loading={submitting} style={{ width: '100px' }}>
 回复
 </Button>
 </Space.Compact>

 <List dataSource={replies} renderItem={(reply) => (<List.Item key={reply.id}>
 <List.Item.Meta avatar={<Avatar src={reply.creator?.avatar_url || undefined}>
 {reply.creator?.name?.charAt(0)}
 </Avatar>} title={<Space>
 <span style={{ fontWeight: 500 }}>{reply.creator?.name}</span>
 <Text type="secondary" style={{ fontSize: 12 }}>
 {new Date(reply.created_at).toLocaleString()}
 </Text>
 </Space>} description={<Paragraph style={{ marginBottom: 0 }}>{reply.content}</Paragraph>}/>
 </List.Item>)}/>
 </Space>
 </Card>
 </div>);
};
export default DiscussionDetail;
