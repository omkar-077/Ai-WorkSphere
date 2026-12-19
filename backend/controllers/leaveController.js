import { z } from 'zod';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { User } from '../models/User.js';
import { createBulkNotifications, createNotification } from '../services/notificationService.js';
import { recordAuditLog } from '../services/auditService.js';
import { LEAVE_TYPES, ROLES } from '../utils/constants.js';
import { ApiError, asyncHandler, parsePagination, sendSuccess } from '../utils/http.js';

export const createLeaveSchema = z.object({
  leaveType: z.enum(LEAVE_TYPES),
  startDate: z.string().min(1, 'Start date is required.'),
  endDate: z.string().min(1, 'End date is required.'),
  reason: z.string().trim().min(5, 'Please provide a reason for leave.').max(1000),
});

export const reviewLeaveSchema = z.object({
  status: z.enum(['Approved', 'Rejected']),
  reviewComment: z.string().trim().max(500).optional(),
});

function calculateTotalDays(startDate, endDate) {
  const diffMs = endDate.getTime() - startDate.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

export const listLeaveRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 20, 100);
  const { status, scope } = req.query;

  const filter = {};
  if (req.user.role === ROLES.EMPLOYEE || scope === 'mine') {
    filter.employeeId = req.user._id;
  } else if (req.user.role === ROLES.MANAGER) {
    const teamMembers = await User.find({
      $or: [
        { managerId: req.user._id },
        ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
      ],
    }).select('_id');
    const ids = teamMembers.map((m) => m._id);
    ids.push(req.user._id);
    filter.employeeId = { $in: ids };
  }

  if (status) filter.status = status;

  const [requests, total] = await Promise.all([
    LeaveRequest.find(filter)
      .populate('employeeId', 'fullName email jobTitle role departmentId')
      .populate('departmentId', 'name code')
      .populate('reviewedBy', 'fullName email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    LeaveRequest.countDocuments(filter),
  ]);

  sendSuccess(res, {
    requests,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

export const createLeaveRequest = asyncHandler(async (req, res) => {
  const start = new Date(req.body.startDate);
  const end = new Date(req.body.endDate);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new ApiError(400, 'Please provide valid start and end dates.');
  }
  if (end < start) {
    throw new ApiError(400, 'End date cannot be earlier than start date.');
  }

  const totalDays = calculateTotalDays(start, end);
  const request = await LeaveRequest.create({
    employeeId: req.user._id,
    departmentId: req.user.departmentId || null,
    leaveType: req.body.leaveType,
    startDate: start,
    endDate: end,
    totalDays,
    reason: req.body.reason,
    status: 'Pending',
  });

  // Notify HR admins and the employee's manager
  const hrUsers = await User.find({ role: ROLES.HR_ADMIN, isActive: true }).select('_id');
  const recipients = hrUsers.map((u) => u._id);
  if (req.user.managerId) recipients.push(req.user.managerId);

  await createBulkNotifications(recipients, {
    type: 'leave_submitted',
    title: 'New leave request',
    message: `${req.user.fullName} requested ${totalDays} day(s) of ${req.body.leaveType} leave.`,
    relatedEntityType: 'LeaveRequest',
    relatedEntityId: request._id,
  });

  const populated = await LeaveRequest.findById(request._id)
    .populate('employeeId', 'fullName email jobTitle')
    .populate('departmentId', 'name code');

  sendSuccess(res, { request: populated }, 'Leave request submitted.', 201);
});

export const reviewLeaveRequest = asyncHandler(async (req, res) => {
  const request = await LeaveRequest.findById(req.params.id).populate('employeeId');
  if (!request) throw new ApiError(404, 'Leave request not found.');

  if (request.status !== 'Pending') {
    throw new ApiError(400, 'This leave request has already been reviewed.');
  }

  if (request.employeeId._id.equals(req.user._id)) {
    throw new ApiError(403, 'You cannot approve or reject your own leave request.');
  }

  if (req.user.role === ROLES.MANAGER) {
    const isTeamMember =
      (request.employeeId.managerId && request.employeeId.managerId.equals(req.user._id)) ||
      (req.user.departmentId &&
        request.employeeId.departmentId &&
        request.employeeId.departmentId.equals(req.user.departmentId));
    if (!isTeamMember) {
      throw new ApiError(403, 'You can only review leave requests from your own team.');
    }
  }

  request.status = req.body.status;
  request.reviewComment = req.body.reviewComment || '';
  request.reviewedBy = req.user._id;
  request.reviewedAt = new Date();
  await request.save();

  await createNotification({
    recipientId: request.employeeId._id,
    type: request.status === 'Approved' ? 'leave_approved' : 'leave_rejected',
    title: `Leave request ${request.status.toLowerCase()}`,
    message: `${req.user.fullName} ${request.status.toLowerCase()} your ${request.leaveType} leave request.${
      request.reviewComment ? ` Note: ${request.reviewComment}` : ''
    }`,
    relatedEntityType: 'LeaveRequest',
    relatedEntityId: request._id,
  });

  await recordAuditLog({
    actor: req.user,
    action: `leave.${request.status.toLowerCase()}`,
    entityType: 'LeaveRequest',
    entityId: request._id,
    details: { employeeEmail: request.employeeId.email, totalDays: request.totalDays },
    req,
  });

  const populated = await LeaveRequest.findById(request._id)
    .populate('employeeId', 'fullName email jobTitle')
    .populate('departmentId', 'name code')
    .populate('reviewedBy', 'fullName email role');

  sendSuccess(res, { request: populated }, `Leave request ${request.status.toLowerCase()}.`);
});
