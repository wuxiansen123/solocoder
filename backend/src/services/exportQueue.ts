import Queue from 'bull';
import * as ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import { AppDataSource } from '../config/database';
import { ExportJob, ExportJobStatus, ExportFormat } from '../models/ExportJob';
import { FormSubmission } from '../models/FormSubmission';
import { FormDefinition } from '../models/FormDefinition';
import { config } from '../config';
import { logger } from '../utils/logger';

const exportJobRepository = AppDataSource.getRepository(ExportJob);
const submissionRepository = AppDataSource.getRepository(FormSubmission);
const formRepository = AppDataSource.getRepository(FormDefinition);

if (!fs.existsSync(config.upload.dir)) {
  fs.mkdirSync(config.upload.dir, { recursive: true });
}

export const exportQueue = new Queue('form-exports', {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
  },
});

export interface ExportFieldConfig {
  name: string;
  label: string;
  type: string;
  isSubtable?: boolean;
  subFields?: ExportFieldConfig[];
}

export interface ExportPreviewRequest {
  formId: string;
  expandSubtables?: boolean;
  selectedFields?: string[];
}

export interface ExportPreviewResponse {
  fields: ExportFieldConfig[];
  sampleData: any[];
  estimatedRows: number;
}

export async function getExportPreview(request: ExportPreviewRequest): Promise<ExportPreviewResponse> {
  const form = await formRepository.findOne({ where: { id: request.formId } });
  if (!form) {
    throw new Error('Form not found');
  }

  const submissions = await submissionRepository.find({
    where: { formId: request.formId },
    take: 5,
  });

  const fields = extractFieldConfig(form.schema, request.expandSubtables ?? true);
  const sampleData = processDataForExport(submissions, fields, request.expandSubtables ?? true).slice(0, 5);

  return {
    fields,
    sampleData,
    estimatedRows: calculateEstimatedRows(submissions, fields),
  };
}

function extractFieldConfig(schema: any, expandSubtables: boolean): ExportFieldConfig[] {
  const fields: ExportFieldConfig[] = [];
  const properties = schema?.properties || {};

  for (const [key, value] of Object.entries(properties) as [string, any][]) {
    const fieldConfig: ExportFieldConfig = {
      name: key,
      label: value.title || key,
      type: value['x-type'] || value.type || 'string',
    };

    if (value.type === 'array' && value.items?.properties && expandSubtables) {
      fieldConfig.isSubtable = true;
      fieldConfig.subFields = Object.entries(value.items.properties).map(
        ([subKey, subValue]: [string, any]) => ({
          name: subKey,
          label: `${fieldConfig.label}-${subValue.title || subKey}`,
          type: subValue['x-type'] || subValue.type || 'string',
        })
      );
    }

    fields.push(fieldConfig);
  }

  return fields;
}

function calculateEstimatedRows(submissions: FormSubmission[], fields: ExportFieldConfig[]): number {
  const subtableFields = fields.filter(f => f.isSubtable);
  if (subtableFields.length === 0) {
    return submissions.length;
  }

  let totalRows = 0;
  for (const submission of submissions) {
    let maxSubrows = 1;
    for (const subtableField of subtableFields) {
      const subtableData = submission.data?.[subtableField.name];
      if (Array.isArray(subtableData)) {
        maxSubrows = Math.max(maxSubrows, subtableData.length);
      }
    }
    totalRows += maxSubrows;
  }

  return totalRows;
}

function processDataForExport(
  submissions: FormSubmission[],
  fieldConfig: ExportFieldConfig[],
  expandSubtables: boolean
): any[] {
  const result: any[] = [];
  const subtableFields = fieldConfig.filter(f => f.isSubtable);
  const regularFields = fieldConfig.filter(f => !f.isSubtable);

  for (const submission of submissions) {
    const baseRow: any = {
      _submissionId: submission.id,
      _createdAt: submission.createdAt?.toISOString?.() || submission.createdAt,
    };

    for (const field of regularFields) {
      const value = submission.data?.[field.name];
      baseRow[field.name] = formatValueForExport(value, field.type);
    }

    if (subtableFields.length === 0 || !expandSubtables) {
      result.push(baseRow);
    } else {
      const subtableDataMap: Record<string, any[]> = {};
      let maxRows = 1;

      for (const subtableField of subtableFields) {
        const data = submission.data?.[subtableField.name];
        subtableDataMap[subtableField.name] = Array.isArray(data) ? data : [];
        maxRows = Math.max(maxRows, subtableDataMap[subtableField.name].length);
      }

      for (let rowIndex = 0; rowIndex < maxRows; rowIndex++) {
        const expandedRow = { ...baseRow, _rowIndex: rowIndex };

        for (const subtableField of subtableFields) {
          const subRows = subtableDataMap[subtableField.name];
          const subRow = subRows[rowIndex] || {};

          for (const subField of subtableField.subFields || []) {
            const columnName = `${subtableField.name}_${subField.name}`;
            expandedRow[columnName] = formatValueForExport(subRow[subField.name], subField.type);
          }
        }

        result.push(expandedRow);
      }
    }
  }

  return result;
}

function formatValueForExport(value: any, type: string): string | number | boolean | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (Array.isArray(value)) {
    return value.join('; ');
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return value;
}

