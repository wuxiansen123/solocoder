import React, { useState } from 'react';
import { Layout as AntLayout, Menu, theme } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  DashboardOutlined,
  DatabaseOutlined,
  SyncOutlined,
  AlertOutlined,
  BugOutlined,
  CheckCircleOutlined,
  SafetyOutlined,
} from '@ant-design/icons';

const { Header, Content, Sider } = AntLayout;

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  const menuItems = [
    {
      key: '/',
      icon: <DashboardOutlined />,
      label: '监控仪表盘',
    },
    {
      key: '/data-sources',
      icon: <DatabaseOutlined />,
      label: '数据源管理',
    },
    {
      key: '/sync-tasks',
      icon: <SyncOutlined />,
      label: '同步任务',
      children: [
        {
          key: '/sync-tasks',
          label: '任务列表',
        },
        {
          key: 'consistency',
          icon: <CheckCircleOutlined />,
          label: '数据一致性',
          disabled: true,
        },
        {
          key: 'sla',
          icon: <SafetyOutlined />,
          label: 'SLA管理',
          disabled: true,
        },
      ],
    },
    {
      key: '/alert-rules',
      icon: <AlertOutlined />,
      label: '告警规则',
    },
    {
      key: '/dead-letter',
      icon: <BugOutlined />,
      label: '死信队列',
    },
  ];

  return (
    <AntLayout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: collapsed ? 16 : 20, fontWeight: 'bold' }}>
          {collapsed ? '同步' : '数据同步平台'}
        </div>
        <Menu
          theme="dark"
          selectedKeys={[location.pathname]}
          mode="inline"
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <AntLayout>
        <Header style={{ padding: 0, background: colorBgContainer }} />
        <Content style={{ margin: '24px 16px', padding: 24, minHeight: 280, background: colorBgContainer, borderRadius: borderRadiusLG }}>
          {children}
        </Content>
      </AntLayout>
    </AntLayout>
  );
};

export default Layout;
