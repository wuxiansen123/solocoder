import SyncTopology, { TopologyType, ITopologyConfig, ITopologyNode } from '../models/SyncTopology';
import SyncTask from '../models/SyncTask';
import TaskEngine from './TaskEngine';
import logger from '../utils/logger';

export interface ITopologyHealth {
  status: 'healthy' | 'degraded' | 'error';
  totalTasks: number;
  runningTasks: number;
  errorTasks: number;
  avgLatency: number;
  taskDetails: any[];
}

export class TopologyService {
  async createTopology(
    name: string,
    topologyType: TopologyType,
    config: ITopologyConfig
  ): Promise<SyncTopology> {
    this.validateTopologyConfig(config, topologyType);

    const topology = await SyncTopology.create({
      name,
      topologyType,
      config,
      status: 'active',
    });

    logger.info(`Created topology: ${name} (${topologyType})`);
    return topology;
  }

  async updateTopology(
    id: string,
    updates: Partial<{ name: string; config: ITopologyConfig; status: string }>
  ): Promise<SyncTopology> {
    const topology = await SyncTopology.findByPk(id);
    if (!topology) {
      throw new Error('Topology not found');
    }

    if (updates.config) {
      this.validateTopologyConfig(updates.config, topology.topologyType);
    }

    await topology.update(updates);
    return topology;
  }

  async deleteTopology(id: string): Promise<void> {
    const topology = await SyncTopology.findByPk(id);
    if (!topology) {
      throw new Error('Topology not found');
    }

    await topology.destroy();
    logger.info(`Deleted topology: ${id}`);
  }

  async getTopology(id: string): Promise<SyncTopology | null> {
    return await SyncTopology.findByPk(id);
  }

  async getTopologyList(page: number = 1, pageSize: number = 20): Promise<any> {
    return await SyncTopology.findAndCountAll({
      limit: pageSize,
      offset: (page - 1) * pageSize,
      order: [['createdAt', 'DESC']],
    });
  }

  private validateTopologyConfig(config: ITopologyConfig, type: TopologyType): void {
    if (!config.nodes || !config.edges) {
      throw new Error('Invalid config: nodes and edges are required');
    }

    if (type === 'chain') {
      this.detectCycle(config);
    }

    if (type === 'bidirectional') {
      if (config.nodes.length !== 2) {
        throw new Error('Bidirectional topology requires exactly 2 nodes');
      }
    }
  }

  private detectCycle(config: ITopologyConfig): void {
    const visited = new Set<string>();
    const recStack = new Set<string>();

    const adjList = new Map<string, string[]>();
    for (const edge of config.edges) {
      if (!adjList.has(edge.from)) {
        adjList.set(edge.from, []);
      }
      adjList.get(edge.from)!.push(edge.to);
    }

    const dfs = (nodeId: string): boolean => {
      visited.add(nodeId);
      recStack.add(nodeId);

      const neighbors = adjList.get(nodeId) || [];
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          if (dfs(neighbor)) return true;
        } else if (recStack.has(neighbor)) {
          return true;
        }
      }

