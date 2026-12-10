import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { Search, Copy, Check, ArrowDownLeft, ArrowUpRight, Zap, Gift, RefreshCw } from 'lucide-react';

export const AdminTransactionsPage = () => {
  const { isDark } = useAdminTheme();
  const { transactions = [], loadAdminData, showToast } = useApp();
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const completedTxs = transactions.filter((t) => {
    if (t.status !== 'COMPLETED') return false;
    if (typeFilter !== 'ALL' && t.type !== typeFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        String(t.userName || '').toLowerCase().includes(q) ||
        String(t.userEmail || '').toLowerCase().includes(q) ||
        String(t.userId || '').toLowerCase().includes(q) ||
        String(t.refNumber || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCopy = (val, id) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedId(id);
    showToast('Reference copied!', 'info');
    setTimeout(() => setCopiedId(''), 1800);
  };

  const cardStyle = isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-xs';
  const types = ['ALL', 'DEPOSIT', 'WITHDRAWAL', 'BUY', 'SELL', 'REWARD', 'REFERRAL_BONUS'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black tracking-tight">Completed Transactions Ledger</h2>
          <p className="text-xs text-slate-400">Read-only global feed of all settled deposits, withdrawals, trades &amp; rewards</p>
        </div>
        <span className="text-xs font-black px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/20">
          {completedTxs.length} Settled Records
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {types.map((t) => (
            <button
              key={t}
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

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user, email, UTR/txHash..."
            className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs ${
              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          />
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      <div className={`rounded-2xl border overflow-hidden ${cardStyle}`}>
        {/* Mobile Card View */}
        <div className="md:hidden divide-y divide-slate-200/70 dark:divide-slate-800/80">
          {completedTxs.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-slate-400">
              No completed transactions match the current filter.
            </div>
          ) : (
            completedTxs.map((tx) => (
              <div key={tx.id} className="p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-500 font-black text-[10px]">
                    {tx.type === 'DEPOSIT' ? <ArrowDownLeft className="w-3 h-3" /> : tx.type === 'WITHDRAWAL' ? <ArrowUpRight className="w-3 h-3" /> : tx.type === 'SELL' ? <RefreshCw className="w-3 h-3" /> : tx.type === 'REWARD' ? <Gift className="w-3 h-3" /> : <Zap className="w-3 h-3" />}
                    {tx.type}
                  </span>
                  <span className="font-mono font-black text-sm text-emerald-500 tabular-nums">
                    ₹{Number(tx.amount || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold truncate">{tx.userName || tx.userId}</span>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {tx.createdAt ? new Date(tx.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                  </span>
                </div>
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
                <th className="px-4 py-3 font-black">Ref / UTR / TxHash</th>
                <th className="px-4 py-3 font-black">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
              {completedTxs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                    No completed transactions match the current filter.
                  </td>
                </tr>
              ) : (
                completedTxs.map((tx) => (
                  <tr key={tx.id} className={isDark ? 'hover:bg-slate-900/40' : 'hover:bg-slate-50'}>
                    <td className="px-4 py-3">
                      <span className="font-bold block">{tx.userName || tx.userId}</span>
                      <span className="text-[10px] text-slate-400">{tx.userEmail || tx.userId}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-500 font-black text-[10px]">
                        {tx.type === 'DEPOSIT' ? <ArrowDownLeft className="w-3 h-3" /> : tx.type === 'WITHDRAWAL' ? <ArrowUpRight className="w-3 h-3" /> : tx.type === 'SELL' ? <RefreshCw className="w-3 h-3" /> : tx.type === 'REWARD' ? <Gift className="w-3 h-3" /> : <Zap className="w-3 h-3" />}
                        {tx.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-black tabular-nums">
                      ₹{Number(tx.amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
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
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-400">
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

