import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { useApp } from '../context/AppContext';
import { parseDepositBreakdown } from '../utils/balanceUtils';
import { ArrowDownLeft, ArrowUpRight, Zap, Gift, RefreshCw, Clock, CheckCircle2, XCircle, Copy, Check } from 'lucide-react';

export const HistoryPage = ({ mode }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { transactions = [], isDark, isFamApp, themeTokens, showToast } = useApp();
  const [copiedId, setCopiedId] = useState('');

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

  const getIcon = (type, method) => {
    if (type === 'DEPOSIT') return <ArrowDownLeft className="w-4 h-4 text-emerald-500" />;
    if (type === 'WITHDRAWAL') return <ArrowUpRight className="w-4 h-4 text-amber-500" />;
    if (type === 'TRANSFER') return String(method || '').toUpperCase() === 'ADMIN_DEBIT' ? <ArrowUpRight className="w-4 h-4 text-rose-500" /> : <ArrowDownLeft className="w-4 h-4 text-blue-500" />;
    if (type === 'ADJUSTMENT') return <RefreshCw className="w-4 h-4 text-indigo-400" />;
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

        <div className="space-y-2.5">
          {filtered.length === 0 ? (
            <div className={`rounded-2xl border py-12 px-4 text-center text-xs font-medium shadow-[0_8px_22px_-12px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)] ${themeTokens.card} ${themeTokens.mutedText}`}>
              No {activeTab === 'all' ? 'transaction' : activeTab} records found yet.
            </div>
          ) : (
            filtered.map((tx) => {
              const isDebitMethod = String(tx.method || '').toUpperCase() === 'ADMIN_DEBIT';
              const isCredit = !isDebitMethod && ['DEPOSIT', 'TRANSFER', 'REFUND', 'ADJUSTMENT', 'REFERRAL_BONUS', 'REWARD', 'SPIN_WIN', 'GIFT', 'TASK_REWARD'].includes(tx.type);
              const rawLabel = String(tx.channelLabel || tx.title || tx.type || '').trim();
              const isHoldLabel = /admin pending hold/i.test(rawLabel) || String(tx.method || '').toUpperCase() === 'HOLD';
              const cleanTitle =
                tx.type === 'DEPOSIT'
                  ? 'Deposit'
                  : isHoldLabel
                  ? 'Sell Order'
                  : rawLabel;
              const typeTagMap = {
                TRANSFER: 'Transfer',
                REFUND: 'Refund',
                ADJUSTMENT: 'Adjustment',
                WITHDRAWAL: 'Withdrawal',
                REWARD: 'Reward',
                GIFT: 'Gift',
                REFERRAL_BONUS: 'Referral',
                SELL: 'Sell',
                TOKEN_SELL: 'Sell',
              };
              const typeTag = typeTagMap[tx.type] || '';
              const isDeposit = tx.type === 'DEPOSIT';
              const depositUtr = isDeposit ? String(tx.refNumber || tx.utr || '').trim() : '';
              const rawOrderCode = isDeposit
                ? (depositUtr || tx.orderId || tx.id || '')
                : (tx.orderId || tx.refNumber || tx.id || '');
              const cleanOrderCode = String(rawOrderCode).replace(/^HOLD-/i, 'ORD-');
              const depositCodeLabel = depositUtr ? 'UTR' : 'Order Code';
              const dateTimeStr = tx.createdAt
                ? new Date(tx.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                : '';
              const { baseAmount, commissionAmount, extraReward, rewardAmount } = isDeposit
                ? parseDepositBreakdown(tx)
                : { baseAmount: Number(tx.amountInr ?? tx.amount ?? 0), commissionAmount: 0, extraReward: 0, rewardAmount: 0 };

              if (isDeposit) {
                const timeStr = tx.createdAt
                  ? new Date(tx.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
                  : '';
                const dateStr = tx.createdAt
                  ? new Date(tx.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                  : '';
                return (
                  <div
                    key={tx.id}
                    className={`rounded-2xl border px-4 py-3.5 flex items-start justify-between gap-3 relative overflow-hidden shadow-[0_8px_22px_-12px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.07)] ${themeTokens.card}`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-base font-black tabular-nums leading-none ${themeTokens.positiveText}`}>
                          {tx.currency === 'USDT' ? `+$${baseAmount} USDT` : `+₹${baseAmount.toLocaleString('en-IN')}`}
                        </span>
                        {tx.selectedTool && (
                          <span className={`px-2 py-0.5 rounded-md text-[9.5px] font-black ${themeTokens.accentBadge}`}>
                            {tx.selectedTool}
                          </span>
                        )}
                      </div>
                      {(commissionAmount > 0 || extraReward > 0 || rewardAmount > 0) && (
                        <div className="space-y-0.5 text-[11px] font-bold">
                          {commissionAmount > 0 && (
                            <span className="block text-emerald-500">
                              Commission: +₹{commissionAmount.toLocaleString('en-IN')}
                            </span>
                          )}
                          {extraReward > 0 && (
                            <span className="block text-amber-400">
                              Extra Reward: +₹{extraReward.toLocaleString('en-IN')}
                            </span>
                          )}
                          {commissionAmount === 0 && extraReward === 0 && rewardAmount > 0 && (
                            <span className="block text-emerald-500">
                              Reward: +₹{rewardAmount.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      )}
                      {cleanOrderCode && (
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <span className={`text-[10.5px] font-mono truncate ${themeTokens.mutedText}`}>
                            {depositCodeLabel}: {cleanOrderCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(cleanOrderCode);
                              setCopiedId(tx.id);
                              showToast?.(`${depositCodeLabel} copied!`, 'info');
                              setTimeout(() => setCopiedId(''), 1500);
                            }}
                            aria-label={`Copy ${depositCodeLabel}`}
                            className="p-0.5 rounded hover:bg-slate-500/20 text-slate-400 hover:text-amber-400 shrink-0"
                          >
                            {copiedId === tx.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0 text-right">
                      <div>{getStatusChip(tx.status)}</div>
                      {dateStr && <span className={`text-[10px] tabular-nums ${themeTokens.mutedText}`}>{dateStr}</span>}
                      {timeStr && <span className={`text-[10px] tabular-nums ${themeTokens.mutedText}`}>{timeStr}</span>}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={tx.id}
                  className={`rounded-2xl border px-4 py-3.5 flex items-center justify-between gap-3 relative overflow-hidden shadow-[0_8px_22px_-12px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.07)] ${themeTokens.card}`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${themeTokens.subBox}`}>
                      {getIcon(tx.type, tx.method)}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-xs font-black truncate">{cleanTitle}</h4>
                        {typeTag && (
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${themeTokens.accentBadge}`}>
                            {typeTag}
                          </span>
                        )}
                      </div>
                      {cleanOrderCode && (
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10.5px] font-mono truncate ${themeTokens.mutedText}`}>
                            Order Code: {cleanOrderCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(cleanOrderCode);
                              setCopiedId(tx.id);
                              showToast?.('Order code copied!', 'info');
                              setTimeout(() => setCopiedId(''), 1500);
                            }}
                            aria-label="Copy Order Code"
                            className="p-0.5 rounded hover:bg-slate-500/20 text-slate-400 hover:text-amber-400 shrink-0"
                          >
                            {copiedId === tx.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      )}
                      {dateTimeStr && (
                        <span className={`text-[10px] block truncate ${themeTokens.mutedText}`}>
                          Date &amp; Time: {dateTimeStr}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <span className={`text-sm font-black block tabular-nums ${
                      isCredit ? themeTokens.positiveText : isDark ? 'text-white' : 'text-slate-900'
                    }`}>
                      {isCredit ? '+' : '-'}₹{baseAmount.toLocaleString('en-IN')}
                    </span>
                    <div className="pt-0.5">{getStatusChip(tx.status)}</div>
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

