import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  ClipboardList,
  CheckSquare,
  FileText,
  MessageSquare,
  CalendarDays,
  Bell,
  UserCircle,
  LogOut,
  Menu,
  X,
  Briefcase,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { ROLE_LABELS, formatDateTime, getInitials } from '../utils/format';

function buildNavItems(role) {
  if (role === 'hr_admin') {
    return [
      { to: '/hr/dashboard', label: 'HR Dashboard', icon: LayoutDashboard },
      { to: '/employees', label: 'Employees', icon: Users },
      { to: '/departments', label: 'Departments', icon: Building2 },
      { to: '/tasks', label: 'All Tasks', icon: ClipboardList },
      { to: '/documents', label: 'Documents', icon: FileText },
      { to: '/chatbot', label: 'AI Assistant', icon: MessageSquare },
      { to: '/leaves', label: 'Leave Requests', icon: CalendarDays },
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/profile', label: 'Profile & Settings', icon: UserCircle },
    ];
  }
  if (role === 'manager') {
    return [
      { to: '/manager/dashboard', label: 'Manager Dashboard', icon: LayoutDashboard },
      { to: '/tasks', label: 'Team Tasks', icon: ClipboardList },
      { to: '/my-tasks', label: 'My Tasks', icon: CheckSquare },
      { to: '/documents', label: 'Documents', icon: FileText },
      { to: '/chatbot', label: 'AI Assistant', icon: MessageSquare },
      { to: '/leaves', label: 'Leave Management', icon: CalendarDays },
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/profile', label: 'Profile & Settings', icon: UserCircle },
    ];
  }
  return [
    { to: '/employee/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/my-tasks', label: 'My Tasks', icon: CheckSquare },
    { to: '/documents', label: 'Documents', icon: FileText },
    { to: '/chatbot', label: 'AI Assistant', icon: MessageSquare },
    { to: '/leaves', label: 'My Leaves', icon: CalendarDays },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/profile', label: 'Profile & Settings', icon: UserCircle },
  ];
}

export default function AppLayout() {
  const { user, logout, homePath } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllRead } = useNotifications();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const navItems = buildNavItems(user?.role);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-bg text-ink">
      {/* Mobile sidebar backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 bg-surface border-r border-border flex flex-col transition-transform lg:translate-x-0 lg:static ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 flex items-center justify-between px-4 border-b border-border">
          <Link to={homePath} className="flex items-center gap-2 font-semibold text-sm text-ink">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-white">
              <Briefcase className="h-4 w-4" />
            </span>
            <span>WorkSphere AI</span>
          </Link>
          <button
            type="button"
            className="lg:hidden text-muted hover:text-ink"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-100 text-ink'
                    : 'text-muted hover:bg-slate-50 hover:text-ink'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
              {to === '/notifications' && unreadCount > 0 && (
                <span className="ml-auto rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-border p-3">
          <div className="px-2 py-1.5 mb-2">
            <p className="text-xs font-medium text-ink truncate">{user?.fullName}</p>
            <p className="text-[11px] text-muted truncate">{ROLE_LABELS[user?.role] || user?.role}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted hover:bg-slate-50 hover:text-error transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 bg-surface border-b border-border flex items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-medium text-muted hidden sm:inline">
              {user?.departmentId?.name || ROLE_LABELS[user?.role]}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                className="relative rounded-md p-2 text-muted hover:bg-slate-100 hover:text-ink"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex h-2 w-2 rounded-full bg-error" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-lg border border-border bg-surface shadow-md z-40">
                  <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-ink">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs text-primary hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-border">
                    {notifications.slice(0, 6).length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-muted">No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 6).map((item) => (
                        <button
                          key={item._id}
                          type="button"
                          onClick={async () => {
                            if (!item.isRead) await markAsRead(item._id);
                            setNotifOpen(false);
                            if (item.relatedEntityType === 'Task' && item.relatedEntityId) {
                              navigate(`/tasks/${item.relatedEntityId}`);
                            } else if (item.relatedEntityType === 'LeaveRequest') {
                              navigate('/leaves');
                            }
                          }}
                          className={`w-full text-left px-3.5 py-2.5 hover:bg-slate-50 ${
                            item.isRead ? 'bg-surface' : 'bg-slate-50/80'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-medium text-ink">{item.title}</p>
                            {!item.isRead && (
                              <span className="mt-1 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-muted line-clamp-2">{item.message}</p>
                          <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(item.createdAt)}</p>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="border-t border-border px-3.5 py-2 text-center">
                    <Link
                      to="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      View all notifications
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-md border border-border px-2 py-1 hover:bg-slate-50"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-white">
                  {getInitials(user?.fullName)}
                </span>
                <span className="hidden sm:inline text-xs font-medium text-ink">
                  {user?.fullName?.split(' ')[0]}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-lg border border-border bg-surface shadow-md z-40 py-1">
                  <div className="px-3.5 py-2 border-b border-border">
                    <p className="text-xs font-semibold text-ink truncate">{user?.fullName}</p>
                    <p className="text-[11px] text-muted truncate">{user?.email}</p>
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setProfileOpen(false)}
                    className="block px-3.5 py-2 text-xs text-ink hover:bg-slate-50"
                  >
                    Profile &amp; Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="block w-full text-left px-3.5 py-2 text-xs text-error hover:bg-slate-50"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
