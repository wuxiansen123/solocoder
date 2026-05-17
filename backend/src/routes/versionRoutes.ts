import { Router, Response } from 'express';
import { AppDataSource } from '../config/database';
import { FormVersion } from '../models/FormVersion';
import { FormDefinition } from '../models/FormDefinition';
import { authenticate, AuthRequest } from '../middleware/auth';
import { auditService } from '../services/auditService';

const router = Router({ mergeParams: true });
const versionRepository = AppDataSource.getRepository(FormVersion);
const formRepository = AppDataSource.getRepository(FormDefinition);

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const versions = await versionRepository.find({
      where: { formId: req.params.formId },
      relations: ['publishedBy'],
      order: { version: 'DESC' },
    });
    res.json(versions);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:versionId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const version = await versionRepository.findOne({
      where: { id: req.params.versionId, formId: req.params.formId },
    });
    if (!version) {
      return res.status(404).json({ message: 'Version not found' });
    }
    res.json(version);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/:versionId/rollback', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const version = await versionRepository.findOne({
      where: { id: req.params.versionId, formId: req.params.formId },
    });
    if (!version) {
      return res.status(404).json({ message: 'Version not found' });
    }

    const form = await formRepository.findOne({ where: { id: req.params.formId } });
    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }

    const oldSchema = JSON.parse(JSON.stringify(form.schema));

    form.schema = version.schema;
    form.layout = version.layout || form.layout;
    form.version += 1;
    await formRepository.save(form);

    await auditService.log(form.id, 'rollback', req.user!.id, {
      fromVersion: form.version,
      toVersion: version.version,
      oldSchema,
      newSchema: version.schema,
    });

    res.json({ message: 'Form rolled back successfully', form });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:v1/diff/:v2', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const v1 = await versionRepository.findOne({
      where: { id: req.params.v1, formId: req.params.formId },
    });
    const v2 = await versionRepository.findOne({
      where: { id: req.params.v2, formId: req.params.formId },
    });

    if (!v1 || !v2) {
      return res.status(404).json({ message: 'Version not found' });
    }

    const diff = compareSchemas(v1.schema, v2.schema);
    res.json(diff);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

function compareSchemas(s1: any, s2: any) {
  const changes: any[] = [];
  const p1 = s1.properties || {};
  const p2 = s2.properties || {};
  const allKeys = new Set([...Object.keys(p1), ...Object.keys(p2)]);

  for (const key of allKeys) {
    if (!p1[key] && p2[key]) {
      changes.push({ type: 'add', field: key, newValue: p2[key] });
    } else if (p1[key] && !p2[key]) {
      changes.push({ type: 'remove', field: key, oldValue: p1[key] });
    } else if (JSON.stringify(p1[key]) !== JSON.stringify(p2[key])) {
      changes.push({ type: 'modify', field: key, oldValue: p1[key], newValue: p2[key] });
    }
  }

  if (s1.title !== s2.title) {
    changes.push({ type: 'title', oldValue: s1.title, newValue: s2.title });
  }
  if (s1.description !== s2.description) {
    changes.push({ type: 'description', oldValue: s1.description, newValue: s2.description });
  }

  return { changes };
}

export async function createFormVersion(
  formId: string,
  version: number,
  schema: any,
  layout: any,
  publishedById: string,
  changeLog?: string
) {
  const formVersion = versionRepository.create({
    formId,
    version,
    schema,
    layout,
    changeLog,
    publishedById,
  });
  await versionRepository.save(formVersion);
  return formVersion;
}

export default router;
