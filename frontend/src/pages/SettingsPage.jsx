import React, { useState } from 'react';
import { api } from '../services/api';

export default function SettingsPage({ user, onLogout }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    if (newPassword.length < 6) {
      setFeedback({ type: 'error', text: 'Password must be at least 6 characters long.' });
      return;
    }

    setSaving(true);
    const res = await api.changePassword(currentPassword, newPassword);
    setSaving(false);

    if (res.status === 'success') {
      setFeedback({ type: 'success', text: res.message || 'Password updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } else {
      setFeedback({ type: 'error', text: res.message || 'Failed to update password.' });
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-[#222a38] border border-[#344054] rounded-2xl p-6 shadow-sm relative overflow-hidden">
        <div className="pt-1">
          <h1 className="text-2xl font-black text-slate-100 tracking-tight font-mono">
            Account Settings
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Manage your participant credentials and session preferences
          </p>
        </div>
      </div>

      {/* Account Info Card */}
      <div className="bg-[#222a38] border border-[#344054] rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-200 pb-2 border-b border-[#344054]">
          Account Details
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono text-xs">
          <div className="bg-[#151b24] border border-[#344054] rounded-xl p-4">
            <span className="text-[10px] uppercase text-slate-400 block">Username</span>
            <span className="text-sm font-bold text-slate-100 mt-1 block">{user?.username}</span>
          </div>
          <div className="bg-[#151b24] border border-[#344054] rounded-xl p-4">
            <span className="text-[10px] uppercase text-slate-400 block">Assigned Team</span>
            <span className="text-sm font-bold text-[#eab308] mt-1 block">{user?.team_name || 'Independent'}</span>
          </div>
          <div className="bg-[#151b24] border border-[#344054] rounded-xl p-4">
            <span className="text-[10px] uppercase text-slate-400 block">Role</span>
            <span className="text-sm font-bold text-[#10b981] uppercase mt-1 block">{user?.role}</span>
          </div>
        </div>
      </div>

      {/* Password Update Form */}
      <div className="bg-[#222a38] border border-[#344054] rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-200 pb-2 border-b border-[#344054]">
          Change Password
        </h2>

        {feedback && (
          <div className={`p-3 rounded-xl border text-xs font-mono ${
            feedback.type === 'success'
              ? 'bg-emerald-950/50 border-[#10b981]/50 text-[#10b981]'
              : 'bg-rose-950/50 border-rose-500/50 text-rose-300'
          }`}>
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4 font-mono text-xs">
          <div>
            <label className="block text-slate-300 font-medium mb-1.5">Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              placeholder="Enter current password"
              className="w-full bg-[#151b24] border border-[#344054] focus:border-[#10b981] rounded-xl px-4 py-2.5 text-slate-100 placeholder-slate-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 font-medium mb-1.5">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                placeholder="Minimum 6 characters"
                className="w-full bg-[#151b24] border border-[#344054] focus:border-[#10b981] rounded-xl px-4 py-2.5 text-slate-100 placeholder-slate-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1.5">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder="Re-enter new password"
                className="w-full bg-[#151b24] border border-[#344054] focus:border-[#10b981] rounded-xl px-4 py-2.5 text-slate-100 placeholder-slate-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2.5 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/40 text-rose-300 rounded-xl font-bold transition-colors"
            >
              Sign Out
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#006633] hover:bg-[#007a3d] text-white font-bold rounded-xl transition-colors disabled:opacity-50"
            >
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
