import { Request, Response } from 'express';
import { ParseRule } from '../models';
import { v4 as uuidv4 } from 'uuid';

const BUILTIN_RULES = [
  {
    id: uuidv4(),
    name: 'NGINX Access Log',
    type: 'grok' as const,
    pattern: '%{IPORHOST:clientip} %{USER:ident} %{USER:auth} \\[%{HTTPDATE:timestamp}\\] "(?:%{WORD:method} %{NOTSPACE:request}(?: HTTP/%{NUMBER:httpversion})?|%{DATA:rawrequest})" %{NUMBER:response} (?:%{NUMBER:bytes}|-)',
    grokTemplateName: 'NGINX_ACCESS',
    fieldMappings: [],
    ruleType: 'builtin' as const
  },
  {
    id: uuidv4(),
    name: 'NGINX Error Log',
    type: 'grok' as const,
    pattern: '%{DATE:date} %{TIME:time} \\[%{WORD:severity}\\] %{NUMBER:pid}#%{NUMBER:tid}: \\*%{NUMBER:cid} %{GREEDYDATA:message}, client: %{IPORHOST:clientip}, server: %{DATA:server}, request: "%{DATA:request}"',
    grokTemplateName: 'NGINX_ERROR',
    fieldMappings: [],
    ruleType: 'builtin' as const
  },
  {
    id: uuidv4(),
    name: 'Apache Access Log',
    type: 'grok' as const,
    pattern: '%{COMBINEDAPACHELOG}',
    grokTemplateName: 'APACHE_ACCESS',
    fieldMappings: [],
    ruleType: 'builtin' as const
  },
  {
    id: uuidv4(),
    name: 'Java Stack Trace',
    type: 'grok' as const,
    pattern: '%{JAVASTACKTRACEPART}',
    grokTemplateName: 'JAVA_STACKTRACE',
    fieldMappings: [],
    ruleType: 'builtin' as const
  },
  {
    id: uuidv4(),
    name: 'Syslog Standard',
    type: 'grok' as const,
    pattern: '%{SYSLOGTIMESTAMP:syslog_timestamp} %{SYSLOGHOST:syslog_hostname} %{DATA:syslog_program}(?:\\[%{POSINT:syslog_pid}\\])?: %{GREEDYDATA:syslog_message}',
    grokTemplateName: 'SYSLOG',
    fieldMappings: [],
    ruleType: 'builtin' as const
  },
  {
    id: uuidv4(),
    name: 'MySQL Slow Query',
    type: 'grok' as const,
    pattern: '# Time: %{NOTSPACE:date_time}\\s+# User@Host: %{USER:user}\\[%{USER:current_user}\\] @ %{HOSTNAME:hostname} \\[%{IP:ip}\\]\\s+# Query_time: %{NUMBER:query_time:float} Lock_time: %{NUMBER:lock_time:float} Rows_sent: %{NUMBER:rows_sent:int} Rows_examined: %{NUMBER:rows_examined:int}\\s+SET timestamp=%{NUMBER:timestamp};\\s+%{GREEDYDATA:query}',
    grokTemplateName: 'MYSQL_SLOW_QUERY',
    fieldMappings: [],
    ruleType: 'builtin' as const
  },
  {
    id: uuidv4(),
    name: 'PostgreSQL Log',
    type: 'grok' as const,
    pattern: '%{DATE:date} %{TIME:time} %{WORD:timezone} \\[%{NUMBER:pid}\\]: \\[%{NUMBER:line}\\] %{WORD:level}:  duration: %{NUMBER:duration:float} ms  statement: %{GREEDYDATA:statement}',
    grokTemplateName: 'POSTGRESQL_LOG',
    fieldMappings: [],
    ruleType: 'builtin' as const
  },
  {
    id: uuidv4(),
    name: 'Redis Log',
    type: 'grok' as const,
    pattern: '%{POSINT:pid}:%{CHAR:role} %{MONTHDAY:day} %{MONTH:month} %{TIME:time} \\* %{GREEDYDATA:message}',
    grokTemplateName: 'REDIS_LOG',
    fieldMappings: [],
    ruleType: 'builtin' as const
  },
  {
    id: uuidv4(),
    name: 'Docker JSON Log',
    type: 'json' as const,
    pattern: '',
    grokTemplateName: 'DOCKER_JSON_FILE',
    fieldMappings: [],
    ruleType: 'builtin' as const
  },
  {
    id: uuidv4(),
    name: 'Kubernetes Log',
    type: 'grok' as const,
    pattern: '\\[%{TIMESTAMP_ISO8601:timestamp}\\] %{DATA:stream} %{DATA:pod_name}/%{DATA:container_name}\\[%{DATA:namespace}\\]: %{GREEDYDATA:message}',
    grokTemplateName: 'KUBERNETES_LOG',
    fieldMappings: [],
    ruleType: 'builtin' as const
  }
];

const simpleGrokPatterns: Record<string, string> = {
  '%{IPORHOST}': '(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)|(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*)',
  '%{USER}': '[a-zA-Z0-9_-]+',
  '%{HTTPDATE}': '\\d{2}/[A-Z][a-z]{2}/\\d{4}:\\d{2}:\\d{2}:\\d{2} (\\+|-)\\d{4}',
  '%{WORD}': '\\b\\w+\\b',
  '%{NOTSPACE}': '\\S+',
  '%{NUMBER}': '-?\\d+(\\.\\d+)?',
  '%{DATA}': '.*?',
  '%{GREEDYDATA}': '.*',
  '%{DATE}': '\\d{4}-\\d{2}-\\d{2}',
  '%{TIME}': '\\d{2}:\\d{2}:\\d{2}',
  '%{POSINT}': '\\d+',
  '%{MONTHDAY}': '(?:0?[1-9]|[12][0-9]|3[01])',
  '%{MONTH}': '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)',
  '%{TIMESTAMP_ISO8601}': '\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?(?:Z|[+-]\\d{2}:\\d{2})?'
};

