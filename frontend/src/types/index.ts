export interface DataSource {
  id: string;
  name: string;
  type: 'mysql' | 'postgresql' | 'mongodb' | 'elasticsearch' | 'kafka' | 'rabbitmq' | 'http_api';
  connectionConfig: Record<string, any>;
  poolParams?: Record<string, any>;
  status: 'connected' | 'disconnected' | 'error';
  lastCheckTime?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SyncTask {
  id: string;
  name: string;
  sourceDataSourceId: string;
  targetDataSourceId: string;
  sourceDataSource?: DataSource;
  targetDataSource?: DataSource;
  sourceObjectName: string;
  targetObjectName: string;
  syncType: 'full' | 'incremental' | 'realtime_cdc';
  fieldMapping?: Array<{ sourceField: string; targetField: string; transform?: string }>;
  transformRules?: Array<{ type: string; params: Record<string, any> }>;
  scheduleConfig?: {
    mode: 'once' | 'cron' | 'continuous';
    cronExpr?: string;
    batchSize?: number;
    maxTps?: number;
  };
  status: 'idle' | 'running' | 'paused' | 'error' | 'stopped';
  createdAt: string;
  updatedAt: string;
}

export interface TaskExecution {
  id: string;
  taskId: string;
  startTime: string;
  endTime?: string;
  totalRows: number;
  successRows: number;
  failedRows: number;
  status: 'running' | 'completed' | 'failed';
  errorMessage?: string;
  createdAt: string;
}

export interface AlertRule {
  id: string;
  name: string;
  metric: 'lag' | 'tps' | 'status';
  operator: '>' | '>=' | '<' | '<=' | '=' | '!=';
  threshold: number;
  notificationType: 'email' | 'webhook';
  notificationConfig?: Record<string, any>;
  enabled: boolean;
  createdAt: string;
}

export interface AlertEvent {
  id: string;
  ruleId: string;
  taskId?: string;
  rule?: AlertRule;
  task?: SyncTask;
  triggerValue: number;
  description: string;
  status: 'triggered' | 'acknowledged' | 'resolved';
  triggeredAt: string;
  resolvedAt?: string;
}

export interface DeadLetterQueue {
  id: string;
  taskId: string;
  task?: SyncTask;
  data: Record<string, any>;
  failureReason: string;
  retryCount: number;
  status: 'pending' | 'retrying' | 'resolved' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  totalTasks: number;
  runningTasks: number;
  pausedTasks: number;
  errorTasks: number;
  stoppedTasks: number;
  averageLag: number;
  totalTps: number;
  deadLetterCount: number;
}

export interface TaskMetrics {
  currentLag: number;
  currentTps: number;
  totalRows: number;
  successRows: number;
  failedRows: number;
  isRunning: boolean;
}

// 数据质量相关类型
export interface ConsistencyReport {
  id: string;
  taskId: string;
  totalSourceRows: number;
  totalTargetRows: number;
  matchedRows: number;
  mismatchRows: number;
  missingInTarget: number;
  missingInSource: number;
  consistencyRate: number;
  checkTime: string;
  status: string;
  createdAt: string;
}

export interface ConsistencyDetail {
  id: string;
  reportId: string;
  primaryKey: string;
  type: 'mismatch' | 'missing_in_target' | 'missing_in_source';
  sourceData?: Record<string, any>;
  targetData?: Record<string, any>;
  diffColumns?: string[];
}

export interface SlaPolicy {
  id: string;
  taskId: string;
  metric: 'latency' | 'tps' | 'consistency';
  threshold: number;
  evaluationWindowMinutes: number;
  notificationLevel: 'normal' | 'warning' | 'critical';
  notifiers?: Array<{
    type: 'email' | 'webhook' | 'slack';
    target: string;
    escalationLevel: number;
  }>;
  enabled: boolean;
  createdAt: string;
}

export interface SlaViolation {
  id: string;
  policyId: string;
  taskId: string;
  metricValue: number;
  violationCount: number;
  createdAt: string;
  resolvedAt?: string;
  policy?: SlaPolicy;
}

export interface SlaDailyStat {
  id: string;
  taskId: string;
  statDate: string;
  avgLatency: number;
  minTps: number;
  maxTps: number;
  avgTps: number;
  consistencyPassRate: number;
  totalViolations: number;
  createdAt: string;
}

export interface TargetHealth {
  id: string;
  taskId: string;
  checkTime: string;
  connectionStatus: 'healthy' | 'degraded' | 'unhealthy';
  writeLatency?: number;
  queueSize?: number;
  errorCount?: number;
  lastError?: string;
}

export interface ConsistencyCheckResult {
  totalSourceRows: number;
  totalTargetRows: number;
  matchedRows: number;
  mismatchRows: number;
  missingInTarget: number;
  missingInSource: number;
  consistencyRate: number;
  details: ConsistencyDetail[];
}
