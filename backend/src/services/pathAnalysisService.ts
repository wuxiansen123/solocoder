import clickhouse from '../config/clickhouse';
import { Logger } from '../utils/logger';

interface PathNode {
  id: string;
  name: string;
  event_count: number;
  percentage: number;
}

interface PathEdge {
  source: string;
  target: string;
  value: number;
  conversion_rate: number;
}

interface PathAnalysisResult {
  nodes: PathNode[];
  edges: PathEdge[];
  total_events: number;
}

interface PathAnalysisParams {
  startEvent: string;
  startTime: Date;
  endTime: Date;
  maxDepth: number;
  userId?: string;
  cohortId?: string;
  mergeThreshold?: number;
}

class PathAnalysisService {
  async analyzePaths(params: PathAnalysisParams): Promise<PathAnalysisResult> {
    try {
      const {
        startEvent,
        startTime,
        endTime,
        maxDepth = 5,
        userId,
        mergeThreshold = 0.01,
      } = params;

      let whereClause = `
        WHERE event_name = {startEvent: String}
          AND event_time >= {startTime: DateTime}
          AND event_time <= {endTime: DateTime}
      `;

      if (userId) {
        whereClause += ` AND user_id = {userId: String}`;
      }

      const pathQuery = `
        WITH user_event_chains AS (
          SELECT
            user_id,
            arraySort(groupArray(event_time), groupArray(event_name)) as event_chain
          FROM user_events
          WHERE event_time >= {startTime: DateTime}
            AND event_time <= {endTime: DateTime}
          GROUP BY user_id
          HAVING arrayExists(x -> x = {startEvent: String}, event_chain)
        ),
        user_paths AS (
          SELECT
            user_id,
            arraySlice(event_chain, arrayFirstIndex(x -> x = {startEvent: String}, event_chain), {maxDepth: UInt32}) as path
          FROM user_event_chains
        )
        SELECT
          path,
          count() as path_count
        FROM user_paths
        WHERE length(path) >= 1
        GROUP BY path
        ORDER BY path_count DESC
      `;

      const result = await clickhouse.query({
        query: pathQuery,
        query_params: {
          startEvent,
          startTime: startTime.toISOString().slice(0, 19).replace('T', ' '),
          endTime: endTime.toISOString().slice(0, 19).replace('T', ' '),
          maxDepth,
          userId: userId || '',
        },
      });

      const data = await result.json();

      const nodeMap = new Map<string, { count: number; name: string }>();
      const edgeMap = new Map<string, { source: string; target: string; value: number }>();

      let totalEvents = 0;

      for (const row of data.data) {
        const path = JSON.parse(row.path);
        const count = parseInt(row.path_count);
        totalEvents += count;

        for (let i = 0; i < path.length; i++) {
          const nodeName = path[i];
          const nodeId = `step_${i}_${nodeName}`;

          if (!nodeMap.has(nodeId)) {
            nodeMap.set(nodeId, { count: 0, name: nodeName });
          }
          nodeMap.get(nodeId)!.count += count;

          if (i < path.length - 1) {
            const sourceId = `step_${i}_${nodeName}`;
            const targetId = `step_${i + 1}_${path[i + 1]}`;
            const edgeKey = `${sourceId}->${targetId}`;

            if (!edgeMap.has(edgeKey)) {
              edgeMap.set(edgeKey, { source: sourceId, target: targetId, value: 0 });
            }
            edgeMap.get(edgeKey)!.value += count;
          }
        }
      }

      let nodes = Array.from(nodeMap.entries()).map(([id, node]) => ({
        id,
        name: node.name,
        event_count: node.count,
        percentage: (node.count / totalEvents) * 100,
      }));

      const otherNodeIds: string[] = [];

      for (let depth = 1; depth < maxDepth; depth++) {
        const depthNodes = nodes.filter(n => n.id.startsWith(`step_${depth}_`));
        const threshold = totalEvents * mergeThreshold;

        for (const node of depthNodes) {
          if (node.event_count < threshold) {
            otherNodeIds.push(node.id);
          }
        }
      }

      if (otherNodeIds.length > 0) {
        const otherNode: PathNode = {
          id: 'other',
          name: '其他',
          event_count: 0,
          percentage: 0,
        };

        for (const nodeId of otherNodeIds) {
          const node = nodes.find(n => n.id === nodeId);
          if (node) {
            otherNode.event_count += node.event_count;
          }
        }
        otherNode.percentage = (otherNode.event_count / totalEvents) * 100;

        nodes = nodes.filter(n => !otherNodeIds.includes(n.id));
        if (otherNode.event_count > 0) {
          nodes.push(otherNode);
        }

        const updatedEdges: PathEdge[] = [];
        for (const edge of edgeMap.values()) {
          let source = edge.source;
          let target = edge.target;

          if (otherNodeIds.includes(edge.source)) {
            source = 'other';
          }
          if (otherNodeIds.includes(edge.target)) {
            target = 'other';
          }

          if (source !== target) {
            const existing = updatedEdges.find(e => e.source === source && e.target === target);
            if (existing) {
              existing.value += edge.value;
            } else {
              updatedEdges.push({ source, target, value: edge.value, conversion_rate: 0 });
            }
          }
        }

        edgeMap.clear();
        for (const edge of updatedEdges) {
          edgeMap.set(`${edge.source}->${edge.target}`, edge);
        }
      }

      const edges: PathEdge[] = [];
      for (const edge of edgeMap.values()) {
        const sourceNode = nodes.find(n => n.id === edge.source);
        if (sourceNode && sourceNode.event_count > 0) {
          const conversionRate = (edge.value / sourceNode.event_count) * 100;
          edges.push({
            ...edge,
            conversion_rate: conversionRate,
          });
        }
      }

      return {
        nodes,
        edges,
        total_events: totalEvents,
      };
    } catch (error) {
      Logger.error('[PathAnalysisService] 路径分析失败', error);
      throw error;
    }
  }

  async getTopPaths(params: PathAnalysisParams, limit: number = 20): Promise<any[]> {
    try {
      const { startEvent, startTime, endTime, maxDepth = 5, userId } = params;

      const pathQuery = `
        WITH user_event_chains AS (
          SELECT
            user_id,
            arraySort(groupArray(event_time), groupArray(event_name)) as event_chain
          FROM user_events
          WHERE event_time >= {startTime: DateTime}
            AND event_time <= {endTime: DateTime}
          GROUP BY user_id
          HAVING arrayExists(x -> x = {startEvent: String}, event_chain)
        ),
        user_paths AS (
          SELECT
            user_id,
            arraySlice(event_chain, arrayFirstIndex(x -> x = {startEvent: String}, event_chain), {maxDepth: UInt32}) as path
          FROM user_event_chains
        )
        SELECT
          path,
          count() as path_count
        FROM user_paths
        WHERE length(path) >= 1
        GROUP BY path
        ORDER BY path_count DESC
        LIMIT {limit: UInt32}
      `;

      const result = await clickhouse.query({
        query: pathQuery,
        query_params: {
          startEvent,
          startTime: startTime.toISOString().slice(0, 19).replace('T', ' '),
          endTime: endTime.toISOString().slice(0, 19).replace('T', ' '),
          maxDepth,
          userId: userId || '',
          limit,
        },
      });

      const data = await result.json();

      return data.data.map((row: any) => ({
        path: JSON.parse(row.path),
        count: parseInt(row.path_count),
      }));
    } catch (error) {
      Logger.error('[PathAnalysisService] 获取顶级路径失败', error);
      throw error;
    }
  }
}

export const pathAnalysisService = new PathAnalysisService();
