import { useState } from 'react';
import { TabBar } from 'antd-mobile';
import {
  AppOutline,
  VideoOutline,
  FileTextOutline,
  UserOutline,
} from 'antd-mobile-icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';

const Home = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const tabs = [
    {
      key: '/courses',
      title: '课程',
      icon: <AppOutline />,
    },
    {
      key: '/learning',
      title: '学习',
      icon: <VideoOutline />,
    },
    {
      key: '/assignments',
      title: '作业',
      icon: <FileTextOutline />,
    },
    {
      key: '/user',
      title: '我的',
      icon: <UserOutline />,
    },
  ];

  const handleTabChange = (key: string) => {
    navigate(key);
  };

  return (
    <div style={{
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: '#f5f5f5',
    }}>
      <div style={{ flex: 1, overflow: 'auto', paddingBottom: '50px' }}>
        <Outlet />
      </div>
      <div style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        background: '#fff',
        borderTop: '1px solid #eee',
        zIndex: 100,
      }}>
        <TabBar
          activeKey={location.pathname}
          onChange={handleTabChange}
          safeArea
        >
          {tabs.map(item => (
            <TabBar.Item
              key={item.key}
              icon={item.icon}
              title={item.title}
            />
          ))}
        </TabBar>
      </div>
    </div>
  );
};

export default Home;
