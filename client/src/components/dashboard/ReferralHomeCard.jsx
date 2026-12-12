import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Copy, Check, Share2, ArrowRight, Sparkles, Gift } from 'lucide-react';
import { WhatsAppLogo } from '../common/BrandIcons';
import { useNavigate } from 'react-router-dom';

export const ReferralHomeCard = () => {
  const { user, marketSettings, isDark, isFamApp, showToast } = useApp();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const l1Rate = Number(marketSettings?.l1Percent ?? 30);
  const l2Rate = Number(marketSettings?.l2Percent ?? 10);
  const l3Rate = Number(marketSettings?.l3Percent ?? 5);

  const refCode = user?.referralCode || user?.userCode || 'FP-INVITE';
  const inviteUrl = `${window.location.origin}/register?ref=${refCode}`;

  const handleCopyCode = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(refCode);
    setCopied(true);
    showToast('Referral code copied to clipboard!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsAppShare = (e) => {
    e.stopPropagation();
    const shareMessage = encodeURIComponent(
      `🔥 Join The FamPay & Earn Daily!\n\nUse my Referral Code: *${refCode}*\nSign up here: ${inviteUrl}\n\nGet instant deposit bonuses and withdraw directly to your UPI!`
    );
    window.open(`https://api.whatsapp.com/send?text=${shareMessage}`, '_blank');
  };

  return (
    <div className="px-4 py-1.5">
      <div className={`p-4 rounded-3xl border relative overflow-hidden transition-all duration-150 ${
        isFamApp
          ? 'bg-gradient-to-br from-[#231B0E] via-[#131216] to-[#0B0B0E] border-[#FFAD00]/30 text-white shadow-[inset_0_1px_0_rgba(255,173,0,0.22),0_14px_32px_rgba(0,0,0,0.65)]'
          : isDark 
          ? 'rounded-2xl bg-gradient-to-br from-[#1E1138] via-[#28154C] to-[#130A24] border-purple-500/25 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_28px_rgba(0,0,0,0.45)]' 
          : 'rounded-2xl bg-gradient-to-br from-[#3B1278] via-[#531CA8] to-[#280954] border-purple-400/25 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_10px_26px_rgba(76,29,149,0.22)]'
      }`}>
        {/* Subtle metallic top rim & corner sheen */}
        <div className={`absolute top-0 inset-x-0 h-[1px] pointer-events-none ${
          isFamApp
            ? 'bg-gradient-to-r from-transparent via-[#FFAD00]/60 to-transparent'
            : 'bg-gradient-to-r from-transparent via-white/35 to-transparent'
        }`} />
        <div className={`absolute -top-14 -right-14 w-36 h-36 rounded-full blur-2xl pointer-events-none ${
          isFamApp ? 'bg-[#FFAD00]/15' : 'bg-purple-300/12'
        }`} />

        <div className="relative z-10">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center border ${
                isFamApp
                  ? 'bg-[#FFAD00]/15 border-[#FFAD00]/35 text-[#FFAD00]'
                  : 'bg-white/12 border-white/15 text-amber-300'
              }`}>
                <Gift className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-sm font-black tracking-tight text-white">
                Invite &amp; Earn <span className={isFamApp ? 'text-[#FFAD00]' : 'text-amber-300'}>{l1Rate}%</span>
              </h3>
            </div>
            <button 
              onClick={() => navigate('/teams')}
              className={`text-xs font-bold flex items-center gap-0.5 transition-colors ${
                isFamApp ? 'text-[#FFAD00]/90 hover:text-[#FFAD00]' : 'text-purple-200 hover:text-white'
              }`}
            >
              Network <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <p className={`text-[11.5px] mb-3 leading-snug font-medium ${
            isFamApp ? 'text-[#B4B4BC]' : 'text-purple-100/85'
          }`}>
            Lifetime rewards:{' '}
            <span className={`font-bold ${isFamApp ? 'text-[#FFAD00]' : 'text-amber-300'}`}>L1: {l1Rate}%</span>
            <span className="mx-1.5 opacity-40">•</span>
            <span className="text-white/90 font-semibold">L2: {l2Rate}%</span>
            <span className="mx-1.5 opacity-40">•</span>
            <span className="text-white/90 font-semibold">L3: {l3Rate}%</span>
          </p>

          {/* Premium Brushed-Glass Code Strip */}
          <div className={`p-2 rounded-2xl border flex items-center justify-between gap-2 ${
            isFamApp
              ? 'bg-[#09090C]/90 border-white/[0.1]'
              : 'rounded-xl bg-black/25 backdrop-blur-md border-white/15'
          }`}>
            <div className="pl-1.5 min-w-0">
              <span className={`text-[9.5px] uppercase tracking-wider font-bold block leading-none ${
                isFamApp ? 'text-[#8E8E93]' : 'text-purple-200/75'
              }`}>Referral Code</span>
              <span className="font-mono text-sm font-black text-white tracking-widest block mt-0.5 truncate">
                {refCode}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={handleCopyCode}
                className={`px-3 py-1.5 font-extrabold text-xs active:scale-95 transition-all flex items-center gap-1 ${
                  isFamApp
                    ? 'rounded-full bg-gradient-to-r from-[#FFAD00] to-[#F97316] hover:brightness-110 text-black shadow-[0_4px_14px_rgba(255,173,0,0.28)]'
                    : 'rounded-lg bg-white hover:bg-purple-50 text-[#3B1278] shadow-sm'
                }`}
              >
                {copied ? <Check className={`w-3.5 h-3.5 ${isFamApp ? 'text-black' : 'text-emerald-600'}`} /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>

              <button
                onClick={handleWhatsAppShare}
                className={`px-3 py-1.5 font-extrabold text-xs active:scale-95 transition-all flex items-center gap-1.5 ${
                  isFamApp
                    ? 'rounded-full bg-[#0E1915] hover:bg-[#13241E] text-[#4FD6A8] border border-[#02B377]/45'
                    : 'rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white shadow-sm'
                }`}
                title="Share on WhatsApp"
              >
                <WhatsAppLogo className="w-4 h-4 shrink-0" />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
