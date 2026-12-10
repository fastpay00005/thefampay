import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { Eye, EyeOff, ArrowDownLeft, RefreshCw } from 'lucide-react';

export const BalanceCard = () => {
  const { portfolio, marketSettings, isDark, isFamApp } = useApp();
  const navigate = useNavigate();
  const [showBalance, setShowBalance] = useState(true);

  return (
    <div className="px-4 py-2">
      {/* Main Hero Balance Card */}
      <div className={`rounded-3xl p-5 text-white shadow-xl relative overflow-hidden transition-all duration-200 ${
        isFamApp
          ? 'bg-gradient-to-br from-[#1E1E24] via-[#131317] to-[#0A0A0D] border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_42px_rgba(0,0,0,0.72)]'
          : isDark 
          ? 'bg-gradient-to-br from-[#1E113E] via-[#2D1663] to-[#140B2D] border border-purple-800/40 shadow-purple-950/40' 
          : 'bg-gradient-to-br from-[#6820DA] via-[#5B1EB7] to-[#431093] shadow-purple-900/25'
      }`}>
        {/* Soft Ambient Lights inside card (Classic only — FamApp uses clean matte carbon) */}
        {!isFamApp && (
          <>
            <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full blur-2xl pointer-events-none bg-white/10" />
            <div className="absolute -bottom-8 -left-8 w-28 h-28 rounded-full blur-xl pointer-events-none bg-indigo-400/10" />
          </>
        )}
        {isFamApp && (
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
        )}

        <div className="relative z-10">
          {/* Header Row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${
                isFamApp ? 'text-[#9CA3AF]' : 'text-purple-200'
              }`}>
                Wallet Balance
              </span>
              {isFamApp && (
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black tracking-wider bg-white/[0.08] text-white/90 border border-white/[0.1]">
                  FAMX
                </span>
              )}
            </div>
            <button 
              onClick={() => setShowBalance(!showBalance)}
              className={`p-1.5 rounded-xl backdrop-blur-md border active:scale-95 transition-all ${
                isFamApp
                  ? 'text-[#CECECE] hover:text-[#F5A623] bg-[#2A2A2D] border-[#38383C]'
                  : 'text-purple-200 hover:text-white bg-white/10 border-white/10'
              }`}
              title={showBalance ? "Hide Balance" : "Show Balance"}
            >
              {showBalance ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Big Amount */}
          <div className="mt-1 mb-4">
            <h1 className={`text-3xl sm:text-[34px] font-black tracking-tight tabular-nums font-sans ${
              isFamApp ? 'text-white' : 'text-white'
            }`}>
              {showBalance ? `₹${Number(portfolio.inrBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '••••••••'}
            </h1>
          </div>

          {/* Dual Action Buttons right inside Balance Card */}
          <div className="grid grid-cols-2 gap-2.5 mb-3.5">
            <button
              onClick={() => navigate('/deposit')}
              className={`w-full py-2.5 px-3 font-extrabold text-xs flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all ${
                isFamApp
                  ? 'rounded-full bg-white hover:bg-[#F5A623] active:bg-[#F5A623] text-black shadow-sm'
                  : 'rounded-xl bg-white text-slate-900 shadow-sm hover:bg-purple-50'
              }`}
            >
              <ArrowDownLeft className={`w-4 h-4 stroke-[2.5] ${isFamApp ? 'text-black' : 'text-[#5B1EB7]'}`} />
              <span>Add Money</span>
            </button>

            <button
              onClick={() => navigate('/token?tab=sell')}
              className={`w-full py-2.5 px-3 font-extrabold text-xs flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all ${
                isFamApp
                  ? 'rounded-full bg-[#26262B] hover:bg-[#313137] text-white border border-[#3B3B43]'
                  : 'rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-sm'
              }`}
            >
              <RefreshCw className={`w-4 h-4 stroke-[2.5] ${isFamApp ? 'text-[#4FD6A8]' : 'text-emerald-300'}`} />
              <span>Start Sell</span>
            </button>
          </div>

          {/* Sub-Footer: Token Holdings + Live Commission & USDT Rate */}
          <div className={`pt-2.5 border-t space-y-1.5 text-xs ${
            isFamApp ? 'border-[#303033]' : 'border-white/15'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-semibold ${isFamApp ? 'text-[#A6A6A6]' : 'text-purple-200'}`}>Token Holdings</span>
              <span className={`font-mono font-black ${isFamApp ? 'text-white' : 'text-white'}`}>
                {Number(portfolio.tokenBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} FPT
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className={isFamApp ? 'text-[#A6A6A6]' : 'text-purple-200'}>
                Commission: <strong className={isFamApp ? 'text-[#02B377]' : 'text-[#4FD6A8]'}>{Number(marketSettings?.extraBonusPercent ?? 5)}%</strong>
              </span>
              <span className={isFamApp ? 'text-[#A6A6A6]' : 'text-purple-200'}>
                USDT Market: <strong className="text-white font-mono">₹{Number(marketSettings?.usdtInrRate || 88.5).toFixed(2)}</strong> • Platform: <strong className="text-white font-mono">₹{Number(marketSettings?.appRate || 100).toFixed(0)}</strong>
              </span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
