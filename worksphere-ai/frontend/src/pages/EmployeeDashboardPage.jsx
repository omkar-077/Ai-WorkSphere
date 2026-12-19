import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckSquare,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MessageSquare,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  LoadingSpinner,
  PageHeader,
  PriorityBadge,
  StatCard,
  StatusBadge,
} from '../components/UI';
import { formatDate, formatDateTime } from '../utils/format';

export default function EmployeeDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/analytics/employee');
        setData(res.data.data);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <LoadingSpinner label="Loading your workspace..." />;

  const summary = data?.summary || {};
  const upcoming = data?.upcomingDeadlines || [];
  const notifications = data?.recentNotifications || [];
  const statusData = data?.statusDistribution || [];

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.fullName?.split(' ')[0] || 'there'}`}
        subtitle="Here is a summary of your assigned tasks, deadlines, and notifications."
        actions={
          <Link to="/chatbot" className="btn-primary">
            <MessageSquare className="h-4 w-4" />
            Ask AI Assistant
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Assigned Tasks" value={summary.totalAssigned} icon={CheckSquare} />
        <StatCard label="Completed" value={summary.completedTasks} icon={CheckCircle2} tone="success" />
        <StatCard label="Pending" value={summary.pendingTasks} icon={Clock} tone="warning" />
        <StatCard
          label="Overdue"
          value={summary.overdueTasks}
          icon={AlertTriangle}
          tone={summary.overdueTasks ? 'error' : 'default'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-ink">Upcoming Deadlines (Next 7 Days)</h2>
            <Link to="/my-tasks" className="text-xs font-medium text-primary hover:underline flex items-center gap-1">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No deadlines in the next 7 days.</p>
          ) : (
            <div className="divide-y divide-border">
              {upcoming.map((task) => (
                <Link
                  key={task._id}
                  to={`/tasks/${task._id}`}
                  className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 px-2 -mx-2 rounded"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{task.title}</p>
                    <p className="text-xs text-muted mt-0.5">Due {formatDate(task.deadline)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-ink">Recent Notifications</h2>
            <Link to="/notifications" className="text-xs font-medium text-primary hover:underline">
              All
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">You are all caught up.</p>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div key={n._id} className="border-b border-border pb-2.5 last:border-b-0 last:pb-0">
                  <p className="text-xs font-medium text-ink">{n.title}</p>
                  <p className="text-xs text-muted mt-0.5 line-clamp-2">{n.message}</p>
                  <p className="text-[10px] text-slate-400 mt-1">{formatDateTime(n.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card p-5">
        <h2 className="text-sm font-semibold text-ink mb-4">My Task Status Breakdown</h2>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statusData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
              <Tooltip
                contentStyle={{
                  border: '1px solid #E2E8F0',
                  borderRadius: '6px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="count" name="Tasks" fill="#334155" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
