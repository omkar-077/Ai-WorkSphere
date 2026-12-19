export function addNotification(state, notification) {
  if (state.notifications.some((item) => item._id === notification._id)) {
    return state;
  }

  return {
    ...state,
    notifications: [notification, ...state.notifications],
    unreadCount: state.unreadCount + (notification.isRead ? 0 : 1),
  };
}

export function markNotificationRead(state, id) {
  const notification = state.notifications.find((item) => item._id === id);
  if (!notification || notification.isRead) return state;

  return {
    ...state,
    notifications: state.notifications.map((item) =>
      item._id === id ? { ...item, isRead: true, readAt: new Date().toISOString() } : item
    ),
    unreadCount: Math.max(0, state.unreadCount - 1),
  };
}

export function markAllNotificationsRead(state) {
  return {
    ...state,
    notifications: state.notifications.map((item) => ({ ...item, isRead: true })),
    unreadCount: 0,
  };
}
