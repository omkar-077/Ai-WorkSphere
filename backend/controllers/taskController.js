import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { TaskComment } from '../models/TaskComment.js';
import { TaskSubmission } from '../models/TaskSubmission.js';
import { mapUploadedAttachment, safeDeleteFile } from '../middleware/upload.js';
import { createBulkNotifications, createNotification } from '../services/notificationService.js';
import { recordAuditLog } from '../services/auditService.js';
import { ROLES, TASK_PRIORITIES, TASK_STATUSES } from '../utils/constants.js';
import { ApiError, asyncHandler, parsePagination, sendSuccess } from '../utils/http.js';

export const createTaskSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(4000).optional(),
  priority: z.enum(TASK_PRIORITIES).default('Medium'),
  startDate: z.string().optional(),
  deadline: z.string().min(1, 'Deadline is required.'),
  departmentId: z.string().optional().nullable(),
  assignedTo: z.union([z.array(z.string()), z.string()]).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().max(4000).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  startDate: z.string().optional(),
  deadline: z.string().optional(),
  assignedTo: z.union([z.array(z.string()), z.string()]).optional(),
  progress: z.coerce.number().min(0).max(100).optional(),
});

export const updateTaskStatusSchema = z.object({
  status: z.enum(TASK_STATUSES),
  progress: z.coerce.number().min(0).max(100).optional(),
  note: z.string().trim().max(500).optional(),
});

export const requestExtensionSchema = z.object({
  requestedDeadline: z.string().min(1, 'Requested deadline is required.'),
  reason: z.string().trim().min(5, 'Please provide a brief reason.').max(500),
});

export const reviewExtensionSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reviewComment: z.string().trim().max(500).optional(),
});

function normalizeIdArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.filter(Boolean);
    } catch {
      return value.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}

async function validateAssignees(user, ids) {
  const assignees = await User.find({ _id: { $in: ids }, isActive: true });
  if (assignees.length !== new Set(ids.map(String)).size) {
    throw new ApiError(400, 'One or more assigned users do not exist or are inactive.');
  }

  if (user.role === ROLES.MANAGER) {
    const unauthorized = assignees.find((assignee) => {
      const underManager = assignee.managerId && assignee.managerId.equals(user._id);
      const sameDept =
        user.departmentId && assignee.departmentId && assignee.departmentId.equals(user.departmentId);
      return !underManager && !sameDept;
    });
    if (unauthorized) {
      throw new ApiError(403, 'You can only assign tasks to members of your own team.');
    }
  }

  return assignees;
}

export function canUserAccessTask(user, task) {
  if (user.role === ROLES.HR_ADMIN) return true;
  if (user.role === ROLES.MANAGER) {
    const isCreator = task.createdBy?._id
      ? task.createdBy._id.equals(user._id)
      : task.createdBy?.equals?.(user._id);
    const sameDept =
      user.departmentId &&
      (task.departmentId?._id
        ? task.departmentId._id.equals(user.departmentId)
        : task.departmentId?.equals?.(user.departmentId));
    return Boolean(isCreator || sameDept);
  }
  return task.assignedTo.some((assignee) =>
    assignee._id ? assignee._id.equals(user._id) : assignee.equals(user._id)
  );
}

export function canUserManageTask(user, task) {
  if (user.role === ROLES.HR_ADMIN) return true;
  if (user.role === ROLES.MANAGER) {
    return canUserAccessTask(user, task);
  }
  return false;
}

