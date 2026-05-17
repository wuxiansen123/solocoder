import { Request, Response } from 'express';
import CanaryRule from '../models/CanaryRule';
import { CanaryService } from '../services/CanaryService';

export const createCanaryRule = async (req: Request, res: Response) => {
  try {
    const rule = await CanaryRule.create(req.body);
    await CanaryService.loadRules();
    res.status(201).json(rule);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const getAllCanaryRules = async (req: Request, res: Response) => {
  try {
    const { routeId } = req.query;
    const where: any = {};
    if (routeId) where.routeId = routeId;

    const rules = await CanaryRule.findAll({ where });
    res.json(rules);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getCanaryRuleById = async (req: Request, res: Response) => {
  try {
    const rule = await CanaryRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Canary rule not found' });
    }
    res.json(rule);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateCanaryRule = async (req: Request, res: Response) => {
  try {
    const rule = await CanaryRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Canary rule not found' });
    }
    await rule.update(req.body);
    await CanaryService.loadRules();
    res.json(rule);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const deleteCanaryRule = async (req: Request, res: Response) => {
  try {
    const rule = await CanaryRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Canary rule not found' });
    }
    await rule.destroy();
    await CanaryService.loadRules();
    res.status(204).send();
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getCanaryStats = async (req: Request, res: Response) => {
  try {
    const rule = await CanaryRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Canary rule not found' });
    }

    const { errorRate, shouldRollback } = await CanaryService.checkErrorRate(
      rule.id,
      rule.monitorConfig.errorThreshold
    );

    res.json({
      ruleId: rule.id,
      errorRate,
      shouldRollback,
      threshold: rule.monitorConfig.errorThreshold
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const pauseCanaryRule = async (req: Request, res: Response) => {
  try {
    const rule = await CanaryRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Canary rule not found' });
    }
    await rule.update({ status: 'paused' });
    await CanaryService.loadRules();
    res.json(rule);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const resumeCanaryRule = async (req: Request, res: Response) => {
  try {
    const rule = await CanaryRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Canary rule not found' });
    }
    await rule.update({ status: 'running' });
    await CanaryService.loadRules();
    res.json(rule);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const rollbackCanaryRule = async (req: Request, res: Response) => {
  try {
    const rule = await CanaryRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Canary rule not found' });
    }
    await rule.update({ status: 'rolledback', trafficPercent: 0 });
    await CanaryService.loadRules();
    res.json(rule);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
