import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { v4 as uuidv4 } from 'uuid';
import { Certificate, User, Course, TrainingPlan } from '../models';
import config from '../config';

export interface CertificateData {
  userId: string;
  courseId?: string;
  trainingPlanId?: string;
  examId?: string;
  certificateType: 'completion' | 'achievement' | 'exam';
  title: string;
  expiryDate?: Date;
  issuedBy?: string;
}

class CertificateService {
  private generateCertificateNumber(): string {
    const prefix = config.certificate.prefix || 'CER';
    const date = new Date();
    const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const random = Math.floor(100000 + Math.random() * 900000);
    return `${prefix}${dateStr}${random}`;
  }

  private generateVerificationCode(): string {
    return uuidv4().replace(/-/g, '').toUpperCase();
  }

  private ensureUploadDir(): string {
    const certDir = path.join(process.cwd(), 'uploads', 'certificates');
    if (!fs.existsSync(certDir)) {
      fs.mkdirSync(certDir, { recursive: true });
    }
    return certDir;
  }

  async generateCertificate(data: CertificateData): Promise<Certificate> {
    const user = await User.findByPk(data.userId);
    if (!user) {
      throw new Error('用户不存在');
    }

    let courseName = '';
    if (data.courseId) {
      const course = await Course.findByPk(data.courseId);
      courseName = course?.title || '';
    } else if (data.trainingPlanId) {
      const plan = await TrainingPlan.findByPk(data.trainingPlanId);
      courseName = plan?.name || '';
    }

    const certificateNumber = this.generateCertificateNumber();
    const verificationCode = this.generateVerificationCode();
    const issueDate = new Date();

    const fileName = `${certificateNumber}.pdf`;
    const certDir = this.ensureUploadDir();
    const filePath = path.join(certDir, fileName);

    this.generatePDF(filePath, {
      certificateNumber,
      userName: user.name,
      title: data.title,
      courseName,
      issueDate,
      verificationCode,
    });

    const certificate = await Certificate.create({
      certificate_number: certificateNumber,
      user_id: data.userId,
      course_id: data.courseId,
      training_plan_id: data.trainingPlanId,
      exam_id: data.examId,
      certificate_type: data.certificateType,
      title: data.title,
      issue_date: issueDate,
      expiry_date: data.expiryDate,
      file_url: `/uploads/certificates/${fileName}`,
      verification_code: verificationCode,
      is_verified: true,
      issued_by: data.issuedBy,
    });

    return certificate;
  }

  private generatePDF(filePath: string, data: {
    certificateNumber: string;
    userName: string;
    title: string;
    courseName: string;
    issueDate: Date;
    verificationCode: string;
  }): void {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 50,
    });

    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.rect(0, 0, doc.page.width, doc.page.height).fill('#f8f9fa');

    const borderMargin = 30;
    doc
      .rect(borderMargin, borderMargin, doc.page.width - borderMargin * 2, doc.page.height - borderMargin * 2)
      .stroke('#2c3e50')
      .lineWidth(3);

    doc
      .rect(borderMargin + 10, borderMargin + 10, doc.page.width - borderMargin * 2 - 20, doc.page.height - borderMargin * 2 - 20)
      .stroke('#3498db')
      .lineWidth(1);

    doc.fontSize(36).fill('#2c3e50').text('培训证书', {
      align: 'center',
      underline: false,
    });

    doc.moveDown(2);

    doc.fontSize(14).fill('#7f8c8d').text('兹证明', {
      align: 'center',
    });

    doc.moveDown(1);

    doc.fontSize(24).fill('#2980b9').text(data.userName, {
      align: 'center',
      bold: true,
    });

    doc.moveDown(1);

    doc.fontSize(16).fill('#34495e').text(`已完成 ${data.title} 培训`, {
      align: 'center',
    });

    if (data.courseName) {
      doc.fontSize(14).fill('#7f8c8d').text(data.courseName, {
        align: 'center',
      });
    }

    doc.moveDown(2);

    doc.fontSize(12).fill('#7f8c8d').text(`证书编号: ${data.certificateNumber}`, {
      align: 'left',
    });

    doc.text(`签发日期: ${data.issueDate.toLocaleDateString('zh-CN')}`, {
      align: 'right',
    });

    doc.moveDown(1);

    doc.fontSize(10).fill('#95a5a6').text(`验证码: ${data.verificationCode}`, {
      align: 'center',
    });

    const footerY = doc.page.height - 80;
    doc
      .moveTo(100, footerY)
      .lineTo(doc.page.width - 100, footerY)
      .stroke('#bdc3c7');

    doc.fontSize(10).fill('#95a5a6').text('企业培训管理系统', {
      align: 'center',
      baseline: 'bottom',
    });

    doc.end();
  }

  async verifyCertificate(code: string): Promise<{ valid: boolean; certificate?: Certificate; user?: User }> {
    const certificate = await Certificate.findOne({
      where: {
        verification_code: code.toUpperCase(),
      },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email'],
        },
      ],
    });

    if (!certificate) {
      return { valid: false };
    }

    if (certificate.expiry_date && new Date(certificate.expiry_date) < new Date()) {
      return { valid: false };
    }

    return {
      valid: certificate.is_verified,
      certificate,
      user: certificate.user as User,
    };
  }

  async getUserCertificates(userId: string): Promise<Certificate[]> {
    return Certificate.findAll({
      where: { user_id: userId },
      include: [
        { model: Course, as: 'course', attributes: ['id', 'title'] },
        { model: TrainingPlan, as: 'trainingPlan', attributes: ['id', 'name'] },
      ],
      order: [['created_at', 'DESC']],
    });
  }
}

export default new CertificateService();
