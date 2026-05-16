import { Server as HTTPServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import User from '../models/User';
import OfflineMessage from '../models/OfflineMessage';
import Message from '../models/Message';
import ConversationMember from '../models/ConversationMember';
import MessageReaction from '../models/MessageReaction';
import ThreadReply from '../models/ThreadReply';
import PinnedMessage from '../models/PinnedMessage';
import WebRTCService from './WebRTCService';
import ComplianceService from './ComplianceService';
import { generateId } from '../utils/snowflake';
import redisClient from '../config/redis';

const HEARTBEAT_INTERVAL = 30000;
const MAX_MISSED_PONGS = 3;
const MAX_CONNECTIONS_PER_USER = 10;
const CONNECTION_THRESHOLD = 5000;

interface Connection {
  ws: WebSocket;
  userId: bigint;
  username: string;
  deviceId?: string;
  connectedAt: number;
  lastPongTime: number;
  missedPongs: number;
  heartbeatTimer?: NodeJS.Timeout;
}

interface ConnectionMetrics {
  p50: number;
  p95: number;
  p99: number;
  current: number;
  peak: number;
}

class WebSocketService {
  private wss: WebSocketServer;
  private connections: Map<bigint, Connection[]> = new Map();
  private userStatus: Map<bigint, 'online' | 'offline' | 'away'> = new Map();
  private typingStates: Map<string, NodeJS.Timeout> = new Map();
  
  private heartbeatInterval?: NodeJS.Timeout;
  private metricsInterval?: NodeJS.Timeout;
  private peakConnections: number = 0;
  private connectionHistory: number[] = [];

  public initialize(server: HTTPServer): void {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', async (ws, req) => {
      try {
        const url = new URL(req.url || '', `http://${req.headers.host}`);
        const token = url.searchParams.get('token');
        const deviceId = url.searchParams.get('device_id');

        if (!token) {
          ws.close(4001, '未提供认证令牌');
          return;
        }

        const decoded = jwt.verify(token, config.jwt.secret) as any;
        const userId = BigInt(decoded.id);

        const user = await User.findByPk(userId);
        if (!user) {
          ws.close(4002, '用户不存在');
          return;
        }

        this.enforceConnectionLimit(userId);

        const connection: Connection = {
          ws,
          userId,
          username: user.username,
          deviceId,
          connectedAt: Date.now(),
          lastPongTime: Date.now(),
          missedPongs: 0
        };

        this.addConnection(userId, connection);
        await this.updateUserStatus(userId, 'online');

        const totalConnections = this.getTotalConnections();
        if (totalConnections > this.peakConnections) {
          this.peakConnections = totalConnections;
        }

        if (totalConnections >= CONNECTION_THRESHOLD) {
          console.warn(`⚠️ WebSocket连接数超过阈值: ${totalConnections}/${CONNECTION_THRESHOLD}`);
        }

        console.log(`用户 ${user.username} 已连接，在线用户数: ${this.connections.size}, 总连接数: ${totalConnections}`);

        ws.on('message', (data) => {
          this.handleMessage(userId, data.toString());
        });

        ws.on('pong', () => {
          connection.lastPongTime = Date.now();
          connection.missedPongs = 0;
        });

        ws.on('close', async (code, reason) => {
          console.log(`连接关闭 (用户: ${user.username}, 代码: ${code}, 原因: ${reason})`);
          this.cleanupConnection(userId, connection);
          
          const userConnections = this.connections.get(userId) || [];
          if (userConnections.length === 0) {
            setTimeout(async () => {
              const currentConnections = this.connections.get(userId) || [];
              if (currentConnections.length === 0) {
                await this.updateUserStatus(userId, 'offline');
                console.log(`用户 ${user.username} 已断开所有连接`);
              }
            }, 30000);
          }
        });

        ws.on('error', (error) => {
          console.error(`WebSocket连接错误 (用户: ${user.username}):`, error);
          this.cleanupConnection(userId, connection);
        });

        await this.sendOfflineMessages(userId);

      } catch (error) {
        console.error('WebSocket连接认证失败:', error);
        ws.close(4003, '认证失败');
      }
    });

    this.startHeartbeatCheck();
    this.startMetricsCollection();

    process.on('SIGTERM', () => this.shutdown());
    process.on('SIGINT', () => this.shutdown());

    console.log('WebSocket服务已启动 (带心跳检测和连接管理)');
  }

  private enforceConnectionLimit(userId: bigint): void {
    const connections = this.connections.get(userId) || [];
    if (connections.length >= MAX_CONNECTIONS_PER_USER) {
      const sortedConnections = [...connections].sort((a, b) => a.connectedAt - b.connectedAt);
      const oldestConnection = sortedConnections[0];
      console.log(`用户 ${userId} 连接数超过限制，关闭最旧连接`);
      this.cleanupConnection(userId, oldestConnection);
    }
  }

  private addConnection(userId: bigint, connection: Connection): void {
    const existing = this.connections.get(userId) || [];
    existing.push(connection);
    this.connections.set(userId, existing);
  }

  private cleanupConnection(userId: bigint, connection: Connection): void {
    if (connection.heartbeatTimer) {
      clearTimeout(connection.heartbeatTimer);
      connection.heartbeatTimer = undefined;
    }

    connection.ws.removeAllListeners('message');
    connection.ws.removeAllListeners('pong');
    connection.ws.removeAllListeners('close');
    connection.ws.removeAllListeners('error');

    if (connection.ws.readyState !== WebSocket.CLOSED) {
      try {
        connection.ws.terminate();
      } catch (e) {
        console.error('关闭连接时出错:', e);
      }
    }

    const existing = this.connections.get(userId) || [];
    const filtered = existing.filter(conn => conn !== connection);
    if (filtered.length > 0) {
      this.connections.set(userId, filtered);
    } else {
      this.connections.delete(userId);
    }

    (connection as any).ws = null;
  }

  private startHeartbeatCheck(): void {
    this.heartbeatInterval = setInterval(() => {
      const now = Date.now();
      
      for (const [userId, connections] of this.connections.entries()) {
        for (const connection of connections) {
          if (connection.ws.readyState === WebSocket.OPEN) {
            connection.ws.ping();
            
            const timeSinceLastPong = now - connection.lastPongTime;
            if (timeSinceLastPong > HEARTBEAT_INTERVAL) {
              connection.missedPongs++;
              
              if (connection.missedPongs >= MAX_MISSED_PONGS) {
                console.log(`检测到僵尸连接，用户: ${connection.username}, 未响应次数: ${connection.missedPongs}`);
                this.cleanupConnection(userId, connection);
              }
            }
          } else {
            this.cleanupConnection(userId, connection);
          }
        }
      }
    }, HEARTBEAT_INTERVAL);
  }

  private startMetricsCollection(): void {
    this.metricsInterval = setInterval(() => {
      const currentConnections = this.getTotalConnections();
      this.connectionHistory.push(currentConnections);
      
      if (this.connectionHistory.length > 100) {
        this.connectionHistory.shift();
      }

      const metrics = this.calculateMetrics();
      
      console.log(
        `[WebSocket监控] 当前: ${metrics.current}, 峰值: ${metrics.peak}, ` +
        `P50: ${metrics.p50}, P95: ${metrics.p95}, P99: ${metrics.p99}`
      );
    }, 60000);
  }

  private getTotalConnections(): number {
    let total = 0;
    for (const conns of this.connections.values()) {
      total += conns.length;
    }
    return total;
  }

  private calculateMetrics(): ConnectionMetrics {
    if (this.connectionHistory.length === 0) {
      const current = this.getTotalConnections();
      return { current, p50: current, p95: current, p99: current, peak: this.peakConnections };
    }

    const sorted = [...this.connectionHistory].sort((a, b) => a - b);
    const len = sorted.length;

    return {
      current: sorted[len - 1],
      peak: this.peakConnections,
      p50: sorted[Math.floor(len * 0.50)],
      p95: sorted[Math.floor(len * 0.95)],
      p99: sorted[Math.floor(len * 0.99)]
    };
  }

  private shutdown(): void {
    console.log('WebSocket服务正在关闭...');
    
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
    }

    for (const [userId, connections] of this.connections.entries()) {
      for (const connection of connections) {
        this.cleanupConnection(userId, connection);
      }
    }

    this.wss.close(() => {
      console.log('WebSocket服务已关闭');
    });
  }

  private async updateUserStatus(userId: bigint, status: 'online' | 'offline' | 'away'): Promise<void> {
    this.userStatus.set(userId, status);
    await User.update({ status }, { where: { id: userId } });

    this.broadcast({
      type: 'user_status',
      data: {
        user_id: userId.toString(),
        status
      }
    });
  }

  private broadcast(message: any): void {
    const messageStr = JSON.stringify(message);
    for (const conns of this.connections.values()) {
      for (const conn of conns) {
        if (conn.ws.readyState === WebSocket.OPEN) {
          conn.ws.send(messageStr);
        }
      }
    }
  }

  private async sendOfflineMessages(userId: bigint): Promise<void> {
    const offlineMessages = await OfflineMessage.findAll({
      where: { user_id: userId },
      order: [['created_at', 'ASC']],
      limit: 100
    });

    for (const offlineMsg of offlineMessages) {
      const message = await Message.findByPk(offlineMsg.message_id);
      if (message) {
        this.sendToUser(userId, {
          type: 'message',
          data: {
            id: message.id.toString(),
            conversation_id: message.conversation_id.toString(),
            sender_id: message.sender_id.toString(),
            type: message.type,
            content: message.content,
            status: message.status,
            created_at: message.created_at
          }
        });
      }
      await offlineMsg.destroy();
    }
  }

  private async handleMessage(userId: bigint, data: string): Promise<void> {
    try {
      const parsed = JSON.parse(data);

      switch (parsed.type) {
        case 'pong':
          break;
        case 'message':
          await this.processIncomingMessage(userId, parsed.data);
          break;
        case 'message_ack':
          await this.handleMessageAck(userId, parsed.data);
          break;
        case 'read_ack':
          await this.handleReadAck(userId, parsed.data);
          break;
        case 'typing':
          await this.handleTyping(userId, parsed.data);
          break;
        case 'reaction_add':
          await this.handleReactionAdd(userId, parsed.data);
          break;
        case 'reaction_remove':
          await this.handleReactionRemove(userId, parsed.data);
          break;
        case 'thread_reply':
          await this.handleThreadReply(userId, parsed.data);
          break;
        case 'pin_message':
          await this.handlePinMessage(userId, parsed.data);
          break;
        case 'unpin_message':
          await this.handleUnpinMessage(userId, parsed.data);
          break;
        case 'recall_message':
          await this.handleRecallMessage(userId, parsed.data);
          break;
        case 'call_invite':
          await this.handleCallInvite(userId, parsed.data);
          break;
        case 'call_accept':
          await this.handleCallAccept(userId, parsed.data);
          break;
        case 'call_reject':
          await this.handleCallReject(userId, parsed.data);
          break;
        case 'call_end':
          await this.handleCallEnd(userId, parsed.data);
          break;
        case 'webrtc_offer':
          await this.handleWebRTCOffer(userId, parsed.data);
          break;
        case 'webrtc_answer':
          await this.handleWebRTCAnswer(userId, parsed.data);
          break;
        case 'webrtc_ice':
          await this.handleWebRTCICE(userId, parsed.data);
          break;
        default:
          console.log(`未知消息类型: ${parsed.type}`);
      }
    } catch (error) {
      console.error('处理WebSocket消息错误:', error);
    }
  }

  private async handleMessageAck(userId: bigint, data: any): Promise<void> {
    const { message_id } = data;
    await Message.update(
      { status: 'delivered' },
      { where: { id: message_id } }
    );
  }

  private async processIncomingMessage(userId: bigint, data: any): Promise<void> {
    const { conversation_id, type, content, client_msg_id } = data;

    try {
      const conversationMember = await ConversationMember.findOne({
        where: { conversation_id: BigInt(conversation_id), user_id: userId }
      });

      if (!conversationMember) {
        this.sendToUser(userId, {
          type: 'error',
          data: { message: '您不在该会话中' }
        });
        return;
      }

      const duplicateMessage = await Message.findOne({
        where: {
          client_msg_id,
          sender_id: userId,
          created_at: { [Symbol.for('gt')]: new Date(Date.now() - 5 * 60 * 1000) }
        }
      });

      if (duplicateMessage) {
        console.log(`检测到重复消息: ${client_msg_id}，跳过处理`);
        this.sendToUser(userId, {
          type: 'message_ack',
          data: {
            client_msg_id,
            message_id: duplicateMessage.id.toString(),
            status: duplicateMessage.status
          }
        });
        return;
      }

      let processedContent = content;
      if (type === 'text' && content.text) {
        const { filtered } = await ComplianceService.filterSensitiveWords(content.text);
        processedContent = { ...content, text: filtered };
      }

      const message = await Message.create({
        id: generateId().toString(),
        conversation_id: BigInt(conversation_id),
        sender_id: userId,
        type,
        content: processedContent,
        client_msg_id,
        status: 'sending'
      });

      await ComplianceService.logAudit(
        userId.toString(),
        'message_send',
        'message',
        message.id.toString()
      );

      const members = await ConversationMember.findAll({
        where: { conversation_id: BigInt(conversation_id) }
      });

      this.sendToUser(userId, {
        type: 'message_ack',
        data: {
          client_msg_id,
          message_id: message.id.toString(),
          status: 'sent'
        }
      });

      await message.update({ status: 'sent' });

      for (const member of members) {
        if (member.user_id !== userId) {
          const isOnline = this.connections.has(member.user_id);
          if (isOnline) {
            this.sendToUser(member.user_id, {
              type: 'message',
              data: {
                id: message.id.toString(),
                conversation_id: message.conversation_id.toString(),
                sender_id: message.sender_id.toString(),
                type: message.type,
                content: message.content,
                status: message.status,
                created_at: message.created_at
              }
            });
          } else {
            await OfflineMessage.create({
              user_id: member.user_id,
              message_id: message.id.toString()
            });
          }
        }
      }

    } catch (error) {
      console.error('处理消息错误:', error);
      this.sendToUser(userId, {
        type: 'error',
        data: { message: '消息发送失败', client_msg_id }
      });
    }
  }

  private async handleReadAck(userId: bigint, data: any): Promise<void> {
    const { message_id, conversation_id } = data;

    const version = await redisClient.incr(`read_version:${userId}:${conversation_id}`);

    await ConversationMember.update(
      { 
        last_read_at: new Date(),
        last_read_message_id: message_id,
        read_version: version
      },
      { where: { conversation_id: BigInt(conversation_id), user_id: userId } }
    );

    const members = await ConversationMember.findAll({
      where: { conversation_id: BigInt(conversation_id) }
    });

    for (const member of members) {
      if (member.user_id !== userId) {
        this.sendToUser(member.user_id, {
          type: 'message_read',
          data: {
            message_id,
            conversation_id,
            reader_id: userId.toString(),
            version
          }
        });
      }
    }
  }

  private async handleTyping(userId: bigint, data: any): Promise<void> {
    const { conversation_id, is_typing } = data;
    const typingKey = `${conversation_id}_${userId}`;

    if (this.typingStates.has(typingKey)) {
      clearTimeout(this.typingStates.get(typingKey));
    }

    if (is_typing) {
      this.typingStates.set(typingKey, setTimeout(() => {
        this.handleTyping(userId, { conversation_id, is_typing: false });
      }, 2000));
    } else {
      this.typingStates.delete(typingKey);
    }

    const members = await ConversationMember.findAll({
      where: { conversation_id: BigInt(conversation_id) }
    });

    for (const member of members) {
      if (member.user_id !== userId) {
        this.sendToUser(member.user_id, {
          type: 'typing',
          data: {
            conversation_id,
            user_id: userId.toString(),
            is_typing
          }
        });
      }
    }
  }

  private async handleReactionAdd(userId: bigint, data: any): Promise<void> {
    const { message_id, emoji } = data;

    try {
      const message = await Message.findByPk(message_id);
      if (!message) return;

      await MessageReaction.create({
        id: generateId().toString(),
        message_id,
        user_id: userId.toString(),
        emoji
      });

      const members = await ConversationMember.findAll({
        where: { conversation_id: message.conversation_id }
      });

      for (const member of members) {
        this.sendToUser(member.user_id, {
          type: 'reaction_added',
          data: {
            message_id,
            user_id: userId.toString(),
            emoji
          }
        });
      }
    } catch (error) {
      console.error('添加表情回应错误:', error);
    }
  }

  private async handleReactionRemove(userId: bigint, data: any): Promise<void> {
    const { message_id, emoji } = data;

    try {
      const message = await Message.findByPk(message_id);
      if (!message) return;

      await MessageReaction.destroy({
        where: { message_id, user_id: userId.toString(), emoji }
      });

      const members = await ConversationMember.findAll({
        where: { conversation_id: message.conversation_id }
      });

      for (const member of members) {
        this.sendToUser(member.user_id, {
          type: 'reaction_removed',
          data: {
            message_id,
            user_id: userId.toString(),
            emoji
          }
        });
      }
    } catch (error) {
      console.error('移除表情回应错误:', error);
    }
  }

  private async handleThreadReply(userId: bigint, data: any): Promise<void> {
    const { root_message_id, parent_reply_id, content } = data;

    try {
      const rootMessage = await Message.findByPk(root_message_id);
      if (!rootMessage) return;

      const reply = await ThreadReply.create({
        id: generateId().toString(),
        root_message_id,
        parent_reply_id,
        sender_id: userId.toString(),
        content
      });

      const members = await ConversationMember.findAll({
        where: { conversation_id: rootMessage.conversation_id }
      });

      for (const member of members) {
        this.sendToUser(member.user_id, {
          type: 'thread_reply',
          data: {
            id: reply.id.toString(),
            root_message_id,
            parent_reply_id,
            sender_id: userId.toString(),
            content,
            created_at: reply.created_at
          }
        });
      }
    } catch (error) {
      console.error('线程回复错误:', error);
    }
  }

  private async handlePinMessage(userId: bigint, data: any): Promise<void> {
    const { conversation_id, message_id } = data;

    try {
      const pinned = await PinnedMessage.create({
        id: generateId().toString(),
        conversation_id,
        message_id,
        pinned_by: userId.toString()
      });

      const members = await ConversationMember.findAll({
        where: { conversation_id: BigInt(conversation_id) }
      });

      for (const member of members) {
        this.sendToUser(member.user_id, {
          type: 'message_pinned',
          data: {
            conversation_id,
            message_id,
            pinned_by: userId.toString(),
            created_at: pinned.created_at
          }
        });
      }
    } catch (error) {
      console.error('置顶消息错误:', error);
    }
  }

  private async handleUnpinMessage(userId: bigint, data: any): Promise<void> {
    const { conversation_id, message_id } = data;

    try {
      await PinnedMessage.destroy({
        where: { conversation_id, message_id }
      });

      const members = await ConversationMember.findAll({
        where: { conversation_id: BigInt(conversation_id) }
      });

      for (const member of members) {
        this.sendToUser(member.user_id, {
          type: 'message_unpinned',
          data: {
            conversation_id,
            message_id,
            unpinned_by: userId.toString()
          }
        });
      }
    } catch (error) {
      console.error('取消置顶消息错误:', error);
    }
  }

  private async handleRecallMessage(userId: bigint, data: any): Promise<void> {
    const { message_id } = data;

    try {
      const message = await Message.findByPk(message_id);
      if (!message || message.sender_id !== userId.toString()) return;

      const timeDiff = Date.now() - new Date(message.created_at).getTime();
      if (timeDiff > 120000) {
        this.sendToUser(userId, {
          type: 'error',
          data: { message: '超过撤回时间限制（2分钟）' }
        });
        return;
      }

      await message.update({ status: 'recalled', content: { text: '对方撤回了一条消息' } });

      const members = await ConversationMember.findAll({
        where: { conversation_id: message.conversation_id }
      });

      for (const member of members) {
        this.sendToUser(member.user_id, {
          type: 'message_recalled',
          data: {
            message_id,
            conversation_id: message.conversation_id.toString(),
            recalled_by: userId.toString()
          }
        });
      }
    } catch (error) {
      console.error('撤回消息错误:', error);
    }
  }

  private async handleCallInvite(userId: bigint, data: any): Promise<void> {
    const { participant_ids, type } = data;

    try {
      const call = await WebRTCService.startCall(
        userId.toString(),
        participant_ids,
        type
      );

      for (const participantId of participant_ids) {
        this.sendToUser(BigInt(participantId), {
          type: 'call_invite',
          data: {
            call_id: call.id,
            caller_id: userId.toString(),
            type: call.type,
            created_at: new Date()
          }
        });
      }
    } catch (error) {
      console.error('发起通话错误:', error);
    }
  }

  private async handleCallAccept(userId: bigint, data: any): Promise<void> {
    const { call_id } = data;

    try {
      const call = await WebRTCService.acceptCall(call_id, userId.toString());
      if (!call) return;

      this.sendToUser(BigInt(call.caller_id), {
        type: 'call_accepted',
        data: {
          call_id,
          user_id: userId.toString()
        }
      });
    } catch (error) {
      console.error('接受通话错误:', error);
    }
  }

  private async handleCallReject(userId: bigint, data: any): Promise<void> {
    const { call_id } = data;

    try {
      const call = await WebRTCService.rejectCall(call_id, userId.toString());
      if (!call) return;

      this.sendToUser(BigInt(call.caller_id), {
        type: 'call_rejected',
        data: {
          call_id,
          user_id: userId.toString()
        }
      });
    } catch (error) {
      console.error('拒绝通话错误:', error);
    }
  }

  private async handleCallEnd(userId: bigint, data: any): Promise<void> {
    const { call_id } = data;

    try {
      const call = WebRTCService.getCall(call_id);
      if (!call) return;

      await WebRTCService.endCall(call_id);

      const allParticipants = [call.caller_id, ...call.participant_ids];
      for (const participantId of allParticipants) {
        this.sendToUser(BigInt(participantId), {
          type: 'call_ended',
          data: {
            call_id,
            ended_by: userId.toString()
          }
        });
      }
    } catch (error) {
      console.error('结束通话错误:', error);
    }
  }

  private async handleWebRTCOffer(userId: bigint, data: any): Promise<void> {
    const { call_id, target_user_id, offer } = data;

    try {
      WebRTCService.setWebRTCOffer(call_id, userId.toString(), offer);
      this.sendToUser(BigInt(target_user_id), {
        type: 'webrtc_offer',
        data: {
          call_id,
          from_user_id: userId.toString(),
          offer
        }
      });
    } catch (error) {
      console.error('WebRTC Offer错误:', error);
    }
  }

  private async handleWebRTCAnswer(userId: bigint, data: any): Promise<void> {
    const { call_id, target_user_id, answer } = data;

    try {
      WebRTCService.setWebRTCAnswer(call_id, userId.toString(), answer);
      this.sendToUser(BigInt(target_user_id), {
        type: 'webrtc_answer',
        data: {
          call_id,
          from_user_id: userId.toString(),
          answer
        }
      });
    } catch (error) {
      console.error('WebRTC Answer错误:', error);
    }
  }

  private async handleWebRTCICE(userId: bigint, data: any): Promise<void> {
    const { call_id, target_user_id, candidate } = data;

    try {
      WebRTCService.addICECandidate(call_id, userId.toString(), candidate);
      this.sendToUser(BigInt(target_user_id), {
        type: 'webrtc_ice',
        data: {
          call_id,
          from_user_id: userId.toString(),
          candidate
        }
      });
    } catch (error) {
      console.error('WebRTC ICE错误:', error);
    }
  }

  public sendToUser(userId: bigint, message: any): void {
    const connections = this.connections.get(userId);
    if (connections) {
      const messageStr = JSON.stringify(message);
      for (const conn of connections) {
        if (conn.ws.readyState === WebSocket.OPEN) {
          conn.ws.send(messageStr);
        }
      }
    }
  }

  public isUserOnline(userId: bigint): boolean {
    return this.connections.has(userId);
  }

  public getOnlineUsers(): bigint[] {
    return Array.from(this.connections.keys());
  }
}

export const webSocketService = new WebSocketService();
export default webSocketService;
