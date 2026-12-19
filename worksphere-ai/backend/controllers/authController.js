import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import env from '../config/env.js';
import { User } from '../models/User.js';
import { Invitation } from '../models/Invitation.js';
import { Department } from '../models/Department.js';
import { signAuthToken } from '../middleware/auth.js';
import { recordAuditLog } from '../services/auditService.js';
import { ROLES } from '../utils/constants.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/http.js';

export const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character.');

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(100),
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: passwordRule,
  role: z.enum([ROLES.HR_ADMIN, ROLES.MANAGER, ROLES.EMPLOYEE]).optional(),
  departmentId: z.string().trim().optional().nullable(),
  departmentName: z.string().trim().max(100).optional(),
  departmentCode: z.string().trim().max(20).optional(),
  jobTitle: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  invitationToken: z.string().trim().optional().nullable(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Reset token is required.'),
  password: passwordRule,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: passwordRule,
});

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function generateDepartmentCode(name) {
  const letters = name
    .replace(/[^A-Za-z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .map((part) => (part.length >= 2 ? part.slice(0, 3) : part))
    .join('')
    .toUpperCase()
    .slice(0, 6);
  const suffix = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `${letters || 'DEPT'}${suffix}`;
}

function serializeUser(user) {
  return {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    departmentId: user.departmentId,
    managerId: user.managerId,
    jobTitle: user.jobTitle,
    phone: user.phone,
    bio: user.bio,
    isActive: user.isActive,
    registrationSource: user.registrationSource,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

export const register = asyncHandler(async (req, res) => {
  const {
    fullName,
    email,
    password,
    role: requestedRole,
    departmentId: requestedDeptId,
    departmentName,
    departmentCode,
    jobTitle,
    phone,
    invitationToken,
  } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  let assignedRole = requestedRole || ROLES.EMPLOYEE;
  let assignedDepartmentId = requestedDeptId || null;
  let assignedManagerId = null;
  let registrationSource = 'self';
  let invitation = null;

  // If an invitation token is supplied, validate it and bind role/department from the invite
  if (invitationToken) {
    const tokenHash = hashToken(invitationToken);
    invitation = await Invitation.findOne({ tokenHash });

    if (!invitation || invitation.revokedAt) {
      throw new ApiError(400, 'Invalid or revoked invitation token.');
    }
    if (invitation.usedAt) {
      throw new ApiError(400, 'This invitation token has already been used.');
    }
    if (invitation.expiresAt < new Date()) {
      throw new ApiError(400, 'This invitation token has expired. Request a new invitation from HR.');
    }
    if (invitation.email !== email) {
      throw new ApiError(400, 'This invitation token does not match the provided email address.');
    }

    assignedRole = invitation.role;
    assignedDepartmentId = invitation.departmentId || null;
    assignedManagerId = invitation.managerId || null;
    registrationSource = 'invitation';
  } else {
    // Self-registration: optionally create or attach to a department
    if (departmentName && departmentName.trim().length >= 2) {
      const cleanName = departmentName.trim();
      let existingDept = await Department.findOne({
        name: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });
      if (!existingDept) {
        const cleanCode = (departmentCode || '').trim().toUpperCase() || generateDepartmentCode(cleanName);
        existingDept = await Department.create({
          name: cleanName,
          code: cleanCode,
          description: '',
          isActive: true,
        });
      }
      assignedDepartmentId = existingDept._id;
    } else if (assignedDepartmentId) {
      const dept = await Department.findById(assignedDepartmentId);
      if (!dept) {
        throw new ApiError(400, 'Selected department does not exist.');
      }
      if (assignedRole === ROLES.EMPLOYEE && dept.managerId) {
        assignedManagerId = dept.managerId;
      }
    }
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    fullName,
    email,
    passwordHash,
    role: assignedRole,
    departmentId: assignedDepartmentId,
    managerId: assignedManagerId,
    jobTitle: jobTitle || '',
    phone: phone || '',
    isActive: true,
    registrationSource,
    lastLoginAt: new Date(),
  });

  if (assignedRole === ROLES.MANAGER && assignedDepartmentId) {
    const dept = await Department.findById(assignedDepartmentId);
    if (dept && !dept.managerId) {
      dept.managerId = user._id;
      await dept.save();
    }
  }

  if (invitation) {
    invitation.usedAt = new Date();
    await invitation.save();
  }

  await recordAuditLog({
    actor: user,
    action: invitation ? 'user.registered_via_invitation' : 'user.self_registered',
    entityType: 'User',
    entityId: user._id,
    details: { role: user.role, departmentId: assignedDepartmentId, registrationSource },
    req,
  });

  const populated = await User.findById(user._id)
    .populate('departmentId', 'name code')
    .populate('managerId', 'fullName email');

  const token = signAuthToken(user);
  sendSuccess(res, { token, user: serializeUser(populated) }, 'Account created successfully.', 201);
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email })
    .select('+passwordHash')
    .populate('departmentId', 'name code')
    .populate('managerId', 'fullName email');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Please contact HR.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  await recordAuditLog({
    actor: user,
    action: 'auth.login',
    entityType: 'User',
    entityId: user._id,
    req,
  });

  const token = signAuthToken(user);
  sendSuccess(res, { token, user: serializeUser(user) }, 'Signed in successfully.');
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id)
    .populate('departmentId', 'name code managerId')
    .populate('managerId', 'fullName email jobTitle');

  sendSuccess(res, { user: serializeUser(user) });
});

export const logout = asyncHandler(async (req, res) => {
  await recordAuditLog({
    actor: req.user,
    action: 'auth.logout',
    entityType: 'User',
    entityId: req.user._id,
    req,
  });
  sendSuccess(res, null, 'Signed out successfully.');
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  // Return consistent message to avoid leaking account existence
  if (!user || !user.isActive) {
    return sendSuccess(
      res,
      null,
      'If an active account exists with that email, a password reset link has been generated.'
    );
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordTokenHash = hashToken(rawToken);
  user.resetPasswordExpiresAt = new Date(Date.now() + env.resetTokenExpiresMinutes * 60 * 1000);
  await user.save();

  await recordAuditLog({
    actor: user,
    action: 'auth.password_reset_requested',
    entityType: 'User',
    entityId: user._id,
    req,
  });

  const payload = env.nodeEnv === 'development'
    ? { devResetToken: rawToken, expiresInMinutes: env.resetTokenExpiresMinutes }
    : null;

  if (env.nodeEnv === 'development') {
    console.log(`[DEV Password Reset] ${user.email} -> /reset-password?token=${rawToken}`);
  }

  sendSuccess(
    res,
    payload,
    'If an active account exists with that email, a password reset link has been generated.'
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const tokenHash = hashToken(token);

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    throw new ApiError(400, 'Reset token is invalid or has expired.');
  }

  user.passwordHash = await bcrypt.hash(password, 12);
  user.resetPasswordTokenHash = null;
  user.resetPasswordExpiresAt = null;
  await user.save();

  await recordAuditLog({
    actor: user,
    action: 'auth.password_reset_completed',
    entityType: 'User',
    entityId: user._id,
    req,
  });

  sendSuccess(res, null, 'Password has been reset. You can now sign in.');
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect.');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();

  await recordAuditLog({
    actor: user,
    action: 'auth.password_changed',
    entityType: 'User',
    entityId: user._id,
    req,
  });

  sendSuccess(res, null, 'Password updated successfully.');
});
