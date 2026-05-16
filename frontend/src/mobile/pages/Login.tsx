import { useState } from 'react';
import {
  Form,
  Input,
  Button,
  Card,
  Toast,
} from 'antd-mobile';
import { UserOutline, LockOutline } from 'antd-mobile-icons';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../../services/api';

interface LoginProps {
  onLogin: () => void;
}

const Login = ({ onLogin }: LoginProps) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const handleLogin = async (values: { username: string; password: string }) => {
    setLoading(true);
    try {
      const response = await authApi.login(values);
      localStorage.setItem('token', response.data.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.data.user));
      Toast.show({
        icon: 'success',
        content: '登录成功',
      });
      onLogin();
      navigate('/learning');
    } catch (error) {
      Toast.show({
        icon: 'fail',
        content: '登录失败，请检查用户名和密码',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px',
    }}>
      <Card
        style={{
          width: '100%',
          maxWidth: '400px',
          borderRadius: '12px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
          <h2 style={{ margin: 0, color: '#333', fontSize: '24px' }}>
            企业培训管理系统
          </h2>
          <p style={{ color: '#666', marginTop: '8px' }}>
            移动端学习平台
          </p>
        </div>

        <Form
          form={form}
          onFinish={handleLogin}
          layout="vertical"
          footer={
            <Button
              block
              type="submit"
              color="primary"
              size="large"
              loading={loading}
              style={{ marginTop: '20px' }}
            >
              登录
            </Button>
          }
        >
          <Form.Item
            name="username"
            label="用户名"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input
              placeholder="请输入用户名"
              clearable
              prefix={<UserOutline style={{ color: '#999' }} />}
            />
          </Form.Item>

          <Form.Item
            name="password"
            label="密码"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input
              placeholder="请输入密码"
              type="password"
              clearable
              prefix={<LockOutline style={{ color: '#999' }} />}
            />
          </Form.Item>
        </Form>

        <div style={{ textAlign: 'center', marginTop: '20px', color: '#999', fontSize: '12px' }}>
          测试账号: admin / admin123
        </div>
      </Card>
    </div>
  );
};

export default Login;
