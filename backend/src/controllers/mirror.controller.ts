import { Request, Response } from 'express';
import MirrorRule from '../models/MirrorRule';
import { RequestMirror } from '../services/RequestMirror';

export const createMirrorRule = async (req: Request, res: Response) => {
  try {
    const rule = await MirrorRule.create(req.body);
    await RequestMirror.refreshRulesCache();
    res.status(201).json(rule);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const getAllMirrorRules = async (req: Request, res: Response) => {
  try {
    const { routeId, enabled } = req.query;
    const where: any = {};
    if (routeId) where.routeId = routeId;
    if (enabled !== undefined) where.enabled = enabled === 'true';

    const rules = await MirrorRule.findAll({ where });
    res.json(rules);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getMirrorRuleById = async (req: Request, res: Response) => {
  try {
    const rule = await MirrorRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Mirror rule not found' });
    }
    res.json(rule);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateMirrorRule = async (req: Request, res: Response) => {
  try {
    const rule = await MirrorRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Mirror rule not found' });
    }
    await rule.update(req.body);
    await RequestMirror.refreshRulesCache();
    res.json(rule);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const deleteMirrorRule = async (req: Request, res: Response) => {
  try {
    const rule = await MirrorRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Mirror rule not found' });
    }
    await rule.destroy();
    await RequestMirror.refreshRulesCache();
    res.status(204).send();
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const toggleMirrorRule = async (req: Request, res: Response) => {
  try {
    const rule = await MirrorRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ error: 'Mirror rule not found' });
    }
    await rule.update({ enabled: !rule.enabled });
    await RequestMirror.refreshRulesCache();
    res.json(rule);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
