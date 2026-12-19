import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Send,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Clock,
  Paperclip,
} from 'lucide-react';
import api, { downloadAuthorizedFile, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner, PriorityBadge, StatusBadge } from '../components/UI';
import {
  TASK_STATUS_LIST,
  formatDate,
  formatDateTime,
  formatFileSize,
  isOverdue,
} from '../utils/format';

export default function TaskDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [task, setTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusVal, setStatusVal] = useState('');
  const [progressVal, setProgressVal] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [commentFiles, setCommentFiles] = useState([]);

  const [submissionSummary, setSubmissionSummary] = useState('');
  const [submissionFiles, setSubmissionFiles] = useState([]);

  const [extDate, setExtDate] = useState('');
  const [extReason, setExtReason] = useState('');
  const [extReviewNote, setExtReviewNote] = useState('');
  const [reviewComments, setReviewComments] = useState({});

  const canManage = user?.role === 'hr_admin' || user?.role === 'manager';

  const loadAll = async () => {
    try {
      const [taskRes, commentRes, subRes] = await Promise.all([
        api.get(`/tasks/${id}`),
        api.get(`/task-comments/task/${id}`),
        api.get(`/submissions/task/${id}`),
      ]);
      const loadedTask = taskRes.data.data.task;
      setTask(loadedTask);
      setStatusVal(loadedTask.status);
      setProgressVal(loadedTask.progress || 0);
      setComments(commentRes.data.data.comments || []);
      setSubmissions(subRes.data.data.submissions || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleStatusSave = async () => {
    try {
      await api.patch(`/tasks/${id}/status`, {
        status: statusVal,
        progress: Number(progressVal),
      });
      toast.success('Task progress updated.');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      const fd = new FormData();
      fd.append('taskId', id);
      fd.append('content', commentText.trim());
      commentFiles.forEach((f) => fd.append('attachments', f));
      await api.post('/task-comments', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setCommentText('');
      setCommentFiles([]);
      toast.success('Comment posted.');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSubmitWork = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('taskId', id);
      fd.append('summary', submissionSummary.trim());
      submissionFiles.forEach((f) => fd.append('attachments', f));
      await api.post('/submissions', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setSubmissionSummary('');
      setSubmissionFiles([]);
      toast.success('Task submitted for manager review.');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleReviewSubmission = async (subId, decision) => {
    try {
      await api.patch(`/submissions/${subId}/review`, {
        status: decision,
        reviewComment: reviewComments[subId] || '',
      });
      toast.success(decision === 'approved' ? 'Submission approved.' : 'Revision requested.');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleExtensionRequest = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/tasks/${id}/extension-request`, {
        requestedDeadline: extDate,
        reason: extReason,
      });
      toast.success('Deadline extension requested.');
      setExtDate('');
      setExtReason('');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleExtensionReview = async (decision) => {
    try {
      await api.patch(`/tasks/${id}/extension-review`, {
        decision,
        reviewComment: extReviewNote,
      });
      toast.success(`Extension request ${decision}.`);
      setExtReviewNote('');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteTask = async () => {
    if (!window.confirm('Delete this task and all its comments and submissions?')) return;
    try {
      await api.delete(`/tasks/${id}`);
      toast.success('Task deleted.');
      navigate('/tasks');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!task) return <p className="text-sm text-muted">Task not found.</p>;

  const overdue = isOverdue(task.deadline, task.status);
  const canUpdateProgress = task.status !== 'Completed' && task.status !== 'Under Review';
  const allowedStatuses = TASK_STATUS_LIST.filter(
    (status) => status === task.status || status === 'To Do' || status === 'In Progress'
  );

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link
          to={canManage ? '/tasks' : '/my-tasks'}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to tasks
        </Link>
        {canManage && (
          <button type="button" onClick={handleDeleteTask} className="btn-danger px-3 py-1.5 text-xs">
            <Trash2 className="h-3.5 w-3.5" /> Delete Task
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-5">
          <div className="card p-5">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <PriorityBadge priority={task.priority} />
              <StatusBadge status={task.status} />
              {overdue && <span className="badge bg-red-50 text-error ring-red-200">Overdue</span>}
            </div>
            <h1 className="text-lg font-semibold text-ink">{task.title}</h1>
            <p className="mt-2 text-sm text-muted whitespace-pre-wrap leading-relaxed">
              {task.description || 'No description provided.'}
            </p>

            {task.attachments?.length > 0 && (
              <div className="mt-4 pt-4 border-t border-border">
                <h3 className="text-xs font-semibold text-ink uppercase tracking-wide mb-2">Attachments</h3>
                <div className="space-y-1.5">
                  {task.attachments.map((file) => (
                    <button
                      key={file._id}
                      type="button"
                      onClick={() =>
                        downloadAuthorizedFile(
                          `/tasks/${task._id}/attachments/${file._id}/download`,
                          file.originalFileName
                        )
                      }
                      className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs text-ink hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5 text-muted" />
                      <span>{file.originalFileName}</span>
                      <span className="text-muted">({formatFileSize(file.fileSize)})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Submissions */}
          <div className="card p-5">
            <h2 className="text-sm font-semibold text-ink mb-3">Task Submissions &amp; Review</h2>

            <form onSubmit={handleSubmitWork} className="space-y-3 mb-5 pb-5 border-b border-border">
              <textarea
                rows={3}
                required
                className="input-field"
                placeholder="Summarize your completed deliverable or link relevant notes..."
                value={submissionSummary}
                onChange={(e) => setSubmissionSummary(e.target.value)}
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <input
                  type="file"
                  multiple
                  className="text-xs text-muted"
                  onChange={(e) => setSubmissionFiles(Array.from(e.target.files || []))}
                />
                <button type="submit" className="btn-primary px-3 py-1.5 text-xs">
                  <Send className="h-3.5 w-3.5" /> Submit for Review
                </button>
              </div>
            </form>

            {submissions.length === 0 ? (
              <p className="text-xs text-muted">No submissions yet.</p>
            ) : (
              <div className="space-y-4">
                {submissions.map((sub) => (
                  <div key={sub._id} className="rounded-md border border-border p-3.5 bg-slate-50/40">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-ink">
                        {sub.submittedBy?.fullName}
                      </span>
                      <StatusBadge status={sub.status} />
                    </div>
                    <p className="text-xs text-ink whitespace-pre-wrap">{sub.summary}</p>
                    <p className="text-[11px] text-muted mt-1">{formatDateTime(sub.createdAt)}</p>

                    {sub.attachments?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {sub.attachments.map((file) => (
                          <button
                            key={file._id}
                            type="button"
                            onClick={() =>
                              downloadAuthorizedFile(
                                `/submissions/${sub._id}/attachments/${file._id}/download`,
                                file.originalFileName
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-[11px] text-primary hover:bg-slate-50"
                          >
                            <Paperclip className="h-3 w-3" /> {file.originalFileName}
                          </button>
                        ))}
                      </div>
                    )}

                    {sub.reviewComment && (
                      <div className="mt-2 rounded bg-surface border border-border px-2.5 py-1.5 text-xs text-muted">
                        <strong className="text-ink">Review feedback ({sub.reviewedBy?.fullName}):</strong>{' '}
                        {sub.reviewComment}
                      </div>
                    )}

                    {canManage && sub.status === 'pending' && (
                      <div className="mt-3 pt-2.5 border-t border-border space-y-2">
                        <input
                          className="input-field text-xs"
                          placeholder="Add approval or revision feedback..."
                          value={reviewComments[sub._id] || ''}
                          onChange={(e) =>
                            setReviewComments((prev) => ({ ...prev, [sub._id]: e.target.value }))
                          }
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleReviewSubmission(sub._id, 'approved')}
                            className="btn-primary px-3 py-1.5 text-xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Complete
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewSubmission(sub._id, 'revision_requested')}
                            className="btn-danger px-3 py-1.5 text-xs"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Request Revision
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Comments */}
          <div className="card p-5">
            <h2 className="text-sm font-semibold text-ink mb-3">Comments ({comments.length})</h2>
            <div className="space-y-3 mb-4">
              {comments.length === 0 ? (
                <p className="text-xs text-muted">No comments yet.</p>
              ) : (
                comments.map((c) => (
                  <div key={c._id} className="rounded-md border border-border p-3">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-ink">{c.authorId?.fullName}</span>
                      <span className="text-slate-400">{formatDateTime(c.createdAt)}</span>
                    </div>
                    <p className="text-xs text-ink whitespace-pre-wrap">{c.content}</p>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleAddComment} className="space-y-2">
              <textarea
                rows={2}
                className="input-field text-xs"
                placeholder="Write a progress update or question..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <div className="flex items-center justify-between">
                <input
                  type="file"
                  multiple
                  className="text-xs text-muted"
                  onChange={(e) => setCommentFiles(Array.from(e.target.files || []))}
                />
                <button type="submit" className="btn-secondary px-3 py-1.5 text-xs">
                  Post Comment
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-5">
          <div className="card p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Update Progress</h3>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Status</label>
              <select
                className="input-field text-xs"
                value={statusVal}
                disabled={!canUpdateProgress}
                onChange={(e) => setStatusVal(e.target.value)}
              >
                {allowedStatuses.map((s) => (
                  <option
                    key={s}
                    value={s}
                    disabled={s !== 'To Do' && s !== 'In Progress'}
                  >
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label className="font-medium text-ink">Completion</label>
                <span className="text-muted tabular-nums">{progressVal}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={progressVal}
                disabled={!canUpdateProgress}
                onChange={(e) => setProgressVal(e.target.value)}
                className="w-full accent-primary"
              />
            </div>
            <button
              type="button"
              onClick={handleStatusSave}
              disabled={!canUpdateProgress}
              className="btn-primary w-full text-xs disabled:opacity-50"
            >
              Save Progress
            </button>
          </div>

          <div className="card p-4 space-y-2.5 text-xs">
            <h3 className="font-semibold uppercase tracking-wide text-muted">Task Details</h3>
            <div className="flex justify-between">
              <span className="text-muted">Department</span>
              <span className="font-medium text-ink">{task.departmentId?.name || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Created by</span>
              <span className="font-medium text-ink">{task.createdBy?.fullName || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Start date</span>
              <span className="font-medium text-ink">{formatDate(task.startDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Deadline</span>
              <span className={`font-medium ${overdue ? 'text-error' : 'text-ink'}`}>
                {formatDate(task.deadline)}
              </span>
            </div>
            <div className="pt-2 border-t border-border">
              <p className="text-muted mb-1">Assignees</p>
              <div className="flex flex-wrap gap-1">
                {(task.assignedTo || []).map((a) => (
                  <span key={a._id} className="badge bg-slate-100 text-ink ring-slate-200">
                    {a.fullName}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Deadline Extension */}
          <div className="card p-4 space-y-3 text-xs">
            <h3 className="font-semibold uppercase tracking-wide text-muted flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> Deadline Extension
            </h3>
            {task.extensionRequest?.status === 'pending' && (
              <div className="rounded border border-amber-200 bg-amber-50 p-2.5 space-y-1.5">
                <p className="font-medium text-warning">Pending request</p>
                <p className="text-ink">
                  Requested: <strong>{formatDate(task.extensionRequest.requestedDeadline)}</strong>
                </p>
                <p className="text-muted">{task.extensionRequest.reason}</p>
                {canManage && (
                  <div className="pt-2 space-y-2">
                    <input
                      className="input-field text-xs"
                      placeholder="Review note (optional)"
                      value={extReviewNote}
                      onChange={(e) => setExtReviewNote(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleExtensionReview('approved')}
                        className="btn-primary flex-1 py-1 text-xs"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExtensionReview('rejected')}
                        className="btn-danger flex-1 py-1 text-xs"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {task.extensionRequest?.status !== 'pending' && !canManage && (
              <form onSubmit={handleExtensionRequest} className="space-y-2">
                <input
                  type="date"
                  required
                  className="input-field text-xs"
                  value={extDate}
                  onChange={(e) => setExtDate(e.target.value)}
                />
                <textarea
                  rows={2}
                  required
                  className="input-field text-xs"
                  placeholder="Reason for deadline extension..."
                  value={extReason}
                  onChange={(e) => setExtReason(e.target.value)}
                />
                <button type="submit" className="btn-secondary w-full py-1.5 text-xs">
                  Request Extension
                </button>
              </form>
            )}
          </div>

          {/* Task History */}
          <div className="card p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted mb-3">
              Task History
            </h3>
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {(task.history || [])
                .slice()
                .reverse()
                .map((item, idx) => (
                  <div key={idx} className="text-xs border-l-2 border-slate-200 pl-2.5">
                    <p className="font-medium text-ink">{item.action}</p>
                    {item.note && <p className="text-muted mt-0.5">{item.note}</p>}
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {item.actorName} · {formatDateTime(item.timestamp)}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
