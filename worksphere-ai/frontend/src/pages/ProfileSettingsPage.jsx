import React, { useState } from 'react';
import { Loader2, Save, KeyRound } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/UI';
import { ROLE_LABELS } from '../utils/format';

export default function ProfileSettingsPage() {
  const { user, setUser } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    jobTitle: user?.jobTitle || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await api.patch('/users/profile', profile);
      setUser(data.data.user);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Profile & Settings"
        subtitle="Manage your personal information and account security."
      />

      <div className="space-y-6">
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-ink mb-4">Personal Details</h2>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Full Name</label>
                <input
                  required
                  className="input-field"
                  value={profile.fullName}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Work Email</label>
                <input readOnly className="input-field bg-slate-50 text-muted" value={user?.email || ''} />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Role</label>
                <input
                  readOnly
                  className="input-field bg-slate-50 text-muted"
                  value={ROLE_LABELS[user?.role] || ''}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Department</label>
                <input
                  readOnly
                  className="input-field bg-slate-50 text-muted"
                  value={user?.departmentId?.name || 'Unassigned'}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Job Title</label>
                <input
                  className="input-field"
                  value={profile.jobTitle}
                  onChange={(e) => setProfile({ ...profile, jobTitle: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Phone</label>
                <input
                  className="input-field"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Bio</label>
              <textarea
                rows={3}
                className="input-field"
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={savingProfile} className="btn-primary">
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Profile
              </button>
            </div>
          </form>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-semibold text-ink mb-4 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-muted" /> Change Password
          </h2>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Current Password</label>
              <input
                type="password"
                required
                className="input-field max-w-md"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">New Password</label>
                <input
                  type="password"
                  required
                  className="input-field"
                  placeholder="Min 8 chars, upper, lower, number, symbol"
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Confirm New Password</label>
                <input
                  type="password"
                  required
                  className="input-field"
                  value={passwords.confirmPassword}
                  onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={savingPassword} className="btn-secondary">
                {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                Update Password
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
