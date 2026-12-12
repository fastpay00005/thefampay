import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Clock, Flame, Check } from 'lucide-react';

const DEFAULT_TIERS = [
  { name: 'Tier 1', minAmount: 500, rewardInr: 20 },
  { name: 'Tier 2', minAmount: 2500, rewardInr: 100 },
  { name: 'Tier 3', minAmount: 10000, rewardInr: 500 },
  { name: 'VIP 4', minAmount: 50000, rewardInr: 5000 },
];

const TIER_PALETTE = [
  {
    lightBg: 'bg-[#FFFBEB] border-2 border-[#FDE68A] shadow-xs',
    darkBg: 'bg-[#221A0F] border border-amber-900/60',
    lightText: 'text-amber-700',
    darkText: 'text-amber-300',
  },
  {
    lightBg: 'bg-[#FFF7ED] border-2 border-[#FED7AA] shadow-xs',
    darkBg: 'bg-[#24150E] border border-orange-900/60',
    lightText: 'text-orange-700',
    darkText: 'text-orange-300',
  },
  {
    lightBg: 'bg-[#FAF5FF] border-2 border-[#E9D5FF] shadow-xs',
    darkBg: 'bg-[#1D1130] border border-purple-900/60',
    lightText: 'text-purple-700',
    darkText: 'text-purple-300',
  },
  {
    lightBg: 'bg-gradient-to-b from-[#FEFCE8] to-[#FEF3C7] border-2 border-[#FCD34D] shadow-xs',
    darkBg: 'bg-gradient-to-b from-[#2B1D0B] to-[#1C1408] border-2 border-amber-500/50',
    lightText: 'text-amber-800',
    darkText: 'text-amber-200',
  },
];

