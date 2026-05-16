import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Button, Radio, Checkbox, Input, Progress, message, Space, Modal, Alert } from 'antd';
import { ClockCircleOutlined, EyeOutlined } from '@ant-design/icons';
import { examApi } from '../services/api';
import { ExamQuestion } from '../types';

const { TextArea } = Input;

export default function ExamTaking() {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [screenSwitchCount, setScreenSwitchCount] = useState(0);
  const [examStarted, setExamStarted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const hiddenRef = useRef(false);

  useEffect(() => {
    if (examId && examStarted) {
      startExam();
    }
  }, [examId, examStarted]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (examStarted && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [examStarted, timeLeft]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && examStarted && !hiddenRef.current) {
        hiddenRef.current = true;
        setScreenSwitchCount((prev) => {
          const newCount = prev + 1;
          if (newCount >= 3) {
            message.error('切屏次数过多，考试已自动提交');
            handleSubmit();
          } else {
            message.warning(`检测到切屏！当前切屏次数: ${newCount}/3`);
          }
          return newCount;
        });
      } else if (!document.hidden) {
        hiddenRef.current = false;
      }
    };

    const handleFullscreenChange = () => {
      const isFull = !!document.fullscreenElement;
      setIsFullscreen(isFull);
      if (examStarted && !isFull) {
        message.warning('请保持全屏模式以继续考试');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [examStarted]);

  const startExam = async () => {
    if (!examId) return;
    examApi.start(examId)
      .then((response) => {
        if (response.data.code === 0) {
          const data = response.data.data;
          setQuestions(data.questions || []);
          setAttemptId(data.attempt_id);
          setTimeLeft(data.duration_minutes * 60);
        }
      })
      .catch(() => message.error('开始考试失败'));
  };

  const handleStart = () => {
    const elem = document.documentElement;
    if (elem.requestFullscreen) {
      elem.requestFullscreen()
        .then(() => {
          setIsFullscreen(true);
          setExamStarted(true);
        })
        .catch(() => {
          setExamStarted(true);
        });
    } else {
      setExamStarted(true);
    }
  };

  const handleAnswer = (questionId: string, value: any) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: value,
    }));
  };

  const handleSubmit = () => {
    Modal.confirm({
      title: '确认提交',
      content: '确定要提交试卷吗？提交后将无法修改答案。',
      onOk: async () => {
        if (!attemptId) return;
        examApi.submit(attemptId, { answers, screen_switch_count: screenSwitchCount })
          .then((response) => {
            if (response.data.code === 0) {
              message.success('提交成功');
              if (document.exitFullscreen) {
                document.exitFullscreen();
              }
              navigate('/exams');
            }
          })
          .catch(() => message.error('提交失败'));
      },
    });
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const renderQuestion = (question: ExamQuestion, index: number) => {
    const questionData = question.content as any;

    return (
      <div key={question.id} className="exam-question">
        <div className="exam-question-number">
          第 {index + 1} 题（{question.score} 分）
        </div>
        <h4 style={{ marginBottom: 16 }}>{questionData.stem}</h4>

        {question.type === 'single_choice' && (
          <Radio.Group
            value={answers[question.id]}
            onChange={(e) => handleAnswer(question.id, e.target.value)}
          >
            <Space direction="vertical">
              {questionData.options?.map((opt: any) => (
                <Radio key={opt.label} value={opt.label}>
                  {opt.label}. {opt.content}
                </Radio>
              ))}
            </Space>
          </Radio.Group>
        )}

        {question.type === 'multiple_choice' && (
          <Checkbox.Group
            value={answers[question.id] || []}
            onChange={(values) => handleAnswer(question.id, values)}
          >
            <Space direction="vertical">
              {questionData.options?.map((opt: any) => (
                <Checkbox key={opt.label} value={opt.label}>
                  {opt.label}. {opt.content}
                </Checkbox>
              ))}
            </Space>
          </Checkbox.Group>
        )}

        {question.type === 'judgment' && (
          <Radio.Group
            value={answers[question.id]}
            onChange={(e) => handleAnswer(question.id, e.target.value)}
          >
            <Space direction="vertical">
              <Radio value={true}>正确</Radio>
              <Radio value={false}>错误</Radio>
            </Space>
          </Radio.Group>
        )}

        {question.type === 'short_answer' && (
          <TextArea
            rows={4}
            value={answers[question.id] || ''}
            onChange={(e) => handleAnswer(question.id, e.target.value)}
            placeholder="请输入您的答案"
          />
        )}
      </div>
    );
  };

  if (!examStarted) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        <Card title="考试须知">
          <Alert
            message="考试规则"
            description={
              <ul>
                <li>请在规定时间内完成答题</li>
                <li>答题过程中请勿频繁切换窗口，切屏超过3次将自动交卷</li>
                <li>建议使用全屏模式进行考试</li>
                <li>客观题提交后自动阅卷，简答题需要手动评分</li>
              </ul>
            }
            type="info"
            showIcon
            style={{ marginBottom: 20 }}
          />
          <div style={{ textAlign: 'center' }}>
            <Button type="primary" size="large" icon={<EyeOutlined />} onClick={handleStart}>
              开始考试
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!isFullscreen) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        <Card>
          <Alert
            message="请开启全屏模式"
            description="为了保证考试的公平性，请开启全屏模式继续考试"
            type="warning"
            showIcon
            style={{ marginBottom: 20 }}
          />
          <div style={{ textAlign: 'center' }}>
            <Button type="primary" icon={<EyeOutlined />} onClick={handleStart}>
              进入全屏
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <Card
        title="在线考试"
        extra={
          <Space>
            <span style={{ color: timeLeft < 300 ? '#ff4d4f' : 'inherit' }}>
              <ClockCircleOutlined /> 剩余时间: {formatTime(timeLeft)}
            </span>
            <span>已答: {answeredCount}/{questions.length}</span>
          </Space>
        }
      >
        <Progress percent={Math.round(progress)} style={{ marginBottom: 24 }} />

        {questions.map((q, index) => renderQuestion(q, index))}

        <div style={{ marginTop: 24, textAlign: 'center' }}>
          <Button type="primary" size="large" onClick={handleSubmit}>
            提交试卷
          </Button>
        </div>
      </Card>
    </div>
  );
}
