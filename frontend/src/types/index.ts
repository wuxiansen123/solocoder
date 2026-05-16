export interface User {
  id: string;
  username: string;
  email: string;
  full_name?: string;
  role: 'admin' | 'owner' | 'approver' | 'viewer';
  is_active: boolean;
  created_at: string;
}

export interface App {
  id: string;
  app_id: string;
  name: string;
  description?: string;
  owner_id: string;
  status: 'active' | 'archived';
  health_status: 'healthy' | 'degraded' | 'offline' | 'unknown';
  created_at: string;
  updated_at: string;
}

export interface Environment {
  id: string;
  app_id: string;
  name: 'dev' | 'test' | 'staging' | 'prod';
  deployment_regions?: any[];
  parent_env_id?: string | null;
  requires_approval: boolean;
  created_at: string;
  updated_at: string;
}

export interface ConfigGroup {
  id: string;
  app_id: string;
  name: string;
  description?: string;
  sort_order?: number;
  created_at: string;
  updated_at: string;
}

export interface ConfigItem {
  id: string;
  app_id: string;
  env_id: string;
  group_id?: string;
  key: string;
  value: string;
  value_type: 'string' | 'int' | 'float' | 'bool' | 'json' | 'yaml' | 'properties';
  description?: string;
  validation_rules?: any;
  is_sensitive: boolean;
  tags?: string[];
  version: number;
  created_by_id?: string;
  created_at: string;
  updated_at: string;
}

export interface ConfigRelease {
  id: string;
  app_id: string;
  env_id: string;
  version: string;
  release_type: 'full' | 'gray' | 'rollback';
  config_snapshot?: any;
  change_diff?: any[];
  approval_status: 'pending' | 'approved' | 'rejected';
  approver_id?: string;
  approval_comment?: string;
  approved_at?: string;
  publisher_id?: string;
  publish_status: 'releasing' | 'released' | 'rolling_back' | 'rolled_back';
  gray_percent: number;
  started_at: string;
  completed_at?: string;
  created_at: string;
}

export interface PushLog {
  id: string;
  release_id: string;
  instance_id: string;
  deployment_group_id?: string;
  pushed_at: string;
  status: 'pending' | 'success' | 'failed' | 'timeout';
  error_message?: string;
  received_version?: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  operator_id: string;
  operator?: User;
  operation_type: string;
  app_id?: string;
  env_id?: string;
  operation_details: any;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

export interface WebhookConfig {
  id: string;
  app_id: string;
  name: string;
  url: string;
  secret: string;
  events?: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WebhookLog {
  id: string;
  webhook_id: string;
  event_type: string;
  payload: any;
  status_code?: number;
  response_body?: string;
  sent_at: string;
  error_message?: string;
}

export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data: T;
}
