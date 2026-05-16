export function maskSensitiveValue(): string {
  return '******';
}

export function validateConfigValue(
  value: any,
  valueType: string,
  rules: any
): { valid: boolean; error?: string } {
  if (rules.required && (value === null || value === undefined || value === '')) {
    return { valid: false, error: 'Value is required' };
  }

  if (value === null || value === undefined) {
    return { valid: true };
  }

  switch (valueType) {
    case 'int':
      const intVal = parseInt(value);
      if (isNaN(intVal)) {
        return { valid: false, error: 'Value must be an integer' };
      }
      if (rules.min !== undefined && intVal < rules.min) {
        return { valid: false, error: `Value must be >= ${rules.min}` };
      }
      if (rules.max !== undefined && intVal > rules.max) {
        return { valid: false, error: `Value must be <= ${rules.max}` };
      }
      break;

    case 'float':
      const floatVal = parseFloat(value);
      if (isNaN(floatVal)) {
        return { valid: false, error: 'Value must be a number' };
      }
      if (rules.min !== undefined && floatVal < rules.min) {
        return { valid: false, error: `Value must be >= ${rules.min}` };
      }
      if (rules.max !== undefined && floatVal > rules.max) {
        return { valid: false, error: `Value must be <= ${rules.max}` };
      }
      break;

    case 'bool':
      if (typeof value !== 'boolean' && !['true', 'false', '1', '0'].includes(value.toString().toLowerCase())) {
        return { valid: false, error: 'Value must be a boolean' };
      }
      break;

    case 'json':
      try {
        JSON.parse(value);
      } catch (e) {
        return { valid: false, error: 'Invalid JSON format' };
      }
      break;

    case 'string':
    default:
      if (rules.pattern && !new RegExp(rules.pattern).test(value)) {
        return { valid: false, error: `Value does not match pattern: ${rules.pattern}` };
      }
      if (rules.options && Array.isArray(rules.options) && !rules.options.includes(value)) {
        return { valid: false, error: `Value must be one of: ${rules.options.join(', ')}` };
      }
      break;
  }

  return { valid: true };
}

export function resolveConfigReferences(configMap: Record<string, string | null>): Record<string, string | null> {
  const resolved: Record<string, string | null> = { ...configMap };
  const referenceRegex = /\$\{([^}]+)\}/g;

  let hasChanges = true;
  let iterations = 0;
  const maxIterations = 100;

  while (hasChanges && iterations < maxIterations) {
    hasChanges = false;
    iterations++;

    for (const key of Object.keys(resolved)) {
      const value = resolved[key];
      if (typeof value !== 'string') continue;

      let newValue = value;
      let match;

      while ((match = referenceRegex.exec(value)) !== null) {
        const refKey = match[1];
        if (refKey === key) {
          throw new Error(`Circular reference detected for key: ${key}`);
        }
        if (resolved[refKey] !== undefined) {
          newValue = newValue.replace(match[0], resolved[refKey] || '');
          hasChanges = true;
        }
      }

      resolved[key] = newValue;
    }
  }

  if (iterations >= maxIterations) {
    throw new Error('Maximum iterations reached, possible circular reference');
  }

  return resolved;
}
