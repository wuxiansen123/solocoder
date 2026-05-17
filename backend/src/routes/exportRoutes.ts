import { Router, Response } from 'express';
import { AppDataSource } from '../config/database';
import { ExportJob } from '../models/ExportJob';
import { authenticate, AuthRequest } from '../middleware/auth';
import { createExportJob, getExportPreview } from '../services/exportQueue';

const router = Router({ mergeParams: true });
const exportJobRepository = AppDataSource.getRepository(ExportJob);

router.post('/preview', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { expandSubtables = true, selectedFields } = req.body;

    const preview = await getExportPreview({
      formId: req.params.formId,
      expandSubtables,
      selectedFields,
    });

    res.json(preview);
  } catch (error) {
    res.status(500).json({ message: '获取导出预览失败', error: (error as Error).message });
  }
});

router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { format = 'excel', filters = [], expandSubtables = true, selectedFields } = req.body;

    const exportJob = await createExportJob(
      req.params.formId,
      format,
      filters,
      { expandSubtables, selectedFields },
      req.user?.id
    );

    res.status(201).json({
      jobId: exportJob.id,
      status: exportJob.status,
      message: '导出任务已创建，请稍后查看',
    });
  } catch (error) {
    res.status(500).json({ message: '创建导出任务失败', error: (error as Error).message });
  }
});

router.get('/:jobId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const exportJob = await exportJobRepository.findOne({
      where: { id: req.params.jobId },
    });

    if (!exportJob) {
      return res.status(404).json({ message: '导出任务不存在' });
    }

    res.json({
      id: exportJob.id,
      status: exportJob.status,
      format: exportJob.format,
      fileUrl: exportJob.fileUrl,
      totalRows: exportJob.totalRows,
      errorMessage: exportJob.errorMessage,
      createdAt: exportJob.createdAt,
      completedAt: exportJob.completedAt,
    });
  } catch (error) {
    res.status(500).json({ message: '获取导出任务失败', error: (error as Error).message });
  }
});

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { page = 1, pageSize = 20 } = req.query;

    const [jobs, total] = await exportJobRepository.findAndCount({
      where: { formId: req.params.formId },
      order: { createdAt: 'DESC' },
      skip: (parseInt(page as string) - 1) * parseInt(pageSize as string),
      take: parseInt(pageSize as string),
    });

    res.json({
      jobs,
      total,
      page: parseInt(page as string),
      pageSize: parseInt(pageSize as string),
    });
  } catch (error) {
    res.status(500).json({ message: '获取导出任务列表失败', error: (error as Error).message });
  }
});

export default router;
