import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  List,
  Card,
  Tag,
  Button,
  Dialog,
  Input,
  Stepper,
  Empty,
  PullToRefresh,
} from 'antd-mobile';
import {
  FileTextOutline,
  ClockOutline,
  CheckCircleOutline,
} from 'antd-mobile-icons';
import { assignmentApi } from '../../services/api';

const Assignments = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [currentAssignment, setCurrentAssignment] = useState<any>(null);
  const [submitContent, setSubmitContent] = useState('');

  const fetchData = async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const [assignmentsRes, submissionsRes] = await Promise.all([
        assignmentApi.getAll(courseId),
        assignmentApi.getSubmissions(courseId),
      ]);
      setAssignments(assignmentsRes.data.data || []);
      setSubmissions(submissionsRes.data.data || []);
    } catch (error) {
      console.error('获取作业列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [courseId]);

  const handleOpenSubmitModal = (assignment: any) => {
    setCurrentAssignment(assignment);
    setSubmitContent('');
    setShowSubmitModal(true);
  };

  const handleSubmitAssignment = async () => {
    if (!currentAssignment || !submitContent.trim()) return;

    try {
      await assignmentApi.submit(currentAssignment.id, {
        content: submitContent,
      });
      setShowSubmitModal(false);
      fetchData();
      Dialog.show({
        title: '成功',
        content: '作业提交成功',
        closeOnAction: true,
        actions: [[{ key: 'ok', text: '确定' }]],
      });
    } catch (error) {
      console.error('提交作业失败:', error);
    }
  };

  const getSubmissionStatus = (assignmentId: string) => {
    const submission = submissions.find(s => s.assignment_id === assignmentId);
    if (!submission) return { text: '未提交', color: 'default', graded: false };
    if (submission.score !== null && submission.score !== undefined) {
      return {
        text: `已批改: ${submission.score}分`,
        color: 'success',
        graded: true,
        feedback: submission.feedback,
      };
    }
    return { text: '待批改', color: 'warning', graded: false };
  };

  return (
    <div>
      <div style={{ padding: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>
          课程作业
        </h2>
      </div>

      <PullToRefresh
        onRefresh={async () => {
          await fetchData();
        }}
      >
        {assignments.length === 0 && !loading ? (
          <Empty description="暂无作业" style={{ marginTop: '100px' }} />
        ) : (
          <List style={{ background: 'transparent', padding: '0 12px' }}>
            {assignments.map((assignment) => {
              const status = getSubmissionStatus(assignment.id);
              return (
                <List.Item
                  key={assignment.id}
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
                          {assignment.title}
                        </div>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '16px',
                          color: '#666',
                          fontSize: '12px',
                        }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <ClockOutline />
                            截止: {new Date(assignment.due_date).toLocaleDateString('zh-CN')}
                          </span>
                          <span>
                            满分: {assignment.max_score}分
                          </span>
                        </div>
                      </div>
                      <Tag color={status.color as any} round size="small">
                        {status.text}
                      </Tag>
                    </div>

                    {assignment.description && (
                      <div style={{
                        color: '#666',
                        fontSize: '13px',
                        marginBottom: '12px',
                      }}>
                        {assignment.description}
                      </div>
                    )}

                    {status.graded && status.feedback && (
                      <div style={{
                        background: '#f6ffed',
                        border: '1px solid #b7eb8f',
                        borderRadius: '6px',
                        padding: '10px',
                        marginBottom: '12px',
                        fontSize: '13px',
                      }}>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          color: '#52c41a',
                          fontWeight: 'bold',
                          marginBottom: '6px',
                        }}>
                          <CheckCircleOutline />
                          教师评语
                        </div>
                        <div>{status.feedback}</div>
                      </div>
                    )}

                    {!status.graded && (
                      <Button
                        block
                        color="primary"
                        size="small"
                        onClick={() => handleOpenSubmitModal(assignment)}
                        icon={<FileTextOutline />}
                      >
                        {submissions.find(s => s.assignment_id === assignment.id)
                          ? '重新提交'
                          : '提交作业'}
                      </Button>
                    )}
                  </div>
                </List.Item>
              );
            })}
          </List>
        )}
      </PullToRefresh>

      <Dialog
        visible={showSubmitModal}
        title="提交作业"
        closeOnAction
        onClose={() => setShowSubmitModal(false)}
        actions={[
          [
            { key: 'cancel', text: '取消' },
            {
              key: 'submit',
              text: '提交',
              color: 'primary',
              onClick: handleSubmitAssignment,
            },
          ],
        ]}
      >
        <div style={{ padding: '12px 0' }}>
          <div style={{
            fontSize: '14px',
            color: '#666',
            marginBottom: '12px',
          }}>
            {currentAssignment?.title}
          </div>
          <textarea
            placeholder="请输入作业内容..."
            value={submitContent}
            onChange={(e) => setSubmitContent(e.target.value)}
            style={{
              width: '100%',
              minHeight: '150px',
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

export default Assignments;
