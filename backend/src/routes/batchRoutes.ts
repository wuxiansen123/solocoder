import { Router, Response } from 'express';
import { AppDataSource } from '../config/database';
import { FormSubmission } from '../models/FormSubmission';
import { authenticate, AuthRequest } from '../middleware/auth';
import { dataCleanService, CleanRule } from '../services/dataCleanService';
import { In } from 'typeorm';
import { triggerWebhook } from '../services/webhookQueue';

const router = Router({ mergeParams: true });
const submissionRepository = AppDataSource.getRepository(FormSubmission);

router.post('/update', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { ids, data } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'No submission IDs provided' });
    }

    const submissions = await submissionRepository.find({
      where: { id: In(ids), formId: req.params.formId },
    });

    for (const submission of submissions) {
      submission.data = { ...submission.data, ...data };
      submission.updatedAt = new Date();
      await submissionRepository.save(submission);

      await triggerWebhook(req.params.formId, 'data_update', submission.data, submission.id);
    }

    res.json({ message: `${submissions.length} records updated`, updatedCount: submissions.length });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/delete', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'No submission IDs provided' });
    }

    const result = await submissionRepository.delete({
      id: In(ids),
      formId: req.params.formId,
    });

    for (const id of ids) {
      await triggerWebhook(req.params.formId, 'data_delete', { id }, id);
    }

    res.json({ message: `${result.affected} records deleted`, deletedCount: result.affected });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/dedup', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { field, mergeStrategy = 'first' } = req.body;
    if (!field) {
      return res.status(400).json({ message: 'Field name is required' });
    }

    const submissions = await submissionRepository.find({
      where: { formId: req.params.formId },
    });

    const duplicates = dataCleanService.findDuplicates(submissions.map(s => s.data), field);

    const result: any[] = [];
    for (const [key, items] of Object.entries(duplicates)) {
      if (items.length > 1) {
        const merged = dataCleanService.mergeDuplicates(items, field, mergeStrategy);
        result.push({ key, count: items.length, merged });
      }
    }

    res.json({ duplicates: result, totalDuplicateGroups: result.length });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/dedup/merge', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { field, keepIds, deleteIds, mergeStrategy } = req.body;

    for (const id of deleteIds) {
      await submissionRepository.delete({ id, formId: req.params.formId });
    }

    res.json({ message: 'Merge completed', keptCount: keepIds.length, deletedCount: deleteIds.length });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/clean-rules', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const formRepository = AppDataSource.getRepository('FormDefinition');
    const form = await formRepository.findOne({ where: { id: req.params.formId } });
    res.json({ rules: (form as any).cleanRules || [] });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/clean-rules', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { rules } = req.body;
    const formRepository = AppDataSource.getRepository('FormDefinition');
    await formRepository.update(
      { id: req.params.formId },
      { cleanRules: rules } as any
    );
    res.json({ message: 'Clean rules saved', rules });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/clean', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { submissionIds } = req.body;
    const formRepository = AppDataSource.getRepository('FormDefinition');
    const form: any = await formRepository.findOne({ where: { id: req.params.formId } });
    const rules: CleanRule[] = form?.cleanRules || [];

    if (rules.length === 0) {
      return res.status(400).json({ message: 'No clean rules configured' });
    }

    const where: any = { formId: req.params.formId };
    if (Array.isArray(submissionIds) && submissionIds.length > 0) {
      where.id = In(submissionIds);
    }

    const submissions = await submissionRepository.find({ where });
    let cleanedCount = 0;

    for (const submission of submissions) {
      const cleanedData = dataCleanService.applyRules(submission.data, rules);
      if (JSON.stringify(cleanedData) !== JSON.stringify(submission.data)) {
        submission.data = cleanedData;
        submission.updatedAt = new Date();
        await submissionRepository.save(submission);
        cleanedCount++;
      }
    }

    res.json({ message: `Cleaned ${cleanedCount} records`, cleanedCount });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
