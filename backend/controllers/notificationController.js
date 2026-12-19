import { Notification } from '../models/Notification.js';
import { ApiError, asyncHandler, parsePagination, sendSuccess } from '../utils/http.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 25, 100);
  const filter = { recipientId: req.user._id };
  if (req.query.unreadOnly === 'true') filter.isRead = false;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientId: req.user._id, isRead: false }),
  ]);

  sendSuccess(res, {
    notifications,
    unreadCount,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await Notification.countDocuments({
    recipientId: req.user._id,
    isRead: false,
  });
  sendSuccess(res, { unreadCount });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOne({
    _id: req.params.id,
    recipientId: req.user._id,
  });
  if (!notification) throw new ApiError(404, 'Notification not found.');

  notification.isRead = true;
  notification.readAt = new Date();
  await notification.save();

  sendSuccess(res, { notification }, 'Marked as read.');
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipientId: req.user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  sendSuccess(res, null, 'All notifications marked as read.');
});
