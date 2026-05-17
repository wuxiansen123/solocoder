import { Router, Response } from 'express';
import { AppDataSource } from '../config/database';
import { FormDefinition } from '../models/FormDefinition';
import { FormSubmission } from '../models/FormSubmission';
import { authenticate, AuthRequest } from '../middleware/auth';
import { auditService } from '../services/auditService';
import { validationService } from '../services/validationService';
import { dataCleanService } from '../services/dataCleanService';
import { formulaService } from '../services/formulaService';
import { triggerWebhook } from '../services/webhookQueue';
import { FindOperator, Raw } from 'typeorm';

const router = Router({ mergeParams: true });
const formRepository = AppDataSource.getRepository(FormDefinition);
const submissionRepository = AppDataSource.getRepository(FormSubmission);

router.get('/schema', async (req: AuthRequest, res: Response) => {
  try {
    const { version } = req.query;
    const form = await formRepository.findOne({
      where: { id: req.params.formId },
    });

    if (!form) {
      return res.status(404).json({ message: '表单不存在' });
    }

    if (form.status !== 'published') {
      return res.status(400).json({ message: '表单未发布' });
    }

    res.json({
      schema: form.schema,
      layout: form.layout,
      submitConfig: form.submitConfig,
    });
  } catch (error) {
    res.status(500).json({ message: '获取表单配置失败', error: (error as Error).message });
  }
});

router.post('/submit', async (req: AuthRequest, res: Response) => {
  try {
    const form = await formRepository.findOne({
      where: { id: req.params.formId },
    });

    if (!form) {
      return res.status(404).json({ message: '表单不存在' });
    }

    if (form.status !== 'published') {
      return res.status(400).json({ message: '表单未发布' });
    }

    let data = { ...req.body };
    const formWithRules = (form as any).cleanRules;
    if (formWithRules) {
      data = dataCleanService.applyRules(data, formWithRules);
    }

    data = formulaService.calculateFormulas(form.schema, data);

    const validation = validationService.validateWithSchema(data, form.schema);
    if (!validation.valid) {
      return res.status(422).json({ message: '数据验证失败', errors: validation.errors });
    }

    const submission = submissionRepository.create({
      formId: form.id,
      formVersion: form.version,
      data,
      submittedById: req.user?.id,
      submitterIp: req.ip || req.socket.remoteAddress,
    });

    await submissionRepository.save(submission);

    await triggerWebhook(form.id, 'form_submit', data, submission.id);

    await auditService.log(form.id, 'submit', req.user?.id, { data }, submission.id);

    res.status(201).json({
      id: submission.id,
      message: form.submitConfig.confirmMessage || '提交成功',
      redirectUrl: form.submitConfig.redirectUrl,
    });
  } catch (error) {
    res.status(500).json({ message: '提交失败', error: (error as Error).message });
  }
});

router.post('/search', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { filters = [], page = 1, pageSize = 20, sortField = 'createdAt', sortOrder = 'DESC' } = req.body;

    const where: any = { formId: req.params.formId };

    for (const filter of filters) {
      const { field, operator, value } = filter;
      if (!field || !operator || value === undefined) continue;

      const fieldPath = `data->>'${field}'`;

      switch (operator) {
        case 'eq':
          where.data = Raw(() => `${fieldPath} = :value`, { value: String(value) });
          break;
        case 'neq':
          where.data = Raw(() => `${fieldPath} != :value`, { value: String(value) });
          break;
        case 'contains':
          where.data = Raw(() => `${fieldPath} ILIKE :value`, { value: `%${value}%` });
          break;
        case 'gt':
          where.data = Raw(() => `(${fieldPath})::numeric > :value`, { value: Number(value) });
          break;
        case 'lt':
          where.data = Raw(() => `(${fieldPath})::numeric < :value`, { value: Number(value) });
          break;
        case 'gte':
          where.data = Raw(() => `(${fieldPath})::numeric >= :value`, { value: Number(value) });
          break;
        case 'lte':
          where.data = Raw(() => `(${fieldPath})::numeric <= :value`, { value: Number(value) });
          break;
        case 'between':
          if (Array.isArray(value) && value.length === 2) {
            where.data = Raw(() => `(${fieldPath})::numeric BETWEEN :min AND :max`, { min: Number(value[0]), max: Number(value[1]) });
          }
          break;
        case 'in':
          if (Array.isArray(value)) {
            where.data = Raw(() => `${fieldPath} IN (:...values)`, { values: value.map(String) });
          }
          break;
      }
    }

    const [submissions, total] = await submissionRepository.findAndCount({
      where,
      order: { [sortField as string]: sortOrder },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    res.json({
      submissions,
      total,
      page,
      pageSize,
    });
  } catch (error) {
    res.status(500).json({ message: '查询提交数据失败', error: (error as Error).message });
  }
});

router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const submission = await submissionRepository.findOne({
      where: { id: req.params.id, formId: req.params.formId },
    });

    if (!submission) {
      return res.status(404).json({ message: '提交记录不存在' });
    }

    await auditService.log(req.params.formId, 'view', req.user?.id, { submissionId: req.params.id }, req.params.id);

    res.json(submission);
  } catch (error) {
    res.status(500).json({ message: '获取提交记录失败', error: (error as Error).message });
  }
});

router.put('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const submission = await submissionRepository.findOne({
      where: { id: req.params.id, formId: req.params.formId },
    });

    if (!submission) {
      return res.status(404).json({ message: '提交记录不存在' });
    }

    const form = await formRepository.findOne({ where: { id: req.params.formId } });
    if (form) {
      const validation = validationService.validateWithSchema(req.body, form.schema);
      if (!validation.valid) {
        return res.status(422).json({ message: '数据验证失败', errors: validation.errors });
      }
    }

    const oldData = { ...submission.data };
    submission.data = req.body;
    await submissionRepository.save(submission);

    await auditService.log(req.params.formId, 'update', req.user?.id, { oldData, newData: submission.data }, submission.id);

    res.json(submission);
  } catch (error) {
    res.status(500).json({ message: '更新提交记录失败', error: (error as Error).message });
  }
});

router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const submission = await submissionRepository.findOne({
      where: { id: req.params.id, formId: req.params.formId },
    });

    if (!submission) {
      return res.status(404).json({ message: '提交记录不存在' });
    }

    await submissionRepository.remove(submission);

    await auditService.log(req.params.formId, 'delete', req.user?.id, { submissionId: req.params.id }, req.params.id);

    res.json({ message: '删除成功' });
  } catch (error) {
    res.status(500).json({ message: '删除提交记录失败', error: (error as Error).message });
  }
});

export default router;
