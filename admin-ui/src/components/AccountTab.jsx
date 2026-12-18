import React, { useState } from 'react';
import { Lock, Save } from 'lucide-react';
import { api } from '../api.js';

export default function AccountTab({ user, onUpdated, notify }) {
  const [newUsername, setNewUsername] = useState(user?.username || 'admin');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.changePassword({
        newUsername,
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      await onUpdated();
      notify(`Account updated (${res.username})!`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-lg bg-slate-900/75 border border-slate-800 rounded-2xl p-6 space-y-4"
    >
      <div className="flex items-center gap-2.5">
        <Lock className="w-5 h-5 text-emerald-400" />
        <h3 className="font-bold text-white">Admin Credentials</h3>
      </div>
      <p className="text-xs text-slate-400">
        Always change the default password before exposing your server publicly.
      </p>

      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">Admin Username</label>
        <input
          type="text"
          value={newUsername}
          onChange={(e) => setNewUsername(e.target.value)}
          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">Current Password</label>
        <input
          type="password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
          New Password (min 8 chars)
        </label>
        <input
          type="password"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-60"
      >
        <Save className="w-4 h-4" />
        {saving ? 'Updating...' : 'Update Password'}
      </button>
    </form>
  );
}
