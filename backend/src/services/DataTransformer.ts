import logger from '../utils/logger';

export interface TransformRule {
  type: 'field_mapping' | 'mask' | 'filter' | 'value_convert';
  params: any;
}

export interface FieldMappingRule {
  sourceField: string;
  targetField: string;
  transform?: string;
}

export interface MaskRule {
  field: string;
  type: 'phone' | 'id_card' | 'email' | 'custom';
  pattern?: string;
  replaceWith?: string;
}

export interface FilterRule {
  field: string;
  operator: '=' | '!=' | '>' | '<' | '>=' | '<=' | 'IN' | 'NOT_IN' | 'MATCH_REGEX';
  value: any;
}

export interface ValueConvertRule {
  field: string;
  type: 'date_format' | 'number_format' | 'enum_mapping' | 'expression';
  params: {
    sourceFormat?: string;
    targetFormat?: string;
    decimalPlaces?: number;
    mapping?: Record<string, any>;
    expression?: string;
  };
}

export class DataTransformer {
  private rules: TransformRule[];
  private fieldMappings: FieldMappingRule[];

  constructor(rules: TransformRule[] = [], fieldMappings: FieldMappingRule[] = []) {
    this.rules = rules;
    this.fieldMappings = fieldMappings;
  }

  transform(data: Record<string, any>): { 
    data: Record<string, any>; 
    filtered: boolean;
    errors: string[] 
  } {
    const errors: string[] = [];
    let result = { ...data };
    let filtered = false;

    try {
      result = this.applyFieldMapping(result);

      for (const rule of this.rules) {
        if (filtered) break;

        switch (rule.type) {
          case 'mask':
            result = this.applyMask(result, rule.params as MaskRule);
            break;
          case 'filter':
            filtered = this.applyFilter(result, rule.params as FilterRule);
            break;
          case 'value_convert':
            result = this.applyValueConvert(result, rule.params as ValueConvertRule);
            break;
        }
      }

      this.validateResult(result, errors);

    } catch (error: any) {
      errors.push(`Transform error: ${error.message}`);
      logger.error('Data transformation error:', error);
    }

    return { data: result, filtered, errors };
  }

  private applyFieldMapping(data: Record<string, any>): Record<string, any> {
    if (this.fieldMappings.length === 0) return data;

    const result: Record<string, any> = {};
    
    for (const mapping of this.fieldMappings) {
      if (data[mapping.sourceField] !== undefined) {
        result[mapping.targetField] = data[mapping.sourceField];
      }
    }

    return result;
  }

  private applyMask(data: Record<string, any>, rule: MaskRule): Record<string, any> {
    const result = { ...data };
    const value = result[rule.field];
    
    if (value === undefined || value === null) return result;

    const strValue = String(value);

    switch (rule.type) {
      case 'phone':
        result[rule.field] = strValue.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
        break;
      case 'id_card':
        result[rule.field] = strValue.replace(/(\d{6})\d{8}(\d{4})/, '$1********$2');
        break;
      case 'email':
        result[rule.field] = strValue.replace(/(.{2}).*(@.*)/, '$1***$2');
        break;
      case 'custom':
        if (rule.pattern && rule.replaceWith !== undefined) {
          result[rule.field] = strValue.replace(new RegExp(rule.pattern), rule.replaceWith);
        }
        break;
    }

    return result;
  }

  private applyFilter(data: Record<string, any>, rule: FilterRule): boolean {
    const value = data[rule.field];

    switch (rule.operator) {
      case '=':
        return value !== rule.value;
      case '!=':
        return value === rule.value;
      case '>':
        return value <= rule.value;
      case '<':
        return value >= rule.value;
      case '>=':
        return value < rule.value;
      case '<=':
        return value > rule.value;
      case 'IN':
        return !Array.isArray(rule.value) || !rule.value.includes(value);
      case 'NOT_IN':
        return Array.isArray(rule.value) && rule.value.includes(value);
      case 'MATCH_REGEX':
        return !new RegExp(rule.value).test(String(value));
      default:
        return false;
    }
  }

  private applyValueConvert(data: Record<string, any>, rule: ValueConvertRule): Record<string, any> {
    const result = { ...data };
    const value = result[rule.field];
    
    if (value === undefined || value === null) return result;

    switch (rule.type) {
      case 'date_format':
        result[rule.field] = this.formatDate(value, rule.params.sourceFormat, rule.params.targetFormat);
        break;
      case 'number_format':
        result[rule.field] = Number(value).toFixed(rule.params.decimalPlaces || 2);
        break;
      case 'enum_mapping':
        if (rule.params.mapping && rule.params.mapping[value] !== undefined) {
          result[rule.field] = rule.params.mapping[value];
        }
        break;
      case 'expression':
        result[rule.field] = this.evaluateExpression(value, rule.params.expression || '', data);
        break;
    }

    return result;
  }

  private formatDate(value: any, sourceFormat?: string, targetFormat?: string): string {
    const date = new Date(value);
    if (isNaN(date.getTime())) return String(value);

    if (!targetFormat) return date.toISOString();

    return targetFormat
      .replace('YYYY', String(date.getFullYear()))
      .replace('MM', String(date.getMonth() + 1).padStart(2, '0'))
      .replace('DD', String(date.getDate()).padStart(2, '0'))
      .replace('HH', String(date.getHours()).padStart(2, '0'))
      .replace('mm', String(date.getMinutes()).padStart(2, '0'))
      .replace('ss', String(date.getSeconds()).padStart(2, '0'));
  }

  private evaluateExpression(value: any, expression: string, fullData: Record<string, any>): any {
    try {
      const context = { $value: value, $data: fullData };
      const keys = Object.keys(context);
      const values = Object.values(context);
      const fn = new Function(...keys, `return ${expression}`);
      return fn(...values);
    } catch (error) {
      logger.warn(`Expression evaluation failed: ${expression}`, error);
      return value;
    }
  }

  private validateResult(data: Record<string, any>, errors: string[]): void {
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) {
        errors.push(`Field ${key} is undefined`);
      }
    }
  }

  transformBatch(data: Record<string, any>[]): Array<{
    data: Record<string, any>;
    filtered: boolean;
    errors: string[];
  }> {
    return data.map(item => this.transform(item));
  }
}

export default DataTransformer;
