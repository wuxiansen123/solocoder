import { clickhouseClient } from '../config/clickhouse';
import Cohort from '../models/Cohort';
import CohortMember from '../models/CohortMember';
import CohortCalculationTemp from '../models/CohortCalculationTemp';
import CohortCalculationBatch from '../models/CohortCalculationBatch';
import User from '../models/User';
import sequelize from '../config/database';
import { v4 as uuidv4 } from 'uuid';
import { Op, QueryTypes, Transaction } from 'sequelize';

interface CohortRule {
  type: 'event' | 'attribute';
  eventName?: string;
  propertyKey?: string;
  operator?: string;
  value?: any;
  aggregation?: 'count' | 'sum';
  timeRange?: {
    days: number;
  };
}

class CohortService {
  private readonly MAX_MEMORY_BYTES = 200 * 1024 * 1024;
  private readonly BATCH_SIZE = 5000;
  private readonly UUID_SIZE_BYTES = 36;

  async calculateCohort(cohortId: string): Promise<{ success: boolean; userCount: number; error?: string }> {
    const batchId = uuidv4();
    const transaction = await sequelize.transaction();

    try {
      const cohort = await Cohort.findByPk(cohortId, { transaction });
      if (!cohort) {
        await transaction.rollback();
        return { success: false, userCount: 0, error: 'Cohort not found' };
      }

      const batch = await CohortCalculationBatch.create(
        {
          cohortId,
          batchId,
          status: 'running',
          stage: 'initializing',
        },
        { transaction }
      );

      const rules = cohort.rules as CohortRule[];

      await batch.update({ stage: 'events' }, { transaction });

      const eventUserIds = await this.calculateEventConditions(
        cohortId,
        batchId,
        rules.filter((r) => r.type === 'event'),
        transaction
      );

      await batch.update(
        {
          stage: 'attributes',
          totalUsersEstimated: eventUserIds.size,
        },
        { transaction }
      );

      const finalUserIds = await this.calculateAttributeConditions(
        cohortId,
        batchId,
        rules.filter((r) => r.type === 'attribute'),
        eventUserIds,
        transaction
      );

      await batch.update(
        {
          stage: 'committing',
          totalUsersProcessed: finalUserIds.size,
        },
        { transaction }
      );

      await this.commitCohortMembers(cohortId, batchId, finalUserIds, transaction);

      await cohort.update(
        {
          status: 'ready',
          estimatedCount: finalUserIds.size,
          lastSuccessfulCalculation: new Date(),
          lastCalculationError: null,
        },
        { transaction }
      );

      await batch.update(
        {
          status: 'completed',
          completedAt: new Date(),
        },
        { transaction }
      );

      await transaction.commit();

      return { success: true, userCount: finalUserIds.size };
    } catch (error: any) {
      await transaction.rollback();

      await this.cleanupTempData(cohortId, batchId);

      await Cohort.update(
        {
          status: 'failed',
          lastCalculationError: error.message,
        },
        { where: { id: cohortId } }
      );

      await CohortCalculationBatch.update(
        {
          status: 'failed',
          errorMessage: error.message,
          completedAt: new Date(),
        },
        { where: { cohortId, id: batchId } }
      );

      return { success: false, userCount: 0, error: error.message };
    }
  }

  private async calculateEventConditions(
    cohortId: string,
    batchId: string,
    eventRules: CohortRule[],
    transaction: Transaction
  ): Promise<Set<string>> {
    if (eventRules.length === 0) {
      return new Set();
    }

    let resultUserIds: Set<string> | null = null;

    for (const rule of eventRules) {
      const ruleUserIds = await this.fetchEventUsersBatch(rule);

      if (resultUserIds === null) {
        resultUserIds = ruleUserIds;
      } else {
        resultUserIds = new Set([...resultUserIds].filter((x) => ruleUserIds.has(x)));
      }

      if (resultUserIds.size === 0) {
        break;
      }

      await this.insertTempUsersBatch(
        cohortId,
        batchId,
        [...resultUserIds],
        'events',
        transaction
      );
    }

    return resultUserIds ?? new Set();
  }

  private async fetchEventUsersBatch(rule: CohortRule): Promise<Set<string>> {
    const userIds = new Set<string>();
    let offset = 0;
    const days = rule.timeRange?.days || 30;
    const startTime = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    while (true) {
      const query = `
        SELECT DISTINCT COALESCE(user_id, anonymous_id) AS unified_user_id
        FROM user_events
        WHERE
            event_name = {eventName}
            AND event_time >= {startTime: DateTime}
        LIMIT {limit} OFFSET {offset}
      `;

      const result = await clickhouseClient.query({
        query,
        query_params: {
          eventName: rule.eventName!,
          startTime: startTime.toISOString(),
          limit: this.BATCH_SIZE,
          offset,
        },
        format: 'JSONEachRow',
      });

      const rows = await result.json();

      if (rows.length === 0) {
        break;
      }

      for (const row of rows) {
        userIds.add(row.unified_user_id);
      }

      const estimatedMemory = userIds.size * this.UUID_SIZE_BYTES;
      if (estimatedMemory > this.MAX_MEMORY_BYTES) {
        throw new Error(`Memory limit exceeded: ${estimatedMemory} bytes > ${this.MAX_MEMORY_BYTES} bytes`);
      }

      offset += this.BATCH_SIZE;

      if (rows.length < this.BATCH_SIZE) {
        break;
      }
    }

    return userIds;
  }