export const listTasks = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 20, 100);
  const { search, priority, status, deadlineFilter, assignedTo, departmentId, mine } = req.query;

  const filter = {};

  if (req.user.role === ROLES.EMPLOYEE || mine === 'true') {
    filter.assignedTo = req.user._id;
  } else if (req.user.role === ROLES.MANAGER) {
    filter.$or = [
      { createdBy: req.user._id },
      ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
    ];
  } else if (departmentId) {
    filter.departmentId = departmentId;
  }

  if (priority) filter.priority = priority;
  if (status) filter.status = status;
  if (assignedTo && req.user.role !== ROLES.EMPLOYEE) filter.assignedTo = assignedTo;

  if (deadlineFilter) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000 - 1);
    const inSevenDays = new Date(startOfToday.getTime() + 7 * 24 * 60 * 60 * 1000);

    if (deadlineFilter === 'overdue') {
      filter.deadline = { $lt: now };
      if (!filter.status) filter.status = { $ne: 'Completed' };
    } else if (deadlineFilter === 'today') {
      filter.deadline = { $gte: startOfToday, $lte: endOfToday };
    } else if (deadlineFilter === 'week') {
      filter.deadline = { $gte: startOfToday, $lte: inSevenDays };
    }
  }

  if (search) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const searchClause = [{ title: regex }, { description: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchClause }];
      delete filter.$or;
    } else {
      filter.$or = searchClause;
    }
  }

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('assignedTo', 'fullName email jobTitle')
      .populate('createdBy', 'fullName email role')
      .populate('departmentId', 'name code')
      .sort({ deadline: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  sendSuccess(res, {
    tasks,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

export const createTask = asyncHandler(async (req, res) => {
  const { title, description, priority, startDate, deadline, departmentId, assignedTo } = req.body;
  const assigneeIds = normalizeIdArray(assignedTo);

  if (assigneeIds.length === 0) {
    throw new ApiError(400, 'Please assign the task to at least one employee.');
  }

  const targetDeptId =
    req.user.role === ROLES.MANAGER ? req.user.departmentId : departmentId || req.user.departmentId || null;

  const assignees = await validateAssignees(req.user, assigneeIds);

  const attachments = (req.files || []).map((file) => mapUploadedAttachment(file, req.user._id));

  const task = await Task.create({
    title,
    description: description || '',
    departmentId: targetDeptId,
    createdBy: req.user._id,
    assignedTo: assigneeIds,
    priority,
    status: 'To Do',
    progress: 0,
    startDate: startDate ? new Date(startDate) : new Date(),
    deadline: new Date(deadline),
    attachments,
    history: [
      {
        action: 'Task created',
        note: `Assigned to ${assignees.map((u) => u.fullName).join(', ')}`,
        actorId: req.user._id,
        actorName: req.user.fullName,
      },
    ],
  });

  await createBulkNotifications(assigneeIds, {
    type: 'task_assigned',
    title: 'New task assigned',
    message: `${req.user.fullName} assigned you "${task.title}" (Priority: ${task.priority}).`,
    relatedEntityType: 'Task',
    relatedEntityId: task._id,
  });

  await recordAuditLog({
    actor: req.user,
    action: 'task.created',
    entityType: 'Task',
    entityId: task._id,
    details: { title: task.title, priority: task.priority, assignedTo: assigneeIds },
    req,
  });

  const populated = await Task.findById(task._id)
    .populate('assignedTo', 'fullName email jobTitle')
    .populate('createdBy', 'fullName email role')
    .populate('departmentId', 'name code');

  sendSuccess(res, { task: populated }, 'Task created successfully.', 201);
});

export const getTaskById = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id)
    .populate('assignedTo', 'fullName email jobTitle')
    .populate('createdBy', 'fullName email role')
    .populate('departmentId', 'name code')
    .populate('extensionRequest.requestedBy', 'fullName email')
    .populate('extensionRequest.reviewedBy', 'fullName email');

  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserAccessTask(req.user, task)) {
    throw new ApiError(403, 'You do not have permission to view this task.');
  }

  sendSuccess(res, { task });
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserManageTask(req.user, task)) {
    throw new ApiError(403, 'Only authorized managers or HR can update task details.');
  }

  const { title, description, priority, startDate, deadline, assignedTo, progress } = req.body;
  const changes = [];

  if (title !== undefined && title !== task.title) {
    changes.push({ field: 'title', oldValue: task.title, newValue: title });
    task.title = title;
  }
  if (description !== undefined) task.description = description;
  if (priority !== undefined && priority !== task.priority) {
    changes.push({ field: 'priority', oldValue: task.priority, newValue: priority });
    task.priority = priority;
  }
  if (startDate !== undefined) task.startDate = new Date(startDate);
  if (deadline !== undefined) {
    const newDeadline = new Date(deadline);
    changes.push({ field: 'deadline', oldValue: task.deadline, newValue: newDeadline });
    task.deadline = newDeadline;
    task.deadlineAlertSent = false;
  }
  if (progress !== undefined) task.progress = progress;
  if (assignedTo !== undefined) {
    const ids = normalizeIdArray(assignedTo);
    if (ids.length === 0) throw new ApiError(400, 'At least one assignee is required.');
    await validateAssignees(req.user, ids);
    task.assignedTo = ids;
    changes.push({ field: 'assignedTo', newValue: ids });
  }

  if (req.files && req.files.length > 0) {
    task.attachments.push(...req.files.map((file) => mapUploadedAttachment(file, req.user._id)));
  }

  if (changes.length > 0) {
    task.history.push({
      action: 'Task updated',
      note: `Updated ${changes.map((c) => c.field).join(', ')}`,
      actorId: req.user._id,
      actorName: req.user.fullName,
    });
  }

  await task.save();

  const populated = await Task.findById(task._id)
    .populate('assignedTo', 'fullName email jobTitle')
    .populate('createdBy', 'fullName email role')
    .populate('departmentId', 'name code');

  sendSuccess(res, { task: populated }, 'Task updated successfully.');
});

