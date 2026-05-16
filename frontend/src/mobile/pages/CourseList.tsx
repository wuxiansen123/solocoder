import { useState, useEffect } from 'react';
import {
  List,
  SearchBar,
  PullToRefresh,
  Card,
  Tag,
  Empty,
} from 'antd-mobile';
import { useNavigate } from 'react-router-dom';
import { courseApi } from '../../services/api';
import { Course } from '../../types';

const CourseList = () => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  const fetchCourses = async () => {
    setLoading(true);
    try {
      const response = await courseApi.getAll({
        keyword: searchValue,
        page: 1,
        pageSize: 20,
      });
      setCourses(response.data.data.list || []);
    } catch (error) {
      console.error('获取课程列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, [searchValue]);

  const getTypeText = (type: string) => {
    switch (type) {
      case 'online':
        return '线上';
      case 'offline':
        return '线下';
      case 'live':
        return '直播';
      default:
        return type;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'online':
        return 'primary';
      case 'offline':
        return 'success';
      case 'live':
        return 'danger';
      default:
        return 'default';
    }
  };

  return (
    <div>
      <div style={{
        position: 'sticky',
        top: 0,
        zIndex: 10,
        background: '#f5f5f5',
        padding: '12px',
      }}>
        <SearchBar
          placeholder="搜索课程"
          value={searchValue}
          onChange={setSearchValue}
        />
      </div>

      <PullToRefresh
        onRefresh={async () => {
          await fetchCourses();
        }}
      >
        {courses.length === 0 && !loading ? (
          <Empty description="暂无课程" style={{ marginTop: '100px' }} />
        ) : (
          <List style={{ background: 'transparent' }}>
            {courses.map((course) => (
              <List.Item
                key={course.id}
                onClick={() => navigate(`/course/${course.id}`)}
                style={{
                  marginBottom: '12px',
                  background: '#fff',
                  borderRadius: '8px',
                }}
              >
                <div style={{ display: 'flex', padding: '12px' }}>
                  <div style={{
                    width: '80px',
                    height: '60px',
                    borderRadius: '6px',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: '12px',
                    flexShrink: 0,
                  }}>
                    <span style={{ color: '#fff', fontSize: '20px' }}>📚</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      fontWeight: 'bold',
                      fontSize: '15px',
                      color: '#333',
                      marginBottom: '6px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {course.title}
                    </div>
                    <div style={{
                      fontSize: '12px',
                      color: '#666',
                      marginBottom: '6px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {course.description || '暂无描述'}
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <Tag color={getTypeColor(course.type)} round>
                        {getTypeText(course.type)}
                      </Tag>
                      <Tag color="default" round>
                        {course.duration_minutes}分钟
                      </Tag>
                    </div>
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

export default CourseList;
