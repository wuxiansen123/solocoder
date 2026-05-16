import { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, Spin, message } from 'antd';
import { BookOutlined, UserOutlined, TrophyOutlined, ScheduleOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { dashboardApi } from '../services/api';

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [completionStats, setCompletionStats] = useState<any[]>([]);
  const [courseRank, setCourseRank] = useState<any[]>([]);
  const [examPassRate, setExamPassRate] = useState<any>(null);
  const [deptCoverage, setDeptCoverage] = useState<any[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    Promise.all([
      dashboardApi.getOverview(),
      dashboardApi.getCompletionStats(30),
      dashboardApi.getCourseCompletionRank(5),
      dashboardApi.getExamPassRate(30),
      dashboardApi.getDepartmentCoverage(),
    ])
      .then(([overviewRes, statsRes, rankRes, examRes, deptRes]) => {
        if (overviewRes.data.code === 0) setOverview(overviewRes.data.data);
        if (statsRes.data.code === 0) setCompletionStats(statsRes.data.data);
        if (rankRes.data.code === 0) setCourseRank(rankRes.data.data);
        if (examRes.data.code === 0) setExamPassRate(examRes.data.data);
        if (deptRes.data.code === 0) setDeptCoverage(deptRes.data.data);
      })
      .catch(() => {
        message.error('加载数据失败');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const getCompletionChartOption = () => ({
    title: { text: '培训完成趋势', left: 'center' },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: completionStats.map((item) => item.date),
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: '完成人数',
        type: 'line',
        data: completionStats.map((item) => item.completed_count),
        smooth: true,
        areaStyle: {},
      },
    ],
  });

  const getCourseRankOption = () => ({
    title: { text: '课程完课率排行', left: 'center' },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'value', max: 100 },
    yAxis: {
      type: 'category',
      data: courseRank.map((item) => item.course_title).reverse(),
    },
    series: [
      {
        name: '完课率',
        type: 'bar',
        data: courseRank.map((item) => item.completion_rate).reverse(),
        label: { show: true, position: 'right', formatter: '{c}%' },
      },
    ],
  });

  const getExamPassRateOption = () => ({
    title: { text: '考试通过率', left: 'center' },
    tooltip: { trigger: 'item' },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        data: [
          { value: examPassRate?.passed || 0, name: '通过' },
          { value: examPassRate?.failed || 0, name: '未通过' },
        ],
      },
    ],
  });

  const getDeptCoverageOption = () => ({
    title: { text: '各部门培训覆盖率', left: 'center' },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: deptCoverage.map((item) => item.department_name),
    },
    yAxis: { type: 'value', max: 100 },
    series: [
      {
        name: '覆盖率',
        type: 'bar',
        data: deptCoverage.map((item) => item.coverage_rate),
        label: { show: true, position: 'top', formatter: '{c}%' },
      },
    ],
  });

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px' }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="总课程数"
              value={overview?.total_courses || 0}
              prefix={<BookOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="活跃学员"
              value={overview?.active_users || 0}
              prefix={<UserOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="培训计划"
              value={overview?.total_plans || 0}
              prefix={<ScheduleOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="已颁发证书"
              value={overview?.total_certificates || 0}
              prefix={<TrophyOutlined />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card>
            <ReactECharts option={getCompletionChartOption()} style={{ height: 350 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card>
            <ReactECharts option={getCourseRankOption()} style={{ height: 350 }} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card>
            <ReactECharts option={getExamPassRateOption()} style={{ height: 350 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card>
            <ReactECharts option={getDeptCoverageOption()} style={{ height: 350 }} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