      recStack.delete(nodeId);
      return false;
    };

    for (const node of config.nodes) {
      if (dfs(node.taskId)) {
        throw new Error('Cycle detected in topology');
      }
    }
  }

  async getTopologyHealth(id: string): Promise<ITopologyHealth> {
    const topology = await SyncTopology.findByPk(id);
    if (!topology) {
      throw new Error('Topology not found');
    }

    const taskIds = topology.config.nodes.map(n => n.taskId);
    const tasks = await SyncTask.findAll({ where: { id: taskIds } });

    let totalLatency = 0;
    let latencyCount = 0;

    const taskDetails = tasks.map(task => {
      const engine = TaskEngine.getTaskEngine(task.id);
      const metrics = engine?.getMetrics() || { latency: 0, tps: 0, totalRows: 0 };

      if (metrics.latency > 0) {
        totalLatency += metrics.latency;
        latencyCount++;
      }

      return {
        taskId: task.id,
        name: task.name,
        status: task.status,
        latency: metrics.latency,
        tps: metrics.tps,
      };
    });

    const runningTasks = taskDetails.filter(t => t.status === 'running').length;
    const errorTasks = taskDetails.filter(t => t.status === 'error').length;

    let status: 'healthy' | 'degraded' | 'error' = 'healthy';
    const avgLatency = latencyCount > 0 ? totalLatency / latencyCount : 0;

    if (errorTasks > 0) {
      status = 'error';
    } else if (avgLatency > 5000 || runningTasks < taskDetails.length * 0.8) {
      status = 'degraded';
    }

    return {
      status,
      totalTasks: tasks.length,
      runningTasks,
      errorTasks,
      avgLatency,
      taskDetails,
    };
  }

  async startTopology(id: string): Promise<void> {
    const topology = await SyncTopology.findByPk(id);
    if (!topology) {
      throw new Error('Topology not found');
    }

    const taskIds = topology.config.nodes.map(n => n.taskId);

    if (topology.topologyType === 'chain') {
      const orderedTasks = this.getOrderedTasks(topology.config);
      for (const taskId of orderedTasks) {
        try {
          await TaskEngine.startTask(taskId);
          await this.waitForStable(taskId);
        } catch (error) {
          logger.error(`Failed to start task ${taskId} in topology ${id}:`, error);
        }
      }
    } else {
      await Promise.all(
        taskIds.map(taskId =>
          TaskEngine.startTask(taskId).catch(err =>
            logger.error(`Failed to start task ${taskId}:`, err)
          )
        )
      );
    }

    await topology.update({ status: 'active' });
    logger.info(`Started topology: ${id}`);
  }

  async stopTopology(id: string): Promise<void> {
    const topology = await SyncTopology.findByPk(id);
    if (!topology) {
      throw new Error('Topology not found');
    }

    const taskIds = topology.config.nodes.map(n => n.taskId);

    if (topology.topologyType === 'chain') {
      const orderedTasks = this.getOrderedTasks(topology.config).reverse();
      for (const taskId of orderedTasks) {
        try {
          await TaskEngine.stopTask(taskId);
        } catch (error) {
          logger.error(`Failed to stop task ${taskId} in topology ${id}:`, error);
        }
      }
    } else {
      await Promise.all(
        taskIds.map(taskId =>
          TaskEngine.stopTask(taskId).catch(err =>
            logger.error(`Failed to stop task ${taskId}:`, err)
          )
        )
      );
    }

    await topology.update({ status: 'inactive' });
    logger.info(`Stopped topology: ${id}`);
  }

  private getOrderedTasks(config: ITopologyConfig): string[] {
    const inDegree = new Map<string, number>();
    const adjList = new Map<string, string[]>();

    for (const node of config.nodes) {
      inDegree.set(node.taskId, 0);
      adjList.set(node.taskId, []);
    }

    for (const edge of config.edges) {
      adjList.get(edge.from)!.push(edge.to);
      inDegree.set(edge.to, (inDegree.get(edge.to) || 0) + 1);
    }

    const queue: string[] = [];
    for (const [nodeId, degree] of inDegree) {
      if (degree === 0) {
        queue.push(nodeId);
      }
    }

    const result: string[] = [];
    while (queue.length > 0) {
      const current = queue.shift()!;
      result.push(current);

      for (const neighbor of adjList.get(current) || []) {
        inDegree.set(neighbor, inDegree.get(neighbor)! - 1);
        if (inDegree.get(neighbor) === 0) {
          queue.push(neighbor);
        }
      }
    }

    return result;
  }

  private async waitForStable(taskId: string, maxWaitMs: number = 30000): Promise<void> {
    const startTime = Date.now();
    while (Date.now() - startTime < maxWaitMs) {
      const engine = TaskEngine.getTaskEngine(taskId);
      const metrics = engine?.getMetrics();
      if (metrics && metrics.tps > 0) {
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

export default new TopologyService();
