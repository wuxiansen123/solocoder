import { Op } from 'sequelize';
import sequelize from '../config/database';
import zlib from 'zlib';
import { promisify } from 'util';

const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);

const BASELINE_INTERVAL = 10; // 每10个版本创建一个基线
const COMPRESSION_DAYS = 30; // 超过30天的快照压缩

export interface ReleaseChangeItem {
  key: string;
  oldValue: string | null;
  newValue: string | null;
  operationType: 'add' | 'update' | 'delete';
  valueType?: string;
  isSensitive?: boolean;
}

export interface ConfigSnapshot {
  [key: string]: {
    value: string;
    valueType: string;
    isSensitive: boolean;
    version: number;
  };
}

class IncrementalReleaseService {
  async createReleaseItems(releaseId: string, changes: ReleaseChangeItem[]): Promise<void> {
    const models = sequelize.models;
    const items = changes.map(change => ({
      release_id: releaseId,
      config_key: change.key,
      old_value: change.oldValue,
      new_value: change.newValue,
      operation_type: change.operationType,
      value_type: change.valueType,
      is_sensitive: change.isSensitive,
    }));
    await models.config_release_items.bulkCreate(items);
  }

  async getReleaseChanges(releaseId: string): Promise<ReleaseChangeItem[]> {
    const models = sequelize.models;
    const items = await models.config_release_items.findAll({
      where: { release_id: releaseId },
      order: [['config_key', 'ASC']],
    });
    return items.map((item: any) => ({
      key: item.config_key,
      oldValue: item.old_value,
      newValue: item.new_value,
      operationType: item.operation_type,
      valueType: item.value_type,
      isSensitive: item.is_sensitive,
    }));
  }

  async compareVersions(appId: string, envId: string, version1: string, version2: string): Promise<ReleaseChangeItem[]> {
    const models = sequelize.models;
    const release1 = await models.config_releases.findOne({
      where: { app_id: appId, env_id: envId, version: version1 },
    });
    const release2 = await models.config_releases.findOne({
      where: { app_id: appId, env_id: envId, version: version2 },
    });
    if (!release1 || !release2) {
      throw new Error('One or both releases not found');
    }
    const changes1 = await this.getReleaseChanges(release1.id);
    const changes2 = await this.getReleaseChanges(release2.id);
    const map1 = new Map(changes1.map(c => [c.key, c]));
    const map2 = new Map(changes2.map(c => [c.key, c]));
    const diff: ReleaseChangeItem[] = [];
    const allKeys = new Set([...map1.keys(), ...map2.keys()]);
    for (const key of allKeys) {
      const c1 = map1.get(key);
      const c2 = map2.get(key);
      if (!c1 && c2) {
        diff.push({ key, oldValue: null, newValue: c2.newValue, operationType: 'add', valueType: c2.valueType, isSensitive: c2.isSensitive });
      } else if (c1 && !c2) {
        diff.push({ key, oldValue: c1.newValue, newValue: null, operationType: 'delete', valueType: c1.valueType, isSensitive: c1.isSensitive });
      } else if (c1 && c2 && c1.newValue !== c2.newValue) {
        diff.push({ key, oldValue: c1.newValue, newValue: c2.newValue, operationType: 'update', valueType: c2.valueType, isSensitive: c2.isSensitive });
      }
    }
    return diff;
  }

