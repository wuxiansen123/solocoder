import { Request, Response } from 'express';
import { AnomalyModel, AnomalyEvent, AlertRule, AlertEvent } from '../models';
import { Op } from 'sequelize';
import esClient from '../config/elasticsearch';

const calculateMovingAverage = (data: number[], windowSize: number): number[] => {
  const result: number[] = [];
  for (let i = 0; i < data.length; i++) {
    const start = Math.max(0, i - windowSize + 1);
    const window = data.slice(start, i + 1);
    const avg = window.reduce((a, b) => a + b, 0) / window.length;
    result.push(avg);
  }
  return result;
};

const calculateStandardDeviation = (data: number[]): number => {
  if (data.length === 0) return 0;
  const mean = data.reduce((a, b) => a + b, 0) / data.length;
  const squaredDiffs = data.map(value => Math.pow(value - mean, 2));
  const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / squaredDiffs.length;
  return Math.sqrt(avgSquaredDiff);
};

const detectAnomalies = (
  values: number[],
  timestamps: Date[],
  threshold: number = 3
): Array<{ timestamp: Date; value: number; baseline: number; deviation: number; type: 'spike' | 'drop' }> => {
  const anomalies: Array<{ timestamp: Date; value: number; baseline: number; deviation: number; type: 'spike' | 'drop' }> = [];
  const windowSize = Math.min(60, values.length);
  
  const movingAvg = calculateMovingAverage(values, windowSize);
  const stdDev = calculateStandardDeviation(values.slice(0, Math.max(30, values.length - 10)));
  
  for (let i = Math.max(windowSize, 30); i < values.length; i++) {
    const baseline = movingAvg[i - 1];
    const value = values[i];
    const deviation = Math.abs(value - baseline) / (stdDev || 1);
    
    if (deviation >= threshold) {
      anomalies.push({
        timestamp: timestamps[i],
        value,
        baseline,
        deviation,
        type: value > baseline ? 'spike' : 'drop'
      });
    }
  }
  
  return anomalies;
};

