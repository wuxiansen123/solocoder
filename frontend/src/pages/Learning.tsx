import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Card, List, Button, Progress, message, Tag, Space } from 'antd';
import { PlayCircleOutlined, CheckCircleOutlined, FileTextOutlined } from '@ant-design/icons';
import { courseApi, learningApi } from '../services/api';
import { CourseSection } from '../types';

export default function Learning() {
  const { planId } = useParams<{ planId: string }>();
  const [sections, setSections] = useState<CourseSection[]>([]);
  const [currentSection, setCurrentSection] = useState<CourseSection | null>(null);
  const [progress, setProgress] = useState<any>({});
  const [watchedSeconds, setWatchedSeconds] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (planId) {
      loadProgress();
    }
  }, [planId]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const loadProgress = async () => {
    if (!planId) return;
    learningApi.getPlanProgress(planId)
      .then((response) => {
        if (response.data.code === 0) {
          setProgress(response.data.data);
        }
      })
      .catch(() => message.error('加载进度失败'));
  };

  const handleSelectSection = (section: CourseSection) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    setCurrentSection(section);
    setWatchedSeconds(0);

    if (section.type === 'video') {
      timerRef.current = setInterval(() => {
        setWatchedSeconds((prev) => {
          const newVal = prev + 1;
          if (newVal % 10 === 0) {
            saveProgress(section, newVal);
          }
          return newVal;
        });
      }, 1000);
    }
  };

  const saveProgress = async (section: CourseSection, watched: number) => {
    const total = section.duration_seconds || 0;
    const percentage = total > 0 ? (watched / total) * 100 : 0;

    learningApi.recordProgress({
      section_id: section.id,
      course_id: section.course_id,
      watched_duration_seconds: watched,
      total_duration_seconds: total,
      completion_percentage: percentage,
      is_completed: percentage >= 90,
    })
      .then(() => {
        if (percentage >= 90) {
          message.success('章节学习完成！');
        }
      });
  };

  const handleVideoEnded = () => {
    if (currentSection) {
      saveProgress(currentSection, currentSection.duration_seconds || 0);
    }
  };

  const getSectionIcon = (type: string) => {
    switch (type) {
      case 'video':
        return <PlayCircleOutlined />;
      case 'document':
        return <FileTextOutlined />;
      default:
        return <FileTextOutlined />;
    }
  };

  const isSectionCompleted = (sectionId: string) => {
    return progress.sections?.[sectionId]?.is_completed || false;
  };

  const getSectionProgress = (sectionId: string) => {
    return progress.sections?.[sectionId]?.completion_percentage || 0;
  };

  return (
    <div style={{ display: 'flex', gap: 24 }}>
      <Card
        title="课程章节"
        style={{ width: 350, flexShrink: 0 }}
        extra={
          <div>
            总体进度: {progress.overall_progress || 0}%
          </div>
        }
      >
        <List
          dataSource={sections}
          renderItem={(item) => (
            <List.Item
              style={{
                background: currentSection?.id === item.id ? '#e6f7ff' : 'transparent',
                borderRadius: 4,
                padding: '8px 12px',
                marginBottom: 8,
                cursor: 'pointer',
              }}
              onClick={() => handleSelectSection(item)}
            >
              <List.Item.Meta
                avatar={
                  isSectionCompleted(item.id)
                    ? <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 20 }} />
                    : getSectionIcon(item.type)
                }
                title={
                  <Space>
                    {item.title}
                    {isSectionCompleted(item.id) && <Tag color="success">已完成</Tag>}
                  </Space>
                }
                description={
                  <Progress
                    percent={Math.round(getSectionProgress(item.id))}
                    size="small"
                    showInfo={false}
                  />
                }
              />
            </List.Item>
          )}
        />
      </Card>

      <Card
        title={currentSection?.title || '请选择章节'}
        style={{ flex: 1 }}
        extra={
          currentSection && (
            <Tag color={currentSection.type === 'video' ? 'blue' : 'green'}>
              {currentSection.type === 'video' ? '视频课程' : '文档'}
            </Tag>
          )
        }
      >
        {!currentSection ? (
          <div style={{ textAlign: 'center', padding: 100, color: '#999' }}>
            请从左侧选择一个章节开始学习
          </div>
        ) : currentSection.type === 'video' ? (
          <div>
            <div className="video-container">
              <video
                ref={videoRef}
                controls
                width="100%"
                onEnded={handleVideoEnded}
                src={currentSection.content_url}
              />
            </div>
            <div style={{ marginTop: 16 }}>
              <p>已观看: {Math.floor(watchedSeconds / 60)}分{watchedSeconds % 60}秒</p>
              <Progress
                percent={Math.round((watchedSeconds / (currentSection.duration_seconds || 1)) * 100)}
                status={isSectionCompleted(currentSection.id) ? 'success' : 'active'}
              />
            </div>
          </div>
        ) : currentSection.type === 'document' ? (
          <div style={{ padding: 20 }}>
            {currentSection.content_url ? (
              <iframe
                src={currentSection.content_url}
                style={{ width: '100%', height: 500, border: 'none' }}
                title="文档"
              />
            ) : (
              <div dangerouslySetInnerHTML={{ __html: currentSection.content || '' }} />
            )}
          </div>
        ) : (
          <div style={{ padding: 20 }}>
            <div dangerouslySetInnerHTML={{ __html: currentSection.content || '' }} />
          </div>
        )}
      </Card>
    </div>
  );
}
