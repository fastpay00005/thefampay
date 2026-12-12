import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { apiService } from '../services/apiService';
import { playFamPayChime, playWarningAlertTone } from '../utils/soundEffects';
import {
  ArrowDownLeft, Clock, Copy, Check, ShieldCheck, Upload, Coins,
  Sparkles, QrCode, Building2, Smartphone, ExternalLink, ChevronRight,
  History, CheckCircle2, XCircle, X, Send, Zap, IndianRupee, AlertTriangle, TrendingUp
} from 'lucide-react';

export const DepositPage = () => {
  const { user, isDark, isFamApp, themeTokens, showToast, refreshUserData } = useApp();

  // Rail Switcher: 'INR' | 'CRYPTO'
  const [depositRail, setDepositRail] = useState('INR');
  const [usdtRate, setUsdtRate] = useState(88.5);

  const [packages, setPackages] = useState([]);
  const [allowedPayTools, setAllowedPayTools] = useState([]);
  const [depositConfig, setDepositConfig] = useState({
    timerMinutes: 15,
    reviewTimerMinutes: 10,
    minSellLimit: 500,
    defaultCommissionPercent: 5
  });
  const [cancelInfo, setCancelInfo] = useState({ used: 0, remaining: 3, maxDaily: 3 });
  const [depositHistory, setDepositHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const [activeOrder, setActiveOrder] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  // Cancel Order 10-Second Bilingual Warning Modal
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelWaitSeconds, setCancelWaitSeconds] = useState(10);
  const [cancelling, setCancelling] = useState(false);

  // Tool Picker Modal State (for INR orders)
  const [pickingPackage, setPickingPackage] = useState(null);
  const [selectedTool, setSelectedTool] = useState('');
  const [reserving, setReserving] = useState(false);

  // "Go for Pay" Share/App Sheet Modal
  const [showGoPaySheet, setShowGoPaySheet] = useState(false);

  // Proof submission
  const [utrNumber, setUtrNumber] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [submittingProof, setSubmittingProof] = useState(false);
  const [loading, setLoading] = useState(true);

  // Countdown Timers
  const [timeLeft, setTimeLeft] = useState(0);
  const [reviewTimeLeft, setReviewTimeLeft] = useState(0);

  const loadDepositData = async () => {
    if (!user?.id) return;
    try {
      const [pkgRes, orderRes, settingsRes, txRes] = await Promise.allSettled([
        apiService.getDepositPackages(),
        apiService.getActiveDepositOrder(user.id),
        apiService.getSettings(),
        apiService.getUserTransactions(user.id)
      ]);

      if (pkgRes.status === 'fulfilled' && pkgRes.value?.success) {
        setPackages(pkgRes.value.packages || []);
        if (pkgRes.value.config) {
          setDepositConfig(pkgRes.value.config);
          const tools = pkgRes.value.config.allowedPayTools || [];
          setAllowedPayTools(tools);
          if (tools.length > 0 && !selectedTool) {
            setSelectedTool(tools[0].name);
          }
        }
      }
      if (orderRes.status === 'fulfilled' && orderRes.value?.success) {
        setActiveOrder(orderRes.value.order || null);
        if (orderRes.value.cancelInfo) {
          setCancelInfo(orderRes.value.cancelInfo);
        }
      }
      if (settingsRes.status === 'fulfilled' && settingsRes.value?.settings) {
        const s = settingsRes.value.settings;
        const r = Number(s.rates?.usdtInrRate || s.rates?.marketRate || s.usdtInrRate || 88.5);
        setUsdtRate(r);
      }
      if (txRes.status === 'fulfilled' && txRes.value?.success) {
        const deposits = (txRes.value.transactions || []).filter(t => t.type === 'DEPOSIT');
        setDepositHistory(deposits);
      }
    } catch (e) {
      console.error('Error loading deposit info:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepositData();
  }, [user?.id]);

  // Order Reservation Countdown Timer
  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'RESERVED' || !activeOrder.expiresAt) {
      setTimeLeft(0);
      return;
    }
    const target = new Date(activeOrder.expiresAt).getTime();
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((target - Date.now()) / 1000));
      setTimeLeft(diff);
      if (diff <= 0) {
        showToast('Order lock timer expired. You can pick a new order.', 'info');
        loadDepositData();
      }
    };
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [activeOrder]);

  // Under Review Countdown Timer
  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'SUBMITTED') {
      setReviewTimeLeft(0);
      return;
    }
    const reviewEnd = activeOrder.reviewExpiresAt
      ? new Date(activeOrder.reviewExpiresAt).getTime()
      : new Date(activeOrder.submittedAt || Date.now()).getTime() + (depositConfig.reviewTimerMinutes || 10) * 60 * 1000;

    const updateReview = () => {
      const diff = Math.max(0, Math.floor((reviewEnd - Date.now()) / 1000));
      setReviewTimeLeft(diff);
    };
    updateReview();
    const interval = setInterval(updateReview, 1000);
    return () => clearInterval(interval);
  }, [activeOrder, depositConfig.reviewTimerMinutes]);

  // 10-second countdown inside Cancel Warning Modal
  useEffect(() => {
    if (!showCancelModal) return;
    if (cancelWaitSeconds <= 0) return;
    const t = setTimeout(() => setCancelWaitSeconds(s => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [showCancelModal, cancelWaitSeconds]);

  const handleOpenCancelWarning = () => {
    if (cancelInfo.remaining <= 0) {
      showToast('Daily limit reached: You can only cancel 3 orders per day.', 'error');
      return;
    }
    setCancelWaitSeconds(10);
    setShowCancelModal(true);
    playWarningAlertTone();
  };

  const handleConfirmCancelOrder = async () => {
    if (!activeOrder || cancelWaitSeconds > 0) return;
    setCancelling(true);
    try {
      const res = await apiService.cancelDepositOrder({
        orderId: activeOrder.orderId,
        userId: user.id
      });
      if (res?.success) {
        showToast(res.message || 'Order cancelled.', 'info');
        setShowCancelModal(false);
        setActiveOrder(null);
        if (res.cancelInfo) setCancelInfo(res.cancelInfo);
        await loadDepositData();
      } else {
        showToast(res?.message || 'Could not cancel order', 'error');
      }
    } finally {
      setCancelling(false);
    }
  };

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const copyText = (text, label) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    showToast(`${label} copied!`, 'success');
    setTimeout(() => setCopiedField(''), 2000);
  };

  const handleClickPackage = (pkg) => {
    if (pkg.mode === 'CRYPTO') {
      handleConfirmReserve(pkg, '');
      return;
    }
    if (allowedPayTools.length === 0) {
      showToast('No Payin UPI tools are currently enabled on the system.', 'error');
      return;
    }
    setPickingPackage(pkg);
    setSelectedTool(allowedPayTools[0]?.name || '');
  };

  const handleConfirmReserve = async (pkg, toolName) => {
    if (!pkg) return;
    setReserving(true);
    try {
      const res = await apiService.reserveDepositOrder({
        userId: user.id,
        packageId: pkg.id,
        packageAmount: pkg.amount,
        bonusPercent: pkg.commissionPercent,
        extraReward: pkg.extraReward || 0,
        selectedTool: toolName
      });
      if (res?.success) {
        playFamPayChime();
        showToast(res.message || `Order #${res.order.orderId} locked!`, 'success');
        setPickingPackage(null);
        setActiveOrder(res.order);
      } else {
        showToast(res?.message || 'Could not pick order', 'error');
        loadDepositData();
      }
    } catch {
      showToast('Network error while locking order.', 'error');
    } finally {
      setReserving(false);
    }
  };

  const buildUpiDeepLink = (scheme = 'upi://pay') => {
    if (!activeOrder?.channelDetails?.upiId) return '#';
    const params = new URLSearchParams({
      pa: activeOrder.channelDetails.upiId,
      pn: activeOrder.channelDetails.receiverName || 'The FamPay',
      am: Number(activeOrder.packageAmount).toFixed(2),
      cu: 'INR',
      tn: `Order ${activeOrder.orderId}`
    });
    return `${scheme}?${params.toString()}`;
  };

  const handleLaunchGoPay = (customScheme) => {
    const url = buildUpiDeepLink(customScheme || 'upi://pay');
    window.location.href = url;
    showToast(`Opening ${activeOrder?.selectedTool || 'UPI App'} with pre-filled details...`, 'info');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setReceiptFile(file);
      setReceiptPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    const isCryptoOrder = activeOrder?.channelDetails?.type === 'CRYPTO';
    if (!isCryptoOrder && !/^\d{12,14}$/.test(utrNumber.trim())) {
      showToast('UTR must be 12 to 14 numeric digits only', 'error');
      return;
    }
    if (isCryptoOrder && utrNumber.trim().length < 6) {
      showToast('Please enter valid Transaction Hash (min 6 chars)', 'error');
      return;
    }
    setSubmittingProof(true);
    try {
      const formData = new FormData();
      formData.append('orderId', activeOrder.orderId);
      formData.append('userId', user.id);
      formData.append('utr', utrNumber.trim());
      formData.append('selectedTool', activeOrder.selectedTool || selectedTool || '');
      if (receiptFile) {
        formData.append('receipt', receiptFile);
      }

      const res = await apiService.submitDepositOrderProof(formData);
      if (res?.success) {
        playFamPayChime();
        showToast('Payment Slip & UTR submitted! Order is Under Review.', 'success');
        setUtrNumber('');
        setReceiptFile(null);
        setReceiptPreview('');
        await Promise.all([loadDepositData(), refreshUserData?.()]);
      } else {
        showToast(res?.message || 'Submission failed', 'error');
      }
    } catch {
      showToast('Network error submitting proof', 'error');
    } finally {
      setSubmittingProof(false);
    }
  };

  const inrPackages = packages.filter(p => p.mode !== 'CRYPTO');
  const cryptoPackages = packages.filter(p => p.mode === 'CRYPTO');
  const visiblePackages = depositRail === 'INR' ? inrPackages : cryptoPackages;

  const cardBg = isFamApp
    ? 'bg-[#111116] border-white/[0.09] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_28px_rgba(0,0,0,0.55)]'
    : isDark ? 'bg-[#121829] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-sm';

  const accentBtn = isFamApp
    ? 'rounded-full bg-gradient-to-r from-[#FFAD00] via-[#FF9900] to-[#F97316] hover:brightness-110 text-[#070709] font-black shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_22px_rgba(255,173,0,0.28)] transition-all'
    : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black shadow-lg shadow-blue-600/25';

  const selectedToolObj = allowedPayTools.find(t => t.name === activeOrder?.selectedTool) || allowedPayTools[0];

  return (
    <AppShell title="Deposit">
      <div className="px-4 py-4 pb-28 space-y-4 animate-fade-up">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-md shrink-0 ${
              isFamApp ? 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/30' : 'bg-blue-600/15 text-blue-500'
            }`}>
              <ArrowDownLeft className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black tracking-tight truncate">Collection Orders</h1>
              <p className="text-[11px] opacity-65 truncate">Pay via UPI/IMPS &amp; earn rewards</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowHistory(prev => !prev)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all active:scale-95 ${cardBg}`}
          >
            <History className="w-3.5 h-3.5 text-blue-500" />
            <span>{showHistory ? 'Orders' : `History (${depositHistory.length})`}</span>
          </button>
        </div>

        {/* Deposit History View */}
        {showHistory ? (
          <div className={`p-5 rounded-3xl border space-y-3 animate-fade-up ${cardBg}`}>
            <h2 className="text-sm font-black flex items-center gap-2">
              <History className="w-4 h-4 text-blue-500" />
              <span>Your Deposit History</span>
            </h2>
            {depositHistory.length === 0 ? (
              <p className="text-xs opacity-60 py-8 text-center">No deposit records yet.</p>
            ) : (
              <div className="space-y-2.5">
                {depositHistory.map(tx => (
                  <div key={tx.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    isDark ? 'bg-black/25 border-white/10' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black">
                          {tx.currency === 'USDT' ? `$${tx.amount} USDT` : `₹${Number(tx.amount).toLocaleString('en-IN')}`}
                        </span>
                        {tx.selectedTool && (
                          <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-400 text-[10px] font-bold">
                            {tx.selectedTool}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="text-[11px] opacity-65 font-mono truncate">
                          UTR: {tx.refNumber || tx.id}
                        </p>
                        {tx.orderId && (
                          <button
                            type="button"
                            onClick={() => copyText(tx.orderId, 'Order ID')}
                            className="text-[10px] font-bold text-blue-500 flex items-center gap-0.5 shrink-0"
                          >
                            <Copy className="w-3 h-3" /> #{tx.orderId}
                          </button>
                        )}
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase flex items-center gap-1 shrink-0 ${
                      tx.status === 'COMPLETED'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : tx.status === 'REJECTED'
                        ? 'bg-rose-500/15 text-rose-500'
                        : 'bg-amber-500/15 text-amber-500'
                    }`}>
                      {tx.status === 'COMPLETED' ? <CheckCircle2 className="w-3 h-3" /> : tx.status === 'REJECTED' ? <XCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      <span>{tx.status === 'COMPLETED' ? 'Success' : tx.status === 'REJECTED' ? 'Failure' : 'Under Review'}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeOrder ? (
          /* ACTIVE RESERVED / UNDER REVIEW ORDER VIEW */
          <div className={`p-5 sm:p-6 rounded-3xl border space-y-5 animate-fade-up ${cardBg}`}>
            {/* Order Status Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-500/15">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-blue-500">
                    Order #{activeOrder.orderId}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(activeOrder.orderId, 'Order ID')}
                    className="px-2 py-0.5 rounded-lg bg-blue-500/15 text-blue-500 text-[10px] font-black inline-flex items-center gap-1 active:scale-95"
                    title="Copy Order ID"
                  >
                    {copiedField === 'Order ID' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>Copy ID</span>
                  </button>
                </div>
                <h2 className="text-xl font-black mt-0.5">
                  {activeOrder.channelDetails?.type === 'CRYPTO'
                    ? `$${activeOrder.packageAmount} USDT`
                    : `₹${Number(activeOrder.packageAmount).toLocaleString('en-IN')}`}
                </h2>
                <p className="text-xs font-bold text-emerald-500 mt-0.5">
                  +{activeOrder.bonusPercent}% Commission
                  {Number(activeOrder.extraReward || 0) > 0 ? ` + ₹${activeOrder.extraReward} Extra Reward` : ''}
                </p>
              </div>

              {activeOrder.status === 'RESERVED' ? (
                <div className="px-4 py-2 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 text-right">
                  <p className="text-[10px] font-bold uppercase">Pay Within</p>
                  <p className="text-lg font-black font-mono flex items-center gap-1.5">
                    <Clock className="w-4 h-4 animate-pulse" />
                    <span>{formatTimer(timeLeft)}</span>
                  </p>
                </div>
              ) : (
                <div className="px-4 py-2 rounded-2xl bg-blue-500/15 border border-blue-500/30 text-blue-500 text-right">
                  <p className="text-[10px] font-bold uppercase">Pending • Under Review</p>
                  <p className="text-sm font-black font-mono flex items-center gap-1.5 justify-end mt-0.5">
                    <Clock className="w-3.5 h-3.5 animate-spin" />
                    <span>{reviewTimeLeft > 0 ? formatTimer(reviewTimeLeft) : 'Verifying...'}</span>
                  </p>
                </div>
              )}
            </div>

            {activeOrder.status === 'SUBMITTED' ? (
              <div className="p-6 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-center space-y-2.5 animate-fade-up">
                <ShieldCheck className="w-12 h-12 text-blue-500 mx-auto animate-bounce" />
                <h3 className="text-base font-black">Order Under Review</h3>
                <p className="text-xs opacity-75 max-w-md mx-auto">
                  Your UTR (<strong>{activeOrder.utr}</strong>) and Transaction Slip have been submitted to our verification system.
                  {activeOrder.selectedTool && ` Paid via ${activeOrder.selectedTool}.`} Once verified, it will show <strong>Success</strong> and credit your wallet!
                </p>
              </div>
            ) : (
              <>
                {/* Selected Tool Badge */}
                {activeOrder.selectedTool && (
                  <div className={`p-3 rounded-2xl border flex items-center justify-between ${
                    isDark ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-indigo-50 border-indigo-200'
                  }`}>
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <Smartphone className="w-4 h-4 text-indigo-500" />
                      <span>Selected Payin Tool: <strong className="text-indigo-500">{activeOrder.selectedTool}</strong></span>
                    </div>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-400">
                      Locked
                    </span>
                  </div>
                )}

                {/* Payment Details Box: UPI (ID + Auto QR + Go for Pay) vs IMPS Bank vs Crypto */}
                {activeOrder.channelDetails?.type === 'UPI' && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-5 flex flex-col items-center justify-center p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                      <img
                        src={activeOrder.channelDetails.qrUrl}
                        alt="UPI QR Code"
                        className="w-40 h-40 object-contain"
                      />
                      <span className="text-[10px] font-black text-slate-600 mt-1.5 uppercase">
                        Scan with {activeOrder.selectedTool || 'UPI'}
                      </span>
                    </div>

                    <div className="sm:col-span-7 space-y-3">
                      <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-black/25 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                        <p className="text-[10px] font-bold uppercase opacity-60">Receiver Name</p>
                        <p className="text-sm font-black mt-0.5">{activeOrder.channelDetails.receiverName || 'The FamPay'}</p>
                      </div>

                      <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${isDark ? 'bg-black/25 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase opacity-60">UPI ID</p>
                          <p className="text-sm font-mono font-black truncate">{activeOrder.channelDetails.upiId}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(activeOrder.channelDetails.upiId, 'UPI ID')}
                          className="p-2 rounded-xl bg-blue-500/15 text-blue-500 hover:bg-blue-500/25 shrink-0 transition-all active:scale-95"
                        >
                          {copiedField === 'UPI ID' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>

                      {/* GO FOR PAY BUTTON */}
                      <button
                        type="button"
                        onClick={() => setShowGoPaySheet(true)}
                        className={`w-full py-3.5 rounded-2xl text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${accentBtn}`}
                      >
                        <Send className="w-4 h-4" />
                        <span>Go for Pay ({activeOrder.selectedTool || 'UPI App'})</span>
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {activeOrder.channelDetails?.type === 'BANK' && (
                  <div className={`p-4 rounded-2xl border space-y-2.5 ${isDark ? 'bg-black/25 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex items-center gap-2 text-xs font-black text-indigo-500 uppercase mb-1">
                      <Building2 className="w-4 h-4" />
                      <span>IMPS / Bank Transfer Details</span>
                    </div>
                    {[
                      { label: 'Bank Name', val: activeOrder.channelDetails.bankName },
                      { label: 'Holder Name', val: activeOrder.channelDetails.holderName },
                      { label: 'Account Number', val: activeOrder.channelDetails.accountNumber },
                      { label: 'IFSC Code', val: activeOrder.channelDetails.ifscCode }
                    ].map(row => (
                      <div key={row.label} className="flex items-center justify-between py-1.5 border-b border-slate-500/10 last:border-0">
                        <span className="text-xs opacity-65">{row.label}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-black">{row.val}</span>
                          <button
                            type="button"
                            onClick={() => copyText(row.val || '', row.label)}
                            className="text-blue-500 p-1 hover:bg-blue-500/10 rounded-lg"
                          >
                            {copiedField === row.label ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeOrder.channelDetails?.type === 'CRYPTO' && (
                  <div className={`p-4 rounded-2xl border space-y-2 ${isDark ? 'bg-black/25 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-emerald-500">USDT ({activeOrder.channelDetails.cryptoChain})</span>
                      <span className="text-[11px] opacity-65">≈ ₹{(Number(activeOrder.packageAmount) * usdtRate).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <p className="text-xs font-mono font-bold break-all">{activeOrder.channelDetails.walletAddress}</p>
                      <button
                        type="button"
                        onClick={() => copyText(activeOrder.channelDetails.walletAddress, 'Wallet Address')}
                        className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500 shrink-0"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Submit UTR & Transaction Slip Form */}
                <form onSubmit={handleSubmitProof} className="space-y-3.5 pt-2 border-t border-slate-500/15">
                  <h3 className="text-xs font-black uppercase tracking-wider opacity-80">
                    Submit UTR & Transaction Slip After Paying
                  </h3>

                  <div>
                    <label className="text-[11px] font-bold opacity-65 mb-1 block">
                      {activeOrder.channelDetails?.type === 'CRYPTO' ? 'Transaction Hash (TxID) *' : '12–14 Digit Numeric UTR Number *'}
                    </label>
                    <input
                      type="text"
                      inputMode={activeOrder.channelDetails?.type === 'CRYPTO' ? 'text' : 'numeric'}
                      maxLength={activeOrder.channelDetails?.type === 'CRYPTO' ? 120 : 14}
                      value={utrNumber}
                      onChange={(e) => {
                        const val = e.target.value;
                        setUtrNumber(activeOrder.channelDetails?.type === 'CRYPTO' ? val : val.replace(/\D/g, '').slice(0, 14));
                      }}
                      placeholder={activeOrder.channelDetails?.type === 'CRYPTO' ? 'Enter TxHash' : 'Enter 12 to 14 digit UTR'}
                      className={`w-full px-4 py-3 rounded-2xl border text-xs font-mono font-bold outline-none ${
                        isDark ? 'bg-black/30 border-white/15 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold opacity-65 mb-1 block">Upload Transaction Slip (Screenshot)</label>
                    <label className={`flex flex-col items-center justify-center p-4 rounded-2xl border-2 border-dashed cursor-pointer transition-all hover:border-blue-500/60 ${
                      isDark ? 'border-white/15 bg-black/20' : 'border-slate-300 bg-slate-50'
                    }`}>
                      {receiptPreview ? (
                        <img src={receiptPreview} alt="Slip Preview" className="max-h-36 rounded-xl object-contain" />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-xs opacity-70">
                          <Upload className="w-5 h-5 text-blue-500" />
                          <span className="font-bold">Tap to upload payment screenshot</span>
                        </div>
                      )}
                      <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingProof}
                    className={`w-full py-3.5 rounded-2xl text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${accentBtn}`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{submittingProof ? 'Submitting Proof...' : 'Submit UTR & Transaction Slip'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenCancelWarning}
                    className="w-full py-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-black flex items-center justify-center gap-1.5 hover:bg-rose-500/20 transition-all active:scale-95"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Cancel Order ({cancelInfo.remaining}/3 left today)</span>
                  </button>
                </form>
              </>
            )}
          </div>
        ) : (
          /* PACKAGE PICKER VIEW */
          <>
            {/* Top Live Rate & Standard Commission Banner */}
            <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${cardBg}`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isFamApp ? 'bg-white/10 text-white border border-white/15' : 'bg-emerald-500/15 text-emerald-500'
                }`}>
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase opacity-65 block">Today's Standard Commission</span>
                  <span className="text-sm font-black text-emerald-500">{depositConfig.defaultCommissionPercent ?? 5}% Bonus</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase opacity-65 block">Live USDT Rate</span>
                <span className="text-sm font-mono font-black">₹{Number(usdtRate).toFixed(2)}</span>
              </div>
            </div>

            {/* Rail Tabs: INR vs USDT Crypto */}
            <div className={`p-1.5 rounded-2xl border grid grid-cols-2 gap-1.5 ${cardBg}`}>
              <button
                type="button"
                onClick={() => setDepositRail('INR')}
                className={`py-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all ${
                  depositRail === 'INR'
                    ? accentBtn
                    : 'opacity-65 hover:opacity-100'
                }`}
              >
                <IndianRupee className="w-4 h-4" />
                <span>INR Collection ({inrPackages.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setDepositRail('CRYPTO')}
                className={`py-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all ${
                  depositRail === 'CRYPTO'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black shadow-lg shadow-emerald-500/25'
                    : 'opacity-65 hover:opacity-100'
                }`}
              >
                <Coins className="w-4 h-4" />
                <span>USDT / Crypto ({cryptoPackages.length})</span>
              </button>
            </div>

            {loading ? (
              <div className={`p-10 rounded-3xl border text-center text-xs opacity-60 ${cardBg}`}>
                Loading live collection orders...
              </div>
            ) : visiblePackages.length === 0 ? (
              <div className={`p-10 rounded-3xl border text-center space-y-2 ${cardBg}`}>
                <Sparkles className="w-9 h-9 mx-auto text-blue-500 opacity-50" />
                <p className="text-sm font-black">No Published {depositRail} Orders Right Now</p>
                <p className="text-xs opacity-65">
                  No {depositRail} collection orders are available right now. Check back shortly!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {visiblePackages.map(pkg => {
                  const commAmt = Number(((pkg.amount * pkg.commissionPercent) / 100).toFixed(2));
                  return (
                    <div
                      key={pkg.id}
                      className={`p-4 sm:p-5 rounded-3xl border flex flex-col justify-between gap-3.5 transition-all duration-200 hover:-translate-y-0.5 ${cardBg}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                            pkg.mode === 'UPI'
                              ? 'bg-blue-500/15 text-blue-500'
                              : pkg.mode === 'IMPS'
                              ? 'bg-indigo-500/15 text-indigo-400'
                              : 'bg-emerald-500/15 text-emerald-500'
                          }`}>
                            {pkg.mode === 'UPI' ? 'UPI • QR + ID' : pkg.mode === 'IMPS' ? 'IMPS Bank' : `USDT ${pkg.cryptoChain}`}
                          </span>
                          <h3 className="text-2xl font-black mt-2">
                            {pkg.mode === 'CRYPTO' ? `$${pkg.amount}` : `₹${Number(pkg.amount).toLocaleString('en-IN')}`}
                          </h3>
                        </div>

                        <div className="text-right">
                          <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-500 text-[11px] font-black block">
                            +{pkg.commissionPercent}% Comm
                          </span>
                          {Number(pkg.extraReward || 0) > 0 && (
                            <span className="mt-1 inline-block px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-500 text-[10px] font-black">
                              +₹{pkg.extraReward} Extra
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Full Payout Calculation Breakdown */}
                      <div className={`p-3 rounded-2xl border text-[11px] space-y-1 ${
                        isDark ? 'bg-black/25 border-white/10' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex justify-between">
                          <span className="opacity-65">Order Amount</span>
                          <span className="font-bold">
                            {pkg.mode === 'CRYPTO' ? `$${pkg.amount}` : `₹${Number(pkg.amount).toLocaleString('en-IN')}`}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="opacity-65">Commission ({pkg.commissionPercent}%)</span>
                          <span className="font-bold text-emerald-500">
                            +{pkg.mode === 'CRYPTO' ? `$${commAmt}` : `₹${commAmt.toLocaleString('en-IN')}`}
                          </span>
                        </div>
                        {Number(pkg.extraReward || 0) > 0 && (
                          <div className="flex justify-between">
                            <span className="opacity-65">Extra Reward</span>
                            <span className="font-bold text-amber-500">+₹{Number(pkg.extraReward).toLocaleString('en-IN')}</span>
                          </div>
                        )}
                        <div className="flex justify-between pt-1 border-t border-slate-500/15 font-black text-xs">
                          <span>Total You Get</span>
                          <span className="text-emerald-500">
                            {pkg.mode === 'CRYPTO'
                              ? `$${(Number(pkg.amount) + commAmt).toFixed(2)}`
                              : `₹${(Number(pkg.amount) + commAmt + Number(pkg.extraReward || 0)).toLocaleString('en-IN')}`}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={reserving}
                        onClick={() => handleClickPackage(pkg)}
                        className={`w-full py-3 rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 ${accentBtn}`}
                      >
                        <Zap className="w-4 h-4" />
                        <span>Pick Order & Pay</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* PARTNER TOOL SELECTION MODAL (Allowed Tools Only) */}
      {pickingPackage && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in" onClick={() => setPickingPackage(null)}>
          <div
            className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border p-5 sm:p-6 space-y-4 animate-modal-pop ${cardBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">Choose Payment Tool</h3>
                <p className="text-xs opacity-65">
                  Select which tool you will pay ₹{Number(pickingPackage.amount).toLocaleString('en-IN')} with
                </p>
              </div>
              <button type="button" onClick={() => setPickingPackage(null)} className="p-1.5 rounded-xl hover:bg-slate-500/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {allowedPayTools.map(tool => {
                const isSelected = selectedTool === tool.name;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setSelectedTool(tool.name)}
                    className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 ${
                      isSelected
                        ? 'border-blue-500 bg-blue-500/15 ring-2 ring-blue-500/30'
                        : isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    {tool.logoUrl ? (
                      <img src={tool.logoUrl} alt={tool.name} className="w-8 h-8 rounded-xl object-contain bg-white p-1 border border-slate-200 shrink-0" />
                    ) : (
                      <span
                        className="w-8 h-8 rounded-xl text-xs font-black text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: tool.accent || '#3b82f6' }}
                      >
                        {tool.shortCode}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-black truncate">{tool.name}</p>
                      <p className="text-[10px] opacity-60">Payin Allowed</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!selectedTool || reserving}
              onClick={() => handleConfirmReserve(pickingPackage, selectedTool)}
              className={`w-full py-3.5 rounded-2xl text-xs flex items-center justify-center gap-2 transition-all active:scale-95 ${accentBtn}`}
            >
              <span>{reserving ? 'Locking Order...' : `Continue with ${selectedTool}`}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* GO FOR PAY SHARE / DIRECT APP LAUNCHER SHEET */}
      {showGoPaySheet && activeOrder && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in" onClick={() => setShowGoPaySheet(false)}>
          <div
            className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border p-5 sm:p-6 space-y-4 animate-modal-pop ${cardBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black">Go for Pay — Direct App Launch</h3>
                  <p className="text-[11px] opacity-65">Pre-fills UPI ID & ₹{Number(activeOrder.packageAmount).toLocaleString('en-IN')}</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowGoPaySheet(false)} className="p-1.5 rounded-xl hover:bg-slate-500/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`p-3.5 rounded-2xl border text-xs space-y-1 ${isDark ? 'bg-black/25 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex justify-between">
                <span className="opacity-65">Paying To:</span>
                <span className="font-mono font-black">{activeOrder.channelDetails?.upiId}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-65">Amount:</span>
                <span className="font-black text-emerald-500">₹{Number(activeOrder.packageAmount).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              {selectedToolObj && (
                <button
                  type="button"
                  onClick={() => handleLaunchGoPay(selectedToolObj.upiScheme)}
                  className={`w-full py-3.5 rounded-2xl text-xs flex items-center justify-center gap-2 transition-all active:scale-95 ${accentBtn}`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Open {selectedToolObj.name} & Pay Now</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => handleLaunchGoPay('upi://pay')}
                className={`w-full py-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95 ${
                  isDark ? 'border-white/15 hover:bg-white/5' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <QrCode className="w-4 h-4 text-blue-500" />
                <span>Open System UPI Chooser</span>
              </button>
            </div>

            <p className="text-[11px] opacity-65 text-center">
              After paying &amp; entering PIN in {activeOrder.selectedTool || 'your UPI app'}, take a screenshot, copy the UTR, and submit it below.
            </p>
          </div>
        </div>
      )}

      {/* BILINGUAL 10-SECOND ORDER CANCEL WARNING MODAL */}
      {showCancelModal && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in">
          <div className={`w-full max-w-sm rounded-3xl border p-6 space-y-4 shadow-2xl animate-modal-pop ${cardBg}`}>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <h3 className="text-base font-black text-rose-500">Order Cancel Warning!</h3>
                <p className="text-[11px] opacity-70">Daily limit: {cancelInfo.remaining}/3 cancellations left</p>
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border text-xs space-y-2 leading-relaxed ${
              isDark ? 'bg-rose-500/10 border-rose-500/25 text-slate-200' : 'bg-rose-50 border-rose-200 text-slate-800'
            }`}>
              <p className="font-bold">
                ⚠️ English: If you have already paid, DO NOT cancel this order! You can cancel at most 3 orders per day. Repeated cancellations may restrict your account.
              </p>
              <p className="font-bold border-t border-rose-500/20 pt-2">
                ⚠️ हिंदी: यदि आपने पेमेंट कर दिया है तो ऑर्डर कैंसल न करें! आप दिन में केवल 3 बार ही ऑर्डर कैंसल कर सकते हैं। बार-बार कैंसल करने पर आपका अकाउंट ब्लॉक हो सकता है।
              </p>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className={`flex-1 py-3 rounded-2xl border text-xs font-black ${
                  isDark ? 'border-white/15 hover:bg-white/5' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={cancelWaitSeconds > 0 || cancelling}
                onClick={handleConfirmCancelOrder}
                className="flex-1 py-3 rounded-2xl bg-rose-600 disabled:bg-rose-600/40 text-white text-xs font-black transition-all active:scale-95"
              >
                {cancelling
                  ? 'Cancelling...'
                  : cancelWaitSeconds > 0
                  ? `Confirm (${cancelWaitSeconds}s)`
                  : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
