import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  List,
  Card,
  Button,
  Dialog,
  Stepper,
  Empty,
  Radio,
  Space,
  PullToRefresh,
} from 'antd-mobile';
import {
  CheckCircleOutline,
  StarOutline,
} from 'antd-mobile-icons';
import { evaluationApi } from '../../services/api';

const Evaluation = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showEvalModal, setShowEvalModal] = useState(false);
  const [currentEval, setCurrentEval] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const defaultDimensions = [
    { id: '1', name: '专业知识掌握', description: '对课程专业知识的理解和掌握程度' },
    { id: '2', name: '实践应用能力', description: '将所学知识应用到实际工作中的能力' },
    { id: '3', name: '学习态度与积极性', description: '学习过程中的主动性和参与度' },
    { id: '4', name: '团队协作能力', description: '在团队学习和项目中的协作表现' },
    { id: '5', name: '问题解决能力', description: '分析和解决实际问题的能力' },
  ];

  const fetchEvaluations = async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const response = await evaluationApi.getByCourse(courseId);
      setEvaluations(response.data.data || []);
    } catch (error) {
      console.error('获取评估列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvaluations();
  }, [courseId]);

  const handleOpenEvalModal = (evaluation: any) => {
    setCurrentEval(evaluation);
    const initialAnswers: Record<string, number> = {};
    defaultDimensions.forEach(d => {
      initialAnswers[d.id] = 3;
    });
    setAnswers(initialAnswers);
    setShowEvalModal(true);
  };

  const handleSubmitEvaluation = async () => {
    if (!currentEval) return;

    try {
      const dimensionScores = Object.entries(answers).map(([id, score]) => {
        const dim = defaultDimensions.find(d => d.id === id);
        return {
          dimension: dim?.name || id,
          score: score,
        };
      });

      await evaluationApi.submit(currentEval.id, {
        dimension_scores: dimensionScores,
        overall_score: Math.round(
          dimensionScores.reduce((sum, d) => sum + d.score, 0) / dimensionScores.length
        ),
      });

      setShowEvalModal(false);
      fetchEvaluations();
      Dialog.show({
        title: '成功',
        content: '评估提交成功',
        closeOnAction: true,
        actions: [[{ key: 'ok', text: '确定' }]],
      });
    } catch (error) {
      console.error('提交评估失败:', error);
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending':
        return '待评估';
      case 'completed':
        return '已完成';
      default:
        return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'warning';
      case 'completed':
        return 'success';
      default:
        return 'default';
    }
  };

  return (
    <div>
      <div style={{ padding: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>
          培训评估
        </h2>
      </div>

      <PullToRefresh
        onRefresh={async () => {
          await fetchEvaluations();
        }}
      >
        {evaluations.length === 0 && !loading ? (
          <Empty description="暂无评估" style={{ marginTop: '100px' }} />
        ) : (
          <List style={{ background: 'transparent', padding: '0 12px' }}>
            {evaluations.map((evaluation) => (
              <List.Item
                key={evaluation.id}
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
                    marginBottom: '12px',
                  }}>
                    <div>
                      <div style={{
                        fontWeight: 'bold',
                        fontSize: '15px',
                        color: '#333',
                        marginBottom: '4px',
                      }}>
                        {evaluation.type === 'pre' ? '培训前评估' : '培训后评估'}
                      </div>
                      <div style={{
                        color: '#666',
                        fontSize: '12px',
                      }}>
                        {new Date(evaluation.created_at).toLocaleDateString('zh-CN')}
                      </div>
                    </div>
                    <div style={{
                      display: 'inline-block',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      background: evaluation.status === 'completed' ? '#f6ffed' : '#fff7e6',
                      color: evaluation.status === 'completed' ? '#52c41a' : '#faad14',
                    }}>
                      {getStatusText(evaluation.status)}
                    </div>
                  </div>

                  {evaluation.status === 'completed' && evaluation.overall_score !== undefined && (
                    <div style={{
                      background: '#e6f7ff',
                      borderRadius: '6px',
                      padding: '12px',
                      marginBottom: '12px',
                    }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '8px',
                      }}>
                        <CheckCircleOutline style={{ color: '#1890ff' }} />
                        <span style={{ fontWeight: 'bold', color: '#1890ff' }}>
                          综合评分
                        </span>
                      </div>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        fontSize: '24px',
                        fontWeight: 'bold',
                        color: '#1890ff',
                      }}>
                        <StarOutline />
                        {evaluation.overall_score}
                        <span style={{ fontSize: '14px', color: '#666', marginLeft: '4px' }}>
                          /5分
                        </span>
                      </div>
                    </div>
                  )}

                  {evaluation.status === 'pending' && (
                    <Button
                      block
                      color="primary"
                      size="small"
                      onClick={() => handleOpenEvalModal(evaluation)}
                    >
                      开始评估
                    </Button>
                  )}

                  {evaluation.status === 'completed' && (
                    <Button
                      block
                      color="default"
                      size="small"
                      disabled
                    >
                      已完成
                    </Button>
                  )}
                </div>
              </List.Item>
            ))}
          </List>
        )}
      </PullToRefresh>

      <Dialog
        visible={showEvalModal}
        title="培训评估"
        closeOnAction
        onClose={() => setShowEvalModal(false)}
        actions={[
          [
            { key: 'cancel', text: '取消' },
            {
              key: 'submit',
              text: '提交',
              color: 'primary',
              onClick: handleSubmitEvaluation,
            },
          ],
        ]}
      >
        <div style={{ padding: '12px 0', maxHeight: '400px', overflowY: 'auto' }}>
          <div style={{
            marginBottom: '16px',
            color: '#666',
            fontSize: '13px',
          }}>
            请根据以下维度对本次培训进行评分（1-5分，5分为最高分）
          </div>

          {defaultDimensions.map((dimension) => (
            <div
              key={dimension.id}
              style={{
                marginBottom: '16px',
                padding: '12px',
                background: '#f5f5f5',
                borderRadius: '6px',
              }}
            >
              <div style={{
                fontWeight: 'bold',
                fontSize: '14px',
                marginBottom: '8px',
              }}>
                {dimension.name}
              </div>
              <div style={{
                color: '#666',
                fontSize: '12px',
                marginBottom: '12px',
              }}>
                {dimension.description}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <Radio.Group
                  value={answers[dimension.id] || 3}
                  onChange={(val) => setAnswers({ ...answers, [dimension.id]: val as number })}
                >
                  <Space direction="horizontal">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <Radio key={score} value={score} block={false}>
                        {score}分
                      </Radio>
                    ))}
                  </Space>
                </Radio.Group>
              </div>
            </div>
          ))}
        </div>
      </Dialog>
    </div>
  );
};

export default Evaluation;