const grokToRegex = (pattern: string): string => {
  let regex = pattern;
  
  for (const [grokPattern, regexPattern] of Object.entries(simpleGrokPatterns)) {
    const basePattern = grokPattern.replace('%{', '').replace('}', '');
    const patternWithCapture = new RegExp(`%\\{${basePattern}:([a-zA-Z_][a-zA-Z0-9_]*)(?::[^}]+)?\\}`, 'g');
    
    regex = regex.replace(patternWithCapture, (match, captureName) => {
      return `(${regexPattern})`;
    });
    
    const simplePattern = new RegExp(`%\\{${basePattern}\\}`, 'g');
    regex = regex.replace(simplePattern, regexPattern);
  }
  
  return regex;
};

const extractFieldNames = (pattern: string): string[] => {
  const fieldRegex = /%\{[^:}]+:([a-zA-Z_][a-zA-Z0-9_]*)(?::[^}]+)?\}/g;
  const fields: string[] = [];
  let match;
  
  while ((match = fieldRegex.exec(pattern)) !== null) {
    fields.push(match[1]);
  }
  
  return fields;
};

export const initializeBuiltinRules = async () => {
  try {
    for (const rule of BUILTIN_RULES) {
      await ParseRule.findOrCreate({
        where: { grokTemplateName: rule.grokTemplateName, ruleType: 'builtin' },
        defaults: rule
      });
    }
    console.log('Built-in parse rules initialized');
  } catch (error) {
    console.error('Error initializing built-in rules:', error);
  }
};

export const getParseRules = async (req: Request, res: Response) => {
  try {
    const { type, ruleType } = req.query;
    
    const where: any = {};
    if (type) where.type = type;
    if (ruleType) where.ruleType = ruleType;

    const rules = await ParseRule.findAll({
      where,
      order: [['createdAt', 'DESC']]
    });

    res.json(rules);
  } catch (error) {
    console.error('Error getting parse rules:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getParseRule = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const rule = await ParseRule.findByPk(id);

    if (!rule) {
      return res.status(404).json({ error: 'Parse rule not found' });
    }

    res.json(rule);
  } catch (error) {
    console.error('Error getting parse rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createParseRule = async (req: Request, res: Response) => {
  try {
    const { name, type, pattern, grokTemplateName, fieldMappings, sample } = req.body;

    const rule = await ParseRule.create({
      name,
      type,
      pattern,
      grokTemplateName,
      fieldMappings: fieldMappings || [],
      sample,
      ruleType: 'custom'
    });

    res.status(201).json(rule);
  } catch (error) {
    console.error('Error creating parse rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateParseRule = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, type, pattern, grokTemplateName, fieldMappings, sample } = req.body;

    const rule = await ParseRule.findByPk(id);
    if (!rule) {
      return res.status(404).json({ error: 'Parse rule not found' });
    }

    if (rule.ruleType === 'builtin') {
      return res.status(403).json({ error: 'Cannot modify built-in rules' });
    }

    await rule.update({
      name,
      type,
      pattern,
      grokTemplateName,
      fieldMappings,
      sample
    });

    res.json(rule);
  } catch (error) {
    console.error('Error updating parse rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteParseRule = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const rule = await ParseRule.findByPk(id);
    if (!rule) {
      return res.status(404).json({ error: 'Parse rule not found' });
    }

    if (rule.ruleType === 'builtin') {
      return res.status(403).json({ error: 'Cannot delete built-in rules' });
    }

    await rule.destroy();
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting parse rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const testParseRule = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { sample } = req.body;

    const rule = await ParseRule.findByPk(id);
    if (!rule) {
      return res.status(404).json({ error: 'Parse rule not found' });
    }

    let parsedResult: any = {};
    let success = false;

    if (rule.type === 'json') {
      try {
        parsedResult = JSON.parse(sample);
        success = true;
      } catch (error) {
        parsedResult = { error: 'Invalid JSON' };
      }
    } else if (rule.type === 'regex' || rule.type === 'grok') {
      let regexPattern = rule.pattern;
      
      if (rule.type === 'grok') {
        regexPattern = grokToRegex(rule.pattern);
      }

      try {
        const regex = new RegExp(regexPattern);
        const match = sample.match(regex);
        
        if (match) {
          if (rule.type === 'grok') {
            const fieldNames = extractFieldNames(rule.pattern);
            fieldNames.forEach((field, index) => {
              if (match[index + 1]) {
                parsedResult[field] = match[index + 1];
              }
            });
          } else {
            for (let i = 1; i < match.length; i++) {
              parsedResult[`group_${i}`] = match[i];
            }
          }
          success = true;
        } else {
          parsedResult = { error: 'No match found' };
        }
      } catch (error) {
        parsedResult = { error: 'Invalid regular expression' };
      }
    }

    res.json({
      success,
      input: sample,
      result: parsedResult,
      pattern: rule.pattern,
      type: rule.type
    });
  } catch (error) {
    console.error('Error testing parse rule:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
