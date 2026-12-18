import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { ModalPortal } from '../components/common/ModalPortal';
import { PartnerAppIcon } from '../components/common/PartnerAppIcons';
import { SecurityPinModal } from '../components/common/SecurityPinModal';
import { PinSlotInput } from '../components/common/PinSlotInput';
import { apiService } from '../services/apiService';
import { playFamPayChime } from '../utils/soundEffects';
import {
  Plus,
  CheckCircle2,
  Clock,
  Smartphone,
  KeyRound,
  Star,
  ArrowLeft,
  ChevronRight,
  Copy,
  Check,
  X,
  Trash2,
  RefreshCw,
  Lock,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useSearchParams, useNavigate } from 'react-router-dom';

const FIVE_MINUTES_MS = 5 * 60 * 1000;

function formatMmSs(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const ToolPage = () => {
  const { user, refreshUserData, isDark, isFamApp, themeTokens, showToast } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const isAddPage = searchParams.get('add') === '1';

  // Bank Account Rule: Only for USDT Sellers (configurable by Admin)
  const [bankOnlyForUsdtSellers, setBankOnlyForUsdtSellers] = useState(true);
  const [hasUsdtDeposit, setHasUsdtDeposit] = useState(false);
  const [showUsdOnlyModal, setShowUsdOnlyModal] = useState(false);

  // PIN Gate before adding / re-linking a Tool
  const [pinVerifiedForTool, setPinVerifiedForTool] = useState(false);
  const [showPinSetupModal, setShowPinSetupModal] = useState(false);
  const [showPinVerifyModal, setShowPinVerifyModal] = useState(false);
  const [toolPinInput, setToolPinInput] = useState('');
  const [verifyingToolPin, setVerifyingToolPin] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const [accounts, setAccounts] = useState([]);
  const [partnerTools, setPartnerTools] = useState([]);
  const [filterTab, setFilterTab] = useState('ALL'); // 'ALL' | 'UPI' | 'UPI_BUSINESS' | 'BANK'
  const [loading, setLoading] = useState(true);

  // Selected Tool Detail Popup
  const [selectedToolDetail, setSelectedToolDetail] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  // 2-Step Add Flow: step 'SELECT' (Provider picker + top Continue) -> step 'DETAILS' (Image 1 & 2 form)
  const [addStep, setAddStep] = useState('SELECT');
  const [accountType, setAccountType] = useState('UPI'); // 'UPI' | 'UPI_BUSINESS' | 'BANK'
  const [selectedProviderId, setSelectedProviderId] = useState('');

  // Details Form Fields (Image 1 & 2)
  const [upiId, setUpiId] = useState('');
  const [mobile, setMobile] = useState(() => String(user?.mobile || '').replace(/\D/g, '').slice(-10));
  const [holderName, setHolderName] = useState(user?.fullName || '');
  const [merchantName, setMerchantName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [bankName, setBankName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Verification Pipeline Modals:
  // 1) 60s Countdown Popup ('Wallet verification' - Image 3)
  const [waitingVerifyAcc, setWaitingVerifyAcc] = useState(null);
  const [waitCountdown, setWaitCountdown] = useState(60);

  // 2) OTP / Code Input Modal (no digit watermark, strict 4-6 digits)
  const [selectedAccountForCode, setSelectedAccountForCode] = useState(null);
  const [verificationCodeInput, setVerificationCodeInput] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [codeNowTick, setCodeNowTick] = useState(Date.now());

  // 3) Under Review Popup ('Wait for few minutes' after OTP submitted)
  const [underReviewAcc, setUnderReviewAcc] = useState(null);

  // 4) Animated Green Approved Success Popup (Image 5)
  const [approvedSuccessAcc, setApprovedSuccessAcc] = useState(null);

  // Relink busy state
  const [relinkingId, setRelinkingId] = useState('');

  const modalProviders = useMemo(() => {
    return partnerTools.filter((t) => t.allowForPayout !== false && (t.accountForm || 'UPI') === accountType);
  }, [partnerTools, accountType]);

  const selectedProvider =
    modalProviders.find((t) => t.id === selectedProviderId) ||
    modalProviders[0] ||
    null;
    null;

  const openAddPageImmediate = useCallback(
    (type = 'UPI', providerId = '') => {
      let cleanType = type === 'ALL' ? 'UPI' : type || 'UPI';
      if (cleanType === 'BANK' && bankOnlyForUsdtSellers && !hasUsdtDeposit) {
        cleanType = 'UPI';
        setShowUsdOnlyModal(true);
      }
      setAccountType(cleanType);
      setAddStep('SELECT');

      if (providerId) {
        setSelectedProviderId(providerId);
      } else {
        const firstProvider = partnerTools.find(
          (t) => t.allowForPayout !== false && (t.accountForm || 'UPI') === cleanType
        );
        setSelectedProviderId(firstProvider ? firstProvider.id : '');
      }

      setSelectedToolDetail(null);
      const next = new URLSearchParams(searchParams);
      next.set('add', '1');
      setSearchParams(next);
    },
    [partnerTools, searchParams, setSearchParams, bankOnlyForUsdtSellers, hasUsdtDeposit]
  );

  const openAddPage = useCallback(
    (type = 'UPI', providerId = '') => {
      if (user?.pinLocked) {
        showToast('Your Security PIN is locked. Contact Admin / Support to reset it.', 'error');
        return;
      }
      if (pinVerifiedForTool) {
        openAddPageImmediate(type, providerId);
        return;
      }
      setPendingAction({ kind: 'ADD', type, providerId });
      if (!user?.hasPin) {
        showToast('Set up your 4-digit Security PIN first to add a tool.', 'info');
        setShowPinSetupModal(true);
      } else {
        setToolPinInput('');
        setShowPinVerifyModal(true);
      }
    },
    [user?.pinLocked, user?.hasPin, pinVerifiedForTool, openAddPageImmediate, showToast]
  );

  const closeAddPage = useCallback(() => {
    setAddStep('SELECT');
    setPinVerifiedForTool(false);
    if (searchParams.has('add')) {
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const pendingVerifyKey = user?.id ? `fampay_pending_verify_tools_${user.id}` : '';
  const getPendingVerifyIds = useCallback(() => {
    if (!pendingVerifyKey) return [];
    try {
      const raw = localStorage.getItem(pendingVerifyKey);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }, [pendingVerifyKey]);

  const rememberPendingVerifyId = useCallback((accId) => {
    if (!pendingVerifyKey || !accId) return;
    try {
      const current = getPendingVerifyIds();
      if (!current.includes(accId)) {
        localStorage.setItem(pendingVerifyKey, JSON.stringify([...current, accId]));
      }
    } catch {}
  }, [pendingVerifyKey, getPendingVerifyIds]);

  const forgetPendingVerifyId = useCallback((accId) => {
    if (!pendingVerifyKey || !accId) return;
    try {
      const next = getPendingVerifyIds().filter((id) => id !== accId);
      localStorage.setItem(pendingVerifyKey, JSON.stringify(next));
    } catch {}
  }, [pendingVerifyKey, getPendingVerifyIds]);

  const fetchAccounts = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [res, toolsRes] = await Promise.all([
        apiService.getToolAccounts(user.id),
        apiService.getPartnerTools()
      ]);
      if (res?.success) {
        const freshList = res.accounts || [];
        const trackedIds = getPendingVerifyIds();
        let newlyApproved = null;
        freshList.forEach((a) => {
          if (['PENDING_REVIEW', 'CODE_REQUIRED', 'UNDER_REVIEW'].includes(a.status)) {
            rememberPendingVerifyId(a.id);
          } else if (a.status === 'APPROVED' && trackedIds.includes(a.id)) {
            forgetPendingVerifyId(a.id);
            if (!newlyApproved) newlyApproved = a;
          } else if ((a.status === 'REJECTED' || a.status === 'RELINK_REQUIRED') && trackedIds.includes(a.id)) {
            forgetPendingVerifyId(a.id);
          }
        });

        setAccounts(freshList);
        if (newlyApproved) {
          playFamPayChime();
          setWaitingVerifyAcc(null);
          setUnderReviewAcc(null);
          setSelectedAccountForCode(null);
          setApprovedSuccessAcc(newlyApproved);
        }
        if (res.bankOnlyForUsdtSellers !== undefined) {
          setBankOnlyForUsdtSellers(Boolean(res.bankOnlyForUsdtSellers));
        }
        if (res.hasUsdtDeposit !== undefined) {
          setHasUsdtDeposit(Boolean(res.hasUsdtDeposit));
        }
        setSelectedToolDetail((prev) =>
          prev ? freshList.find((a) => a.id === prev.id) || null : null
        );
      }
      if (toolsRes?.success) {
        const list = toolsRes.tools || [];
        setPartnerTools(list);
        if (!selectedProviderId) {
          const firstUpi = list.find((t) => t.allowForPayout !== false && (t.accountForm || 'UPI') !== 'BANK');
          if (firstUpi) setSelectedProviderId(firstUpi.id);
        }
      }
    } catch (e) {
      console.error('Fetch accounts error:', e);
    } finally {
      setLoading(false);
    }
  }, [user?.id, selectedProviderId, getPendingVerifyIds, rememberPendingVerifyId, forgetPendingVerifyId]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  // Guard direct navigation to /tool?add=1 without PIN verification
  useEffect(() => {
    if (isAddPage && !pinVerifiedForTool) {
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
      if (user?.pinLocked) {
        showToast('Your Security PIN is locked. Contact Admin / Support to reset it.', 'error');
      } else if (!user?.hasPin) {
        setPendingAction({ kind: 'ADD', type: 'UPI', providerId: '' });
        setShowPinSetupModal(true);
      } else {
        setPendingAction({ kind: 'ADD', type: 'UPI', providerId: '' });
        setToolPinInput('');
        setShowPinVerifyModal(true);
      }
    }
  }, [isAddPage, pinVerifiedForTool, user?.pinLocked, user?.hasPin, searchParams, setSearchParams, showToast]);

  // Keep 5-minute timeout timer ticking while Code Entry modal is open or accounts have CODE_REQUIRED
  useEffect(() => {
    const hasCodeReq = Boolean(selectedAccountForCode) || accounts.some((a) => a.status === 'CODE_REQUIRED');
    if (!hasCodeReq) return undefined;
    const timer = setInterval(() => setCodeNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [selectedAccountForCode, accounts]);

  // Auto-expire Code Entry modal if 5 minutes pass after Admin Ask Code
  useEffect(() => {
    if (!selectedAccountForCode?.codeRequestedAt) return;
    const elapsed = codeNowTick - new Date(selectedAccountForCode.codeRequestedAt).getTime();
    if (elapsed >= FIVE_MINUTES_MS) {
      setSelectedAccountForCode(null);
      setVerificationCodeInput('');
      showToast('5-minute verification window expired. Click Re-link to try again.', 'error');
      fetchAccounts();
    }
  }, [codeNowTick, selectedAccountForCode, showToast, fetchAccounts]);

  // 1-Minute (60s) Countdown Effect (UPI only): auto-opens Code Entry modal when timer hits 0
  useEffect(() => {
    if (!waitingVerifyAcc || waitingVerifyAcc.accountType === 'BANK') return undefined;
    if (waitCountdown <= 0) {
      const targetAcc = waitingVerifyAcc;
      setWaitingVerifyAcc(null);
      setSelectedAccountForCode(targetAcc);
      setVerificationCodeInput('');
      return undefined;
    }
    const tick = setTimeout(() => setWaitCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(tick);
  }, [waitingVerifyAcc, waitCountdown]);

  // Live Status Polling for waitingVerifyAcc (60s window) & underReviewAcc (Wait for few minutes)
  useEffect(() => {
    const watched = waitingVerifyAcc || underReviewAcc || selectedAccountForCode;
    if (!watched || !user?.id) return undefined;

    const poller = setInterval(async () => {
      try {
        const res = await apiService.getToolAccounts(user.id);
        if (!res?.success || !Array.isArray(res.accounts)) return;
        setAccounts(res.accounts);
        const fresh = res.accounts.find((a) => a.id === watched.id);
        if (!fresh) return;

        if (fresh.status === 'APPROVED') {
          forgetPendingVerifyId(fresh.id);
          playFamPayChime();
          setWaitingVerifyAcc(null);
          setUnderReviewAcc(null);
          setSelectedAccountForCode(null);
          setApprovedSuccessAcc(fresh);
          return;
        }

        if (fresh.status === 'REJECTED' || fresh.status === 'RELINK_REQUIRED') {
          forgetPendingVerifyId(fresh.id);
          setWaitingVerifyAcc(null);
          setUnderReviewAcc(null);
          setSelectedAccountForCode(null);
          showToast(
            fresh.status === 'RELINK_REQUIRED'
              ? 'Verification expired. Please click Re-link.'
              : 'Tool verification was rejected. Click Re-link to retry.',
            'error'
          );
          return;
        }

        if (waitingVerifyAcc && fresh.status === 'CODE_REQUIRED') {
          setWaitingVerifyAcc(null);
          setSelectedAccountForCode(fresh);
          setVerificationCodeInput('');
        }
      } catch {
        // retry on next tick
      }
    }, 2000);

    return () => clearInterval(poller);
  }, [waitingVerifyAcc, underReviewAcc, selectedAccountForCode, user?.id, showToast, forgetPendingVerifyId]);

  // Background lightweight poll when user has any active pending / under-review / code-required tools
  useEffect(() => {
    if (!user?.id || waitingVerifyAcc || underReviewAcc) return undefined;
    const hasPending = accounts.some((a) =>
      ['PENDING_REVIEW', 'CODE_REQUIRED', 'UNDER_REVIEW'].includes(a.status)
    );
    if (!hasPending) return undefined;
    const bg = setInterval(() => {
      fetchAccounts();
    }, 5000);
    return () => clearInterval(bg);
  }, [user?.id, accounts, waitingVerifyAcc, underReviewAcc, fetchAccounts]);

  const executeRelink = useCallback(
    async (acc) => {
      if (!acc?.id || !user?.id) return;
      setRelinkingId(acc.id);
      try {
        const res = await apiService.relinkToolAccount(acc.id, user.id);
        if (res?.success && res.account) {
          rememberPendingVerifyId(res.account.id);
          setSelectedToolDetail(null);
          setAccounts((prev) => prev.map((a) => (a.id === acc.id ? res.account : a)));
          setWaitingVerifyAcc(res.account);
          setWaitCountdown(60);
          showToast('Re-link initiated! Wait for verification code.', 'info');
        } else {
          showToast(res?.message || 'Failed to initiate re-link', 'error');
        }
      } catch {
        showToast('Network error initiating re-link', 'error');
      } finally {
        setRelinkingId('');
      }
    },
    [user?.id, showToast]
  );

  const handleRelinkClick = useCallback(
    (e, acc) => {
      if (e) e.stopPropagation();
      if (user?.pinLocked) {
        showToast('Your Security PIN is locked. Contact Admin / Support to reset it.', 'error');
        return;
      }
      if (pinVerifiedForTool) {
        executeRelink(acc);
        return;
      }
      setPendingAction({ kind: 'RELINK', account: acc });
      if (!user?.hasPin) {
        showToast('Set up your 4-digit Security PIN first to re-link a tool.', 'info');
        setShowPinSetupModal(true);
      } else {
        setToolPinInput('');
        setShowPinVerifyModal(true);
      }
    },
    [user?.pinLocked, user?.hasPin, pinVerifiedForTool, executeRelink, showToast]
  );

  const handleVerifyToolPin = async (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(toolPinInput)) {
      showToast('Please enter your 4-digit Security PIN!', 'error');
      return;
    }
    setVerifyingToolPin(true);
    try {
      const res = await apiService.verifyPin(user.id, toolPinInput);
      if (res?.success) {
        setShowPinVerifyModal(false);
        setToolPinInput('');
        setPinVerifiedForTool(true);
        const action = pendingAction;
        setPendingAction(null);
        if (action?.kind === 'RELINK' && action.account) {
          executeRelink(action.account);
        } else {
          openAddPageImmediate(action?.type || 'UPI', action?.providerId || '');
        }
      } else if (res?.needsPinSetup) {
        setShowPinVerifyModal(false);
        setShowPinSetupModal(true);
      } else {
        showToast(res?.message || 'Incorrect Security PIN!', 'error');
        setToolPinInput('');
        if (res?.pinLocked) {
          setShowPinVerifyModal(false);
          if (refreshUserData) refreshUserData(user.id).catch(() => {});
        }
      }
    } catch {
      showToast('Network error verifying PIN. Try again.', 'error');
    } finally {
      setVerifyingToolPin(false);
    }
  };

  const handleAddAccount = async (e) => {
    e.preventDefault();
    if (!holderName.trim()) {
      showToast('Please enter Account Holder Name', 'error');
      return;
    }
    if (accountType !== 'BANK') {
      if (!/^[\w.-]+@[\w.-]{2,}$/.test(upiId.trim())) {
        showToast('Enter a valid UPI ID (e.g. name@bank)', 'error');
        return;
      }
      if (!/^\d{10}$/.test(mobile.trim())) {
        showToast('Enter a valid 10-digit UPI number', 'error');
        return;
      }
    }
    if (accountType === 'UPI_BUSINESS' && !merchantName.trim()) {
      showToast('Please enter Merchant Name', 'error');
      return;
    }
    if (accountType === 'BANK' && (!accountNumber.trim() || !ifscCode.trim())) {
      showToast('Please enter Bank Account Number and IFSC Code', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiService.addToolAccount({
        userId: user.id,
        accountType,
        upiId: accountType !== 'BANK' ? upiId.trim() : null,
        mobile: mobile.trim(),
        merchantName: accountType === 'UPI_BUSINESS' ? merchantName.trim() : '',
        businessCategory: '',
        accountNumber: accountType === 'BANK' ? accountNumber.trim() : null,
        ifscCode: accountType === 'BANK' ? ifscCode.trim().toUpperCase() : null,
        holderName: holderName.trim(),
        bankName: accountType === 'BANK' ? bankName.trim() : null,
        providerId: selectedProvider?.id || '',
        providerName: selectedProvider?.name || (accountType === 'BANK' ? bankName.trim() || 'Bank' : 'UPI App'),
        providerLogoUrl: selectedProvider?.logoUrl || ''
      });

      if (res?.success) {
        setUpiId('');
        setMerchantName('');
        setAccountNumber('');
        setIfscCode('');
        setBankName('');
        setFilterTab('ALL');
        closeAddPage();
        await fetchAccounts();
        if (res.account) {
          rememberPendingVerifyId(res.account.id);
          setWaitingVerifyAcc(res.account);
          setWaitCountdown(60);
        }
      } else if (res?.bankRestricted) {
        setShowUsdOnlyModal(true);
      } else {
        showToast(res?.message || 'Failed to add account', 'error');
      }
    } catch {
      showToast('Failed to add account. Check network.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    if (!selectedAccountForCode) return;
    const cleanCode = verificationCodeInput.replace(/\D/g, '');
    if (cleanCode.length < 4 || cleanCode.length > 6) {
      showToast('Please enter a valid 4 to 6-digit code', 'error');
      return;
    }

    setVerifyingCode(true);
    try {
      const res = await apiService.verifyToolCode(selectedAccountForCode.id, cleanCode, user.id);
      if (res?.success) {
        const updatedAcc = res.account || { ...selectedAccountForCode, status: 'UNDER_REVIEW' };
        setSelectedAccountForCode(null);
        setVerificationCodeInput('');
        setUnderReviewAcc(updatedAcc);
        setFilterTab('ALL');
        await fetchAccounts();
      } else {
        showToast(res?.message || 'Could not submit verification code', 'error');
        if (res?.expired) {
          setSelectedAccountForCode(null);
          setVerificationCodeInput('');
          await fetchAccounts();
        }
      }
    } catch {
      showToast('Verification error. Please retry.', 'error');
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleDeleteAccount = async (accountId) => {
    if (!window.confirm('Remove this tool? You can re-add it anytime.')) return;
    try {
      const res = await apiService.deleteToolAccount(accountId);
      if (res.success) {
        showToast('Tool removed successfully', 'success');
        setSelectedToolDetail(null);
        await fetchAccounts();
      } else {
        showToast(res.message || 'Failed to remove tool', 'error');
      }
    } catch {
      showToast('Failed to remove tool', 'error');
    }
  };

  const copyText = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    showToast(`${label} copied!`, 'success');
    setTimeout(() => setCopiedField(''), 1800);
  };

  const sortedAccounts = useMemo(() => {
    const rank = (acc) => {
      if (acc.status === 'APPROVED' && acc.isPrimary) return 0;
      if (acc.status === 'APPROVED') return 1;
      if (acc.status === 'CODE_REQUIRED') return 2;
      if (acc.status === 'UNDER_REVIEW' || acc.status === 'PENDING_REVIEW') return 3;
      return 4;
    };
    return [...accounts]
      .filter((a) => filterTab === 'ALL' || (a.accountType || 'UPI') === filterTab)
      .sort((a, b) => rank(a) - rank(b));
  }, [accounts, filterTab]);

  const cardStyle = themeTokens.card;
  const subBox = themeTokens.subBox;
  const mutedText = themeTokens.mutedText;
  const primaryBtn = `${isFamApp ? 'rounded-full' : 'rounded-2xl'} ${themeTokens.primaryBtn}`;

  const renderStatusPill = (status) => {
    if (status === 'APPROVED') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10.5px] font-black bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 inline-flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-85" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          Online
        </span>
      );
    }
    if (status === 'UNDER_REVIEW') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10.5px] font-black bg-purple-500/15 text-purple-400 border border-purple-500/30 inline-flex items-center gap-1">
          <Clock className="w-3 h-3 animate-spin" />
          Under Review
        </span>
      );
    }
    if (status === 'CODE_REQUIRED') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10.5px] font-black bg-amber-500/15 text-amber-500 border border-amber-500/30 inline-flex items-center gap-1 animate-pulse">
          <KeyRound className="w-3 h-3" />
          Enter Code
        </span>
      );
    }
    if (status === 'PENDING_REVIEW') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10.5px] font-black bg-blue-500/15 text-blue-400 border border-blue-500/30 inline-flex items-center gap-1">
          <Clock className="w-3 h-3" />
          Verifying
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-[10.5px] font-black bg-rose-500/15 text-rose-500 border border-rose-500/30 inline-flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-rose-500" />
        Offline
      </span>
    );
  };

  const remainingCodeSeconds = useMemo(() => {
    if (!selectedAccountForCode?.codeRequestedAt) return null;
    const elapsed = codeNowTick - new Date(selectedAccountForCode.codeRequestedAt).getTime();
    return Math.max(0, Math.ceil((FIVE_MINUTES_MS - elapsed) / 1000));
  }, [selectedAccountForCode, codeNowTick]);

  return (
    <AppShell title={isAddPage && pinVerifiedForTool ? (addStep === 'DETAILS' ? (selectedProvider?.name || 'Add Account') : 'Select Tool') : 'Tools'}>
      {isAddPage && pinVerifiedForTool ? (
        <div className={`px-4 py-4 space-y-4 animate-fade-up ${addStep === 'SELECT' ? 'pb-40' : 'pb-28'}`}>
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => (addStep === 'DETAILS' ? setAddStep('SELECT') : closeAddPage())}
              className={`px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 active:scale-95 transition-all ${subBox}`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${themeTokens.accentBadge}`}>
              {accountType === 'BANK' ? 'Bank Account' : accountType === 'UPI_BUSINESS' ? 'Business UPI' : 'Personal UPI'}
            </span>
          </div>

          {addStep === 'SELECT' ? (
            <>
              {/* STEP 1: SELECT TOOL CATEGORY & APP */}
              <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${cardStyle}`}>
                <div>
                  <p className={`text-[10px] font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
                    Tool Category
                  </p>
                  <div className={`grid grid-cols-3 gap-1 p-1 rounded-2xl border ${themeTokens.tabTrack}`}>
                    {[
                      { id: 'UPI', label: 'Personal UPI' },
                      { id: 'UPI_BUSINESS', label: 'Business UPI' },
                      { id: 'BANK', label: 'Bank (USDT)' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          if (opt.id === 'BANK' && bankOnlyForUsdtSellers && !hasUsdtDeposit) {
                            setShowUsdOnlyModal(true);
                            return;
                          }
                          setAccountType(opt.id);
                          const firstForCat = partnerTools.find(
                            (t) => t.allowForPayout !== false && (t.accountForm || 'UPI') === opt.id
                          );
                          setSelectedProviderId(firstForCat ? firstForCat.id : '');
                        }}
                        className={`py-2 px-1.5 rounded-xl text-[11px] font-black transition-all flex items-center justify-center ${
                          accountType === opt.id ? themeTokens.tabActive : themeTokens.tabInactive
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {modalProviders.length > 0 ? (
                  <div>
                    <p className={`text-[10px] font-black uppercase tracking-wider mb-2 ${mutedText}`}>
                      Select {accountType === 'BANK' ? 'Bank' : 'UPI App'}
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {modalProviders.map((tool) => {
                        const active = (selectedProvider?.id || '') === tool.id;
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => setSelectedProviderId(tool.id)}
                            className={`p-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] ${
                              active
                                ? isFamApp
                                  ? 'border-[#FFAD00] bg-[#FFAD00]/12 ring-2 ring-[#FFAD00]/25'
                                  : 'border-purple-500 bg-purple-500/12 ring-2 ring-purple-500/25'
                                : subBox
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <PartnerAppIcon
                                id={tool.id}
                                name={tool.name}
                                logoUrl={tool.logoUrl}
                                shortCode={tool.shortCode}
                                accent={tool.accent}
                                accountType={tool.accountForm || accountType}
                                className="w-9 h-9 shrink-0"
                              />
                              <span className="text-xs font-black leading-snug">{tool.name}</span>
                            </div>
                            {active && (
                              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isFamApp ? 'bg-[#FFAD00]' : 'bg-purple-500'}`} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className={`p-5 rounded-2xl border text-center space-y-1 ${subBox}`}>
                    <p className="text-xs font-black">
                      No {accountType === 'BANK' ? 'Bank' : accountType === 'UPI_BUSINESS' ? 'Business UPI' : 'Personal UPI'} Wallets Available
                    </p>
                    <p className={`text-[11px] ${mutedText}`}>
                      {accountType === 'BANK'
                        ? 'You can continue to enter your bank account details manually.'
                        : 'Ask Admin to add a wallet provider in this category.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Full-Width Bottom 'Continue' Action Tab Above Bottom Nav */}
              {(accountType === 'BANK' || (modalProviders.length > 0 && selectedProvider)) && (
                <div className={`fixed inset-x-0 z-30 pointer-events-none flex justify-center ${isFamApp ? 'bottom-[84px]' : 'bottom-[74px]'}`}>
                  <div className="w-full max-w-[430px] px-4">
                    <button
                      type="button"
                      onClick={() => setAddStep('DETAILS')}
                      className={`pointer-events-auto w-full py-3.5 px-5 font-black text-sm flex items-center justify-center gap-2 shadow-[0_12px_30px_rgba(0,0,0,0.45)] active:scale-[0.98] transition-all cursor-pointer ${primaryBtn}`}
                    >
                      <span>Continue</span>
                      <ChevronRight className="w-4 h-4 stroke-[2.75]" />
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* STEP 2: IMAGE 1 & 2 STYLE CLEAN DETAILS FORM */
            <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${cardStyle}`}>
              {/* Clean Provider Card (NO payin/payout range numbers) */}
              <div className={`p-3.5 rounded-2xl border flex items-center gap-3 ${subBox}`}>
                <PartnerAppIcon
                  id={selectedProvider?.id}
                  name={selectedProvider?.name || (accountType === 'BANK' ? 'Bank' : 'UPI App')}
                  logoUrl={selectedProvider?.logoUrl}
                  shortCode={selectedProvider?.shortCode}
                  accent={selectedProvider?.accent}
                  accountType={selectedProvider?.accountForm || accountType}
                  className="w-11 h-11"
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-black truncate">
                    {selectedProvider?.name || (accountType === 'BANK' ? 'Bank Account' : 'UPI Wallet')}
                  </h3>
                  <p className={`text-[11px] truncate ${mutedText}`}>
                    {accountType === 'BANK' ? 'USDT Bank Payout Tool' : 'Instant Payin / Payout Tool'}
                  </p>
                </div>
              </div>

              <p className={`text-xs leading-snug ${mutedText}`}>
                Enter your {selectedProvider?.name || (accountType === 'BANK' ? 'bank' : 'UPI')} details — these are used for your payin / payout.
              </p>

              <form onSubmit={handleAddAccount} className="space-y-3.5">
                {accountType !== 'BANK' ? (
                  <>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        UPI ID
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="name@bank"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold font-mono outline-none border ${themeTokens.input}`}
                      />
                    </div>

                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        UPI Number
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        placeholder="10-digit UPI number"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold font-mono outline-none border ${themeTokens.input}`}
                      />
                    </div>

                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        Account Holder Name
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="As registered on the account"
                        value={holderName}
                        onChange={(e) => setHolderName(e.target.value)}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border ${themeTokens.input}`}
                      />
                    </div>

                    {accountType === 'UPI_BUSINESS' && (
                      <div>
                        <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                          Merchant / Business Name
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Sharma Traders"
                          value={merchantName}
                          onChange={(e) => setMerchantName(e.target.value)}
                          className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border ${themeTokens.input}`}
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        Account Holder Name
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="As registered on the account"
                        value={holderName}
                        onChange={(e) => setHolderName(e.target.value)}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border ${themeTokens.input}`}
                      />
                    </div>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        Bank Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. State Bank of India / HDFC"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border ${themeTokens.input}`}
                      />
                    </div>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        Bank Account Number
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Enter Account Number"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold font-mono outline-none border ${themeTokens.input}`}
                      />
                    </div>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        IFSC Code
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. SBIN0001234"
                        value={ifscCode}
                        onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold font-mono uppercase outline-none border ${themeTokens.input}`}
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full py-3.5 text-sm font-black active:scale-95 disabled:opacity-60 flex items-center justify-center gap-2 mt-2 ${primaryBtn}`}
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'Adding...' : 'Add account'}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      ) : (
        /* TOOLS LIST + FLOATING '+' BUTTON */
        <>
          <div className="px-4 py-3.5 pb-32 space-y-3 animate-fade-up">
            {accounts.length > 0 && (
              <div className={`grid grid-cols-4 gap-1 p-1 rounded-2xl border ${themeTokens.tabTrack}`}>
                {[
                  { id: 'ALL', label: `All (${accounts.length})` },
                  { id: 'UPI', label: 'UPI' },
                  { id: 'UPI_BUSINESS', label: 'Business' },
                  { id: 'BANK', label: 'Bank' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterTab(tab.id)}
                    className={`py-2 px-1 rounded-xl text-[11px] font-black transition-all truncate ${
                      filterTab === tab.id ? themeTokens.tabActive : themeTokens.tabInactive
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <div className={`p-8 rounded-3xl border text-center text-xs animate-pulse ${cardStyle} ${mutedText}`}>
                Loading tools...
              </div>
            ) : sortedAccounts.length === 0 ? (
              <div className={`p-10 rounded-3xl border border-dashed text-center space-y-2.5 mt-4 ${cardStyle}`}>
                <div className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${themeTokens.accentIconBox}`}>
                  <Smartphone className="w-6 h-6" />
                </div>
                <h3 className="font-black text-sm">No Connected Tools</h3>
                <p className={`text-xs max-w-[240px] mx-auto ${mutedText}`}>
                  Tap the <strong className={themeTokens.accentText}>+ Add Tools</strong> button below to add your UPI or Bank tool.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {sortedAccounts.map((acc) => {
                  const subtitle =
                    acc.accountType === 'BANK'
                      ? `${acc.bankName || 'Bank'} ••${acc.accountNumber?.slice(-4)}`
                      : acc.upiId;
                  const isOffline = acc.status === 'REJECTED' || acc.status === 'RELINK_REQUIRED';

                  return (
                    <div
                      key={acc.id}
                      onClick={() => {
                        if (acc.status === 'CODE_REQUIRED') {
                          setSelectedAccountForCode(acc);
                          setVerificationCodeInput('');
                        } else {
                          setSelectedToolDetail(acc);
                        }
                      }}
                      className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-2.5 cursor-pointer transition-all active:scale-[0.985] ${cardStyle} ${
                        acc.isPrimary
                          ? isFamApp
                            ? 'border-[#FFAD00]/45'
                            : 'border-purple-500/45'
                          : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {/* Left-side Re-link button when tool is Offline (Rejected / 5-min expired) */}
                        {isOffline && (
                          <button
                            type="button"
                            disabled={relinkingId === acc.id}
                            onClick={(e) => handleRelinkClick(e, acc)}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-400 text-[10.5px] font-black inline-flex items-center gap-1 shrink-0 active:scale-95 disabled:opacity-50"
                          >
                            <RefreshCw className={`w-3 h-3 ${relinkingId === acc.id ? 'animate-spin' : ''}`} />
                            <span>Re-link</span>
                          </button>
                        )}

                        <PartnerAppIcon
                          id={acc.providerId}
                          name={acc.providerName || acc.bankName}
                          logoUrl={acc.providerLogoUrl}
                          accountType={acc.accountType}
                          className="w-10 h-10 shrink-0"
                        />

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-black text-sm truncate">
                              {acc.providerName || acc.bankName || acc.holderName}
                            </span>
                          </div>
                          <p className={`text-xs font-mono truncate mt-0.5 ${mutedText}`}>
                            {subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {renderStatusPill(acc.status)}
                        <ChevronRight className={`w-4 h-4 opacity-50 ${mutedText}`} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Full-Width Bottom 'Add Tools' Action Tab */}
          <div className={`fixed inset-x-0 z-30 pointer-events-none flex justify-center ${isFamApp ? 'bottom-[84px]' : 'bottom-[74px]'}`}>
            <div className="w-full max-w-[430px] px-4">
              <button
                type="button"
                onClick={() => openAddPage(filterTab === 'ALL' ? 'UPI' : filterTab)}
                className={`pointer-events-auto w-full py-3.5 px-5 font-black text-sm flex items-center justify-center gap-2 shadow-[0_12px_30px_rgba(0,0,0,0.45)] active:scale-[0.98] transition-all cursor-pointer ${primaryBtn}`}
              >
                <Plus className="w-5 h-5 stroke-[2.75]" />
                <span>Add Tools</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* ======================================================== */}
      {/* MODAL 0: SELECTED TOOL DETAILS POPUP                     */}
      {/* ======================================================== */}
      {selectedToolDetail && (
        <ModalPortal>
          <div
            onClick={() => setSelectedToolDetail(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-5 border shadow-2xl space-y-4 animate-modal-pop relative ${themeTokens.modalBg}`}
            >
              <button
                type="button"
                onClick={() => setSelectedToolDetail(null)}
                className={`absolute top-4 right-4 w-8 h-8 rounded-full border flex items-center justify-center ${subBox}`}
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3 pr-8">
                <PartnerAppIcon
                  id={selectedToolDetail.providerId}
                  name={selectedToolDetail.providerName || selectedToolDetail.bankName}
                  logoUrl={selectedToolDetail.providerLogoUrl}
                  accountType={selectedToolDetail.accountType}
                  className="w-12 h-12"
                />
                <div className="min-w-0">
                  <h3 className="text-base font-black truncate">
                    {selectedToolDetail.providerName || selectedToolDetail.bankName || 'Payout Tool'}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    {renderStatusPill(selectedToolDetail.status)}
                  </div>
                </div>
              </div>

              <div className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${subBox}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={mutedText}>Type</span>
                  <span className="font-bold">
                    {selectedToolDetail.accountType === 'BANK'
                      ? 'Bank Account'
                      : selectedToolDetail.accountType === 'UPI_BUSINESS'
                      ? 'Business UPI'
                      : 'Personal UPI'}
                  </span>
                </div>

                <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                  <span className={mutedText}>Holder Name</span>
                  <span className="font-black text-right">{selectedToolDetail.holderName}</span>
                </div>

                {selectedToolDetail.merchantName && (
                  <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                    <span className={mutedText}>Merchant</span>
                    <span className="font-bold text-right">{selectedToolDetail.merchantName}</span>
                  </div>
                )}

                {selectedToolDetail.upiId && (
                  <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                    <span className={mutedText}>UPI ID</span>
                    <button
                      type="button"
                      onClick={() => copyText(selectedToolDetail.upiId, 'UPI ID')}
                      className="font-mono font-black inline-flex items-center gap-1.5 text-right"
                    >
                      <span>{selectedToolDetail.upiId}</span>
                      {copiedField === 'UPI ID' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 opacity-60" />}
                    </button>
                  </div>
                )}

                {selectedToolDetail.mobile && (
                  <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                    <span className={mutedText}>UPI Number</span>
                    <span className="font-mono font-bold">{selectedToolDetail.mobile}</span>
                  </div>
                )}

                {selectedToolDetail.accountNumber && (
                  <>
                    <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                      <span className={mutedText}>Account No.</span>
                      <button
                        type="button"
                        onClick={() => copyText(selectedToolDetail.accountNumber, 'Account No.')}
                        className="font-mono font-black inline-flex items-center gap-1.5"
                      >
                        <span>{selectedToolDetail.accountNumber}</span>
                        {copiedField === 'Account No.' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 opacity-60" />}
                      </button>
                    </div>
                    <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                      <span className={mutedText}>IFSC</span>
                      <span className="font-mono font-bold">{selectedToolDetail.ifscCode}</span>
                    </div>
                  </>
                )}

                {selectedToolDetail.adminNotes && !/auto-set offline|30 minutes of inactivity/i.test(selectedToolDetail.adminNotes) && (
                  <div className={`pt-2 border-t text-[11px] ${themeTokens.divider} ${mutedText}`}>
                    {selectedToolDetail.adminNotes}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {selectedToolDetail.status === 'CODE_REQUIRED' && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedToolDetail;
                      setSelectedToolDetail(null);
                      setSelectedAccountForCode(target);
                      setVerificationCodeInput('');
                    }}
                    className="w-full py-3 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>Enter Verification Code</span>
                  </button>
                )}

                {(selectedToolDetail.status === 'REJECTED' || selectedToolDetail.status === 'RELINK_REQUIRED') && (
                  <button
                    type="button"
                    onClick={(e) => handleRelinkClick(e, selectedToolDetail)}
                    className={`w-full py-3 text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 ${primaryBtn}`}
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Re-link Tool</span>
                  </button>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteAccount(selectedToolDetail.id)}
                    className={`flex-1 py-2.5 border border-rose-500/35 bg-rose-500/10 text-rose-500 text-xs font-black flex items-center justify-center gap-1.5 hover:bg-rose-500/20 active:scale-95 ${
                      isFamApp ? 'rounded-full' : 'rounded-2xl'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedToolDetail(null)}
                    className={`flex-1 py-2.5 text-xs font-bold ${isFamApp ? 'rounded-full' : 'rounded-2xl'} ${themeTokens.secondaryBtn}`}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 1: IMAGE 3 STYLE 1-MINUTE WALLET VERIFICATION POPUP */}
      {/* ======================================================== */}
      {waitingVerifyAcc && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto">
            <div
              className={`w-full max-w-sm rounded-3xl border shadow-2xl overflow-hidden animate-modal-pop ${themeTokens.modalBg}`}
            >
              <div className={`px-5 py-3.5 border-b flex items-center justify-between ${themeTokens.divider}`}>
                <span className="text-sm font-black">
                  {waitingVerifyAcc.accountType === 'BANK' ? 'Bank verification' : 'Wallet verification'}
                </span>
                <button
                  type="button"
                  onClick={() => setWaitingVerifyAcc(null)}
                  className={`w-7 h-7 rounded-full flex items-center justify-center ${subBox}`}
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 text-center space-y-4">
                <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                  <span className="absolute inset-0 rounded-full bg-blue-500/20 animate-ping" />
                  <div className="relative w-14 h-14 rounded-full bg-blue-600/15 border border-blue-500/35 text-blue-500 flex items-center justify-center">
                    <Loader2 className="w-7 h-7 animate-spin" />
                  </div>
                </div>

                {waitingVerifyAcc.accountType === 'BANK' ? (
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-black">Verifying your account details...</h3>
                    <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                      Your bank account is being verified by Admin. You will be notified once approved.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1">
                      <h3 className="text-sm font-black">Wait For Verification Code</h3>
                      <p className={`text-[11px] ${mutedText}`}>
                        Verifying your details...
                      </p>
                    </div>

                    <div className="text-4xl font-black font-mono tracking-tight text-blue-500 tabular-nums animate-pulse">
                      {formatMmSs(waitCountdown)}
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setWaitingVerifyAcc(null)}
                  className={`px-6 py-2 text-xs font-bold border ${isFamApp ? 'rounded-full' : 'rounded-xl'} ${themeTokens.secondaryBtn}`}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: CLEAN OTP / CODE ENTRY (NO WATERMARK, 4-6 DIGIT) */}
      {/* ======================================================== */}
      {selectedAccountForCode && (
        <ModalPortal>
          <div
            onClick={() => setSelectedAccountForCode(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-6 border shadow-2xl animate-modal-pop ${themeTokens.modalBg}`}
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3 ${themeTokens.accentIconBox}`}>
                <KeyRound className="w-6 h-6" />
              </div>

              <h3 className="text-center font-black text-base">Enter Verification Code</h3>
              <p className={`text-center text-xs mt-1 ${mutedText}`}>
                {selectedAccountForCode.upiId || selectedAccountForCode.accountNumber}
              </p>

              {remainingCodeSeconds !== null && (
                <div className="mt-2.5 flex justify-center">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-black bg-amber-500/15 text-amber-500 border border-amber-500/30">
                    Expires in {formatMmSs(remainingCodeSeconds)}
                  </span>
                </div>
              )}

              <form onSubmit={handleVerifyCode} className="space-y-4 mt-5" autoComplete="off">
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  minLength={4}
                  maxLength={6}
                  autoFocus
                  value={verificationCodeInput}
                  onChange={(e) => setVerificationCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className={`w-full text-center tracking-[0.35em] text-xl font-mono font-black py-3.5 rounded-2xl border outline-none ${themeTokens.input}`}
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedAccountForCode(null)}
                    className={`flex-1 py-3 text-xs font-bold ${isFamApp ? 'rounded-full' : 'rounded-2xl'} ${themeTokens.secondaryBtn}`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={verifyingCode || verificationCodeInput.length < 4 || verificationCodeInput.length > 6}
                    className={`flex-1 py-3 text-xs font-black active:scale-95 disabled:opacity-50 ${primaryBtn}`}
                  >
                    {verifyingCode ? 'Submitting...' : 'Submit'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: UNDER REVIEW POPUP (WAIT FOR FEW MINUTES)       */}
      {/* ======================================================== */}
      {underReviewAcc && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto">
            <div
              className={`w-full max-w-sm rounded-3xl p-6 border shadow-2xl text-center space-y-4 animate-modal-pop ${themeTokens.modalBg}`}
            >
              <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-purple-500/20 animate-ping" />
                <div className="relative w-14 h-14 rounded-2xl bg-purple-600/15 border border-purple-500/35 text-purple-400 flex items-center justify-center">
                  <Clock className="w-7 h-7 animate-spin" />
                </div>
              </div>

              <div>
                <h3 className="text-base font-black">Under Review</h3>
                <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
                  Please wait a few minutes while we review your verification code for{' '}
                  <strong className="font-mono">{underReviewAcc.upiId || underReviewAcc.accountNumber}</strong>.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setUnderReviewAcc(null)}
                className={`w-full py-3 text-xs font-black ${isFamApp ? 'rounded-full' : 'rounded-2xl'} ${themeTokens.secondaryBtn}`}
              >
                OK, Check Status in Tools
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 4: IMAGE 5 STYLE ANIMATED GREEN APPROVED POPUP     */}
      {/* ======================================================== */}
      {approvedSuccessAcc && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto">
            <div
              className={`w-full max-w-sm rounded-3xl p-6 border shadow-2xl text-center space-y-4 animate-modal-pop ${themeTokens.modalBg}`}
            >
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-emerald-500/25 animate-ping" />
                <div className="relative w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-[0_0_30px_rgba(16,185,129,0.55)] animate-success-pop">
                  <Check className="w-9 h-9 stroke-[3]" />
                </div>
              </div>

              <div>
                <h3 className="text-lg font-black text-emerald-500">Verification Successful</h3>
              </div>

              <div className={`p-3.5 rounded-2xl border text-xs text-left space-y-1.5 ${subBox}`}>
                <div className="flex justify-between gap-2">
                  <span className={mutedText}>Tool</span>
                  <span className="font-black">
                    {approvedSuccessAcc.providerName || approvedSuccessAcc.bankName || approvedSuccessAcc.accountType}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className={mutedText}>ID / Account</span>
                  <span className="font-mono font-black text-emerald-500">
                    {approvedSuccessAcc.upiId || approvedSuccessAcc.accountNumber}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className={mutedText}>Status</span>
                  <span className="font-black text-emerald-500 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Online
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setApprovedSuccessAcc(null);
                  setFilterTab('ALL');
                  fetchAccounts();
                }}
                className={`w-full py-3.5 text-xs font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/25 active:scale-95 transition-all ${
                  isFamApp ? 'rounded-full' : 'rounded-2xl'
                }`}
              >
                Done
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* PIN Verification Modal for Adding / Re-linking Tool */}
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
              <p className={`text-center text-xs mt-1 ${mutedText}`}>
                Verify your 4-digit Security PIN to continue.
              </p>

              <form onSubmit={handleVerifyToolPin} className="space-y-4 mt-5" autoComplete="off">
                <PinSlotInput
                  label="4-Digit Security PIN"
                  value={toolPinInput}
                  onChange={setToolPinInput}
                  enterKeyHint="done"
                  autoFocus
                  isFamApp={isFamApp}
                  isDark={isDark}
                  mutedText={mutedText}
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
                    disabled={verifyingToolPin}
                    className={`flex-1 py-3 rounded-2xl font-black text-xs active:scale-95 transition-all disabled:opacity-50 ${themeTokens.primaryBtn}`}
                  >
                    {verifyingToolPin ? 'Verifying...' : 'Continue'}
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
          setPinVerifiedForTool(true);
          const action = pendingAction;
          setPendingAction(null);
          if (action?.kind === 'RELINK' && action.account) {
            executeRelink(action.account);
          } else {
            openAddPageImmediate(action?.type || 'UPI', action?.providerId || '');
          }
        }}
      />
      {/* Bank Account Restriction Modal (Only for USD / USDT Sellers) */}
      {showUsdOnlyModal && (
        <ModalPortal>
          <div
            onClick={() => setShowUsdOnlyModal(false)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-xs rounded-3xl p-6 border shadow-2xl text-center space-y-4 animate-modal-pop ${themeTokens.modalBg}`}
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black">Only for USD / USDT Sellers</h3>
                <p className={`text-xs mt-1.5 leading-relaxed ${mutedText}`}>
                  Bank account linking is only available for users who have deposited USDT. Without a USDT deposit, you can add <strong>Personal UPI</strong> or <strong>Business UPI</strong> only.
                </p>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowUsdOnlyModal(false);
                    if (accountType === 'BANK') setAccountType('UPI');
                  }}
                  className={`flex-1 py-2.5 text-xs font-bold ${isFamApp ? 'rounded-full' : 'rounded-xl'} ${themeTokens.secondaryBtn}`}
                >
                  Use UPI
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowUsdOnlyModal(false);
                    navigate('/deposit');
                  }}
                  className={`flex-1 py-2.5 text-xs font-black active:scale-95 ${primaryBtn}`}
                >
                  Deposit USDT
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </AppShell>
  );
};
