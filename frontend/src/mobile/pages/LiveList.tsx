import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  List,
  Card,
  Tag,
  Button,
  Empty,
  Dialog,
  PullToRefresh,
} from 'antd-mobile';
import {
  VideoOutline,
  ClockOutline,
} from 'antd-mobile-icons';
import { liveApi } from '../../services/api';

const LiveList = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSessions = async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const response = await liveApi.getSessions(courseId);
      setSessions(response.data.data || []);
    } catch (error) {
      console.error('获取直播列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [courseId]);

  const handleJoinLive = (session: any) => {
    Dialog.show({
      title: '进入直播',
      content: `确定要进入直播"${session.title}"吗？`,
      closeOnAction: true,
      actions: [
        [
          { key: 'cancel', text: '取消' },
          {
            key: 'join',
            text: '进入',
            color: 'primary',
            onClick: () => {
              window.open(session.stream_url || '#', '_blank');
            },
          },
        ],
      ],
    });
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'upcoming':
        return '即将开始';
      case 'live':
        return '直播中';
      case 'ended':
        return '已结束';
      default:
        return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'live':
        return 'danger';
      case 'upcoming':
        return 'primary';
      case 'ended':
        return 'default';
      default:
        return 'default';
    }
  };

  return (
    <div>
      <div style={{ padding: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>
          直播课程
        </h2>
      </div>

      <PullToRefresh
        onRefresh={async () => {
          await fetchSessions();
        }}
      >
        {sessions.length === 0 && !loading ? (
          <Empty description="暂无直播课程" style={{ marginTop: '100px' }} />
        ) : (
          <List style={{ background: 'transparent', padding: '0 12px' }}>
            {sessions.map((session) => (
              <List.Item
                key={session.id}
                style={{
                  marginBottom: '12px',
                  background: '#fff',
                  borderRadius: '8px',
                }}
              >
                <div style={{ padding: '12px' }}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    marginBottom: '8px',
                  }}>
                    <div style={{ flex: 1 }}>
                      <div style={{
                        fontWeight: 'bold',
                        fontSize: '15px',
                        color: '#333',
                        marginBottom: '4px',
                      }}>
                        {session.title}
                      </div>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        color: '#666',
                        fontSize: '12px',
                      }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <ClockOutline />
                          {new Date(session.start_time).toLocaleString('zh-CN')}
                        </span>
                        <span>
                          时长: {session.duration_minutes}分钟
                        </span>
                      </div>
                    </div>
                    <Tag color={getStatusColor(session.status)} round size="small">
                      {getStatusText(session.status)}
                    </Tag>
                  </div>

                  {session.description && (
                    <div style={{
                      color: '#666',
                      fontSize: '13px',
                      marginBottom: '12px',
                    }}>
                      {session.description}
                    </div>
                  )}

                  {session.status === 'live' && (
                    <Button
                      block
                      color="danger"
                      size="small"
                      onClick={() => handleJoinLive(session)}
                      icon={<VideoOutline />}
                    >
                      进入直播
                    </Button>
                  )}

                  {session.status === 'upcoming' && (
                    <Button
                      block
                      color="primary"
                      size="small"
                      disabled
                    >
                      即将开始
                    </Button>
                  )}

                  {session.status === 'ended' && session.recorded_url && (
                    <Button
                      block
                      color="default"
                      size="small"
                      onClick={() => window.open(session.recorded_url, '_blank')}
                    >
                      查看回放
                    </Button>
                  )}
                </div>
              </List.Item>
            ))}
          </List>
        )}
      </PullToRefresh>
    </div>
  );
};

export default LiveList;
