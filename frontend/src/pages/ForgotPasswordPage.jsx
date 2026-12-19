import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Loader2, ArrowLeft } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [devResetToken, setDevResetToken] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setDevResetToken('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: email.trim() });
      setSuccess(data.message);
      if (data.data?.devResetToken) {
        setDevResetToken(data.data.devResetToken);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg px-4 py-12">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white">
            <Briefcase className="h-5 w-5" />
          </span>
          <h1 className="mt-3 text-xl font-semibold text-ink">Forgot your password?</h1>
          <p className="mt-1 text-sm text-muted text-center">
            Enter your work email and we will generate a password reset token.
          </p>
        </div>

        <div className="card p-6">
          {error && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-error">
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-success">
              {success}
              {devResetToken && (
                <div className="mt-2 border-t border-emerald-200 pt-2 text-xs text-ink">
                  <p className="font-medium">Development reset link:</p>
                  <Link
                    to={`/reset-password?token=${devResetToken}`}
                    className="mt-1 inline-block text-primary underline break-all"
                  >
                    Continue to reset password
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-ink mb-1">
                Work Email
              </label>
              <input
                id="email"
                type="email"
                required
                className="input-field"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{submitting ? 'Sending...' : 'Request reset link'}</span>
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
