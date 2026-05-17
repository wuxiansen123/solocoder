import { Router, Response } from 'express';
import { AppDataSource } from '../config/database';
import { FormTemplate, TemplateCategory } from '../models/FormTemplate';
import { authenticate, AuthRequest } from '../middleware/auth';
import { formSchema } from '../models/FormDefinition';

const router = Router();
const templateRepository = AppDataSource.getRepository(FormTemplate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { category, isPublic = 'true' } = req.query;
    const where: any = {};
    
    if (category) where.category = category;
    if (isPublic === 'true') where.isPublic = true;
    
    const templates = await templateRepository.find({
      where,
      order: { usageCount: 'DESC', createdAt: 'DESC' },
    });
    
    res.json(templates);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:templateId', async (req: AuthRequest, res: Response) => {
  try {
    const template = await templateRepository.findOne({
      where: { id: req.params.templateId },
    });
    if (!template) {
      return res.status(404).json({ message: 'Template not found' });
    }
    res.json(template);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const template = templateRepository.create({
      name: req.body.name,
      description: req.body.description,
      category: req.body.category,
      schema: req.body.schema,
      layout: req.body.layout,
      previewImage: req.body.previewImage,
      isPublic: req.body.isPublic !== false,
      createdById: req.user!.id,
    });
    await templateRepository.save(template);
    res.status(201).json(template);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/:templateId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const template = await templateRepository.findOne({
      where: { id: req.params.templateId, createdById: req.user!.id },
    });
    if (!template) {
      return res.status(404).json({ message: 'Template not found or not authorized' });
    }

    template.name = req.body.name || template.name;
    template.description = req.body.description !== undefined ? req.body.description : template.description;
    template.category = req.body.category || template.category;
    template.schema = req.body.schema || template.schema;
    template.layout = req.body.layout || template.layout;
    template.previewImage = req.body.previewImage !== undefined ? req.body.previewImage : template.previewImage;
    template.isPublic = req.body.isPublic !== undefined ? req.body.isPublic : template.isPublic;

    await templateRepository.save(template);
    res.json(template);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/:templateId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const result = await templateRepository.delete({
      id: req.params.templateId,
      createdById: req.user!.id,
    });
    if (result.affected === 0) {
      return res.status(404).json({ message: 'Template not found or not authorized' });
    }
    res.json({ message: 'Template deleted' });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/:templateId/apply', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const template = await templateRepository.findOne({
      where: { id: req.params.templateId },
    });
    if (!template) {
      return res.status(404).json({ message: 'Template not found' });
    }

    template.usageCount += 1;
    await templateRepository.save(template);

    const formData = {
      name: req.body.name || template.name,
      description: template.description,
      schema: template.schema,
      layout: template.layout,
    };

    res.json(formData);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
