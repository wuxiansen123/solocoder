import { useState, useEffect } from 'react';
import {
  List,
  Card,
  ProgressBar,
  Tag,
  Empty,
  PullToRefresh,
} from 'antd-mobile';
import { useNavigate } from 'react-router-dom';
import { learningApi } from '../../services/api';

const LearningCenter = () => {
  const navigate = useNavigate();
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchEnrollments = async () => {
    setLoading(true);
    try {
      const response = await learningApi.getEnrollments();
      setEnrollments(response.data.data || []);
    } catch (error) {
      console.error('获取学习记录失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnrollments();
  }, []);

  return (
    <div>
      <div style={{ padding: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 'bold' }}>
          我的学习
        </h2>
      </div>

      <PullToRefresh
        onRefresh={async () => {
          await fetchEnrollments();
        }}
      >
        {enrollments.length === 0 && !loading ? (
          <Empty description="暂无学习中的课程" style={{ marginTop: '100px' }} />
        ) : (
          <List style={{ background: 'transparent', padding: '0 12px' }}>
            {enrollments.map((enrollment) => (
              <List.Item
                key={enrollment.id}
                onClick={() => navigate(`/course/${enrollment.course_id}`)}
                style={{
                  marginBottom: '12px',
                  background: '#fff',
                  borderRadius: '8px',
                }}
              >
                <div style={{ padding: '12px' }}>
                  <div style={{
                    fontWeight: 'bold',
                    fontSize: '15px',
                    color: '#333',
                    marginBottom: '8px',
                  }}>
                    {enrollment.course?.title || '未知课程'}
                  </div>
                  <div style={{ marginBottom: '8px' }}>
                    <ProgressBar
                      percent={Math.min(enrollment.progress || 0, 100)}
                      style={{ '--fill-color': '#1677ff' }}
                    />
                  </div>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}>
                    <Tag color="primary" round>
                      学习中
                    </Tag>
                    <span style={{ color: '#666', fontSize: '12px' }}>
                      进度: {enrollment.progress || 0}%
                    </span>
                  </div>
                </div>
              </List.Item>
            ))}
          </List>
        )}
      </PullToRefresh>
    </div>
  );
};

export default LearningCenter;
