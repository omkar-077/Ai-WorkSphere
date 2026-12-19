import { AuditLog } from '../models/AuditLog.js';

export async function recordAuditLog({ actor, action, entityType = '', entityId = '', details = {}, req = null }) {
  try {
    await AuditLog.create({
      actorId: actor?._id || null,
      actorRole: actor?.role || 'system',
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      details,
      ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || '',
    });
  } catch (err) {
    console.warn('Failed to write audit log:', err.message);
  }
}
