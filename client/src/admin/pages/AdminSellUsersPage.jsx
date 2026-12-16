import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { apiService } from '../../services/apiService';
import { RefreshCw, Search, Copy, Loader2, Zap, IndianRupee, Ban, Eye, X, Building2, Smartphone, CheckCircle2 } from 'lucide-react';

export const AdminSellUsersPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast } = useApp();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [minBalanceFilter, setMinBalanceFilter] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);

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
                      {u.upiAccounts.filter(acc => acc.isOnline !== false && acc.status === 'APPROVED').map((acc) => {
                        const labelVal = acc.upiId || acc.accountNumber || acc.bankName;
                        if (!labelVal) return null;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => copyText(labelVal, acc.accountType === 'BANK' ? 'Account No' : 'UPI ID')}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[10.5px] font-mono font-bold text-blue-400 hover:bg-blue-500/20"
                          >
                            <span>{labelVal}</span>
                            {acc.providerName && <span className="text-slate-400">({acc.providerName})</span>}
                            <Copy className="w-2.5 h-2.5" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                  <div className="text-left sm:text-right mr-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Available Balance
                    </span>
                    <span className="text-base font-black text-emerald-500 tabular-nums">
                      ₹{Number(u.inrBalance || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedUser(u)}
                    className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 active:scale-95 transition-all"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Details</span>
                  </button>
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

      {/* View Details Modal: User Online UPI Tools & Bank Accounts */}
      {selectedUser && (() => {
        const accounts = Array.isArray(selectedUser.upiAccounts) ? selectedUser.upiAccounts : [];
        const onlineAccounts = accounts.filter(a => a.status === 'APPROVED' && a.isActive !== false);
        const otherAccounts = accounts.filter(a => !(a.status === 'APPROVED' && a.isActive !== false));
        return (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4" onClick={() => setSelectedUser(null)}>
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-xl max-h-[88vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
                isDark ? 'bg-[#0F172A] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className={`p-4 sm:p-5 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-100 bg-slate-50'
              }`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-black text-base truncate">{selectedUser.fullName}</h3>
                    <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-500 font-mono font-black text-[11px]">
                      UID: {selectedUser.uid || selectedUser.id}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-black">
                      ₹{Number(selectedUser.inrBalance || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{selectedUser.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className={`p-2 rounded-xl border ${isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
                {selectedUser.payoutUpi && (
                  <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                    isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Profile Payout UPI</span>
                      <span className="font-mono font-black text-blue-500">{selectedUser.payoutUpi}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(selectedUser.payoutUpi, 'Payout UPI')}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-500/15 text-blue-500 font-bold text-[11px] flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>
                )}

                <div className="space-y-2.5">
                  <h4 className="font-black text-[11px] uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Online UPI Tools & Bank Accounts ({onlineAccounts.length})</span>
                  </h4>

                  {onlineAccounts.length === 0 ? (
                    <div className={`p-5 rounded-2xl border text-center text-slate-400 ${
                      isDark ? 'border-slate-800 bg-slate-900/30' : 'border-slate-200 bg-slate-50'
                    }`}>
                      No active/online UPI or Bank accounts found for this user.
                    </div>
                  ) : (
                    onlineAccounts.map((acc) => {
                      const isBank = acc.accountType === 'BANK';
                      return (
                        <div
                          key={acc.id}
                          className={`p-3.5 rounded-2xl border space-y-2 ${
                            isDark ? 'bg-slate-900/60 border-emerald-500/30' : 'bg-emerald-50/40 border-emerald-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {isBank ? <Building2 className="w-4 h-4 text-blue-500" /> : <Smartphone className="w-4 h-4 text-emerald-500" />}
                              <span className="font-black text-xs">{acc.providerName || (isBank ? 'Bank Account' : 'UPI Tool')}</span>
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 text-[9.5px] font-black">
                                ONLINE
                              </span>
                            </div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase">{acc.accountType}</span>
                          </div>

                          {isBank ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400">Bank: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{acc.bankName || '-'}</strong></span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400">Holder: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{acc.holderName || '-'}</strong></span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400">A/C: <strong className="font-mono text-blue-500">{acc.accountNumber || '-'}</strong></span>
                                {acc.accountNumber && (
                                  <button type="button" onClick={() => copyText(acc.accountNumber, 'Account Number')} className="text-blue-500 hover:underline font-bold flex items-center gap-0.5">
                                    <Copy className="w-3 h-3" /> Copy
                                  </button>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400">IFSC: <strong className="font-mono text-blue-500">{acc.ifsc || '-'}</strong></span>
                                {acc.ifsc && (
                                  <button type="button" onClick={() => copyText(acc.ifsc, 'IFSC')} className="text-blue-500 hover:underline font-bold flex items-center gap-0.5">
                                    <Copy className="w-3 h-3" /> Copy
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <div>
                                <span className="text-[10px] text-slate-400 block">UPI ID</span>
                                <span className="font-mono font-black text-blue-500">{acc.upiId || '-'}</span>
                              </div>
                              {acc.upiId && (
                                <button
                                  type="button"
                                  onClick={() => copyText(acc.upiId, 'UPI ID')}
                                  className="px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-500 font-bold text-[11px] flex items-center gap-1"
                                >
                                  <Copy className="w-3 h-3" /> Copy UPI
                                </button>
                              )}
                            </div>
                          )}

                          {acc.qrUrl && (
                            <div className="pt-2">
                              <img src={acc.qrUrl} alt="Payment QR" className="w-28 h-28 rounded-xl border border-slate-700/30 object-contain bg-white p-1" />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {otherAccounts.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-black text-[11px] uppercase tracking-wider text-slate-400">
                      Offline / Pending Tools ({otherAccounts.length})
                    </h4>
                    {otherAccounts.map((acc) => (
                      <div
                        key={acc.id}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2 opacity-75 ${
                          isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div>
                          <span className="font-bold block">{acc.providerName || acc.accountType}</span>
                          <span className="text-[10px] font-mono text-slate-400">{acc.upiId || acc.accountNumber || '-'}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-slate-500/15 text-slate-400 text-[10px] font-bold">
                          {acc.status !== 'APPROVED' ? acc.status : 'OFFLINE'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
