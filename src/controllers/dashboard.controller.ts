import { Request, Response } from 'express';
import { Dashboard } from '../models';
import esClient from '../config/elasticsearch';

export const getDashboards = async (req: Request, res: Response) => {
  try {
    const dashboards = await Dashboard.findAll({
      order: [['createdAt', 'DESC']]
    });

    res.json(dashboards);
  } catch (error) {
    console.error('Error getting dashboards:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getDashboard = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const dashboard = await Dashboard.findByPk(id);

    if (!dashboard) {
      return res.status(404).json({ error: 'Dashboard not found' });
    }

    res.json(dashboard);
  } catch (error) {
    console.error('Error getting dashboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createDashboard = async (req: Request, res: Response) => {
  try {
    const { name, description, layout, refreshInterval } = req.body;

    const dashboard = await Dashboard.create({
      name,
      description,
      layout: layout || { panels: [] },
      refreshInterval: refreshInterval || 60
    });

    res.status(201).json(dashboard);
  } catch (error) {
    console.error('Error creating dashboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateDashboard = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, layout, refreshInterval } = req.body;

    const dashboard = await Dashboard.findByPk(id);
    if (!dashboard) {
      return res.status(404).json({ error: 'Dashboard not found' });
    }

    await dashboard.update({ name, description, layout, refreshInterval });
    res.json(dashboard);
  } catch (error) {
    console.error('Error updating dashboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteDashboard = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const dashboard = await Dashboard.findByPk(id);
    if (!dashboard) {
      return res.status(404).json({ error: 'Dashboard not found' });
    }

    await dashboard.destroy();
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting dashboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const postProcessTimeBuckets = (buckets: any[], startTime: Date, endTime: Date) => {
  const mergedBuckets = new Map<number, any>();

  for (const bucket of buckets) {
    const bucketTime = bucket.key;
    
    if (mergedBuckets.has(bucketTime)) {
      const existing = mergedBuckets.get(bucketTime)!;
      existing.doc_count += bucket.doc_count;
      if (bucket.by_level?.buckets) {
        for (const levelBucket of bucket.by_level.buckets) {
          const existingLevel = existing.by_level.buckets.find((b: any) => b.key === levelBucket.key);
          if (existingLevel) {
            existingLevel.doc_count += levelBucket.doc_count;
          } else {
            existing.by_level.buckets.push({ ...levelBucket });
          }
        }
      }
    } else {
      mergedBuckets.set(bucketTime, { ...bucket });
    }
  }

  return Array.from(mergedBuckets.values())
    .sort((a, b) => a.key - b.key)
    .filter(bucket => {
      const bucketTime = bucket.key;
      return bucketTime >= startTime.getTime() && bucketTime <= endTime.getTime();
    });
};

const executePanelQuery = async (panel: any): Promise<any> => {
  const { type, query } = panel;
  const field = query?.field || '@timestamp';
  const size = query?.size || 10;

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  const baseQuery: any = {
    index: 'log-*',
    size: 0,
    query: {
      range: {
        '@timestamp': {
          gte: oneHourAgo.toISOString(),
          lte: now.toISOString()
        }
      }
    }
  };

  try {
    switch (type) {
      case 'time_series': {
        const interval = query?.interval || '1m';
        const intervalUnit = interval.match(/\d+([a-z]+)/i)?.[1] || 'm';
        
        const dateHistogram: any = {
          field,
          time_zone: '+08:00',
          format: 'yyyy-MM-dd HH:mm:ss',
          min_doc_count: 0,
          extended_bounds: {
            min: oneHourAgo.toISOString(),
            max: now.toISOString()
          }
        };

        if (intervalUnit === 'd' || intervalUnit === 'day' || intervalUnit === 'h' || intervalUnit === 'hour') {
          dateHistogram.calendar_interval = interval;
        } else {
          dateHistogram.fixed_interval = interval;
        }

        const result = await esClient.search({
          ...baseQuery,
          aggs: {
            time_series: {
              date_histogram: dateHistogram,
              aggs: {
                by_level: {
                  terms: {
                    field: 'level',
                    size: 5
                  }
                }
              }
            }
          }
        });

        const buckets = postProcessTimeBuckets(
          (result.aggregations as any)?.time_series?.buckets || [],
          oneHourAgo,
          now
        );

        return {
          type: 'time_series',
          data: buckets.map((bucket: any) => ({
            timestamp: bucket.key_as_string,
            count: bucket.doc_count,
            byLevel: bucket.by_level?.buckets?.reduce((acc: any, b: any) => {
              acc[b.key] = b.doc_count;
              return acc;
            }, {}) || {}
          }))
        };
      }

      case 'top_n': {
        const result = await esClient.search({
          ...baseQuery,
          aggs: {
            top_values: {
              terms: {
                field,
                size
              }
            }
          }
        });

        const buckets = (result.aggregations as any)?.top_values?.buckets || [];
        return {
          type: 'top_n',
          field,
          data: buckets.map((bucket: any) => ({
            value: bucket.key,
            count: bucket.doc_count
          }))
        };
      }

      case 'count_card': {
        const result = await esClient.count({
          index: 'log-*',
          query: baseQuery.query
        });

        const levelResult = await esClient.search({
          ...baseQuery,
          aggs: {
            by_level: {
              terms: {
                field: 'level',
                size: 5
              }
            }
          }
        });

        const levelBuckets = (levelResult.aggregations as any)?.by_level?.buckets || [];
        const errorCount = levelBuckets.find((b: any) => b.key === 'ERROR')?.doc_count || 0;
        const warnCount = levelBuckets.find((b: any) => b.key === 'WARN')?.doc_count || 0;

        return {
          type: 'count_card',
          total: result.count,
          errors: errorCount,
          warnings: warnCount,
          timeRange: 'last 1 hour'
        };
      }

      case 'pie_chart': {
        const result = await esClient.search({
          ...baseQuery,
          aggs: {
            pie_data: {
              terms: {
                field,
                size
              }
            }
          }
        });

        const buckets = (result.aggregations as any)?.pie_data?.buckets || [];
        return {
          type: 'pie_chart',
          field,
          data: buckets.map((bucket: any) => ({
            name: bucket.key,
            value: bucket.doc_count
          }))
        };
      }

      case 'table': {
        const result = await esClient.search({
          ...baseQuery,
          size,
          sort: [{ '@timestamp': { order: 'desc' } }],
          _source: ['@timestamp', 'hostname', 'level', 'service', 'message']
        });

        return {
          type: 'table',
          data: result.hits.hits.map((hit: any) => ({
            id: hit._id,
            ...hit._source
          }))
        };
      }

      default:
        return { type: 'unknown', error: 'Unsupported panel type' };
    }
  } catch (error) {
    console.error('Error executing panel query:', error);
    return { type, error: 'Query execution failed' };
  }
};

export const renderDashboard = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { timeRange } = req.body;

    const dashboard = await Dashboard.findByPk(id);
    if (!dashboard) {
      return res.status(404).json({ error: 'Dashboard not found' });
    }

    const panels = (dashboard.layout as any)?.panels || [];

    const panelResults = await Promise.all(
      panels.map(async (panel: any) => {
        const result = await executePanelQuery(panel);
        return {
          ...panel,
          data: result
        };
      })
    );

    res.json({
      id: dashboard.id,
      name: dashboard.name,
      description: dashboard.description,
      refreshInterval: dashboard.refreshInterval,
      panels: panelResults,
      renderedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error rendering dashboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getDefaultDashboard = async (req: Request, res: Response) => {
  try {
    const defaultPanels = [
      {
        id: 'panel-1',
        type: 'count_card',
        title: '日志统计',
        query: {},
        position: { x: 0, y: 0 },
        size: { w: 6, h: 4 }
      },
      {
        id: 'panel-2',
        type: 'time_series',
        title: '日志时间分布',
        query: { field: '@timestamp', interval: '5m' },
        position: { x: 6, y: 0 },
        size: { w: 18, h: 8 }
      },
      {
        id: 'panel-3',
        type: 'pie_chart',
        title: '日志级别分布',
        query: { field: 'level' },
        position: { x: 0, y: 4 },
        size: { w: 6, h: 8 }
      },
      {
        id: 'panel-4',
        type: 'top_n',
        title: 'TOP 服务日志量',
        query: { field: 'service', size: 10 },
        position: { x: 6, y: 8 },
        size: { w: 12, h: 8 }
      },
      {
        id: 'panel-5',
        type: 'table',
        title: '最近日志',
        query: { size: 20 },
        position: { x: 18, y: 4 },
        size: { w: 6, h: 12 }
      }
    ];

    const panelResults = await Promise.all(
      defaultPanels.map(async (panel: any) => {
        const result = await executePanelQuery(panel);
        return {
          ...panel,
          data: result
        };
      })
    );

    res.json({
      name: '系统概览',
      description: '默认仪表盘，展示系统整体日志概况',
      panels: panelResults,
      renderedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error getting default dashboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
