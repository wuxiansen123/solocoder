const { expect } = require('chai');
const sinon = require('sinon');
const moment = require('moment');

const {
  Appointment, User, Department, Doctor, Patient, Schedule,
  StatisticsDailyAppointment, StatisticsDepartmentAppointment,
  StatisticsDoctorAppointment, StatisticsTimeSlot, StatisticsUserActivity,
  ReportGenerationLog
} = require('../src/models');

const statisticsService = require('../src/services/statisticsService');
const chartService = require('../src/services/chartService');

describe('Statistics Module Tests', () => {
  describe('Statistics Service', () => {
    let sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
    });

    afterEach(() => {
      sandbox.restore();
    });

    describe('Cache Functions', () => {
      it('should generate correct cache key', () => {
        const key = statisticsService.getCacheKey('daily', {
          startDate: '2024-01-01',
          endDate: '2024-01-31',
          groupBy: 'date'
        });

        expect(key).to.include('stats:daily:');
        expect(key).to.include('endDate=2024-01-31');
        expect(key).to.include('groupBy=date');
        expect(key).to.include('startDate=2024-01-01');
      });

      it('should sort params in cache key', () => {
        const key1 = statisticsService.getCacheKey('test', { b: 2, a: 1 });
        const key2 = statisticsService.getCacheKey('test', { a: 1, b: 2 });

        expect(key1).to.equal(key2);
      });
    });

    describe('Overview Stats', () => {
      it('should get overview statistics', async () => {
        sandbox.stub(Appointment, 'count')
          .onFirstCall().resolves(50)
          .onSecondCall().resolves(30)
          .onThirdCall().resolves(1000)
          .onCall(5).resolves(20);
        
        sandbox.stub(Patient, 'count').resolves(500);
        sandbox.stub(Doctor, 'count').resolves(25);

        const result = await statisticsService.getOverviewStats();

        expect(result.today.appointments).to.equal(50);
        expect(result.today.visits).to.equal(30);
        expect(result.month.appointments).to.equal(1000);
        expect(result.overview.totalPatients).to.equal(500);
        expect(result.overview.totalDoctors).to.equal(25);
        expect(result.overview.pendingAppointments).to.equal(20);
      });
    });

    describe('Source Analysis', () => {
      it('should analyze appointment sources', async () => {
        const mockStats = [
          { source: 'online', getDataValue: (k) => k === 'count' ? 80 : k === 'uniquePatients' ? 50 : 'online', source: 'online' },
          { source: 'offline', getDataValue: (k) => k === 'count' ? 20 : k === 'uniquePatients' ? 15 : 'offline', source: 'offline' }
        ];

        sandbox.stub(Appointment, 'findAll').resolves(mockStats);

        const result = await statisticsService.getSourceAnalysis('2024-01-01', '2024-01-31');

        expect(result.online).to.equal(80);
        expect(result.offline).to.equal(20);
        expect(result.breakdown).to.have.lengthOf(2);
        expect(result.breakdown[0].percentage).to.equal('80.00');
      });
    });

    describe('Channel Analysis', () => {
      it('should analyze appointment channels', async () => {
        const mockStats = [
          { channel: 'app', getDataValue: (k) => k === 'count' ? 50 : k === 'completed' ? 45 : 5 },
          { channel: 'miniprogram', getDataValue: (k) => k === 'count' ? 30 : k === 'completed' ? 28 : 2 },
          { channel: 'web', getDataValue: (k) => k === 'count' ? 20 : k === 'completed' ? 18 : 2 }
        ];
        mockStats[0].channel = 'app';
        mockStats[1].channel = 'miniprogram';
        mockStats[2].channel = 'web';

        sandbox.stub(Appointment, 'findAll').resolves(mockStats);

        const result = await statisticsService.getChannelAnalysis('2024-01-01', '2024-01-31');

        expect(result.total).to.equal(100);
        expect(result.breakdown).to.have.lengthOf(3);
        expect(result.breakdown[0].percentage).to.equal('50.00');
      });
    });
  });

  describe('Chart Service', () => {
    let sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
    });

    afterEach(() => {
      sandbox.restore();
    });

    describe('Chart Generation', () => {
      it('should create line chart', () => {
        const xAxis = ['01-01', '01-02', '01-03'];
        const series = [
          { name: '预约数', data: [10, 20, 15], area: true }
        ];

        const chart = chartService.createLineChart(xAxis, series, '预约趋势');

        expect(chart.title.text).to.equal('预约趋势');
        expect(chart.xAxis.data).to.deep.equal(xAxis);
        expect(chart.series).to.have.lengthOf(1);
        expect(chart.series[0].type).to.equal('line');
        expect(chart.series[0].smooth).to.be.true;
        expect(chart.series[0].areaStyle).to.exist;
      });

      it('should create bar chart', () => {
        const xAxis = ['内科', '外科', '儿科'];
        const series = [
          { name: '预约数', data: [50, 40, 30] }
        ];

        const chart = chartService.createBarChart(xAxis, series, '科室统计');

        expect(chart.title.text).to.equal('科室统计');
        expect(chart.xAxis.data).to.deep.equal(xAxis);
        expect(chart.series[0].type).to.equal('bar');
      });

      it('should create pie chart', () => {
        const data = [
          { name: '线上', value: 80 },
          { name: '线下', value: 20 }
        ];

        const chart = chartService.createPieChart(data, '来源分析');

        expect(chart.title.text).to.equal('来源分析');
        expect(chart.series[0].type).to.equal('pie');
        expect(chart.series[0].data).to.have.lengthOf(2);
        expect(chart.series[0].data[0].percentage).to.equal('80.00');
      });

      it('should create horizontal bar chart', () => {
        const yAxis = ['张医生', '李医生', '王医生'];
        const series = [
          { name: '预约数', data: [50, 40, 30] }
        ];

        const chart = chartService.createHorizontalBarChart(yAxis, series, '医生排行');

        expect(chart.xAxis.type).to.equal('value');
        expect(chart.yAxis.type).to.equal('category');
        expect(chart.yAxis.data).to.deep.equal(yAxis);
      });
    });

    describe('Appointment Trend Chart', () => {
      it('should generate daily appointment trend chart', async () => {
        const mockStats = [
          { date: '2024-01-01', total: 10, confirmed: 8, completed: 6, cancelled: 2 },
          { date: '2024-01-02', total: 15, confirmed: 12, completed: 10, cancelled: 3 },
          { date: '2024-01-03', total: 12, confirmed: 10, completed: 8, cancelled: 2 }
        ];

        sandbox.stub(statisticsService, 'getDailyAppointmentStats').resolves(mockStats);

        const chart = await chartService.getDailyAppointmentTrendChart('2024-01-01', '2024-01-03');

        expect(chart.xAxis.data).to.deep.equal(['2024-01-01', '2024-01-02', '2024-01-03']);
        expect(chart.series).to.have.lengthOf(4);
        expect(chart.series[0].data).to.deep.equal([10, 15, 12]);
      });
    });

    describe('Source Analysis Chart', () => {
      it('should generate source analysis pie chart', async () => {
        const mockStats = {
          online: 80,
          offline: 20,
          breakdown: [
            { source: 'online', count: 80 },
            { source: 'offline', count: 20 }
          ]
        };

        sandbox.stub(statisticsService, 'getSourceAnalysis').resolves(mockStats);

        const chart = await chartService.getSourceAnalysisChart('2024-01-01', '2024-01-31');

        expect(chart.series[0].data).to.have.lengthOf(2);
        expect(chart.series[0].data[0].name).to.equal('线上预约');
        expect(chart.series[0].data[0].value).to.equal(80);
      });
    });

    describe('Channel Analysis Chart', () => {
      it('should generate channel analysis pie chart', async () => {
        const mockStats = {
          total: 100,
          breakdown: [
            { channel: 'app', count: 50 },
            { channel: 'miniprogram', count: 30 },
            { channel: 'web', count: 20 }
          ]
        };

        sandbox.stub(statisticsService, 'getChannelAnalysis').resolves(mockStats);

        const chart = await chartService.getChannelAnalysisChart('2024-01-01', '2024-01-31');

        expect(chart.series[0].data).to.have.lengthOf(3);
        expect(chart.series[0].data.map(d => d.name)).to.include('APP');
        expect(chart.series[0].data.map(d => d.name)).to.include('小程序');
        expect(chart.series[0].data.map(d => d.name)).to.include('网站');
      });
    });

    describe('Time Slot Distribution Chart', () => {
      it('should generate time slot distribution chart', async () => {
        const mockStats = [];
        for (let i = 8; i < 18; i++) {
          mockStats.push({ hourLabel: `${i.toString().padStart(2, '0')}:00`, count: i * 2 });
        }

        sandbox.stub(statisticsService, 'getTimeSlotDistribution').resolves(mockStats);

        const chart = await chartService.getTimeSlotDistributionChart('2024-01-01', '2024-01-31');

        expect(chart.xAxis.data).to.have.lengthOf(10);
        expect(chart.series[0].type).to.equal('line');
      });
    });

    describe('Overview Dashboard', () => {
      it('should generate overview dashboard', async () => {
        const mockOverview = {
          today: { appointments: 50, visits: 30 },
          month: { appointments: 1000 },
          overview: {
            totalPatients: 500,
            totalDoctors: 25,
            pendingAppointments: 20
          }
        };

        sandbox.stub(statisticsService, 'getOverviewStats').resolves(mockOverview);

        const dashboard = await chartService.getOverviewDashboard();

        expect(dashboard.cards).to.have.lengthOf(6);
        expect(dashboard.cards.map(c => c.label)).to.include('今日预约');
        expect(dashboard.cards.map(c => c.label)).to.include('今日就诊');
        expect(dashboard.cards.map(c => c.label)).to.include('本月预约');
        expect(dashboard.cards.map(c => c.label)).to.include('患者总数');
        expect(dashboard.cards.map(c => c.label)).to.include('医生总数');
      });
    });

    describe('Department Ranking Chart', () => {
      it('should generate department ranking chart', async () => {
        const mockStats = [
          { departmentId: 1, departmentName: '内科', total: 100 },
          { departmentId: 2, departmentName: '外科', total: 80 },
          { departmentId: 3, departmentName: '儿科', total: 60 },
          { departmentId: 4, departmentName: '妇科', total: 50 }
        ];

        sandbox.stub(statisticsService, 'getDepartmentAppointmentStats').resolves(mockStats);

        const chart = await chartService.getDepartmentRankingChart('2024-01-01', '2024-01-31');

        expect(chart.yAxis.data).to.have.lengthOf(4);
        expect(chart.yAxis.data[0]).to.equal('妇科');
        expect(chart.series[0].data[0]).to.equal(50);
      });
    });
  });

  describe('Statistics Scheduler', () => {
    let sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
    });

    afterEach(() => {
      sandbox.restore();
    });

    describe('Scheduler Lifecycle', () => {
      it('should start scheduler', () => {
        const statisticsScheduler = require('../src/services/statisticsScheduler');
        statisticsScheduler.stop();
        
        statisticsScheduler.start();
        expect(statisticsScheduler.isRunning).to.be.true;
        
        statisticsScheduler.stop();
      });

      it('should stop scheduler', () => {
        const statisticsScheduler = require('../src/services/statisticsScheduler');
        statisticsScheduler.start();
        
        statisticsScheduler.stop();
        expect(statisticsScheduler.isRunning).to.be.false;
      });

      it('should not start scheduler if already running', () => {
        const statisticsScheduler = require('../src/services/statisticsScheduler');
        statisticsScheduler.stop();
        statisticsScheduler.start();
        
        const startSpy = sandbox.spy(statisticsScheduler, 'start');
        statisticsScheduler.start();
        
        expect(startSpy.calledOnce).to.be.true;
        
        statisticsScheduler.stop();
      });
    });

    describe('Backfill Statistics', () => {
      it('should backfill statistics for date range', async () => {
        const statisticsScheduler = require('../src/services/statisticsScheduler');
        sandbox.stub(statisticsScheduler, 'generateDailyStatistics').resolves({ success: true });

        const result = await statisticsScheduler.backfillStatistics('2024-01-01', '2024-01-03');

        expect(result.total).to.equal(3);
        expect(result.successCount).to.equal(3);
        expect(result.failCount).to.equal(0);
      });

      it('should handle failures during backfill', async () => {
        const statisticsScheduler = require('../src/services/statisticsScheduler');
        sandbox.stub(statisticsScheduler, 'generateDailyStatistics')
          .onFirstCall().resolves({ success: true })
          .onSecondCall().resolves({ success: false, error: 'Database error' })
          .onThirdCall().resolves({ success: true });

        const result = await statisticsScheduler.backfillStatistics('2024-01-01', '2024-01-03');

        expect(result.total).to.equal(3);
        expect(result.successCount).to.equal(2);
        expect(result.failCount).to.equal(1);
      });
    });
  });
});
