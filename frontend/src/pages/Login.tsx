import { useState } from 'react';
import { Form, Input, Button, Card, message, Tabs } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../services/api';
import { LoginRequest } from '../types';

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('login');
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [registerForm] = Form.useForm();

  const handleLogin = async (values: LoginRequest) => {
    setLoading(true);
    authApi.login(values)
      .then((response) => {
      if (response.data.code === 0) {
        localStorage.setItem('token', response.data.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.data.user));
        message.success('登录成功');
        navigate('/dashboard');
      } else {
        message.error(response.data.message || '登录失败');
      }
    })
      .catch((error) => {
      message.error(error.response?.data?.message || '登录失败');
    })
      .finally(() => {
      setLoading(false);
    });
  };

  const handleRegister = async (values: any) => {
    setLoading(true);
    authApi.register(values)
      .then((response) => {
      if (response.data.code === 0) {
        message.success('注册成功，请登录');
        setActiveTab('login');
        form.setFieldsValue({ username: values.username, password: '' });
      } else {
        message.error(response.data.message || '注册失败');
      }
    })
      .catch((error) => {
      message.error(error.response?.data?.message || '注册失败');
    })
      .finally(() => {
      setLoading(false);
    });
  };

  const tabItems = [
    {
      key: 'login',
      label: '登录',
      children: (
        <Form
        form={form}
        name="login"
        onFinish={handleLogin}
        autoComplete="off"
        size="large"
      >
        <Form.Item
          name="username"
          rules={[{ required: true, message: '请输入用户名' }]}
        >
          <Input
            prefix={<UserOutlined />}
            placeholder="用户名"
          />
        </Form.Item>

        <Form.Item
          name="password"
          rules={[{ required: true, message: '请输入密码' }]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="密码"
          />
        </Form.Item>

        <Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} block>
            登录
          </Button>
        </Form.Item>
      </Form>
      ),
    },
    {
      key: 'register',
      label: '注册',
      children: (
        <Form
        form={registerForm}
        name="register"
        onFinish={handleRegister}
        autoComplete="off"
        size="large"
      >
        <Form.Item
          name="username"
          rules={[{ required: true, message: '请输入用户名' }]}
        >
          <Input
            prefix={<UserOutlined />}
            placeholder="用户名"
          />
        </Form.Item>

        <Form.Item
          name="name"
          rules={[{ required: true, message: '请输入姓名' }]}
        >
          <Input
            prefix={<UserOutlined />}
            placeholder="姓名"
          />
        </Form.Item>

        <Form.Item
          name="email"
          rules={[
          { required: true, message: '请输入邮箱' },
          { type: 'email', message: '请输入有效的邮箱地址' },
        ]}
        >
          <Input
            prefix={<MailOutlined />}
            placeholder="邮箱"
          />
        </Form.Item>

        <Form.Item
          name="password"
          rules={[
          { required: true, message: '请输入密码' },
          { min: 6, message: '密码至少6位' },
        ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="密码"
          />
        </Form.Item>

        <Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} block>
            注册
          </Button>
        </Form.Item>
      </Form>
      ),
    },
  ];

  return (
    <div className="login-container">
      <Card className="login-card">
        <h1 className="login-title">企业培训管理系统</h1>
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} centered />
      </Card>
    </div>
  );
}
