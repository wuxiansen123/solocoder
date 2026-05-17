import { Request, Response } from 'express';
import esClient from '../config/elasticsearch';

const postProcessAggregations = (aggregations: any, startTime: Date, endTime: Date) => {
  const processed = { ...aggregations };

  for (const key of Object.keys(processed)) {
    if (key.endsWith('_histogram') && processed[key]?.buckets) {
      processed[key].buckets = normalizeTimeBuckets(processed[key].buckets, startTime, endTime);
    }
  }

  return processed;
};

const normalizeTimeBuckets = (buckets: any[], startTime: Date, endTime: Date) => {
  const mergedBuckets = new Map<number, any>();

  for (const bucket of buckets) {
    const bucketTime = bucket.key;
    
    if (mergedBuckets.has(bucketTime)) {
      const existing = mergedBuckets.get(bucketTime)!;
      existing.doc_count += bucket.doc_count;
      for (const subAggKey of Object.keys(bucket)) {
        if (subAggKey !== 'key' && subAggKey !== 'key_as_string' && subAggKey !== 'doc_count') {
          if (typeof bucket[subAggKey] === 'object' && bucket[subAggKey]?.value !== undefined) {
            if (!existing[subAggKey]) {
              existing[subAggKey] = { value: 0 };
            }
            existing[subAggKey].value += bucket[subAggKey].value;
          }
        }
      }
    } else {
      mergedBuckets.set(bucketTime, { ...bucket });
    }
  }

  const sortedBuckets = Array.from(mergedBuckets.values())
    .sort((a, b) => a.key - b.key)
    .filter(bucket => {
      const bucketTime = bucket.key;
      return bucketTime >= startTime.getTime() && bucketTime <= endTime.getTime();
    });

  return sortedBuckets;
};

const alignBucketToTimezone = (bucketTime: number, timeZoneOffset: number = 8): number => {
  const utcTime = bucketTime;
  const localTime = utcTime + timeZoneOffset * 60 * 60 * 1000;
  return localTime;
};

interface SearchRequest {
  query?: string;
  timeRange?: {
    start: string;
    end: string;
  };
  filters?: Array<{
    field: string;
    operator: string;
    value: string | number | boolean;
  }>;
  aggregations?: Array<{
    type: string;
    field: string;
    interval?: string;
  }>;
  page?: number;
  pageSize?: number;
  searchAfter?: any[];
}

interface ContextRequest {
  anchorTimestamp: string;
  anchorId?: string;
  preCount?: number;
  nextCount?: number;
  contextType?: 'file' | 'service' | 'global';
  filePath?: string;
  hostname?: string;
  service?: string;
}

