import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { Task } from '../models/Task.js';
import { TaskSubmission } from '../models/TaskSubmission.js';
import { mapUploadedAttachment } from '../middleware/upload.js';
import { createNotification } from '../services/notificationService.js';
import { recordAuditLog } from '../services/auditService.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/http.js';
import { canUserAccessTask, canUserManageTask } from './taskController.js';

export const createSubmissionSchema = z.object({
  taskId: z.string().min(1, 'Task ID is required.'),
  summary: z.string().trim().min(5, 'Please describe the completed work.').max(3000),
});

export const reviewSubmissionSchema = z.object({
  status: z.enum(['approved', 'revision_requested']),
  reviewComment: z.string().trim().max(2000).optional(),
});

export const listTaskSubmissions = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.taskId);
  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserAccessTask(req.user, task)) {
    throw new ApiError(403, 'You do not have permission to view submissions for this task.');
  }

  const submissions = await TaskSubmission.find({ taskId: task._id })
    .populate('submittedBy', 'fullName email jobTitle')
    .populate('reviewedBy', 'fullName email role')
    .sort({ createdAt: -1 });

  sendSuccess(res, { submissions });
});

export const createSubmission = asyncHandler(async (req, res) => {
  const { taskId, summary } = req.body;
  const task = await Task.findById(taskId);
  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserAccessTask(req.user, task)) {
    throw new ApiError(403, 'You are not assigned to this task.');
  }
  if (!['To Do', 'In Progress', 'Revision Requested'].includes(task.status)) {
    throw new ApiError(400, 'This task is not accepting another submission right now.');
  }

  const attachments = (req.files || []).map((file) => mapUploadedAttachment(file));
  const submission = await TaskSubmission.create({
    taskId: task._id,
    submittedBy: req.user._id,
    summary,
    attachments,
    status: 'pending',
  });

  task.status = 'Under Review';
  task.progress = Math.max(task.progress, 90);
  task.history.push({
    action: 'Work submitted for review',
    note: summary.slice(0, 180),
    actorId: req.user._id,
    actorName: req.user.fullName,
  });
  await task.save();

  await createNotification({
    recipientId: task.createdBy,
    type: 'task_submitted',
    title: 'Task submitted for review',
    message: `${req.user.fullName} submitted deliverables for "${task.title}".`,
    relatedEntityType: 'Task',
    relatedEntityId: task._id,
  });

  await recordAuditLog({
    actor: req.user,
    action: 'task.submitted',
    entityType: 'TaskSubmission',
    entityId: submission._id,
    details: { taskId: task._id, taskTitle: task.title },
    req,
  });

  const populated = await TaskSubmission.findById(submission._id).populate(
    'submittedBy',
    'fullName email jobTitle'
  );

  sendSuccess(res, { submission: populated, taskStatus: task.status }, 'Submission sent for review.', 201);
});

export const reviewSubmission = asyncHandler(async (req, res) => {
  const { status, reviewComment } = req.body;
  const submission = await TaskSubmission.findById(req.params.id);
  if (!submission) throw new ApiError(404, 'Submission not found.');

  const task = await Task.findById(submission.taskId);
  if (!task) throw new ApiError(404, 'Associated task not found.');
  if (!canUserManageTask(req.user, task)) {
    throw new ApiError(403, 'Only authorized managers or HR can review task submissions.');
  }
  if (submission.status !== 'pending') {
    throw new ApiError(400, 'This submission has already been reviewed.');
  }

  const reviewedSubmission = await TaskSubmission.findOneAndUpdate(
    { _id: submission._id, status: 'pending' },
    {
      $set: {
        status,
        reviewedBy: req.user._id,
        reviewComment: reviewComment || '',
        reviewedAt: new Date(),
      },
    },
    { new: true, runValidators: true }
  );
  if (!reviewedSubmission) {
    throw new ApiError(400, 'This submission has already been reviewed.');
  }

  if (status === 'approved') {
    task.status = 'Completed';
    task.progress = 100;
  } else {
    task.status = 'Revision Requested';
    task.progress = Math.min(task.progress, 75);
  }

  task.history.push({
    action: status === 'approved' ? 'Submission approved' : 'Revision requested',
    note: reviewComment || '',
    actorId: req.user._id,
    actorName: req.user.fullName,
  });
  await task.save();

  await createNotification({
    recipientId: submission.submittedBy,
    type: status === 'approved' ? 'task_approved' : 'task_revision_requested',
    title: status === 'approved' ? 'Submission approved' : 'Modifications requested',
    message:
      status === 'approved'
        ? `${req.user.fullName} approved your submission for "${task.title}".`
        : `${req.user.fullName} requested modifications on "${task.title}".${reviewComment ? ` Feedback: ${reviewComment}` : ''}`,
    relatedEntityType: 'Task',
    relatedEntityId: task._id,
  });

  await recordAuditLog({
    actor: req.user,
    action: status === 'approved' ? 'submission.approved' : 'submission.revision_requested',
    entityType: 'TaskSubmission',
    entityId: submission._id,
    details: { taskId: task._id, taskTitle: task.title },
    req,
  });

  const populated = await TaskSubmission.findById(reviewedSubmission._id)
    .populate('submittedBy', 'fullName email jobTitle')
    .populate('reviewedBy', 'fullName email role');

  sendSuccess(res, { submission: populated, taskStatus: task.status }, 'Review saved successfully.');
});

export const downloadSubmissionFile = asyncHandler(async (req, res) => {
  const submission = await TaskSubmission.findById(req.params.id);
  if (!submission) throw new ApiError(404, 'Submission not found.');

  const task = await Task.findById(submission.taskId);
  if (!task || !canUserAccessTask(req.user, task)) {
    throw new ApiError(403, 'Access denied.');
  }

  const file = submission.attachments.id(req.params.attachmentId);
  if (!file || !fs.existsSync(file.filePath)) {
    throw new ApiError(404, 'File not found.');
  }

  res.download(path.resolve(file.filePath), file.originalFileName);
});
