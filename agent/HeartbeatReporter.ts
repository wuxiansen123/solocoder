import os from 'os';

export class HeartbeatReporter {
  private agentId: string;
  private apiBaseUrl: string;
  private interval: number;
  private timer: NodeJS.Timeout | null = null;
  private taskCount: number = 0;
  private status: 'running' | 'paused' | 'error' = 'running';

  constructor(agentId: string, apiBaseUrl: string, interval: number = 30000) {
    this.agentId = agentId;
    this.apiBaseUrl = apiBaseUrl;
    this.interval = interval;
  }

  public start() {
    this.sendHeartbeat();
    this.timer = setInterval(() => this.sendHeartbeat(), this.interval);
    console.log('Heartbeat reporter started');
  }

  public stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    console.log('Heartbeat reporter stopped');
  }

  public setTaskCount(count: number) {
    this.taskCount = count;
  }

  public setStatus(status: 'running' | 'paused' | 'error') {
    this.status = status;
  }

  private async sendHeartbeat() {
    try {
      const hostname = os.hostname();
      const memoryUsage = process.memoryUsage();
      const cpus = os.cpus();

      const cpuUsage = cpus.length > 0 ? 
        cpus.reduce((sum, cpu) => sum + cpu.times.user + cpu.times.sys, 0) / cpus.length / 1000000 : 0;

      const heartbeatData = {
        agentId: this.agentId,
        hostname,
        status: this.status,
        ipAddress: this.getIpAddress(),
        memoryUsage: memoryUsage.heapUsed / 1024 / 1024,
        cpuUsage,
        tasksCount: this.taskCount
      };

      await fetch(`${this.apiBaseUrl}/api/v1/agents/heartbeat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(heartbeatData)
      });

      console.log('Heartbeat sent:', heartbeatData);
    } catch (error) {
      console.error('Error sending heartbeat:', error);
    }
  }

  private getIpAddress(): string {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      const iface = interfaces[name];
      if (iface) {
        for (const addr of iface) {
          if (addr.family === 'IPv4' && !addr.internal) {
            return addr.address;
          }
        }
      }
    }
    return '127.0.0.1';
  }
}
