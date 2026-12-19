import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Search, Calendar } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  EmptyState,
  LoadingSpinner,
  PageHeader,
  PriorityBadge,
  StatusBadge,
} from '../components/UI';
import { TASK_PRIORITY_LIST, TASK_STATUS_LIST, formatDate, isOverdue } from '../utils/format';

export default function MyTasksPage() {
  const toast = useToast();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [status, setStatus] = useState('');
  const [deadlineFilter, setDeadlineFilter] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/tasks', {
          params: { mine: 'true', search, priority, status, deadlineFilter, limit: 100 },
        });
        setTasks(data.data.tasks || []);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, priority, status, deadlineFilter]);

  return (
    <div>
      <PageHeader
        title="My Tasks"
        subtitle="View your assigned tasks, update progress, submit deliverables, and request extensions."
      />

      <div className="card p-3 mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-muted absolute left-3 top-2.5" />
          <input
            className="input-field pl-9"
            placeholder="Search my tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input-field" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">All priorities</option>
          {TASK_PRIORITY_LIST.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select className="input-field" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {TASK_STATUS_LIST.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          className="input-field"
          value={deadlineFilter}
          onChange={(e) => setDeadlineFilter(e.target.value)}
        >
          <option value="">Any deadline</option>
          <option value="overdue">Overdue</option>
          <option value="today">Due today</option>
          <option value="week">Due within 7 days</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No assigned tasks"
          description="You have no tasks matching the selected filters."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tasks.map((task) => {
            const overdue = isOverdue(task.deadline, task.status);
            return (
              <Link
                key={task._id}
                to={`/tasks/${task._id}`}
                className="card p-5 hover:border-slate-300 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                  <h3 className="text-sm font-semibold text-ink">{task.title}</h3>
                  <p className="mt-1 text-xs text-muted line-clamp-2">
                    {task.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-border">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${task.progress || 0}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted tabular-nums">{task.progress || 0}%</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={`inline-flex items-center gap-1 ${overdue ? 'text-error font-medium' : 'text-muted'}`}>
                      <Calendar className="h-3.5 w-3.5" />
                      Due {formatDate(task.deadline)}
                      {overdue && ' (Overdue)'}
                    </span>
                    <span className="text-primary font-medium">Open &rarr;</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
