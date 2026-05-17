import { Request, Response } from 'express';
import cohortService from '../services/cohortService';
import Cohort from '../models/Cohort';

export const createCohort = async (req: Request, res: Response) => {
  try {
    const { name, description, rules, autoRefresh, refreshIntervalHours } = req.body;

    const cohort = await Cohort.create({
      name,
      description,
      rules: rules || [],
      auto_refresh: autoRefresh || false,
      refresh_interval_hours: refreshIntervalHours || 24,
      status: 'draft',
    });

    res.status(201).json(cohort);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const calculateCohort = async (req: Request, res: Response) => {
  try {
    const { cohortId } = req.params;

    const result = await cohortService.calculateCohort(cohortId);

    if (!result.success) {
      return res.status(500).json({ error: result.error });
    }

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getCohort = async (req: Request, res: Response) => {
  try {
    const { cohortId } = req.params;

    const cohort = await Cohort.findByPk(cohortId);
    if (!cohort) {
      return res.status(404).json({ error: 'Cohort not found' });
    }

    res.json(cohort);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getCohorts = async (req: Request, res: Response) => {
  try {
    const { page = 1, pageSize = 20, status } = req.query;
    const offset = (Number(page) - 1) * Number(pageSize);

    const whereClause: any = {};
    if (status) {
      whereClause.status = status;
    }

    const { count, rows } = await Cohort.findAndCountAll({
      where: whereClause,
      order: [['created_at', 'DESC']],
      limit: Number(pageSize),
      offset,
    });

    res.json({
      cohorts: rows,
      total: count,
      page: Number(page),
      pageSize: Number(pageSize),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getCohortMembers = async (req: Request, res: Response) => {
  try {
    const { cohortId } = req.params;
    const { page = 1, pageSize = 100 } = req.query;

    const result = await cohortService.getCohortMembers(
      cohortId,
      Number(page),
      Number(pageSize)
    );

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getCalculationHistory = async (req: Request, res: Response) => {
  try {
    const { cohortId } = req.params;
    const { page = 1, pageSize = 20 } = req.query;

    const result = await cohortService.getCalculationHistory(
      cohortId,
      Number(page),
      Number(pageSize)
    );

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateCohort = async (req: Request, res: Response) => {
  try {
    const { cohortId } = req.params;
    const { name, description, rules, autoRefresh, refreshIntervalHours } = req.body;

    const cohort = await Cohort.findByPk(cohortId);
    if (!cohort) {
      return res.status(404).json({ error: 'Cohort not found' });
    }

    await cohort.update({
      name,
      description,
      rules,
      auto_refresh: autoRefresh,
      refresh_interval_hours: refreshIntervalHours,
    });

    res.json(cohort);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const deleteCohort = async (req: Request, res: Response) => {
  try {
    const { cohortId } = req.params;

    const cohort = await Cohort.findByPk(cohortId);
    if (!cohort) {
      return res.status(404).json({ error: 'Cohort not found' });
    }

    await cohort.destroy();

    res.json({ message: 'Cohort deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const recoverFailedCalculations = async (req: Request, res: Response) => {
  try {
    await cohortService.recoverFailedCalculations();
    res.json({ message: 'Recovery completed' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
