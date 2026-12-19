import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../frontend/src/utils/notificationState.js';

test('duplicate socket events do not duplicate notifications or unread counts', () => {
  const notification = { _id: 'n1', isRead: false };
  const state = addNotification({ notifications: [], unreadCount: 0 }, notification);
  const duplicate = addNotification(state, notification);

  assert.equal(duplicate, state);
  assert.deepEqual(duplicate.notifications, [notification]);
  assert.equal(duplicate.unreadCount, 1);
});

test('already-read and unknown notifications do not decrement the unread count', () => {
  const state = {
    notifications: [{ _id: 'n1', isRead: true }],
    unreadCount: 2,
  };

  assert.equal(markNotificationRead(state, 'n1'), state);
  assert.equal(markNotificationRead(state, 'missing'), state);
});

test('marking an unread notification read decrements exactly once', () => {
  const state = {
    notifications: [{ _id: 'n1', isRead: false }],
    unreadCount: 1,
  };
  const read = markNotificationRead(state, 'n1');
  const readAgain = markNotificationRead(read, 'n1');

  assert.equal(read.unreadCount, 0);
  assert.equal(read.notifications[0].isRead, true);
  assert.equal(readAgain, read);
});

test('read notifications from the socket do not increase the unread count', () => {
  const state = addNotification(
    { notifications: [], unreadCount: 3 },
    { _id: 'n1', isRead: true }
  );

  assert.equal(state.unreadCount, 3);
});

test('mark all read clears the unread count and marks loaded notifications read', () => {
  const state = markAllNotificationsRead({
    notifications: [{ _id: 'n1', isRead: false }],
    unreadCount: 4,
  });

  assert.equal(state.unreadCount, 0);
  assert.equal(state.notifications[0].isRead, true);
});
