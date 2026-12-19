import React from 'react';
import { X, Loader2 } from 'lucide-react';
import { getPriorityBadgeClass, getScopeLabel, getStatusBadgeClass } from '../utils/format';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-xl font-semibold text-ink tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, helper, icon: Icon, tone = 'default' }) {
  const valueTone =
    tone === 'success'
      ? 'text-success'
      : tone === 'warning'
      ? 'text-warning'
      : tone === 'error'
      ? 'text-error'
      : 'text-ink';

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
          <p className={`mt-1.5 text-2xl font-semibold tabular-nums ${valueTone}`}>{value ?? 0}</p>
          {helper && <p className="mt-1 text-xs text-muted">{helper}</p>}
        </div>
        {Icon && (
          <div className="rounded-md border border-border bg-slate-50 p-2 text-primary">
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge ${getStatusBadgeClass(status)}`}>{status?.replace('_', ' ')}</span>;
}

export function PriorityBadge({ priority }) {
  return <span className={`badge ${getPriorityBadgeClass(priority)}`}>{priority}</span>;
}

export function ScopeBadge({ scope }) {
  const cls =
    scope === 'confidential_hr'
      ? 'bg-red-50 text-error ring-red-200'
      : scope === 'department'
      ? 'bg-slate-100 text-primary ring-slate-200'
      : 'bg-emerald-50 text-success ring-emerald-200';
  return <span className={`badge ${cls}`}>{getScopeLabel(scope)}</span>;
}

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card px-6 py-12 text-center">
      {Icon && (
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-border bg-slate-50 text-muted">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 text-sm text-muted max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className={`card w-full ${maxWidth} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted hover:bg-slate-100 hover:text-ink"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
