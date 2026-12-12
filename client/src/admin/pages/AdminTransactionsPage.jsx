import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { Search, Copy, Check, ArrowDownLeft, ArrowUpRight, Zap, Gift, RefreshCw, Download } from 'lucide-react';

export const AdminTransactionsPage = () => {
  const { isDark } = useAdminTheme();
  const { transactions = [], loadAdminData, showToast } = useApp();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const filteredTxs = transactions.filter((t) => {
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    if (typeFilter !== 'ALL') {
      if (typeFilter === 'BUY' && !['BUY', 'TOKEN_BUY'].includes(t.type)) return false;
      else if (typeFilter === 'SELL' && !['SELL', 'TOKEN_SELL'].includes(t.type)) return false;
      else if (!['BUY', 'SELL'].includes(typeFilter) && t.type !== typeFilter) return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        String(t.id || '').toLowerCase().includes(q) ||
        String(t.userName || '').toLowerCase().includes(q) ||
        String(t.userEmail || '').toLowerCase().includes(q) ||
        String(t.userId || '').toLowerCase().includes(q) ||
        String(t.refNumber || '').toLowerCase().includes(q) ||
        String(t.channelLabel || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredVolume = filteredTxs.reduce((s, t) => s + (Number(t.amountInr ?? t.amount ?? 0) || 0), 0);

  const handleCopy = (val, id) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedId(id);
    if (showToast) showToast('Reference copied!', 'info');
    setTimeout(() => setCopiedId(''), 1800);
  };

  const exportCsv = () => {
    const headers = ['ID', 'User', 'Email', 'UserID', 'Type', 'Amount', 'Status', 'RefNumber', 'Channel', 'CreatedAt'];
    const rows = filteredTxs.map(t => [
      t.id,
      (t.userName || '').replace(/"/g, '""'),
      t.userEmail || '',
      t.userId || '',
      t.type || '',
      Number(t.amountInr ?? t.amount ?? 0),
      t.status || '',
      t.refNumber || '',
      (t.channelLabel || t.method || '').replace(/"/g, '""'),
      t.createdAt || ''
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fampay-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (showToast) showToast('Transactions ledger CSV downloaded!', 'success');
  };

  const cardStyle = isDark ? 'bg-[#111C44] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-xs';
  const types = ['ALL', 'DEPOSIT', 'WITHDRAWAL', 'BUY', 'SELL', 'REWARD', 'REFERRAL_BONUS', 'SPIN_WIN', 'SPIN_BUY'];
  const statuses = ['ALL', 'COMPLETED', 'PENDING', 'REJECTED'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black tracking-tight">Transactions Audit Ledger</h2>
          <p className="text-xs text-slate-400">Live global ledger of all deposits, withdrawals, trades, spins &amp; rewards</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-black px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/20 tabular-nums">
            {filteredTxs.length} Records • ₹{filteredVolume.toLocaleString('en-IN')}
          </span>
          <button
            type="button"
            onClick={exportCsv}
            className={`px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 ${
              isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs'
            }`}
          >
            <Download className="w-3.5 h-3.5 text-blue-500" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Status + Search Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`p-1 rounded-xl border flex items-center gap-1 text-[11px] font-black ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
        }`}>
          {statuses.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === st
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user, email, UTR/txHash, note..."
            className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs font-semibold ${
              isDark ? 'bg-slate-900 border-slate-800 text-white placeholder-slate-500' : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
            }`}
          />
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Type Filter Chips */}
      <div className="flex flex-wrap gap-1.5">
        {types.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition-all ${
              typeFilter === t
                ? 'bg-blue-600 text-white border-blue-600'
                : isDark ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className={`rounded-2xl border overflow-hidden ${cardStyle}`}>
        {/* Mobile Card View */}
        <div className="md:hidden divide-y divide-slate-200/70 dark:divide-slate-800/80">
          {filteredTxs.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-slate-400">
              No transactions match the current filter.
            </div>
          ) : (
            filteredTxs.map((tx) => (
              <div key={tx.id} className="p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-500 font-black text-[10px]">
                      {tx.type === 'DEPOSIT' ? <ArrowDownLeft className="w-3 h-3" /> : tx.type === 'WITHDRAWAL' ? <ArrowUpRight className="w-3 h-3" /> : ['SELL', 'TOKEN_SELL'].includes(tx.type) ? <RefreshCw className="w-3 h-3" /> : ['REWARD', 'SPIN_WIN', 'REFERRAL_BONUS', 'GIFT', 'TASK_REWARD'].includes(tx.type) ? <Gift className="w-3 h-3" /> : <Zap className="w-3 h-3" />}
                      {tx.type}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                      tx.status === 'COMPLETED' ? 'bg-emerald-500/15 text-emerald-500' :
                      tx.status === 'PENDING' ? 'bg-amber-500/15 text-amber-500' :
                      'bg-rose-500/15 text-rose-500'
                    }`}>
                      {tx.status}
                    </span>
                  </div>
                  <span className="font-mono font-black text-sm text-emerald-500 tabular-nums">
                    ₹{Number(tx.amountInr ?? tx.amount ?? 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold truncate">{tx.userName || tx.userId}</span>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {tx.createdAt ? new Date(tx.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                  </span>
                </div>
                {tx.channelLabel && (
                  <p className="text-[11px] text-slate-400 truncate">{tx.channelLabel}</p>
                )}
                {tx.refNumber && (
                  <button
                    type="button"
                    onClick={() => handleCopy(tx.refNumber, tx.id)}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400 hover:text-blue-500"
                  >
                    <span className="truncate max-w-[230px]">Ref: {tx.refNumber}</span>
                    {copiedId === tx.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 opacity-60" />}
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={isDark ? 'bg-slate-900/70 text-slate-400' : 'bg-slate-50 text-slate-500'}>
              <tr>
                <th className="px-4 py-3 font-black">User</th>
                <th className="px-4 py-3 font-black">Type</th>
                <th className="px-4 py-3 font-black">Amount</th>
                <th className="px-4 py-3 font-black">Status</th>
                <th className="px-4 py-3 font-black">Ref / UTR / Details</th>
                <th className="px-4 py-3 font-black">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
              {filteredTxs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No transactions match the current filter.
                  </td>
                </tr>
              ) : (
                filteredTxs.map((tx) => (
                  <tr key={tx.id} className={isDark ? 'hover:bg-slate-900/40' : 'hover:bg-slate-50'}>
                    <td className="px-4 py-3">
                      <span className="font-bold block">{tx.userName || tx.userId}</span>
                      <span className="text-[10px] text-slate-400">{tx.userEmail || tx.userId}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-500 font-black text-[10px] whitespace-nowrap">
                        {tx.type === 'DEPOSIT' ? <ArrowDownLeft className="w-3 h-3" /> : tx.type === 'WITHDRAWAL' ? <ArrowUpRight className="w-3 h-3" /> : ['SELL', 'TOKEN_SELL'].includes(tx.type) ? <RefreshCw className="w-3 h-3" /> : ['REWARD', 'SPIN_WIN', 'REFERRAL_BONUS', 'GIFT', 'TASK_REWARD'].includes(tx.type) ? <Gift className="w-3 h-3" /> : <Zap className="w-3 h-3" />}
                        {tx.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-black tabular-nums">
                      ₹{Number(tx.amountInr ?? tx.amount ?? 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        tx.status === 'COMPLETED' ? 'bg-emerald-500/15 text-emerald-500' :
                        tx.status === 'PENDING' ? 'bg-amber-500/15 text-amber-500' :
                        'bg-rose-500/15 text-rose-500'
                      }`}>
                        {tx.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <div className="space-y-0.5">
                        {tx.refNumber ? (
                          <button
                            onClick={() => handleCopy(tx.refNumber, tx.id)}
                            className="inline-flex items-center gap-1.5 hover:text-blue-500"
                            title="Copy reference"
                          >
                            <span className="max-w-[160px] truncate">{tx.refNumber}</span>
                            {copiedId === tx.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 opacity-60" />}
                          </button>
                        ) : '—'}
                        {tx.channelLabel && (
                          <span className="block font-sans text-[10px] text-slate-400 max-w-[220px] truncate">
                            {tx.channelLabel}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-400 whitespace-nowrap">
                      {tx.createdAt ? new Date(tx.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