  private async calculateAttributeConditions(
    cohortId: string,
    batchId: string,
    attributeRules: CohortRule[],
    candidateUserIds: Set<string>,
    transaction: Transaction
  ): Promise<Set<string>> {
    if (attributeRules.length === 0) {
      return candidateUserIds;
    }

    if (candidateUserIds.size === 0) {
      return new Set();
    }

    const userIdsArray = [...candidateUserIds];
    const finalUserIds = new Set<string>();

    for (let i = 0; i < userIdsArray.length; i += this.BATCH_SIZE) {
      const batch = userIdsArray.slice(i, i + this.BATCH_SIZE);

      const whereClause: any = {
        unifiedUserId: {
          [Op.in]: batch,
        },
      };

      for (const rule of attributeRules) {
        if (rule.propertyKey && rule.operator && rule.value !== undefined) {
          const key = `properties.${rule.propertyKey}` as any;

          switch (rule.operator) {
            case 'equals':
              whereClause[key] = rule.value;
              break;
            case 'not_equals':
              whereClause[key] = { [Op.ne]: rule.value };
              break;
            case 'greater_than':
              whereClause[key] = { [Op.gt]: rule.value };
              break;
            case 'less_than':
              whereClause[key] = { [Op.lt]: rule.value };
              break;
            case 'contains':
              whereClause[key] = { [Op.like]: `%${rule.value}%` };
              break;
            case 'starts_with':
              whereClause[key] = { [Op.like]: `${rule.value}%` };
              break;
            case 'in':
              whereClause[key] = { [Op.in]: Array.isArray(rule.value) ? rule.value : [rule.value] };
              break;
          }
        }
      }

      const users = await User.findAll({
        where: whereClause,
        attributes: ['unifiedUserId'],
        transaction,
      });

      for (const user of users) {
        finalUserIds.add(user.unifiedUserId);
      }

      await this.insertTempUsersBatch(
        cohortId,
        batchId,
        [...finalUserIds].slice(i, i + this.BATCH_SIZE),
        'attributes',
        transaction
      );
    }

    return finalUserIds;
  }

  private async insertTempUsersBatch(
    cohortId: string,
    batchId: string,
    userIds: string[],
    stage: 'events' | 'attributes' | 'final',
    transaction: Transaction
  ): Promise<void> {
    if (userIds.length === 0) {
      return;
    }

    const records = userIds.map((userId) => ({
      cohortId,
      batchId,
      unifiedUserId: userId,
      matchedRules: [],
      calculationStage: stage,
    }));

    await CohortCalculationTemp.bulkCreate(records, {
      transaction,
      ignoreDuplicates: true,
    });
  }

  private async commitCohortMembers(
    cohortId: string,
    batchId: string,
    userIds: Set<string>,
    transaction: Transaction
  ): Promise<void> {
    await CohortMember.destroy({
      where: { cohortId },
      transaction,
    });

    const userIdsArray = [...userIds];

    for (let i = 0; i < userIdsArray.length; i += this.BATCH_SIZE) {
      const batch = userIdsArray.slice(i, i + this.BATCH_SIZE);

      const records = batch.map((userId) => ({
        cohortId,
        unifiedUserId: userId,
        joinedAt: new Date(),
      }));

      await CohortMember.bulkCreate(records, {
        transaction,
        ignoreDuplicates: true,
      });
    }
  }

  private async cleanupTempData(cohortId: string, batchId: string): Promise<void> {
    try {
      await CohortCalculationTemp.destroy({
        where: { cohortId, batchId },
      });
    } catch (error) {
      console.error('Failed to cleanup temp data:', error);
    }
  }

  async getCohortMembers(
    cohortId: string,
    page: number = 1,
    pageSize: number = 100
  ): Promise<{ users: any[]; total: number }> {
    const offset = (page - 1) * pageSize;

    const { count, rows } = await CohortMember.findAndCountAll({
      where: { cohortId },
      order: [['joinedAt', 'DESC']],
      limit: pageSize,
      offset,
    });

    return {
      users: rows,
      total: count,
    };
  }

  async getCalculationHistory(
    cohortId: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ batches: any[]; total: number }> {
    const offset = (page - 1) * pageSize;

    const { count, rows } = await CohortCalculationBatch.findAndCountAll({
      where: { cohortId },
      order: [['createdAt', 'DESC']],
      limit: pageSize,
      offset,
    });

    return {
      batches: rows,
      total: count,
    };
  }

  async recoverFailedCalculations(): Promise<void> {
    const runningBatches = await CohortCalculationBatch.findAll({
      where: {
        status: 'running',
        startedAt: {
          [Op.lt]: new Date(Date.now() - 2 * 60 * 60 * 1000),
        },
      },
    });

    for (const batch of runningBatches) {
      await batch.update({
        status: 'failed',
        errorMessage: 'Calculation timed out',
        completedAt: new Date(),
      });

      await this.cleanupTempData(batch.cohortId, batch.id);

      await Cohort.update(
        {
          status: 'failed',
          lastCalculationError: 'Calculation timed out',
        },
        { where: { id: batch.cohortId } }
      );
    }
  }
}

export default new CohortService();
