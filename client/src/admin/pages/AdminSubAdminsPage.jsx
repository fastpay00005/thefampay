import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { apiService } from '../../services/apiService';
import { Shield, UserPlus, Loader2, Trash2, KeyRound } from 'lucide-react';

const PERM_OPTIONS = [
  { key: 'UPI_TOOLS', label: 'UPI & Tools' },
  { key: 'DEPOSIT', label: 'Deposits' },
  { key: 'WITHDRAWAL', label: 'Withdrawals & Sell' },
  { key: 'USERS', label: 'Users' },
  { key: 'CHANNELS', label: 'Payment Channels' },
  { key: 'TASKS', label: 'Tasks' },
  { key: 'TRANSACTIONS', label: 'Transactions' },
  { key: 'SELL_ACCESS', label: 'Sell Access' },
  { key: 'REWARDS', label: 'Rewards & Spin' },
  { key: 'SUPPORT', label: 'Broadcasts & Support' },
  { key: 'MARKETING', label: 'Banners & Marketing' },
  { key: 'SETTINGS', label: 'Settings & Security' },
];

export const AdminSubAdminsPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast } = useApp();
  const [subAdmins, setSubAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');
  const [resettingPw, setResettingPw] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    permissions: ['UPI_TOOLS', 'DEPOSIT', 'WITHDRAWAL'],
  });

  const loadData = async () => {
    setLoading(true);
    const res = await apiService.adminGetSubAdmins();
    if (res.success) setSubAdmins(res.subAdmins || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const togglePerm = (perm) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(perm)
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm],
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    const res = await apiService.adminCreateSubAdmin(form);
    setCreating(false);
    if (res.success) {
      showToast('Sub-Admin created!', 'success');
      setForm({ fullName: '', email: '', password: '', permissions: ['DEPOSIT', 'WITHDRAWAL'] });
      loadData();
    } else {
      showToast(res.message || 'Failed to create Sub-Admin', 'error');
    }
  };

  const handleToggleExistingPerm = async (sa, perm) => {
    const cur = Array.isArray(sa.permissions) ? sa.permissions : [];
    const next = cur.includes(perm) ? cur.filter((p) => p !== perm) : [...cur, perm];
    const res = await apiService.adminUpdateSubAdmin(sa.id, { permissions: next });
    if (res.success) {
      showToast('Permissions updated!', 'success');
      loadData();
    } else {
      showToast(res.message || 'Failed', 'error');
    }
  };

  const handleDeactivate = async (sa) => {
    const res = await apiService.adminDeleteSubAdmin(sa.id);
    if (res.success) {
      showToast('Sub-Admin deactivated', 'info');
      loadData();
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget || resetPasswordInput.length < 6) {
      showToast('Password must be at least 6 characters', 'error');
      return;
    }
    setResettingPw(true);
    const res = await apiService.adminResetSubAdminPassword(resetTarget.id, resetPasswordInput);
    setResettingPw(false);
    if (res?.success) {
      showToast(res.message || 'Sub-Admin password reset!', 'success');
      setResetTarget(null);
      setResetPasswordInput('');
    } else {
      showToast(res?.message || 'Failed to reset password', 'error');
    }
  };

  const cardStyle = isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-xs';
  const inputStyle = isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900';

  return (
    <div className="space-y-6 max-w-4xl">
      <AdminTabBar group="users" />
      <div>
        <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-500" />
          <span>Sub-Admins &amp; RBAC Permissions</span>
        </h2>
        <p className="text-xs text-slate-400">Create role-scoped sub-admins and control exact panel access (UPI &amp; Tools, Deposits, Withdrawals, Channels, Settings, etc.)</p>
      </div>

      <form onSubmit={handleCreate} className={`p-5 rounded-2xl border space-y-4 ${cardStyle}`}>
        <h3 className="text-xs font-black uppercase tracking-wider text-blue-500 flex items-center gap-1.5">
          <UserPlus className="w-4 h-4" /> Create Sub-Admin
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className={`px-3 py-2.5 rounded-xl border text-xs ${inputStyle}`}
          />
          <input
            type="email"
            required
            placeholder="Sub-Admin Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className={`px-3 py-2.5 rounded-xl border text-xs ${inputStyle}`}
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Password (min 6 chars)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className={`px-3 py-2.5 rounded-xl border text-xs ${inputStyle}`}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400">Allowed Panel Access:</span>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  permissions: prev.permissions.length === PERM_OPTIONS.length ? [] : PERM_OPTIONS.map((p) => p.key),
                }))
              }
              className="text-[11px] font-black text-blue-500 hover:underline"
            >
              {form.permissions.length === PERM_OPTIONS.length ? 'Clear All' : 'Allow Full Panel'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {PERM_OPTIONS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => togglePerm(p.key)}
                className={`px-3 py-1.5 rounded-xl border text-[11px] font-black transition-all ${
                  form.permissions.includes(p.key)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs flex items-center gap-2"
        >
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
          <span>Create Sub-Admin</span>
        </button>
      </form>

      <div className={`rounded-2xl border overflow-hidden ${cardStyle}`}>
        <div className="px-4 py-3 border-b border-slate-200/60 dark:border-slate-800 font-black text-xs">
          Configured Sub-Admins ({subAdmins.length})
        </div>
        {loading ? (
          <div className="p-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-blue-500" /></div>
        ) : subAdmins.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No sub-admins created yet.</div>
        ) : (
          <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
            {subAdmins.map((sa) => (
              <div key={sa.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black">{sa.fullName}</span>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                      sa.status === 'blocked' ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-500'
                    }`}>
                      {sa.status === 'blocked' ? 'DEACTIVATED' : 'ACTIVE'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{sa.email} • Assigned Users: {sa.assignedCount || 0}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {PERM_OPTIONS.map((p) => {
                      const has = (sa.permissions || []).includes(p.key);
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => handleToggleExistingPerm(sa, p.key)}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                            has ? 'bg-blue-600 text-white border-blue-600' : isDark ? 'bg-slate-900 border-slate-700 text-slate-500' : 'bg-slate-100 border-slate-200 text-slate-500'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget(sa);
                      setResetPasswordInput('');
                    }}
                    className="px-3 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-600 text-blue-500 hover:text-white text-xs font-black flex items-center gap-1 transition-all"
                  >
                    <KeyRound className="w-3.5 h-3.5" /> Reset Password
                  </button>
                  {sa.status !== 'blocked' && (
                    <button
                      type="button"
                      onClick={() => handleDeactivate(sa)}
                      className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-500 hover:text-white text-xs font-black flex items-center gap-1 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Deactivate
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reset Sub-Admin Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setResetTarget(null)}>
          <form
            onSubmit={handleResetPassword}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl border p-6 shadow-2xl space-y-4 ${cardStyle}`}
          >
            <h3 className="text-sm font-black flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-500" />
              <span>Reset Password — {resetTarget.fullName}</span>
            </h3>
            <input
              type="password"
              required
              minLength={6}
              placeholder="New password (min 6 chars)"
              value={resetPasswordInput}
              onChange={(e) => setResetPasswordInput(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputStyle}`}
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className={`flex-1 py-2.5 rounded-xl border text-xs font-bold ${isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resettingPw}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black"
              >
                {resettingPw ? 'Updating...' : 'Save Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

