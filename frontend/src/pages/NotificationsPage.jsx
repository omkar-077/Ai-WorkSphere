import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { EmptyState, PageHeader } from '../components/UI';
import { formatDateTime } from '../utils/format';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { notifications, unreadCount, fetchNotifications, markAsRead, markAllRead } =
    useNotifications();

  useEffect(() => {
    fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpen = async (item) => {
    if (!item.isRead) await markAsRead(item._id);
    if (item.relatedEntityType === 'Task' && item.relatedEntityId) {
      navigate(`/tasks/${item.relatedEntityId}`);
    } else if (item.relatedEntityType === 'LeaveRequest') {
      navigate('/leaves');
    }
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={`Real-time updates on tasks, reviews, deadlines, and leave requests (${unreadCount} unread).`}
        actions={
          unreadCount > 0 && (
            <button type="button" onClick={markAllRead} className="btn-secondary">
              <CheckCheck className="h-4 w-4" /> Mark all as read
            </button>
          )
        }
      />

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="You will receive real-time alerts here whenever tasks or leave requests are updated."
        />
      ) : (
        <div className="card divide-y divide-border overflow-hidden">
          {notifications.map((item) => (
            <div
              key={item._id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 ${
                item.isRead ? 'bg-surface' : 'bg-slate-50'
              }`}
            >
              <button
                type="button"
                onClick={() => handleOpen(item)}
                className="text-left flex-1 min-w-0"
              >
                <div className="flex items-center gap-2">
                  {!item.isRead && <span className="h-2 w-2 rounded-full bg-primary shrink-0" />}
                  <p className="text-sm font-medium text-ink">{item.title}</p>
                </div>
                <p className="mt-1 text-xs text-muted">{item.message}</p>
                <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(item.createdAt)}</p>
              </button>
              {!item.isRead && (
                <button
                  type="button"
                  onClick={() => markAsRead(item._id)}
                  className="btn-secondary px-3 py-1 text-xs shrink-0 self-start sm:self-center"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