exportQueue.process(async (job) => {
  const { jobId, formId, format, filters, expandSubtables = true, selectedFields } = job.data;

  try {
    const exportJob = await exportJobRepository.findOne({ where: { id: jobId } });
    if (!exportJob) {
      throw new Error('Export job not found');
    }

    exportJob.status = 'processing';
    await exportJobRepository.save(exportJob);

    const form = await formRepository.findOne({ where: { id: formId } });
    if (!form) {
      throw new Error('Form not found');
    }

    const submissions = await submissionRepository.find({ where: { formId } });

    let fieldConfig = extractFieldConfig(form.schema, expandSubtables);
    if (selectedFields?.length > 0) {
      fieldConfig = fieldConfig.filter(f => selectedFields.includes(f.name));
    }

    const processedData = processDataForExport(submissions, fieldConfig, expandSubtables);

    let fileUrl: string;

    if (format === 'csv') {
      fileUrl = await exportToCsv(processedData, fieldConfig, formId, jobId);
    } else {
      fileUrl = await exportToExcel(processedData, fieldConfig, formId, jobId);
    }

    exportJob.status = 'completed';
    exportJob.fileUrl = fileUrl;
    exportJob.totalRows = processedData.length;
    exportJob.completedAt = new Date();
    await exportJobRepository.save(exportJob);

    logger.info(`Export completed: ${jobId}, format: ${format}, rows: ${processedData.length}`);

    return { success: true, fileUrl, totalRows: processedData.length };
  } catch (error) {
    logger.error(`Export failed: ${jobId}`, error);

    const exportJob = await exportJobRepository.findOne({ where: { id: jobId } });
    if (exportJob) {
      exportJob.status = 'failed';
      exportJob.errorMessage = (error as Error).message;
      exportJob.completedAt = new Date();
      await exportJobRepository.save(exportJob);
    }

    throw error;
  }
});

async function exportToCsv(
  data: any[],
  fieldConfig: ExportFieldConfig[],
  formId: string,
  jobId: string
): Promise<string> {
  const headers = buildExportHeaders(fieldConfig);
  const headerLine = headers.join(',');

  const lines = [headerLine];
  for (const row of data) {
    const line = headers.map(h => formatCsvValue(row[h] || '')).join(',');
    lines.push(line);
  }

  const csv = lines.join('\n');
  const filename = `form_${formId}_export_${jobId}.csv`;
  const filepath = path.join(config.upload.dir, filename);
  fs.writeFileSync(filepath, '\ufeff' + csv, 'utf8');

  return `/uploads/${filename}`;
}

function formatCsvValue(value: any): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function exportToExcel(
  data: any[],
  fieldConfig: ExportFieldConfig[],
  formId: string,
  jobId: string
): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('表单数据');

  const headers = buildExportHeaders(fieldConfig);
  const columns = headers.map(h => ({
    header: h,
    key: h,
    width: 20,
  }));
  worksheet.columns = columns;

  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE6F7FF' },
  };

  if (data.length > 0) {
    let currentRowIndex = 2;
    let currentSubmissionId: string | null = null;
    let groupStartRow = 2;

    for (const row of data) {
      if (currentSubmissionId !== row._submissionId) {
        if (currentSubmissionId !== null && groupStartRow < currentRowIndex - 1) {
          const lastRow = currentRowIndex - 1;
          for (let col = 1; col <= headers.length; col++) {
            const header = headers[col - 1];
            if (!header.startsWith('_') && !header.includes('-')) {
              worksheet.mergeCells(groupStartRow, col, lastRow, col);
            }
          }
        }
        currentSubmissionId = row._submissionId;
        groupStartRow = currentRowIndex;
      }

      const excelRow = worksheet.addRow(row);
      if (currentRowIndex > groupStartRow) {
        excelRow.border = {
          top: { style: 'thin', color: { argb: 'FFD9D9D9' } },
        };
      }
      currentRowIndex++;
    }

    if (groupStartRow < currentRowIndex - 1) {
      const lastRow = currentRowIndex - 1;
      for (let col = 1; col <= headers.length; col++) {
        const header = headers[col - 1];
        if (!header.startsWith('_') && !header.includes('-')) {
          worksheet.mergeCells(groupStartRow, col, lastRow, col);
        }
      }
    }
  }

  const filename = `form_${formId}_export_${jobId}.xlsx`;
  const filepath = path.join(config.upload.dir, filename);
  await workbook.xlsx.writeFile(filepath);

  return `/uploads/${filename}`;
}

function buildExportHeaders(fieldConfig: ExportFieldConfig[]): string[] {
  const headers: string[] = ['所属记录ID', '提交时间'];

  for (const field of fieldConfig) {
    if (field.isSubtable && field.subFields) {
      for (const subField of field.subFields) {
        headers.push(`${field.label}-${subField.label}`);
      }
    } else {
      headers.push(field.label);
    }
  }

  return headers;
}

export const createExportJob = async (
  formId: string,
  format: ExportFormat,
  filters: any,
  options?: {
    expandSubtables?: boolean;
    selectedFields?: string[];
  },
  createdById?: string
): Promise<ExportJob> => {
  const exportJob = exportJobRepository.create({
    formId,
    format,
    filters,
    createdById,
    status: 'pending',
  });

  await exportJobRepository.save(exportJob);

  await exportQueue.add({
    jobId: exportJob.id,
    formId,
    format,
    filters,
    expandSubtables: options?.expandSubtables ?? true,
    selectedFields: options?.selectedFields,
  });

  return exportJob;
};
