import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Briefcase, Eye, EyeOff, Loader2, CheckCircle2 } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', { token: token.trim(), password });
      setDone(true);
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
          <h1 className="mt-3 text-xl font-semibold text-ink">Reset your password</h1>
          <p className="mt-1 text-sm text-muted">Choose a strong new password for your account.</p>
        </div>

        <div className="card p-6">
          {done ? (
            <div className="text-center py-4 space-y-3">
              <CheckCircle2 className="h-8 w-8 text-success mx-auto" />
              <p className="text-sm font-medium text-ink">Your password has been updated.</p>
              <Link to="/login" className="btn-primary w-full">
                Sign in with new password
              </Link>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-error">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="token" className="block text-xs font-medium text-ink mb-1">
                    Reset Token
                  </label>
                  <input
                    id="token"
                    type="text"
                    required
                    className="input-field"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Paste your reset token"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-medium text-ink mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      className="input-field pr-10"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 chars, upper, lower, number, symbol"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirmPassword" className="block text-xs font-medium text-ink mb-1">
                    Confirm New Password
                  </label>
                  <input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    required
                    className="input-field"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                  />
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full">
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{submitting ? 'Updating...' : 'Reset password'}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
