import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import env from './config/env.js';
import { connectDatabase } from './config/db.js';
import { initializeSocketServer } from './sockets/index.js';
import { checkApproachingDeadlines } from './services/notificationService.js';
import { checkAiHealth } from './services/aiServiceClient.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import invitationRoutes from './routes/invitationRoutes.js';
import userRoutes from './routes/userRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import taskCommentRoutes from './routes/taskCommentRoutes.js';
import submissionRoutes from './routes/submissionRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import leaveRoutes from './routes/leaveRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import auditLogRoutes from './routes/auditLogRoutes.js';

const app = express();
const httpServer = http.createServer(app);

initializeSocketServer(httpServer);

app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

app.get('/api/health', async (req, res) => {
  let aiService = { status: 'unreachable' };
  try {
    aiService = await checkAiHealth();
  } catch {
    // AI service is optional during basic API health probes
  }
  res.json({
    success: true,
    service: 'worksphere-ai-backend',
    environment: env.nodeEnv,
    aiService,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/invitations', invitationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/task-comments', taskCommentRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/audit-logs', auditLogRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  await connectDatabase();

  // Check approaching deadlines hourly (and once at startup)
  checkApproachingDeadlines().catch((err) => console.warn('Deadline check failed:', err.message));
  setInterval(() => {
    checkApproachingDeadlines().catch((err) => console.warn('Deadline check failed:', err.message));
  }, 60 * 60 * 1000);

  httpServer.listen(env.port, () => {
    console.log(`WorkSphere AI backend running on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
