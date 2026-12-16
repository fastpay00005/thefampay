import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { isSuccessfulStatus, parseDepositBreakdown } from '../../utils/balanceUtils';
import { TrendingUp } from 'lucide-react';

export const EarningsPeriodCard = () => {
  const { user, portfolio, transactions = [], isDark, isFamApp, themeTokens } = useApp();
  const [period, setPeriod] = useState('ALL'); // 'TODAY', 'WEEK', 'ALL'

  // Real Deposit / Withdrawal / Earning breakdown computed from successful transactions
  const { periodDeposits, periodWithdrawals, periodEarnings, totalPeriodEarnings } = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    let depositsSum = 0;
    let withdrawalsSum = 0;
    let earningsSum = 0;

    for (const tx of transactions) {
      if (!isSuccessfulStatus(tx.status)) continue;
      const ts = tx.createdAt ? new Date(tx.createdAt).getTime() : 0;
      if (period === 'TODAY' && ts < startOfToday) continue;
      if (period === 'WEEK' && ts < sevenDaysAgo) continue;

      const amt = Number(tx.amountInr ?? tx.amount ?? 0) || 0;
      const t = String(tx.type || '').toUpperCase();
      if (t === 'DEPOSIT' || t === 'BUY' || t === 'TOKEN_BUY') {
        const { baseAmount, rewardAmount } = parseDepositBreakdown(tx);
        depositsSum += baseAmount;
        earningsSum += rewardAmount;
      } else if (t === 'WITHDRAWAL' || t === 'WITHDRAW' || t === 'SELL' || t === 'TOKEN_SELL') {
        withdrawalsSum += amt;
      } else if (t === 'REFERRAL_BONUS' || t === 'REWARD' || t === 'SPIN_WIN' || t === 'GIFT' || t === 'TASK_REWARD') {
        earningsSum += amt;
      }
    }

    const basePortfolioEarnings = Number(user?.referralEarnings || portfolio?.totalEarnings || 0);
    const total = period === 'ALL' ? Math.max(earningsSum, basePortfolioEarnings) : earningsSum;

    return {
      periodDeposits: Number(depositsSum.toFixed(2)),
      periodWithdrawals: Number(withdrawalsSum.toFixed(2)),
      periodEarnings: Number(total.toFixed(2)),
      totalPeriodEarnings: Number(total.toFixed(2)),
    };
  }, [transactions, period, portfolio?.totalEarnings, user?.referralEarnings]);

  return (
    <div className="px-4 py-1.5">
      <div className={`p-4 rounded-3xl border transition-all duration-150 ${themeTokens.card}`}>
        
        {/* Header & 3-Period Toggle */}
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
              isFamApp ? 'bg-[#02B377]/15 text-[#4FD6A8] border border-[#02B377]/30' : isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-[#6D28D9]'
            }`}>
              <TrendingUp className="w-4 h-4 stroke-[2.5]" />
            </div>
            <h3 className={`text-xs sm:text-sm font-black tracking-tight whitespace-nowrap ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}>
              Earnings Summary
            </h3>
          </div>

          {/* Toggle buttons: Today / Week / All Time */}
          <div className={`flex rounded-xl p-1 border text-[11px] font-black ${
            isFamApp
              ? 'bg-[#141416] border-[#303033]'
              : isDark 
              ? 'bg-slate-950 border-slate-800' 
              : 'bg-[#F5F3FF] border-[#E9D5FF]'
          }`}>
            {['TODAY', 'WEEK', 'ALL'].map((key) => {
              const label = key === 'TODAY' ? 'Today' : key === 'WEEK' ? 'Week' : 'All Time';
              const active = period === key;
              return (
                <button
                  key={key}
                  onClick={() => setPeriod(key)}
                  className={`px-2 py-1 rounded-lg transition-all whitespace-nowrap text-[10.5px] ${
                    active
                      ? isFamApp
                        ? 'bg-[#F5A623] text-black shadow-xs font-black'
                        : 'bg-[#7C3AED] text-white shadow-xs font-black'
                      : isFamApp
                        ? 'text-[#A6A6A6] hover:text-white'
                        : isDark ? 'text-slate-400 hover:text-white' : 'text-purple-800/80 hover:text-purple-950'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Big Total for Period */}
        <div className="mb-4">
          <span className={`text-xs font-bold block ${
            isFamApp ? 'text-[#A6A6A6]' : isDark ? 'text-slate-400' : 'text-slate-500'
          }`}>
            {period === 'TODAY' ? "Today's Total Earnings" : period === 'WEEK' ? "This Week's Total Earnings" : 'All Time Total Earnings'}
          </span>
          <span className={`text-2xl sm:text-3xl font-black tracking-tight mt-0.5 block ${
            isFamApp ? 'text-[#4FD6A8]' : isDark ? 'text-emerald-400' : 'text-emerald-600'
          }`}>
            +₹{Number(totalPeriodEarnings).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
        </div>

        {/* 3 Metrics Split */}
        <div className={`grid grid-cols-3 gap-2 sm:gap-2.5 pt-3 border-t ${isFamApp ? 'border-[#303033]' : 'border-slate-100 dark:border-slate-800'}`}>
          {/* Deposit */}
          <div className={`text-center p-2 sm:p-2.5 rounded-2xl border transition-all min-w-0 ${
            isFamApp
              ? 'bg-[#0C0C10] border-[#02B377]/20'
              : isDark 
              ? 'bg-[#0F1B2E] border-blue-800/60' 
              : 'bg-[#EFF6FF] border-[#BFDBFE] shadow-xs'
          }`}>
            <span className={`text-[10px] sm:text-[11px] font-bold block leading-tight ${
              isFamApp ? 'text-[#A1A1AA]' : isDark ? 'text-blue-300' : 'text-blue-700'
            }`}>
              Deposit
            </span>
            <span className={`text-xs sm:text-sm font-black mt-1 block font-mono leading-tight truncate ${
              isFamApp ? 'text-[#4FD6A8]' : isDark ? 'text-blue-400' : 'text-[#2563EB]'
            }`}>
              ₹{periodDeposits.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          {/* Withdrawal */}
          <div className={`text-center p-2 sm:p-2.5 rounded-2xl border transition-all min-w-0 ${
            isFamApp
              ? 'bg-[#0C0C10] border-white/[0.08]'
              : isDark 
              ? 'bg-[#1E1238] border-purple-800/60' 
              : 'bg-[#FAF5FF] border-[#E9D5FF] shadow-xs'
          }`}>
            <span className={`text-[10px] sm:text-[11px] font-bold block leading-tight ${
              isFamApp ? 'text-[#A1A1AA]' : isDark ? 'text-purple-300' : 'text-purple-700'
            }`}>
              Withdrawal
            </span>
            <span className={`text-xs sm:text-sm font-black mt-1 block font-mono leading-tight truncate ${
              isFamApp ? 'text-sky-400' : isDark ? 'text-purple-400' : 'text-[#6D28D9]'
            }`}>
              ₹{periodWithdrawals.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          {/* Earning */}
          <div className={`text-center p-2 sm:p-2.5 rounded-2xl border transition-all min-w-0 ${
            isFamApp
              ? 'bg-[#0C0C10] border-[#FFAD00]/20'
              : isDark 
              ? 'bg-[#24170B] border-amber-800/60' 
              : 'bg-[#FFFBEB] border-[#FDE68A] shadow-xs'
          }`}>
            <span className={`text-[10px] sm:text-[11px] font-bold block leading-tight ${
              isFamApp ? 'text-[#A1A1AA]' : isDark ? 'text-amber-300' : 'text-amber-700'
            }`}>
              Earning
            </span>
            <span className={`text-xs sm:text-sm font-black mt-1 block font-mono leading-tight truncate ${
              isFamApp ? 'text-[#FFAD00]' : isDark ? 'text-amber-400' : 'text-[#D97706]'
            }`}>
              ₹{periodEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>

      </div>
    </div>
  );
};
