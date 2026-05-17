export class FormulaService {
  private parseExpression(expression: string, data: any): any {
    const expr = expression.replace(/\{\{([^}]+)\}\}/g, (_, field) => {
      const value = this.getNestedValue(data, field.trim());
      if (typeof value === 'number') return value.toString();
      if (typeof value === 'string') return `'${value.replace(/'/g, "\\'")}'`;
      return 'null';
    });
    return this.evaluateExpression(expr);
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((acc, part) => {
      const match = part.match(/(\w+)\[(\d+)\]/);
      if (match) {
        const [, key, index] = match;
        return acc?.[key]?.[parseInt(index)];
      }
      return acc?.[part];
    }, obj);
  }

  private evaluateExpression(expr: string): any {
    try {
      const fn = new Function(`
        const { SUM, AVG, MAX, MIN, COUNT, ROUND, ABS, IF, SWITCH, AND, OR, NOT, CONCAT, LEFT, RIGHT, LEN, REPLACE, DATE_DIFF, NOW, TODAY } = this.functions;
        return ${expr};
      `);
      return fn.call({ functions: this.builtInFunctions });
    } catch (error) {
      console.error('Formula evaluation error:', error);
      return null;
    }
  }

  private builtInFunctions: Record<string, (...args: any[]) => any> = {
    SUM: (...args: any[]) => args.filter(a => !isNaN(a)).reduce((a, b) => a + Number(b), 0),
    AVG: (...args: any[]) => {
      const nums = args.filter(a => !isNaN(a));
      return nums.length ? nums.reduce((a, b) => a + Number(b), 0) / nums.length : 0;
    },
    MAX: (...args: any[]) => Math.max(...args.filter(a => !isNaN(a)).map(Number)),
    MIN: (...args: any[]) => Math.min(...args.filter(a => !isNaN(a)).map(Number)),
    COUNT: (...args: any[]) => args.filter(a => a !== null && a !== undefined).length,
    ROUND: (num: number, decimals = 0) => Number(Math.round(Number(num) * Math.pow(10, decimals)) / Math.pow(10, decimals)),
    ABS: (num: number) => Math.abs(Number(num)),
    
    IF: (condition: boolean, trueVal: any, falseVal: any) => condition ? trueVal : falseVal,
    SWITCH: (value: any, ...cases: any[]) => {
      for (let i = 0; i < cases.length - 1; i += 2) {
        if (value === cases[i]) return cases[i + 1];
      }
      return cases[cases.length - 1];
    },
    AND: (...args: boolean[]) => args.every(Boolean),
    OR: (...args: boolean[]) => args.some(Boolean),
    NOT: (val: boolean) => !val,
    
    CONCAT: (...args: string[]) => args.join(''),
    LEFT: (str: string, len: number) => String(str).substring(0, len),
    RIGHT: (str: string, len: number) => String(str).substring(String(str).length - len),
    LEN: (str: string) => String(str).length,
    REPLACE: (str: string, search: string, replace: string) => String(str).split(search).join(replace),
    
    DATE_DIFF: (date1: string, date2: string, unit = 'day') => {
      const d1 = new Date(date1);
      const d2 = new Date(date2);
      const diff = d2.getTime() - d1.getTime();
      switch (unit) {
        case 'day': return Math.floor(diff / (1000 * 60 * 60 * 24));
        case 'hour': return Math.floor(diff / (1000 * 60 * 60));
        case 'minute': return Math.floor(diff / (1000 * 60));
        case 'second': return Math.floor(diff / 1000);
        default: return Math.floor(diff / (1000 * 60 * 60 * 24));
      }
    },
    NOW: () => new Date().toISOString(),
    TODAY: () => new Date().toISOString().split('T')[0],
  };

  calculateFormulas(schema: any, data: any): any {
    const result = { ...data };
    
    if (!schema?.properties) return result;
    
    Object.entries(schema.properties).forEach(([key, prop]: [string, any]) => {
      if (prop.formula) {
        result[key] = this.parseExpression(prop.formula, data);
      }
      if (prop['x-type'] === 'subform' && prop.items?.properties && data[key]) {
        result[key] = data[key].map((item: any) => this.calculateFormulas(prop.items, item));
      }
    });
    
    return result;
  }

  validateFormula(expression: string): { valid: boolean; error?: string } {
    try {
      const testData = {};
      this.parseExpression(expression, testData);
      return { valid: true };
    } catch (error: any) {
      return { valid: false, error: error.message };
    }
  }
}

export const formulaService = new FormulaService();
