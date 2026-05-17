export interface CleanRule {
  field: string;
  ruleType: 'format' | 'unify' | 'fill' | 'trim' | 'number_round' | 'number_scale' | 'regex_replace';
  params?: any;
}

export class DataCleanService {
  applyRules(data: any, rules: CleanRule[]): any {
    const result = { ...data };
    
    rules.forEach(rule => {
      const value = result[rule.field];
      if (value === undefined || value === null) return;
      
      switch (rule.ruleType) {
        case 'trim':
          result[rule.field] = this.trim(value);
          break;
        case 'format':
          result[rule.field] = this.format(value, rule.params);
          break;
        case 'unify':
          result[rule.field] = this.unify(value, rule.params);
          break;
        case 'fill':
          result[rule.field] = this.fill(value, rule.params);
          break;
        case 'number_round':
          result[rule.field] = this.numberRound(value, rule.params);
          break;
        case 'number_scale':
          result[rule.field] = this.numberScale(value, rule.params);
          break;
        case 'regex_replace':
          result[rule.field] = this.regexReplace(value, rule.params);
          break;
      }
    });
    
    return result;
  }

  private trim(value: any): string {
    return String(value).trim();
  }

  private format(value: any, params?: any): any {
    const format = params?.format;
    switch (format) {
      case 'phone':
        return String(value).replace(/\D/g, '').replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3');
      case 'email':
        return String(value).toLowerCase().trim();
      case 'uppercase':
        return String(value).toUpperCase();
      case 'lowercase':
        return String(value).toLowerCase();
      default:
        return value;
    }
  }

  private unify(value: any, params?: any): any {
    const mappings = params?.mappings || {};
    return mappings[value] !== undefined ? mappings[value] : value;
  }

  private fill(value: any, params?: any): any {
    const defaultValue = params?.default;
    if (value === '' || value === null || value === undefined) {
      return defaultValue;
    }
    return value;
  }

  private numberRound(value: any, params?: any): number {
    const decimals = params?.decimals || 2;
    return Number(Number(value).toFixed(decimals));
  }

  private numberScale(value: any, params?: any): number {
    const scale = params?.scale || 1;
    return Number(value) * scale;
  }

  private regexReplace(value: any, params?: any): string {
    const pattern = params?.pattern;
    const replacement = params?.replacement || '';
    if (!pattern) return String(value);
    return String(value).replace(new RegExp(pattern, 'g'), replacement);
  }

  findDuplicates(data: any[], field: string): Map<any, any[]> {
    const groups = new Map();
    
    data.forEach(item => {
      const key = item[field];
      if (key !== undefined && key !== null && key !== '') {
        if (!groups.has(key)) {
          groups.set(key, []);
        }
        groups.get(key).push(item);
      }
    });
    
    for (const [key, items] of groups) {
      if (items.length <= 1) {
        groups.delete(key);
      }
    }
    
    return groups;
  }

  mergeDuplicates(items: any[], primaryKey: string, mergeStrategy: Record<string, 'first' | 'last' | 'sum' | 'concat'>): any {
    if (items.length === 0) return null;
    if (items.length === 1) return items[0];
    
    const result: any = {};
    
    Object.keys(items[0]).forEach(key => {
      const strategy = mergeStrategy[key] || 'first';
      
      switch (strategy) {
        case 'first':
          result[key] = items[0][key];
          break;
        case 'last':
          result[key] = items[items.length - 1][key];
          break;
        case 'sum':
          result[key] = items.reduce((sum, item) => sum + (Number(item[key]) || 0), 0);
          break;
        case 'concat':
          result[key] = items.map(item => String(item[key] || '')).join(', ');
          break;
      }
    });
    
    return result;
  }
}

export const dataCleanService = new DataCleanService();