export const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserAccessTask(req.user, task)) {
    throw new ApiError(403, 'You do not have permission to update this task.');
  }

  const { status, progress, note } = req.body;

  // Employees cannot directly mark a task Completed — they must submit it for review
  if (status === 'Completed' || status === 'Under Review' || status === 'Revision Requested') {
    throw new ApiError(403, 'Use the submission and review workflow to change a task to this status.');
  }
  if (task.status === 'Completed' || task.status === 'Under Review') {
    throw new ApiError(403, 'Tasks awaiting review or already approved cannot be changed here.');
  }

  const oldStatus = task.status;
  task.status = status;
  if (progress !== undefined) {
    task.progress = progress;
  } else if (status === 'Completed') {
    task.progress = 100;
  } else if (status === 'Under Review' && task.progress < 90) {
    task.progress = 90;
  } else if (status === 'In Progress' && task.progress === 0) {
    task.progress = 25;
  }

  task.history.push({
    action: 'Status changed',
    field: 'status',
    oldValue: oldStatus,
    newValue: status,
    note: note || '',
    actorId: req.user._id,
    actorName: req.user.fullName,
  });

  await task.save();

  if (status === 'Revision Requested' && task.assignedTo.length > 0) {
    await createBulkNotifications(task.assignedTo, {
      type: 'task_revision_requested',
      title: 'Revision requested',
      message: `${req.user.fullName} requested revisions on "${task.title}".`,
      relatedEntityType: 'Task',
      relatedEntityId: task._id,
    });
  } else if (status === 'Completed' && task.assignedTo.length > 0) {
    await createBulkNotifications(task.assignedTo, {
      type: 'task_approved',
      title: 'Task approved',
      message: `${req.user.fullName} marked "${task.title}" as Completed.`,
      relatedEntityType: 'Task',
      relatedEntityId: task._id,
    });
  } else if (status === 'Under Review') {
    await createNotification({
      recipientId: task.createdBy,
      type: 'task_submitted',
      title: 'Task ready for review',
      message: `${req.user.fullName} moved "${task.title}" to Under Review.`,
      relatedEntityType: 'Task',
      relatedEntityId: task._id,
    });
  }

  sendSuccess(res, { task }, 'Task status updated.');
});

export const requestDeadlineExtension = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserAccessTask(req.user, task)) {
    throw new ApiError(403, 'You do not have permission to access this task.');
  }

  const requestedDate = new Date(req.body.requestedDeadline);
  if (requestedDate <= task.deadline) {
    throw new ApiError(400, 'Requested deadline must be later than the current deadline.');
  }

  task.extensionRequest = {
    status: 'pending',
    requestedDeadline: requestedDate,
    reason: req.body.reason,
    requestedBy: req.user._id,
    requestedAt: new Date(),
  };

  task.history.push({
    action: 'Deadline extension requested',
    note: `Requested ${requestedDate.toLocaleDateString()}: ${req.body.reason}`,
    actorId: req.user._id,
    actorName: req.user.fullName,
  });

  await task.save();

  await createNotification({
    recipientId: task.createdBy,
    type: 'task_extension_requested',
    title: 'Deadline extension requested',
    message: `${req.user.fullName} requested an extension for "${task.title}".`,
    relatedEntityType: 'Task',
    relatedEntityId: task._id,
  });

  sendSuccess(res, { task }, 'Extension request submitted.');
});

export const reviewDeadlineExtension = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserManageTask(req.user, task)) {
    throw new ApiError(403, 'Only authorized managers or HR can review extension requests.');
  }
  if (task.extensionRequest?.status !== 'pending') {
    throw new ApiError(400, 'There is no pending extension request on this task.');
  }

  const { decision, reviewComment } = req.body;
  task.extensionRequest.status = decision;
  task.extensionRequest.reviewedBy = req.user._id;
  task.extensionRequest.reviewComment = reviewComment || '';
  task.extensionRequest.reviewedAt = new Date();

  if (decision === 'approved') {
    task.deadline = task.extensionRequest.requestedDeadline;
    task.deadlineAlertSent = false;
  }

  task.history.push({
    action: `Extension request ${decision}`,
    note: reviewComment || '',
    actorId: req.user._id,
    actorName: req.user.fullName,
  });

  await task.save();

  await createNotification({
    recipientId: task.extensionRequest.requestedBy,
    type: 'task_extension_reviewed',
    title: `Extension request ${decision}`,
    message: `Your deadline extension request for "${task.title}" was ${decision}.`,
    relatedEntityType: 'Task',
    relatedEntityId: task._id,
  });

  sendSuccess(res, { task }, `Extension request ${decision}.`);
});

export const downloadTaskAttachment = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserAccessTask(req.user, task)) {
    throw new ApiError(403, 'Access denied.');
  }

  const attachment = task.attachments.id(req.params.attachmentId);
  if (!attachment || !fs.existsSync(attachment.filePath)) {
    throw new ApiError(404, 'Attachment not found.');
  }

  res.download(path.resolve(attachment.filePath), attachment.originalFileName);
});

export const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserManageTask(req.user, task)) {
    throw new ApiError(403, 'You do not have permission to delete this task.');
  }

  task.attachments.forEach((a) => safeDeleteFile(a.filePath));
  const submissions = await TaskSubmission.find({ taskId: task._id });
  submissions.forEach((sub) => sub.attachments.forEach((a) => safeDeleteFile(a.filePath)));

  await Promise.all([
    TaskComment.deleteMany({ taskId: task._id }),
    TaskSubmission.deleteMany({ taskId: task._id }),
    task.deleteOne(),
  ]);

  await recordAuditLog({
    actor: req.user,
    action: 'task.deleted',
    entityType: 'Task',
    entityId: req.params.id,
    details: { title: task.title },
    req,
  });

  sendSuccess(res, null, 'Task deleted successfully.');
});
