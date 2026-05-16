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
  Steps,
} from 'antd';
import {
  TrophyOutlined,
  RiseOutlined,
  PlusOutlined,
  BarChartOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { skillApi } from '../services/api';
import { SkillMatrix as SkillMatrixType } from '../types';
const { Title, Text, Paragraph } = Typography;
const { Step } = Steps;
const SkillMatrixPage = () => {
 const navigate = useNavigate();
 const [matrices, setMatrices] = useState<SkillMatrixType[]>([]);
 const [loading, setLoading] = useState(false);
 const [createModalVisible, setCreateModalVisible] = useState(false);
 const [form] = Form.useForm();
 const userStr = localStorage.getItem('user');
 const user = userStr ? JSON.parse(userStr) : null;
 useEffect(() => {
 fetchMatrices();
 }, []);
 const fetchMatrices = async () => {
 setLoading(true);
 try {
 const response = await skillApi.getAllMatrices();
 setMatrices(response.data.data);
 }
 catch (error) {
 message.error('获取技能矩阵失败');
 }
 finally {
 setLoading(false);
 }
 };
 const handleCreateMatrix = async (values: any) => {
 try {
 const skillDimensions = values.skill_dimensions?.split(',').map((name: string, idx: number) => ({
 name: name.trim(),
 required_score: 80,
 weight: 100 / values.skill_dimensions.split(',').length,
 })) || [];
 await skillApi.createMatrix({
 job_title: values.job_title,
 department: values.department,
 description: values.description,
 skill_dimensions: skillDimensions,
 });
 message.success('创建技能矩阵成功');
 setCreateModalVisible(false);
 form.resetFields();
 fetchMatrices();
 }
 catch (error) {
 message.error('创建技能矩阵失败');
 }
 };
 const getSkillLevel = (score: number) => {
 if (score >= 90)
 return { text: '专家', color: '#f50' };
 if (score >= 75)
 return { text: '高级', color: '#faad14' };
 if (score >= 60)
 return { text: '中级', color: '#1890ff' };
 return { text: '初级', color: '#52c41a' };
 };
 return (<div style={{ padding: '24px' }}>
 <Row justify="space-between" align="middle" style={{ marginBottom: '16px' }}>
 <Col>
 <Title level={4}>岗位技能图谱</Title>
 </Col>
 <Col>
 {user?.role === 'admin' && (<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModalVisible(true)}>
 创建技能矩阵
 </Button>)}
 </Col>
 </Row>

 {matrices.length === 0 && !loading ? (<Empty description="暂无技能矩阵"/>) : (<Row gutter={[16, 16]}>
 {matrices.map((matrix) => (<Col xs={24} md={12} lg={8} key={matrix.id}>
 <Card hoverable onClick={() => navigate(`/skills/${matrix.id}`)}>
 <div style={{ marginBottom: '16px' }}>
 <Title level={5} style={{ marginBottom: '8px' }}>
 <TrophyOutlined style={{ marginRight: '8px', color: '#faad14' }} />
 {matrix.job_title}
 </Title>
 {matrix.department && (<Tag color="blue">{matrix.department}</Tag>)}
 </div>

 <Paragraph ellipsis={{ rows: 2 }} style={{ marginBottom: '16px' }}>
 {matrix.description || '暂无描述'}
 </Paragraph>

 <div style={{ marginBottom: '16px' }}>
 <Text strong style={{ display: 'block', marginBottom: '8px' }}>
 技能维度：{matrix.skill_dimensions?.length || 0} 项
 </Text>
 <Space wrap>
 {matrix.skill_dimensions?.slice(0, 4).map((skill: any, idx: number) => (<Tag key={idx} color="processing">{skill.name}</Tag>))}
 {matrix.skill_dimensions && matrix.skill_dimensions.length > 4 && (<Tag>+{matrix.skill_dimensions.length - 4}</Tag>)}
 </Space>
 </div>

 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '16px', borderTop: '1px solid #f0f0f0' }}>
 <Text type="secondary" style={{ fontSize: 12 }}>
 创建于：{new Date(matrix.created_at).toLocaleDateString()}
 </Text>
 <Button type="link" size="small">查看详情</Button>
 </div>
 </Card>
 </Col>))}
 </Row>)}

 <Modal title="创建技能矩阵" open={createModalVisible} onCancel={() => setCreateModalVisible(false)} onOk={() => form.submit()} width={700}>
 <Form form={form} layout="vertical" onFinish={handleCreateMatrix}>
 <Form.Item name="job_title" label="岗位名称" rules={[{ required: true, message: '请输入岗位名称' }]}>
 <Input placeholder="请输入岗位名称，如：Java开发工程师"/>
 </Form.Item>
 <Form.Item name="department" label="所属部门">
 <Input placeholder="请输入所属部门"/>
 </Form.Item>
 <Form.Item name="description" label="岗位描述">
 <Input.TextArea rows={3} placeholder="请输入岗位描述"/>
 </Form.Item>
 <Form.Item name="skill_dimensions" label="技能维度" rules={[{ required: true, message: '请输入技能维度' }]}>
 <Input.TextArea rows={3} placeholder="多个技能用逗号分隔，如：Java基础,Spring框架,数据库设计,前端基础"/>
 </Form.Item>
 </Form>
 </Modal>
 </div>);
};
export default SkillMatrixPage;
