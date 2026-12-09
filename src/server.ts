import http from 'http';
import { Server as SocketServer } from 'socket.io';
import app from './app';
import config from './config';
import { verifyToken } from './utils/jwt';

const server = http.createServer(app);

const io = new SocketServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

io.use((socket, next) => {
  const token = socket.handshake.auth.token as string | undefined;
  if (!token) {
    next(new Error('Authentication required'));
    return;
  }
  try {
    const payload = verifyToken(token);
    socket.data.userId = payload.userId;
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  const userId = socket.data.userId as string;

  socket.on('join_album', (albumId: string) => {
    socket.join(`album:${albumId}`);
  });

  socket.on('leave_album', (albumId: string) => {
    socket.leave(`album:${albumId}`);
  });

  socket.on('media_uploaded', (data: { albumId: string; media: unknown }) => {
    socket.to(`album:${data.albumId}`).emit('media_new', data.media);
  });

  socket.on('disconnect', () => {
    console.log(`User ${userId} disconnected`);
  });
});

server.listen(config.port, () => {
  console.log(`Server running on port ${config.port}`);
});

export { io };
