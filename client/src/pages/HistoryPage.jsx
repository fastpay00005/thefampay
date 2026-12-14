import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { useApp } from '../context/AppContext';
import { ArrowDownLeft, ArrowUpRight, Zap, Gift, RefreshCw, Clock, CheckCircle2, XCircle } from 'lucide-react';

export const HistoryPage = ({ mode }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { transactions = [], isDark, isFamApp, themeTokens } = useApp();

  const activeTab =
    mode ||
    (location.pathname.includes('/history/deposits')
      ? 'deposits'
      : location.pathname.includes('/history/withdrawals')
      ? 'withdrawals'
      : location.pathname.includes('/history/quota')
      ? 'quota'
      : 'all');

  const tabs = [
    { id: 'all', label: 'All', path: '/history' },
    { id: 'deposits', label: 'Deposits', path: '/history/deposits' },
    { id: 'withdrawals', label: 'Withdrawals', path: '/history/withdrawals' },
    { id: 'quota', label: 'Quota', path: '/history/quota' },
  ];

  const filtered = transactions.filter((t) => {
    if (activeTab === 'deposits') return t.type === 'DEPOSIT';
    if (activeTab === 'withdrawals') return t.type === 'WITHDRAWAL' || t.type === 'SELL' || t.type === 'TOKEN_SELL';
    if (activeTab === 'quota') return ['DEPOSIT', 'WITHDRAWAL', 'REFERRAL_BONUS', 'REWARD', 'SPIN_WIN', 'GIFT', 'ADJUSTMENT'].includes(t.type);
    return true;
  });

  const titleMap = {
    all: 'Transaction History',
    deposits: 'Deposit History',
    withdrawals: 'Withdrawal History',
    quota: 'Quota & INR Ledger',
  };

  const getIcon = (type) => {
    if (type === 'DEPOSIT') return <ArrowDownLeft className="w-4 h-4 text-emerald-500" />;
    if (type === 'WITHDRAWAL') return <ArrowUpRight className="w-4 h-4 text-amber-500" />;
    if (type === 'SELL' || type === 'TOKEN_SELL') return <RefreshCw className={`w-4 h-4 ${isFamApp ? 'text-[#F5A623]' : 'text-purple-500'}`} />;
    if (type === 'REFERRAL_BONUS' || type === 'REWARD' || type === 'SPIN_WIN' || type === 'GIFT') return <Gift className="w-4 h-4 text-rose-500" />;
    return <Zap className="w-4 h-4 text-blue-500" />;
  };

  const getStatusChip = (status) => {
    const s = String(status || '').toUpperCase();
    if (s === 'COMPLETED' || s === 'APPROVED' || s === 'SUCCESS') {
      return (
        <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${isFamApp ? 'text-[#4FD6A8]' : 'text-emerald-600 dark:text-emerald-400'}`}>
          <CheckCircle2 className="w-3 h-3" /> Success
        </span>
      );
    }
    if (s === 'REJECTED' || s === 'FAILED' || s === 'CANCELLED') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-500">
          <XCircle className="w-3 h-3" /> Failure
        </span>
      );
    }
    return (
      <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${isFamApp ? 'text-[#F5A623]' : 'text-amber-500'}`}>
        <Clock className="w-3 h-3" /> Pending
      </span>
    );
  };

  return (
    <AppShell title={titleMap[activeTab]}>
      <div className="p-4 space-y-4 animate-fade-up">
        <div className={`p-1 rounded-2xl border grid grid-cols-4 gap-1 ${themeTokens.tabTrack}`}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.path)}
              className={`py-2 rounded-xl text-[11px] font-black transition-all ${
                activeTab === tab.id ? themeTokens.tabActive : themeTokens.tabInactive
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className={`rounded-2xl border overflow-hidden divide-y ${themeTokens.card} ${
          isFamApp ? 'divide-[#27272A]' : isDark ? 'divide-slate-800/80' : 'divide-slate-100'
        }`}>
          {filtered.length === 0 ? (
            <div className={`py-12 px-4 text-center text-xs font-medium ${themeTokens.mutedText}`}>
              No {activeTab === 'all' ? 'transaction' : activeTab} records found yet.
            </div>
          ) : (
            filtered.map((tx) => {
              const isCredit = ['DEPOSIT', 'REFERRAL_BONUS', 'REWARD', 'SPIN_WIN', 'GIFT'].includes(tx.type);
              const rawLabel = String(tx.channelLabel || tx.title || tx.type || '').trim();
              const isHoldLabel = /admin pending hold/i.test(rawLabel) || String(tx.method || '').toUpperCase() === 'HOLD';
              const cleanTitle =
                tx.type === 'DEPOSIT'
                  ? 'Buy'
                  : isHoldLabel
                  ? 'Sell Order'
                  : rawLabel;
              const rawOrderCode = tx.orderId || tx.refNumber || tx.id || '';
              const cleanOrderCode = String(rawOrderCode).replace(/^HOLD-/i, 'ORD-');
              const dateTimeStr = tx.createdAt
                ? new Date(tx.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                : '';

              return (
                <div key={tx.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${themeTokens.subBox}`}>
                      {getIcon(tx.type)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold truncate">
                        {cleanTitle}
                      </h4>
                      {cleanOrderCode && (
                        <span className={`text-[10.5px] font-mono block truncate mt-0.5 ${themeTokens.mutedText}`}>
                          Order Code: {cleanOrderCode}
                        </span>
                      )}
                      {dateTimeStr && (
                        <span className={`text-[10.5px] block truncate mt-0.5 ${themeTokens.mutedText}`}>
                          Date &amp; Time: {dateTimeStr}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`text-xs font-black block tabular-nums ${
                      isCredit ? themeTokens.positiveText : isDark ? 'text-white' : 'text-slate-900'
                    }`}>
                      {isCredit ? '+' : '-'}₹{Number(tx.amountInr ?? tx.amount ?? 0).toLocaleString('en-IN')}
                    </span>
                    <div className="mt-0.5">{getStatusChip(tx.status)}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </AppShell>
  );
};

