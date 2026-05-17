import { Router, Response } from 'express';
import { AppDataSource } from '../config/database';
import { FormCategory } from '../models';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
const categoryRepository = AppDataSource.getRepository(FormCategory);

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const categories = await categoryRepository.find({
      order: { order: 'ASC', createdAt: 'DESC' },
    });

    const buildTree = (parentId: string | null): any[] => {
      return categories
        .filter(c => c.parentId === parentId)
        .map(c => ({
          ...c,
          children: buildTree(c.id),
        }));
    };

    const tree = buildTree(null);
    res.json(tree);
  } catch (error) {
    res.status(500).json({ message: '获取分类失败', error: (error as Error).message });
  }
});

router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { name, parentId, order = 0 } = req.body;

    const category = categoryRepository.create({
      name,
      parentId,
      order,
    });

    await categoryRepository.save(category);
    res.status(201).json(category);
  } catch (error) {
    res.status(500).json({ message: '创建分类失败', error: (error as Error).message });
  }
});

router.put('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const category = await categoryRepository.findOne({ where: { id: req.params.id } });
    if (!category) {
      return res.status(404).json({ message: '分类不存在' });
    }

    const { name, parentId, order } = req.body;
    category.name = name || category.name;
    category.parentId = parentId !== undefined ? parentId : category.parentId;
    category.order = order !== undefined ? order : category.order;

    await categoryRepository.save(category);
    res.json(category);
  } catch (error) {
    res.status(500).json({ message: '更新分类失败', error: (error as Error).message });
  }
});

router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const category = await categoryRepository.findOne({ where: { id: req.params.id } });
    if (!category) {
      return res.status(404).json({ message: '分类不存在' });
    }

    await categoryRepository.remove(category);
    res.json({ message: '删除成功' });
  } catch (error) {
    res.status(500).json({ message: '删除分类失败', error: (error as Error).message });
  }
});

export default router;
