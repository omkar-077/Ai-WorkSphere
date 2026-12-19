import { AuditLog } from '../models/AuditLog.js';
import { parsePagination, sendSuccess, asyncHandler } from '../utils/http.js';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 30, 100);
  const filter = {};
  if (req.query.action) filter.action = req.query.action;
  if (req.query.entityType) filter.entityType = req.query.entityType;

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actorId', 'fullName email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    AuditLog.countDocuments(filter),
  ]);

  sendSuccess(res, {
    logs,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});
