import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import env from '../config/env.js';
import { User } from '../models/User.js';

let ioInstance = null;

export function initializeSocketServer(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.sub).select('_id role isActive +tokenVersion');
      if (!user || !user.isActive) {
        return next(new Error('Unauthorized socket user'));
      }
      if (decoded.tokenVersion !== user.tokenVersion) {
        return next(new Error('Session is no longer valid'));
      }
      socket.userId = user._id.toString();
      socket.userRole = user.role;
      next();
    } catch {
      next(new Error('Invalid authentication token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.join(`role:${socket.userRole}`);

    socket.on('disconnect', () => {
      socket.leave(`user:${socket.userId}`);
      socket.leave(`role:${socket.userRole}`);
    });
  });

  return ioInstance;
}

export function emitToUser(userId, eventName, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(eventName, payload);
}

export function disconnectUserSockets(userId) {
  if (!ioInstance || !userId) return;
  ioInstance.in(`user:${userId.toString()}`).disconnectSockets(true);
}
