import { Request, Response } from 'express';
import { AgentHeartbeat, CollectTask } from '../models';

export const reportHeartbeat = async (req: Request, res: Response) => {
  try {
    const {
      agentId,
      hostname,
      status,
      ipAddress,
      memoryUsage,
      cpuUsage,
      tasksCount
    } = req.body;

    const [heartbeat, created] = await AgentHeartbeat.findOrCreate({
      where: { agentId },
      defaults: {
        agentId,
        hostname,
        status,
        ipAddress,
        memoryUsage,
        cpuUsage,
        tasksCount,
        lastHeartbeat: new Date()
      }
    });

    if (!created) {
      await heartbeat.update({
        hostname,
        status,
        ipAddress,
        memoryUsage,
        cpuUsage,
        tasksCount,
        lastHeartbeat: new Date()
      });
    }

    res.json({ success: true, timestamp: new Date().toISOString() });
  } catch (error) {
    console.error('Error reporting heartbeat:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getAgents = async (req: Request, res: Response) => {
  try {
    const { status } = req.query;
    
    const where: any = {};
    if (status) where.status = status;

    const agents = await AgentHeartbeat.findAll({
      where,
      order: [['lastHeartbeat', 'DESC']]
    });

    const enrichedAgents = agents.map(agent => {
      const lastHeartbeat = new Date(agent.lastHeartbeat);
      const now = new Date();
      const diffSeconds = Math.floor((now.getTime() - lastHeartbeat.getTime()) / 1000);
      
      return {
        ...agent.toJSON(),
        isOnline: diffSeconds < 120,
        lastSeenSeconds: diffSeconds
      };
    });

    res.json(enrichedAgents);
  } catch (error) {
    console.error('Error getting agents:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getCollectTasks = async (req: Request, res: Response) => {
  try {
    const { type, enabled } = req.query;
    
    const where: any = {};
    if (type) where.type = type;
    if (enabled !== undefined) where.enabled = enabled === 'true';

    const tasks = await CollectTask.findAll({
      where,
      order: [['createdAt', 'DESC']]
    });

    res.json(tasks);
  } catch (error) {
    console.error('Error getting collect tasks:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createCollectTask = async (req: Request, res: Response) => {
  try {
    const {
      name,
      type,
      pathPattern,
      kafkaTopic,
      parseRuleId,
      enabled
    } = req.body;

    const task = await CollectTask.create({
      name,
      type,
      pathPattern,
      kafkaTopic,
      parseRuleId,
      enabled: enabled !== false
    });

    res.status(201).json(task);
  } catch (error) {
    console.error('Error creating collect task:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateCollectTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      name,
      type,
      pathPattern,
      kafkaTopic,
      parseRuleId,
      enabled
    } = req.body;

    const task = await CollectTask.findByPk(id);
    if (!task) {
      return res.status(404).json({ error: 'Collect task not found' });
    }

    await task.update({
      name,
      type,
      pathPattern,
      kafkaTopic,
      parseRuleId,
      enabled
    });

    res.json(task);
  } catch (error) {
    console.error('Error updating collect task:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteCollectTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const task = await CollectTask.findByPk(id);
    if (!task) {
      return res.status(404).json({ error: 'Collect task not found' });
    }

    await task.destroy();
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting collect task:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
