import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'production',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/worksphere_ai',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-this-secret-before-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  aiServiceUrl: (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/$/, ''),
  internalApiKey: process.env.INTERNAL_API_KEY || 'dev-internal-service-key',
  uploadDir: path.resolve(__dirname, '..', process.env.UPLOAD_DIR || '../uploads'),
  maxDocumentSizeBytes: (Number(process.env.MAX_DOCUMENT_SIZE_MB) || 15) * 1024 * 1024,
  maxTaskFileSizeBytes: (Number(process.env.MAX_TASK_FILE_SIZE_MB) || 10) * 1024 * 1024,
  resetTokenExpiresMinutes: Number(process.env.RESET_TOKEN_EXPIRES_MINUTES) || 30,
  deadlineAlertHours: Number(process.env.DEADLINE_ALERT_HOURS) || 24,
};

if (env.nodeEnv !== 'development') {
  if (
    env.jwtSecret === 'dev-only-change-this-secret-before-production' ||
    env.jwtSecret.length < 32 ||
    env.jwtSecret.toLowerCase().startsWith('replace-with-')
  ) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters outside development.');
  }
  if (
    env.internalApiKey === 'dev-internal-service-key' ||
    env.internalApiKey.length < 32 ||
    env.internalApiKey.toLowerCase().startsWith('replace-with-')
  ) {
    throw new Error('INTERNAL_API_KEY must be configured with at least 32 characters outside development.');
  }
}

export default env;