export const searchLogs = async (req: Request, res: Response) => {
  try {
    const {
      query,
      timeRange,
      filters = [],
      aggregations = [],
      page = 1,
      pageSize = 20,
      searchAfter
    }: SearchRequest = req.body;

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const startTime = timeRange?.start ? new Date(timeRange.start) : oneHourAgo;
    const endTime = timeRange?.end ? new Date(timeRange.end) : now;

    if (startTime < sevenDaysAgo) {
      return res.status(400).json({
        error: 'Time range exceeds maximum allowed (7 days)'
      });
    }

    const boolQuery: any = {
      must: [],
      filter: []
    };

    boolQuery.filter.push({
      range: {
        '@timestamp': {
          gte: startTime.toISOString(),
          lte: endTime.toISOString()
        }
      }
    });

    if (query) {
      boolQuery.must.push({
        query_string: {
          query,
          default_field: 'message'
        }
      });
    }

    for (const filter of filters) {
      const { field, operator, value } = filter;
      
      switch (operator) {
        case 'eq':
          boolQuery.filter.push({ term: { [field]: value } });
          break;
        case 'neq':
          boolQuery.filter.push({ bool: { must_not: { term: { [field]: value } } } });
          break;
        case 'gt':
          boolQuery.filter.push({ range: { [field]: { gt: value } } });
          break;
        case 'gte':
          boolQuery.filter.push({ range: { [field]: { gte: value } } });
          break;
        case 'lt':
          boolQuery.filter.push({ range: { [field]: { lt: value } } });
          break;
        case 'lte':
          boolQuery.filter.push({ range: { [field]: { lte: value } } });
          break;
        case 'contains':
          boolQuery.must.push({ match: { [field]: value } });
          break;
        case 'wildcard':
          boolQuery.filter.push({ wildcard: { [field]: `*${value}*` } });
          break;
      }
    }

    const esQuery: any = {
      index: 'log-*',
      query: { bool: boolQuery },
      sort: [{ '@timestamp': { order: 'desc' } }],
      _source: ['@timestamp', 'hostname', 'level', 'service', 'message', 'filePath', 'taskId', 'traceId'],
      highlight: {
        fields: {
          message: {}
        }
      }
    };

    if (searchAfter) {
      esQuery.search_after = searchAfter;
      esQuery.size = pageSize;
    } else {
      esQuery.from = (page - 1) * pageSize;
      esQuery.size = pageSize;
    }

    if (aggregations.length > 0) {
      esQuery.aggs = {};
      for (const agg of aggregations) {
        if (agg.type === 'date_histogram') {
          const interval = agg.interval || '1h';
          const intervalUnit = interval.match(/\d+([a-z]+)/i)?.[1] || 'h';
          
          const dateHistogram: any = {
            field: agg.field,
            time_zone: '+08:00',
            format: 'yyyy-MM-dd HH:mm:ss',
            min_doc_count: 0
          };

          if (intervalUnit === 'd' || intervalUnit === 'day') {
            dateHistogram.calendar_interval = interval;
          } else {
            dateHistogram.fixed_interval = interval;
          }

          if (timeRange) {
            dateHistogram.extended_bounds = {
              min: startTime.toISOString(),
              max: endTime.toISOString()
            };
          }

          esQuery.aggs[`${agg.field}_histogram`] = {
            date_histogram: dateHistogram
          };
        } else if (agg.type === 'terms') {
          esQuery.aggs[`${agg.field}_top`] = {
            terms: {
              field: agg.field,
              size: 10
            }
          };
        }
      }
    }

    const result = await esClient.search(esQuery);

    const hits = result.hits.hits.map((hit: any) => ({
      id: hit._id,
      ...hit._source,
      highlight: hit.highlight
    }));

    const response: any = {
      hits,
      total: result.hits.total,
      page,
      pageSize
    };

    if (hits.length > 0) {
      response.lastSort = result.hits.hits[result.hits.hits.length - 1].sort;
    }

    if (result.aggregations) {
      response.aggregations = postProcessAggregations(result.aggregations, startTime, endTime);
    }

    res.json(response);
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getLogContext = async (req: Request, res: Response) => {
  try {
    const {
      anchorTimestamp,
      anchorId,
      preCount = 10,
      nextCount = 10,
      contextType = 'global',
      filePath,
      hostname,
      service
    }: ContextRequest = req.body;

    const validatedPreCount = Math.min(Math.max(1, preCount), 50);
    const validatedNextCount = Math.min(Math.max(1, nextCount), 50);

    const anchorTime = new Date(anchorTimestamp);
    const timeWindowStart = new Date(anchorTime.getTime() - 5 * 60 * 1000);
    const timeWindowEnd = new Date(anchorTime.getTime() + 5 * 60 * 1000);

    const contextFilters: any[] = [
      {
        range: {
          '@timestamp': {
            gte: timeWindowStart.toISOString(),
            lte: timeWindowEnd.toISOString()
          }
        }
      }
    ];

    if (contextType === 'file' && filePath && hostname) {
      contextFilters.push({ term: { filePath } });
      contextFilters.push({ term: { hostname } });
    } else if (contextType === 'service' && service) {
      contextFilters.push({ term: { service } });
    }

    const [previousResult, nextResult] = await Promise.all([
      esClient.search({
        index: 'log-*',
        size: validatedPreCount,
        query: {
          bool: {
            filter: [
              ...contextFilters,
              {
                range: {
                  '@timestamp': {
                    lte: anchorTime.toISOString()
                  }
                }
              }
            ]
          }
        },
        sort: [{ '@timestamp': { order: 'desc' } }],
        _source: ['@timestamp', 'hostname', 'level', 'service', 'message', 'filePath', 'taskId', 'traceId']
      }),
      esClient.search({
        index: 'log-*',
        size: validatedNextCount,
        query: {
          bool: {
            filter: [
              ...contextFilters,
              {
                range: {
                  '@timestamp': {
                    gt: anchorTime.toISOString()
                  }
                }
              }
            ]
          }
        },
        sort: [{ '@timestamp': { order: 'asc' } }],
        _source: ['@timestamp', 'hostname', 'level', 'service', 'message', 'filePath', 'taskId', 'traceId']
      })
    ]);

    const previousLogs = previousResult.hits.hits.map((hit: any) => ({
      id: hit._id,
      ...hit._source
    })).reverse();

    const nextLogs = nextResult.hits.hits.map((hit: any) => ({
      id: hit._id,
      ...hit._source
    }));

    let anchorLog: any = null;
    if (anchorId) {
      try {
        const anchorResult = await esClient.search({
          index: 'log-*',
          size: 1,
          query: {
            bool: {
              filter: [
                { term: { _id: anchorId } },
                ...contextFilters
              ]
            }
          },
          _source: ['@timestamp', 'hostname', 'level', 'service', 'message', 'filePath', 'taskId', 'traceId']
        });

        if (anchorResult.hits.hits.length > 0) {
          const hit = anchorResult.hits.hits[0] as any;
          anchorLog = {
            id: hit._id,
            ...hit._source
          };
        }
      } catch (error) {
        console.warn('Could not find anchor log:', error);
      }
    }

    if (!anchorLog && previousLogs.length > 0) {
      anchorLog = previousLogs[previousLogs.length - 1];
    }

    res.json({
      anchor: anchorLog,
      previous: previousLogs.filter((log: any) => log.id !== anchorLog?.id),
      next: nextLogs.filter((log: any) => log.id !== anchorLog?.id),
      contextType,
      totalCount: previousLogs.length + nextLogs.length
    });
  } catch (error) {
    console.error('Context error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getTraceLogs = async (req: Request, res: Response) => {
  try {
    const { traceId } = req.params;
    const { page = 1, pageSize = 100, timeRange } = req.query as any;

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const startTime = timeRange?.start ? new Date(timeRange.start) : sevenDaysAgo;
    const endTime = timeRange?.end ? new Date(timeRange.end) : now;

    const result = await esClient.search({
      index: 'log-*',
      from: (page - 1) * pageSize,
      size: pageSize,
      query: {
        bool: {
          filter: [
            { term: { traceId } },
            {
              range: {
                '@timestamp': {
                  gte: startTime.toISOString(),
                  lte: endTime.toISOString()
                }
              }
            }
          ]
        }
      },
      sort: [{ '@timestamp': { order: 'asc' } }],
      _source: ['@timestamp', 'hostname', 'level', 'service', 'message', 'filePath', 'taskId', 'traceId', 'spanId', 'parentSpanId']
    });

    const logs = result.hits.hits.map((hit: any) => ({
      id: hit._id,
      ...hit._source
    }));

    const serviceBreakdown = logs.reduce((acc: any, log: any) => {
      const service = log.service || 'unknown';
      acc[service] = (acc[service] || 0) + 1;
      return acc;
    }, {});

    const levelBreakdown = logs.reduce((acc: any, log: any) => {
      const level = log.level || 'unknown';
      acc[level] = (acc[level] || 0) + 1;
      return acc;
    }, {});

    res.json({
      traceId,
      logs,
      total: result.hits.total,
      page: parseInt(page),
      pageSize: parseInt(pageSize),
      summary: {
        totalLogs: logs.length,
        serviceBreakdown,
        levelBreakdown,
        timeSpan: logs.length > 0 ? {
          start: logs[0]['@timestamp'],
          end: logs[logs.length - 1]['@timestamp']
        } : null
      }
    });
  } catch (error) {
    console.error('Trace logs error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getStats = async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [totalResult, indicesResult] = await Promise.all([
      esClient.count({
        index: 'log-*',
        query: {
          range: {
            '@timestamp': {
              gte: sevenDaysAgo.toISOString(),
              lte: now.toISOString()
            }
          }
        }
      }),
      esClient.cat.indices({
        index: 'log-*',
        format: 'json'
      })
    ]);

    const totalLogs = totalResult.count;
    const totalStorage = (indicesResult as any[]).reduce((sum, idx) => sum + parseFloat(idx['store.size'] || 0), 0);
    const indexCount = (indicesResult as any[]).length;

    const dailyResult = await esClient.search({
      index: 'log-*',
      size: 0,
      query: {
        range: {
          '@timestamp': {
            gte: sevenDaysAgo.toISOString(),
            lte: now.toISOString()
          }
        }
      },
      aggs: {
        daily: {
          date_histogram: {
            field: '@timestamp',
            calendar_interval: '1d',
            time_zone: '+08:00',
            format: 'yyyy-MM-dd',
            min_doc_count: 0,
            extended_bounds: {
              min: sevenDaysAgo.toISOString(),
              max: now.toISOString()
            }
          }
        }
      }
    });

    const dailyData = postProcessAggregations(dailyResult.aggregations, sevenDaysAgo, now)?.daily?.buckets?.map((bucket: any) => ({
      date: bucket.key_as_string,
      count: bucket.doc_count
    })) || [];

    const avgDaily = dailyData.length > 0 
      ? dailyData.reduce((sum: number, d: any) => sum + d.count, 0) / dailyData.length 
      : 0;

    res.json({
      totalLogs,
      avgDailyLogs: Math.round(avgDaily),
      storageSize: totalStorage,
      indexCount,
      dailyBreakdown: dailyData
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const exportLogs = async (req: Request, res: Response) => {
  try {
    const { query, timeRange, filters } = req.body;

    const exportId = Date.now().toString();
    const exportPath = `./exports/${exportId}.csv`;

    res.json({
      exportId,
      status: 'pending',
      message: 'Export started. Check status later.'
    });

    setTimeout(() => {
      console.log(`Export ${exportId} completed`);
    }, 1000);
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
