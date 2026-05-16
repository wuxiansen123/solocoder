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
  Progress,
  Empty,
} from 'antd';
import {
  FileTextOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  PlusOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { assignmentApi } from '../services/api';
import { Assignment, AssignmentSubmission } from '../types';
const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;
const { RangePicker } = DatePicker;
const Assignments = () => {
 const { courseId } = useParams<{ courseId: string }>();
 const navigate = useNavigate();
 const [assignments, setAssignments] = useState<Assignment[]>([]);
 const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
 const [loading, setLoading] = useState(false);
 const [createModalVisible, setCreateModalVisible] = useState(false);
 const [submitModalVisible, setSubmitModalVisible] = useState(false);
 const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
 const [form] = Form.useForm();
 const [submitForm] = Form.useForm();
 const userStr = localStorage.getItem('user');
 const user = userStr ? JSON.parse(userStr) : null;
 useEffect(() => {
 if (courseId) {
 fetchAssignments();
 fetchMySubmissions();
 }
 }, [courseId]);
 const fetchAssignments = async () => {
 if (!courseId)
 return;
 setLoading(true);
 try {
 const response = await assignmentApi.getByCourse(courseId);
 setAssignments(response.data.data);
 }
 catch (error) {
 message.error('获取作业列表失败');
 }
 finally {
 setLoading(false);
 }
 };
 const fetchMySubmissions = async () => {
 if (!courseId)
 return;
 try {
 const response = await assignmentApi.getMySubmissions({ courseId });
 setSubmissions(response.data.data);
 }
 catch (error) {
 console.error('获取提交记录失败');
 }
 };
 const handleCreateAssignment = async (values: any) => {
 try {
 await assignmentApi.create({
 course_id: courseId!,
 title: values.title,
 description: values.description,
 type: values.type,
 deadline: values.deadline?.toISOString(),
 max_score: values.max_score || 100,
 weight_percentage: values.weight_percentage || 30,
 allow_late_submission: values.allow_late_submission ?? true,
 late_penalty_percentage: values.late_penalty_percentage || 10,
 enable_plagiarism_check: values.enable_plagiarism_check ?? true,
 });
 message.success('创建作业成功');
 setCreateModalVisible(false);
 form.resetFields();
 fetchAssignments();
 }
 catch (error) {
 message.error('创建作业失败');
 }
 };
 const handleSubmitAssignment = async (values: any) => {
 if (!selectedAssignment)
 return;
 try {
 await assignmentApi.submit({
 assignment_id: selectedAssignment.id,
 content: values.content,
 attachment_urls: values.attachment_urls?.split(',').map((url: string) => url.trim()).filter(Boolean),
 });
 message.success('提交成功');
 setSubmitModalVisible(false);
 submitForm.resetFields();
 fetchMySubmissions();
 }
 catch (error) {
 message.error('提交失败');
 }
 };
 const getSubmissionStatus = (assignmentId: string) => {
 return submissions.find((s) => s.assignment_id === assignmentId);
 };
 const getStatusTag = (assignment: Assignment) => {
 const submission = getSubmissionStatus(assignment.id);
 const now = new Date();
 const isOverdue = assignment.deadline && new Date(assignment.deadline) < now;
 if (submission) {
 if (submission.status === 'graded') {
 return <Tag color="success">已批改</Tag>;
 }
 return <Tag color="processing">已提交</Tag>;
 }
 if (isOverdue) {
 return <Tag color="error">已逾期</Tag>;
 }
 return <Tag color="blue">待提交</Tag>;
 };
 return (<div style={{ padding: '24px' }}>
 <Card>
 <Row justify="space-between" align="middle" style={{ marginBottom: '16px' }}>
 <Col>
 <Title level={4}>课程作业</Title>
 </Col>
 <Col>
 {user?.role === 'admin' && (<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModalVisible(true)}>
 发布作业
 </Button>)}
 </Col>
 </Row>

 {assignments.length === 0 && !loading ? (<Empty description="暂无作业"/>) : (<List dataSource={assignments} loading={loading} renderItem={(item) => {
 const submission = getSubmissionStatus(item.id);
 return (<List.Item actions={[<Button key="submit" type="primary" onClick={() => { setSelectedAssignment(item); setSubmitModalVisible(true); }} disabled={submission?.status === 'graded'}>
 {submission ? '查看/重交' : '提交作业'}
 </Button>]}>
 <List.Item.Meta avatar={<Avatar icon={<FileTextOutlined />} style={{ backgroundColor: '#1890ff' }}/>} title={<Space>
 <span style={{ fontWeight: 500 }}>{item.title}</span>
 {getStatusTag(item)}
 <Tag color={item.type === 'code' ? 'purple' : item.type === 'case' ? 'orange' : 'blue'}>
 {item.type === 'document' ? '文档作业' : item.type === 'code' ? '编程作业' : '案例分析'}
 </Tag>
 </Space>} description={<Space direction="vertical" size="small" style={{ width: '100%' }}>
 <Paragraph ellipsis={{ rows: 2 }} style={{ marginBottom: 0 }}>
 {item.description}
 </Paragraph>
 <Space wrap>
 {item.deadline && (<Text type="secondary" style={{ fontSize: 12 }}>
 <ClockCircleOutlined /> 截止时间：{new Date(item.deadline).toLocaleString()}
 </Text>)}
 <Text type="secondary" style={{ fontSize: 12 }}>
 满分：{item.max_score} 分
 </Text>
 <Text type="secondary" style={{ fontSize: 12 }}>
 权重：{item.weight_percentage}%
 </Text>
 </Space>
 {submission && (<div>
 <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
 <Text type="secondary" style={{ fontSize: 12 }}>
 <CheckCircleOutlined /> 提交时间：{new Date(submission.submission_time).toLocaleString()}
 </Text>
 {submission.is_late && <Tag color="warning" size="small">逾期提交</Tag>}
 </div>
 {submission.score !== undefined && (<div style={{ marginTop: '8px' }}>
 <Text strong>得分：{submission.score}/{item.max_score}</Text>
 <Progress percent={(submission.score / item.max_score) * 100} size="small" style={{ width: '200px', marginLeft: '8px' }} status={submission.score >= item.max_score * 0.6 ? 'success' : 'exception'}/>
 </div>)}
 {submission.feedback && (<Text type="secondary" style={{ fontSize: 12 }}>
 评语：{submission.feedback}
 </Text>)}
 {submission.plagiarism_detected && (<Tag color="red" size="small">
 疑似抄袭，相似度：{submission.plagiarism_similarity_score}%
 </Tag>)}
 </div>)}
 </Space>}/>
 </List.Item>);
 }}/>)}
 </Card>

 <Modal title="发布作业" open={createModalVisible} onCancel={() => setCreateModalVisible(false)} onOk={() => form.submit()} width={700}>
 <Form form={form} layout="vertical" onFinish={handleCreateAssignment}>
 <Form.Item name="title" label="作业标题" rules={[{ required: true, message: '请输入作业标题' }]}>
 <Input placeholder="请输入作业标题"/>
 </Form.Item>
 <Form.Item name="description" label="作业描述" rules={[{ required: true, message: '请输入作业描述' }]}>
 <TextArea rows={4} placeholder="请详细描述作业要求"/>
 </Form.Item>
 <Form.Item name="type" label="作业类型" rules={[{ required: true, message: '请选择作业类型' }]}>
 <Select placeholder="请选择作业类型">
 <Select.Option value="document">文档作业</Select.Option>
 <Select.Option value="code">编程作业</Select.Option>
 <Select.Option value="case">案例分析</Select.Option>
 </Select>
 </Form.Item>
 <Row gutter={16}>
 <Col span={12}>
 <Form.Item name="deadline" label="截止时间">
 <DatePicker showTime style={{ width: '100%' }} placeholder="选择截止时间"/>
 </Form.Item>
 </Col>
 <Col span={12}>
 <Form.Item name="max_score" label="满分" initialValue={100}>
 <Input type="number" placeholder="满分"/>
 </Form.Item>
 </Col>
 </Row>
 <Row gutter={16}>
 <Col span={12}>
 <Form.Item name="weight_percentage" label="权重占比(%)" initialValue={30}>
 <Input type="number" placeholder="权重占比"/>
 </Form.Item>
 </Col>
 <Col span={12}>
 <Form.Item name="late_penalty_percentage" label="逾期扣分(%)" initialValue={10}>
 <Input type="number" placeholder="逾期扣分比例"/>
 </Form.Item>
 </Col>
 </Row>
 <Form.Item name="allow_late_submission" label="允许逾期提交" initialValue={true} valuePropName="checked">
 <Select>
 <Select.Option value={true}>是</Select.Option>
 <Select.Option value={false}>否</Select.Option>
 </Select>
 </Form.Item>
 <Form.Item name="enable_plagiarism_check" label="开启抄袭检测" initialValue={true} valuePropName="checked">
 <Select>
 <Select.Option value={true}>是</Select.Option>
 <Select.Option value={false}>否</Select.Option>
 </Select>
 </Form.Item>
 </Form>
 </Modal>

 <Modal title="提交作业" open={submitModalVisible} onCancel={() => setSubmitModalVisible(false)} onOk={() => submitForm.submit()} width={700}>
 {selectedAssignment && (<div style={{ marginBottom: '16px' }}>
 <Title level={5}>{selectedAssignment.title}</Title>
 <Paragraph>{selectedAssignment.description}</Paragraph>
 {selectedAssignment.deadline && (<Text type="warning">
 截止时间：{new Date(selectedAssignment.deadline).toLocaleString()}
 </Text>)}
 </div>)}
 <Form form={submitForm} layout="vertical" onFinish={handleSubmitAssignment}>
 <Form.Item name="content" label="作业内容" rules={[{ required: true, message: '请输入作业内容' }]}>
 <TextArea rows={8} placeholder="请输入作业内容"/>
 </Form.Item>
 <Form.Item name="attachment_urls" label="附件链接">
 <TextArea rows={2} placeholder="多个附件链接用逗号分隔"/>
 </Form.Item>
 </Form>
 </Modal>
 </div>);
};
export default Assignments;
