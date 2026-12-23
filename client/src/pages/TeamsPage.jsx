import React, { useState, useEffect } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { useApp } from '../context/AppContext';
import { apiService } from '../services/apiService';
import { 
  Users, Copy, Check, Share2, Gift, Crown, Layers, Coins, Sparkles
} from 'lucide-react';
import { TelegramLogo, WhatsAppLogo } from '../components/common/BrandIcons';

export const TeamsPage = () => {
  const { user, marketSettings, isDark, isFamApp, themeTokens, showToast } = useApp();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedTier, setSelectedTier] = useState('ALL'); // 'ALL' | '1' | '2' | '3'
  const [refData, setRefData] = useState({
    totalCount: 0,
    totalEarnings: 0,
    l1Count: 0,
    l2Count: 0,
    l3Count: 0,
    l1Earnings: 0,
    l2Earnings: 0,
    l3Earnings: 0,
    members: [],
  });

  // Unique Permanent Referral Code & Clean Invitation Link
  const referralCode = (user?.referralCode || user?.uid || 'FP10001').toUpperCase();
  const baseUrl =
    typeof window !== 'undefined' && !/vercel\.app$/i.test(window.location.hostname)
      ? window.location.origin
      : 'https://thefampay.com';
  const referralUrl = `${baseUrl}/register?ref=${referralCode}`;

  useEffect(() => {
    let initial = true;
    const fetchReferralDownline = async () => {
      if (!user?.id) return;
      try {
        if (initial) setLoading(true);
        const res = await apiService.getUserReferrals(user.id);
        if (res.success && res.data) {
          setRefData(res.data);
        }
      } catch (err) {
        console.warn('Referrals fetch notice:', err.message);
      } finally {
        if (initial) {
          initial = false;
          setLoading(false);
        }
      }
    };

    fetchReferralDownline();
    let refInFlight = false;
    const interval = setInterval(async () => {
      if (document.visibilityState === 'hidden' || refInFlight) return;
      refInFlight = true;
      try {
        await fetchReferralDownline();
      } finally {
        refInFlight = false;
      }
    }, 8000);
    const onFocus = () => fetchReferralDownline();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [user?.id]);

  const copyCodeOnly = () => {
    navigator.clipboard.writeText(referralCode);
    setCopiedCode(true);
    showToast(`Referral code ${referralCode} copied!`, 'info');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyFullLink = () => {
    navigator.clipboard.writeText(referralUrl);
    setCopiedLink(true);
    showToast('Referral link copied to clipboard!', 'info');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const shareViaWhatsApp = () => {
    const text = `Join The FamPay with my invitation link and trade digital tokens with 24/7 instant UPI withdrawals!\n\nReferral Code: *${referralCode}*\nLink: ${referralUrl}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  const shareViaTelegram = () => {
    const text = `Join The FamPay with my invitation link! Referral Code: ${referralCode}`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(referralUrl)}&text=${encodeURIComponent(text)}`, '_blank');
  };

  const cardStyle = themeTokens.card;
  const subBoxStyle = themeTokens.subBox;

  const filteredMembers = selectedTier === 'ALL' 
    ? refData.members 
    : refData.members.filter(m => m.level === Number(selectedTier));

  const l1Rate = Number(refData?.rates?.l1Percent ?? marketSettings?.l1Percent ?? 30);
  const l2Rate = Number(refData?.rates?.l2Percent ?? marketSettings?.l2Percent ?? 10);
  const l3Rate = Number(refData?.rates?.l3Percent ?? marketSettings?.l3Percent ?? 5);

  const tierCards = [
    {
      id: '1',
      title: 'Level 1 (Direct)',
      rate: `${l1Rate}%`,
      count: refData.l1Count || 0,
      earnings: refData.l1Earnings || 0,
      Icon: Crown,
      iconTone: 'text-amber-500 bg-amber-500/15 border-amber-500/30',
      rateColor: 'text-amber-500',
      ringActive: 'border-amber-500 ring-2 ring-amber-500/30',
    },
    {
      id: '2',
      title: 'Level 2',
      rate: `${l2Rate}%`,
      count: refData.l2Count || 0,
      earnings: refData.l2Earnings || 0,
      Icon: Users,
      iconTone: isFamApp ? 'text-[#4FD6A8] bg-[#02B377]/15 border-[#02B377]/30' : 'text-purple-500 bg-purple-500/15 border-purple-500/30',
      rateColor: isFamApp ? 'text-[#4FD6A8]' : 'text-purple-600 dark:text-purple-400',
      ringActive: isFamApp ? 'border-[#FFAD00] ring-2 ring-[#FFAD00]/30' : 'border-purple-500 ring-2 ring-purple-500/30',
    },
    {
      id: '3',
      title: 'Level 3',
      rate: `${l3Rate}%`,
      count: refData.l3Count || 0,
      earnings: refData.l3Earnings || 0,
      Icon: Layers,
      iconTone: 'text-sky-500 bg-sky-500/15 border-sky-500/30',
      rateColor: 'text-sky-500',
      ringActive: 'border-sky-500 ring-2 ring-sky-500/30',
    },
  ];

  return (
    <AppShell title="Refer & Earn">
      <div className="p-4 space-y-4 max-w-lg mx-auto">

        {/* 1. Hero Referral Header Card */}
        <div className={`rounded-3xl p-5 text-white shadow-xl relative overflow-hidden transition-all duration-200 ${themeTokens.heroCard}`}>
          {isFamApp && (
            <>
              <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#FFAD00]/55 to-transparent pointer-events-none" />
              <div className="absolute -top-14 -right-12 w-36 h-36 rounded-full bg-[#FFAD00]/12 blur-2xl pointer-events-none" />
            </>
          )}
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-2">
              <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1.5 border ${
                isFamApp
                  ? 'bg-[#FFAD00]/15 border-[#FFAD00]/35 text-[#FFAD00]'
                  : 'bg-white/20 backdrop-blur-md text-purple-100 border-white/20'
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Affiliate Program
              </span>
              <span className={`text-xs font-black ${isFamApp ? 'text-[#4FD6A8]' : 'text-amber-300'}`}>
                Instant Payouts
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white leading-tight">
              Invite Friends, Earn 3-Tier Commissions
            </h2>
            <p className={`text-xs mt-1 font-medium leading-relaxed ${isFamApp ? 'text-[#A1A1AA]' : 'text-purple-100/90'}`}>
              Earn lifetime commission on every downline INR deposit: {l1Rate}% direct, {l2Rate}% tier-2, and {l3Rate}% tier-3.
            </p>

            <div className={`grid grid-cols-2 gap-2.5 mt-4 pt-3 border-t ${isFamApp ? 'border-white/[0.08]' : 'border-white/15'}`}>
              <div className={`rounded-2xl p-2.5 text-center border ${
                isFamApp ? 'bg-[#0B0B0F]/80 border-white/[0.08]' : 'bg-white/10 backdrop-blur-md border-white/15'
              }`}>
                <span className={`text-[10px] font-bold block uppercase tracking-wider ${isFamApp ? 'text-[#9CA3AF]' : 'text-purple-200'}`}>
                  Total Downline
                </span>
                <span className="text-lg font-black text-white mt-0.5 block tabular-nums">{refData.totalCount} Members</span>
              </div>
              <div className={`rounded-2xl p-2.5 text-center border ${
                isFamApp ? 'bg-[#0B0B0F]/80 border-[#FFAD00]/25' : 'bg-white/10 backdrop-blur-md border-white/15'
              }`}>
                <span className={`text-[10px] font-bold block uppercase tracking-wider ${isFamApp ? 'text-[#9CA3AF]' : 'text-purple-200'}`}>
                  Commission Earned
                </span>
                <span className={`text-lg font-black mt-0.5 block tabular-nums ${isFamApp ? 'text-[#FFAD00]' : 'text-amber-300'}`}>
                  ₹{Number(user?.referralEarnings || refData.totalEarnings || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Permanent Unique Referral Code & Quick Share Box */}
        <div className={`rounded-3xl p-4 sm:p-5 border space-y-3 ${cardStyle}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isFamApp ? 'bg-[#FFAD00]' : 'bg-purple-600'}`}></div>
              <h3 className="text-xs font-black tracking-tight">Your Permanent Referral Code</h3>
            </div>
            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
              isFamApp ? 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/30' : isDark ? 'bg-purple-900/30 text-purple-300 border border-purple-800/40' : 'bg-purple-50 text-[#6D28D9] border border-purple-200'
            }`}>
              Unique &amp; Lifetime
            </span>
          </div>
          
          <div className={`flex items-center justify-between p-3.5 rounded-2xl border ${subBoxStyle}`}>
            <div className="min-w-0">
              <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Invite Code</span>
              <span className={`text-lg font-mono font-black tracking-wider block truncate ${isFamApp ? 'text-[#FFAD00]' : 'text-[#6D28D9] dark:text-purple-300'}`}>
                {referralCode}
              </span>
            </div>
            <button
              type="button"
              onClick={copyCodeOnly}
              className={`font-black px-4 py-2 text-xs flex items-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer shrink-0 ${
                isFamApp
                  ? 'rounded-full bg-gradient-to-r from-[#FFAD00] to-[#F97316] hover:brightness-110 text-black shadow-[0_6px_16px_rgba(255,173,0,0.28)]'
                  : 'rounded-xl bg-[#6D28D9] hover:bg-purple-700 text-white'
              }`}
            >
              {copiedCode ? <Check className={`w-4 h-4 ${isFamApp ? 'text-black' : 'text-emerald-300'}`} /> : <Copy className="w-4 h-4" />}
              <span>{copiedCode ? 'Copied!' : 'Copy Code'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={shareViaWhatsApp}
              className={`py-3 px-3 rounded-2xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-2.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                isDark || isFamApp
                  ? 'bg-gradient-to-br from-[#132E1D] to-[#0A1810] hover:brightness-115 text-white border border-[#25D366]/45 shadow-[0_8px_20px_rgba(37,211,102,0.16)]'
                  : 'bg-[#16A34A] hover:bg-[#15803D] text-white shadow-md shadow-emerald-950/20'
              }`}
            >
              {isDark || isFamApp ? (
                <WhatsAppLogo className="w-6 h-6 shrink-0 drop-shadow-[0_2px_6px_rgba(37,211,102,0.45)]" />
              ) : (
                <WhatsAppLogo variant="mono" className="w-5 h-5 shrink-0 text-white" />
              )}
              <span>Share WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={shareViaTelegram}
              className={`py-3 px-3 rounded-2xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-2.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                isDark || isFamApp
                  ? 'bg-gradient-to-br from-[#0F273A] to-[#081521] hover:brightness-115 text-white border border-[#2AABEE]/45 shadow-[0_8px_20px_rgba(42,171,238,0.16)]'
                  : 'bg-[#229ED9] hover:bg-[#1B8BC0] text-white shadow-md shadow-sky-950/20'
              }`}
            >
              {isDark || isFamApp ? (
                <TelegramLogo className="w-6 h-6 shrink-0 drop-shadow-[0_2px_6px_rgba(42,171,238,0.45)]" />
              ) : (
                <TelegramLogo variant="mono" className="w-5 h-5 shrink-0 text-white" />
              )}
              <span>Share Telegram</span>
            </button>
          </div>

          <button
            type="button"
            onClick={copyFullLink}
            className={`w-full py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${themeTokens.secondaryBtn}`}
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            <span>{copiedLink ? 'Link Copied to Clipboard!' : 'Copy Full Invitation Link'}</span>
          </button>
        </div>

        {/* 3. 3-Tier Commission Structure */}
        <div className={`rounded-3xl p-4 sm:p-5 border space-y-3 ${cardStyle}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className={`text-xs font-black truncate ${themeTokens.accentText}`}>
              3-Tier Commission Structure
            </h3>
            <span className={`text-[10px] font-bold shrink-0 ${themeTokens.positiveText}`}>Auto-Credited</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {tierCards.map((tier) => {
              const TierIcon = tier.Icon;
              const active = selectedTier === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setSelectedTier(active ? 'ALL' : tier.id)}
                  className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer active:scale-95 flex flex-col items-center ${
                    active ? tier.ringActive : ''
                  } ${subBoxStyle}`}
                >
                  <div className={`w-7 h-7 rounded-xl border flex items-center justify-center mb-1.5 ${tier.iconTone}`}>
                    <TierIcon className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold block truncate w-full">{tier.title}</span>
                  <span className={`text-base font-black block mt-0.5 leading-tight ${tier.rateColor}`}>{tier.rate}</span>
                  <span className="text-[10px] font-bold text-slate-400 block mt-0.5 tabular-nums">
                    {tier.count} {tier.count === 1 ? 'user' : 'users'}
                  </span>
                  {Number(tier.earnings) > 0 && (
                    <span className="text-[9.5px] font-mono font-black text-emerald-500 block mt-0.5 tabular-nums">
                      +₹{Number(tier.earnings).toLocaleString('en-IN')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Team Downline List with Tier Filter */}
        <div className={`rounded-3xl p-4 sm:p-5 border space-y-3.5 ${cardStyle}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${themeTokens.accentIconBox}`}>
                <Users className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-black">Downline Team Members</h4>
            </div>
            <span className={`text-[11px] font-bold ${themeTokens.accentText}`}>
              {filteredMembers.length} {selectedTier === 'ALL' ? 'Total' : `Tier ${selectedTier}`}
            </span>
          </div>

          {/* Tier Filter Pills */}
          <div className="grid grid-cols-4 gap-1.5 text-xs font-bold">
            {[
              { id: 'ALL', label: `All (${refData.totalCount})` },
              { id: '1', label: `L1 • ${l1Rate}% (${refData.l1Count})` },
              { id: '2', label: `L2 • ${l2Rate}% (${refData.l2Count})` },
              { id: '3', label: `L3 • ${l3Rate}% (${refData.l3Count})` }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedTier(tab.id)}
                className={`px-1.5 py-1.5 rounded-xl border text-[10px] font-black transition-all cursor-pointer whitespace-nowrap text-center truncate active:scale-95 ${
                  selectedTier === tab.id
                    ? isFamApp
                      ? 'bg-[#FFAD00] text-black border-[#FFAD00] shadow-sm'
                      : 'bg-[#6D28D9] text-white border-[#6D28D9] shadow-sm'
                    : isFamApp
                      ? 'bg-[#0B0B0F] border-white/[0.08] text-[#9CA3AF] hover:text-white'
                      : isDark ? 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-white' : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading downline records...</div>
          ) : filteredMembers.length === 0 ? (
            <div className={`p-6 text-center rounded-2xl border space-y-2 ${subBoxStyle}`}>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center mx-auto ${themeTokens.accentIconBox}`}>
                <Users className="w-5 h-5" />
              </div>
              <h5 className="text-xs font-bold">
                {selectedTier === 'ALL' ? 'No Team Members Yet' : `No Level ${selectedTier} Members Yet`}
              </h5>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto leading-relaxed">
                Share your unique referral code or link with friends. When they register and deposit INR, they appear here and commissions credit automatically!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredMembers.map((member) => (
                <div 
                  key={member.id} 
                  className={`p-3.5 rounded-2xl border transition-all flex flex-col gap-2 ${subBoxStyle}`}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-xl font-black flex items-center justify-center text-xs shadow-xs ${
                        isFamApp ? 'bg-gradient-to-br from-[#FFAD00] to-[#F97316] text-black' : 'bg-purple-600 text-white'
                      }`}>
                        {member.name?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <span className={`font-black text-xs block ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          {member.name}
                        </span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${
                            member.level === 1 
                              ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30' 
                              : member.level === 2 
                              ? isFamApp ? 'bg-[#02B377]/15 text-[#4FD6A8] border border-[#02B377]/30' : 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30'
                              : 'bg-sky-500/15 text-sky-500 border border-sky-500/30'
                          }`}>
                            Level {member.level} • {member.commissionRate}%
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {member.maskedPhone}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-black text-emerald-500 block tabular-nums">
                        +₹{Number(member.commissionEarned || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                      <span className="text-[9px] font-bold text-slate-400 block mt-0.5">
                        Commission Earned
                      </span>
                    </div>
                  </div>

                  {/* Subline Details: Total Deposited & Join Date */}
                  <div className={`flex items-center justify-between pt-2 border-t text-[10px] text-slate-400 font-medium ${themeTokens.divider}`}>
                    <span>
                      Total Deposits: <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>₹{Number(member.totalDeposited || 0).toLocaleString('en-IN')}</strong>
                    </span>
                    <span>
                      Joined {new Date(member.joinedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 5. How Referral System Works Guide */}
        <div className={`rounded-3xl p-4 sm:p-5 border space-y-3 ${cardStyle}`}>
          <h4 className="text-xs font-black flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>How The FamPay Multi-Tier Program Works</span>
          </h4>

          <div className="space-y-2.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            {[
              {
                step: '1',
                Icon: Share2,
                title: 'Share Your Link:',
                desc: 'Send your permanent code or invite link via WhatsApp or Telegram.',
              },
              {
                step: '2',
                Icon: Coins,
                title: 'Friends Deposit INR:',
                desc: 'When they deposit INR to purchase tokens, our system tracks it live.',
              },
              {
                step: '3',
                Icon: Gift,
                title: 'Instant Commission:',
                desc: `${l1Rate}% from Level 1, ${l2Rate}% from Level 2, and ${l3Rate}% from Level 3 credits automatically!`,
              },
            ].map((row) => {
              const RowIcon = row.Icon;
              return (
                <div key={row.step} className={`p-3 rounded-2xl border flex items-start gap-3 ${subBoxStyle}`}>
                  <div className={`w-7 h-7 rounded-xl font-black text-[11px] flex items-center justify-center shrink-0 ${
                    isFamApp ? 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/30' : 'bg-purple-600/15 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                  }`}>
                    <RowIcon className="w-3.5 h-3.5" />
                  </div>
                  <p className="leading-relaxed">
                    <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{row.step}. {row.title}</strong> {row.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </AppShell>
  );
};
