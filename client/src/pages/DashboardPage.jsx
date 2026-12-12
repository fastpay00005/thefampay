import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { BalanceCard } from '../components/dashboard/BalanceCard';
import { ReferralHomeCard } from '../components/dashboard/ReferralHomeCard';
import { QuickActions } from '../components/dashboard/QuickActions';
import { MyOverviewCard } from '../components/dashboard/MyOverviewCard';
import { EarningsPeriodCard } from '../components/dashboard/EarningsPeriodCard';
import { DailyLadderCard } from '../components/dashboard/DailyLadderCard';
import { PendingOrderAlert } from '../components/dashboard/PendingOrderAlert';
import { RatesBannerCard } from '../components/dashboard/RatesBannerCard';
import { RecentTransactions } from '../components/dashboard/RecentTransactions';
import { BannerPopupModal } from '../components/dashboard/BannerPopupModal';
import { useApp } from '../context/AppContext';
import { Sparkles, Trophy, ShieldCheck, ArrowRight, RotateCw } from 'lucide-react';

export const DashboardPage = () => {
  const navigate = useNavigate();
  const { user, tasks, isDark, isFamApp } = useApp();
  const activeTask = tasks.find(t => t.status === 'AVAILABLE' || t.status === 'ACTIVE');

  return (
    <AppShell>
      <div className="space-y-1.5 pt-1 animate-fade-up">
        {/* Mandatory Home Announcement Popup Modal (If Active) */}
        <BannerPopupModal />

        {/* 1. HERO WALLET BALANCE CARD (Available Balance, Quick Add/Cash Out) */}
        <BalanceCard />

        {/* 2. PRIMARY QUICK ACTIONS (Lucky Spin, Team, Tx History, Withdraw) */}
        <QuickActions />

        {/* 2B. WATERMARK LIVE RATES & COMMISSION BANNER */}
        <div className="px-4 py-1.5">
          <RatesBannerCard />
        </div>

        {/* 3. USER EARNINGS SUMMARY CARD */}
        <EarningsPeriodCard />

        {/* 4. PENDING RESERVATION ORDER ALERT (Shown only if user has active order) */}
        <PendingOrderAlert />

        {/* 5. MY OVERVIEW CARDS (Total Deposits & Total Earnings) */}
        <MyOverviewCard />

        {/* 6. INVITE & EARN 30% CARD (Moved Below Overview per User Spec) */}
        <ReferralHomeCard />

        {/* 7. DAILY REWARD LADDER (With Live Midnight 00:00:00 Countdown Timer & Fixed Tier Colors) */}
        <DailyLadderCard />

        {/* 7. LUCKY SPIN WHEEL REWARD TEASER */}
        <div className="px-4 py-1.5">
          <div 
            onClick={() => navigate('/lucky-spin')}
            className={`rounded-3xl p-3.5 border flex items-center justify-between cursor-pointer active:scale-[0.985] transition-all relative overflow-hidden ${
              isFamApp
                ? 'bg-gradient-to-r from-[#17130C] via-[#111116] to-[#111116] border-[#FFAD00]/28 hover:border-[#FFAD00]/55 text-white shadow-[inset_0_1px_0_rgba(255,173,0,0.16),0_10px_28px_rgba(0,0,0,0.55)]'
                : isDark 
                ? 'rounded-2xl bg-[#121829] border-amber-500/30 text-white' 
                : 'rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50/70 border-amber-200/80 text-slate-900'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isFamApp ? 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/30' : isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-amber-100 text-amber-600'
              }`}>
                <Trophy className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-black leading-tight truncate">
                  Lucky Spin Wheel
                </h4>
                <span className={`text-[11px] font-medium block mt-0.5 truncate ${
                  isFamApp ? 'text-[#A1A1AA]' : isDark ? 'text-slate-400' : 'text-slate-600'
                }`}>
                  {user.spinChances > 0 
                    ? `${user.spinChances} Spin${user.spinChances > 1 ? 's' : ''} ready to play` 
                    : 'Win instant rewards up to ₹500'}
                </span>
              </div>
            </div>

            <button className={`font-black text-xs px-3.5 py-1.5 active:scale-95 shrink-0 flex items-center gap-1 transition-all ${
              isFamApp
                ? 'rounded-full bg-gradient-to-r from-[#FFAD00] to-[#F97316] text-black shadow-[0_4px_14px_rgba(255,173,0,0.3)]'
                : 'rounded-xl bg-amber-500 hover:bg-amber-600 text-white'
            }`}>
              <RotateCw className="w-3 h-3" />
              <span>{user.spinChances > 0 ? 'Play' : 'Spin'}</span>
            </button>
          </div>
        </div>

        {/* 8. REWARD TASK (If Assigned) */}
        {activeTask && (
          <div className="px-4 py-1">
            <div 
              onClick={() => navigate('/tasks')}
              className={`rounded-3xl p-3.5 flex items-center justify-between cursor-pointer active:scale-[0.985] transition-all border ${
                isFamApp
                  ? 'bg-[#111116] border-white/[0.09] text-white hover:border-[#02B377]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_10px_28px_rgba(0,0,0,0.5)]'
                  : isDark 
                  ? 'rounded-2xl bg-[#121829] border-purple-800/40 text-white' 
                  : 'rounded-2xl bg-purple-50/70 border-purple-200/80 text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isFamApp ? 'bg-[#02B377]/15 text-[#4FD6A8] border border-[#02B377]/30' : isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-[#6D28D9]'
                }`}>
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h5 className={`text-xs font-black leading-tight truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {activeTask.title}
                  </h5>
                  <span className={`text-[11px] font-semibold block mt-0.5 ${
                    isFamApp ? 'text-[#4FD6A8]' : 'text-emerald-600 dark:text-emerald-400'
                  }`}>
                    Reward +₹{activeTask.rewardInr || activeTask.reward || 100}
                  </span>
                </div>
              </div>

              <div className={`flex items-center gap-1 text-xs font-black shrink-0 ${
                isFamApp ? 'px-3 py-1.5 rounded-full bg-[#0E1915] text-[#4FD6A8] border border-[#02B377]/35' : isDark ? 'text-purple-400' : 'text-[#6D28D9]'
              }`}>
                <span>Submit</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>
        )}

        {/* 9. RECENT TRANSACTIONS ACTIVITY FEED */}
        <RecentTransactions />
      </div>
    </AppShell>
  );
};
