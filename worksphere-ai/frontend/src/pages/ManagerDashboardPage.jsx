import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, ClipboardList, CheckCircle2, Clock, AlertTriangle, Plus } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner, PageHeader, StatCard } from '../components/UI';

export default function ManagerDashboardPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/analytics/manager');
        setData(res.data.data);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <LoadingSpinner label="Loading team analytics..." />;

  const summary = data?.summary || {};
  const statusData = data?.statusDistribution || [];
  const memberData = data?.memberProductivity || [];

  return (
    <div>
      <PageHeader
        title="Manager Dashboard"
        subtitle="Track team members, task assignments, reviews, and upcoming deadlines."
        actions={
          <Link to="/tasks" className="btn-primary">
            <Plus className="h-4 w-4" />
            Manage Tasks
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <StatCard label="Team Members" value={summary.teamMembers} icon={Users} />
        <StatCard label="Assigned Tasks" value={summary.assignedTasks} icon={ClipboardList} />
        <StatCard label="Completed" value={summary.completedTasks} icon={CheckCircle2} tone="success" />
        <StatCard
          label="Pending"
          value={summary.pendingTasks}
          helper={summary.underReviewTasks ? `${summary.underReviewTasks} under review` : undefined}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Overdue"
          value={summary.overdueTasks}
          icon={AlertTriangle}
          tone={summary.overdueTasks ? 'error' : 'default'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-ink mb-4">Team Task Completion</h2>
          <div className="h-64">
            {memberData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted">
                No team members assigned yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={memberData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      border: '1px solid #E2E8F0',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="completed" name="Completed" stackId="a" fill="#15803D" />
                  <Bar dataKey="pending" name="Pending" stackId="a" fill="#64748B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-semibold text-ink mb-4">Tasks by Workflow Status</h2>
          <div className="h-64">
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

      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link to="/tasks?status=Under%20Review" className="card p-4 hover:border-slate-300 transition-colors">
          <p className="text-sm font-semibold text-ink">
            Submissions to Review ({summary.underReviewTasks || 0})
          </p>
          <p className="mt-1 text-xs text-muted">Approve completed tasks or request modifications.</p>
        </Link>
        <Link to="/leaves" className="card p-4 hover:border-slate-300 transition-colors">
          <p className="text-sm font-semibold text-ink">
            Pending Team Leaves ({summary.pendingLeaves || 0})
          </p>
          <p className="mt-1 text-xs text-muted">Review leave requests from your team members.</p>
        </Link>
        <Link to="/documents" className="card p-4 hover:border-slate-300 transition-colors">
          <p className="text-sm font-semibold text-ink">Department Documents</p>
          <p className="mt-1 text-xs text-muted">Upload SOPs and project guides for your team's AI assistant.</p>
        </Link>
      </div>
    </div>
  );
}
