import { useState, useEffect } from 'react';
import {
  Card,
  List,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  message,
  Typography,
  Row,
  Col,
  Progress,
  Empty,
  Radio,
  Slider,
  Tabs,
} from 'antd';
import {
  BarChartOutlined,
  CheckCircleOutlined,
  StarOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { evaluationApi } from '../services/api';
import { TrainingEvaluation as TrainingEvaluationType } from '../types';
const { Title, Text, Paragraph } = Typography;
const { TabPane } = Tabs;
const { TextArea } = Input;
const TrainingEvaluationPage = () => {
 const { courseId } = useParams<{ courseId: string }>();
 const navigate = useNavigate();
 const [evaluations, setEvaluations] = useState<TrainingEvaluationType[]>([]);
 const [comparison, setComparison] = useState<any>(null);
 const [loading, setLoading] = useState(false);
 const [createModalVisible, setCreateModalVisible] = useState(false);
 const [form] = Form.useForm();
 const userStr = localStorage.getItem('user');
 const user = userStr ? JSON.parse(userStr) : null;
 useEffect(() => {
 fetchEvaluations();
 if (user?.id) {
 fetchComparison(user.id);
 }
 }, [courseId, user?.id]);
 const fetchEvaluations = async () => {
 if (!user?.id)
 return;
 setLoading(true);
 try {
 const response = await evaluationApi.getByUser(user.id);
 setEvaluations(response.data.data);
 }
 catch (error) {
 message.error('获取评估记录失败');
 }
 finally {
 setLoading(false);
 }
 };
 const fetchComparison = async (userId: string) => {
 try {
 const response = await evaluationApi.getPrePostComparison(userId, { courseId });
 setComparison(response.data.data);
 }
 catch (error) {
 console.error('获取对比数据失败');
 }
 };
 const handleCreateEvaluation = async (values: any) => {
 try {
 const dimensionScores = values.dimensions?.map((dim: string) => ({
 dimension: dim,
 score: values[`score_${dim}`] || 80,
 })) || [];
 await evaluationApi.create({
 course_id: courseId,
 user_id: user?.id,
 evaluator_id: user?.id,
 evaluation_type: values.evaluation_type,
 dimension_scores: dimensionScores,
 overall_score: dimensionScores.reduce((sum: number, d: any) => sum + d.score, 0) / (dimensionScores.length || 1),
 comments: values.comments,
 });
 message.success('提交评估成功');
 setCreateModalVisible(false);
 form.resetFields();
 fetchEvaluations();
 }
 catch (error) {
 message.error('提交评估失败');
 }
 };
 const defaultDimensions = ['专业技能', '沟通能力', '团队协作', '问题解决', '学习能力'];
 const getTypeTag = (type: string) => {
 switch (type) {
 case 'pre':
 return <Tag color="blue">培训前</Tag>;
 case 'post':
 return <Tag color="green">培训后</Tag>;
 case 'self':
 return <Tag color="purple">自评</Tag>;
 case 'manager':
 return <Tag color="orange">主管评</Tag>;
 default:
 return null;
 }
 };
 return (<div style={{ padding: '24px' }}>
 <Row justify="space-between" align="middle" style={{ marginBottom: '16px' }}>
 <Col>
 <Title level={4}>培训效果评估</Title>
 </Col>
 <Col>
 <Button type="primary" onClick={() => setCreateModalVisible(true)}>
 提交评估
 </Button>
 </Col>
 </Row>

 {comparison && comparison.dimensions && comparison.dimensions.length > 0 && (<Card title="培训前后对比" style={{ marginBottom: '16px' }}>
 <Row gutter={[16, 16]}>
 <Col xs={24} md={12}>
 <Card size="small" title="能力雷达图对比">
 <div style={{ textAlign: 'center', padding: '20px' }}>
 <BarChartOutlined style={{ fontSize: 48, color: '#1890ff' }} />
 <div style={{ marginTop: '8px' }}>
 <Text strong>整体提升：{comparison.overall_improvement?.toFixed(1) || 0} 分</Text>
 </div>
 </div>
 </Card>
 </Col>
 <Col xs={24} md={12}>
 <List dataSource={comparison.dimensions} size="small" renderItem={(dim: string, idx: number) => {
 const pre = comparison.pre_scores?.[idx] || 0;
 const post = comparison.post_scores?.[idx] || 0;
 const change = post - pre;
 return (<List.Item>
 <div style={{ width: '100%' }}>
 <Row justify="space-between" align="middle" style={{ marginBottom: '4px' }}>
 <Col>
 <Text strong>{dim}</Text>
 </Col>
 <Col>
 <Space>
 <Text type="secondary">培训前: {pre}</Text>
 <Text>→</Text>
 <Text type="success">培训后: {post}</Text>
 {change > 0 && (<Tag color="green" icon={<ThunderboltOutlined />}>
 +{change}
 </Tag>)}
 </Space>
 </Col>
 </Row>
 <Progress percent={post} showInfo={false} strokeColor={{ '0%': '#108ee9', '100%': '#87d068' }}/>
 </div>
 </List.Item>);
 }}/>
 </Col>
 </Row>
 </Card>)}

 <Card>
 <Tabs defaultActiveKey="all">
 <TabPane tab="全部评估" key="all">
 {evaluations.length === 0 && !loading ? (<Empty description="暂无评估记录"/>) : (<List dataSource={evaluations} loading={loading} renderItem={(item) => (<List.Item>
 <List.Item.Meta avatar={<CheckCircleOutlined style={{ fontSize: 24, color: '#52c41a' }}/>} title={<Space>
 {getTypeTag(item.evaluation_type)}
 <Text strong>总体得分：{item.overall_score?.toFixed(1) || 0} 分</Text>
 </Space>} description={<Space direction="vertical" size="small" style={{ width: '100%' }}>
 <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
 {item.dimension_scores?.map((dim: any, idx: number) => (<Tag key={idx} style={{ marginBottom: '4px' }}>
 {dim.dimension}: {dim.score}分
 </Tag>))}
 </div>
 {item.comments && (<Paragraph ellipsis={{ rows: 2 }} style={{ marginBottom: 0 }}>
 <Text type="secondary">备注：{item.comments}</Text>
 </Paragraph>)}
 <Text type="secondary" style={{ fontSize: 12 }}>
 评估时间：{new Date(item.created_at).toLocaleString()}
 </Text>
 </Space>}/>
 </List.Item>)}/>)}
 </TabPane>
 <TabPane tab="培训前" key="pre">
 <List dataSource={evaluations.filter(e => e.evaluation_type === 'pre')} renderItem={(item) => (<List.Item>
 <List.Item.Meta title={<Space>
 <Tag color="blue">培训前</Tag>
 <Text strong>得分：{item.overall_score?.toFixed(1) || 0} 分</Text>
 </Space>}/>
 </List.Item>)}/>
 </TabPane>
 <TabPane tab="培训后" key="post">
 <List dataSource={evaluations.filter(e => e.evaluation_type === 'post')} renderItem={(item) => (<List.Item>
 <List.Item.Meta title={<Space>
 <Tag color="green">培训后</Tag>
 <Text strong>得分：{item.overall_score?.toFixed(1) || 0} 分</Text>
 </Space>}/>
 </List.Item>)}/>
 </TabPane>
 </Tabs>
 </Card>

 <Modal title="提交培训评估" open={createModalVisible} onCancel={() => setCreateModalVisible(false)} onOk={() => form.submit()} width={700}>
 <Form form={form} layout="vertical" onFinish={handleCreateEvaluation}>
 <Form.Item name="evaluation_type" label="评估类型" rules={[{ required: true, message: '请选择评估类型' }]} initialValue="self">
 <Radio.Group>
 <Radio value="pre">培训前自评</Radio>
 <Radio value="post">培训后自评</Radio>
 <Radio value="self">定期自评</Radio>
 {user?.role === 'admin' && <Radio value="manager">主管评价</Radio>}
 </Radio.Group>
 </Form.Item>

 <Form.Item name="dimensions" label="评估维度" initialValue={defaultDimensions}>
 <Select mode="tags" placeholder="选择或添加评估维度">
 {defaultDimensions.map(dim => (<Select.Option key={dim} value={dim}>{dim}</Select.Option>))}
 </Select>
 </Form.Item>

 <div style={{ marginBottom: '16px' }}>
 <Text strong>请为以下维度打分（1-100分）：</Text>
 </div>

 {form.getFieldValue('dimensions')?.map((dim: string, idx: number) => (<Form.Item key={dim} name={`score_${dim}`} label={dim} initialValue={80} rules={[{ required: true, message: `请为${dim}打分` }]}>
 <Slider min={0} max={100} marks={{ 0: '0', 25: '25', 50: '50', 75: '75', 100: '100' }}/>
 </Form.Item>))}

 <Form.Item name="comments" label="评语建议">
 <TextArea rows={4} placeholder="请输入您的评语和建议"/>
 </Form.Item>
 </Form>
 </Modal>
 </div>);
};
export default TrainingEvaluationPage;
