import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import env from '../config/env.js';
import { ApiError } from '../utils/http.js';

const documentsDir = path.join(env.uploadDir, 'documents');
const tasksDir = path.join(env.uploadDir, 'tasks');

fs.mkdirSync(documentsDir, { recursive: true });
fs.mkdirSync(tasksDir, { recursive: true });

const ALLOWED_DOCUMENT_EXTS = new Set(['.pdf', '.docx', '.txt']);
const ALLOWED_TASK_EXTS = new Set([
  '.pdf',
  '.docx',
  '.doc',
  '.txt',
  '.csv',
  '.xlsx',
  '.xls',
  '.pptx',
  '.png',
  '.jpg',
  '.jpeg',
  '.zip',
]);

function makeStorage(targetDir) {
  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, targetDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const unique = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
      cb(null, `${unique}${ext}`);
    },
  });
}

function makeExtensionFilter(allowedSet, label) {
  return (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedSet.has(ext)) {
      return cb(new ApiError(400, `Unsupported file type "${ext}". Allowed ${label}: ${Array.from(allowedSet).join(', ')}`));
    }
    cb(null, true);
  };
}

export const uploadDocumentFile = multer({
  storage: makeStorage(documentsDir),
  limits: { fileSize: env.maxDocumentSizeBytes },
  fileFilter: makeExtensionFilter(ALLOWED_DOCUMENT_EXTS, 'document formats'),
});

export const uploadTaskFiles = multer({
  storage: makeStorage(tasksDir),
  limits: { fileSize: env.maxTaskFileSizeBytes, files: 5 },
  fileFilter: makeExtensionFilter(ALLOWED_TASK_EXTS, 'attachment formats'),
});

export function safeDeleteFile(filePath) {
  if (!filePath) return;
  try {
    const resolved = path.resolve(filePath);
    const uploadsRoot = path.resolve(env.uploadDir);
    if (resolved.startsWith(uploadsRoot) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch (err) {
    console.warn('Could not delete file:', filePath, err.message);
  }
}

export function mapUploadedAttachment(file, userId) {
  return {
    originalFileName: file.originalname,
    storedFileName: file.filename,
    filePath: file.path,
    mimeType: file.mimetype,
    fileSize: file.size,
    ...(userId ? { uploadedBy: userId } : {}),
  };
}
