import React, { useEffect, useState } from 'react';
import { CalendarDays, Plus, CheckCircle2, XCircle } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingSpinner, Modal, PageHeader, StatusBadge } from '../components/UI';
import { LEAVE_TYPES, formatDate } from '../utils/format';

export default function LeaveManagementPage() {
  const { user } = useAuth();
  const toast = useToast();
  const canReview = user?.role === 'hr_admin' || user?.role === 'manager';

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [showApply, setShowApply] = useState(false);
  const [reviewing, setReviewing] = useState(null);
  const [reviewComment, setReviewComment] = useState('');

  const [form, setForm] = useState({
    leaveType: 'Annual',
    startDate: '',
    endDate: '',
    reason: '',
  });

  const loadLeaves = async () => {
    try {
      const { data } = await api.get('/leaves', {
        params: { status: statusFilter, limit: 100 },
      });
      setRequests(data.data.requests || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaves();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleApply = async (e) => {
    e.preventDefault();
    try {
      await api.post('/leaves', form);
      toast.success('Leave request submitted.');
      setShowApply(false);
      setForm({ leaveType: 'Annual', startDate: '', endDate: '', reason: '' });
      loadLeaves();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleReview = async (decision) => {
    try {
      await api.patch(`/leaves/${reviewing._id}/review`, {
        status: decision,
        reviewComment,
      });
      toast.success(`Leave request ${decision.toLowerCase()}.`);
      setReviewing(null);
      setReviewComment('');
      loadLeaves();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Leave Management"
        subtitle={
          canReview
            ? 'Review team or organization leave requests and manage your own leave history.'
            : 'Apply for leave and track approval status.'
        }
        actions={
          <button type="button" onClick={() => setShowApply(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            Apply for Leave
          </button>
        }
      />

      <div className="mb-4 flex items-center gap-2">
        {['', 'Pending', 'Approved', 'Rejected'].map((st) => (
          <button
            key={st || 'all'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === st
                ? 'border-primary bg-primary text-white'
                : 'border-border bg-surface text-muted hover:text-ink'
            }`}
          >
            {st || 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No leave requests"
          description="There are no leave requests matching this filter."
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium uppercase text-muted">
              <tr>
                {canReview && <th className="px-4 py-3">Employee</th>}
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                {canReview && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {requests.map((req) => (
                <tr key={req._id} className="hover:bg-slate-50/70">
                  {canReview && (
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{req.employeeId?.fullName}</p>
                      <p className="text-xs text-muted">{req.departmentId?.name || '—'}</p>
                    </td>
                  )}
                  <td className="px-4 py-3 text-xs font-medium text-ink">{req.leaveType}</td>
                  <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                    {formatDate(req.startDate)} – {formatDate(req.endDate)}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink tabular-nums">{req.totalDays}</td>
                  <td className="px-4 py-3 text-xs text-muted max-w-xs">
                    <p>{req.reason}</p>
                    {req.reviewComment && (
                      <p className="mt-1 text-[11px] text-ink">
                        <strong>Note:</strong> {req.reviewComment}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={req.status} />
                  </td>
                  {canReview && (
                    <td className="px-4 py-3 text-right">
                      {req.status === 'Pending' && req.employeeId?._id !== user?._id ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewing(req);
                            setReviewComment('');
                          }}
                          className="btn-secondary px-3 py-1 text-xs"
                        >
                          Review
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {req.reviewedBy?.fullName || '—'}
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Apply Modal */}
      <Modal open={showApply} onClose={() => setShowApply(false)} title="Submit Leave Request">
        <form onSubmit={handleApply} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Leave Type</label>
            <select
              className="input-field"
              value={form.leaveType}
              onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
            >
              {LEAVE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Start Date</label>
              <input
                type="date"
                required
                className="input-field"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">End Date</label>
              <input
                type="date"
                required
                className="input-field"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Reason</label>
            <textarea
              rows={3}
              required
              className="input-field"
              placeholder="Briefly describe the reason for your leave..."
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowApply(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Submit Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Review Modal */}
      <Modal
        open={Boolean(reviewing)}
        onClose={() => setReviewing(null)}
        title="Review Leave Request"
      >
        {reviewing && (
          <div className="space-y-3 text-sm">
            <div className="rounded-md bg-slate-50 border border-border p-3 text-xs space-y-1">
              <p>
                <strong>Employee:</strong> {reviewing.employeeId?.fullName}
              </p>
              <p>
                <strong>Type:</strong> {reviewing.leaveType} ({reviewing.totalDays} day(s))
              </p>
              <p>
                <strong>Dates:</strong> {formatDate(reviewing.startDate)} – {formatDate(reviewing.endDate)}
              </p>
              <p>
                <strong>Reason:</strong> {reviewing.reason}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">
                Comment (optional for approval, recommended for rejection)
              </label>
              <textarea
                rows={3}
                className="input-field"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleReview('Rejected')}
                className="btn-danger"
              >
                <XCircle className="h-4 w-4" /> Reject
              </button>
              <button
                type="button"
                onClick={() => handleReview('Approved')}
                className="btn-primary"
              >
                <CheckCircle2 className="h-4 w-4" /> Approve
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
