import { z } from 'zod';
import { Task } from '../models/Task.js';
import { TaskComment } from '../models/TaskComment.js';
import { mapUploadedAttachment } from '../middleware/upload.js';
import { createBulkNotifications } from '../services/notificationService.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/http.js';
import { canUserAccessTask } from './taskController.js';

export const createCommentSchema = z.object({
  taskId: z.string().min(1, 'Task ID is required.'),
  content: z.string().trim().min(1, 'Comment cannot be empty.').max(2000),
});

export const listTaskComments = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.taskId);
  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserAccessTask(req.user, task)) {
    throw new ApiError(403, 'You do not have permission to view comments for this task.');
  }

  const comments = await TaskComment.find({ taskId: task._id })
    .populate('authorId', 'fullName email role jobTitle')
    .sort({ createdAt: 1 });

  sendSuccess(res, { comments });
});

export const createTaskComment = asyncHandler(async (req, res) => {
  const { taskId, content } = req.body;
  const task = await Task.findById(taskId);
  if (!task) throw new ApiError(404, 'Task not found.');
  if (!canUserAccessTask(req.user, task)) {
    throw new ApiError(403, 'You do not have permission to comment on this task.');
  }

  const attachments = (req.files || []).map((file) => mapUploadedAttachment(file));
  const comment = await TaskComment.create({
    taskId: task._id,
    authorId: req.user._id,
    content,
    attachments,
  });

  const recipients = [task.createdBy, ...task.assignedTo].filter(
    (id) => id && id.toString() !== req.user._id.toString()
  );
  if (recipients.length > 0) {
    await createBulkNotifications(recipients, {
      type: 'task_comment',
      title: 'New task comment',
      message: `${req.user.fullName} commented on "${task.title}".`,
      relatedEntityType: 'Task',
      relatedEntityId: task._id,
    });
  }

  const populated = await TaskComment.findById(comment._id).populate(
    'authorId',
    'fullName email role jobTitle'
  );

  sendSuccess(res, { comment: populated }, 'Comment added.', 201);
});
