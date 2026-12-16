import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { 
  ArrowDownLeft, 
  RefreshCw, 
  ShieldCheck, 
  FileText, 
  ChevronRight, 
  ExternalLink,
  Copy,
  Check,
  Eye,
  EyeOff,
  CircleDollarSign,
  Coins,
  KeyRound,
  X,
  Settings,
  User
} from 'lucide-react';
import { UserAvatar } from '../components/common/UserAvatar';
import { GoldenBannerWatermark, TelegramLogo } from '../components/common/BrandIcons';
import { SecurityPinModal } from '../components/common/SecurityPinModal';
import { ModalPortal } from '../components/common/ModalPortal';
import { computeWalletBreakdown, computeTotalUserEarnings } from '../utils/balanceUtils';
import { apiService } from '../services/apiService';
import { triggerAppInstallOrDownload } from '../utils/installApp';
import { useNavigate } from 'react-router-dom';

export const AssetsPage = () => {
  const { user, portfolio, transactions, sellRequests, marketSettings, appName, apkDownloadUrl, isDark, isFamApp, themeTokens, showToast, refreshUserData, supportLinks } = useApp();
  const navigate = useNavigate();
  const [showTgModal, setShowTgModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [tgInput, setTgInput] = useState(user?.telegramHandle || '');
  const [savingTg, setSavingTg] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [hideEmail, setHideEmail] = useState(() => {
    try { return localStorage.getItem('fampay_hide_email') === '1'; } catch { return false; }
  });

  const maskEmail = (em) => {
    const s = String(em || '').trim();
    const at = s.indexOf('@');
    if (at <= 1) return s;
    const local = s.slice(0, at);
    const domain = s.slice(at);
    return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, Math.max(2, local.length - 2)))}${domain}`;
  };

  const toggleHideEmail = () => {
    setHideEmail(prev => {
      const next = !prev;
      try { localStorage.setItem('fampay_hide_email', next ? '1' : '0'); } catch {}
      return next;
    });
  };

  const copyUid = () => {
    const uidVal = user?.uid || user?.id;
    if (!uidVal) return;
    navigator.clipboard.writeText(uidVal);
    setCopiedUid(true);
    showToast('UID copied!', 'success');
    setTimeout(() => setCopiedUid(false), 2000);
  };

  const {
    spendableBalance: inrBal,
    inTransactionTotal: pendingHoldInr,
    pendingOrderCount: pendingTxCount,
  } = computeWalletBreakdown({ user, portfolio, transactions, sellRequests });

  const l1Rate = Number(marketSettings?.l1Percent ?? 30);
  const l2Rate = Number(marketSettings?.l2Percent ?? 10);
  const l3Rate = Number(marketSettings?.l3Percent ?? 5);

  const handleSaveTelegram = async (e) => {
    e.preventDefault();
    if (!tgInput.trim()) {
      showToast('Please enter your Telegram handle', 'error');
      return;
    }
    setSavingTg(true);
    try {
      const res = await apiService.bindTelegramHandle(user.id, tgInput);
      if (res.success) {
        showToast('Telegram handle bound successfully!', 'success');
        setShowTgModal(false);
        if (refreshUserData) await refreshUserData();
      } else {
        showToast(res.message || 'Failed to bind Telegram handle', 'error');
      }
    } catch {
      showToast('Network error binding handle', 'error');
    } finally {
      setSavingTg(false);
    }
  };

  const tokenBal = Number(user?.tokenBalance ?? portfolio?.tokenBalance ?? 0);
  const totalEarnings = computeTotalUserEarnings({ user, portfolio, transactions });
  const inrDisplay = `₹${inrBal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  const earnDisplay = `₹${totalEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  const getStatSizeClass = (str) =>
    str.length >= 14 ? 'text-xs sm:text-sm' : str.length >= 10 ? 'text-sm sm:text-base' : 'text-lg sm:text-xl';

  return (
    <AppShell title="Assets Center">
      <div className="px-4 py-5 space-y-5 max-w-lg mx-auto">

        {/* 1. Header Profile & Asset Overview Card (Blackish-Gold Shiny Watermark Banner) */}
        <div className={`p-5 rounded-3xl border relative overflow-hidden ${themeTokens.goldenProfileBanner}`}>
          <GoldenBannerWatermark />
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-3">
              <div 
                onClick={() => navigate('/settings')}
                className="cursor-pointer active:scale-95 transition-transform"
                title="Account & Settings"
              >
                <UserAvatar user={user} size="md" showOnlineDot={true} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-black text-amber-50 leading-tight truncate">
                  {user?.fullName || 'The FamPay Member'}
                </h2>
                {(user?.uid || user?.id) && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[11px] font-mono font-black text-amber-200/90">
                      UID: {user?.uid || user?.id}
                    </span>
                    <button
                      type="button"
                      onClick={copyUid}
                      aria-label="Copy UID"
                      title="Copy UID"
                      className="p-1 rounded-md bg-black/40 hover:bg-black/55 text-amber-100 flex items-center justify-center border border-amber-400/25 active:scale-95 transition-all cursor-pointer"
                    >
                      {copiedUid ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-amber-300" />}
                    </button>
                  </div>
                )}
                {user?.email && (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <p className="text-[11px] font-medium text-amber-200/80 truncate max-w-[155px]">
                      {hideEmail ? maskEmail(user.email) : user.email}
                    </p>
                    <button
                      type="button"
                      onClick={toggleHideEmail}
                      className="p-0.5 rounded text-amber-200/75 hover:text-amber-100 transition-colors shrink-0"
                      aria-label={hideEmail ? 'Show email' : 'Hide email'}
                      title={hideEmail ? 'Show email' : 'Hide email'}
                    >
                      {hideEmail ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-400/15 text-amber-200 border border-amber-400/30 whitespace-nowrap shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>VERIFIED</span>
            </span>
          </div>

          {/* Portfolio Balance Stats */}
          <div className="mt-5 pt-4 border-t border-amber-400/15 grid grid-cols-2 gap-3 relative z-10">
            <div className="min-w-0">
              <span className="text-[10px] font-semibold text-amber-200/75 block truncate">Available INR</span>
              <span className={`${getStatSizeClass(inrDisplay)} font-black text-white tracking-tight mt-0.5 block break-words leading-tight tabular-nums`}>
                {inrDisplay}
              </span>
            </div>
            <div className="text-right min-w-0">
              <span className="text-[10px] font-semibold text-amber-200/75 block truncate">Total Earnings</span>
              <span className={`${getStatSizeClass(earnDisplay)} font-black text-amber-300 tracking-tight mt-0.5 block break-words leading-tight tabular-nums`}>
                {earnDisplay}
              </span>
            </div>
          </div>

          {/* In Transaction / Pending Orders Strip */}
          {(pendingHoldInr > 0 || pendingTxCount > 0) && (
            <button
              type="button"
              onClick={() => navigate('/token')}
              className="mt-3 w-full px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-between text-xs text-amber-200 active:scale-[0.99] relative z-10"
            >
              <span className="font-bold">
                In Transaction: ₹{pendingHoldInr.toLocaleString('en-IN')} • {pendingTxCount} Pending {pendingTxCount === 1 ? 'Order' : 'Orders'}
              </span>
              <span className="font-black underline">View →</span>
            </button>
          )}
        </div>

        {/* Telegram Handle Row (PDF §2.9 Tg.No bind) */}
        <div className={`p-4 rounded-3xl border flex items-center justify-between ${
          isFamApp ? 'bg-[#111116] border-white/[0.08]' : isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 flex items-center justify-center shrink-0">
              <TelegramLogo className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Telegram Handle
              </span>
              <span className={`text-xs font-black ${user?.telegramHandle ? (isDark ? 'text-white' : 'text-slate-900') : 'text-slate-500 italic'}`}>
                {user?.telegramHandle || 'Not bound yet'}
              </span>
            </div>
          </div>

          <button
            onClick={() => {
              setTgInput(user?.telegramHandle || '');
              setShowTgModal(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white font-black text-xs transition-all active:scale-95 cursor-pointer"
          >
            {user?.telegramHandle ? 'Edit' : 'Bind'}
          </button>
        </div>

        {/* Support & Telegram Community (Directly below Telegram Handle) */}
        <div className="space-y-2">
          <h3 className={`text-xs font-black uppercase tracking-wider px-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Community & Support
          </h3>

          <div className={`p-4 rounded-3xl border flex items-center justify-between ${themeTokens.card}`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-sky-500/15 flex items-center justify-center">
                <TelegramLogo className="w-7 h-7" />
              </div>
              <div>
                <h4 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Official Telegram VIP</h4>
                <p className="text-[10px] text-slate-400">24/7 dedicated support &amp; live updates</p>
              </div>
            </div>
            {supportLinks?.telegramEnabled !== false && (
            <a
              href={supportLinks?.telegramChannel || supportLinks?.telegramSupport || 'https://t.me/thefampayofficial'}
              target="_blank"
              rel="noreferrer"
              className={`px-3.5 py-1.5 font-black text-xs shadow-md active:scale-95 transition-all flex items-center gap-1 ${
                isFamApp ? 'rounded-full bg-gradient-to-r from-[#FFAD00] to-[#F97316] text-black' : 'rounded-xl bg-blue-500 hover:bg-blue-600 text-white'
              }`}
            >
              Join <ExternalLink className="w-3 h-3" />
            </a>
            )}
          </div>
        </div>

        {/* 2. Action Shortcuts Bar */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            onClick={() => navigate('/deposit')}
            className={`py-2.5 px-1 rounded-2xl border flex flex-col items-center justify-start gap-1.5 transition-all active:scale-95 cursor-pointer min-w-0 ${
              isFamApp ? 'bg-[#111116] border-white/[0.08] hover:border-[#02B377]/50 text-white' : isDark ? 'bg-slate-900/80 border-slate-800 hover:border-purple-600/40 text-slate-100' : 'bg-white border-slate-200 shadow-sm text-slate-900'
            }`}
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black shrink-0 ${
              isFamApp ? 'bg-[#02B377]/15 text-[#4FD6A8] border border-[#02B377]/30' : 'bg-purple-500/15 text-purple-600 dark:text-purple-400'
            }`}>
              <ArrowDownLeft className="w-4 h-4" />
            </div>
            <span className="text-[10px] sm:text-[10.5px] font-black whitespace-nowrap leading-none">Deposit</span>
          </button>

          <button
            onClick={() => navigate('/withdraw')}
            className={`py-2.5 px-1 rounded-2xl border flex flex-col items-center justify-start gap-1.5 transition-all active:scale-95 cursor-pointer min-w-0 ${
              isFamApp ? 'bg-[#111116] border-white/[0.08] hover:border-[#FFAD00]/50 text-white' : isDark ? 'bg-slate-900/80 border-slate-800 hover:border-purple-600/40 text-slate-100' : 'bg-white border-slate-200 shadow-sm text-slate-900'
            }`}
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black shrink-0 ${
              isFamApp ? 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/30' : 'bg-amber-500/15 text-amber-500 dark:text-amber-400'
            }`}>
              <Coins className="w-4 h-4" />
            </div>
            <span className="text-[10px] sm:text-[10.5px] font-black whitespace-nowrap leading-none">Withdraw</span>
          </button>

          <button
            onClick={() => setShowPinModal(true)}
            className={`py-2.5 px-1 rounded-2xl border flex flex-col items-center justify-start gap-1.5 transition-all active:scale-95 cursor-pointer min-w-0 ${
              isFamApp ? 'bg-[#111116] border-white/[0.08] hover:border-purple-400/50 text-white' : isDark ? 'bg-slate-900/80 border-slate-800 hover:border-purple-600/40 text-slate-100' : 'bg-white border-slate-200 shadow-sm text-slate-900'
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 flex items-center justify-center font-black border border-emerald-500/25 shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <span className="text-[10px] sm:text-[10.5px] font-black whitespace-nowrap leading-none">Security PIN</span>
          </button>

          <button
            onClick={() => navigate('/tool')}
            className={`py-2.5 px-1 rounded-2xl border flex flex-col items-center justify-start gap-1.5 transition-all active:scale-95 cursor-pointer min-w-0 ${
              isFamApp ? 'bg-[#111116] border-white/[0.08] hover:border-sky-400/50 text-white' : isDark ? 'bg-slate-900/80 border-slate-800 hover:border-purple-600/40 text-slate-100' : 'bg-white border-slate-200 shadow-sm text-slate-900'
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center font-black border border-sky-400/25 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span className="text-[10px] sm:text-[10.5px] font-black whitespace-nowrap leading-none">Tools</span>
          </button>
        </div>

        {/* 3. Real Financial Records & Ledger */}
        <div className="space-y-2">
          <h3 className={`text-xs font-black uppercase tracking-wider px-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Financial Records
          </h3>

          <div className={`rounded-3xl border overflow-hidden divide-y ${
            isFamApp ? 'bg-[#111116] border-white/[0.08] divide-white/[0.07]' : isDark ? 'bg-slate-900/60 border-slate-800 divide-slate-800' : 'bg-white border-slate-200 divide-slate-100 shadow-sm'
          }`}>
            <div 
              onClick={() => navigate('/settings')}
              className="p-4 flex items-center justify-between cursor-pointer hover:bg-purple-500/5 active:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isFamApp ? 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/25' : 'bg-indigo-500/15 text-indigo-500 dark:text-indigo-400'
                }`}>
                  <Settings className="w-4 h-4" />
                </div>
                <div>
                  <h4 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>App Settings</h4>
                  <p className="text-[10px] text-slate-400">Account info, active devices, security &amp; support</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>

            <div 
              onClick={() => navigate('/history/deposits')}
              className="p-4 flex items-center justify-between cursor-pointer hover:bg-purple-500/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h4 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Deposit History</h4>
                  <p className="text-[10px] text-slate-400">All deposit orders &amp; transaction receipts</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>

            <div 
              onClick={() => navigate('/history/withdrawals')}
              className="p-4 flex items-center justify-between cursor-pointer hover:bg-purple-500/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center">
                  <Coins className="w-4 h-4" />
                </div>
                <div>
                  <h4 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Withdrawal History</h4>
                  <p className="text-[10px] text-slate-400">Track pending and settled UPI payouts</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>

            <div 
              onClick={() => navigate('/history')}
              className="p-4 flex items-center justify-between cursor-pointer hover:bg-purple-500/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 flex items-center justify-center">
                  <RefreshCw className="w-4 h-4" />
                </div>
                <div>
                  <h4 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Full Transaction Ledger</h4>
                  <p className="text-[10px] text-slate-400">All deposits, sell orders, withdrawals &amp; rewards</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>

            <div 
              onClick={() => navigate('/teams')}
              className="p-4 flex items-center justify-between cursor-pointer hover:bg-purple-500/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-500 dark:text-blue-400 flex items-center justify-center">
                  <CircleDollarSign className="w-4 h-4" />
                </div>
                <div>
                  <h4 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Team Commissions</h4>
                  <p className="text-[10px] text-slate-400">{l1Rate}% / {l2Rate}% / {l3Rate}% multi-tier downline earnings</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>

            <div 
              onClick={() => navigate('/tool')}
              className="p-4 flex items-center justify-between cursor-pointer hover:bg-purple-500/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Payout Accounts & Verification</h4>
                  <p className="text-[10px] text-slate-400">Manage approved UPI IDs and bank payout accounts</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>

            <div
              onClick={() => triggerAppInstallOrDownload(apkDownloadUrl, showToast)}
              className="p-4 flex items-center justify-between cursor-pointer hover:bg-amber-500/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/app-icon.png"
                  alt={appName || 'The FamPay'}
                  className="w-9 h-9 rounded-xl object-cover shrink-0 border border-amber-400/30"
                />
                <div>
                  <h4 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Download Official App</h4>
                  <p className="text-[10px] text-slate-400">Install {appName || 'The FamPay'} official Android app</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-500" />
            </div>
          </div>
        </div>

      </div>

      {/* Telegram Handle Bind Modal (PDF §2.9) */}
      {showTgModal && (
        <ModalPortal>
          <div
            onClick={() => setShowTgModal(false)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-6 border shadow-2xl relative space-y-4 animate-modal-pop ${themeTokens.modalBg}`}
            >
            <button
              onClick={() => setShowTgModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-800/40 text-slate-400 hover:text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-sky-500/15 flex items-center justify-center mx-auto">
              <TelegramLogo className="w-8 h-8" />
            </div>

            <div className="text-center">
              <h3 className="font-black text-base">Bind Telegram Username</h3>
              <p className="text-xs text-slate-400 mt-1">
                Enter your Telegram username to connect for priority notifications and agent support.
              </p>
            </div>

            <form onSubmit={handleSaveTelegram} className="space-y-4 pt-1">
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-400 font-black text-sm">@</span>
                <input
                  type="text"
                  required
                  placeholder="your_telegram_username"
                  value={tgInput.replace(/^@/, '')}
                  onChange={(e) => setTgInput(e.target.value)}
                  className={`w-full pl-9 pr-4 py-3 rounded-2xl text-xs font-bold outline-none border transition-all ${
                    isDark ? 'bg-slate-950/80 border-slate-800 focus:border-blue-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowTgModal(false)}
                  className={`flex-1 py-3 rounded-2xl font-bold text-xs ${themeTokens.secondaryBtn}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTg}
                  className={`flex-1 py-3 rounded-2xl font-black text-xs active:scale-95 transition-all disabled:opacity-50 ${themeTokens.primaryBtn}`}
                >
                  {savingTg ? 'Saving...' : 'Save Tg.No'}
                </button>
              </div>
            </form>
            </div>
          </div>
        </ModalPortal>
      )}

      <SecurityPinModal isOpen={showPinModal} onClose={() => setShowPinModal(false)} />

    </AppShell>
  );
};