  async getVersionSnapshot(appId: string, envId: string, version: string): Promise<ConfigSnapshot> {
    const models = sequelize.models;
    const baseline = await models.config_baseline_snapshots.findOne({
      where: { app_id: appId, env_id: envId },
      order: [['created_at', 'DESC']],
    });
    const targetRelease = await models.config_releases.findOne({
      where: { app_id: appId, env_id: envId, version },
    });
    if (!targetRelease) {
      throw new Error('Release not found');
    }
    let snapshot: ConfigSnapshot = {};
    if (baseline) {
      snapshot = await this.loadBaselineSnapshot(baseline);
    }
    const releases = await models.config_releases.findAll({
      where: {
        app_id: appId,
        env_id: envId,
        created_at: { [Op.gt]: baseline ? baseline.created_at : new Date(0) },
      },
      order: [['created_at', 'ASC']],
    });
    for (const release of releases) {
      const changes = await this.getReleaseChanges(release.id);
      for (const change of changes) {
        if (change.operationType === 'delete') {
          delete snapshot[change.key];
        } else {
          snapshot[change.key] = {
            value: change.newValue || '',
            valueType: change.valueType || 'string',
            isSensitive: change.isSensitive || false,
            version: release.id,
          };
        }
      }
      if (release.version === version) break;
    }
    return snapshot;
  }

  private async loadBaselineSnapshot(baseline: any): Promise<ConfigSnapshot> {
    let configSnapshot = baseline.config_snapshot;
    if (baseline.is_compressed) {
      const buffer = Buffer.from(configSnapshot, 'base64');
      const decompressed = await gunzip(buffer);
      configSnapshot = JSON.parse(decompressed.toString());
    }
    return configSnapshot;
  }

  async createBaselineIfNeeded(appId: string, envId: string, version: string): Promise<void> {
    const models = sequelize.models;
    const releaseCount = await models.config_releases.count({
      where: { app_id: appId, env_id: envId, is_baseline: false },
    });
    if (releaseCount >= BASELINE_INTERVAL) {
      const releases = await models.config_releases.findAll({
        where: { app_id: appId, env_id: envId },
        order: [['created_at', 'DESC']],
        limit: BASELINE_INTERVAL,
      });
      const fromVersion = releases[releases.length - 1].version;
      const toVersion = releases[0].version;
      const snapshot = await this.getVersionSnapshot(appId, envId, version);
      let isCompressed = false;
      let snapshotData: any = snapshot;
      const ageDays = (Date.now() - new Date(releases[0].created_at).getTime()) / (1000 * 60 * 60 * 24);
      if (ageDays > COMPRESSION_DAYS) {
        const compressed = await gzip(Buffer.from(JSON.stringify(snapshot)));
        snapshotData = compressed.toString('base64');
        isCompressed = true;
      }
      await models.config_baseline_snapshots.create({
        app_id: appId,
        env_id: envId,
        baseline_version: version,
        from_version: fromVersion,
        to_version: toVersion,
        config_snapshot: snapshotData,
        is_compressed: isCompressed,
      });
      await models.config_releases.update(
        { is_baseline: true },
        { where: { id: releases[0].id } }
      );
    }
  }

  calculateDiff(oldConfigs: any[], newConfigs: any[]): ReleaseChangeItem[] {
    const oldMap = new Map(oldConfigs.map(c => [c.key, c]));
    const newMap = new Map(newConfigs.map(c => [c.key, c]));
    const changes: ReleaseChangeItem[] = [];
    for (const [key, newConfig] of newMap) {
      const oldConfig = oldMap.get(key);
      if (!oldConfig) {
        changes.push({
          key,
          oldValue: null,
          newValue: newConfig.value,
          operationType: 'add',
          valueType: newConfig.value_type,
          isSensitive: newConfig.is_sensitive,
        });
      } else if (oldConfig.value !== newConfig.value) {
        changes.push({
          key,
          oldValue: oldConfig.value,
          newValue: newConfig.value,
          operationType: 'update',
          valueType: newConfig.value_type,
          isSensitive: newConfig.is_sensitive,
        });
      }
      oldMap.delete(key);
    }
    for (const [key, oldConfig] of oldMap) {
      changes.push({
        key,
        oldValue: oldConfig.value,
        newValue: null,
        operationType: 'delete',
        valueType: oldConfig.value_type,
        isSensitive: oldConfig.is_sensitive,
      });
    }
    return changes;
  }
}

export default new IncrementalReleaseService();
