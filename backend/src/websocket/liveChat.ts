import { Server, Socket } from 'socket.io';
import { DefaultEventsMap } from 'socket.io/dist/typed-events';
import liveService from '../services/LiveService';

interface LiveChatMessage {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  timestamp: Date;
  type: 'chat' | 'system' | 'hand_raise' | 'join' | 'leave';
}

interface RoomState {
  viewers: Map<string, { userId: string; userName: string; joinedAt: Date }>;
  messages: LiveChatMessage[];
  handRaises: Set<string>;
}

const rooms = new Map<string, RoomState>();

export function setupLiveChat(
  io: Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, any>
) {
  const liveNsp = io.of('/live');

  liveNsp.on('connection', (socket: Socket) => {
    console.log('用户连接到直播聊天:', socket.id);

    // 加入直播间
    socket.on(
      'join',
      async (data: { sessionId: string; userId: string; userName: string; userAvatar?: string }) => {
        const { sessionId, userId, userName, userAvatar } = data;

        // 离开之前的房间
        const previousRooms = Array.from(socket.rooms).filter((r) => r !== socket.id);
        for (const prevRoom of previousRooms) {
          await handleLeave(socket, prevRoom, userId);
        }

        // 加入新房间
        socket.join(sessionId);

        // 初始化房间状态
        if (!rooms.has(sessionId)) {
          rooms.set(sessionId, {
            viewers: new Map(),
            messages: [],
            handRaises: new Set(),
          });
        }

        const room = rooms.get(sessionId)!;
        room.viewers.set(socket.id, { userId, userName, joinedAt: new Date() });

        // 广播用户加入消息
        const joinMessage: LiveChatMessage = {
          id: Date.now().toString(),
          userId: 'system',
          userName: '系统',
          content: `${userName} 加入了直播`,
          timestamp: new Date(),
          type: 'join',
        };

        room.messages.push(joinMessage);
        liveNsp.to(sessionId).emit('message', joinMessage);

        // 发送当前观众列表
        liveNsp.to(sessionId).emit('viewer_list', {
          count: room.viewers.size,
          viewers: Array.from(room.viewers.values()),
        });

        // 更新直播统计
        await liveService.updateLiveStats(sessionId, {
          viewer_count: room.viewers.size,
        });

        console.log(`用户 ${userName} 加入直播间 ${sessionId}, 当前观众: ${room.viewers.size}`);
      }
    );

    // 发送聊天消息
    socket.on(
      'chat',
      async (data: { sessionId: string; userId: string; userName: string; userAvatar?: string; content: string }) => {
        const { sessionId, userId, userName, userAvatar, content } = data;

        const room = rooms.get(sessionId);
        if (!room) return;

        const chatMessage: LiveChatMessage = {
          id: Date.now().toString(),
          userId,
          userName,
          userAvatar,
          content,
          timestamp: new Date(),
          type: 'chat',
        };

        room.messages.push(chatMessage);
        liveNsp.to(sessionId).emit('message', chatMessage);

        // 更新消息数统计
        await liveService.updateLiveStats(sessionId, {
          message_count: room.messages.filter((m) => m.type === 'chat').length,
        });
      }
    );

    // 举手
    socket.on(
      'hand_raise',
      async (data: { sessionId: string; userId: string; userName: string }) => {
        const { sessionId, userId, userName } = data;

        const room = rooms.get(sessionId);
        if (!room) return;

        room.handRaises.add(userId);

        const raiseMessage: LiveChatMessage = {
          id: Date.now().toString(),
          userId,
          userName,
          content: `${userName} 举手`,
          timestamp: new Date(),
          type: 'hand_raise',
        };

        room.messages.push(raiseMessage);
        liveNsp.to(sessionId).emit('message', raiseMessage);
        liveNsp.to(sessionId).emit('hand_raise_update', {
          count: room.handRaises.size,
          users: Array.from(room.handRaises),
        });

        // 更新举手统计
        await liveService.updateLiveStats(sessionId, {
          hand_raise_count: room.handRaises.size,
        });
      }
    );

    // 取消举手
    socket.on(
      'hand_lower',
      async (data: { sessionId: string; userId: string; userName: string }) => {
        const { sessionId, userId, userName } = data;

        const room = rooms.get(sessionId);
        if (!room) return;

        room.handRaises.delete(userId);

        liveNsp.to(sessionId).emit('hand_raise_update', {
          count: room.handRaises.size,
          users: Array.from(room.handRaises),
        });

        // 更新举手统计
        await liveService.updateLiveStats(sessionId, {
          hand_raise_count: room.handRaises.size,
        });
      }
    );

    // 离开直播间
    socket.on('leave', async (data: { sessionId: string; userId: string; userName: string }) => {
      await handleLeave(socket, data.sessionId, data.userId);
    });

    // 断开连接
    socket.on('disconnect', async () => {
      console.log('用户断开直播连接:', socket.id);

      // 查找用户所在的房间并处理离开
      for (const [sessionId, room] of rooms.entries()) {
        const viewer = room.viewers.get(socket.id);
        if (viewer) {
          await handleLeave(socket, sessionId, viewer.userId);
          break;
        }
      }
    });
  });

  async function handleLeave(socket: Socket, sessionId: string, userId: string) {
    socket.leave(sessionId);

    const room = rooms.get(sessionId);
    if (!room) return;

    const viewer = room.viewers.get(socket.id);
    if (!viewer) return;

    room.viewers.delete(socket.id);
    room.handRaises.delete(userId);

    // 广播用户离开消息
    const leaveMessage: LiveChatMessage = {
      id: Date.now().toString(),
      userId: 'system',
      userName: '系统',
      content: `${viewer.userName} 离开了直播`,
      timestamp: new Date(),
      type: 'leave',
    };

    room.messages.push(leaveMessage);
    liveNsp.to(sessionId).emit('message', leaveMessage);

    // 发送更新的观众列表
    liveNsp.to(sessionId).emit('viewer_list', {
      count: room.viewers.size,
      viewers: Array.from(room.viewers.values()),
    });

    liveNsp.to(sessionId).emit('hand_raise_update', {
      count: room.handRaises.size,
      users: Array.from(room.handRaises),
    });

    // 更新直播统计
    await liveService.updateLiveStats(sessionId, {
      viewer_count: room.viewers.size,
      hand_raise_count: room.handRaises.size,
    });

    console.log(`用户 ${viewer.userName} 离开直播间 ${sessionId}, 当前观众: ${room.viewers.size}`);
  }
}

export default { setupLiveChat };
