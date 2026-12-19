import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, ClipboardList, Paperclip } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
  PriorityBadge,
  StatusBadge,
} from '../components/UI';
import {
  TASK_PRIORITY_LIST,
  TASK_STATUS_LIST,
  formatDate,
  isOverdue,
} from '../utils/format';

export default function TaskManagementPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [deadlineFilter, setDeadlineFilter] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [files, setFiles] = useState([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'Medium',
    startDate: new Date().toISOString().split('T')[0],
    deadline: '',
    departmentId: '',
    assignedTo: [],
  });

  const loadTasks = async () => {
    try {
      const { data } = await api.get('/tasks', {
        params: { search, priority, status, deadlineFilter, limit: 100 },
      });
      setTasks(data.data.tasks || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, priority, status, deadlineFilter]);

  useEffect(() => {
    (async () => {
      try {
        const [teamRes, deptRes] = await Promise.all([
          api.get('/users/team'),
          api.get('/departments'),
        ]);
        setMembers(teamRes.data.data.members || []);
        setDepartments(deptRes.data.data.departments || []);
      } catch {
        // Ignore
      }
    })();
  }, []);

  const toggleAssignee = (id) => {
    setForm((prev) => ({
      ...prev,
      assignedTo: prev.assignedTo.includes(id)
        ? prev.assignedTo.filter((item) => item !== id)
        : [...prev.assignedTo, id],
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (form.assignedTo.length === 0) {
      toast.error('Select at least one team member to assign.');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('priority', form.priority);
      fd.append('startDate', form.startDate);
      fd.append('deadline', form.deadline);
      if (form.departmentId) fd.append('departmentId', form.departmentId);
      fd.append('assignedTo', JSON.stringify(form.assignedTo));
      files.forEach((file) => fd.append('attachments', file));

      await api.post('/tasks', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Task created and assigned.');
      setShowCreate(false);
      setFiles([]);
      setForm({
        title: '',
        description: '',
        priority: 'Medium',
        startDate: new Date().toISOString().split('T')[0],
        deadline: '',
        departmentId: '',
        assignedTo: [],
      });
      loadTasks();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={user?.role === 'hr_admin' ? 'Organization Tasks' : 'Team Task Management'}
        subtitle="Assign tasks, monitor progress, filter deadlines, and review employee submissions."
        actions={
          <button type="button" onClick={() => setShowCreate(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            Create Task
          </button>
        }
      />

      <div className="card p-3 mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-muted absolute left-3 top-2.5" />
          <input
            className="input-field pl-9"
            placeholder="Search tasks..."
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
          icon={ClipboardList}
          title="No tasks found"
          description="Try clearing filters or create a new task for your team."
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Assignees</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3">Deadline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {tasks.map((task) => {
                const overdue = isOverdue(task.deadline, task.status);
                return (
                  <tr key={task._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        to={`/tasks/${task._id}`}
                        className="font-medium text-ink hover:text-primary hover:underline"
                      >
                        {task.title}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                        {task.departmentId?.name && <span>{task.departmentId.name}</span>}
                        {task.attachments?.length > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <Paperclip className="h-3 w-3" /> {task.attachments.length}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {(task.assignedTo || []).map((a) => a.fullName).join(', ') || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={task.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="px-4 py-3 w-28">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full"
                            style={{ width: `${task.progress || 0}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted tabular-nums">{task.progress || 0}%</span>
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-xs whitespace-nowrap ${overdue ? 'text-error font-medium' : 'text-muted'}`}>
                      {formatDate(task.deadline)}
                      {overdue && ' (Overdue)'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create & Assign Task" maxWidth="max-w-xl">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Task Title</label>
            <input
              required
              className="input-field"
              placeholder="e.g., Prepare Q1 API Security Audit"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Description</label>
            <textarea
              rows={3}
              className="input-field"
              placeholder="Outline requirements, scope, and expected deliverables..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Priority</label>
              <select
                className="input-field"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                {TASK_PRIORITY_LIST.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Start Date</label>
              <input
                type="date"
                className="input-field"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Deadline</label>
              <input
                type="date"
                required
                className="input-field"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              />
            </div>
          </div>

          {user?.role === 'hr_admin' && (
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Department</label>
              <select
                className="input-field"
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-ink mb-1">
              Assign To ({form.assignedTo.length} selected)
            </label>
            <div className="max-h-36 overflow-y-auto rounded-md border border-border divide-y divide-border">
              {members.length === 0 ? (
                <p className="p-3 text-xs text-muted">No active team members available.</p>
              ) : (
                members.map((m) => (
                  <label
                    key={m._id}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={form.assignedTo.includes(m._id)}
                      onChange={() => toggleAssignee(m._id)}
                    />
                    <span className="font-medium text-ink">{m.fullName}</span>
                    <span className="text-muted">({m.jobTitle || m.email})</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink mb-1">Attachments (optional)</label>
            <input
              type="file"
              multiple
              className="input-field text-xs"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
