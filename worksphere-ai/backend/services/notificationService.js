import { Notification } from '../models/Notification.js';
import { Task } from '../models/Task.js';
import env from '../config/env.js';
import { emitToUser } from '../sockets/index.js';

export async function createNotification({
  recipientId,
  type,
  title,
  message,
  relatedEntityType = '',
  relatedEntityId = null,
}) {
  if (!recipientId) return null;

  const notification = await Notification.create({
    recipientId,
    type,
    title,
    message,
    relatedEntityType,
    relatedEntityId,
  });

  emitToUser(recipientId, 'notification:new', notification);
  return notification;
}

export async function createBulkNotifications(recipientIds, payload) {
  const uniqueIds = Array.from(new Set(recipientIds.filter(Boolean).map((id) => id.toString())));
  return Promise.all(uniqueIds.map((recipientId) => createNotification({ recipientId, ...payload })));
}

export async function checkApproachingDeadlines() {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + env.deadlineAlertHours * 60 * 60 * 1000);

  const tasks = await Task.find({
    status: { $nin: ['Completed'] },
    deadlineAlertSent: false,
    deadline: { $gte: now, $lte: windowEnd },
  });

  for (const task of tasks) {
    if (task.assignedTo.length > 0) {
      await createBulkNotifications(task.assignedTo, {
        type: 'task_deadline_approaching',
        title: 'Task deadline approaching',
        message: `"${task.title}" is due by ${task.deadline.toLocaleDateString()}.`,
        relatedEntityType: 'Task',
        relatedEntityId: task._id,
      });
    }
    task.deadlineAlertSent = true;
    await task.save();
  }
}
