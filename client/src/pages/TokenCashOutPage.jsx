import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { ModalPortal } from '../components/common/ModalPortal';
import { SecurityPinModal } from '../components/common/SecurityPinModal';
import { PinSlotInput } from '../components/common/PinSlotInput';
import { apiService } from '../services/apiService';
import { computeWalletBreakdown } from '../utils/balanceUtils';
import {
  Copy,
  Check,
  Wallet,
  Clock,
  ReceiptText,
  Lock,
  ShieldCheck,
  Power,
  Loader2,
} from 'lucide-react';

const STATUS_TABS = ['Pending', 'Submitted', 'Success', 'Timeout', 'All'];

function formatOrderTimestamp(raw) {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}:${ss}`;
}

export const TokenCashOutPage = () => {
  const { user, portfolio, transactions, sellRequests, refreshUserData, isDark, isFamApp, themeTokens, showToast, setWarningModal } = useApp();
  const [statusFilter, setStatusFilter] = useState('All');
  const [copiedId, setCopiedId] = useState('');
  const [autoSellEnabled, setAutoSellEnabled] = useState(Boolean(user?.autoSellEnabled));
  const [togglingAutoSell, setTogglingAutoSell] = useState(false);

  // Security PIN Gate for Selling ON
  const [pinVerified, setPinVerified] = useState(false);
  const [showPinSetupModal, setShowPinSetupModal] = useState(false);
  const [showPinVerifyModal, setShowPinVerifyModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);

  useEffect(() => {
    if (!user?.id || pinVerified) return;
    if (user?.pinLocked) {
      setShowPinVerifyModal(false);
      setShowPinSetupModal(false);
      return;
    }
    if (!user?.hasPin) {
      setShowPinSetupModal(true);
      setShowPinVerifyModal(false);
    } else {
      setPinInput('');
      setShowPinVerifyModal(true);
      setShowPinSetupModal(false);
    }
  }, [user?.id, user?.hasPin, user?.pinLocked, pinVerified]);

  useEffect(() => {
    if (!user?.id || !pinVerified) return;
    let active = true;
    apiService
      .getAutoSellStatus(user.id)
      .then((res) => {
        if (!active || !res?.success) return;
        setAutoSellEnabled(Boolean(res.autoSellEnabled));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user?.id, pinVerified]);

  const handleToggleAutoSell = async () => {
    if (!user?.id || togglingAutoSell) return;
    const nextState = !autoSellEnabled;
    if (nextState && user.fundLocked) {
      const manualWarning = String(user?.unlockRequirement?.note || '').trim();
      setWarningModal({
        isOpen: true,
        title: '⚠️ Account Fund Locked',
        message: user?.unlockRequirement?.enabled
          ? (manualWarning || `Your account funds are locked. Pay ₹${Number(user.unlockRequirement.amount || 500).toLocaleString('en-IN')} using the QR / UPI below and upload proof to unlock.`)
          : 'Your account funds have been locked by administration. Complete verification tasks or contact support to unlock.',
        actionText: user?.unlockRequirement?.enabled ? 'Submit Unlock Proof' : 'Complete Verification',
      });
      return;
    }
    setTogglingAutoSell(true);
    try {
      const res = await apiService.toggleAutoSell(user.id, nextState);
      if (res?.success) {
        setAutoSellEnabled(Boolean(res.autoSellEnabled));
        showToast(res.message || (nextState ? 'Auto Selling is now LIVE!' : 'Auto Selling paused.'), nextState ? 'success' : 'info');
        if (refreshUserData) refreshUserData(user.id).catch(() => {});
      } else {
        setAutoSellEnabled(false);
        const msg = res?.blockReason || res?.message || 'Unable to update Auto Selling.';
        if (/fund\s*locked/i.test(msg)) {
          let freshUser = user;
          if (refreshUserData) {
            const refreshed = await refreshUserData(user.id).catch(() => null);
            if (refreshed) freshUser = refreshed;
          }
          const req = freshUser?.unlockRequirement || user?.unlockRequirement;
          const manualWarning = String(req?.note || '').trim();
          setWarningModal({
            isOpen: true,
            title: '⚠️ Account Fund Locked',
            message: req?.enabled
              ? (manualWarning || `Your account funds are locked. Pay ₹${Number(req.amount || 500).toLocaleString('en-IN')} using the QR / UPI below and upload proof to unlock.`)
              : msg,
            actionText: req?.enabled ? 'Submit Unlock Proof' : 'Complete Verification',
          });
        } else {
          showToast(msg, 'error');
        }
      }
    } catch {
      showToast('Network error updating Auto Selling. Try again.', 'error');
    } finally {
      setTogglingAutoSell(false);
    }
  };

  const handleVerifySellPin = async (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      showToast('Please enter your 4-digit Security PIN!', 'error');
      return;
    }
    setVerifyingPin(true);
    try {
      const res = await apiService.verifyPin(user.id, pinInput);
      if (res?.success) {
        setShowPinVerifyModal(false);
        setPinInput('');
        setPinVerified(true);
      } else if (res?.needsPinSetup) {
        setShowPinVerifyModal(false);
        setShowPinSetupModal(true);
      } else {
        showToast(res?.message || 'Incorrect Security PIN!', 'error');
        setPinInput('');
        if (res?.pinLocked) {
          setShowPinVerifyModal(false);
          if (refreshUserData) refreshUserData(user.id).catch(() => {});
        }
      }
    } catch {
      showToast('Network error verifying PIN. Try again.', 'error');
    } finally {
      setVerifyingPin(false);
    }
  };

  const {
    spendableBalance,
    inTransactionTotal,
    pendingOrderCount,
    fullWalletBalance,
    orderItems,
  } = useMemo(
    () => computeWalletBreakdown({ user, portfolio, transactions, sellRequests }),
    [user, portfolio, transactions, sellRequests]
  );

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'All') return orderItems;
    return orderItems.filter((item) => item.bucket === statusFilter);
  }, [orderItems, statusFilter]);

  const handleCopyCode = (code) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedId(code);
    showToast(`Copied code: ${code}`, 'info');
    setTimeout(() => setCopiedId(''), 1800);
  };

  const getStatusBadge = (bucket) => {
    if (bucket === 'Success') {
      return isFamApp
        ? 'bg-[#02B377]/15 text-[#4FD6A8] border border-[#02B377]/35'
        : isDark
        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
        : 'bg-emerald-50 text-emerald-600 border border-emerald-200/80';
    }
    if (bucket === 'Submitted') {
      return isFamApp
        ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
        : isDark
        ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
        : 'bg-sky-50 text-sky-600 border border-sky-200/80';
    }
    if (bucket === 'Timeout') {
      return isFamApp
        ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
        : isDark
        ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
        : 'bg-rose-50 text-rose-600 border border-rose-200/80';
    }
    return isFamApp
      ? 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/35'
      : isDark
      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
      : 'bg-amber-50 text-amber-600 border border-amber-200/80';
  };

  return (
    <AppShell title="Sell Orders">
      {!pinVerified ? (
        <div className="px-4 py-10 max-w-sm mx-auto animate-fade-up">
          <div className={`p-6 rounded-3xl border text-center space-y-4 ${themeTokens.card}`}>
            <div className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center border ${themeTokens.accentIconBox}`}>
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-black">
                {user?.pinLocked
                  ? 'Security PIN Locked'
                  : !user?.hasPin
                  ? 'Set Your Security PIN'
                  : 'Security PIN Required'}
              </h3>
              <p className={`text-xs mt-1 leading-relaxed ${themeTokens.mutedText}`}>
                {user?.pinLocked
                  ? 'Your PIN is locked due to 3 wrong attempts in 24 hours. Contact Admin to reset.'
                  : !user?.hasPin
                  ? 'Set up your 4-digit Security PIN first to access Auto Selling.'
                  : 'Enter your 4-digit Security PIN to access Auto Selling.'}
              </p>
            </div>
            {!user?.pinLocked && (
              <button
                type="button"
                onClick={() => (!user?.hasPin ? setShowPinSetupModal(true) : setShowPinVerifyModal(true))}
                className={`w-full py-3 font-black text-xs active:scale-95 transition-all flex items-center justify-center gap-1.5 ${
                  isFamApp ? 'rounded-full' : 'rounded-2xl'
                } ${themeTokens.primaryBtn}`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{!user?.hasPin ? 'Set Up PIN' : 'Enter Security PIN'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
      <div className="px-4 py-4 space-y-4 max-w-lg mx-auto animate-fade-up">

        {/* 1. Balance Summary Banner: Available Balance vs In Transaction Total */}
        <div className={`rounded-3xl p-4 border relative overflow-hidden ${themeTokens.heroCard}`}>
          {isFamApp && (
            <>
              <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#FFAD00]/55 to-transparent pointer-events-none" />
              <div className="absolute -top-12 -right-12 w-32 h-32 rounded-full bg-[#02B377]/12 blur-2xl pointer-events-none" />
            </>
          )}

          <div className="relative z-10 grid grid-cols-2 gap-2.5">
            <div className={`p-3 rounded-2xl border ${
              isFamApp ? 'bg-[#0B0B0F]/85 border-white/[0.08]' : 'bg-white/10 border-white/15 backdrop-blur-sm'
            }`}>
              <div className="flex items-center gap-1.5">
                <Wallet className={`w-3.5 h-3.5 ${isFamApp ? 'text-[#4FD6A8]' : 'text-emerald-300'}`} />
                <span className={`text-[10px] font-bold uppercase tracking-wider ${
                  isFamApp ? 'text-[#9CA3AF]' : 'text-purple-100/80'
                }`}>
                  Available Balance
                </span>
              </div>
              <p className="text-xl font-black text-white tracking-tight mt-1 tabular-nums">
                ₹{spendableBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>

            <div className={`p-3 rounded-2xl border ${
              isFamApp ? 'bg-[#0B0B0F]/85 border-[#FFAD00]/30' : 'bg-white/10 border-amber-300/25 backdrop-blur-sm'
            }`}>
              <div className="flex items-center gap-1.5">
                <Clock className={`w-3.5 h-3.5 ${isFamApp ? 'text-[#FFAD00]' : 'text-amber-300'}`} />
                <span className={`text-[10px] font-bold uppercase tracking-wider ${
                  isFamApp ? 'text-[#9CA3AF]' : 'text-purple-100/80'
                }`}>
                  In Transaction
                </span>
              </div>
              <p className={`text-xl font-black tracking-tight mt-1 tabular-nums ${
                isFamApp ? 'text-[#FFAD00]' : 'text-amber-300'
              }`}>
                ₹{inTransactionTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <span className={`text-[9.5px] font-bold block mt-0.5 ${
                isFamApp ? 'text-[#9CA3AF]' : 'text-purple-100/75'
              }`}>
                {pendingOrderCount} {pendingOrderCount === 1 ? 'order pending' : 'orders pending'}
              </span>
            </div>
          </div>

          <div className={`relative z-10 mt-3 pt-2.5 border-t flex items-center justify-between text-[11px] font-bold ${
            isFamApp ? 'border-white/[0.08] text-[#9CA3AF]' : 'border-white/15 text-purple-100/85'
          }`}>
            <span>Full Home Display Balance:</span>
            <span className="font-mono font-black text-white">
              ₹{fullWalletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* 1.5 Auto Selling Control */}
        <div
          className={`rounded-3xl p-4 border flex items-center justify-between gap-3 transition-all ${
            autoSellEnabled
              ? isFamApp
                ? 'bg-[#0E1915] border-[#02B377]/45 shadow-[0_0_24px_rgba(2,179,119,0.12)]'
                : isDark
                ? 'bg-emerald-950/35 border-emerald-500/40'
                : 'bg-emerald-50/90 border-emerald-200'
              : themeTokens.card
          }`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  autoSellEnabled
                    ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                    : 'bg-slate-400/60'
                }`}
              />
              <h3 className={`text-sm font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Auto Selling
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider ${
                  autoSellEnabled
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/35'
                    : isDark
                    ? 'bg-white/[0.06] text-slate-400 border border-white/10'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
              >
                {autoSellEnabled ? 'ON' : 'OFF'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={togglingAutoSell}
            onClick={handleToggleAutoSell}
            className={`shrink-0 px-4 py-2.5 font-black text-xs flex items-center gap-1.5 active:scale-95 transition-all disabled:opacity-60 ${
              isFamApp ? 'rounded-full' : 'rounded-2xl'
            } ${
              autoSellEnabled
                ? isDark
                  ? 'bg-rose-500/18 hover:bg-rose-500/28 text-rose-300 border border-rose-500/35'
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200'
                : isFamApp
                ? 'bg-[#02B377] hover:bg-[#03c986] text-[#05140E] shadow-[0_6px_18px_rgba(2,179,119,0.28)]'
                : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm'
            }`}
          >
            {togglingAutoSell ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Power className="w-3.5 h-3.5" />
            )}
            <span>{autoSellEnabled ? 'Turn OFF' : 'Auto Sell'}</span>
          </button>
        </div>

        {/* 2. Online Sell Orders Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3.5 py-2 rounded-xl border text-[11.5px] font-black whitespace-nowrap transition-all active:scale-95 shrink-0 ${
                  active
                    ? isFamApp
                      ? 'bg-[#FFAD00]/18 border-[#FFAD00] text-[#FFAD00] shadow-[0_0_12px_rgba(255,173,0,0.18)]'
                      : isDark
                      ? 'bg-emerald-500/18 border-emerald-500 text-emerald-400'
                      : 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs'
                    : isFamApp
                    ? 'bg-[#111116] border-white/[0.08] text-[#9CA3AF] hover:text-white'
                    : isDark
                    ? 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* 3. Online Transaction / Sell Orders Feed */}
        {filteredOrders.length === 0 ? (
          <div className={`p-10 rounded-3xl border text-center space-y-2 ${themeTokens.card}`}>
            <div className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border ${
              isFamApp ? 'bg-[#FFAD00]/12 border-[#FFAD00]/25 text-[#FFAD00]' : 'bg-emerald-500/12 border-emerald-500/20 text-emerald-500'
            }`}>
              <ReceiptText className="w-6 h-6" />
            </div>
            <p className={`text-sm font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
              No {statusFilter === 'All' ? 'Online Sell' : statusFilter} Orders Yet
            </p>
            <p className={`text-xs ${themeTokens.mutedText}`}>
              Your online sell and transaction orders will appear here live.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border space-y-2.5 transition-all ${themeTokens.card}`}
              >
                {/* Row 1: Order Code + Copy | Status Dot Badge */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`text-xs font-bold truncate ${
                      isFamApp ? 'text-[#4FD6A8]' : isDark ? 'text-emerald-400' : 'text-emerald-700'
                    }`}>
                      Order Code: <span className="font-mono">{item.code}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(item.code)}
                      className={`p-1 rounded-lg border shrink-0 active:scale-95 transition-all ${
                        isFamApp
                          ? 'bg-[#02B377]/12 border-[#02B377]/25 text-[#4FD6A8]'
                          : isDark
                          ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-400'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-600'
                      }`}
                      title="Copy Order Code"
                    >
                      {copiedId === item.code ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>

                  <span className={`px-2.5 py-0.5 rounded-lg text-[10.5px] font-black shrink-0 ${getStatusBadge(item.bucket)}`}>
                    • {item.bucket}
                  </span>
                </div>

                {/* Row 2: Highlighted Amount Band */}
                <div className={`px-3 py-2 rounded-xl flex items-center justify-between ${
                  item.bucket === 'Success'
                    ? isDark
                      ? 'bg-gradient-to-r from-emerald-500/15 via-emerald-500/5 to-transparent'
                      : 'bg-gradient-to-r from-emerald-100/80 via-emerald-50/40 to-transparent'
                    : item.bucket === 'Pending' || item.bucket === 'Submitted'
                    ? isDark
                      ? 'bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent'
                      : 'bg-gradient-to-r from-amber-100/80 via-amber-50/40 to-transparent'
                    : isDark
                    ? 'bg-gradient-to-r from-rose-500/15 via-rose-500/5 to-transparent'
                    : 'bg-gradient-to-r from-rose-100/80 via-rose-50/40 to-transparent'
                }`}>
                  <span className={`text-lg font-black tabular-nums ${
                    item.bucket === 'Success'
                      ? isDark ? 'text-emerald-400' : 'text-emerald-700'
                      : item.bucket === 'Pending' || item.bucket === 'Submitted'
                      ? isFamApp ? 'text-[#FFAD00]' : isDark ? 'text-amber-400' : 'text-amber-700'
                      : isDark ? 'text-rose-400' : 'text-rose-700'
                  }`}>
                    ₹ {item.amount.toLocaleString('en-IN')}
                  </span>

                  {item.payoutUtr && (
                    <span className={`text-[10px] font-mono ${themeTokens.mutedText}`}>
                      UTR: {item.payoutUtr}
                    </span>
                  )}
                </div>

                {/* Row 3: Timestamp + Green "Sell" Pill */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className={`text-[11px] font-mono ${themeTokens.mutedText}`}>
                    {formatOrderTimestamp(item.createdAt)}
                  </span>

                  <span className={`px-4 py-1 rounded-full text-[11px] font-black shrink-0 border ${
                    isFamApp
                      ? 'bg-[#02B377]/18 text-[#4FD6A8] border-[#02B377]/40'
                      : isDark
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    {item.tag || 'Sell'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* PIN Verification Modal for Selling ON */}
      {showPinVerifyModal && (
        <ModalPortal>
          <div
            onClick={() => setShowPinVerifyModal(false)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-xs max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-6 border shadow-2xl animate-modal-pop ${themeTokens.modalBg}`}
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3 ${themeTokens.accentIconBox}`}>
                <Lock className="w-6 h-6" />
              </div>

              <h3 className="text-center font-black text-base">Enter Security PIN</h3>
              <p className={`text-center text-xs mt-1 ${themeTokens.mutedText}`}>
                Verify your 4-digit Security PIN to open Selling ON.
              </p>

              <form onSubmit={handleVerifySellPin} className="space-y-4 mt-5" autoComplete="off">
                <PinSlotInput
                  label="4-Digit Security PIN"
                  value={pinInput}
                  onChange={setPinInput}
                  enterKeyHint="done"
                  autoFocus
                  isFamApp={isFamApp}
                  isDark={isDark}
                  mutedText={themeTokens.mutedText}
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPinVerifyModal(false)}
                    className={`flex-1 py-3 rounded-2xl font-bold text-xs ${themeTokens.secondaryBtn}`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={verifyingPin}
                    className={`flex-1 py-3 rounded-2xl font-black text-xs active:scale-95 disabled:opacity-50 ${themeTokens.primaryBtn}`}
                  >
                    {verifyingPin ? 'Verifying...' : 'Unlock'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* One-Time Security PIN Setup Modal (when user has no PIN yet) */}
      <SecurityPinModal
        isOpen={showPinSetupModal}
        onClose={() => setShowPinSetupModal(false)}
        onSuccess={() => {
          setShowPinSetupModal(false);
          setPinVerified(true);
        }}
      />
    </AppShell>
  );
};
