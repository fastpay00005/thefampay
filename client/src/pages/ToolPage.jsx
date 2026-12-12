import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { ModalPortal } from '../components/common/ModalPortal';
import { apiService } from '../services/apiService';
import { playFamPayChime } from '../utils/soundEffects';
import {
  Plus,
  CheckCircle2,
  Clock,
  XCircle,
  Building2,
  Smartphone,
  KeyRound,
  Star,
  ArrowLeft,
  ChevronRight,
  Copy,
  Check,
  X,
  ExternalLink,
  Trash2,
  RefreshCw,
  Zap,
  Lock
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

export const ToolPage = () => {
  const { user, isDark, isFamApp, themeTokens, showToast } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const isAddPage = searchParams.get('add') === '1';

  const [accounts, setAccounts] = useState([]);
  const [partnerTools, setPartnerTools] = useState([]);
  const [latestAuthSession, setLatestAuthSession] = useState(null);
  const [appAuthMode, setAppAuthMode] = useState('SANDBOX');
  const [filterTab, setFilterTab] = useState('ALL'); // 'ALL' | 'UPI' | 'UPI_BUSINESS' | 'BANK'
  const [loading, setLoading] = useState(true);

  // Selected Tool Detail Popup
  const [selectedToolDetail, setSelectedToolDetail] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  // Full-Page Add / Re-Authenticate State
  const [linkMethod, setLinkMethod] = useState('APP_AUTH'); // 'APP_AUTH' | 'MANUAL'
  const [accountType, setAccountType] = useState('UPI'); // 'UPI' | 'UPI_BUSINESS' | 'BANK'
  const [selectedProviderId, setSelectedProviderId] = useState('');
  const [relinkTargetAccount, setRelinkTargetAccount] = useState(null);

  // Manual Form Fields
  const [holderName, setHolderName] = useState(user?.fullName || '');
  const [upiId, setUpiId] = useState('');
  const [mobile, setMobile] = useState(() => String(user?.mobile || '').replace(/\D/g, '').slice(-10));
  const [merchantName, setMerchantName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [bankName, setBankName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Manual 60s Poll + OTP/Code Challenge Modal
  const [selectedAccountForCode, setSelectedAccountForCode] = useState(null);
  const [verificationCodeInput, setVerificationCodeInput] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [waitingVerifyAcc, setWaitingVerifyAcc] = useState(null);
  const [waitCountdown, setWaitCountdown] = useState(60);

  // Authenticate by App Live Session State
  const [initiatingAppAuth, setInitiatingAppAuth] = useState(false);
  const [activeAuthSession, setActiveAuthSession] = useState(null);
  const [sandboxUpiInput, setSandboxUpiInput] = useState('');
  const [sandboxMobileInput, setSandboxMobileInput] = useState(() =>
    String(user?.mobile || '').replace(/\D/g, '').slice(-10)
  );
  const [completingSandbox, setCompletingSandbox] = useState(false);

  const openAddPage = useCallback(
    (type = 'UPI', providerId = '', method = null, relinkAcc = null) => {
      const cleanType = type === 'ALL' ? 'UPI' : type || 'UPI';
      setAccountType(cleanType);
      setRelinkTargetAccount(relinkAcc);
      setLinkMethod(cleanType === 'BANK' ? 'MANUAL' : method || 'APP_AUTH');

      if (providerId) {
        setSelectedProviderId(providerId);
      } else {
        const firstProvider = partnerTools.find(
          (t) => t.allowForPayout !== false && (t.accountForm || 'UPI') === cleanType
        );
        if (firstProvider) setSelectedProviderId(firstProvider.id);
      }

      if (relinkAcc) {
        setMerchantName(relinkAcc.merchantName || '');
        if (relinkAcc.mobile) setMobile(String(relinkAcc.mobile).replace(/\D/g, '').slice(-10));
      } else {
        setMerchantName('');
      }

      setSelectedToolDetail(null);
      const next = new URLSearchParams(searchParams);
      next.set('add', '1');
      setSearchParams(next);
    },
    [partnerTools, searchParams, setSearchParams]
  );

  const closeAddPage = useCallback(() => {
    setRelinkTargetAccount(null);
    if (searchParams.has('add')) {
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const fetchAccounts = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [res, toolsRes] = await Promise.all([
        apiService.getToolAccounts(user.id),
        apiService.getPartnerTools()
      ]);
      if (res?.success) {
        const freshList = res.accounts || [];
        setAccounts(freshList);
        setSelectedToolDetail((prev) =>
          prev ? freshList.find((a) => a.id === prev.id) || null : null
        );
        setLatestAuthSession(res.latestAuthSession || null);
        if (res.appAuthMode) setAppAuthMode(res.appAuthMode);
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
  }, [user?.id, selectedProviderId]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  // Resume status check if redirected back from a UPI app with ?authSession=...
  useEffect(() => {
    const authSessionParam = searchParams.get('authSession');
    if (!authSessionParam || !user?.id) return;
    apiService
      .getToolAppAuthStatus(authSessionParam)
      .then((res) => {
        if (res?.success && res.session) {
          setActiveAuthSession(res.session);
          fetchAccounts();
        }
      })
      .catch(() => {})
      .finally(() => {
        const next = new URLSearchParams(searchParams);
        next.delete('authSession');
        setSearchParams(next, { replace: true });
      });
  }, [searchParams, setSearchParams, user?.id, fetchAccounts]);

  // Manual 60-Second Verification Countdown
  useEffect(() => {
    if (!waitingVerifyAcc || !user?.id || waitCountdown <= 0) return;
    const tick = setTimeout(() => setWaitCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(tick);
  }, [waitingVerifyAcc, waitCountdown, user?.id]);

  // Manual Live Poll for Admin Ask-Code / Approve
  useEffect(() => {
    if (!waitingVerifyAcc || !user?.id) return;
    const poller = setInterval(async () => {
      try {
        const res = await apiService.getToolAccounts(user.id);
        if (res?.success && Array.isArray(res.accounts)) {
          setAccounts(res.accounts);
          const fresh = res.accounts.find((a) => a.id === waitingVerifyAcc.id);
          if (fresh?.status === 'APPROVED') {
            playFamPayChime();
            showToast('Tool verified & online!', 'success');
            setWaitingVerifyAcc(null);
          } else if (fresh?.status === 'CODE_REQUIRED' || fresh?.status === 'RELINK_REQUIRED') {
            setWaitingVerifyAcc(null);
            setSelectedAccountForCode(fresh);
            setVerificationCodeInput('');
          } else if (fresh?.status === 'REJECTED') {
            showToast('Tool verification failed. Please check details.', 'error');
            setWaitingVerifyAcc(null);
          }
        }
      } catch {
        // retry on next tick
      }
    }, 2500);

    return () => clearInterval(poller);
  }, [waitingVerifyAcc, user?.id, showToast]);

  // App-Auth Session Poller (polls backend verification until VERIFIED or FAILED)
  useEffect(() => {
    if (!activeAuthSession?.sessionId || activeAuthSession.status !== 'PENDING_AUTH') return;

    const poller = setInterval(async () => {
      try {
        const res = await apiService.getToolAppAuthStatus(activeAuthSession.sessionId);
        if (res?.success && res.session) {
          if (res.session.status === 'VERIFIED') {
            setActiveAuthSession((prev) => ({ ...prev, ...res.session }));
            playFamPayChime();
            showToast(`${res.session.providerName || 'UPI App'} verified & Online!`, 'success');
            await fetchAccounts();
          } else if (res.session.status === 'FAILED') {
            setActiveAuthSession((prev) => ({ ...prev, ...res.session }));
            showToast(res.session.failureReason || 'UPI App verification failed', 'error');
            await fetchAccounts();
          }
        }
      } catch {
        // retry on next tick
      }
    }, 2000);

    return () => clearInterval(poller);
  }, [activeAuthSession?.sessionId, activeAuthSession?.status, fetchAccounts, showToast]);

  const copyText = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    showToast(`${label} copied!`, 'success');
    setTimeout(() => setCopiedField(''), 1800);
  };

  const handleInitiateAppAuth = async (e) => {
    e.preventDefault();
    const cleanMobile = String(mobile || user?.mobile || '').replace(/\D/g, '').slice(-10);
    if (cleanMobile && cleanMobile.length !== 10) {
      showToast('Registered mobile number must be 10 digits', 'error');
      return;
    }
    if (accountType === 'UPI_BUSINESS' && !merchantName.trim()) {
      showToast('Please enter Merchant / Business Name', 'error');
      return;
    }

    const chosenProvider =
      partnerTools.find((t) => t.id === selectedProviderId) ||
      partnerTools.find((t) => t.allowForPayout !== false && (t.accountForm || 'UPI') === accountType);

    if (!chosenProvider) {
      showToast('Please select a UPI App first', 'error');
      return;
    }

    setInitiatingAppAuth(true);
    try {
      const returnUrl = typeof window !== 'undefined' ? `${window.location.origin}/tool` : '';
      const res = await apiService.initiateToolAppAuth({
        userId: user.id,
        providerId: chosenProvider.id,
        providerName: chosenProvider.name,
        accountType,
        relinkAccountId: relinkTargetAccount?.id || null,
        mobile: cleanMobile,
        merchantName: accountType === 'UPI_BUSINESS' ? merchantName.trim() : '',
        returnUrl
      });

      if (!res?.success || !res.session) {
        showToast(res?.message || 'Could not start UPI app authentication', 'error');
        return;
      }

      const session = res.session;
      setActiveAuthSession(session);
      setSandboxMobileInput(cleanMobile || String(user?.mobile || '').replace(/\D/g, '').slice(-10));

      const domainHint =
        chosenProvider.id === 'paytm'
          ? 'paytm'
          : chosenProvider.id === 'gpay'
          ? 'okaxis'
          : chosenProvider.id === 'phonepe'
          ? 'ybl'
          : chosenProvider.id === 'fampay'
          ? 'fam'
          : 'upi';
      const defaultMobile = cleanMobile || String(user?.mobile || '').replace(/\D/g, '').slice(-10) || '9876543210';
      setSandboxUpiInput(relinkTargetAccount?.upiId || `${defaultMobile}@${domainHint}`);

      if (session.mode === 'LIVE' && session.intentUrl && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '')) {
        try {
          window.location.href = session.intentUrl;
        } catch {
          // fallback button remains visible in modal
        }
      }
    } catch {
      showToast('Network error starting app authentication', 'error');
    } finally {
      setInitiatingAppAuth(false);
    }
  };

  const handleSandboxOutcome = async (outcome) => {
    if (!activeAuthSession) return;
    if (outcome === 'VERIFIED' && !/^[\w.-]+@[\w.-]{2,}$/.test(sandboxUpiInput.trim())) {
      showToast('Enter a valid UPI ID (e.g. 9876543210@paytm)', 'error');
      return;
    }

    setCompletingSandbox(true);
    try {
      const res = await apiService.completeSandboxToolAppAuth({
        sessionId: activeAuthSession.sessionId,
        sessionToken: activeAuthSession.sessionToken,
        outcome,
        upiId: sandboxUpiInput.trim(),
        holderName: user?.fullName || 'FamPay Member',
        mobile: sandboxMobileInput.replace(/\D/g, '').slice(-10),
        failureReason:
          outcome === 'FAILED' ? `Authorization declined in ${activeAuthSession.providerName || 'UPI App'}` : ''
      });
      if (res?.success && res.session) {
        setActiveAuthSession((prev) => ({ ...prev, ...res.session }));
        if (res.session.status === 'VERIFIED') {
          playFamPayChime();
          showToast(`${res.session.providerName || 'UPI App'} verified & Online!`, 'success');
          setFilterTab('ALL');
        } else {
          showToast(res.session.failureReason || 'Verification marked Failed', 'error');
        }
        await fetchAccounts();
      } else {
        showToast(res?.message || 'Verification callback error', 'error');
      }
    } catch {
      showToast('Network error verifying callback', 'error');
    } finally {
      setCompletingSandbox(false);
    }
  };

  const handleAddAccount = async (e) => {
    e.preventDefault();
    if (!holderName.trim()) {
      showToast('Please enter account holder name', 'error');
      return;
    }
    if (accountType !== 'BANK') {
      if (!/^[\w.-]+@[\w.-]{2,}$/.test(upiId.trim())) {
        showToast('Enter a valid UPI ID with @ (e.g. name@okaxis)', 'error');
        return;
      }
      if (mobile.trim() && !/^\d{10}$/.test(mobile.trim())) {
        showToast('Registered mobile number must be exactly 10 digits', 'error');
        return;
      }
      if (accountType === 'UPI_BUSINESS' && !/^\d{10}$/.test(mobile.trim())) {
        showToast('Registered 10-digit mobile number is required for Business Tool', 'error');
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

    const chosenProvider = partnerTools.find((t) => t.id === selectedProviderId);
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
        providerId: chosenProvider?.id || '',
        providerName: chosenProvider?.name || '',
        providerLogoUrl: chosenProvider?.logoUrl || ''
      });

      if (res.success) {
        showToast('Submitted! Starting 60s verification check...', 'success');
        setUpiId('');
        setMerchantName('');
        setAccountNumber('');
        setIfscCode('');
        setBankName('');
        setFilterTab('ALL');
        closeAddPage();
        await fetchAccounts();
        if (res.account) {
          setWaitingVerifyAcc(res.account);
          setWaitCountdown(60);
        }
      } else {
        showToast(res.message || 'Failed to add account', 'error');
      }
    } catch {
      showToast('Failed to add account. Check network.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    if (!verificationCodeInput.trim() || !selectedAccountForCode) return;

    setVerifyingCode(true);
    try {
      const res = await apiService.verifyToolCode(selectedAccountForCode.id, verificationCodeInput.trim(), user.id);
      if (res.success) {
        playFamPayChime();
        showToast('Verification confirmed! Your tool is now Online.', 'success');
        setSelectedAccountForCode(null);
        setVerificationCodeInput('');
        setFilterTab('ALL');
        await fetchAccounts();
      } else {
        showToast(res.message || 'Incorrect verification code', 'error');
      }
    } catch {
      showToast('Verification error. Please retry.', 'error');
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleSetPrimary = async (accountId) => {
    try {
      const res = await apiService.setPrimaryToolAccount(accountId, user.id);
      if (res.success) {
        showToast('Primary tool updated!', 'success');
        await fetchAccounts();
      }
    } catch {
      showToast('Failed to set primary account', 'error');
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

  const modalProviders = useMemo(
    () => partnerTools.filter((t) => t.allowForPayout !== false && (t.accountForm || 'UPI') === accountType),
    [partnerTools, accountType]
  );

  const selectedProvider =
    modalProviders.find((t) => t.id === selectedProviderId) ||
    partnerTools.find((t) => t.id === selectedProviderId) ||
    modalProviders[0] ||
    null;

  // Sort Online/Active & Primary tools at top
  const sortedAccounts = useMemo(() => {
    const rank = (acc) => {
      if (acc.status === 'APPROVED' && acc.isPrimary) return 0;
      if (acc.status === 'APPROVED') return 1;
      if (acc.status === 'CODE_REQUIRED' || acc.status === 'RELINK_REQUIRED') return 2;
      if (acc.status === 'PENDING_REVIEW') return 3;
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
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Online
        </span>
      );
    }
    if (status === 'CODE_REQUIRED') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10.5px] font-black bg-amber-500/15 text-amber-500 border border-amber-500/30 inline-flex items-center gap-1 animate-pulse">
          <KeyRound className="w-3 h-3" />
          Code Req
        </span>
      );
    }
    if (status === 'RELINK_REQUIRED') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10.5px] font-black bg-orange-500/15 text-orange-400 border border-orange-500/30 inline-flex items-center gap-1">
          <RefreshCw className="w-3 h-3" />
          Offline
        </span>
      );
    }
    if (status === 'PENDING_REVIEW') {
      return (
        <span className={`px-2.5 py-1 rounded-full text-[10.5px] font-black inline-flex items-center gap-1 ${themeTokens.accentBadge}`}>
          <Clock className="w-3 h-3" />
          Pending
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-[10.5px] font-black bg-rose-500/15 text-rose-500 border border-rose-500/30 inline-flex items-center gap-1">
        <XCircle className="w-3 h-3" />
        Failed
      </span>
    );
  };

  return (
    <AppShell title={isAddPage ? 'Add Tool' : 'Tools'}>
      {isAddPage ? (
        /* ======================================================== */
        /* FULL-PAGE ADD TOOL SCREEN (Opens from bottom + button)   */
        /* ======================================================== */
        <div className="px-4 py-4 pb-28 space-y-4 animate-fade-up">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={closeAddPage}
              className={`px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 active:scale-95 transition-all ${subBox}`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${themeTokens.accentBadge}`}>
              {relinkTargetAccount ? 'Re-Authenticate' : 'Add Tool'}
            </span>
          </div>

          <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${cardStyle}`}>
            {/* Category Switcher */}
            {!relinkTargetAccount && (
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
                        setAccountType(opt.id);
                        if (opt.id === 'BANK') {
                          setLinkMethod('MANUAL');
                        }
                        const firstForCat = partnerTools.find(
                          (t) => t.allowForPayout !== false && (t.accountForm || 'UPI') === opt.id
                        );
                        if (firstForCat) setSelectedProviderId(firstForCat.id);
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
            )}

            {/* Method Toggle (App Auth vs Manual/OTP) */}
            {accountType !== 'BANK' && (
              <div>
                <p className={`text-[10px] font-black uppercase tracking-wider mb-1.5 ${mutedText}`}>
                  Connection Method
                </p>
                <div className={`grid grid-cols-2 gap-1.5 p-1 rounded-2xl border ${themeTokens.tabTrack}`}>
                  <button
                    type="button"
                    onClick={() => setLinkMethod('APP_AUTH')}
                    className={`py-2.5 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all ${
                      linkMethod === 'APP_AUTH'
                        ? isFamApp
                          ? 'bg-[#02B377] text-black shadow-sm'
                          : 'bg-emerald-500 text-slate-950 shadow-sm'
                        : themeTokens.tabInactive
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Authenticate by App</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinkMethod('MANUAL')}
                    className={`py-2.5 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all ${
                      linkMethod === 'MANUAL' ? themeTokens.tabActive : themeTokens.tabInactive
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Manual / OTP</span>
                  </button>
                </div>
              </div>
            )}

            {/* MODE A: AUTHENTICATE BY APP */}
            {accountType !== 'BANK' && linkMethod === 'APP_AUTH' ? (
              <form onSubmit={handleInitiateAppAuth} className="space-y-4">
                <div>
                  <label className={`text-[11px] font-bold block mb-2 ${mutedText}`}>
                    Select UPI App
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {modalProviders.map((tool) => {
                      const active = (selectedProvider?.id || '') === tool.id;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => setSelectedProviderId(tool.id)}
                          className={`p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 ${
                            active
                              ? isFamApp
                                ? 'border-[#FFAD00] bg-[#FFAD00]/12 ring-2 ring-[#FFAD00]/25'
                                : 'border-emerald-500 bg-emerald-500/15 ring-2 ring-emerald-500/25'
                              : subBox
                          }`}
                        >
                          {tool.logoUrl ? (
                            <img
                              src={tool.logoUrl}
                              alt={tool.name}
                              className="w-8 h-8 rounded-xl object-contain bg-white p-0.5 shrink-0"
                            />
                          ) : (
                            <span
                              className="w-8 h-8 rounded-xl text-[11px] font-black text-white flex items-center justify-center shrink-0"
                              style={{ backgroundColor: tool.accent || '#6d28d9' }}
                            >
                              {tool.shortCode}
                            </span>
                          )}
                          <span className="text-xs font-black truncate">{tool.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {accountType === 'UPI_BUSINESS' && (
                  <div>
                    <label className={`text-[11px] font-bold block mb-1.5 ${mutedText}`}>
                      Merchant Name *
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

                <div>
                  <label className={`text-[11px] font-bold block mb-1.5 ${mutedText}`}>
                    Registered Mobile Number
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit mobile number"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold font-mono outline-none border ${themeTokens.input}`}
                  />
                </div>

                <div className={`p-3 rounded-2xl border flex items-start gap-2 text-[11px] ${subBox}`}>
                  <Lock className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <p className={`leading-relaxed ${mutedText}`}>
                    Selected app will connect and appear directly in your active Tools list.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={initiatingAppAuth || !selectedProvider}
                  className={`w-full py-3.5 text-sm font-black flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 ${primaryBtn}`}
                >
                  <Zap className="w-4 h-4" />
                  <span>
                    {initiatingAppAuth
                      ? 'Connecting...'
                      : `Allow & Connect ${selectedProvider?.name || 'UPI App'}`}
                  </span>
                </button>
              </form>
            ) : (
              /* MODE B: MANUAL / OTP OR BANK ACCOUNT FORM */
              <form onSubmit={handleAddAccount} className="space-y-3.5">
                {modalProviders.length > 0 && (
                  <div>
                    <label className={`text-[11px] font-bold block mb-1.5 ${mutedText}`}>
                      Select {accountType === 'BANK' ? 'Bank' : 'App'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {modalProviders.map((tool) => {
                        const active = (selectedProvider?.id || '') === tool.id;
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => setSelectedProviderId(tool.id)}
                            className={`p-2.5 rounded-xl border flex items-center gap-2 text-left transition-all ${
                              active ? themeTokens.accentBadge : subBox
                            }`}
                          >
                            {tool.logoUrl ? (
                              <img
                                src={tool.logoUrl}
                                alt={tool.name}
                                className="w-6 h-6 rounded-lg object-contain bg-white p-0.5 shrink-0"
                              />
                            ) : (
                              <span
                                className="w-6 h-6 rounded-lg text-[9px] font-black text-white flex items-center justify-center shrink-0"
                                style={{ backgroundColor: tool.accent || '#6d28d9' }}
                              >
                                {tool.shortCode}
                              </span>
                            )}
                            <span className="text-[11px] font-black truncate">{tool.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                    Account Holder Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="As per bank / UPI record"
                    value={holderName}
                    onChange={(e) => setHolderName(e.target.value)}
                    className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border ${themeTokens.input}`}
                  />
                </div>

                {accountType === 'UPI_BUSINESS' && (
                  <div>
                    <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                      Merchant Name *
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

                {accountType !== 'BANK' ? (
                  <>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        {accountType === 'UPI_BUSINESS' ? 'Merchant UPI ID *' : 'UPI ID *'}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. mobile@paytm or name@okaxis"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold font-mono outline-none border ${themeTokens.input}`}
                      />
                    </div>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        {accountType === 'UPI_BUSINESS' ? 'Registered Number (10 Digits) *' : 'Registered Mobile Number (10 Digits)'}
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required={accountType === 'UPI_BUSINESS'}
                        placeholder="10-digit mobile number"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold font-mono outline-none border ${themeTokens.input}`}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        Bank Name (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. State Bank of India / HDFC"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className={`w-full px-4 py-2.5 rounded-2xl text-xs font-semibold outline-none border ${themeTokens.input}`}
                      />
                    </div>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        Bank Account Number *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Enter Account Number"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        className={`w-full px-4 py-2.5 rounded-2xl text-xs font-semibold font-mono outline-none border ${themeTokens.input}`}
                      />
                    </div>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>
                        IFSC Code *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. SBIN0001234"
                        value={ifscCode}
                        onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                        className={`w-full px-4 py-2.5 rounded-2xl text-xs font-semibold font-mono uppercase outline-none border ${themeTokens.input}`}
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full py-3.5 text-sm font-black active:scale-95 disabled:opacity-50 mt-2 ${primaryBtn}`}
                >
                  {submitting ? 'Saving...' : 'Save & Submit Tool'}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : (
        /* ======================================================== */
        /* SIMPLE OUTER TOOLS LIST + BOTTOM '+' FLOATING BUTTON     */
        /* ======================================================== */
        <>
          <div className="px-4 py-3.5 pb-32 space-y-3 animate-fade-up">
            {/* Simple Category Filter Strip (only when tools exist) */}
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

            {/* Failed Auth Quick Retry (only if no active tool exists) */}
            {latestAuthSession?.status === 'FAILED' && accounts.every((a) => a.status !== 'APPROVED') && (
              <div className="p-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <p className="text-xs font-bold text-rose-300 truncate">
                    {latestAuthSession.providerName || 'UPI App'} verification failed
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openAddPage('UPI', latestAuthSession.providerId || '', 'APP_AUTH')}
                  className="px-2.5 py-1 rounded-xl bg-rose-500 text-white text-[11px] font-black shrink-0 active:scale-95"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Simple Active/Connected Tool Cards (Click any to open details modal) */}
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
                <p className={`text-xs max-w-[230px] mx-auto ${mutedText}`}>
                  Tap the <strong className={themeTokens.accentText}>+</strong> button below to add your UPI or Bank tool.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {sortedAccounts.map((acc) => {
                  const subtitle =
                    acc.accountType === 'BANK'
                      ? `${acc.bankName || 'Bank'} ••${acc.accountNumber?.slice(-4)}`
                      : acc.upiId;

                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setSelectedToolDetail(acc)}
                      className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.985] ${cardStyle} ${
                        acc.isPrimary
                          ? isFamApp
                            ? 'border-[#FFAD00]/45'
                            : 'border-purple-500/45'
                          : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {acc.providerLogoUrl ? (
                          <img
                            src={acc.providerLogoUrl}
                            alt={acc.providerName || 'Provider'}
                            className="w-10 h-10 rounded-xl object-contain bg-white p-1 border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${themeTokens.accentIconBox}`}>
                            {acc.accountType === 'BANK' ? (
                              <Building2 className="w-5 h-5" />
                            ) : (
                              <Smartphone className="w-5 h-5" />
                            )}
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-black text-sm truncate">
                              {acc.providerName || acc.bankName || acc.holderName}
                            </span>
                            {acc.isPrimary && (
                              <Star className={`w-3.5 h-3.5 shrink-0 fill-current ${themeTokens.accentText}`} />
                            )}
                          </div>
                          <p className={`text-xs font-mono truncate mt-0.5 ${mutedText}`}>
                            {subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {renderStatusPill(acc.status)}
                        <ChevronRight className={`w-4 h-4 opacity-50 ${mutedText}`} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Floating '+' Button */}
          <div className="fixed inset-x-0 bottom-24 z-30 pointer-events-none flex justify-center">
            <div className="w-full max-w-[430px] px-5 flex justify-end">
              <button
                type="button"
                onClick={() => openAddPage(filterTab === 'ALL' ? 'UPI' : filterTab)}
                aria-label="Add Tool"
                title="Add Tool"
                className={`pointer-events-auto w-14 h-14 rounded-full flex items-center justify-center shadow-[0_10px_28px_rgba(0,0,0,0.45)] active:scale-90 transition-all ${themeTokens.primaryBtn}`}
              >
                <Plus className="w-6 h-6 stroke-[2.75]" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* ======================================================== */}
      {/* MODAL 0: SELECTED TOOL DETAILS POPUP (Full Data Behind)  */}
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

              {/* Provider Header */}
              <div className="flex items-center gap-3 pr-8">
                {selectedToolDetail.providerLogoUrl ? (
                  <img
                    src={selectedToolDetail.providerLogoUrl}
                    alt={selectedToolDetail.providerName || 'Provider'}
                    className="w-12 h-12 rounded-2xl object-contain bg-white p-1.5 border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${themeTokens.accentIconBox}`}>
                    {selectedToolDetail.accountType === 'BANK' ? (
                      <Building2 className="w-6 h-6" />
                    ) : (
                      <Smartphone className="w-6 h-6" />
                    )}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="text-base font-black truncate">
                    {selectedToolDetail.providerName || selectedToolDetail.bankName || 'Payout Tool'}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    {renderStatusPill(selectedToolDetail.status)}
                    {selectedToolDetail.isPrimary && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${themeTokens.accentBadge}`}>
                        Primary
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Full Account Details */}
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

                {selectedToolDetail.accountType !== 'BANK' ? (
                  <>
                    <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                      <span className={mutedText}>UPI ID</span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono font-black truncate">{selectedToolDetail.upiId}</span>
                        <button
                          type="button"
                          onClick={() => copyText(selectedToolDetail.upiId, 'UPI ID')}
                          className={`p-1 rounded-lg shrink-0 ${themeTokens.accentText}`}
                        >
                          {copiedField === 'UPI ID' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {selectedToolDetail.mobile && (
                      <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                        <span className={mutedText}>Mobile</span>
                        <span className="font-mono font-bold">{selectedToolDetail.mobile}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {selectedToolDetail.bankName && (
                      <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                        <span className={mutedText}>Bank</span>
                        <span className="font-bold">{selectedToolDetail.bankName}</span>
                      </div>
                    )}
                    <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                      <span className={mutedText}>Account No.</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-black">{selectedToolDetail.accountNumber}</span>
                        <button
                          type="button"
                          onClick={() => copyText(selectedToolDetail.accountNumber, 'Account No.')}
                          className={`p-1 rounded-lg ${themeTokens.accentText}`}
                        >
                          {copiedField === 'Account No.' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                    <div className={`flex items-center justify-between gap-2 pt-2 border-t ${themeTokens.divider}`}>
                      <span className={mutedText}>IFSC</span>
                      <span className="font-mono font-bold">{selectedToolDetail.ifscCode}</span>
                    </div>
                  </>
                )}

                {selectedToolDetail.adminNotes && (
                  <div className={`pt-2 border-t text-[11px] ${themeTokens.divider} ${
                    selectedToolDetail.status === 'REJECTED' ? 'text-rose-400' : mutedText
                  }`}>
                    {selectedToolDetail.adminNotes}
                  </div>
                )}
              </div>

              {/* Action Buttons Inside Detail Popup */}
              <div className="space-y-2">
                {selectedToolDetail.accountType !== 'BANK' &&
                  (selectedToolDetail.status === 'RELINK_REQUIRED' || selectedToolDetail.status === 'REJECTED') && (
                    <button
                      type="button"
                      onClick={() =>
                        openAddPage(
                          selectedToolDetail.accountType || 'UPI',
                          selectedToolDetail.providerId || '',
                          'APP_AUTH',
                          selectedToolDetail
                        )
                      }
                      className={`w-full py-3 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 ${primaryBtn}`}
                    >
                      <Zap className="w-4 h-4" />
                      <span>Re-Authenticate via App</span>
                    </button>
                  )}

                {(selectedToolDetail.status === 'CODE_REQUIRED' ||
                  selectedToolDetail.status === 'RELINK_REQUIRED') && (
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

                {selectedToolDetail.status === 'APPROVED' && !selectedToolDetail.isPrimary && (
                  <button
                    type="button"
                    onClick={() => handleSetPrimary(selectedToolDetail.id)}
                    className={`w-full py-3 text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 ${primaryBtn}`}
                  >
                    <Star className="w-4 h-4" />
                    <span>Set as Primary Tool</span>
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
      {/* MODAL 1: ENTER VERIFICATION CHALLENGE CODE               */}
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
                Enter the verification code for {selectedAccountForCode.upiId || selectedAccountForCode.accountNumber}.
              </p>

              <form onSubmit={handleVerifyCode} className="space-y-4 mt-5">
                <input
                  type="text"
                  required
                  maxLength={8}
                  placeholder="Enter 4 or 6-digit code"
                  value={verificationCodeInput}
                  onChange={(e) => setVerificationCodeInput(e.target.value)}
                  className={`w-full text-center tracking-widest text-lg font-black py-3 rounded-2xl border outline-none ${themeTokens.input}`}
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
                    disabled={verifyingCode}
                    className={`flex-1 py-3 text-xs font-black active:scale-95 disabled:opacity-50 ${primaryBtn}`}
                  >
                    {verifyingCode ? 'Verifying...' : 'Confirm'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: MANUAL 60-SECOND LIVE VERIFICATION COUNTDOWN    */}
      {/* ======================================================== */}
      {waitingVerifyAcc && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto">
            <div
              className={`w-full max-w-xs max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-6 border shadow-2xl text-center space-y-4 animate-modal-pop ${themeTokens.modalBg}`}
            >
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto relative ${themeTokens.accentIconBox}`}>
                <Clock className="w-8 h-8 animate-spin" />
                <span className={`absolute -bottom-2 px-2 py-0.5 rounded-full text-[10px] font-black font-mono ${
                  isFamApp ? 'bg-[#FFAD00] text-black' : 'bg-purple-600 text-white'
                }`}>
                  {waitCountdown}s
                </span>
              </div>

              <div>
                <h3 className="text-base font-black">Verifying Tool...</h3>
                <p className={`text-xs mt-1 ${mutedText}`}>
                  {waitCountdown > 2
                    ? 'Checking your tool status. It will go Online automatically once approved.'
                    : 'Verification window complete! Enter the verification code if requested.'}
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {waitCountdown <= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      const acc = waitingVerifyAcc;
                      setWaitingVerifyAcc(null);
                      setSelectedAccountForCode(acc);
                      setVerificationCodeInput('');
                    }}
                    className={`w-full py-3 font-black text-xs active:scale-95 ${primaryBtn}`}
                  >
                    Enter Verification Code
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setWaitingVerifyAcc(null)}
                  className={`w-full py-2.5 text-xs font-bold ${isFamApp ? 'rounded-full' : 'rounded-2xl'} ${themeTokens.secondaryBtn}`}
                >
                  Continue in Background
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: AUTHENTICATE BY APP (7-Step Flow Tracker)       */}
      {/* ======================================================== */}
      {activeAuthSession &&
        (() => {
          const isVerified = activeAuthSession.status === 'VERIFIED';
          const isFailed = activeAuthSession.status === 'FAILED';
          const isLive = activeAuthSession.mode === 'LIVE';
          const flowSteps = [
            { label: 'Select UPI App', state: 'done' },
            { label: 'Authentication Request', state: 'done' },
            {
              label: isLive ? 'UPI App Opens' : 'UPI App Opens (Preview Fallback)',
              state: isVerified || isFailed ? 'done' : isLive ? 'active' : 'done'
            },
            {
              label: 'User Authorization',
              state: isVerified ? 'done' : isFailed ? 'failed' : 'active'
            },
            {
              label: 'Authorized Provider Response',
              state: isVerified ? 'done' : isFailed ? 'failed' : 'pending'
            },
            {
              label: 'Backend Verification',
              state: isVerified ? 'done' : isFailed ? 'failed' : 'pending'
            },
            {
              label: `Dashboard Status: ${isVerified ? 'Verified' : isFailed ? 'Failed' : 'Verified / Failed'}`,
              state: isVerified ? 'done' : isFailed ? 'failed' : 'pending'
            }
          ];

          return (
            <ModalPortal>
              <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto">
                <div
                  className={`w-full max-w-sm rounded-3xl p-5 border shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto my-auto animate-modal-pop ${themeTokens.modalBg}`}
                >
                  <div className={`p-3 rounded-2xl border space-y-1.5 ${subBox}`}>
                    <div className={`flex items-center justify-between text-[10px] font-black uppercase tracking-wider mb-1 ${mutedText}`}>
                      <span>{activeAuthSession.providerName || 'UPI App'} Auth Flow</span>
                      <span className="font-mono">{activeAuthSession.mode || appAuthMode}</span>
                    </div>
                    {flowSteps.map((st, idx) => (
                      <div key={st.label} className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center shrink-0 ${
                              st.state === 'done'
                                ? 'bg-emerald-500 text-slate-950'
                                : st.state === 'failed'
                                ? 'bg-rose-500 text-white'
                                : st.state === 'active'
                                ? 'bg-amber-400 text-slate-950 animate-pulse'
                                : isDark
                                ? 'bg-slate-800 text-slate-400'
                                : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            {st.state === 'done' ? '✓' : st.state === 'failed' ? '✕' : idx + 1}
                          </span>
                          <span
                            className={`truncate ${
                              st.state === 'done'
                                ? 'font-bold text-emerald-400'
                                : st.state === 'failed'
                                ? 'font-bold text-rose-400'
                                : st.state === 'active'
                                ? 'font-black'
                                : 'opacity-55'
                            }`}
                          >
                            {st.label}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {isVerified ? (
                    <div className="text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-7 h-7" />
                      </div>
                      <h3 className="text-base font-black text-emerald-400">
                        {activeAuthSession.providerName || 'UPI App'} Verified &amp; Online
                      </h3>
                      <div className={`p-3.5 rounded-2xl border text-xs text-left space-y-1.5 ${subBox}`}>
                        <div className="flex justify-between gap-2">
                          <span className={mutedText}>UPI ID:</span>
                          <span className="font-mono font-black text-emerald-400">{activeAuthSession.upiId}</span>
                        </div>
                        {activeAuthSession.mobile && (
                          <div className="flex justify-between gap-2">
                            <span className={mutedText}>Mobile:</span>
                            <span className="font-mono font-bold">{activeAuthSession.mobile}</span>
                          </div>
                        )}
                        <div className="flex justify-between gap-2">
                          <span className={mutedText}>Status:</span>
                          <span className="font-black text-emerald-400">Verified • Online</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAuthSession(null);
                          setFilterTab('ALL');
                          closeAddPage();
                        }}
                        className={`w-full py-3 font-black text-xs active:scale-95 ${primaryBtn}`}
                      >
                        Done — View Tool
                      </button>
                    </div>
                  ) : isFailed ? (
                    <div className="text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
                        <XCircle className="w-7 h-7" />
                      </div>
                      <h3 className="text-base font-black text-rose-400">Dashboard Status: Failed</h3>
                      <p className={`text-xs ${mutedText}`}>
                        {activeAuthSession.failureReason || 'Authorization could not be verified.'}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAuthSession(null);
                            closeAddPage();
                          }}
                          className={`flex-1 py-3 text-xs font-bold ${isFamApp ? 'rounded-full' : 'rounded-2xl'} ${themeTokens.secondaryBtn}`}
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const pid = activeAuthSession.providerId || '';
                            setActiveAuthSession(null);
                            openAddPage('UPI', pid, 'APP_AUTH');
                          }}
                          className={`flex-1 py-3 bg-rose-600 text-white font-black text-xs active:scale-95 ${isFamApp ? 'rounded-full' : 'rounded-2xl'}`}
                        >
                          Retry
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="text-center space-y-1.5">
                        <h3 className="text-sm font-black">
                          {isLive
                            ? `Authorize in ${activeAuthSession.providerName || 'UPI App'}`
                            : `Complete ${activeAuthSession.providerName || 'UPI App'} Authorization`}
                        </h3>
                        <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                          {isLive
                            ? `Approve inside ${activeAuthSession.providerName || 'your UPI app'}.`
                            : `Live UPI gateway keys are not active on server; authorize in preview below to verify & display Online.`}
                        </p>
                      </div>

                      {isLive && activeAuthSession.intentUrl && (
                        <div className="space-y-2">
                          <a
                            href={activeAuthSession.intentUrl}
                            className={`w-full py-3 font-black text-xs flex items-center justify-center gap-2 shadow-lg active:scale-95 ${primaryBtn}`}
                          >
                            <ExternalLink className="w-4 h-4" />
                            <span>Open {activeAuthSession.providerName || 'UPI App'}</span>
                          </a>
                          {activeAuthSession.appLinks?.universal && (
                            <a
                              href={activeAuthSession.appLinks.universal}
                              className={`w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 ${isFamApp ? 'rounded-full' : 'rounded-2xl'} ${themeTokens.secondaryBtn}`}
                            >
                              <span>Launch Any UPI App</span>
                            </a>
                          )}
                        </div>
                      )}

                      {activeAuthSession.mode === 'SANDBOX' && (
                        <div className="p-3.5 rounded-2xl border space-y-2.5 bg-amber-500/10 border-amber-500/30">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                              Preview Authorization
                            </span>
                            <span className="text-[9px] font-mono text-slate-400">{activeAuthSession.sessionId}</span>
                          </div>
                          <input
                            type="text"
                            placeholder="Enter UPI ID (e.g. 9876543210@paytm)"
                            value={sandboxUpiInput}
                            onChange={(e) => setSandboxUpiInput(e.target.value)}
                            className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold outline-none ${themeTokens.input}`}
                          />
                          <input
                            type="tel"
                            maxLength={10}
                            placeholder="10-digit mobile"
                            value={sandboxMobileInput}
                            onChange={(e) => setSandboxMobileInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold outline-none ${themeTokens.input}`}
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={completingSandbox}
                              onClick={() => handleSandboxOutcome('VERIFIED')}
                              className="py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-[11px] active:scale-95 disabled:opacity-50"
                            >
                              Authorize &amp; Verify
                            </button>
                            <button
                              type="button"
                              disabled={completingSandbox}
                              onClick={() => handleSandboxOutcome('FAILED')}
                              className="py-2.5 rounded-xl bg-rose-600 text-white font-black text-[11px] active:scale-95 disabled:opacity-50"
                            >
                              Decline / Fail
                            </button>
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setActiveAuthSession(null)}
                        className={`w-full py-2.5 text-xs font-bold ${isFamApp ? 'rounded-full' : 'rounded-2xl'} ${themeTokens.secondaryBtn}`}
                      >
                        Close &amp; Wait in Background
                      </button>
                    </>
                  )}
                </div>
              </div>
            </ModalPortal>
          );
        })()}
    </AppShell>
  );
};
