import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { apiService } from '../../services/apiService';
import { RefreshCw, Search, Copy, Loader2, Zap, IndianRupee, Ban } from 'lucide-react';

export const AdminSellUsersPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast } = useApp();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [minBalanceFilter, setMinBalanceFilter] = useState('');

  const loadSellUsers = async () => {
    setLoading(true);
    try {
      const res = await apiService.adminGetSellUsers();
      if (res?.success) setUsers(res.users || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSellUsers();
  }, []);

  const activeSellUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minBal = minBalanceFilter !== '' ? Number(minBalanceFilter) : null;

    return users
      .filter((u) => Boolean(u.autoSellEnabled))
      .filter((u) => {
        if (minBal !== null && !isNaN(minBal) && Number(u.inrBalance || 0) < minBal) {
          return false;
        }
        if (!q) return true;
        const hay = [
          u.uid,
          u.id,
          u.fullName,
          u.email,
          String(u.inrBalance ?? ''),
          ...(u.upiIds || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => Number(b.inrBalance || 0) - Number(a.inrBalance || 0));
  }, [users, searchQuery, minBalanceFilter]);

  const cardStyle = isDark
    ? 'bg-[#0D1527] border-slate-800 text-white'
    : 'bg-white border-slate-200 text-slate-800 shadow-xs';

  const inputStyle = isDark
    ? 'bg-slate-900 border-slate-800 text-white placeholder-slate-500 focus:border-blue-500'
    : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-500';

  const copyText = (val, label) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    showToast(`${label} copied!`, 'info');
  };

  const handleDisableSell = async (user) => {
    setBusyId(user.id);
    try {
      const res = await apiService.adminDisableUserSell(user.id);
      if (res?.success) {
        showToast(res.message || 'User sell access disabled!', 'success');
        await loadSellUsers();
      } else {
        showToast(res?.message || 'Failed to disable sell', 'error');
      }
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      <AdminTabBar group="users" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
            <Zap className="w-5 h-5 text-emerald-500" />
            <span>Active For Sell Users ({activeSellUsers.length})</span>
          </h2>
          <p className="text-xs text-slate-400">
            Users who currently have their Auto Selling switch turned ON
          </p>
        </div>

        <button
          type="button"
          onClick={loadSellUsers}
          className={`px-3.5 py-2 rounded-xl border text-xs font-black flex items-center gap-1.5 active:scale-95 ${
            isDark ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Search by Name, UID, Email, UPI ID + Filter by Min Available Balance */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by User ID, Name, Email, UPI ID, or Balance..."
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs font-semibold outline-none ${inputStyle}`}
          />
        </div>
        <div className="sm:col-span-4 relative">
          <IndianRupee className="w-4 h-4 text-emerald-500 absolute left-3.5 top-3" />
          <input
            type="number"
            min="0"
            value={minBalanceFilter}
            onChange={(e) => setMinBalanceFilter(e.target.value)}
            placeholder="Min Available Balance (₹)"
            className={`w-full pl-9 pr-4 py-2.5 rounded-xl border text-xs font-semibold outline-none ${inputStyle}`}
          />
        </div>
      </div>

      <div className={`rounded-2xl border overflow-hidden ${cardStyle}`}>
        {loading ? (
          <div className="p-10 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          </div>
        ) : activeSellUsers.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            No users currently have Auto Selling ON matching your search.
          </div>
        ) : (
          <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
            {activeSellUsers.map((u) => (
              <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-black">{u.fullName}</span>
                    <button
                      type="button"
                      onClick={() => copyText(u.uid || u.id, 'User ID')}
                      className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-500/15 text-slate-400 hover:text-blue-400 inline-flex items-center gap-1"
                    >
                      <span>{u.uid || u.id}</span>
                      <Copy className="w-2.5 h-2.5" />
                    </button>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      SELLING ON
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 truncate">{u.email}</p>

                  {Array.isArray(u.upiAccounts) && u.upiAccounts.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {u.upiAccounts.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => copyText(acc.upiId, 'UPI ID')}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[10.5px] font-mono font-bold text-blue-400 hover:bg-blue-500/20"
                        >
                          <span>{acc.upiId}</span>
                          {acc.providerName && <span className="text-slate-400">({acc.providerName})</span>}
                          <Copy className="w-2.5 h-2.5" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="text-left sm:text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Available Balance
                    </span>
                    <span className="text-base font-black text-emerald-500 tabular-nums">
                      ₹{Number(u.inrBalance || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === u.id}
                    onClick={() => handleDisableSell(u)}
                    className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 active:scale-95 transition-all"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{busyId === u.id ? 'Disabling...' : 'Disable'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
