import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { recordAuditLog } from '../services/auditService.js';
import { ROLES } from '../utils/constants.js';
import { ApiError, asyncHandler, parsePagination, sendSuccess } from '../utils/http.js';
import { passwordRule } from './authController.js';

export const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: passwordRule,
  role: z.enum([ROLES.HR_ADMIN, ROLES.MANAGER, ROLES.EMPLOYEE]),
  departmentId: z.string().optional().nullable(),
  managerId: z.string().optional().nullable(),
  jobTitle: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
});

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  role: z.enum([ROLES.HR_ADMIN, ROLES.MANAGER, ROLES.EMPLOYEE]).optional(),
  departmentId: z.string().optional().nullable(),
  managerId: z.string().optional().nullable(),
  jobTitle: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  isActive: z.boolean().optional(),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  jobTitle: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  bio: z.string().trim().max(500).optional(),
});

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { search, role, departmentId, isActive } = req.query;

  const filter = {};
  if (req.user.role === ROLES.MANAGER) {
    filter.$or = [
      { managerId: req.user._id },
      ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
    ];
    filter.role = ROLES.EMPLOYEE;
  }

  if (role && req.user.role === ROLES.HR_ADMIN) filter.role = role;
  if (departmentId && req.user.role === ROLES.HR_ADMIN) filter.departmentId = departmentId;
  if (typeof isActive === 'string' && isActive !== '') filter.isActive = isActive === 'true';

  if (search) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const searchClause = [{ fullName: regex }, { email: regex }, { jobTitle: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchClause }];
      delete filter.$or;
    } else {
      filter.$or = searchClause;
    }
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('-passwordHash')
      .populate('departmentId', 'name code')
      .populate('managerId', 'fullName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  sendSuccess(res, {
    users,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

export const getTeamMembers = asyncHandler(async (req, res) => {
  const filter = { isActive: true, role: ROLES.EMPLOYEE };

  if (req.user.role === ROLES.MANAGER) {
    filter.$or = [
      { managerId: req.user._id },
      ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
    ];
  } else if (req.user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Employees cannot view the team roster.');
  }

  const members = await User.find(filter)
    .select('fullName email jobTitle departmentId managerId isActive lastLoginAt')
    .populate('departmentId', 'name code')
    .sort({ fullName: 1 });

  sendSuccess(res, { members });
});

export const getUserById = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id)
    .select('-passwordHash')
    .populate('departmentId', 'name code')
    .populate('managerId', 'fullName email');

  if (!target) throw new ApiError(404, 'User not found.');

  const isSelf = target._id.equals(req.user._id);
  const isHr = req.user.role === ROLES.HR_ADMIN;
  const isTheirManager =
    req.user.role === ROLES.MANAGER &&
    (target.managerId?._id?.equals(req.user._id) ||
      (req.user.departmentId && target.departmentId?._id?.equals(req.user.departmentId)));

  if (!isSelf && !isHr && !isTheirManager) {
    throw new ApiError(403, 'You are not authorized to view this user profile.');
  }

  sendSuccess(res, { user: target });
});

export const createUser = asyncHandler(async (req, res) => {
  const { fullName, email, password, role, departmentId, managerId, jobTitle, phone } = req.body;

  const existing = await User.findOne({ email });
  if (existing) throw new ApiError(409, 'A user with this email already exists.');

  if (departmentId) {
    const dept = await Department.findById(departmentId);
    if (!dept) throw new ApiError(404, 'Department not found.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    fullName,
    email,
    passwordHash,
    role,
    departmentId: departmentId || null,
    managerId: managerId || null,
    jobTitle: jobTitle || '',
    phone: phone || '',
    isActive: true,
    registrationSource: 'admin',
  });

  if (role === ROLES.MANAGER && departmentId) {
    await Department.findByIdAndUpdate(departmentId, { managerId: user._id });
  }

  await recordAuditLog({
    actor: req.user,
    action: 'user.created',
    entityType: 'User',
    entityId: user._id,
    details: { email, role, departmentId },
    req,
  });

  const populated = await User.findById(user._id)
    .select('-passwordHash')
    .populate('departmentId', 'name code')
    .populate('managerId', 'fullName email');

  sendSuccess(res, { user: populated }, 'User account created successfully.', 201);
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');

  const updates = req.body;
  if (updates.isActive === false && user._id.equals(req.user._id)) {
    throw new ApiError(400, 'You cannot deactivate your own HR administrator account.');
  }

  if (updates.departmentId) {
    const dept = await Department.findById(updates.departmentId);
    if (!dept) throw new ApiError(404, 'Department not found.');
  }

  Object.assign(user, updates);
  await user.save();

  await recordAuditLog({
    actor: req.user,
    action: 'user.updated',
    entityType: 'User',
    entityId: user._id,
    details: updates,
    req,
  });

  const populated = await User.findById(user._id)
    .select('-passwordHash')
    .populate('departmentId', 'name code')
    .populate('managerId', 'fullName email');

  sendSuccess(res, { user: populated }, 'User updated successfully.');
});

export const toggleUserActive = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');

  if (user._id.equals(req.user._id)) {
    throw new ApiError(400, 'You cannot deactivate your own account.');
  }

  user.isActive = !user.isActive;
  await user.save();

  await recordAuditLog({
    actor: req.user,
    action: user.isActive ? 'user.reactivated' : 'user.deactivated',
    entityType: 'User',
    entityId: user._id,
    details: { email: user.email, isActive: user.isActive },
    req,
  });

  sendSuccess(
    res,
    { user: { _id: user._id, isActive: user.isActive } },
    user.isActive ? 'User account reactivated.' : 'User account deactivated.'
  );
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  Object.assign(user, req.body);
  await user.save();

  const populated = await User.findById(user._id)
    .select('-passwordHash')
    .populate('departmentId', 'name code')
    .populate('managerId', 'fullName email');

  sendSuccess(res, { user: populated }, 'Profile updated successfully.');
});
