import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { FormSchema } from '../models/FormDefinition';

const ajv = new Ajv({
  allErrors: true,
  strict: false,
  coerceTypes: true,
});
addFormats(ajv);

export interface ValidationError {
  field: string;
  message: string;
}

export class ValidationService {
  compileSchema(schema: FormSchema): any {
    return ajv.compile(schema);
  }

  validateData(data: any, validator: any): { valid: boolean; errors: ValidationError[] } {
    const valid = validator(data);
    if (valid) {
      return { valid: true, errors: [] };
    }

    const errors: ValidationError[] = validator.errors.map((err: any) => ({
      field: err.instancePath.substring(1) || err.params?.missingProperty || 'unknown',
      message: err.message || '验证失败',
    }));

    return { valid: false, errors };
  }

  validateWithSchema(data: any, schema: FormSchema): { valid: boolean; errors: ValidationError[] } {
    const validator = this.compileSchema(schema);
    return this.validateData(data, validator);
  }
}

export const validationService = new ValidationService();
