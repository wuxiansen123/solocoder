import { Server, Socket } from 'socket.io';
import { DefaultEventsMap } from 'socket.io/dist/typed-events';
import { batchAssignmentService } from '../services/BatchAssignmentService';

export function setupBatchAssignment(
  io: Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, any>
) {
  const batchNsp = io.of('/batch-assignment');

  batchNsp.on('connection', (socket: Socket) => {
    console.log('用户连接到批量指派通知:', socket.id);

    socket.on('subscribe', (taskId: string) => {
      socket.join(`task:${taskId}`);
      console.log(`用户 ${socket.id} 订阅任务: ${taskId}`);

      const progress = batchAssignmentService.getProgress(taskId);
      if (progress) {
        socket.emit('progress', progress);
      }
    });

    socket.on('unsubscribe', (taskId: string) => {
      socket.leave(`task:${taskId}`);
      console.log(`用户 ${socket.id} 取消订阅任务: ${taskId}`);
    });

    socket.on('disconnect', () => {
      console.log('用户断开批量指派连接:', socket.id);
    });
  });

  setInterval(async () => {
    const jobs = await batchAssignmentService.getQueueStats();
    if (jobs.active > 0 || jobs.waiting > 0) {
      batchNsp.emit('queue-stats', jobs);
    }
  }, 5000);
}

export function broadcastBatchProgress(
  io: Server,
  taskId: string,
  progress: any
) {
  io.of('/batch-assignment').to(`task:${taskId}`).emit('progress', progress);
}

export default { setupBatchAssignment, broadcastBatchProgress };
