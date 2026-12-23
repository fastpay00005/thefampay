import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { parseDepositBreakdown } from '../../utils/balanceUtils';
import { ArrowDownLeft, ArrowUpRight, Zap, Gift, CheckCircle2, Clock, XCircle, ArrowRight, RefreshCw, Copy, Check } from 'lucide-react';

export const RecentTransactions = () => {
  const { transactions, isDark, isFamApp, themeTokens, showToast } = useApp();
  const navigate = useNavigate();
  const [copiedId, setCopiedId] = useState('');

  const getTxnIcon = (type) => {
    switch (type) {
      case 'DEPOSIT':
        return (
          <div className="w-10 h-10 shrink-0 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
            <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
          </div>
        );
      case 'TOKEN_BUY':
      case 'BUY':
        return (
          <div className="w-10 h-10 shrink-0 rounded-2xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-500/20">
            <Zap className="w-5 h-5 stroke-[2.5]" />
          </div>
        );
      case 'TOKEN_SELL':
      case 'SELL':
        return (
          <div className={`w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center border ${
            isFamApp
              ? 'bg-white/10 text-white border-white/15'
              : 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/20'
          }`}>
            <RefreshCw className="w-5 h-5 stroke-[2.5]" />
          </div>
        );
      case 'WITHDRAWAL':
        return (
          <div className="w-10 h-10 shrink-0 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/20">
            <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
          </div>
        );
      case 'REFERRAL_BONUS':
      case 'REWARD':
      case 'SPIN_WIN':
      case 'GIFT':
      case 'TASK_REWARD':
        return (
          <div className="w-10 h-10 shrink-0 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-500/20">
            <Gift className="w-5 h-5 stroke-[2.5]" />
          </div>
        );
      default:
        return (
          <div className="w-10 h-10 shrink-0 rounded-2xl bg-slate-500/15 text-slate-600 dark:text-slate-400 flex items-center justify-center border border-slate-500/20">
            <Zap className="w-5 h-5 stroke-[2.5]" />
          </div>
        );
    }
  };

  const getStatusBadge = (status) => {
    const s = String(status || '').toUpperCase();
    if (s === 'COMPLETED' || s === 'APPROVED' || s === 'SUCCESS') {
      return (
        <span className={`text-[10px] font-bold ${isFamApp ? 'text-[#4FD6A8]' : 'text-emerald-600 dark:text-emerald-400'}`}>
          Success
        </span>
      );
    }
    if (s === 'PENDING' || s === 'SUBMITTED') {
      return (
        <span className={`text-[10px] font-bold ${isFamApp ? 'text-[#F5A623]' : 'text-amber-600 dark:text-amber-400'}`}>
          Pending
        </span>
      );
    }
    if (s === 'REJECTED' || s === 'FAILED' || s === 'CANCELLED') {
      return (
        <span className="text-[10px] font-bold text-rose-500">
          Failure
        </span>
      );
    }
    return null;
  };

  const cardStyle = themeTokens.card;

  return (
    <div className="px-4 py-2 pb-6">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-2">
        <h3 className={`text-sm font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
          Recent Transactions
        </h3>
        <button 
          onClick={() => navigate('/history')}
          className={`text-xs font-bold hover:underline flex items-center gap-1 ${
            isFamApp ? 'text-white/80 hover:text-[#F5A623]' : isDark ? 'text-purple-400' : 'text-[#6D28D9]'
          }`}
        >
          <span>View All</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      <div className={`rounded-3xl border overflow-hidden divide-y transition-all ${cardStyle} ${
        isFamApp ? 'divide-white/[0.07]' : isDark ? 'divide-slate-800/80' : 'divide-slate-100'
      }`}>
        {transactions.length === 0 ? (
          <div className={`py-8 px-4 text-center text-xs font-medium ${isFamApp ? 'text-[#A1A1AA]' : 'text-slate-400'}`}>
            No transactions yet. Your deposits, trades, and withdrawals will appear here.
          </div>
        ) : (
          transactions.slice(0, 5).map((txn) => {
            const isDebitMethod = String(txn.method || '').toUpperCase() === 'ADMIN_DEBIT';
            const isCredit = !isDebitMethod && ['DEPOSIT', 'TRANSFER', 'REFUND', 'ADJUSTMENT', 'REFERRAL_BONUS', 'REWARD', 'SPIN_WIN', 'GIFT', 'TASK_REWARD'].includes(txn.type);
            const rawLabel = String(txn.channelLabel || txn.title || txn.type || '').trim();
            const isHoldLabel = /admin pending hold/i.test(rawLabel) || String(txn.method || '').toUpperCase() === 'HOLD';
            const cleanTitle =
              txn.type === 'DEPOSIT'
                ? 'Deposit'
                : isHoldLabel
                ? 'Sell Order'
                : rawLabel;
            const isDeposit = txn.type === 'DEPOSIT';
            const depositUtr = isDeposit ? String(txn.refNumber || txn.utr || '').trim() : '';
            const rawCode = isDeposit ? (depositUtr || txn.orderId || '') : (txn.orderId || txn.refNumber || '');
            const cleanCode = rawCode ? String(rawCode).replace(/^HOLD-/i, 'ORD-') : '';
            const codeLabel = isDeposit && depositUtr ? 'UTR' : 'Order Code';
            const cleanMethod = String(txn.method || '').toUpperCase() === 'HOLD' ? 'Sell' : (txn.method || 'System');
            const dateStr = txn.createdAt
              ? new Date(txn.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
              : txn.timestamp;
            const { baseAmount, rewardAmount } = isDeposit
              ? parseDepositBreakdown(txn)
              : { baseAmount: Number(txn.amountInr || txn.amount || 0), rewardAmount: 0 };

            return (
              <div 
                key={txn.id}
                onClick={() => navigate('/history')}
                className={`flex items-center justify-between px-3.5 py-3 transition-colors cursor-pointer ${
                  isFamApp ? 'hover:bg-[#202024]' : isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/80'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {getTxnIcon(txn.type)}
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="text-xs font-bold leading-snug truncate">
                        {cleanTitle}
                      </h4>
                      {isDeposit && rewardAmount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 text-[9.5px] font-black">
                          Reward: +₹{rewardAmount.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10.5px] font-medium truncate ${isFamApp ? 'text-[#8E8E93]' : 'text-slate-400'}`}>
                        {cleanCode ? `${codeLabel}: ${cleanCode} • ` : ''}{dateStr}{!cleanCode ? ` • ${cleanMethod}` : ''}
                      </span>
                      {cleanCode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(cleanCode);
                            setCopiedId(txn.id);
                            showToast?.('Order code copied!', 'info');
                            setTimeout(() => setCopiedId(''), 1500);
                          }}
                          aria-label="Copy Order Code"
                          className="p-0.5 rounded hover:bg-slate-500/20 text-slate-400 hover:text-amber-400 shrink-0"
                        >
                          {copiedId === txn.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 pl-2">
                  <span className={`text-xs font-black block tabular-nums ${
                    isCredit 
                      ? isFamApp ? 'text-[#4FD6A8]' : 'text-emerald-600 dark:text-emerald-400' 
                      : isDark ? 'text-white' : 'text-slate-900'
                  }`}>
                    {isCredit ? '+' : '-'}₹{baseAmount.toLocaleString('en-IN')}
                  </span>
                  <div className="mt-0.5">
                    {getStatusBadge(txn.status)}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
