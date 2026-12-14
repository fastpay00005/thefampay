import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { ArrowUpRight, Check, X, Building2, CheckCircle2, Clock, Search, Copy, Download } from 'lucide-react';

export const AdminWithdrawalsPage = () => {
  const { isDark } = useAdminTheme();
  const { transactions, loadAdminData, adminApproveWithdrawal, adminRejectWithdrawal, showToast } = useApp();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [processingId, setProcessingId] = useState(null);

  const handleAction = async (id, fn) => {
    if (processingId) return;
    setProcessingId(id);
    try {
      await fn(id);
    } finally {
      setProcessingId(null);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const withdrawals = transactions.filter(t => t.type === 'WITHDRAWAL');
  const pendingList = withdrawals.filter(w => w.status === 'PENDING');
  const completedList = withdrawals.filter(w => w.status === 'COMPLETED');
  const rejectedList = withdrawals.filter(w => w.status === 'REJECTED');

  const pendingAmount = pendingList.reduce((s, w) => s + (Number(w.amount) || 0), 0);
  const completedAmount = completedList.reduce((s, w) => s + (Number(w.amount) || 0), 0);

  const filtered = withdrawals.filter((w) => {
    if (statusFilter !== 'ALL' && w.status !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const hay = [w.id, w.userId, w.userName, w.userEmail, w.channelLabel, w.destination, w.refNumber]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  const handleCopy = (val, label) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    if (showToast) showToast(`${label} copied!`, 'info');
  };

  const exportCsv = () => {
    const headers = ['ID', 'User', 'UserID', 'Amount', 'Destination', 'RefNumber', 'Status', 'CreatedAt'];
    const rows = filtered.map(w => [
      w.id,
      (w.userName || '').replace(/"/g, '""'),
      w.userId || '',
      Number(w.amount || 0),
      (w.channelLabel || w.destination || '').replace(/"/g, '""'),
      w.refNumber || '',
      w.status || '',
      w.createdAt || ''
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fampay-withdrawals-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (showToast) showToast('Withdrawals CSV downloaded!', 'success');
  };

  const cardStyle = isDark
    ? 'bg-[#111C44] border-slate-800 shadow-md text-white'
    : 'bg-white border-slate-200/90 shadow-xs text-slate-800';

  return (
    <div className="space-y-6">
      <AdminTabBar group="payouts" />
      
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
            <ArrowUpRight className="w-5 h-5 text-amber-500" />
            <span>Withdrawal Payout Queue</span>
          </h2>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Review user withdrawal requests and mark bank / UPI settlements complete
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className={`px-3 py-2 rounded-xl border text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 ${
            isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs'
          }`}
        >
          <Download className="w-3.5 h-3.5 text-blue-500" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Settled Payouts</span>
          <span className="text-lg font-black text-emerald-500 tabular-nums mt-0.5 block">₹{completedAmount.toLocaleString('en-IN')}</span>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Pending Queue</span>
          <span className="text-lg font-black text-amber-500 tabular-nums mt-0.5 block">
            {pendingList.length} (₹{pendingAmount.toLocaleString('en-IN')})
          </span>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Completed Count</span>
          <span className="text-lg font-black text-blue-500 tabular-nums mt-0.5 block">{completedList.length}</span>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Rejected / Refunded</span>
          <span className="text-lg font-black text-rose-500 tabular-nums mt-0.5 block">{rejectedList.length}</span>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className={`p-1 rounded-xl border flex items-center gap-1 text-xs font-bold overflow-x-auto no-scrollbar ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
        }`}>
          {[
            { id: 'ALL', label: `All (${withdrawals.length})` },
            { id: 'PENDING', label: `Pending (${pendingList.length})` },
            { id: 'COMPLETED', label: `Completed (${completedList.length})` },
            { id: 'REJECTED', label: `Rejected (${rejectedList.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                statusFilter === tab.id
                  ? 'bg-blue-600 text-white font-black shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search user, UPI, ref..."
            className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs font-semibold outline-none ${
              isDark
                ? 'bg-[#111C44] border-slate-800 text-white placeholder-slate-500 focus:border-blue-500'
                : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-500'
            }`}
          />
        </div>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className={`p-10 text-center rounded-2xl border text-xs text-slate-400 ${cardStyle}`}>
            <Clock className="w-8 h-8 mx-auto mb-2 opacity-50 text-blue-500" />
            <p className="font-bold">No withdrawal payout records match this filter.</p>
            <p className="text-[11px] text-slate-400 mt-0.5">User payout requests will appear here when submitted.</p>
          </div>
        ) : (
          filtered.map((wth) => (
            <div 
              key={wth.id} 
              className={`p-4 sm:p-5 rounded-2xl border flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-all ${cardStyle}`}
            >
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg sm:text-xl font-black text-amber-500 tabular-nums">
                    ₹{Number(wth.amount || 0).toLocaleString('en-IN')}
                  </span>
                  <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                    wth.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/30' :
                    wth.status === 'PENDING' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/30 animate-pulse' :
                    'bg-rose-500/10 text-rose-500 border border-rose-500/30'
                  }`}>
                    {wth.status}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">#{wth.id}</span>
                  {(wth.method === 'HOLD' || /^HOLD-/i.test(String(wth.refNumber || ''))) && (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
                      TOKEN / PENDING HOLD
                    </span>
                  )}
                </div>

                <div className="text-xs font-mono flex items-center gap-1.5 text-slate-400">
                  <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="truncate">
                    Payout: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{wth.channelLabel || wth.destination || 'Bank Account / UPI'}</strong>
                  </span>
                  {(wth.channelLabel || wth.destination) && (
                    <button
                      type="button"
                      onClick={() => handleCopy(wth.channelLabel || wth.destination, 'Payout destination')}
                      className="p-0.5 text-blue-500 hover:text-blue-400"
                      title="Copy payout destination"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <span className="text-[11px] text-slate-400 block font-mono">
                  User: <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>{wth.userName || wth.userId}</strong> ({wth.userId}) • Ref: {wth.refNumber || wth.id} • {new Date(wth.createdAt || Date.now()).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {wth.status === 'PENDING' ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto shrink-0">
                  <button
                    type="button"
                    disabled={processingId === wth.id}
                    onClick={() => handleAction(wth.id, adminRejectWithdrawal)}
                    className="px-4 py-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-500 font-black text-xs transition-all flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{processingId === wth.id ? 'Processing...' : 'Reject & Refund'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={processingId === wth.id}
                    onClick={() => handleAction(wth.id, adminApproveWithdrawal)}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{processingId === wth.id ? 'Processing...' : 'Mark Settled & Complete'}</span>
                  </button>
                </div>
              ) : (
                <span className={`text-xs font-semibold flex items-center gap-1.5 shrink-0 px-3 py-1.5 rounded-xl ${
                  wth.status === 'REJECTED' ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-500'
                }`}>
                  {wth.status === 'REJECTED' ? <X className="w-4 h-4 text-rose-500" /> : <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                  <span>{wth.status === 'REJECTED' ? 'Rejected & Refunded' : 'Settled & Paid'}</span>
                </span>
              )}
            </div>
          ))
        )}
      </div>

    </div>
  );
};