export const getAnomalyModels = async (req: Request, res: Response) => {
  try {
    const { service, status } = req.query;
    
    const where: any = {};
    if (service) where.service = service;
    if (status) where.trainStatus = status;

    const models = await AnomalyModel.findAll({
      where,
      order: [['createdAt', 'DESC']]
    });

    res.json(models);
  } catch (error) {
    console.error('Error getting anomaly models:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getAnomalyModel = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const model = await AnomalyModel.findByPk(id);

    if (!model) {
      return res.status(404).json({ error: 'Anomaly model not found' });
    }

    res.json(model);
  } catch (error) {
    console.error('Error getting anomaly model:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createAnomalyModel = async (req: Request, res: Response) => {
  try {
    const { name, type, service, metricType, params } = req.body;

    const model = await AnomalyModel.create({
      name,
      type: type || 'std_dev',
      service,
      metricType: metricType || 'log_volume',
      params: params || { windowSize: 60, threshold: 3 }
    });

    res.status(201).json(model);
  } catch (error) {
    console.error('Error creating anomaly model:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateAnomalyModel = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, type, service, metricType, params } = req.body;

    const model = await AnomalyModel.findByPk(id);
    if (!model) {
      return res.status(404).json({ error: 'Anomaly model not found' });
    }

    await model.update({ name, type, service, metricType, params });
    res.json(model);
  } catch (error) {
    console.error('Error updating anomaly model:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteAnomalyModel = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const model = await AnomalyModel.findByPk(id);
    if (!model) {
      return res.status(404).json({ error: 'Anomaly model not found' });
    }

    await model.destroy();
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting anomaly model:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getAnomalyEvents = async (req: Request, res: Response) => {
  try {
    const { service, status, severity, limit = 50 } = req.query;
    
    const where: any = {};
    if (service) where.service = service;
    if (status) where.status = status;
    if (severity) where.severity = severity;

    const events = await AnomalyEvent.findAll({
      where,
      order: [['detectedAt', 'DESC']],
      limit: Number(limit),
      include: [{
        model: AnomalyModel,
        as: 'model',
        attributes: ['name']
      }]
    });

    res.json(events);
  } catch (error) {
    console.error('Error getting anomaly events:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateAnomalyEventStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const event = await AnomalyEvent.findByPk(id);
    if (!event) {
      return res.status(404).json({ error: 'Anomaly event not found' });
    }

    await event.update({ status });
    res.json(event);
  } catch (error) {
    console.error('Error updating anomaly event status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const runAnomalyDetection = async (req: Request, res: Response) => {
  try {
    const { modelId, hours = 1 } = req.body;
    
    const model = modelId ? await AnomalyModel.findByPk(modelId) : null;
    
    if (modelId && !model) {
      return res.status(404).json({ error: 'Anomaly model not found' });
    }

    const models = model ? [model] : await AnomalyModel.findAll({ where: { trainStatus: 'trained' } });

    const results = [];
    
    for (const m of models) {
      const detectionResult = await performDetection(m, hours);
      results.push(detectionResult);
    }

    res.json({ message: 'Anomaly detection completed', results });
  } catch (error) {
    console.error('Error running anomaly detection:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const performDetection = async (model: any, hours: number = 1) => {
  try {
    const now = new Date();
    const startTime = new Date(now.getTime() - hours * 60 * 60 * 1000);

    const result = await esClient.search({
      index: 'log-*',
      size: 0,
      query: {
        bool: {
          filter: [
            { term: { service: model.service } },
            {
              range: {
                '@timestamp': {
                  gte: startTime.toISOString(),
                  lte: now.toISOString()
                }
              }
            }
          ]
        }
      },
      aggs: {
        per_minute: {
          date_histogram: {
            field: '@timestamp',
            interval: '1m',
            format: 'yyyy-MM-dd HH:mm:ss'
          }
        }
      }
    });

    const buckets = (result.aggregations as any)?.per_minute?.buckets || [];
    const values: number[] = buckets.map((b: any) => b.doc_count);
    const timestamps: Date[] = buckets.map((b: any) => new Date(b.key_as_string));

    const threshold = model.params?.threshold || 3;
    const anomalies = detectAnomalies(values, timestamps, threshold);

    const createdEvents = [];

    for (const anomaly of anomalies) {
      let severity: 'info' | 'warning' | 'critical' = 'info';
      if (anomaly.deviation >= 5) severity = 'critical';
      else if (anomaly.deviation >= 3) severity = 'warning';

      const existingEvent = await AnomalyEvent.findOne({
        where: {
          modelId: model.id,
          startTime: anomaly.timestamp,
          status: { [Op.ne]: 'resolved' }
        }
      });

      if (!existingEvent) {
        const event = await AnomalyEvent.create({
          modelId: model.id,
          service: model.service,
          metricName: model.metricType,
          baseline: anomaly.baseline,
          actual: anomaly.value,
          deviation: anomaly.deviation,
          anomalyType: anomaly.type,
          severity,
          startTime: anomaly.timestamp,
          processed: false
        });

        createdEvents.push(event);

        const matchingRule = await AlertRule.findOne({
          where: {
            query: { [Op.like]: `%${model.service}%` },
            enabled: true
          }
        });

        if (matchingRule && severity !== 'info') {
          await AlertEvent.create({
            ruleId: matchingRule.id,
            ruleName: matchingRule.name,
            queryResult: { anomaly, service: model.service },
            triggeredAt: new Date(),
            notified: false
          });
        }
      }
    }

    await model.update({ lastTrainedAt: new Date() });

    return {
      modelId: model.id,
      service: model.service,
      totalDataPoints: values.length,
      detectedAnomalies: anomalies.length,
      createdEvents: createdEvents.length
    };
  } catch (error) {
    console.error(`Error performing detection for model ${model.id}:`, error);
    throw error;
  }
};

export const runScheduledAnomalyDetection = async () => {
  console.log('Running scheduled anomaly detection...');
  
  try {
    const models = await AnomalyModel.findAll({
      where: { trainStatus: { [Op.in]: ['idle', 'trained'] } }
    });

    for (const model of models) {
      await performDetection(model, 1);
    }

    console.log('Scheduled anomaly detection completed');
  } catch (error) {
    console.error('Error in scheduled anomaly detection:', error);
  }
};
