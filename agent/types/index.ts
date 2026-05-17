export interface LogMessage {
  hostname: string;
  filePath: string;
  taskId: string;
  timestamp: number;
  message: string;
  rawMessage: string;
}

export interface Checkpoint {
  taskId: string;
  filePath: string;
  inode: number;
  position: number;
  lastModified: number;
  updatedAt: number;
}

export interface InodeCheckpoint {
  inode: number;
  position: number;
  paths: string[];
  lastModified: number;
  updatedAt: number;
}

export interface CollectTask {
  id: string;
  name: string;
  type: 'file' | 'tcp' | 'http';
  pathPattern: string;
  kafkaTopic: string;
  parseRuleId?: string;
  enabled: boolean;
  inode?: number;
  hardlinkGroupId?: string;
}

export interface AgentConfig {
  agentId: string;
  checkpointPath: string;
  kafka: {
    brokers: string[];
    clientId: string;
  };
  api: {
    baseUrl: string;
    heartbeatInterval: number;
  };
  batch: {
    size: number;
    timeout: number;
  };
}
