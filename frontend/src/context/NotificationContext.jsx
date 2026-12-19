import React, { createContext, useCallback, useContext, useEffect, useReducer } from 'react';
import api from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import {
  addNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from '../utils/notificationState';

const NotificationContext = createContext(null);
const initialState = { notifications: [], unreadCount: 0 };

function notificationReducer(state, action) {
  switch (action.type) {
    case 'replace':
      return {
        ...state,
        notifications: action.notifications,
        unreadCount: action.unreadCount,
      };
    case 'add':
      return addNotification(state, action.notification);
    case 'read':
      return markNotificationRead(state, action.id);
    case 'readAll':
      return markAllNotificationsRead(state);
    case 'clear':
      return initialState;
    default:
      return state;
  }
}

export function NotificationProvider({ children }) {
  const { user, token } = useAuth();
  const toast = useToast();
  const [{ notifications, unreadCount }, dispatch] = useReducer(notificationReducer, initialState);

  const fetchNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const { data } = await api.get('/notifications?limit=25');
      dispatch({
        type: 'replace',
        notifications: data.data.notifications || [],
        unreadCount: data.data.unreadCount || 0,
      });
    } catch {
      // Ignore transient fetch errors
    }
  }, [token]);

  useEffect(() => {
    if (!user || !token) {
      dispatch({ type: 'clear' });
      disconnectSocket();
      return undefined;
    }

    fetchNotifications();
    const socket = connectSocket(token);
    if (socket) {
      socket.on('notification:new', (incoming) => {
        dispatch({ type: 'add', notification: incoming });
        toast.info(incoming.title);
      });
    }

    return () => {
      disconnectSocket();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id, token]);

  const markAsRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    dispatch({ type: 'read', id });
  };

  const markAllRead = async () => {
    await api.patch('/notifications/mark-all-read');
    dispatch({ type: 'readAll' });
  };

  return (
    <NotificationContext.Provider
      value={{ notifications, unreadCount, fetchNotifications, markAsRead, markAllRead }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}
