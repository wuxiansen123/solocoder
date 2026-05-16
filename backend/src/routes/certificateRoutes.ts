import { Router, Request, Response } from 'express';
import { Certificate, Course, TrainingPlan } from '../models';
import { authenticate, requireManagerOrAdmin, AuthRequest } from '../middleware/auth';
import CertificateService from '../services/CertificateService';

const router = Router();

router.get('/verify', async (req: Request, res: Response) => {
  try {
    const { code } = req.query;

    if (!code) {
      return res.status(400).json({
        code: 400,
        message: '验证码不能为空',
      });
    }

    const result = await CertificateService.verifyCertificate(code as string);

    res.json({
      code: 0,
      data: result,
      message: result.valid ? '验证通过' : '验证失败',
    });
  } catch (error) {
    console.error('验证证书错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/my-certificates', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const certificates = await CertificateService.getUserCertificates(req.user!.id);

    res.json({
      code: 0,
      data: certificates,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取我的证书错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.post('/generate', authenticate, requireManagerOrAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { user_id, course_id, training_plan_id, certificate_type, title, expiry_date } = req.body;

    const certificate = await CertificateService.generateCertificate({
      userId: user_id,
      courseId: course_id,
      trainingPlanId: training_plan_id,
      certificateType: certificate_type,
      title,
      expiryDate: expiry_date ? new Date(expiry_date) : undefined,
      issuedBy: req.user!.id,
    });

    res.json({
      code: 0,
      data: certificate,
      message: '生成成功',
    });
  } catch (error) {
    console.error('生成证书错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const certificate = await Certificate.findByPk(id, {
      include: [
        { model: Course, as: 'course' },
        { model: TrainingPlan, as: 'trainingPlan' },
      ],
    });

    if (!certificate) {
      return res.status(404).json({
        code: 404,
        message: '证书不存在',
      });
    }

    if (certificate.user_id !== req.user!.id && req.user!.role === 'employee') {
      return res.status(403).json({
        code: 403,
        message: '无权限查看',
      });
    }

    res.json({
      code: 0,
      data: certificate,
      message: '获取成功',
    });
  } catch (error) {
    console.error('获取证书详情错误:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
});

export default router;
