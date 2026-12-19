import React, { useEffect, useState } from 'react';
import { UserPlus, MailPlus, Search, Copy, Ban, RotateCcw, Pencil, XCircle } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner, Modal, PageHeader } from '../components/UI';
import { ROLE_LABELS, formatDate } from '../utils/format';

export default function EmployeeManagementPage() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [activeTab, setActiveTab] = useState('users');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [generatedInvite, setGeneratedInvite] = useState(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'employee',
    departmentId: '',
    managerId: '',
    jobTitle: '',
    phone: '',
  });

  const [inviteForm, setInviteForm] = useState({
    email: '',
    role: 'employee',
    departmentId: '',
    managerId: '',
    expiresInDays: 7,
  });

  const managers = users.filter((u) => u.role === 'manager' && u.isActive);

  const loadData = async () => {
    try {
      const [userRes, deptRes, invRes] = await Promise.all([
        api.get('/users', { params: { search, role: roleFilter, limit: 100 } }),
        api.get('/departments'),
        api.get('/invitations'),
      ]);
      setUsers(userRes.data.data.users || []);
      setDepartments(deptRes.data.data.departments || []);
      setInvitations(invRes.data.data.invitations || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, roleFilter]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', {
        ...form,
        departmentId: form.departmentId || null,
        managerId: form.managerId || null,
      });
      toast.success('Employee account created.');
      setShowCreateModal(false);
      setForm({
        fullName: '',
        email: '',
        password: '',
        role: 'employee',
        departmentId: '',
        managerId: '',
        jobTitle: '',
        phone: '',
      });
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/users/${editingUser._id}`, {
        fullName: editingUser.fullName,
        role: editingUser.role,
        departmentId: editingUser.departmentId || null,
        managerId: editingUser.managerId || null,
        jobTitle: editingUser.jobTitle || '',
        phone: editingUser.phone || '',
      });
      toast.success('Employee updated.');
      setEditingUser(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleToggleActive = async (target) => {
    try {
      const { data } = await api.patch(`/users/${target._id}/toggle-active`);
      toast.success(data.message);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCreateInvite = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/invitations', {
        ...inviteForm,
        departmentId: inviteForm.departmentId || null,
        managerId: inviteForm.managerId || null,
        expiresInDays: Number(inviteForm.expiresInDays),
      });
      setGeneratedInvite({
        email: inviteForm.email,
        token: data.data.invitationToken,
        link: `${window.location.origin}${data.data.registrationPath}`,
      });
      toast.success('Invitation created.');
      setInviteForm({ email: '', role: 'employee', departmentId: '', managerId: '', expiresInDays: 7 });
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRevokeInvite = async (id) => {
    try {
      await api.patch(`/invitations/${id}/revoke`);
      toast.success('Invitation revoked.');
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const copyText = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard.');
  };

  return (
    <div>
      <PageHeader
        title="Employee Management"
        subtitle="Create accounts, manage roles and departments, and issue authorized registration invitations."
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setGeneratedInvite(null);
                setShowInviteModal(true);
              }}
              className="btn-secondary"
            >
              <MailPlus className="h-4 w-4" />
              Invite User
            </button>
            <button type="button" onClick={() => setShowCreateModal(true)} className="btn-primary">
              <UserPlus className="h-4 w-4" />
              Add Employee
            </button>
          </>
        }
      />

      <div className="flex items-center gap-2 border-b border-border mb-4">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'users' ? 'border-primary text-ink' : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          Employees ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('invitations')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'invitations' ? 'border-primary text-ink' : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          Invitations ({invitations.length})
        </button>
      </div>

      {activeTab === 'users' && (
        <>
          <div className="card p-3 mb-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted absolute left-3 top-2.5" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder="Search by name, email, or job title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="input-field sm:w-48"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="">All roles</option>
              <option value="hr_admin">HR Administrator</option>
              <option value="manager">Manager</option>
              <option value="employee">Employee</option>
            </select>
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : (
            <div className="card overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-sm">
                <thead className="bg-slate-50 text-left text-xs font-medium uppercase text-muted">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Manager</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface">
                  {users.map((u) => (
                    <tr key={u._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{u.fullName}</p>
                        <p className="text-xs text-muted">{u.email}</p>
                        {u.jobTitle && <p className="text-xs text-slate-400">{u.jobTitle}</p>}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink">{ROLE_LABELS[u.role]}</td>
                      <td className="px-4 py-3 text-xs text-muted">{u.departmentId?.name || '—'}</td>
                      <td className="px-4 py-3 text-xs text-muted">{u.managerId?.fullName || '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`badge ${
                            u.isActive
                              ? 'bg-emerald-50 text-success ring-emerald-200'
                              : 'bg-red-50 text-error ring-red-200'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingUser({
                                ...u,
                                departmentId: u.departmentId?._id || '',
                                managerId: u.managerId?._id || '',
                              })
                            }
                            className="rounded p-1.5 text-muted hover:bg-slate-100 hover:text-ink"
                            title="Edit employee"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(u)}
                            className={`rounded p-1.5 hover:bg-slate-100 ${
                              u.isActive ? 'text-muted hover:text-error' : 'text-success'
                            }`}
                            title={u.isActive ? 'Deactivate account' : 'Reactivate account'}
                          >
                            {u.isActive ? <Ban className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted">
                        No employees match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === 'invitations' && (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Expires</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {invitations.map((inv) => {
                const status = inv.usedAt
                  ? 'Used'
                  : inv.revokedAt
                  ? 'Revoked'
                  : new Date(inv.expiresAt) < new Date()
                  ? 'Expired'
                  : 'Pending';
                return (
                  <tr key={inv._id}>
                    <td className="px-4 py-3 font-medium text-ink">{inv.email}</td>
                    <td className="px-4 py-3 text-xs">{ROLE_LABELS[inv.role]}</td>
                    <td className="px-4 py-3 text-xs text-muted">{inv.departmentId?.name || '—'}</td>
                    <td className="px-4 py-3 text-xs text-muted">{formatDate(inv.expiresAt)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`badge ${
                          status === 'Used'
                            ? 'bg-emerald-50 text-success ring-emerald-200'
                            : status === 'Pending'
                            ? 'bg-amber-50 text-warning ring-amber-200'
                            : 'bg-slate-100 text-muted ring-slate-200'
                        }`}
                      >
                        {status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleRevokeInvite(inv._id)}
                          className="inline-flex items-center gap-1 text-xs text-error hover:underline"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {invitations.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted">
                    No invitations created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Create User Modal */}
      <Modal open={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create Employee Account">
        <form onSubmit={handleCreateUser} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Full Name</label>
            <input
              required
              className="input-field"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Work Email</label>
            <input
              required
              type="email"
              className="input-field"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Temporary Password</label>
            <input
              required
              type="password"
              className="input-field"
              placeholder="Min 8 chars, upper, lower, number, symbol"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Role</label>
              <select
                className="input-field"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
                <option value="hr_admin">HR Administrator</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Department</label>
              <select
                className="input-field"
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              >
                <option value="">Unassigned</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Manager</label>
              <select
                className="input-field"
                value={form.managerId}
                onChange={(e) => setForm({ ...form, managerId: e.target.value })}
              >
                <option value="">None</option>
                {managers.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Job Title</label>
              <input
                className="input-field"
                value={form.jobTitle}
                onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCreateModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal open={Boolean(editingUser)} onClose={() => setEditingUser(null)} title="Edit Employee">
        {editingUser && (
          <form onSubmit={handleUpdateUser} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Full Name</label>
              <input
                required
                className="input-field"
                value={editingUser.fullName}
                onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Role</label>
                <select
                  className="input-field"
                  value={editingUser.role}
                  onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                >
                  <option value="employee">Employee</option>
                  <option value="manager">Manager</option>
                  <option value="hr_admin">HR Administrator</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Department</label>
                <select
                  className="input-field"
                  value={editingUser.departmentId}
                  onChange={(e) => setEditingUser({ ...editingUser, departmentId: e.target.value })}
                >
                  <option value="">Unassigned</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Manager</label>
                <select
                  className="input-field"
                  value={editingUser.managerId}
                  onChange={(e) => setEditingUser({ ...editingUser, managerId: e.target.value })}
                >
                  <option value="">None</option>
                  {managers.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Job Title</label>
                <input
                  className="input-field"
                  value={editingUser.jobTitle || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, jobTitle: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingUser(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Invite User Modal */}
      <Modal open={showInviteModal} onClose={() => setShowInviteModal(false)} title="Send Registration Invitation">
        {generatedInvite ? (
          <div className="space-y-3">
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-success">
              Invitation generated for <strong>{generatedInvite.email}</strong>. Share the link or token below.
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Registration Link</label>
              <div className="flex gap-2">
                <input readOnly className="input-field bg-slate-50 text-xs" value={generatedInvite.link} />
                <button
                  type="button"
                  onClick={() => copyText(generatedInvite.link)}
                  className="btn-secondary shrink-0 px-3"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Invitation Token</label>
              <div className="flex gap-2">
                <input readOnly className="input-field bg-slate-50 text-xs" value={generatedInvite.token} />
                <button
                  type="button"
                  onClick={() => copyText(generatedInvite.token)}
                  className="btn-secondary shrink-0 px-3"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button type="button" onClick={() => setShowInviteModal(false)} className="btn-primary">
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateInvite} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Invitee Email</label>
              <input
                required
                type="email"
                className="input-field"
                placeholder="new.hire@company.com"
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Role</label>
                <select
                  className="input-field"
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                >
                  <option value="employee">Employee</option>
                  <option value="manager">Manager</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Expires (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  className="input-field"
                  value={inviteForm.expiresInDays}
                  onChange={(e) => setInviteForm({ ...inviteForm, expiresInDays: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Department</label>
                <select
                  className="input-field"
                  value={inviteForm.departmentId}
                  onChange={(e) => setInviteForm({ ...inviteForm, departmentId: e.target.value })}
                >
                  <option value="">Unassigned</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Manager</label>
                <select
                  className="input-field"
                  value={inviteForm.managerId}
                  onChange={(e) => setInviteForm({ ...inviteForm, managerId: e.target.value })}
                >
                  <option value="">None</option>
                  {managers.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowInviteModal(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Generate Invitation
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
