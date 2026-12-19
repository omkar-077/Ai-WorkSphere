import { z } from 'zod';
import { Department } from '../models/Department.js';
import { User } from '../models/User.js';
import { recordAuditLog } from '../services/auditService.js';
import { ROLES } from '../utils/constants.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/http.js';

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  description: z.string().trim().max(500).optional(),
  managerId: z.string().optional().nullable(),
});

export const updateDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  code: z.string().trim().min(2).max(20).toUpperCase().optional(),
  description: z.string().trim().max(500).optional(),
  managerId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const listPublicDepartments = asyncHandler(async (req, res) => {
  const departments = await Department.find({ isActive: true })
    .select('_id name code')
    .sort({ name: 1 })
    .lean();

  sendSuccess(res, { departments });
});

export const listDepartments = asyncHandler(async (req, res) => {
  const filter = req.user.role === ROLES.HR_ADMIN ? {} : { isActive: true };
  if (req.user.role !== ROLES.HR_ADMIN && req.user.departmentId) {
    filter._id = req.user.departmentId;
  }

  const departments = await Department.find(filter)
    .populate('managerId', 'fullName email jobTitle')
    .sort({ name: 1 })
    .lean();

  const memberCounts = await User.aggregate([
    { $match: { isActive: true, departmentId: { $ne: null } } },
    { $group: { _id: '$departmentId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(memberCounts.map((item) => [item._id.toString(), item.count]));

  const enriched = departments.map((dept) => ({
    ...dept,
    memberCount: countMap.get(dept._id.toString()) || 0,
  }));

  sendSuccess(res, { departments: enriched });
});

export const createDepartment = asyncHandler(async (req, res) => {
  const { name, code, description, managerId } = req.body;

  if (managerId) {
    const manager = await User.findOne({ _id: managerId, role: ROLES.MANAGER, isActive: true });
    if (!manager) throw new ApiError(404, 'Selected manager account was not found or is not a manager.');
  }

  const department = await Department.create({
    name,
    code,
    description: description || '',
    managerId: managerId || null,
  });

  if (managerId) {
    await User.findByIdAndUpdate(managerId, { departmentId: department._id });
  }

  await recordAuditLog({
    actor: req.user,
    action: 'department.created',
    entityType: 'Department',
    entityId: department._id,
    details: { name, code, managerId },
    req,
  });

  const populated = await Department.findById(department._id).populate('managerId', 'fullName email');
  sendSuccess(res, { department: populated }, 'Department created successfully.', 201);
});

export const updateDepartment = asyncHandler(async (req, res) => {
  const department = await Department.findById(req.params.id);
  if (!department) throw new ApiError(404, 'Department not found.');

  const updates = req.body;
  if (updates.managerId) {
    const manager = await User.findOne({ _id: updates.managerId, role: ROLES.MANAGER, isActive: true });
    if (!manager) throw new ApiError(404, 'Selected manager account was not found or is not a manager.');
    await User.findByIdAndUpdate(updates.managerId, { departmentId: department._id });
    // Sync team members' managerId when department manager changes
    await User.updateMany(
      { departmentId: department._id, role: ROLES.EMPLOYEE },
      { managerId: updates.managerId }
    );
  }

  Object.assign(department, updates);
  await department.save();

  await recordAuditLog({
    actor: req.user,
    action: 'department.updated',
    entityType: 'Department',
    entityId: department._id,
    details: updates,
    req,
  });

  const populated = await Department.findById(department._id).populate('managerId', 'fullName email');
  sendSuccess(res, { department: populated }, 'Department updated successfully.');
});

export const deleteDepartment = asyncHandler(async (req, res) => {
  const department = await Department.findById(req.params.id);
  if (!department) throw new ApiError(404, 'Department not found.');

  const activeUsers = await User.countDocuments({ departmentId: department._id, isActive: true });
  if (activeUsers > 0) {
    throw new ApiError(
      400,
      `Cannot delete department with ${activeUsers} active member(s). Reassign them first.`
    );
  }

  await department.deleteOne();

  await recordAuditLog({
    actor: req.user,
    action: 'department.deleted',
    entityType: 'Department',
    entityId: req.params.id,
    details: { name: department.name, code: department.code },
    req,
  });

  sendSuccess(res, null, 'Department deleted successfully.');
});
