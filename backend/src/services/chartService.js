const statisticsService = require('./statisticsService');

class ChartService {
  createLineChart(xAxis, series, title = '') {
    return {
      title: {
        text: title,
        left: 'center'
      },
      tooltip: {
        trigger: 'axis'
      },
      legend: {
        data: series.map(s => s.name),
        bottom: 0
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '10%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: xAxis
      },
      yAxis: {
        type: 'value'
      },
      series: series.map(s => ({
        name: s.name,
        type: 'line',
        smooth: true,
        data: s.data,
        areaStyle: s.area ? {} : undefined
      }))
    };
  }

  createBarChart(xAxis, series, title = '') {
    return {
      title: {
        text: title,
        left: 'center'
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow'
        }
      },
      legend: {
        data: series.map(s => s.name),
        bottom: 0
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '10%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: xAxis
      },
      yAxis: {
        type: 'value'
      },
      series: series.map(s => ({
        name: s.name,
        type: 'bar',
        data: s.data,
        barWidth: s.barWidth || '60%'
      }))
    };
  }

  createPieChart(data, title = '') {
    const total = data.reduce((sum, item) => sum + item.value, 0);
    
    return {
      title: {
        text: title,
        left: 'center'
      },
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)'
      },
      legend: {
        orient: 'vertical',
        left: 'left',
        top: 'center'
      },
      series: [
        {
          name: title,
          type: 'pie',
          radius: ['40%', '70%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 10,
            borderColor: '#fff',
            borderWidth: 2
          },
          label: {
            show: true,
            formatter: '{b}: {c}'
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 16,
              fontWeight: 'bold'
            }
          },
          data: data.map(item => ({
            name: item.name,
            value: item.value,
            percentage: total > 0 ? ((item.value / total) * 100).toFixed(2) : 0
          }))
        }
      ]
    };
  }

  createHorizontalBarChart(yAxis, series, title = '') {
    return {
      title: {
        text: title,
        left: 'center'
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow'
        }
      },
      legend: {
        data: series.map(s => s.name),
        bottom: 0
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '10%',
        containLabel: true
      },
      xAxis: {
        type: 'value'
      },
      yAxis: {
        type: 'category',
        data: yAxis
      },
      series: series.map(s => ({
        name: s.name,
        type: 'bar',
        data: s.data
      }))
    };
  }

  async getDailyAppointmentTrendChart(startDate, endDate) {
    const stats = await statisticsService.getDailyAppointmentStats(startDate, endDate, 'date');
    
    const xAxis = stats.map(s => s.date);
    const series = [
      { name: '总预约', data: stats.map(s => s.total), area: true },
      { name: '已确认', data: stats.map(s => s.confirmed) },
      { name: '已完成', data: stats.map(s => s.completed) },
      { name: '已取消', data: stats.map(s => s.cancelled) }
    ];

    return this.createLineChart(xAxis, series, '预约趋势');
  }

  async getWeeklyAppointmentTrendChart(startDate, endDate) {
    const stats = await statisticsService.getDailyAppointmentStats(startDate, endDate, 'week');
    
    const xAxis = stats.map(s => `${s.weekStart}~${s.weekEnd}`);
    const series = [
      { name: '总预约', data: stats.map(s => s.total), area: true },
      { name: '已完成', data: stats.map(s => s.completed) },
      { name: '已取消', data: stats.map(s => s.cancelled) }
    ];

    return this.createLineChart(xAxis, series, '周预约趋势');
  }

  async getMonthlyAppointmentTrendChart(startDate, endDate) {
    const stats = await statisticsService.getDailyAppointmentStats(startDate, endDate, 'month');
    
    const xAxis = stats.map(s => s.month);
    const series = [
      { name: '总预约', data: stats.map(s => s.total), area: true },
      { name: '已完成', data: stats.map(s => s.completed) },
      { name: '已取消', data: stats.map(s => s.cancelled) }
    ];

    return this.createLineChart(xAxis, series, '月预约趋势');
  }

  async getDepartmentAppointmentChart(startDate, endDate) {
    const stats = await statisticsService.getDepartmentAppointmentStats(startDate, endDate);
    
    const xAxis = stats.map(s => s.departmentName);
    const series = [
      { name: '总预约', data: stats.map(s => s.total) },
      { name: '已完成', data: stats.map(s => s.completed) }
    ];

    return this.createBarChart(xAxis, series, '科室预约统计');
  }

  async getDoctorWorkloadChart(startDate, endDate, limit = 10) {
    const stats = await statisticsService.getDoctorWorkloadStats(startDate, endDate, null, limit);
    
    const xAxis = stats.map(s => s.doctorName);
    const series = [
      { name: '预约数', data: stats.map(s => s.total) }
    ];

    return this.createBarChart(xAxis, series, `医生工作量Top${limit}`);
  }

  async getTimeSlotDistributionChart(startDate, endDate) {
    const stats = await statisticsService.getTimeSlotDistribution(startDate, endDate);
    
    const xAxis = stats.map(s => s.hourLabel);
    const series = [
      { name: '预约数', data: stats.map(s => s.count), area: true }
    ];

    return this.createLineChart(xAxis, series, '就诊时段分布');
  }

  async getSourceAnalysisChart(startDate, endDate) {
    const stats = await statisticsService.getSourceAnalysis(startDate, endDate);
    
    const data = [
      { name: '线上预约', value: stats.online },
      { name: '线下预约', value: stats.offline }
    ];

    return this.createPieChart(data, '预约来源分析');
  }

  async getChannelAnalysisChart(startDate, endDate) {
    const stats = await statisticsService.getChannelAnalysis(startDate, endDate);
    
    const channelMap = {
      'app': 'APP',
      'miniprogram': '小程序',
      'web': '网站',
      'phone': '电话',
      'walkin': '现场'
    };

    const data = stats.breakdown.map(item => ({
      name: channelMap[item.channel] || item.channel,
      value: item.count
    }));

    return this.createPieChart(data, '预约渠道分析');
  }

  async getDailyVisitChart(startDate, endDate) {
    const stats = await statisticsService.getDailyVisitStats(startDate, endDate);
    
    const xAxis = stats.map(s => s.date);
    const series = [
      { name: '已就诊', data: stats.map(s => s.completed) },
      { name: '已确认', data: stats.map(s => s.confirmed) },
      { name: '未到诊', data: stats.map(s => s.noShow) }
    ];

    return this.createBarChart(xAxis, series, '每日就诊统计');
  }

  async getUserRegistrationChart(startDate, endDate, groupBy = 'date') {
    const stats = await statisticsService.getUserRegistrationStats(startDate, endDate, groupBy);
    
    let xAxis;
    if (groupBy === 'week') {
      xAxis = stats.map(s => s.weekStart);
    } else {
      xAxis = stats.map(s => s.date);
    }
    
    const series = [
      { name: '新用户', data: stats.map(s => s.newUsers) },
      { name: '新患者', data: stats.map(s => s.newPatients) },
      { name: '新医生', data: stats.map(s => s.newDoctors) }
    ];

    return this.createBarChart(xAxis, series, '用户注册统计');
  }

  async getUserRetentionChart(startDate, endDate) {
    const stats = await statisticsService.getUserRetentionStats(startDate, endDate);
    
    const xAxis = stats.map(s => s.date);
    const series = [
      { name: '1日留存', data: stats.map(s => parseFloat(s.retention1d) || 0) },
      { name: '7日留存', data: stats.map(s => parseFloat(s.retention7d) || 0) },
      { name: '30日留存', data: stats.map(s => parseFloat(s.retention30d) || 0) }
    ];

    return this.createLineChart(xAxis, series, '用户留存率');
  }

  async getOverviewDashboard() {
    const overview = await statisticsService.getOverviewStats();
    
    return {
      cards: [
        { label: '今日预约', value: overview.today.appointments, trend: 0 },
        { label: '今日就诊', value: overview.today.visits, trend: 0 },
        { label: '本月预约', value: overview.month.appointments, trend: 0 },
        { label: '待处理预约', value: overview.overview.pendingAppointments, trend: 0 },
        { label: '患者总数', value: overview.overview.totalPatients, trend: 0 },
        { label: '医生总数', value: overview.overview.totalDoctors, trend: 0 }
      ]
    };
  }

  async getDepartmentRankingChart(startDate, endDate) {
    const stats = await statisticsService.getDepartmentAppointmentStats(startDate, endDate);
    const sorted = stats.sort((a, b) => b.total - a.total).slice(0, 10);
    
    const yAxis = sorted.map(s => s.departmentName).reverse();
    const series = [
      { name: '预约数', data: sorted.map(s => s.total).reverse() }
    ];

    return this.createHorizontalBarChart(yAxis, series, '科室就诊量排行');
  }
}

module.exports = new ChartService();
