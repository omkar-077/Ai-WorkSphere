import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Users,
  User,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ROLE_HOME, ROLE_LABELS } from '../utils/format';

const ROLE_OPTIONS = [
  { value: 'employee', label: 'Employee', icon: User, desc: 'Tasks, leaves & AI assistant' },
  { value: 'manager', label: 'Manager', icon: Users, desc: 'Team tasks, reviews & docs' },
  { value: 'hr_admin', label: 'HR Admin', icon: ShieldCheck, desc: 'Org-wide management' },
];

function getPasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const labels = ['Weak', 'Fair', 'Good', 'Strong'];
  return { score, label: password ? labels[Math.max(0, score - 1)] : '' };
}

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { register } = useAuth();

  const initialToken = searchParams.get('token') || '';
  const [useInvite, setUseInvite] = useState(Boolean(initialToken));

  const [role, setRole] = useState('employee');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [phone, setPhone] = useState('');

  const [departments, setDepartments] = useState([]);
  const [deptMode, setDeptMode] = useState('select'); // 'select' | 'create'
  const [departmentId, setDepartmentId] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [departmentCode, setDepartmentCode] = useState('');

  const [invitationToken, setInvitationToken] = useState(initialToken);
  const [inviteInfo, setInviteInfo] = useState(null);
  const [inviteError, setInviteError] = useState('');
  const [checkingInvite, setCheckingInvite] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const strength = getPasswordStrength(password);

  useEffect(() => {
    api
      .get('/departments/public')
      .then((res) => {
        const list = res.data.data.departments || [];
        setDepartments(list);
        if (list.length === 0) setDeptMode('create');
      })
      .catch(() => {
        setDepartments([]);
      });
  }, []);

  useEffect(() => {
    if (initialToken) {
      verifyToken(initialToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verifyToken = async (tokenToCheck) => {
    const trimmed = tokenToCheck.trim();
    if (!trimmed) return;
    setCheckingInvite(true);
    setInviteError('');
    setInviteInfo(null);
    try {
      const { data } = await api.get(`/invitations/validate/${encodeURIComponent(trimmed)}`);
      setInviteInfo(data.data.invitation);
      setEmail(data.data.invitation.email);
      setRole(data.data.invitation.role);
    } catch (err) {
      setInviteError(getErrorMessage(err, 'Invalid or expired invitation token.'));
    } finally {
      setCheckingInvite(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (strength.score < 4) {
      setError('Password must be 8+ chars with uppercase, lowercase, number, and special character.');
      return;
    }
    if (useInvite && !invitationToken.trim()) {
      setError('Enter your invitation token or switch off invitation mode.');
      return;
    }

    const payload = {
      fullName: fullName.trim(),
      email: email.trim(),
      password,
      jobTitle: jobTitle.trim(),
      phone: phone.trim(),
    };

    if (useInvite && invitationToken.trim()) {
      payload.invitationToken = invitationToken.trim();
    } else {
      payload.role = role;
      if (deptMode === 'create' && departmentName.trim()) {
        payload.departmentName = departmentName.trim();
        if (departmentCode.trim()) payload.departmentCode = departmentCode.trim().toUpperCase();
      } else if (deptMode === 'select' && departmentId) {
        payload.departmentId = departmentId;
      }
    }

    setSubmitting(true);
    try {
      const user = await register(payload);
      navigate(ROLE_HOME[user.role] || '/employee/dashboard', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="flex flex-col items-center mb-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white">
            <Briefcase className="h-5 w-5" />
          </span>
          <h1 className="mt-3 text-xl font-semibold text-ink">Create your WorkSphere AI account</h1>
          <p className="mt-1 text-sm text-muted text-center">
            Register as an Employee, Manager, or HR Administrator.
          </p>
        </div>

        <div className="card p-6">
          {error && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-error">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
            <span className="text-xs font-medium text-muted">Registration Mode</span>
            <button
              type="button"
              onClick={() => {
                setUseInvite((prev) => !prev);
                setInviteInfo(null);
                setInviteError('');
              }}
              className="text-xs font-medium text-primary hover:underline"
            >
              {useInvite ? 'Register directly without token' : 'Have an invitation token?'}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {useInvite ? (
              <div>
                <label htmlFor="invitationToken" className="block text-xs font-medium text-ink mb-1">
                  Invitation Token
                </label>
                <div className="flex gap-2">
                  <input
                    id="invitationToken"
                    type="text"
                    required
                    className="input-field"
                    placeholder="Paste your HR invitation token"
                    value={invitationToken}
                    onChange={(e) => {
                      setInvitationToken(e.target.value);
                      setInviteInfo(null);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => verifyToken(invitationToken)}
                    disabled={checkingInvite || !invitationToken.trim()}
                    className="btn-secondary shrink-0 px-3"
                  >
                    {checkingInvite ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify'}
                  </button>
                </div>
                {inviteInfo && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Valid invite for <strong>{ROLE_LABELS[inviteInfo.role]}</strong>
                    {inviteInfo.department ? ` · ${inviteInfo.department.name}` : ''}
                  </p>
                )}
                {inviteError && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-error">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {inviteError}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">Account Role</label>
                <div className="grid grid-cols-3 gap-2">
                  {ROLE_OPTIONS.map(({ value, label, icon: Icon, desc }) => {
                    const active = role === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRole(value)}
                        className={`rounded-md border p-2.5 text-left transition-colors ${
                          active
                            ? 'border-primary bg-slate-100 text-ink'
                            : 'border-border bg-surface text-muted hover:bg-slate-50'
                        }`}
                      >
                        <Icon className={`h-4 w-4 mb-1 ${active ? 'text-primary' : 'text-muted'}`} />
                        <p className="text-xs font-semibold text-ink">{label}</p>
                        <p className="text-[10px] text-muted leading-tight mt-0.5">{desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="fullName" className="block text-xs font-medium text-ink mb-1">
                  Full Name
                </label>
                <input
                  id="fullName"
                  type="text"
                  required
                  className="input-field"
                  placeholder="Jane Doe"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-xs font-medium text-ink mb-1">
                  Work Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  readOnly={useInvite && Boolean(inviteInfo)}
                  className={`input-field ${useInvite && inviteInfo ? 'bg-slate-50 text-muted' : ''}`}
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="jobTitle" className="block text-xs font-medium text-ink mb-1">
                  Job Title <span className="text-muted font-normal">(optional)</span>
                </label>
                <input
                  id="jobTitle"
                  type="text"
                  className="input-field"
                  placeholder="e.g., Software Engineer"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="phone" className="block text-xs font-medium text-ink mb-1">
                  Phone <span className="text-muted font-normal">(optional)</span>
                </label>
                <input
                  id="phone"
                  type="text"
                  className="input-field"
                  placeholder="+1 555 0100"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            {!useInvite && (
              <div className="rounded-md border border-border bg-slate-50/50 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-ink">
                    Department <span className="text-muted font-normal">(optional)</span>
                  </label>
                  {departments.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDeptMode((m) => (m === 'select' ? 'create' : 'select'))}
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      {deptMode === 'select' ? '+ Create new department' : 'Select existing'}
                    </button>
                  )}
                </div>

                {deptMode === 'select' && departments.length > 0 ? (
                  <select
                    className="input-field"
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                  >
                    <option value="">No department yet</option>
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      className="input-field col-span-2"
                      placeholder="New department name (e.g., Engineering)"
                      value={departmentName}
                      onChange={(e) => setDepartmentName(e.target.value)}
                    />
                    <input
                      className="input-field uppercase"
                      placeholder="Code (ENG)"
                      value={departmentCode}
                      onChange={(e) => setDepartmentCode(e.target.value.toUpperCase())}
                    />
                  </div>
                )}
              </div>
            )}

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-ink mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  className="input-field pr-10"
                  placeholder="Min 8 chars, upper, lower, number, symbol"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {password && (
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex-1 grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1 rounded-full ${
                          strength.score >= step
                            ? strength.score === 4
                              ? 'bg-success'
                              : strength.score >= 2
                              ? 'bg-warning'
                              : 'bg-error'
                            : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-muted">{strength.label}</span>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-xs font-medium text-ink mb-1">
                Confirm Password
              </label>
              <input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                required
                className="input-field"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{submitting ? 'Creating account...' : 'Create account'}</span>
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
