import React, { useEffect, useState } from 'react';
import { FileText, Upload, Download, Trash2, RefreshCw, Search } from 'lucide-react';
import api, { downloadAuthorizedFile, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
  ScopeBadge,
  StatusBadge,
} from '../components/UI';
import { DOCUMENT_CATEGORIES, formatDate, formatFileSize } from '../utils/format';

export default function DocumentManagementPage() {
  const { user } = useAuth();
  const toast = useToast();
  const canUpload = user?.role === 'hr_admin' || user?.role === 'manager';

  const [documents, setDocuments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reprocessingId, setReprocessingId] = useState(null);
  const [file, setFile] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Company Policy',
    accessScope: user?.role === 'manager' ? 'department' : 'organization',
    departmentId: user?.departmentId?._id || '',
  });

  const loadDocs = async () => {
    try {
      const { data } = await api.get('/documents', {
        params: { search, category: categoryFilter, limit: 100 },
      });
      setDocuments(data.data.documents || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, categoryFilter]);

  useEffect(() => {
    if (canUpload) {
      api.get('/departments').then((res) => setDepartments(res.data.data.departments || [])).catch(() => {});
    }
  }, [canUpload]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      toast.error('Please select a PDF, DOCX, or TXT file.');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('category', form.category);
      fd.append('accessScope', form.accessScope);
      if (form.accessScope === 'department' && form.departmentId) {
        fd.append('departmentId', form.departmentId);
      }

      const { data } = await api.post('/documents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(data.message);
      setShowUpload(false);
      setFile(null);
      setForm({
        title: '',
        description: '',
        category: 'Company Policy',
        accessScope: user?.role === 'manager' ? 'department' : 'organization',
        departmentId: user?.departmentId?._id || '',
      });
      loadDocs();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleReprocess = async (doc) => {
    setReprocessingId(doc._id);
    try {
      const { data } = await api.post(`/documents/${doc._id}/reprocess`);
      if (data.data.document.processingStatus === 'indexed') {
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
      loadDocs();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setReprocessingId(null);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete "${doc.title}" and remove its AI embeddings?`)) return;
    try {
      await api.delete(`/documents/${doc._id}`);
      toast.success('Document deleted.');
      loadDocs();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const canModifyDoc = (doc) => {
    if (user?.role === 'hr_admin') return true;
    if (user?.role === 'manager') {
      return (
        doc.accessScope === 'department' &&
        user?.departmentId?._id &&
        doc.departmentId?._id === user.departmentId._id
      );
    }
    return false;
  };

  return (
    <div>
      <PageHeader
        title="Knowledge Base & Documents"
        subtitle="Authorized policies, SOPs, and department documents indexed for the AI Assistant."
        actions={
          canUpload && (
            <button type="button" onClick={() => setShowUpload(true)} className="btn-primary">
              <Upload className="h-4 w-4" />
              Upload Document
            </button>
          )
        }
      />

      <div className="card p-3 mb-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-muted absolute left-3 top-2.5" />
          <input
            className="input-field pl-9"
            placeholder="Search documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field sm:w-52"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="">All categories</option>
          {DOCUMENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No authorized documents available"
          description={
            canUpload
              ? 'Upload PDF, DOCX, or TXT files so employees can query them using the AI Assistant.'
              : 'Your organization has not shared any documents with your role or department yet.'
          }
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Document</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Access Scope</th>
                <th className="px-4 py-3">AI Index</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {documents.map((doc) => (
                <tr key={doc._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{doc.title}</p>
                    <p className="text-xs text-muted">
                      {doc.originalFileName} · {doc.fileType.toUpperCase()} · {formatFileSize(doc.fileSize)}
                    </p>
                    {doc.processingError && (
                      <p className="mt-1 text-[11px] text-error max-w-md">{doc.processingError}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">{doc.category}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1 items-start">
                      <ScopeBadge scope={doc.accessScope} />
                      {doc.departmentId?.name && (
                        <span className="text-[11px] text-muted">{doc.departmentId.name}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge status={doc.processingStatus} />
                      <span className="text-[11px] text-muted">{doc.chunkCount || 0} chunks</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                    {formatDate(doc.updatedAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => downloadAuthorizedFile(`/documents/${doc._id}/download`, doc.originalFileName)}
                        className="rounded p-1.5 text-muted hover:bg-slate-100 hover:text-ink"
                        title="Download"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      {canModifyDoc(doc) && (
                        <>
                          <button
                            type="button"
                            disabled={reprocessingId === doc._id}
                            onClick={() => handleReprocess(doc)}
                            className="rounded p-1.5 text-muted hover:bg-slate-100 hover:text-ink disabled:opacity-50"
                            title="Reprocess AI embeddings"
                          >
                            <RefreshCw
                              className={`h-4 w-4 ${reprocessingId === doc._id ? 'animate-spin' : ''}`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(doc)}
                            className="rounded p-1.5 text-muted hover:bg-slate-100 hover:text-error"
                            title="Delete document"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showUpload} onClose={() => setShowUpload(false)} title="Upload Knowledge Document">
        <form onSubmit={handleUpload} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Document Title</label>
            <input
              required
              className="input-field"
              placeholder="e.g., Employee Leave & Attendance Policy 2026"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Description</label>
            <textarea
              rows={2}
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Category</label>
              <select
                className="input-field"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {DOCUMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Access Scope</label>
              <select
                className="input-field"
                value={form.accessScope}
                disabled={user?.role === 'manager'}
                onChange={(e) => setForm({ ...form, accessScope: e.target.value })}
              >
                {user?.role === 'hr_admin' && <option value="organization">Organization (All Staff)</option>}
                <option value="department">Department Only</option>
                {user?.role === 'hr_admin' && (
                  <option value="confidential_hr">Confidential HR (HR Only)</option>
                )}
              </select>
            </div>
          </div>

          {form.accessScope === 'department' && user?.role === 'hr_admin' && (
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Department</label>
              <select
                required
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
            <label className="block text-xs font-medium text-ink mb-1">File (PDF, DOCX, or TXT · max 15 MB)</label>
            <input
              type="file"
              required
              accept=".pdf,.docx,.txt"
              className="input-field text-xs"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowUpload(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={uploading} className="btn-primary">
              {uploading ? 'Uploading & Indexing...' : 'Upload & Index'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
