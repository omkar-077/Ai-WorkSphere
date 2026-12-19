import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Building2,
  Activity,
  CheckCircle2,
  Clock,
  CalendarClock,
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
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner, PageHeader, StatCard } from '../components/UI';

export default function HrDashboardPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/analytics/hr');
        setData(res.data.data);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <LoadingSpinner label="Loading organization overview..." />;

  const summary = data?.summary || {};
  const statusData = data?.statusDistribution || [];
  const deptData = data?.departmentProgress || [];

  return (
    <div>
      <PageHeader
        title="HR Administrator Dashboard"
        subtitle="Organization-wide overview of employees, departments, tasks, and leave requests."
        actions={
          <Link to="/employees" className="btn-primary">
            Manage Employees
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <StatCard label="Total Employees" value={summary.totalEmployees} icon={Users} />
        <StatCard label="Departments" value={summary.totalDepartments} icon={Building2} />
        <StatCard label="Active Tasks" value={summary.activeTasks} icon={Activity} tone="warning" />
        <StatCard label="Completed Tasks" value={summary.completedTasks} icon={CheckCircle2} tone="success" />
        <StatCard
          label="Pending Tasks"
          value={summary.pendingTasks}
          helper={summary.overdueTasks ? `${summary.overdueTasks} overdue` : undefined}
          icon={Clock}
          tone={summary.overdueTasks ? 'error' : 'default'}
        />
        <StatCard
          label="Pending Leave Requests"
          value={summary.pendingLeaves}
          icon={CalendarClock}
          tone={summary.pendingLeaves ? 'warning' : 'default'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-ink mb-4">Organization Tasks by Status</h2>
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

        <div className="card p-5">
          <h2 className="text-sm font-semibold text-ink mb-4">Department Task Progress</h2>
          <div className="h-64">
            {deptData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted">
                No department task data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="departmentName" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      border: '1px solid #E2E8F0',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="total" name="Total Tasks" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#15803D" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link to="/departments" className="card p-4 hover:border-slate-300 transition-colors">
          <p className="text-sm font-semibold text-ink">Manage Departments</p>
          <p className="mt-1 text-xs text-muted">Create teams and assign managers to departments.</p>
        </Link>
        <Link to="/documents" className="card p-4 hover:border-slate-300 transition-colors">
          <p className="text-sm font-semibold text-ink">Knowledge Base ({summary.totalDocuments || 0})</p>
          <p className="mt-1 text-xs text-muted">Upload company policies, handbooks, and confidential HR docs.</p>
        </Link>
        <Link to="/leaves" className="card p-4 hover:border-slate-300 transition-colors">
          <p className="text-sm font-semibold text-ink">Review Leave Requests</p>
          <p className="mt-1 text-xs text-muted">Approve or reject employee leave across the organization.</p>
        </Link>
      </div>
    </div>
  );
}
