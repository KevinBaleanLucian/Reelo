import { Server } from 'socket.io';
import { verifyToken } from '../utils/jwt.js';
import pool from '../db/pool.js';
import { getParticipantIds } from '../services/chatService.js';

const MAX_ID = 2147483647;
let io = null;

const room = (userId) => `user:${userId}`;

export function emitToUsers(userIds, event, data) {
  if (!io || userIds.length === 0) return;
  io.to([...new Set(userIds)].map(room)).emit(event, data);
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_URL },
    maxHttpBufferSize: 10_000,
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== 'string' || token === '') throw new Error('Missing token');

      const payload = verifyToken(token);
      const result = await pool.query('SELECT id, username FROM users WHERE id = $1', [
        Number(payload.userId),
      ]);
      if (!result.rows[0]) throw new Error('Unknown user');

      socket.data.user = result.rows[0];
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { id, username } = socket.data.user;
    socket.join(room(id));

    let lastTypingAt=0;

    socket.on('chat:typing', async (data) => {
      const now=Date.now();
      if(now - lastTypingAt<1000) return;
      lastTypingAt=now;

      const conversationId = Number(data?.conversationId);
      if (!Number.isInteger(conversationId) || conversationId <= 0 || conversationId > MAX_ID) return;

      try {
        const participantIds = await getParticipantIds(conversationId);
        if (!participantIds.includes(id)) return;

        emitToUsers(
          participantIds.filter((userId) => userId !== id),
          'chat:typing',
          { conversationId, username }
        );
      } catch (error) {
        console.error('Typing event failed:', error.message);
      }
    });
  });

  return io;
}