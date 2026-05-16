import { Request, Response } from 'express';
import DataConsistencyService from '../services/DataConsistencyService';
import SlaService from '../services/SlaService';
import AlertService from '../services/AlertService';
import logger from '../utils/logger';

export const checkConsistency = async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;
    const options = req.body;

    logger.info(`Starting consistency check for task ${taskId}`);

    const result = await DataConsistencyService.checkTaskConsistency(taskId, options);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    logger.error('Error checking consistency:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check consistency',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const getLatestConsistencyReport = async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;

    const report = await DataConsistencyService.getLatestReport(taskId);

    res.json({
      success: true,
      data: report,
    });
  } catch (error) {
    logger.error('Error getting consistency report:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get consistency report',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const getConsistencyReportHistory = async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;

    const history = await DataConsistencyService.getReportHistory(taskId, page, pageSize);

    res.json({
      success: true,
      data: history,
    });
  } catch (error) {
    logger.error('Error getting consistency report history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get consistency report history',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const createSlaPolicy = async (req: Request, res: Response) => {
  try {
    const { taskId, metric, threshold, notificationLevel, notifiers } = req.body;

    const policy = await SlaService.createPolicy(
      taskId,
      metric,
      threshold,
      notificationLevel,
      notifiers
    );

    res.json({
      success: true,
      data: policy,
    });
  } catch (error) {
    logger.error('Error creating SLA policy:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create SLA policy',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const getSlaPolicies = async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;

    const policies = await SlaService.getPoliciesByTask(taskId);

    res.json({
      success: true,
      data: policies,
    });
  } catch (error) {
    logger.error('Error getting SLA policies:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get SLA policies',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const updateSlaPolicy = async (req: Request, res: Response) => {
  try {
    const { policyId } = req.params;
    const updates = req.body;

    const policy = await SlaService.updatePolicy(policyId, updates);

    res.json({
      success: true,
      data: policy,
    });
  } catch (error) {
    logger.error('Error updating SLA policy:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update SLA policy',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const deleteSlaPolicy = async (req: Request, res: Response) => {
  try {
    const { policyId } = req.params;

    await SlaService.deletePolicy(policyId);

    res.json({
      success: true,
      message: 'SLA policy deleted successfully',
    });
  } catch (error) {
    logger.error('Error deleting SLA policy:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete SLA policy',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const evaluateSlaPolicies = async (req: Request, res: Response) => {
  try {
    const results = await SlaService.evaluateAllPolicies();

    res.json({
      success: true,
      data: results,
    });
  } catch (error) {
    logger.error('Error evaluating SLA policies:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to evaluate SLA policies',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const getSlaViolations = async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;
    const days = parseInt(req.query.days as string) || 7;

    const violations = await SlaService.getViolations(taskId, days);

    res.json({
      success: true,
      data: violations,
    });
  } catch (error) {
    logger.error('Error getting SLA violations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get SLA violations',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const getSlaDailyStats = async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;
    const days = parseInt(req.query.days as string) || 30;

    const stats = await SlaService.getDailyStats(taskId, days);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    logger.error('Error getting SLA daily stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get SLA daily stats',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const checkTargetHealth = async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;

    const health = await AlertService.checkTargetHealth(taskId);

    res.json({
      success: true,
      data: health,
    });
  } catch (error) {
    logger.error('Error checking target health:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check target health',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const getTargetHealthHistory = async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;
    const hours = parseInt(req.query.hours as string) || 24;

    const history = await AlertService.getTargetHealthHistory(taskId, hours);

    res.json({
      success: true,
      data: history,
    });
  } catch (error) {
    logger.error('Error getting target health history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get target health history',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
