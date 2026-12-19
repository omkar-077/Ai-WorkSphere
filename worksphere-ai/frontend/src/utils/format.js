export const ROLE_LABELS = {
  hr_admin: 'HR Administrator',
  manager: 'Manager',
  employee: 'Employee',
};

export const ROLE_HOME = {
  hr_admin: '/hr/dashboard',
  manager: '/manager/dashboard',
  employee: '/employee/dashboard',
};

export const TASK_STATUS_LIST = [
  'To Do',
  'In Progress',
  'Under Review',
  'Completed',
  'Revision Requested',
];

export const TASK_PRIORITY_LIST = ['Low', 'Medium', 'High', 'Critical'];

export const DOCUMENT_CATEGORIES = [
  'Company Policy',
  'HR Guidelines',
  'SOP',
  'Technical Docs',
  'Project Docs',
  'Handbook',
  'Other',
];

export const LEAVE_TYPES = ['Annual', 'Sick', 'Casual', 'Unpaid', 'Other'];

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';
}

export function isOverdue(deadline, status) {
  if (!deadline || status === 'Completed') return false;
  return new Date(deadline) < new Date();
}

export function getStatusBadgeClass(status) {
  switch (status) {
    case 'Completed':
    case 'Approved':
    case 'approved':
    case 'indexed':
      return 'bg-emerald-50 text-success ring-emerald-200';
    case 'In Progress':
    case 'Under Review':
    case 'processing':
    case 'pending':
    case 'Pending':
      return 'bg-amber-50 text-warning ring-amber-200';
    case 'Revision Requested':
    case 'revision_requested':
    case 'Rejected':
    case 'rejected':
    case 'failed':
      return 'bg-red-50 text-error ring-red-200';
    default:
      return 'bg-slate-100 text-primary ring-slate-200';
  }
}

export function getPriorityBadgeClass(priority) {
  switch (priority) {
    case 'Critical':
      return 'bg-red-50 text-error ring-red-200';
    case 'High':
      return 'bg-amber-50 text-warning ring-amber-200';
    case 'Medium':
      return 'bg-slate-100 text-primary ring-slate-200';
    default:
      return 'bg-slate-50 text-muted ring-slate-200';
  }
}

export function getScopeLabel(scope) {
  switch (scope) {
    case 'organization':
      return 'Organization';
    case 'department':
      return 'Department';
    case 'confidential_hr':
      return 'Confidential HR';
    default:
      return scope || 'General';
  }
}
