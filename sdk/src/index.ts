import axios from 'axios';
import { EventEmitter } from 'events';
import CryptoJS from 'crypto-js';
import { v4 as uuidv4 } from 'uuid';

interface ConfigClientOptions {
  baseUrl: string;
  appId: string;
  env: string;
  timeout?: number;
  pollInterval?: number;
  enableCache?: boolean;
  cacheKey?: string;
  instanceId?: string;
  enableDriftDetection?: boolean;
}

interface ConfigChangeEvent {
  key: string;
  oldValue: any;
  newValue: any;
}

class ConfigClient extends EventEmitter {
  private baseUrl: string;
  private appId: string;
  private env: string;
  private timeout: number;
  private pollInterval: number;
  private enableCache: boolean;
  private cacheKey: string;
  private instanceId: string;
  private enableDriftDetection: boolean;
  private configs: Record<string, any> = {};
  private version: string | null = null;
  private polling: boolean = false;
  private pollTimer: any = null;
  private retryCount: number = 0;
  private maxRetryDelay: number = 30000;

  constructor(options: ConfigClientOptions) {
    super();
    this.baseUrl = options.baseUrl;
    this.appId = options.appId;
    this.env = options.env;
    this.timeout = options.timeout || 30000;
    this.pollInterval = options.pollInterval || 30000;
    this.enableCache = options.enableCache !== false;
    this.cacheKey = options.cacheKey || `config:${options.appId}:${options.env}`;
    this.instanceId = options.instanceId || uuidv4();
    this.enableDriftDetection = options.enableDriftDetection || false;
  }

  async reportSnapshot(): Promise<void> {
    if (!this.enableDriftDetection) return;
    try {
      await axios.post(
        `${this.baseUrl}/api/configs/${this.appId}/instances/${this.instanceId}/snapshot`,
        {
          env: this.env,
          configs: this.configs,
          version: this.version,
          timestamp: Date.now(),
        },
        { timeout: 10000 }
      );
    } catch (error) {
      console.error('Failed to report config snapshot:', error);
    }
  }

  async init(): Promise<void> {
    await this.fetchConfigs();
    if (this.enableDriftDetection) {
      await this.reportSnapshot();
    }
    this.startPolling();
  }

  private async fetchConfigs(): Promise<void> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/configs`, {
        params: {
          appId: this.appId,
          env: this.env,
        },
        timeout: 10000,
      });

      if (response.data.code === 0) {
        const oldConfigs = { ...this.configs };
        this.configs = response.data.data.configs;
        this.version = response.data.data.version;

        for (const key of Object.keys(this.configs)) {
          if (JSON.stringify(oldConfigs[key]) !== JSON.stringify(this.configs[key])) {
            this.emit('configChange', {
              key,
              oldValue: oldConfigs[key],
              newValue: this.configs[key],
            } as ConfigChangeEvent);
          }
        }

        if (this.enableCache) {
          this.saveToCache();
        }

        this.retryCount = 0;
      }
    } catch (error) {
      console.error('Failed to fetch configs:', error);
      if (this.enableCache) {
        this.loadFromCache();
      }
    }
  }

  private startPolling(): void {
    if (this.polling) return;
    this.polling = true;
    this.doPoll();
  }

  private async doPoll(): Promise<void> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/configs/poll`, {
        params: {
          appId: this.appId,
          env: this.env,
          version: this.version,
          timeout: this.timeout,
        },
        timeout: this.timeout + 5000,
      });

      if (response.data.code === 0 && response.data.data.changed) {
        await this.fetchConfigs();
      }

      this.retryCount = 0;
      this.scheduleNextPoll(1000);
    } catch (error) {
      console.error('Polling error:', error);
      this.retryCount++;
      const delay = Math.min(1000 * Math.pow(2, this.retryCount - 1), this.maxRetryDelay);
      this.scheduleNextPoll(delay);
    }
  }

  private scheduleNextPoll(delay: number): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
    }
    this.pollTimer = setTimeout(() => {
      if (this.polling) {
        this.doPoll();
      }
    }, delay);
  }

  stopPolling(): void {
    this.polling = false;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  get(key: string, defaultValue?: any): any {
    const config = this.configs[key];
    if (!config) return defaultValue;
    return config.value;
  }

  getAll(): Record<string, any> {
    const result: Record<string, any> = {};
    for (const key of Object.keys(this.configs)) {
      result[key] = this.configs[key].value;
    }
    return result;
  }

  getVersion(): string | null {
    return this.version;
  }

  onConfigChange(callback: (event: ConfigChangeEvent) => void): void {
    this.on('configChange', callback);
  }

  private saveToCache(): void {
    try {
      const data = JSON.stringify({
        configs: this.configs,
        version: this.version,
        timestamp: Date.now(),
      });
      const encrypted = CryptoJS.AES.encrypt(data, this.cacheKey).toString();
      localStorage.setItem(this.cacheKey, encrypted);
    } catch (error) {
      console.error('Failed to save to cache:', error);
    }
  }

  private loadFromCache(): boolean {
    try {
      const encrypted = localStorage.getItem(this.cacheKey);
      if (!encrypted) return false;

      const decrypted = CryptoJS.AES.decrypt(encrypted, this.cacheKey).toString(CryptoJS.enc.Utf8);
      const data = JSON.parse(decrypted);

      this.configs = data.configs || {};
      this.version = data.version;
      return true;
    } catch (error) {
      console.error('Failed to load from cache:', error);
      return false;
    }
  }

  clearCache(): void {
    try {
      localStorage.removeItem(this.cacheKey);
    } catch (error) {
      console.error('Failed to clear cache:', error);
    }
  }
}

export { ConfigClient, ConfigClientOptions, ConfigChangeEvent };
export default ConfigClient;
