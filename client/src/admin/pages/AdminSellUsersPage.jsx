import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { apiService } from '../../services/apiService';
import { RefreshCw, ShieldCheck, Ban, CheckCircle2, Loader2 } from 'lucide-react';

export const AdminSellUsersPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast } = useApp();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [tab, setTab] = useState('ACTIVE');

  const loadSellUsers = async () => {
    setLoading(true);
    const res = await apiService.adminGetSellUsers();
    if (res.success) setUsers(res.users || []);
    setLoading(false);
  };

  useEffect(() => {
    loadSellUsers();
  }, []);

  const handleToggle = async (user, allow) => {
    setBusyId(user.id);
    const res = allow ? await apiService.adminAllowUserSell(user.id) : await apiService.adminDisableUserSell(user.id);
    setBusyId('');
    if (res.success) {
      showToast(res.message, 'success');
      loadSellUsers();
    } else {
      showToast(res.message || 'Action failed', 'error');
    }
  };

  const filtered = users.filter((u) => (tab === 'ACTIVE' ? u.sellAllowed !== false : u.sellAllowed === false));
  const cardStyle = isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-xs';

  return (
    <div className="space-y-5">
      <AdminTabBar group="users" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black tracking-tight">Active Sell Users Control</h2>
          <p className="text-xs text-slate-400">Enable or force-disable user Cash Out / Token Sell access</p>
        </div>

        <div className="flex gap-1.5">
          <button
            onClick={() => setTab('ACTIVE')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black border ${
              tab === 'ACTIVE' ? 'bg-emerald-600 text-white border-emerald-600' : isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            Sell Enabled ({users.filter(u => u.sellAllowed !== false).length})
          </button>
          <button
            onClick={() => setTab('BLOCKED')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black border ${
              tab === 'BLOCKED' ? 'bg-rose-600 text-white border-rose-600' : isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            Admin Blocked ({users.filter(u => u.sellAllowed === false).length})
          </button>
        </div>
      </div>

      <div className={`rounded-2xl border overflow-hidden ${cardStyle}`}>
        {loading ? (
          <div className="p-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">No users in this list.</div>
        ) : (
          <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
            {filtered.map((u) => (
              <div key={u.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black">{u.fullName}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-500/15 text-slate-400">{u.uid || u.id}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {u.email} • Balance: <strong className="text-emerald-500">₹{Number(u.inrBalance || 0).toLocaleString('en-IN')}</strong>
                  </p>
                </div>

                {u.sellAllowed === false ? (
                  <button
                    disabled={busyId === u.id}
                    onClick={() => handleToggle(u, true)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Allow Sell</span>
                  </button>
                ) : (
                  <button
                    disabled={busyId === u.id}
                    onClick={() => handleToggle(u, false)}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Disable Sell</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

