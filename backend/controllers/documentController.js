import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { Document } from '../models/Document.js';
import { DocumentChunk } from '../models/DocumentChunk.js';
import { Department } from '../models/Department.js';
import { safeDeleteFile } from '../middleware/upload.js';
import {
  deleteDocumentChunksInAiService,
  ingestDocumentInAiService,
} from '../services/aiServiceClient.js';
import { recordAuditLog } from '../services/auditService.js';
import { DOCUMENT_CATEGORIES, DOCUMENT_SCOPES, ROLES } from '../utils/constants.js';
import { ApiError, asyncHandler, parsePagination, sendSuccess } from '../utils/http.js';

export const updateDocumentSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(1000).optional(),
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  accessScope: z.enum(DOCUMENT_SCOPES).optional(),
  departmentId: z.string().optional().nullable(),
});

function buildDocumentAccessFilter(user) {
  if (user.role === ROLES.HR_ADMIN) return {};
  const or = [{ accessScope: 'organization' }];
  if (user.departmentId) {
    or.push({ accessScope: 'department', departmentId: user.departmentId });
  }
  return { $or: or };
}

function canUserReadDocument(user, doc) {
  if (user.role === ROLES.HR_ADMIN) return true;
  if (doc.accessScope === 'organization') return true;
  if (doc.accessScope === 'department') {
    return Boolean(user.departmentId && doc.departmentId && doc.departmentId.equals(user.departmentId));
  }
  return false;
}

function canUserModifyDocument(user, doc) {
  if (user.role === ROLES.HR_ADMIN) return true;
  if (user.role === ROLES.MANAGER) {
    return (
      doc.accessScope === 'department' &&
      user.departmentId &&
      doc.departmentId &&
      doc.departmentId.equals(user.departmentId)
    );
  }
  return false;
}

async function triggerIndexing(document) {
  document.processingStatus = 'processing';
  document.processingError = '';
  await document.save();

  try {
    const result = await ingestDocumentInAiService({
      documentId: document._id.toString(),
      documentTitle: document.title,
      filePath: path.resolve(document.filePath),
      fileType: document.fileType,
      accessScope: document.accessScope,
      departmentId: document.departmentId ? document.departmentId.toString() : null,
      category: document.category,
    });

    document.processingStatus = 'indexed';
    document.chunkCount = result.chunkCount ?? 0;
    document.processingError = '';
    await document.save();
  } catch (err) {
    document.processingStatus = 'failed';
    document.processingError = err.message || 'Embedding generation failed.';
    await document.save();
  }
}

export const listDocuments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 20, 100);
  const { search, category, accessScope, departmentId } = req.query;

  const accessFilter = buildDocumentAccessFilter(req.user);
  const filters = [];
  if (Object.keys(accessFilter).length) filters.push(accessFilter);

  if (category) filters.push({ category });
  if (accessScope) {
    if (req.user.role !== ROLES.HR_ADMIN && accessScope === 'confidential_hr') {
      throw new ApiError(403, 'Not authorized to view confidential HR documents.');
    }
    filters.push({ accessScope });
  }
  if (departmentId && req.user.role === ROLES.HR_ADMIN) {
    filters.push({ departmentId });
  }
  if (search) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filters.push({ $or: [{ title: regex }, { description: regex }, { originalFileName: regex }] });
  }

  const finalFilter = filters.length > 0 ? { $and: filters } : {};

  const [documents, total] = await Promise.all([
    Document.find(finalFilter)
      .populate('uploadedBy', 'fullName email role')
      .populate('departmentId', 'name code')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Document.countDocuments(finalFilter),
  ]);

  sendSuccess(res, {
    documents,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

export const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Please attach a PDF, DOCX, or TXT file.');
  }

  const title = (req.body.title || '').trim();
  const description = (req.body.description || '').trim();
  const category = DOCUMENT_CATEGORIES.includes(req.body.category) ? req.body.category : 'Other';
  let accessScope = req.body.accessScope || (req.user.role === ROLES.MANAGER ? 'department' : 'organization');
  let departmentId = req.body.departmentId || null;

  if (!title) {
    safeDeleteFile(req.file.path);
    throw new ApiError(400, 'Document title is required.');
  }

  if (!DOCUMENT_SCOPES.includes(accessScope)) {
    safeDeleteFile(req.file.path);
    throw new ApiError(400, 'Invalid access scope.');
  }

  // Managers may only upload department-scoped documents for their own department
  if (req.user.role === ROLES.MANAGER) {
    if (!req.user.departmentId) {
      safeDeleteFile(req.file.path);
      throw new ApiError(400, 'You must be assigned to a department before uploading documents.');
    }
    accessScope = 'department';
    departmentId = req.user.departmentId;
  }

  if (accessScope === 'department') {
    if (!departmentId) {
      safeDeleteFile(req.file.path);
      throw new ApiError(400, 'A department must be selected for department-scoped documents.');
    }
    const dept = await Department.findById(departmentId);
    if (!dept) {
      safeDeleteFile(req.file.path);
      throw new ApiError(404, 'Selected department does not exist.');
    }
  } else {
    departmentId = null;
  }

  const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');

  const document = await Document.create({
    title,
    description,
    category,
    accessScope,
    departmentId,
    uploadedBy: req.user._id,
    originalFileName: req.file.originalname,
    storedFileName: req.file.filename,
    filePath: req.file.path,
    fileType: ext,
    fileSize: req.file.size,
    processingStatus: 'pending',
  });

  // Run indexing synchronously so the UI gets immediate status (pending/indexed/failed)
  await triggerIndexing(document);

  await recordAuditLog({
    actor: req.user,
    action: 'document.uploaded',
    entityType: 'Document',
    entityId: document._id,
    details: {
      title: document.title,
      accessScope: document.accessScope,
      departmentId: document.departmentId,
      processingStatus: document.processingStatus,
    },
    req,
  });

  const populated = await Document.findById(document._id)
    .populate('uploadedBy', 'fullName email role')
    .populate('departmentId', 'name code');

  sendSuccess(
    res,
    { document: populated },
    document.processingStatus === 'indexed'
      ? 'Document uploaded and indexed for AI search.'
      : 'Document uploaded, but AI indexing needs attention. You can retry reprocessing once the AI service is ready.',
    201
  );
});

