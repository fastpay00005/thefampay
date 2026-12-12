import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { computeWalletBreakdown } from '../../utils/balanceUtils';
import { Eye, EyeOff, ArrowDownLeft, RefreshCw, Wifi } from 'lucide-react';

export const BalanceCard = () => {
  const { user, portfolio, transactions, sellRequests, isDark, isFamApp } = useApp();
  const navigate = useNavigate();
  const [showBalance, setShowBalance] = useState(true);

  const { fullWalletBalance } = computeWalletBreakdown({
    user,
    portfolio,
    transactions,
    sellRequests,
  });

  return (
    <div className="px-4 py-1.5">
      {/* Main Hero Balance Card */}
      <div className={`rounded-[22px] p-4 text-white shadow-xl relative overflow-hidden transition-all duration-200 ${
        isFamApp
          ? 'bg-gradient-to-br from-[#1C1C24] via-[#101015] to-[#060608] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_20px_48px_rgba(0,0,0,0.82)]'
          : isDark 
          ? 'bg-gradient-to-br from-[#1E113E] via-[#2D1663] to-[#140B2D] border border-purple-800/40 shadow-purple-950/40' 
          : 'bg-gradient-to-br from-[#6820DA] via-[#5B1EB7] to-[#431093] shadow-purple-900/25'
      }`}>
        {/* Soft Ambient Lights inside card */}
        {!isFamApp && (
          <>
            <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full blur-2xl pointer-events-none bg-white/10" />
            <div className="absolute -bottom-8 -left-8 w-28 h-28 rounded-full blur-xl pointer-events-none bg-indigo-400/10" />
          </>
        )}
        {isFamApp && (
          <>
            <div className="absolute inset-0 fam-carbon-dots opacity-55 pointer-events-none" />
            <div className="absolute -top-16 -right-14 w-44 h-44 rounded-full bg-[#FFAD00]/[0.12] blur-2xl pointer-events-none" />
            <div className="absolute -bottom-16 -left-14 w-40 h-40 rounded-full bg-[#02B377]/[0.10] blur-2xl pointer-events-none" />
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#FFAD00]/45 to-transparent pointer-events-none" />
          </>
        )}

        <div className="relative z-10">
          {/* Header Row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {isFamApp && (
                /* Brushed Gold/Metallic EMV Chip for authentic FamX Card look */
                <svg viewBox="0 0 36 26" className="w-7 h-5 shrink-0 opacity-90" fill="none" aria-hidden="true">
                  <rect x="0.75" y="0.75" width="34.5" height="24.5" rx="5" fill="url(#famx-chip)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
                  <path d="M12 1V25M24 1V25M1 9H12M24 9H35M1 17H12M24 17H35" stroke="rgba(17,17,22,0.55)" strokeWidth="1.2" />
                  <defs>
                    <linearGradient id="famx-chip" x1="0" y1="0" x2="36" y2="26" gradientUnits="userSpaceOnUse">
                      <stop offset="0" stopColor="#FDE68A" />
                      <stop offset="0.55" stopColor="#F59E0B" />
                      <stop offset="1" stopColor="#B45309" />
                    </linearGradient>
                  </defs>
                </svg>
              )}
              <span className={`text-[11px] font-bold uppercase tracking-wider ${
                isFamApp ? 'text-[#A1A1AA]' : 'text-purple-200'
              }`}>
                Wallet Balance
              </span>
              {isFamApp && (
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black tracking-widest bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/35">
                  FAMX
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {isFamApp && (
                <Wifi className="w-4 h-4 text-white/40 rotate-90 mr-0.5" aria-hidden="true" />
              )}
              <button 
                onClick={() => setShowBalance(!showBalance)}
                className={`p-1.5 rounded-xl backdrop-blur-md border active:scale-95 transition-all ${
                  isFamApp
                    ? 'text-[#D4D4D8] hover:text-[#FFAD00] bg-white/[0.06] border-white/[0.12]'
                    : 'text-purple-200 hover:text-white bg-white/10 border-white/10'
                }`}
                title={showBalance ? "Hide Balance" : "Show Balance"}
              >
                {showBalance ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Big Full Amount + Numberless FamX Tag */}
          <div className="mt-1.5 mb-3.5 flex items-end justify-between gap-2">
            <h1 className="text-[28px] sm:text-[32px] font-black tracking-tight tabular-nums font-sans text-white leading-none">
              {showBalance ? `₹${fullWalletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '••••••••'}
            </h1>
            {isFamApp && (
              <span className="text-[10px] font-mono font-bold tracking-widest text-white/35 pb-0.5 shrink-0">
                •••• FAMX
              </span>
            )}
          </div>

          {/* Dual Action Buttons right inside Balance Card */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => navigate('/deposit')}
              className={`w-full py-2 px-3 font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all ${
                isFamApp
                  ? 'rounded-full bg-gradient-to-r from-[#FFAD00] via-[#FF9900] to-[#F97316] hover:brightness-110 text-[#070709] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_20px_rgba(255,173,0,0.3)]'
                  : 'rounded-xl bg-white text-slate-900 shadow-sm hover:bg-purple-50'
              }`}
            >
              <ArrowDownLeft className={`w-4 h-4 stroke-[2.5] ${isFamApp ? 'text-[#070709]' : 'text-[#5B1EB7]'}`} />
              <span>Add Money</span>
            </button>

            <button
              onClick={() => navigate('/token')}
              className={`w-full py-2 px-3 font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all ${
                isFamApp
                  ? 'rounded-full bg-[#0E1915] hover:bg-[#13241E] text-[#4FD6A8] border border-[#02B377]/45 shadow-[inset_0_1px_0_rgba(79,214,168,0.12)]'
                  : 'rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-sm'
              }`}
            >
              <RefreshCw className={`w-4 h-4 stroke-[2.5] ${isFamApp ? 'text-[#4FD6A8]' : 'text-emerald-300'}`} />
              <span>Start Sell</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
