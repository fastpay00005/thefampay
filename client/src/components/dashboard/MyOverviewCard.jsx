import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { MoneyBag3D, ChartTrend3D } from '../common/Icons3D';
import { ArrowDownLeft, TrendingUp } from 'lucide-react';

export const MyOverviewCard = () => {
  const { portfolio, isDark, isFamApp, themeTokens } = useApp();
  const navigate = useNavigate();

  const totalDeposits = Number(portfolio?.totalDeposits || 0);
  const totalEarnings = Number(portfolio?.totalEarnings || 0);

  return (
    <div className="px-4 py-2">
      {/* Header Row: Title & Stats link */}
      <div className="flex items-center justify-between mb-2.5">
        <h3 className={`text-sm font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
          My Overview
        </h3>
        <button 
          onClick={() => navigate('/assets')}
          className={`text-xs font-black hover:underline active:scale-95 transition-all ${
            isFamApp ? 'text-white/80 hover:text-[#F5A623]' : 'text-[#6D28D9] dark:text-purple-400'
          }`}
        >
          Stats
        </button>
      </div>

      {/* 2-Card Grid */}
      <div className="grid grid-cols-2 gap-3">
        {/* Card 1: Total Deposits with 3D Golden Money Pot */}
        <div 
          onClick={() => navigate('/deposit')}
          className={`p-3.5 rounded-2xl border cursor-pointer transition-all duration-150 group flex flex-col justify-between overflow-hidden ${themeTokens.cardInteractive}`}
        >
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
            isFamApp ? 'bg-white/[0.07] border border-white/[0.1] text-white group-hover:text-[#FFAD00]' : isDark ? 'bg-slate-900/80 border border-slate-800' : 'bg-[#F8F5FF] border border-purple-100/80'
          }`}>
            {isFamApp ? <ArrowDownLeft className="w-5 h-5 stroke-[2.2]" /> : <MoneyBag3D className="w-8 h-8" />}
          </div>

          <div className="mt-2.5">
            <h4 className={`text-lg font-black tracking-tight tabular-nums leading-tight truncate ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}>
              ₹{totalDeposits.toLocaleString('en-IN')}
            </h4>
            <span className={`text-xs font-medium block mt-0.5 truncate ${
              isFamApp ? 'text-[#A1A1AA]' : 'text-slate-500 dark:text-slate-400'
            }`}>
              Total Deposits
            </span>
          </div>
        </div>

        {/* Card 2: Total Earnings with 3D Glossy Trend Chart */}
        <div 
          onClick={() => navigate('/assets')}
          className={`p-3.5 rounded-2xl border cursor-pointer transition-all duration-150 group flex flex-col justify-between overflow-hidden ${themeTokens.cardInteractive}`}
        >
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
            isFamApp ? 'bg-white/[0.07] border border-white/[0.1] text-white group-hover:text-[#02B377]' : isDark ? 'bg-slate-900/80 border border-slate-800' : 'bg-emerald-50/80 border border-emerald-100/80'
          }`}>
            {isFamApp ? <TrendingUp className="w-5 h-5 stroke-[2.2]" /> : <ChartTrend3D className="w-8 h-8" />}
          </div>

          <div className="mt-2.5">
            <h4 className={`text-lg font-black tracking-tight tabular-nums leading-tight truncate ${
              isFamApp ? 'text-[#02B377]' : isDark ? 'text-white' : 'text-slate-900'
            }`}>
              ₹{totalEarnings.toLocaleString('en-IN')}
            </h4>
            <span className={`text-xs font-medium block mt-0.5 truncate ${
              isFamApp ? 'text-[#A1A1AA]' : 'text-slate-500 dark:text-slate-400'
            }`}>
              Total Earnings
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

