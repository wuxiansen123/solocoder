import clickhouse from '../config/clickhouse';
import { Experiment, ExperimentGroup, ExperimentUserMapping } from '../models';
import { Logger } from '../utils/logger';

interface ExperimentMetrics {
  metricName: string;
  controlValue: number;
  treatmentValue: number;
  uplift: number;
  pValue: number;
  isSignificant: boolean;
  confidenceInterval: [number, number];
}

interface ExperimentResult {
  experiment: any;
  metrics: ExperimentMetrics[];
  sampleSizes: {
    control: number;
    treatment: number;
  };
}

class ExperimentService {
  async createExperiment(data: any): Promise<Experiment> {
    try {
      const experiment = await Experiment.create(data);
      return experiment;
    } catch (error) {
      Logger.error('[ExperimentService] 创建实验失败', error);
      throw error;
    }
  }

  async getAllExperiments(): Promise<Experiment[]> {
    try {
      return await Experiment.findAll({
        include: [{ model: ExperimentGroup, as: 'groups' }],
        order: [['created_at', 'DESC']],
      });
    } catch (error) {
      Logger.error('[ExperimentService] 获取实验列表失败', error);
      throw error;
    }
  }

  async getExperimentById(id: string): Promise<Experiment | null> {
    try {
      return await Experiment.findByPk(id, {
        include: [{ model: ExperimentGroup, as: 'groups' }],
      });
    } catch (error) {
      Logger.error('[ExperimentService] 获取实验详情失败', error);
      throw error;
    }
  }

  async addGroup(experimentId: string, groupData: any): Promise<ExperimentGroup> {
    try {
      const group = await ExperimentGroup.create({
        ...groupData,
        experiment_id: experimentId,
      });
      return group;
    } catch (error) {
      Logger.error('[ExperimentService] 添加分组失败', error);
      throw error;
    }
  }

  async importUsers(experimentId: string, groupId: string, userIds: string[]): Promise<void> {
    try {
      const records = userIds.map(userId => ({
        experiment_id: experimentId,
        group_id: groupId,
        unified_user_id: userId,
      }));

      await ExperimentUserMapping.bulkCreate(records, {
        ignoreDuplicates: true,
      });

      const count = await ExperimentUserMapping.count({
        where: { group_id: groupId },
      });

      await ExperimentGroup.update(
        { user_count: count },
        { where: { id: groupId } }
      );

      Logger.info(`[ExperimentService] 导入用户成功`, {
        experimentId,
        groupId,
        importedCount: userIds.length,
      });
    } catch (error) {
      Logger.error('[ExperimentService] 导入用户失败', error);
      throw error;
    }
  }

  async evaluateExperiment(experimentId: string, metricNames: string[]): Promise<ExperimentResult> {
    try {
      const experiment = await Experiment.findByPk(experimentId, {
        include: [{ model: ExperimentGroup, as: 'groups' }],
      });

      if (!experiment) {
        throw new Error(`实验 ${experimentId} 不存在`);
      }

      const groups = (experiment as any).groups || [];
      const controlGroup = groups.find((g: any) => g.group_type === 'control');
      const treatmentGroup = groups.find((g: any) => g.group_type === 'treatment');

      if (!controlGroup || !treatmentGroup) {
        throw new Error('需要至少一个对照组和一个实验组');
      }

      const userMappingQuery = `
        SELECT
          unified_user_id,
          group_id
        FROM experiment_user_mappings
        WHERE experiment_id = {experimentId: String}
      `;

      const userMappingResult = await clickhouse.query({
        query: userMappingQuery,
        query_params: { experimentId },
      });

      const userMappingData = await userMappingResult.json();

      const userGroupMap = new Map<string, string>();
      for (const row of userMappingData.data) {
        userGroupMap.set(row.unified_user_id, row.group_id);
      }

      const controlUsers = new Set<string>();
      const treatmentUsers = new Set<string>();

      for (const [userId, groupId] of userGroupMap) {
        if (groupId === controlGroup.id) {
          controlUsers.add(userId);
        } else if (groupId === treatmentGroup.id) {
          treatmentUsers.add(userId);
        }
      }

      const metrics: ExperimentMetrics[] = [];

      for (const metricName of metricNames) {
        const metricResult = await this.calculateMetricForGroups(
          metricName,
          experiment,
          controlUsers,
          treatmentUsers
        );
        metrics.push(metricResult);
      }

      return {
        experiment: experiment.toJSON(),
        metrics,
        sampleSizes: {
          control: controlUsers.size,
          treatment: treatmentUsers.size,
        },
      };
    } catch (error) {
      Logger.error('[ExperimentService] 评估实验失败', error);
      throw error;
    }
  }