export const updateDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'Document not found.');
  if (!canUserModifyDocument(req.user, doc)) {
    throw new ApiError(403, 'You do not have permission to update this document.');
  }

  const updates = req.body;
  if (req.user.role === ROLES.MANAGER) {
    delete updates.accessScope;
    delete updates.departmentId;
  }

  const needsReindex =
    (updates.title && updates.title !== doc.title) ||
    (updates.accessScope && updates.accessScope !== doc.accessScope) ||
    (updates.departmentId !== undefined && String(updates.departmentId) !== String(doc.departmentId));

  Object.assign(doc, updates);
  if (doc.accessScope !== 'department') doc.departmentId = null;
  doc.version += 1;
  await doc.save();

  if (needsReindex) {
    await triggerIndexing(doc);
  }

  const populated = await Document.findById(doc._id)
    .populate('uploadedBy', 'fullName email role')
    .populate('departmentId', 'name code');

  sendSuccess(res, { document: populated }, 'Document updated successfully.');
});

export const reprocessDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'Document not found.');
  if (!canUserModifyDocument(req.user, doc)) {
    throw new ApiError(403, 'You do not have permission to reprocess this document.');
  }

  await triggerIndexing(doc);

  await recordAuditLog({
    actor: req.user,
    action: 'document.reprocessed',
    entityType: 'Document',
    entityId: doc._id,
    details: { status: doc.processingStatus, chunkCount: doc.chunkCount },
    req,
  });

  const populated = await Document.findById(doc._id)
    .populate('uploadedBy', 'fullName email role')
    .populate('departmentId', 'name code');

  sendSuccess(
    res,
    { document: populated },
    doc.processingStatus === 'indexed'
      ? `Reprocessed successfully (${doc.chunkCount} chunks indexed).`
      : `Reprocessing failed: ${doc.processingError}`
  );
});

export const downloadDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'Document not found.');
  if (!canUserReadDocument(req.user, doc)) {
    throw new ApiError(403, 'You do not have permission to access this document.');
  }
  if (!fs.existsSync(doc.filePath)) {
    throw new ApiError(404, 'Stored file could not be found.');
  }
  res.download(path.resolve(doc.filePath), doc.originalFileName);
});

export const deleteDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'Document not found.');
  if (!canUserModifyDocument(req.user, doc)) {
    throw new ApiError(403, 'You do not have permission to delete this document.');
  }

  await deleteDocumentChunksInAiService(doc._id.toString());
  await DocumentChunk.deleteMany({ documentId: doc._id });
  safeDeleteFile(doc.filePath);
  await doc.deleteOne();

  await recordAuditLog({
    actor: req.user,
    action: 'document.deleted',
    entityType: 'Document',
    entityId: req.params.id,
    details: { title: doc.title },
    req,
  });

  sendSuccess(res, null, 'Document deleted successfully.');
});
