import { Server, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import redis from '../config/redis';
import { v4 as uuidv4 } from 'uuid';

interface Subscription {
  keywords?: string[];
  level?: string;
  hostname?: string;
  service?: string;
}

interface ConnectedClient {
  id: string;
  socket: WebSocket;
  subscription: Subscription | null;
  lastPing: number;
}

class WebSocketService {
  private wss: Server;
  private clients: Map<string, ConnectedClient> = new Map();
  private readonly PING_INTERVAL = 30000;
  private readonly MAX_CONNECTIONS = 500;

  constructor() {
    this.wss = new Server({ noServer: true });
    this.setupEventHandlers();
    this.startPingInterval();
    this.subscribeToLogs();
  }

  public getServer(): Server {
    return this.wss;
  }

  private setupEventHandlers() {
    this.wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
      if (this.clients.size >= this.MAX_CONNECTIONS) {
        ws.close(1013, 'Maximum connections reached');
        return;
      }

      const clientId = uuidv4();
      const client: ConnectedClient = {
        id: clientId,
        socket: ws,
        subscription: null,
        lastPing: Date.now()
      };

      this.clients.set(clientId, client);
      console.log(`Client ${clientId} connected. Total clients: ${this.clients.size}`);

      ws.on('message', (data) => {
        this.handleClientMessage(clientId, data.toString());
      });

      ws.on('close', () => {
        this.clients.delete(clientId);
        console.log(`Client ${clientId} disconnected. Total clients: ${this.clients.size}`);
      });

      ws.on('error', (error) => {
        console.error(`WebSocket error for client ${clientId}:`, error);
      });

      ws.send(JSON.stringify({
        type: 'connected',
        clientId,
        message: 'Connection established'
      }));
    });
  }

  private handleClientMessage(clientId: string, data: string) {
    const client = this.clients.get(clientId);
    if (!client) return;

    try {
      const message = JSON.parse(data);

      switch (message.type) {
        case 'subscribe':
          client.subscription = message.filters || {};
          client.socket.send(JSON.stringify({
            type: 'subscribed',
            filters: client.subscription
          }));
          console.log(`Client ${clientId} subscribed to filters:`, client.subscription);
          break;

        case 'unsubscribe':
          client.subscription = null;
          client.socket.send(JSON.stringify({
            type: 'unsubscribed'
          }));
          console.log(`Client ${clientId} unsubscribed`);
          break;

        case 'pong':
          client.lastPing = Date.now();
          break;

        default:
          console.log(`Unknown message type from client ${clientId}:`, message.type);
      }
    } catch (error) {
      console.error(`Error parsing message from client ${clientId}:`, error);
    }
  }

  private startPingInterval() {
    setInterval(() => {
      const now = Date.now();
      
      for (const [clientId, client] of this.clients.entries()) {
        if (now - client.lastPing > 60000) {
          console.log(`Client ${clientId} timed out, closing connection`);
          client.socket.close(1001, 'Ping timeout');
          this.clients.delete(clientId);
        } else {
          client.socket.send(JSON.stringify({ type: 'ping' }));
        }
      }
    }, this.PING_INTERVAL);
  }

  private subscribeToLogs() {
    const subscriber = redis.duplicate();
    
    subscriber.subscribe('logs:realtime', (err, count) => {
      if (err) {
        console.error('Error subscribing to Redis channel:', err);
      } else {
        console.log(`Subscribed to Redis channel. Subscriber count: ${count}`);
      }
    });

    subscriber.on('message', (channel, message) => {
      if (channel === 'logs:realtime') {
        this.broadcastLog(message);
      }
    });
  }

  private broadcastLog(logMessage: string) {
    try {
      const log = JSON.parse(logMessage);

      for (const [clientId, client] of this.clients.entries()) {
        if (!client.subscription) continue;

        if (this.matchesFilter(log, client.subscription)) {
          client.socket.send(JSON.stringify({
            type: 'log',
            data: log
          }));
        }
      }
    } catch (error) {
      console.error('Error broadcasting log:', error);
    }
  }

  private matchesFilter(log: any, filter: Subscription): boolean {
    if (!log.message) return false;

    if (filter.keywords && filter.keywords.length > 0) {
      const message = log.message.toLowerCase();
      const hasKeyword = filter.keywords.some(keyword => 
        message.includes(keyword.toLowerCase())
      );
      if (!hasKeyword) return false;
    }

    if (filter.level && log.level !== filter.level) {
      return false;
    }

    if (filter.hostname && log.hostname) {
      const pattern = new RegExp('^' + filter.hostname.replace(/\*/g, '.*') + '$');
      if (!pattern.test(log.hostname)) {
        return false;
      }
    }

    if (filter.service && log.service !== filter.service) {
      return false;
    }

    return true;
  }

  public publishLog(log: any) {
    redis.publish('logs:realtime', JSON.stringify(log));
  }
}

export const webSocketService = new WebSocketService();
export default webSocketService;