  private async calculateMetricForGroups(
    eventName: string,
    experiment: Experiment,
    controlUsers: Set<string>,
    treatmentUsers: Set<string>
  ): Promise<ExperimentMetrics> {
    const startTime = experiment.start_time || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const endTime = experiment.end_time || new Date();

    const query = `
      SELECT
        user_id,
        count() as event_count
      FROM user_events
      WHERE event_name = {eventName: String}
        AND event_time >= {startTime: DateTime}
        AND event_time <= {endTime: DateTime}
      GROUP BY user_id
    `;

    const result = await clickhouse.query({
      query,
      query_params: {
        eventName,
        startTime: startTime.toISOString().slice(0, 19).replace('T', ' '),
        endTime: endTime.toISOString().slice(0, 19).replace('T', ' '),
      },
    });

    const data = await result.json();

    const controlValues: number[] = [];
    const treatmentValues: number[] = [];

    for (const row of data.data) {
      const userId = row.user_id;
      const count = parseInt(row.event_count);

      if (controlUsers.has(userId)) {
        controlValues.push(count);
      } else if (treatmentUsers.has(userId)) {
        treatmentValues.push(count);
      }
    }

    const controlMean = controlValues.length > 0
      ? controlValues.reduce((a, b) => a + b, 0) / controlValues.length
      : 0;
    const treatmentMean = treatmentValues.length > 0
      ? treatmentValues.reduce((a, b) => a + b, 0) / treatmentValues.length
      : 0;

    const controlVariance = this.calculateVariance(controlValues, controlMean);
    const treatmentVariance = this.calculateVariance(treatmentValues, treatmentMean);

    const pValue = this.performTTest(
      controlValues,
      treatmentValues,
      controlMean,
      treatmentMean,
      controlVariance,
      treatmentVariance
    );

    const se = Math.sqrt(
      controlVariance / controlValues.length +
      treatmentVariance / treatmentValues.length
    );
    const marginOfError = 1.96 * se;
    const meanDifference = treatmentMean - controlMean;

    const uplift = controlMean > 0 ? ((treatmentMean - controlMean) / controlMean) * 100 : 0;

    return {
      metricName: eventName,
      controlValue: controlMean,
      treatmentValue: treatmentMean,
      uplift,
      pValue,
      isSignificant: pValue < 0.05,
      confidenceInterval: [meanDifference - marginOfError, meanDifference + marginOfError],
    };
  }

  private calculateVariance(values: number[], mean: number): number {
    if (values.length <= 1) return 0;
    return values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / (values.length - 1);
  }

  private performTTest(
    controlValues: number[],
    treatmentValues: number[],
    controlMean: number,
    treatmentMean: number,
    controlVariance: number,
    treatmentVariance: number
  ): number {
    const n1 = controlValues.length;
    const n2 = treatmentValues.length;

    if (n1 === 0 || n2 === 0) return 1;

    const se = Math.sqrt(controlVariance / n1 + treatmentVariance / n2);
    const tStatistic = (treatmentMean - controlMean) / se;

    const df = Math.pow(controlVariance / n1 + treatmentVariance / n2, 2) /
      (Math.pow(controlVariance / n1, 2) / (n1 - 1) + Math.pow(treatmentVariance / n2, 2) / (n2 - 1));

    const pValue = this.tStatisticToPValue(Math.abs(tStatistic), Math.floor(df));

    return pValue;
  }

  private tStatisticToPValue(t: number, df: number): number {
    const tSquared = t * t;
    const normalApprox = 1 - this.errorFunction(t / Math.sqrt(2));
    return normalApprox;
  }

  private errorFunction(x: number): number {
    const a1 =  0.254829592;
    const a2 = -0.284496736;
    const a3 =  1.421413741;
    const a4 = -1.453152027;
    const a5 =  1.061405429;
    const p  =  0.3275911;

    const sign = x >= 0 ? 1 : -1;
    x = Math.abs(x);
    const t = 1.0 / (1.0 + p * x);
    const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    return sign * y;
  }
}

export const experimentService = new ExperimentService();
