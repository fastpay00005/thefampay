import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { ModalPortal } from '../components/common/ModalPortal';
import { PartnerAppIcon } from '../components/common/PartnerAppIcons';
import { RatesBannerCard } from '../components/dashboard/RatesBannerCard';
import { GoldenBannerWatermark } from '../components/common/BrandIcons';
import { apiService } from '../services/apiService';
import { playFamPayChime, playWarningAlertTone } from '../utils/soundEffects';
import { downloadQrImage } from '../utils/downloadQr';
import { parseDepositBreakdown } from '../utils/balanceUtils';
import {
  ArrowDownLeft,
  ArrowLeft,
  Clock,
  Copy,
  Check,
  ShieldCheck,
  Upload,
  Coins,
  Sparkles,
  QrCode,
  Building2,
  Smartphone,
  ExternalLink,
  ChevronRight,
  History,
  CheckCircle2,
  XCircle,
  X,
  Plus,
  Send,
  Zap,
  IndianRupee,
  AlertTriangle,
  Loader2,
  Download,
  RefreshCw
} from 'lucide-react';

export const DepositPage = () => {
  const { user, isDark, isFamApp, themeTokens, showToast, refreshUserData } = useApp();
  const navigate = useNavigate();

  // Rail Switcher: 'INR' | 'CRYPTO'
  const [depositRail, setDepositRail] = useState('INR');
  const [usdtRate, setUsdtRate] = useState(88.5);
  const [usdtBonusPercent, setUsdtBonusPercent] = useState(0);
  const [selectedChain, setSelectedChain] = useState(null); // null | 'TRC20' | 'BEP20'
  const [usdtAmount, setUsdtAmount] = useState('');
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const [packages, setPackages] = useState([]);
  const [allowedPayTools, setAllowedPayTools] = useState([]);
  const [allPartnerTools, setAllPartnerTools] = useState([]);
  const [userConnectedTools, setUserConnectedTools] = useState([]);
  const [depositConfig, setDepositConfig] = useState({
    timerMinutes: 15,
    reviewTimerMinutes: 10,
    minSellLimit: 500,
    minDepositInr: 100,
    minDepositUsdt: 10,
    defaultCommissionPercent: 5
  });
  const [cancelInfo, setCancelInfo] = useState({ used: 0, remaining: 3, maxDaily: 3 });
  const [depositHistory, setDepositHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const [activeOrder, setActiveOrder] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  // Cancel Order Bilingual Warning Modal
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelWaitSeconds, setCancelWaitSeconds] = useState(5);
  const [cancelling, setCancelling] = useState(false);

  // Tool Picker Modal State (for INR orders)
  const [pickingPackage, setPickingPackage] = useState(null);
  const [selectedTool, setSelectedTool] = useState('');
  const [selectedOptionKey, setSelectedOptionKey] = useState('');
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
  const hasShuffledRef = useRef(false);

  const shuffleList = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const loadDepositData = useCallback(async (forceShuffle = false) => {
    if (!user?.id) return;
    try {
      const [pkgRes, orderRes, settingsRes, txRes, toolsRes, partnerRes] = await Promise.allSettled([
        apiService.getDepositPackages(),
        apiService.getActiveDepositOrder(user.id),
        apiService.getSettings(),
        apiService.getUserTransactions(user.id),
        apiService.getToolAccounts(user.id),
        apiService.getPartnerTools()
      ]);

      if (pkgRes.status === 'fulfilled' && pkgRes.value?.success) {
        const incoming = pkgRes.value.packages || [];
        if (!hasShuffledRef.current || forceShuffle) {
          hasShuffledRef.current = true;
          setPackages(shuffleList(incoming));
        } else {
          setPackages((prev) => {
            const byId = new Map(incoming.map((p) => [p.id, p]));
            const kept = prev.map((p) => byId.get(p.id)).filter(Boolean);
            const keptIds = new Set(kept.map((p) => p.id));
            const added = shuffleList(incoming.filter((p) => !keptIds.has(p.id)));
            return [...added, ...kept];
          });
        }
        if (pkgRes.value.config) {
          setDepositConfig(pkgRes.value.config);
          const tools = pkgRes.value.config.allowedPayTools || [];
          setAllowedPayTools(tools);
          if (Array.isArray(pkgRes.value.config.partnerTools) && pkgRes.value.config.partnerTools.length > 0) {
            setAllPartnerTools(pkgRes.value.config.partnerTools);
          }
        }
      }
      if (partnerRes.status === 'fulfilled' && partnerRes.value?.success && Array.isArray(partnerRes.value.tools)) {
        setAllPartnerTools(partnerRes.value.tools);
      }
      if (toolsRes.status === 'fulfilled' && toolsRes.value?.success) {
        setUserConnectedTools(toolsRes.value.accounts || []);
      }
      if (orderRes.status === 'fulfilled' && orderRes.value?.success) {
        setActiveOrder(orderRes.value.order || null);
        if (orderRes.value.cancelInfo) {
          setCancelInfo(orderRes.value.cancelInfo);
        }
      }
      if (settingsRes.status === 'fulfilled' && settingsRes.value?.settings) {
        const s = settingsRes.value.settings;
        const r = Number(s.rates?.appRate || s.rates?.usdtInrRate || s.rates?.marketRate || s.usdtInrRate || 88.5);
        setUsdtRate(r);
        setUsdtBonusPercent(Number(s.rates?.extraBonusPercent ?? 0));
      }
      if (txRes.status === 'fulfilled' && txRes.value?.success) {
        const deposits = (txRes.value.transactions || []).filter((t) => t.type === 'DEPOSIT');
        setDepositHistory(deposits);
      }
    } catch (e) {
      console.error('Error loading deposit info:', e);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadDepositData(true);

    let depositInFlight = false;
    const interval = setInterval(async () => {
      if (document.visibilityState === 'hidden' || depositInFlight) return;
      depositInFlight = true;
      try {
        await loadDepositData(false);
      } finally {
        depositInFlight = false;
      }
    }, 4000);

    const handleFocus = () => loadDepositData(true);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') loadDepositData(true);
    };
    const handleManualRefresh = () => loadDepositData(true);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('fampay:manual-refresh', handleManualRefresh);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('fampay:manual-refresh', handleManualRefresh);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadDepositData]);

  // Order Reservation Countdown Timer
  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'RESERVED' || !activeOrder.expiresAt) {
      setTimeLeft(0);
      return;
    }
    const target = new Date(activeOrder.expiresAt).getTime();
    let expiredHandled = false;
    let intervalId = null;

    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((target - Date.now()) / 1000));
      setTimeLeft(diff);
      if (diff <= 0 && !expiredHandled) {
        expiredHandled = true;
        if (intervalId) clearInterval(intervalId);
        showToast('Order lock timer expired. You can pick a new order.', 'info');
        loadDepositData();
      }
    };

    updateTimer();
    intervalId = setInterval(updateTimer, 1000);
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [activeOrder, loadDepositData, showToast]);

  // Under Review Countdown Timer
  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'SUBMITTED') {
      setReviewTimeLeft(0);
      return;
    }
    const reviewEnd = activeOrder.reviewExpiresAt
      ? new Date(activeOrder.reviewExpiresAt).getTime()
      : new Date(activeOrder.submittedAt || Date.now()).getTime() +
        (depositConfig.reviewTimerMinutes || 10) * 60 * 1000;

    const updateReview = () => {
      const diff = Math.max(0, Math.floor((reviewEnd - Date.now()) / 1000));
      setReviewTimeLeft(diff);
    };
    updateReview();
    const interval = setInterval(updateReview, 1000);
    return () => clearInterval(interval);
  }, [activeOrder, depositConfig.reviewTimerMinutes]);

  // 5-second safety countdown inside Cancel Warning Modal
  useEffect(() => {
    if (!showCancelModal || cancelWaitSeconds <= 0) return;
    const t = setTimeout(() => setCancelWaitSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [showCancelModal, cancelWaitSeconds]);

  const handleOpenCancelWarning = () => {
    if (!activeOrder) return;
    if (Number(cancelInfo?.remaining ?? 3) <= 0) {
      showToast('Daily limit reached: You can only cancel 3 orders per day.', 'error');
      return;
    }
    setCancelWaitSeconds(5);
    setShowCancelModal(true);
    try {
      playWarningAlertTone();
    } catch {
      // ignore audio block on strict WebViews
    }
  };

  const handleConfirmCancelOrder = async () => {
    if (!activeOrder || !user?.id || cancelWaitSeconds > 0 || cancelling) return;
    setCancelling(true);
    try {
      const res = await apiService.cancelDepositOrder({
        orderId: activeOrder.orderId || activeOrder.id,
        userId: user.id
      });
      if (res?.success) {
        showToast(res.message || 'Order cancelled successfully.', 'info');
        setShowCancelModal(false);
        setActiveOrder(null);
        setUtrNumber('');
        setReceiptFile(null);
        setReceiptPreview('');
        if (res.cancelInfo) setCancelInfo(res.cancelInfo);
        await loadDepositData();
      } else {
        showToast(res?.message || 'Could not cancel order. Try again.', 'error');
      }
    } catch {
      showToast('Network error while cancelling order.', 'error');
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
    navigator.clipboard.writeText(text || '');
    setCopiedField(label);
    showToast(`${label} copied!`, 'success');
    setTimeout(() => setCopiedField(''), 2000);
  };

  const paymentAppOptions = useMemo(() => {
    const approvedUserUpi = (userConnectedTools || []).filter((acc) => {
      if (acc.status !== 'APPROVED' || (acc.accountType || 'UPI') === 'BANK') return false;
      if (!allowedPayTools || allowedPayTools.length === 0) return true;
      return allowedPayTools.some(
        (t) =>
          (acc.providerId && t.id === acc.providerId) ||
          (acc.providerName && t.name.toLowerCase() === acc.providerName.toLowerCase())
      );
    });

    if (approvedUserUpi.length > 0) {
      const sorted = [...approvedUserUpi].sort((a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)));
      return sorted.map((acc) => {
        const matched = allPartnerTools.find(
          (t) =>
            (acc.providerId && t.id === acc.providerId) ||
            (acc.providerName && t.name.toLowerCase() === acc.providerName.toLowerCase())
        );
        return {
          optionKey: acc.id,
          id: acc.providerId || matched?.id || acc.id,
          name: acc.providerName || matched?.name || acc.holderName || 'UPI App',
          subLabel: acc.upiId || 'Online',
          logoUrl: acc.providerLogoUrl || matched?.logoUrl || '',
          shortCode: matched?.shortCode || '',
          accent: matched?.accent || '#6d28d9',
          upiScheme: matched?.upiScheme || 'upi://pay',
          accountType: acc.accountType || 'UPI',
          isUserTool: true
        };
      });
    }

    return (allowedPayTools || []).map((t) => ({
      optionKey: t.id,
      id: t.id,
      name: t.name,
      subLabel: '',
      logoUrl: t.logoUrl || '',
      shortCode: t.shortCode || '',
      accent: t.accent || '#6d28d9',
      upiScheme: t.upiScheme || 'upi://pay',
      accountType: t.accountForm || 'UPI',
      isUserTool: false
    }));
  }, [userConnectedTools, allPartnerTools, allowedPayTools]);

  const usingConnectedUserTools = useMemo(
    () => paymentAppOptions.some((o) => o.isUserTool),
    [paymentAppOptions]
  );

  const handleClickPackage = (pkg) => {
    if (pkg.mode === 'CRYPTO') {
      handleConfirmReserve(pkg, '');
      return;
    }
    setPickingPackage(pkg);
    const firstOpt = paymentAppOptions[0];
    setSelectedOptionKey(firstOpt?.optionKey || '');
    setSelectedTool(firstOpt?.name || '');
  };

  const handleConfirmReserve = async (pkg, toolName) => {
    if (!pkg || !user?.id) return;
    if (pkg.mode !== 'CRYPTO') {
      const selectedOpt = paymentAppOptions.find(
        (o) => (selectedOptionKey ? o.optionKey === selectedOptionKey : o.name === toolName)
      );
      if (!usingConnectedUserTools || !selectedOpt?.isUserTool) {
        setPickingPackage(null);
        showToast('Please connect an Allow-for-Pay tool online first', 'info');
        navigate('/tool?add=1');
        return;
      }
    }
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

  const inrPackages = packages.filter((p) => p.mode !== 'CRYPTO');
  const cryptoPackages = packages.filter((p) => p.mode === 'CRYPTO');
  const visiblePackages = depositRail === 'INR' ? inrPackages : cryptoPackages;

  const cardBg = themeTokens.card;
  const subBox = themeTokens.subBox;
  const mutedText = themeTokens.mutedText;
  const accentBtn = `${isFamApp ? 'rounded-full' : 'rounded-2xl'} ${themeTokens.primaryBtn}`;
  const selectedToolObj =
    paymentAppOptions.find((t) => t.name === activeOrder?.selectedTool) ||
    allPartnerTools.find((t) => t.name === activeOrder?.selectedTool) ||
    allowedPayTools.find((t) => t.name === activeOrder?.selectedTool) ||
    paymentAppOptions[0] ||
    allowedPayTools[0];

  return (
    <AppShell title="Deposit">
      <div className="px-4 py-3.5 pb-28 space-y-3.5 animate-fade-up">
        {/* Compact Top Header */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${themeTokens.accentIconBox}`}>
              <ArrowDownLeft className="w-4 h-4 stroke-[2.4]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-black tracking-tight truncate">Collection Orders</h1>
              <p className={`text-[11px] truncate ${mutedText}`}>Pick order, pay &amp; earn bonus</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              aria-label="Deposit History"
              title="Deposit History"
              className={`relative w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-all active:scale-95 ${
                showHistory ? themeTokens.accentBadge : cardBg
              }`}
            >
              <History className={`w-4 h-4 ${themeTokens.accentText}`} />
              {depositHistory.length > 0 && !showHistory && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-black text-[9px] font-black flex items-center justify-center">
                  {depositHistory.length}
                </span>
              )}
            </button>
            <button
              type="button"
              disabled={manualRefreshing}
              onClick={async () => {
                setManualRefreshing(true);
                try {
                  await Promise.all([loadDepositData(true), refreshUserData?.()]);
                  showToast('Deposit orders refreshed', 'info');
                } finally {
                  setTimeout(() => setManualRefreshing(false), 300);
                }
              }}
              aria-label="Refresh Deposit Orders"
              title="Refresh"
              className={`h-9 px-3.5 rounded-xl border text-xs font-black flex items-center gap-1.5 shrink-0 transition-all active:scale-95 ${cardBg}`}
            >
              <RefreshCw className={`w-4 h-4 ${themeTokens.accentText} ${manualRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Deposit History View */}
        {showHistory ? (
          <div className={`p-4 rounded-3xl border space-y-3 animate-fade-up ${cardBg}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-black flex items-center gap-1 transition-all active:scale-95 ${subBox}`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <h2 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                  <History className={`w-3.5 h-3.5 ${themeTokens.accentText}`} />
                  <span>Deposit History</span>
                </h2>
              </div>
              <span className={`text-[10px] font-bold ${mutedText}`}>{depositHistory.length} records</span>
            </div>

            {depositHistory.length === 0 ? (
              <p className={`text-xs py-8 text-center ${mutedText}`}>No deposit records yet.</p>
            ) : (
              <div className="space-y-2.5">
                {depositHistory.map((tx) => {
                  const { baseAmount, commissionAmount, extraReward, rewardAmount } = parseDepositBreakdown(tx);
                  const utrValue = String(tx.refNumber || tx.utr || '').trim();
                  const orderCode = utrValue || tx.orderId || tx.id;
                  const codeLabel = utrValue ? 'UTR' : 'Order Code';
                  const timeStr = tx.createdAt
                    ? new Date(tx.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
                    : '';
                  const dateStr = tx.createdAt
                    ? new Date(tx.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                    : '';
                  return (
                    <div
                      key={tx.id}
                      className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 relative overflow-hidden shadow-[0_8px_22px_-12px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.07)] ${subBox}`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-black text-emerald-500 tabular-nums leading-none">
                            {tx.currency === 'USDT' ? `+$${baseAmount} USDT` : `+₹${baseAmount.toLocaleString('en-IN')}`}
                          </span>
                          {tx.selectedTool && (
                            <span className={`px-2 py-0.5 rounded-md text-[9.5px] font-black ${themeTokens.accentBadge}`}>
                              {tx.selectedTool}
                            </span>
                          )}
                        </div>
                        {(commissionAmount > 0 || extraReward > 0 || rewardAmount > 0) && (
                          <div className="space-y-0.5 text-[11px] font-bold">
                            {commissionAmount > 0 && (
                              <span className="block text-emerald-500">
                                Commission: +₹{commissionAmount.toLocaleString('en-IN')}
                              </span>
                            )}
                            {extraReward > 0 && (
                              <span className="block text-amber-400">
                                Extra Reward: +₹{extraReward.toLocaleString('en-IN')}
                              </span>
                            )}
                            {commissionAmount === 0 && extraReward === 0 && rewardAmount > 0 && (
                              <span className="block text-emerald-500">
                                Reward: +₹{rewardAmount.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <p className={`text-[10.5px] font-mono truncate ${mutedText}`}>
                            {codeLabel}: {orderCode}
                          </p>
                          <button
                            type="button"
                            onClick={() => copyText(orderCode, codeLabel)}
                            className={`p-0.5 rounded shrink-0 ${themeTokens.accentText}`}
                            aria-label={`Copy ${codeLabel}`}
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0 text-right">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase flex items-center gap-1 ${
                            tx.status === 'COMPLETED'
                              ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/25'
                              : tx.status === 'REJECTED'
                              ? 'bg-rose-500/15 text-rose-500 border border-rose-500/25'
                              : 'bg-amber-500/15 text-amber-500 border border-amber-500/25'
                          }`}
                        >
                          {tx.status === 'COMPLETED' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : tx.status === 'REJECTED' ? (
                            <XCircle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          <span>{tx.status === 'COMPLETED' ? 'Success' : tx.status === 'REJECTED' ? 'Failed' : 'Pending'}</span>
                        </span>
                        {dateStr && <span className={`text-[10px] tabular-nums ${mutedText}`}>{dateStr}</span>}
                        {timeStr && <span className={`text-[10px] tabular-nums ${mutedText}`}>{timeStr}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeOrder ? (
          /* ACTIVE RESERVED / UNDER REVIEW ORDER VIEW */
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 animate-fade-up ${cardBg}`}>
            {/* Order Status Header */}
            <div className={`flex items-center justify-between gap-2.5 pb-3.5 border-b ${themeTokens.divider}`}>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${themeTokens.accentBadge}`}>
                    #{activeOrder.orderId}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(activeOrder.orderId, 'Order ID')}
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold inline-flex items-center gap-1 active:scale-95 ${subBox}`}
                    title="Copy Order ID"
                  >
                    {copiedField === 'Order ID' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>Copy</span>
                  </button>
                  {activeOrder.utr && (
                    <button
                      type="button"
                      onClick={() => copyText(activeOrder.utr, 'UTR')}
                      className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 text-[10px] font-mono font-bold inline-flex items-center gap-1 active:scale-95"
                      title="Copy UTR"
                    >
                      <span>UTR: {activeOrder.utr}</span>
                      {copiedField === 'UTR' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    </button>
                  )}
                </div>
                <h2 className="text-2xl font-black mt-1 tabular-nums">
                  {activeOrder.channelDetails?.type === 'CRYPTO'
                    ? `$${activeOrder.packageAmount} USDT`
                    : `₹${Number(activeOrder.packageAmount).toLocaleString('en-IN')}`}
                </h2>
                <p className={`text-[11px] font-black mt-0.5 ${themeTokens.positiveText}`}>
                  +{activeOrder.bonusPercent}% Commission
                  {Number(activeOrder.extraReward || 0) > 0 ? ` + ₹${activeOrder.extraReward} Extra` : ''}
                </p>
              </div>

              {activeOrder.status === 'RESERVED' ? (
                <div className={`px-3.5 py-2 rounded-2xl border text-right shrink-0 ${
                  isFamApp
                    ? 'bg-[#FFAD00]/12 border-[#FFAD00]/35 text-[#FFAD00]'
                    : 'bg-amber-500/12 border-amber-500/30 text-amber-500'
                }`}>
                  <p className="text-[9px] font-black uppercase tracking-wider">Pay Within</p>
                  <p className="text-base font-black font-mono flex items-center gap-1 justify-end mt-0.5">
                    <Clock className="w-3.5 h-3.5 animate-pulse" />
                    <span>{formatTimer(timeLeft)}</span>
                  </p>
                </div>
              ) : (
                <div className="px-3.5 py-2 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 text-right shrink-0">
                  <p className="text-[9px] font-black uppercase tracking-wider">Under Review</p>
                  <p className="text-sm font-black font-mono flex items-center gap-1 justify-end mt-0.5">
                    <Clock className="w-3.5 h-3.5 animate-spin" />
                    <span>{reviewTimeLeft > 0 ? formatTimer(reviewTimeLeft) : 'Verifying...'}</span>
                  </p>
                </div>
              )}
            </div>

            {activeOrder.status === 'SUBMITTED' ? (
              <div className={`p-6 rounded-2xl border text-center space-y-3 ${subBox}`}>
                <div className="relative flex items-center justify-center w-20 h-20 mx-auto">
                  <span className="absolute inset-1 rounded-full bg-emerald-500/25 animate-warn-ring pointer-events-none" />
                  <div className={`relative w-14 h-14 rounded-2xl flex items-center justify-center border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 animate-success-pop`}>
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                </div>
                <h3 className="text-base font-black">Payment Under Review</h3>
                <p className={`text-xs max-w-sm mx-auto leading-relaxed ${mutedText}`}>
                  Ref <strong className="font-mono">{activeOrder.utr}</strong>
                  {activeOrder.selectedTool ? ` (${activeOrder.selectedTool})` : ''}. Once UTR verification is completed, your money will be automatically added to your FamPay wallet.
                </p>
                {activeOrder.channelDetails?.type === 'CRYPTO' && (
                  <div className={`inline-flex items-center gap-3 px-3.5 py-2 rounded-xl border text-xs font-bold ${cardBg}`}>
                    <span>{activeOrder.packageAmount} USDT ({activeOrder.channelDetails.cryptoChain})</span>
                    <span className="text-emerald-500 font-black">
                      → ₹{Math.round(Number(activeOrder.packageAmount) * Number(activeOrder.channelDetails?.usdtRate || usdtRate)).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Selected Tool Pill */}
                {activeOrder.selectedTool && (
                  <div className={`px-3 py-2 rounded-xl border flex items-center justify-between text-xs ${subBox}`}>
                    <span className={`font-bold flex items-center gap-1.5 ${mutedText}`}>
                      <Smartphone className={`w-3.5 h-3.5 ${themeTokens.accentText}`} />
                      Paying via <strong className={isDark ? 'text-white' : 'text-slate-900'}>{activeOrder.selectedTool}</strong>
                    </span>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                      Locked
                    </span>
                  </div>
                )}

                {/* Payment Details Box */}
                {activeOrder.channelDetails?.type === 'UPI' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-5 flex flex-col items-center justify-center p-3 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
                        <img
                          src={activeOrder.channelDetails.qrUrl}
                          alt="UPI QR Code"
                          className="w-36 h-36 object-contain"
                        />
                        <span className="text-[10px] font-black text-slate-600 mt-1 uppercase tracking-tight">
                          Scan with {activeOrder.selectedTool || 'UPI'}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await downloadQrImage(activeOrder.channelDetails.qrUrl, `fampay-upi-${activeOrder.orderId || 'qr'}.png`);
                            showToast('QR Code saved!', 'success');
                          }}
                          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-black active:scale-95 transition-all"
                        >
                          <Download className="w-3 h-3" />
                          <span>Save QR</span>
                        </button>
                      </div>

                      <div className="sm:col-span-7 space-y-2.5">
                        <div className={`p-3 rounded-2xl border ${subBox}`}>
                          <p className={`text-[10px] font-bold uppercase ${mutedText}`}>Receiver Name</p>
                          <p className="text-xs font-black mt-0.5">{activeOrder.channelDetails.receiverName || 'The FamPay'}</p>
                        </div>

                        <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${subBox}`}>
                          <div className="min-w-0">
                            <p className={`text-[10px] font-bold uppercase ${mutedText}`}>UPI ID</p>
                            <p className="text-xs font-mono font-black truncate mt-0.5">{activeOrder.channelDetails.upiId}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(activeOrder.channelDetails.upiId, 'UPI ID')}
                            className={`p-2 rounded-xl shrink-0 transition-all active:scale-95 ${themeTokens.accentIconBox}`}
                            aria-label="Copy UPI ID"
                          >
                            {copiedField === 'UPI ID' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeOrder.channelDetails?.type === 'BANK' && (
                  <div className={`p-3.5 rounded-2xl border space-y-2 ${subBox}`}>
                    <div className={`flex items-center gap-1.5 text-[11px] font-black uppercase ${themeTokens.accentText}`}>
                      <Building2 className="w-3.5 h-3.5" />
                      <span>Bank Transfer Details</span>
                    </div>
                    {[
                      { label: 'Bank Name', val: activeOrder.channelDetails.bankName },
                      { label: 'Holder Name', val: activeOrder.channelDetails.holderName },
                      { label: 'Account Number', val: activeOrder.channelDetails.accountNumber },
                      { label: 'IFSC Code', val: activeOrder.channelDetails.ifscCode }
                    ].map((row) => (
                      <div key={row.label} className={`flex items-center justify-between py-1.5 border-b last:border-0 ${themeTokens.divider}`}>
                        <span className={`text-[11px] ${mutedText}`}>{row.label}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-mono font-black">{row.val}</span>
                          <button
                            type="button"
                            onClick={() => copyText(row.val || '', row.label)}
                            className={`p-1 rounded-lg ${themeTokens.accentText}`}
                          >
                            {copiedField === row.label ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeOrder.channelDetails?.type === 'CRYPTO' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-5 flex flex-col items-center justify-center p-3 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
                        <img
                          src={
                            activeOrder.channelDetails.qrUrl ||
                            `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(activeOrder.channelDetails.walletAddress || '')}`
                          }
                          alt="USDT Wallet QR"
                          className="w-36 h-36 object-contain"
                        />
                        <span className="text-[10px] font-black text-emerald-700 mt-1 uppercase tracking-tight">
                          USDT {activeOrder.channelDetails.cryptoChain} QR
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const qrSrc =
                              activeOrder.channelDetails.qrUrl ||
                              `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(activeOrder.channelDetails.walletAddress || '')}`;
                            await downloadQrImage(qrSrc, `fampay-${String(activeOrder.channelDetails.cryptoChain || 'usdt').toLowerCase()}-${activeOrder.orderId || 'qr'}.png`);
                            showToast('QR Code saved!', 'success');
                          }}
                          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black active:scale-95 transition-all"
                        >
                          <Download className="w-3 h-3" />
                          <span>Save QR</span>
                        </button>
                      </div>

                      <div className="sm:col-span-7 space-y-2.5">
                        <div className={`p-3 rounded-2xl border flex items-center justify-between ${subBox}`}>
                          <div>
                            <p className={`text-[10px] font-bold uppercase ${mutedText}`}>Send USDT</p>
                            <p className="text-sm font-black font-mono text-emerald-500 mt-0.5">
                              {activeOrder.packageAmount} USDT
                            </p>
                          </div>
                          <div className="text-right">
                            <p className={`text-[10px] font-bold uppercase ${mutedText}`}>You Receive (INR)</p>
                            <p className="text-sm font-black font-mono mt-0.5">
                              ₹{Math.round(Number(activeOrder.packageAmount) * Number(activeOrder.channelDetails?.usdtRate || usdtRate)).toLocaleString('en-IN')}
                            </p>
                          </div>
                        </div>

                        <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${subBox}`}>
                          <div className="min-w-0">
                            <p className={`text-[10px] font-bold uppercase ${mutedText}`}>
                              {activeOrder.channelDetails.cryptoChain} Wallet Address
                            </p>
                            <p className="text-xs font-mono font-bold break-all mt-0.5">
                              {activeOrder.channelDetails.walletAddress}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(activeOrder.channelDetails.walletAddress, 'Wallet Address')}
                            className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500 shrink-0 active:scale-95"
                          >
                            {copiedField === 'Wallet Address' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Submit UTR & Transaction Slip Form */}
                <form onSubmit={handleSubmitProof} className={`space-y-3 pt-3 border-t ${themeTokens.divider}`}>
                  <h3 className={`text-[11px] font-black uppercase tracking-wider ${mutedText}`}>
                    Submit UTR &amp; Payment Slip
                  </h3>

                  <div>
                    <label className={`text-[11px] font-bold mb-1 block ${mutedText}`}>
                      {activeOrder.channelDetails?.type === 'CRYPTO' ? 'Transaction Hash (TxID) *' : 'UTR Number *'}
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
                      placeholder={activeOrder.channelDetails?.type === 'CRYPTO' ? 'Enter TxHash' : 'Enter UTR number'}
                      className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs font-mono font-bold outline-none ${themeTokens.input}`}
                    />
                  </div>

                  <div>
                    <label className={`text-[11px] font-bold mb-1 block ${mutedText}`}>Payment Screenshot (Optional)</label>
                    <label
                      className={`flex flex-col items-center justify-center p-3.5 rounded-2xl border-2 border-dashed cursor-pointer transition-all ${
                        isFamApp
                          ? 'border-white/15 bg-[#0B0B0F] hover:border-[#FFAD00]/50'
                          : isDark
                          ? 'border-slate-700 bg-slate-950/60 hover:border-purple-500/60'
                          : 'border-slate-300 bg-slate-50 hover:border-purple-500/60'
                      }`}
                    >
                      {receiptPreview ? (
                        <img src={receiptPreview} alt="Slip Preview" className="max-h-32 rounded-xl object-contain" />
                      ) : (
                        <div className={`flex flex-col items-center gap-1 text-xs ${mutedText}`}>
                          <Upload className={`w-4 h-4 ${themeTokens.accentText}`} />
                          <span className="font-bold">Tap to upload slip image</span>
                        </div>
                      )}
                      <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingProof}
                    className={`w-full py-3 text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-60 ${accentBtn}`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{submittingProof ? 'Submitting Proof...' : 'Submit UTR & Payment Slip'}</span>
                  </button>
                </form>

                {/* Cancel Order sits outside <form> so submit events never interfere */}
                <button
                  type="button"
                  onClick={handleOpenCancelWarning}
                  className={`w-full py-2.5 border border-rose-500/35 bg-rose-500/10 text-rose-500 text-xs font-black flex items-center justify-center gap-1.5 hover:bg-rose-500/20 transition-all active:scale-95 cursor-pointer ${
                    isFamApp ? 'rounded-full' : 'rounded-2xl'
                  }`}
                >
                  <XCircle className="w-4 h-4" />
                  <span>Cancel Order ({cancelInfo.remaining}/3 left today)</span>
                </button>
              </>
            )}
          </div>
        ) : (
          /* PACKAGE PICKER VIEW */
          <>
            <RatesBannerCard
              usdtRateOverride={usdtRate}
              commissionOverride={depositConfig.defaultCommissionPercent ?? 5}
            />

            {/* Rail Tabs: INR vs USDT Crypto */}
            <div className={`p-1 rounded-2xl border grid grid-cols-2 gap-1 ${themeTokens.tabTrack}`}>
              <button
                type="button"
                onClick={() => setDepositRail('INR')}
                className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                  depositRail === 'INR' ? themeTokens.tabActive : themeTokens.tabInactive
                }`}
              >
                <IndianRupee className="w-3.5 h-3.5" />
                <span>INR Orders</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDepositRail('CRYPTO');
                  setSelectedChain(null);
                }}
                className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                  depositRail === 'CRYPTO'
                    ? isFamApp
                      ? themeTokens.tabActive
                      : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black shadow-sm'
                    : themeTokens.tabInactive
                }`}
              >
                <Coins className="w-3.5 h-3.5" />
                <span>USDT / Crypto</span>
              </button>
            </div>

            {depositRail === 'CRYPTO' ? (
              <div className="space-y-3 pb-24">
                {(() => {
                  const chainsMeta = {
                    TRC20: {
                      id: 'TRC20',
                      title: 'TRC20',
                      sub: 'USDT-TRON Network',
                      icon: (
                        <div className="relative w-10 h-10 shrink-0">
                          <svg viewBox="0 0 32 32" className="w-10 h-10">
                            <circle cx="16" cy="16" r="16" fill="#26A17B" />
                            <path
                              d="M17.92 17.05v-.01c-.11.01-.68.04-1.95.04-1.01 0-1.72-.03-1.97-.04v.01c-3.9-.17-6.81-.85-6.81-1.66 0-.81 2.91-1.49 6.81-1.66v2.65c.26.02.98.06 1.99.06 1.21 0 1.82-.05 1.93-.06v-2.65c3.89.17 6.8.85 6.8 1.66 0 .81-2.91 1.49-6.8 1.66zm0-3.59v-2.37h5.45V7.47H8.55v3.62h5.45v2.37c-4.41.2-7.73 1.08-7.73 2.13 0 1.05 3.32 1.93 7.73 2.13v7.63h3.92v-7.63c4.4-.2 7.72-1.08 7.72-2.13 0-1.05-3.32-1.93-7.72-2.13z"
                              fill="#fff"
                            />
                          </svg>
                          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#EB0029] border-2 border-[#0B0B0F] flex items-center justify-center">
                            <svg viewBox="0 0 16 16" className="w-2.5 h-2.5">
                              <polygon points="3,3 13,5 7,13" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
                            </svg>
                          </span>
                        </div>
                      ),
                    },
                    BEP20: {
                      id: 'BEP20',
                      title: 'BSC (BEP20)',
                      sub: 'USDT-BNB Smart Chain',
                      icon: (
                        <div className="relative w-10 h-10 shrink-0">
                          <svg viewBox="0 0 32 32" className="w-10 h-10">
                            <circle cx="16" cy="16" r="16" fill="#F3BA2F" />
                            <path
                              d="M12.12 14.4L16 10.52l3.88 3.88 2.26-2.26L16 6l-6.14 6.14 2.26 2.26zm-6.12 1.6l2.26-2.26 2.26 2.26-2.26 2.26L6 16zm6.12 1.6L16 21.48l3.88-3.88 2.26 2.26L16 26l-6.14-6.14 2.26-2.26zm9.36-1.6l2.26-2.26L26 16l-2.26 2.26L21.48 16zM18.29 16L16 13.71 13.71 16 16 18.29 18.29 16z"
                              fill="#fff"
                            />
                          </svg>
                        </div>
                      ),
                    },
                  };

                  if (!selectedChain) {
                    return (
                      <div className={`p-4 rounded-3xl border space-y-2.5 ${cardBg}`}>
                        <div className="flex items-center justify-between">
                          <p className={`text-[11px] font-black uppercase tracking-wider ${mutedText}`}>
                            Select Chain Type
                          </p>
                          <span className="text-[10px] font-bold text-emerald-500">
                            1 USDT = ₹{usdtRate}
                          </span>
                        </div>
                        <div className="space-y-2.5">
                          {[chainsMeta.TRC20, chainsMeta.BEP20].map((chain) => {
                            const pkgCount = cryptoPackages.filter(
                              (p) => String(p.cryptoChain || 'TRC20').toUpperCase() === chain.id
                            ).length;
                            return (
                              <button
                                key={chain.id}
                                type="button"
                                onClick={() => setSelectedChain(chain.id)}
                                className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.98] ${
                                  isFamApp
                                    ? 'hover:border-[#FFAD00]/60'
                                    : 'hover:border-emerald-500/60'
                                } ${subBox}`}
                              >
                                <div className="flex items-center gap-3">
                                  {chain.icon}
                                  <div>
                                    <span className="text-sm font-black block">{chain.title}</span>
                                    <span className={`text-[11px] ${mutedText}`}>{chain.sub}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {pkgCount > 0 && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
                                      {pkgCount} {pkgCount === 1 ? 'Pkg' : 'Pkgs'}
                                    </span>
                                  )}
                                  <ChevronRight className={`w-4 h-4 ${mutedText}`} />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  const curChain = chainsMeta[selectedChain] || chainsMeta.TRC20;
                  const chainPackages = cryptoPackages.filter(
                    (p) => String(p.cryptoChain || 'TRC20').toUpperCase() === selectedChain
                  );

                  return (
                    <>
                      {/* Selected Chain Top Bar */}
                      <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${cardBg}`}>
                        <div className="flex items-center gap-2.5 min-w-0">
                          {curChain.icon}
                          <div className="min-w-0">
                            <span className="text-xs font-black block">{curChain.title}</span>
                            <span className={`text-[10px] block truncate ${mutedText}`}>{curChain.sub}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedChain(null)}
                          className={`px-3 py-1.5 rounded-xl border text-[11px] font-black shrink-0 active:scale-95 ${subBox}`}
                        >
                          ← Change
                        </button>
                      </div>

                      {/* Selected Chain Published Packages (if any) */}
                      {chainPackages.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between px-1">
                            <span className={`text-[11px] font-black uppercase tracking-wider ${mutedText}`}>
                              {selectedChain} Packages ({chainPackages.length})
                            </span>
                            <span className="text-[10px] font-bold text-emerald-500">1-Tap Buy</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {chainPackages.map((pkg) => {
                              const commAmt = Number(((pkg.amount * pkg.commissionPercent) / 100).toFixed(2));
                              return (
                                <div
                                  key={pkg.id}
                                  className={`p-4 rounded-3xl border flex flex-col justify-between gap-3 transition-all ${cardBg}`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div>
                                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
                                        USDT {pkg.cryptoChain}
                                      </span>
                                      <h3 className="text-2xl font-black mt-1.5 tabular-nums">${pkg.amount}</h3>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/25 text-[10.5px] font-black inline-block">
                                        +{pkg.commissionPercent}% Comm
                                      </span>
                                      {Number(pkg.extraReward || 0) > 0 && (
                                        <span className={`mt-1 block px-2 py-0.5 rounded-full text-[10px] font-black ${themeTokens.accentBadge}`}>
                                          +₹{pkg.extraReward} Extra
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className={`p-2.5 rounded-2xl border text-[11px] flex items-center justify-between ${subBox}`}>
                                    <span className={mutedText}>Receive (INR)</span>
                                    <span className={`font-black font-mono ${themeTokens.positiveText}`}>
                                      ₹{Math.round((Number(pkg.amount) + commAmt) * usdtRate + Number(pkg.extraReward || 0)).toLocaleString('en-IN')}
                                    </span>
                                  </div>

                                  <button
                                    type="button"
                                    disabled={reserving}
                                    onClick={() => handleClickPackage(pkg)}
                                    className={`w-full py-2.5 text-xs font-black tracking-wide flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50 ${accentBtn}`}
                                  >
                                    <Zap className="w-3.5 h-3.5" />
                                    <span>BUY</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Manual Deposit & Live Calculator (Always available) */}
                      <div className={`p-4 rounded-3xl border space-y-3 ${cardBg}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black">Manual Deposit &amp; Calculator</span>
                          <span className={`text-[11px] font-bold ${isFamApp ? 'text-[#4FD6A8]' : 'text-emerald-500'}`}>
                            1 USDT = ₹{usdtRate}{Number(depositConfig.minDepositUsdt || 0) > 0 ? ` • Min $${depositConfig.minDepositUsdt}` : ''}
                          </span>
                        </div>

                        <div className={`flex items-center gap-2 p-1.5 rounded-2xl border ${subBox}`}>
                          <span className="px-2.5 py-2 rounded-xl bg-[#26A17B] text-white text-xs font-black shrink-0 inline-flex items-center gap-1.5">
                            <svg viewBox="0 0 32 32" className="w-4 h-4">
                              <path
                                d="M17.92 17.05v-.01c-.11.01-.68.04-1.95.04-1.01 0-1.72-.03-1.97-.04v.01c-3.9-.17-6.81-.85-6.81-1.66 0-.81 2.91-1.49 6.81-1.66v2.65c.26.02.98.06 1.99.06 1.21 0 1.82-.05 1.93-.06v-2.65c3.89.17 6.8.85 6.8 1.66 0 .81-2.91 1.49-6.8 1.66zm0-3.59v-2.37h5.45V7.47H8.55v3.62h5.45v2.37c-4.41.2-7.73 1.08-7.73 2.13 0 1.05 3.32 1.93 7.73 2.13v7.63h3.92v-7.63c4.4-.2 7.72-1.08 7.72-2.13 0-1.05-3.32-1.93-7.72-2.13z"
                                fill="#fff"
                              />
                            </svg>
                            <span>USDT</span>
                          </span>
                          <input
                            type="number"
                            min="1"
                            step="any"
                            value={usdtAmount}
                            onChange={(e) => setUsdtAmount(e.target.value)}
                            placeholder="Enter amount (e.g. 103)"
                            className="w-full bg-transparent px-2 py-1.5 text-sm font-black font-mono outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div className={`p-2.5 rounded-2xl border text-center ${subBox}`}>
                            <span className={`text-[10px] font-bold block ${mutedText}`}>Estimated Bonus</span>
                            <span className="text-xs font-black text-emerald-500 font-mono mt-0.5 block">
                              +{((Number(usdtAmount || 0) * usdtBonusPercent) / 100).toFixed(2)} USDT
                            </span>
                          </div>
                          <div className={`p-2.5 rounded-2xl border text-center ${subBox}`}>
                            <span className={`text-[10px] font-bold block ${mutedText}`}>You Will Receive</span>
                            <span className={`text-xs font-black font-mono mt-0.5 block ${isFamApp ? 'text-[#FFAD00]' : 'text-emerald-500'}`}>
                              ₹{Math.round(Number(usdtAmount || 0) * usdtRate).toLocaleString('en-IN')} INR
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={reserving || !usdtAmount || Number(usdtAmount) <= 0}
                          onClick={async () => {
                            const num = Number(usdtAmount);
                            if (!num || num <= 0 || !isFinite(num)) {
                              showToast('Please enter a valid USDT amount.', 'error');
                              return;
                            }
                            const minUsdt = Number(depositConfig.minDepositUsdt || 0);
                            if (minUsdt > 0 && num < minUsdt) {
                              showToast(`Minimum USDT deposit is $${minUsdt} USDT.`, 'error');
                              return;
                            }
                            setReserving(true);
                            try {
                              const res = await apiService.reserveDepositOrder({
                                userId: user.id,
                                packageAmount: num,
                                cryptoChain: selectedChain,
                              });
                              if (res?.success) {
                                setActiveOrder(res.order);
                                setUsdtAmount('');
                                showToast(res.message || 'USDT order created!', 'success');
                                loadDepositData();
                              } else {
                                showToast(res?.message || 'Unable to create USDT deposit order.', 'error');
                              }
                            } catch {
                              showToast('Network error creating USDT order.', 'error');
                            } finally {
                              setReserving(false);
                            }
                          }}
                          className={`w-full py-3.5 text-sm font-black flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] disabled:opacity-50 transition-all ${accentBtn}`}
                        >
                          {reserving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                          <span>{reserving ? 'Generating Address...' : `Deposit ${selectedChain}`}</span>
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>
            ) : loading ? (
              <div className={`p-8 rounded-3xl border text-center text-xs animate-pulse ${cardBg} ${mutedText}`}>
                Loading live collection orders...
              </div>
            ) : visiblePackages.length === 0 ? (
              <div className={`p-8 rounded-3xl border text-center space-y-2 ${cardBg}`}>
                <Sparkles className={`w-8 h-8 mx-auto opacity-60 ${themeTokens.accentText}`} />
                <p className="text-sm font-black">No Published {depositRail} Orders Right Now</p>
                <p className={`text-xs ${mutedText}`}>
                  Check back shortly for fresh {depositRail} collection orders.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visiblePackages.map((pkg) => {
                  const commAmt = Number(((pkg.amount * pkg.commissionPercent) / 100).toFixed(2));
                  return (
                    <div
                      key={pkg.id}
                      className="p-3 rounded-2xl border border-[#F5B942]/45 hover:border-[#FFAD00]/75 bg-gradient-to-br from-[#3A2909] via-[#1C1406] to-[#0C0904] text-[#FFFDF7] shadow-[inset_0_1px_0_rgba(255,215,100,0.32),0_10px_24px_rgba(0,0,0,0.6)] flex flex-col justify-between gap-2 transition-all duration-200 relative overflow-hidden min-w-0"
                    >
                      <GoldenBannerWatermark />
                      <div className="relative z-10 flex items-center justify-between gap-1.5 min-w-0">
                        <div className="min-w-0">
                          {pkg.mode === 'CRYPTO' && (
                            <span className="px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 inline-block mb-1">
                              USDT {pkg.cryptoChain}
                            </span>
                          )}
                          <h3 className="text-lg font-black tabular-nums text-white drop-shadow-sm truncate leading-tight">
                            {pkg.mode === 'CRYPTO' ? `$${pkg.amount}` : `₹${Number(pkg.amount).toLocaleString('en-IN')}`}
                          </h3>
                        </div>

                        <div className="shrink-0 flex items-center gap-1">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 text-[9.5px] font-black whitespace-nowrap">
                            +{pkg.commissionPercent}% Comm
                          </span>
                          {Number(pkg.extraReward || 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-black bg-[#FFAD00]/20 text-[#FFD166] border border-[#FFAD00]/40 whitespace-nowrap">
                              +₹{pkg.extraReward}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Payout Calculation Breakdown */}
                      <div className="relative z-10 px-2.5 py-2 rounded-xl border border-[#F5B942]/25 bg-black/45 backdrop-blur-xs text-[10px] space-y-0.5 text-white">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-amber-100/75 whitespace-nowrap">Order Amount</span>
                          <span className="font-bold tabular-nums text-white whitespace-nowrap shrink-0">
                            {pkg.mode === 'CRYPTO' ? `$${pkg.amount}` : `₹${Number(pkg.amount).toLocaleString('en-IN')}`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-amber-100/75 whitespace-nowrap">Commission ({pkg.commissionPercent}%)</span>
                          <span className="font-bold tabular-nums text-[#4FD6A8] whitespace-nowrap shrink-0">
                            +{pkg.mode === 'CRYPTO' ? `$${commAmt}` : `₹${commAmt.toLocaleString('en-IN')}`}
                          </span>
                        </div>
                        {Number(pkg.extraReward || 0) > 0 && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-amber-100/75 whitespace-nowrap">Extra Reward</span>
                            <span className="font-bold tabular-nums text-[#FFD166] whitespace-nowrap shrink-0">
                              +₹{Number(pkg.extraReward).toLocaleString('en-IN')}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F5B942]/25 font-black text-[10.5px]">
                          <span className="text-amber-50 whitespace-nowrap">Total You Get</span>
                          <span className="tabular-nums text-[#4FD6A8] whitespace-nowrap shrink-0">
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
                        className={`relative z-10 w-full py-2 text-[11px] font-black tracking-wide flex items-center justify-center gap-1 active:scale-95 disabled:opacity-50 ${accentBtn}`}
                      >
                        <Zap className="w-3 h-3" />
                        <span>BUY</span>
                        <ChevronRight className="w-3 h-3" />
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
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in overflow-y-auto"
            onClick={() => setPickingPackage(null)}
          >
            <div
              className={`w-full sm:max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-5 space-y-4 animate-modal-pop ${themeTokens.modalBg}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-black">Choose Payment App</h3>
                  <p className={`text-xs ${mutedText}`}>
                    {usingConnectedUserTools
                      ? `Your connected tools for ₹${Number(pickingPackage.amount).toLocaleString('en-IN')}`
                      : `Select app to pay ₹${Number(pickingPackage.amount).toLocaleString('en-IN')}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickingPackage(null)}
                  className={`p-1.5 rounded-xl border ${subBox}`}
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!usingConnectedUserTools && (
                <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 ${subBox}`}>
                  <div className="min-w-0">
                    <p className="text-xs font-black">No Tool Connected Yet</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPickingPackage(null);
                      navigate('/tool?add=1');
                    }}
                    className={`px-3 py-1.5 text-[11px] font-black shrink-0 flex items-center gap-1 active:scale-95 ${accentBtn}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Tool</span>
                  </button>
                </div>
              )}

              {paymentAppOptions.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {paymentAppOptions.map((tool) => {
                    const isSelected = selectedOptionKey
                      ? selectedOptionKey === tool.optionKey
                      : selectedTool === tool.name;
                    return (
                      <button
                        key={tool.optionKey}
                        type="button"
                        onClick={() => {
                          setSelectedOptionKey(tool.optionKey);
                          setSelectedTool(tool.name);
                        }}
                        className={`p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 ${
                          isSelected
                            ? isFamApp
                              ? 'border-[#FFAD00] bg-[#FFAD00]/12 ring-2 ring-[#FFAD00]/25'
                              : 'border-purple-500 bg-purple-500/12 ring-2 ring-purple-500/25'
                            : subBox
                        }`}
                      >
                        <PartnerAppIcon
                          id={tool.id}
                          name={tool.name}
                          logoUrl={tool.logoUrl}
                          shortCode={tool.shortCode}
                          accent={tool.accent}
                          accountType={tool.accountType || 'UPI'}
                          className="w-8 h-8"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-black truncate">{tool.name}</p>
                          {tool.subLabel && (
                            <p className={`text-[10px] truncate ${tool.isUserTool ? 'text-emerald-500 font-bold' : mutedText}`}>
                              {tool.subLabel}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <div className="space-y-2">
                {paymentAppOptions.length > 0 && (
                  <button
                    type="button"
                    disabled={!selectedTool || reserving}
                    onClick={() => handleConfirmReserve(pickingPackage, selectedTool)}
                    className={`w-full py-3 text-xs flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50 ${accentBtn}`}
                  >
                    <span>{reserving ? 'Locking Order...' : `Continue with ${selectedTool}`}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}

                {usingConnectedUserTools && (
                  <button
                    type="button"
                    onClick={() => {
                      setPickingPackage(null);
                      navigate('/tool?add=1');
                    }}
                    className={`w-full py-2.5 text-[11px] font-bold flex items-center justify-center gap-1 ${
                      isFamApp ? 'rounded-full' : 'rounded-2xl'
                    } ${themeTokens.secondaryBtn}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Another Tool</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* GO FOR PAY SHARE / DIRECT APP LAUNCHER SHEET */}
      {showGoPaySheet && activeOrder && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in overflow-y-auto"
            onClick={() => setShowGoPaySheet(false)}
          >
            <div
              className={`w-full sm:max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-5 space-y-4 animate-modal-pop ${themeTokens.modalBg}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${themeTokens.accentIconBox}`}>
                    <Send className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black">Pay via {activeOrder.selectedTool || 'UPI App'}</h3>
                    <p className={`text-[11px] ${mutedText}`}>
                      Pre-fills UPI ID &amp; ₹{Number(activeOrder.packageAmount).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGoPaySheet(false)}
                  className={`p-1.5 rounded-xl border ${subBox}`}
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className={`p-3 rounded-2xl border text-xs space-y-1 ${subBox}`}>
                <div className="flex justify-between gap-2">
                  <span className={mutedText}>Paying To:</span>
                  <span className="font-mono font-black truncate">{activeOrder.channelDetails?.upiId}</span>
                </div>
                <div className="flex justify-between">
                  <span className={mutedText}>Amount:</span>
                  <span className={`font-black ${themeTokens.positiveText}`}>
                    ₹{Number(activeOrder.packageAmount).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {selectedToolObj && (
                  <button
                    type="button"
                    onClick={() => handleLaunchGoPay(selectedToolObj.upiScheme)}
                    className={`w-full py-3 text-xs flex items-center justify-center gap-2 active:scale-95 ${accentBtn}`}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Open {selectedToolObj.name} &amp; Pay Now</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleLaunchGoPay('upi://pay')}
                  className={`w-full py-3 text-xs font-bold flex items-center justify-center gap-2 active:scale-95 ${
                    isFamApp ? 'rounded-full' : 'rounded-2xl'
                  } ${themeTokens.secondaryBtn}`}
                >
                  <QrCode className={`w-4 h-4 ${themeTokens.accentText}`} />
                  <span>Open System UPI Chooser</span>
                </button>
              </div>

              <p className={`text-[11px] text-center ${mutedText}`}>
                After paying in {activeOrder.selectedTool || 'your UPI app'}, save the 12-digit UTR and submit it on this page.
              </p>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* BILINGUAL ORDER CANCEL WARNING MODAL */}
      {showCancelModal && (
        <ModalPortal>
          <div
            onClick={() => !cancelling && setShowCancelModal(false)}
            className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm max-h-[calc(100dvh-1.5rem)] overflow-y-auto my-auto rounded-3xl border p-4 space-y-2.5 shadow-2xl animate-modal-pop relative ${themeTokens.modalBg}`}
            >
              <button
                type="button"
                onClick={() => !cancelling && setShowCancelModal(false)}
                className={`absolute top-3 right-3 p-1.5 rounded-xl border ${subBox}`}
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              {/* Compact Hero Animated Warning Emblem */}
              <div className="flex flex-col items-center text-center space-y-1.5">
                <div className="relative flex items-center justify-center w-14 h-14">
                  <span className="absolute inset-0.5 rounded-full bg-rose-500/25 animate-warn-ring pointer-events-none" />
                  <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500/25 via-rose-500/15 to-amber-500/20 border border-rose-500/45 shadow-[0_0_20px_rgba(244,63,94,0.28)] flex items-center justify-center text-rose-400">
                    <AlertTriangle className="w-7 h-7 stroke-[2.25] animate-warn-bob" />
                  </div>
                </div>
                <div>
                  <h3 className="text-base font-black text-rose-500 tracking-tight leading-tight">
                    Order Cancel Warning!
                  </h3>
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-400 border border-rose-500/30">
                    Daily limit: {cancelInfo.remaining}/3 left
                  </span>
                </div>
              </div>

              <div
                className={`p-2.5 rounded-2xl border text-[11px] space-y-1.5 leading-snug ${
                  isDark ? 'bg-rose-500/10 border-rose-500/25 text-slate-200' : 'bg-rose-50 border-rose-200 text-slate-800'
                }`}
              >
                <p className="font-bold">
                  If already paid, DO NOT cancel! Max 3 cancellations/day allowed.
                </p>
                <p className="font-semibold border-t border-rose-500/20 pt-1.5 opacity-95">
                  पेमेंट कर दिया है तो कैंसल न करें! दिन में अधिकतम 3 बार कैंसल मान्य है।
                </p>
              </div>

              <div
                className={`p-2.5 rounded-2xl border text-[11px] leading-snug flex items-start gap-2.5 ${
                  isDark
                    ? 'bg-amber-500/12 border-amber-500/35 text-amber-200'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/35 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-3.5 h-3.5 animate-warn-bob" />
                </div>
                <div className="space-y-0.5">
                  <p className="font-black">
                    Cancelling multiple orders without reason may block your account soon.
                  </p>
                  <p className="font-semibold opacity-90 text-[10.5px]">
                    बिना कारण बार-बार ऑर्डर कैंसल करने पर अकाउंट ब्लॉक हो सकता है।
                  </p>
                </div>
              </div>

              <div className="flex gap-2.5 pt-0.5">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setShowCancelModal(false)}
                  className={`flex-1 py-3 text-xs font-black ${
                    isFamApp ? 'rounded-full' : 'rounded-2xl'
                  } ${themeTokens.secondaryBtn}`}
                >
                  Keep Order
                </button>
                <button
                  type="button"
                  disabled={cancelWaitSeconds > 0 || cancelling}
                  onClick={handleConfirmCancelOrder}
                  className={`flex-1 py-3 bg-rose-600 hover:bg-rose-500 disabled:bg-rose-600/40 disabled:cursor-not-allowed text-white text-xs font-black transition-all active:scale-95 ${
                    isFamApp ? 'rounded-full' : 'rounded-2xl'
                  }`}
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
        </ModalPortal>
      )}
    </AppShell>
  );
};
