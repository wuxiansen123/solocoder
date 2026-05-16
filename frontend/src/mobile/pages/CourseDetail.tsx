import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  Tabs,
  List,
  Tag,
  Grid,
  Video,
  Toast,
  Empty,
} from 'antd-mobile';
import { courseApi } from '../../services/api';
import { Course, CourseSection } from '../../types';

const CourseDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [sections, setSections] = useState<CourseSection[]>([]);
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    if (id) {
      fetchCourseDetail();
      fetchSections();
    }
  }, [id]);

  const fetchCourseDetail = async () => {
    try {
      const response = await courseApi.getById(id!);
      setCourse(response.data.data);
    } catch (error) {
      console.error('获取课程详情失败:', error);
    }
  };

  const fetchSections = async () => {
    try {
      const response = await courseApi.getSections(id!);
      setSections(response.data.data || []);
    } catch (error) {
      console.error('获取课程章节失败:', error);
    }
  };

  const handleEnroll = async () => {
    if (!id) return;
    setEnrolling(true);
    try {
      await courseApi.enroll(id);
      Toast.show({
        icon: 'success',
        content: '报名成功',
      });
    } catch (error: any) {
      Toast.show({
        icon: 'fail',
        content: error.response?.data?.message || '报名失败',
      });
    } finally {
      setEnrolling(false);
    }
  };

  if (!course) {
    return <Empty description="加载中..." style={{ marginTop: '100px' }} />;
  }

  const tabs = [
    { key: 'intro', title: '简介' },
    { key: 'chapters', title: '章节' },
    { key: 'discuss', title: '讨论' },
  ];

  return (
    <div style={{ paddingBottom: '70px' }}>
      <Video
        src={course.video_url || 'https://cdn.plyr.io/static/demo/View_From_A_Blue_Moon_Trailer-720p.mp4'}
        poster={course.cover_image}
        style={{ width: '100%', height: '200px' }}
      />

      <div style={{ padding: '16px' }}>
        <Card>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>
            {course.title}
          </h2>
          <p style={{ color: '#666', marginTop: '8px', fontSize: '14px' }}>
            {course.description}
          </p>
          <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
            <Tag color="primary" round>
              {course.type === 'live' ? '直播' : course.type === 'offline' ? '线下' : '线上'}
            </Tag>
            <Tag color="default" round>
              {course.duration_minutes}分钟
            </Tag>
          </div>
        </Card>
      </div>

      <Tabs tabs={tabs} style={{ background: '#fff' }}>
        <Tabs.TabPane key="intro">
          <div style={{ padding: '16px' }}>
            <Card title="讲师">
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <div style={{
                  width: '50px',
                  height: '50px',
                  borderRadius: '50%',
                  background: '#eee',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: '12px',
                }}>
                  👨‍🏫
                </div>
                <div>
                  <div style={{ fontWeight: 'bold' }}>讲师名称</div>
                  <div style={{ color: '#666', fontSize: '12px' }}>资深讲师</div>
                </div>
              </div>
            </Card>
          </div>
        </Tabs.TabPane>

        <Tabs.TabPane key="chapters">
          <List>
            {sections.map((section, index) => (
              <List.Item
                key={section.id}
                prefix={`${index + 1}.`}
                onClick={() => Toast.show({ content: '开始学习' })}
              >
                <div>
                  <div style={{ fontWeight: 'bold' }}>{section.title}</div>
                  <div style={{ color: '#666', fontSize: '12px' }}>
                    {section.duration_minutes}分钟
                  </div>
                </div>
              </List.Item>
            ))}
          </List>
        </Tabs.TabPane>

        <Tabs.TabPane key="discuss">
          <div style={{ padding: '16px', textAlign: 'center' }}>
            <Button
              color="primary"
              onClick={() => navigate(`/course/${id}/discussions`)}
            >
              进入讨论区
            </Button>
          </div>
        </Tabs.TabPane>
      </Tabs>

      <div style={{
        position: 'fixed',
        bottom: '50px',
        left: 0,
        right: 0,
        padding: '12px 16px',
        background: '#fff',
        borderTop: '1px solid #eee',
      }}>
        <Button
          block
          color="primary"
          size="large"
          loading={enrolling}
          onClick={handleEnroll}
        >
          立即报名
        </Button>
      </div>
    </div>
  );
};

export default CourseDetail;
