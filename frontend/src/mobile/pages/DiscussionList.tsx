import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  List,
  Input,
  Button,
  Dialog,
  Tag,
  Empty,
  PullToRefresh,
} from 'antd-mobile';
import {
  MessageOutline,
  EyeOutline,
  HeartOutline,
  AddOutline,
} from 'antd-mobile-icons';
import { discussionApi } from '../../services/api';
import { CourseDiscussion } from '../../types';

const DiscussionList = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const [discussions, setDiscussions] = useState<CourseDiscussion[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');

  const fetchDiscussions = async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const response = await discussionApi.getAll(courseId);
      setDiscussions(response.data.data || []);
    } catch (error) {
      console.error('获取讨论列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiscussions();
  }, [courseId]);

  const handleCreateDiscussion = async () => {
    if (!courseId || !newTitle.trim() || !newContent.trim()) return;

    try {
      await discussionApi.create(courseId, {
        title: newTitle,
        content: newContent,
      });
      setShowCreateModal(false);
      setNewTitle('');
      setNewContent('');
      fetchDiscussions();
      Dialog.show({
        title: '成功',
        content: '讨论创建成功',
        closeOnAction: true,
        actions: [
          [{ key: 'ok', text: '确定' }],
        ],
      });
    } catch (error) {
      console.error('创建讨论失败:', error);
    }
  };

  return (
    <div>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '16px',
        background: '#fff',
      }}>
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>
          课程讨论
        </h2>
        <Button
          color="primary"
          size="small"
          icon={<AddOutline />}
          onClick={() => setShowCreateModal(true)}
        >
          发起讨论
        </Button>
      </div>

      <PullToRefresh
        onRefresh={async () => {
          await fetchDiscussions();
        }}
      >
        {discussions.length === 0 && !loading ? (
          <Empty description="暂无讨论" style={{ marginTop: '100px' }} />
        ) : (
          <List style={{ background: 'transparent', padding: '0 12px' }}>
            {discussions.map((discussion) => (
              <List.Item
                key={discussion.id}
                onClick={() => Dialog.show({
                  title: discussion.title,
                  content: discussion.content,
                  closeOnAction: true,
                  actions: [[{ key: 'ok', text: '关闭' }]],
                })}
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
                    {discussion.title}
                  </div>
                  <div style={{
                    color: '#666',
                    fontSize: '13px',
                    marginBottom: '12px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                  }}>
                    {discussion.content}
                  </div>
                  <div style={{
                    display: 'flex',
                    gap: '16px',
                    color: '#999',
                    fontSize: '12px',
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <EyeOutline /> {discussion.view_count || 0}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <MessageOutline /> {discussion.reply_count || 0}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <HeartOutline /> {discussion.like_count || 0}
                    </span>
                    {discussion.is_pinned && (
                      <Tag color="danger" round size="small">置顶</Tag>
                    )}
                  </div>
                </div>
              </List.Item>
            ))}
          </List>
        )}
      </PullToRefresh>

      <Dialog
        visible={showCreateModal}
        title="发起讨论"
        closeOnAction
        onClose={() => setShowCreateModal(false)}
        actions={[
          [
            {
              key: 'cancel',
              text: '取消',
            },
            {
              key: 'confirm',
              text: '发布',
              color: 'primary',
              onClick: handleCreateDiscussion,
            },
          ],
        ]}
      >
        <div style={{ padding: '12px 0' }}>
          <Input
            placeholder="请输入讨论标题"
            value={newTitle}
            onChange={setNewTitle}
            style={{ marginBottom: '12px' }}
          />
          <textarea
            placeholder="请输入讨论内容"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            style={{
              width: '100%',
              minHeight: '100px',
              padding: '10px',
              border: '1px solid #eee',
              borderRadius: '6px',
              fontSize: '14px',
              resize: 'none',
            }}
          />
        </div>
      </Dialog>
    </div>
  );
};

export default DiscussionList;
