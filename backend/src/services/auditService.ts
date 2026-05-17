import { AppDataSource } from '../config/database';
import { FormAuditLog, AuditAction } from '../models/FormAuditLog';

const auditLogRepository = AppDataSource.getRepository(FormAuditLog);

export class AuditService {
  async log(
    formId: string,
    action: AuditAction,
    operatorId?: string,
    detail?: any,
    submissionId?: string
  ): Promise<FormAuditLog> {
    const log = auditLogRepository.create({
      formId,
      submissionId,
      action,
      operatorId,
      detail,
    });
    return await auditLogRepository.save(log);
  }

  async getFormLogs(formId: string, page: number = 1, pageSize: number = 20) {
    const [logs, total] = await auditLogRepository.findAndCount({
      where: { formId },
      relations: ['operator'],
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { logs, total, page, pageSize };
  }
}

export const auditService = new AuditService();
