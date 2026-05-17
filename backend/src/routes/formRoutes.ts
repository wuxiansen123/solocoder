import { Router, Response } from 'express';
import { AppDataSource } from '../config/database';
import { FormDefinition, FormStatus } from '../models/FormDefinition';
import { authenticate, AuthRequest } from '../middleware/auth';
import { auditService } from '../services/auditService';
import { validationService } from '../services/validationService';
import { In } from 'typeorm';
import { createFormVersion } from './versionRoutes';

const router = Router();
const formRepository = AppDataSource.getRepository(FormDefinition);

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { page = 1, pageSize = 20, status, categoryId, keyword } = req.query;

    const where: any = {};
    if (status && status !== 'all') {
      where.status = status as FormStatus;
    }
    if (categoryId) {
      where.categoryId = categoryId as string;
    }

    const [forms, total] = await formRepository.findAndCount({
      where,
      relations: ['createdBy', 'category'],
      order: { createdAt: 'DESC' },
      skip: (parseInt(page as string) - 1) * parseInt(pageSize as string),
      take: parseInt(pageSize as string),
    });

    res.json({
      forms: forms.map(f => ({
        id: f.id,
        name: f.name,
        description: f.description,
        status: f.status,
        version: f.version,
        category: f.category ? { id: f.category.id, name: f.category.name } : null,
        createdBy: f.createdBy ? { id: f.createdBy.id, name: f.createdBy.fullName || f.createdBy.username } : null,
        createdAt: f.createdAt,
        updatedAt: f.updatedAt,
      })),
      total,
      page: parseInt(page as string),
      pageSize: parseInt(pageSize as string),
    });
  } catch (error) {
    res.status(500).json({ message: '获取表单列表失败', error: (error as Error).message });
  }
});

router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const form = await formRepository.findOne({
      where: { id: req.params.id },
      relations: ['createdBy', 'category'],
    });

    if (!form) {
      return res.status(404).json({ message: '表单不存在' });
    }

    res.json(form);
  } catch (error) {
    res.status(500).json({ message: '获取表单失败', error: (error as Error).message });
  }
});

router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, categoryId, schema, layout, submitConfig, permission } = req.body;

    const defaultSchema = {
      title: name,
      description: description || '',
      type: 'object',
      properties: {},
      required: [],
    };

    const form = formRepository.create({
      name,
      description,
      categoryId,
      schema: schema || defaultSchema,
      layout: layout || { labelPosition: 'top', labelWidth: 100, columnCount: 1 },
      submitConfig: submitConfig || { limitPerUser: null, startTime: null, endTime: null, confirmMessage: '提交成功', redirectUrl: null },
      permission: permission || { submitRoles: [], viewRoles: [], adminRoles: [] },
      status: 'draft',
      version: 1,
      createdById: req.user?.id,
    });

    await formRepository.save(form);

    await auditService.log(form.id, 'create', req.user?.id, { form });

    res.status(201).json(form);
  } catch (error) {
    res.status(500).json({ message: '创建表单失败', error: (error as Error).message });
  }
});

router.put('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const form = await formRepository.findOne({ where: { id: req.params.id } });
    if (!form) {
      return res.status(404).json({ message: '表单不存在' });
    }

    if (form.version !== req.body.version) {
      return res.status(409).json({ message: '表单已被他人修改，请刷新后重试' });
    }

    const oldData = { ...form };
    const { name, description, categoryId, schema, layout, submitConfig, permission } = req.body;

    form.name = name || form.name;
    form.description = description !== undefined ? description : form.description;
    form.categoryId = categoryId !== undefined ? categoryId : form.categoryId;
    form.schema = schema || form.schema;
    form.layout = layout || form.layout;
    form.submitConfig = submitConfig || form.submitConfig;
    form.permission = permission || form.permission;
    form.version += 1;

    await formRepository.save(form);

    await auditService.log(form.id, 'update', req.user?.id, { oldData, newData: form });

    res.json(form);
  } catch (error) {
    res.status(500).json({ message: '更新表单失败', error: (error as Error).message });
  }
});

router.post('/:id/publish', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const form = await formRepository.findOne({ where: { id: req.params.id } });
    if (!form) {
      return res.status(404).json({ message: '表单不存在' });
    }

    if (form.version !== req.body.version) {
      return res.status(409).json({ message: '表单已被他人修改，请刷新后重试' });
    }

    const compiledValidator = validationService.compileSchema(form.schema);
    form.compiledValidator = compiledValidator.schema;
    form.status = 'published';
    form.version += 1;

    await formRepository.save(form);

    await createFormVersion(
      form.id,
      form.version,
      form.schema,
      form.layout,
      req.user!.id,
      req.body.changeLog
    );

    await auditService.log(form.id, 'publish', req.user?.id, { version: form.version });

    res.json(form);
  } catch (error) {
    res.status(500).json({ message: '发布表单失败', error: (error as Error).message });
  }
});

router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const form = await formRepository.findOne({ where: { id: req.params.id } });
    if (!form) {
      return res.status(404).json({ message: '表单不存在' });
    }

    await formRepository.remove(form);

    await auditService.log(req.params.id, 'delete', req.user?.id, { formName: form.name });

    res.json({ message: '删除成功' });
  } catch (error) {
    res.status(500).json({ message: '删除表单失败', error: (error as Error).message });
  }
});

export default router;
