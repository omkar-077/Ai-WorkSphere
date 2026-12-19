import crypto from 'crypto';
import { z } from 'zod';
import { Invitation } from '../models/Invitation.js';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { recordAuditLog } from '../services/auditService.js';
import { INVITABLE_ROLES } from '../utils/constants.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/http.js';

export const createInvitationSchema = z.object({
  email: z.string().trim().email('Valid email is required.').toLowerCase(),
  role: z.enum(INVITABLE_ROLES, {
    errorMap: () => ({ message: 'Invitations can only be issued for manager or employee roles.' }),
  }),
  departmentId: z.string().optional().nullable(),
  managerId: z.string().optional().nullable(),
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export const createInvitation = asyncHandler(async (req, res) => {
  const { email, role, departmentId, managerId, expiresInDays } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(409, 'A user with this email address already exists.');
  }

  if (departmentId) {
    const dept = await Department.findById(departmentId);
    if (!dept) throw new ApiError(404, 'Selected department does not exist.');
  }

  if (managerId) {
    const mgr = await User.findOne({ _id: managerId, role: 'manager', isActive: true });
    if (!mgr) throw new ApiError(404, 'Selected manager does not exist or is inactive.');
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const invitation = await Invitation.create({
    email,
    role,
    departmentId: departmentId || null,
    managerId: managerId || null,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000),
    createdBy: req.user._id,
  });

  await recordAuditLog({
    actor: req.user,
    action: 'invitation.created',
    entityType: 'Invitation',
    entityId: invitation._id,
    details: { email, role, departmentId },
    req,
  });

  sendSuccess(
    res,
    {
      invitation: {
        _id: invitation._id,
        email: invitation.email,
        role: invitation.role,
        departmentId: invitation.departmentId,
        managerId: invitation.managerId,
        expiresAt: invitation.expiresAt,
      },
      // Returned once upon creation so HR can share the invite link/code
      invitationToken: rawToken,
      registrationPath: `/register?token=${rawToken}`,
    },
    'Invitation created successfully.',
    201
  );
});

export const listInvitations = asyncHandler(async (req, res) => {
  const invitations = await Invitation.find()
    .populate('departmentId', 'name code')
    .populate('managerId', 'fullName email')
    .populate('createdBy', 'fullName')
    .sort({ createdAt: -1 })
    .limit(100);

  sendSuccess(res, { invitations });
});

export const validateInvitation = asyncHandler(async (req, res) => {
  const { token } = req.params;
  if (!token || token.length < 10) {
    throw new ApiError(400, 'Invalid invitation token.');
  }

  const invitation = await Invitation.findOne({ tokenHash: hashToken(token) })
    .populate('departmentId', 'name code')
    .select('email role departmentId expiresAt usedAt revokedAt');

  if (!invitation || invitation.revokedAt) {
    throw new ApiError(404, 'Invitation token is invalid or has been revoked.');
  }
  if (invitation.usedAt) {
    throw new ApiError(400, 'This invitation has already been used.');
  }
  if (invitation.expiresAt < new Date()) {
    throw new ApiError(400, 'This invitation has expired.');
  }

  sendSuccess(res, {
    invitation: {
      email: invitation.email,
      role: invitation.role,
      department: invitation.departmentId,
      expiresAt: invitation.expiresAt,
    },
  });
});

export const revokeInvitation = asyncHandler(async (req, res) => {
  const invitation = await Invitation.findById(req.params.id);
  if (!invitation) {
    throw new ApiError(404, 'Invitation not found.');
  }
  if (invitation.usedAt) {
    throw new ApiError(400, 'Cannot revoke an invitation that has already been used.');
  }
  invitation.revokedAt = new Date();
  await invitation.save();

  await recordAuditLog({
    actor: req.user,
    action: 'invitation.revoked',
    entityType: 'Invitation',
    entityId: invitation._id,
    details: { email: invitation.email },
    req,
  });

  sendSuccess(res, null, 'Invitation revoked.');
});