function formatCompactTarget(val) {
  const num = Number(val || 0);
  if (num >= 1000) {
    const k = num / 1000;
    return `₹${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return `₹${num.toLocaleString('en-IN')}`;
}

export const DailyLadderCard = () => {
  const { transactions = [], marketSettings, isDark, isFamApp, themeTokens } = useApp();
  const [secondsUntilMidnight, setSecondsUntilMidnight] = useState(0);

  const dailyCfg = marketSettings?.dailyRewards;
  const isEnabled = dailyCfg?.enabled !== false;

  useEffect(() => {
    const calcMidnight = () => {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      return Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
    };

    setSecondsUntilMidnight(calcMidnight());
    const interval = setInterval(() => {
      setSecondsUntilMidnight(calcMidnight());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const formatCountdown = (totalSec) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const todayDeposits = useMemo(() => {
    const now = new Date();
    const todayY = now.getFullYear();
    const todayM = now.getMonth();
    const todayD = now.getDate();
    return (transactions || []).reduce((sum, tx) => {
      if (tx.type !== 'DEPOSIT' || tx.status !== 'COMPLETED') return sum;
      const d = tx.createdAt ? new Date(tx.createdAt) : null;
      if (!d || Number.isNaN(d.getTime())) return sum;
      if (d.getFullYear() === todayY && d.getMonth() === todayM && d.getDate() === todayD) {
        return sum + (Number(tx.amountInr ?? tx.amount ?? 0) || 0);
      }
      return sum;
    }, 0);
  }, [transactions]);

  const rawTiers = Array.isArray(dailyCfg?.tiers) && dailyCfg.tiers.length > 0 ? dailyCfg.tiers : DEFAULT_TIERS;
  const tiers = useMemo(() => {
    return [...rawTiers]
      .map((t, idx) => {
        const pal = TIER_PALETTE[idx % TIER_PALETTE.length];
        return {
          name: t.name || `Tier ${idx + 1}`,
          minAmount: Number(t.minAmount || 0),
          target: formatCompactTarget(t.minAmount),
          reward: `+₹${Number(t.rewardInr || 0).toLocaleString('en-IN')}`,
          lightBg: pal.lightBg,
          darkBg: pal.darkBg,
          textColor: isDark ? pal.darkText : pal.lightText,
        };
      })
      .sort((a, b) => a.minAmount - b.minAmount);
  }, [rawTiers, isDark]);

  if (!isEnabled) return null;

  const nextUnreached = tiers.find((t) => todayDeposits < t.minAmount);
  const targetNextTier = nextUnreached ? nextUnreached.minAmount : (tiers[tiers.length - 1]?.minAmount || 50000);
  const progressPercent = Math.min(100, Math.round((todayDeposits / Math.max(1, targetNextTier)) * 100));

  return (
    <div className="px-4 py-1.5">
      <div className={`p-4 rounded-3xl border relative overflow-hidden transition-all duration-150 ${themeTokens.card}`}>
        {/* Header with Live Midnight Countdown */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
              isFamApp ? 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/30' : isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-600'
            }`}>
              <Flame className="w-4 h-4 text-amber-500" />
            </div>
            <h3 className={`text-sm font-black tracking-tight ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}>
              {dailyCfg?.title || 'Daily Reward Ladder'}
            </h3>
          </div>

          <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-black ${
            isFamApp
              ? 'bg-[#FFAD00]/12 border-[#FFAD00]/30 text-[#FFAD00]'
              : isDark 
              ? 'rounded-xl bg-purple-950/60 border-purple-800/50 text-purple-300' 
              : 'rounded-xl bg-purple-100/90 border-purple-200/90 text-[#6D28D9]'
          }`}>
            <Clock className={`w-3.5 h-3.5 stroke-[2.5] ${isFamApp ? 'text-[#FFAD00]' : 'text-purple-600 dark:text-purple-400'}`} />
            <span className="font-mono">{formatCountdown(secondsUntilMidnight)}</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5 mb-3.5">
          <div className="flex justify-between text-xs font-bold">
            <span className={isFamApp ? 'text-[#A6A6A6]' : isDark ? 'text-slate-400' : 'text-slate-500'}>Daily Deposit Progress</span>
            <span className={`font-black font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
              ₹{todayDeposits.toLocaleString('en-IN')} / ₹{targetNextTier.toLocaleString('en-IN')}
            </span>
          </div>
          <div className={`w-full h-2.5 rounded-full overflow-hidden border ${
            isFamApp ? 'bg-[#141416] border-[#303033]' : isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200/80'
          }`}>
            <div 
              className={`h-full rounded-full transition-all duration-500 shadow-xs ${
                isFamApp
                  ? 'bg-gradient-to-r from-[#EEA602] via-[#F5A623] to-[#F79223]'
                  : 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400'
              }`}
              style={{ width: `${Math.max(6, progressPercent)}%` }}
            />
          </div>
        </div>

        {/* Tiers Ladder Visual */}
        <div className={`grid grid-cols-4 gap-1.5 sm:gap-2 pt-3 border-t text-center ${isFamApp ? 'border-[#303033]' : 'border-slate-100 dark:border-slate-800'}`}>
          {tiers.slice(0, 4).map((t, idx) => {
            const unlocked = todayDeposits >= t.minAmount;
            return (
              <div 
                key={t.name + idx}
                className={`py-2 px-1 sm:p-2.5 rounded-2xl border transition-all overflow-hidden relative ${
                  unlocked
                    ? isFamApp
                      ? 'bg-emerald-500/15 border-[#02B377]/60 shadow-[0_0_14px_rgba(2,179,119,0.16)]'
                      : isDark
                      ? 'bg-emerald-950/40 border-emerald-500/50'
                      : 'bg-emerald-50 border-2 border-emerald-300 shadow-xs'
                    : isFamApp
                      ? idx === tiers.length - 1
                        ? 'bg-gradient-to-b from-[#2A1F0B] to-[#131008] border-[#FFAD00]/50 shadow-[0_0_16px_rgba(255,173,0,0.12)]'
                        : 'bg-[#0B0B0F] border-white/[0.08]'
                      : isDark ? t.darkBg : t.lightBg
                }`}
              >
                <span className={`text-[9px] flex items-center justify-center gap-0.5 font-bold leading-tight ${
                  unlocked ? 'text-emerald-500' : isFamApp ? 'text-[#A6A6A6]' : isDark ? 'text-slate-400' : 'text-slate-500'
                }`}>
                  {unlocked && <Check className="w-2.5 h-2.5 shrink-0" />}
                  {t.name}
                </span>
                <span className={`text-[11px] sm:text-xs font-black block mt-0.5 font-mono whitespace-nowrap leading-tight ${
                  isFamApp ? 'text-white' : t.textColor
                }`}>
                  {t.target}
                </span>
                <span className={`text-[9.5px] sm:text-[10px] font-black block mt-0.5 font-mono whitespace-nowrap leading-tight ${
                  isFamApp ? 'text-[#4FD6A8]' : isDark ? 'text-emerald-400' : 'text-emerald-700'
                }`}>
                  {t.reward}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
