import { useState } from 'react';
import {
  List,
  Button,
  Dialog,
  Card,
  Avatar,
} from 'antd-mobile';
import {
  UserOutline,
  SettingOutline,
  BellOutline,
  FileTextOutline,
  StarOutline,
  LogoutOutline,
} from 'antd-mobile-icons';
import { useNavigate } from 'react-router-dom';

const UserCenter = () => {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const handleLogout = () => {
    Dialog.show({
      title: '确认退出',
      content: '确定要退出登录吗？',
      closeOnAction: true,
      actions: [
        [
          {
            key: 'cancel',
            text: '取消',
          },
          {
            key: 'confirm',
            text: '确定',
            color: 'danger',
            onClick: () => {
              localStorage.removeItem('token');
              localStorage.removeItem('user');
              navigate('/login');
            },
          },
        ],
      ],
    });
  };

  const menuItems = [
    {
      icon: <FileTextOutline />,
      title: '我的证书',
      onClick: () => {},
    },
    {
      icon: <StarOutline />,
      title: '我的收藏',
      onClick: () => {},
    },
    {
      icon: <BellOutline />,
      title: '消息通知',
      onClick: () => {},
    },
    {
      icon: <SettingOutline />,
      title: '系统设置',
      onClick: () => {},
    },
  ];

  return (
    <div>
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        padding: '30px 20px',
        color: '#fff',
      }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <Avatar style={{ '--size': '60px', marginRight: '16px' }}>
            <UserOutline fontSize={30} />
          </Avatar>
          <div>
            <h2 style={{ margin: 0, fontSize: '20px' }}>
              {user?.username || '用户'}
            </h2>
            <p style={{ margin: '4px 0 0 0', opacity: 0.8, fontSize: '14px' }}>
              {user?.email || ''}
            </p>
          </div>
        </div>
      </div>

      <div style={{ padding: '16px' }}>
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
            <div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1677ff' }}>
                12
              </div>
              <div style={{ color: '#666', fontSize: '12px', marginTop: '4px' }}>
                已学课程
              </div>
            </div>
            <div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#52c41a' }}>
                8
              </div>
              <div style={{ color: '#666', fontSize: '12px', marginTop: '4px' }}>
                获得证书
              </div>
            </div>
            <div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#faad14' }}>
                85
              </div>
              <div style={{ color: '#666', fontSize: '12px', marginTop: '4px' }}>
                学习时长
              </div>
            </div>
          </div>
        </Card>
      </div>

      <List>
        {menuItems.map((item, index) => (
          <List.Item
            key={index}
            prefix={item.icon}
            onClick={item.onClick}
            arrow
          >
            {item.title}
          </List.Item>
        ))}
      </List>

      <div style={{ padding: '16px', marginTop: '20px' }}>
        <Button
          block
          color="danger"
          onClick={handleLogout}
          icon={<LogoutOutline />}
        >
          退出登录
        </Button>
      </div>
    </div>
  );
};

export default UserCenter;
