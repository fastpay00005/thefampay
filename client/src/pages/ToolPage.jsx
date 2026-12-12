import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { ModalPortal } from '../components/common/ModalPortal';
import { apiService } from '../services/apiService';
import { playFamPayChime } from '../utils/soundEffects';
import {
  ShieldCheck,
  PlusCircle,
  CheckCircle2,
  Clock,
  XCircle,
  Building2,
  Smartphone,
  KeyRound,
  Star,
  Info,
  ChevronRight,
  ArrowRight,
  ExternalLink,
  Trash2,
  RefreshCw,
  Zap,
  Lock
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export const ToolPage = () => {
  const { user, isDark, isFamApp, themeTokens, showToast } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [accounts, setAccounts] = useState([]);
  const [partnerTools, setPartnerTools] = useState([]);
  const [latestAuthSession, setLatestAuthSession] = useState(null);
  const [appAuthMode, setAppAuthMode] = useState('SANDBOX');
  const [activeToolTab, setActiveToolTab] = useState('UPI'); // 'UPI' | 'UPI_BUSINESS' | 'BANK'
  const [loading, setLoading] = useState(true);

  // Add / Link Modal State
  const [showAddModal, setShowAddModal] = useState(false);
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

  const fetchAccounts = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [res, toolsRes] = await Promise.all([
        apiService.getToolAccounts(user.id),
        apiService.getPartnerTools()
      ]);
      if (res?.success) {
        setAccounts(res.accounts || []);
        setLatestAuthSession(res.latestAuthSession || null);
        if (res.appAuthMode) setAppAuthMode(res.appAuthMode);
      }
      if (toolsRes?.success) {
        const list = toolsRes.tools || [];
        setPartnerTools(list);
        if (!selectedProviderId) {
          const firstUpi = list.find(t => t.allowForPayout !== false && (t.accountForm || 'UPI') !== 'BANK');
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
        searchParams.delete('authSession');
        setSearchParams(searchParams, { replace: true });
      });
  }, [searchParams, setSearchParams, user?.id, fetchAccounts]);

  // Manual 60-Second Verification Countdown
  useEffect(() => {
    if (!waitingVerifyAcc || !user?.id || waitCountdown <= 0) return;
    const tick = setTimeout(() => setWaitCountdown(c => Math.max(0, c - 1)), 1000);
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
          const fresh = res.accounts.find(a => a.id === waitingVerifyAcc.id);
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
            setActiveAuthSession(prev => ({ ...prev, ...res.session }));
            playFamPayChime();
            showToast(`${res.session.providerName || 'UPI App'} verified & Online!`, 'success');
            await fetchAccounts();
          } else if (res.session.status === 'FAILED') {
            setActiveAuthSession(prev => ({ ...prev, ...res.session }));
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

  const openLinkModal = (type, providerId = '', method = null, relinkAcc = null) => {
    const cleanType = type || activeToolTab;
    setAccountType(cleanType);
    setRelinkTargetAccount(relinkAcc);
    if (cleanType === 'BANK') {
      setLinkMethod('MANUAL');
    } else {
      setLinkMethod(method || 'APP_AUTH');
    }
    if (providerId) {
      setSelectedProviderId(providerId);
    } else if (!selectedProviderId) {
      const firstProvider = partnerTools.find(
        t => t.allowForPayout !== false && (t.accountForm || 'UPI') === cleanType
      );
      if (firstProvider) setSelectedProviderId(firstProvider.id);
    }
    if (relinkAcc) {
      setMerchantName(relinkAcc.merchantName || '');
      if (relinkAcc.mobile) setMobile(String(relinkAcc.mobile).replace(/\D/g, '').slice(-10));
    }
    setShowAddModal(true);
  };

  const handleInitiateAppAuth = async (e) => {
    e.preventDefault();
    const cleanMobile = String(mobile || '').replace(/\D/g, '');
    if (cleanMobile && cleanMobile.length !== 10) {
      showToast('Registered mobile number must be 10 digits', 'error');
      return;
    }
    if (accountType === 'UPI_BUSINESS' && !merchantName.trim()) {
      showToast('Please enter Merchant / Business Name', 'error');
      return;
    }

    const chosenProvider =
      partnerTools.find(t => t.id === selectedProviderId) ||
      partnerTools.find(t => t.allowForPayout !== false && (t.accountForm || 'UPI') === accountType);

    if (!chosenProvider) {
      showToast('Please select a UPI App first', 'error');
      return;
    }

    setInitiatingAppAuth(true);
    try {
      const returnUrl =
        typeof window !== 'undefined' ? `${window.location.origin}/tool` : '';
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
      setShowAddModal(false);
      setRelinkTargetAccount(null);
      setActiveAuthSession(session);
      setSandboxMobileInput(cleanMobile || String(user?.mobile || '').replace(/\D/g, '').slice(-10));

      const domainHint = chosenProvider.id === 'paytm'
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
          outcome === 'FAILED'
            ? `Authorization declined in ${activeAuthSession.providerName || 'UPI App'}`
            : ''
      });
      if (res?.success && res.session) {
        setActiveAuthSession(prev => ({ ...prev, ...res.session }));
        if (res.session.status === 'VERIFIED') {
          playFamPayChime();
          showToast(`${res.session.providerName || 'UPI App'} verified & Online!`, 'success');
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

    const chosenProvider = partnerTools.find(t => t.id === selectedProviderId);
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
        setShowAddModal(false);
        setUpiId('');
        setMerchantName('');
        setAccountNumber('');
        setIfscCode('');
        setBankName('');
        setActiveToolTab(accountType);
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
        showToast('Primary payout account updated!', 'success');
        await fetchAccounts();
      }
    } catch {
      showToast('Failed to set primary account', 'error');
    }
  };

  const handleDeleteAccount = async (accountId) => {
    if (!window.confirm('Remove this payout tool? You can re-add it anytime.')) return;
    try {
      const res = await apiService.deleteToolAccount(accountId);
      if (res.success) {
        showToast('Tool removed successfully', 'success');
        await fetchAccounts();
      } else {
        showToast(res.message || 'Failed to remove tool', 'error');
      }
    } catch {
      showToast('Failed to remove tool', 'error');
    }
  };

  const visibleProviders = partnerTools.filter(
    t => t.allowForPayout !== false && (t.accountForm || 'UPI') === activeToolTab
  );
  const modalProviders = partnerTools.filter(
    t => t.allowForPayout !== false && (t.accountForm || 'UPI') === accountType
  );
  const selectedProvider =
    modalProviders.find(t => t.id === selectedProviderId) ||
    partnerTools.find(t => t.id === selectedProviderId) ||
    modalProviders[0] ||
    null;

  const tabAccounts = accounts.filter(a => (a.accountType || 'UPI') === activeToolTab);

  return (
    <AppShell title="Payout Accounts">
      <div className="px-4 py-5 space-y-5">

        {/* Header Hero Banner */}
        <div className={`p-5 rounded-3xl relative overflow-hidden border ${themeTokens.heroCard}`}>
          {isFamApp && (
            <>
              <div className="absolute inset-0 fam-carbon-dots opacity-45 pointer-events-none" />
              <div className="absolute -top-14 -right-14 w-36 h-36 rounded-full bg-[#FFAD00]/12 blur-2xl pointer-events-none" />
            </>
          )}
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className={`px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-black uppercase tracking-tight flex items-center gap-1.5 shrink-0 ${
                isFamApp ? 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/30' : 'bg-white/20 backdrop-blur-md text-white border border-white/30'
              }`}>
                <ShieldCheck className="w-3.5 h-3.5" />
                Instant Payouts
              </span>
              <button
                onClick={() => openLinkModal(activeToolTab, '', activeToolTab === 'BANK' ? 'MANUAL' : 'APP_AUTH')}
                className={`px-3.5 py-1.5 font-black text-xs shadow-md active:scale-95 transition-all flex items-center gap-1.5 shrink-0 ${
                  isFamApp ? 'rounded-full bg-gradient-to-r from-[#FFAD00] to-[#F97316] text-black shadow-[0_6px_18px_rgba(255,173,0,0.28)]' : 'rounded-2xl bg-white text-purple-900'
                }`}
              >
                <PlusCircle className={`w-4 h-4 ${isFamApp ? 'text-black' : 'text-purple-700'}`} />
                {activeToolTab === 'BANK' ? 'Add Bank' : 'Authenticate App'}
              </button>
            </div>

            <h1 className={`text-xl font-black tracking-tight mt-3 ${isFamApp ? 'fam-metallic-text' : 'text-white'}`}>
              Payout Accounts
            </h1>
            <p className={`text-xs mt-1 leading-relaxed ${isFamApp ? 'text-[#CECECE]' : 'text-purple-100/90'}`}>
              Connect your UPI App via 1-tap Authentication or Manual OTP to go Online for 24/7 INR withdrawals, and link a Bank Account for USDT sales.
            </p>
          </div>
        </div>

        {/* Last App-Auth Failed Banner (if latest auth failed and no approved account exists yet) */}
        {latestAuthSession?.status === 'FAILED' && accounts.every(a => a.status !== 'APPROVED') && (
          <div className="p-3.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-black text-rose-300 truncate">
                  {latestAuthSession.providerName || 'UPI App'} Verification Failed
                </p>
                <p className="text-[11px] text-rose-200/80 truncate">
                  {latestAuthSession.failureReason || 'Authorization was declined or timed out.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openLinkModal('UPI', latestAuthSession.providerId || '', 'APP_AUTH')}
              className="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-black shrink-0 active:scale-95"
            >
              Retry
            </button>
          </div>
        )}

        {/* Withdrawal Details / Notice Card */}
        <div className={`p-4 rounded-2xl border flex items-start gap-3 ${
          isFamApp ? 'bg-[#111116] border-white/[0.08] text-[#CECECE]' : isDark ? 'bg-purple-950/20 border-purple-800/30 text-purple-200' : 'bg-purple-50 border-purple-200/80 text-purple-900'
        }`}>
          <Info className={`w-5 h-5 shrink-0 mt-0.5 ${isFamApp ? 'text-[#FFAD00]' : 'text-purple-500'}`} />
          <div className="text-xs space-y-1">
            <p className="font-bold">Authenticate by App or Manual OTP:</p>
            <p className="opacity-90 leading-relaxed">
              Tap any UPI app below to connect via <strong>Authenticate by App</strong> (opens your UPI app when a live gateway is active, or completes in-app verification in preview mode), or use <strong>Manual / OTP</strong> anytime.
            </p>
          </div>
        </div>

        {/* 3-TAB TOOL SEGMENTER (Personal UPI | Business Tool | Bank Account) */}
        <div className={`grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border ${
          isFamApp ? 'bg-[#121214] border-[#2D2D32]' : isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
        }`}>
          {[
            { id: 'UPI', label: 'Personal Tool', sub: 'INR UPI' },
            { id: 'UPI_BUSINESS', label: 'Business Tool', sub: 'Merchant' },
            { id: 'BANK', label: 'Bank Account', sub: 'USDT Sale' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveToolTab(tab.id);
                setAccountType(tab.id);
              }}
              className={`py-2.5 px-2 rounded-xl text-center transition-all ${
                activeToolTab === tab.id
                  ? isFamApp
                    ? 'bg-[#F5A623] text-black font-black shadow-sm'
                    : 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black shadow-md'
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="text-[11px] font-black block leading-tight">{tab.label}</span>
              <span className="text-[9px] opacity-75 block">{tab.sub}</span>
            </button>
          ))}
        </div>

        {/* Partner Providers List (Tap to Authenticate by App) */}
        {visibleProviders.length > 0 && (
          <div className={`p-3.5 rounded-2xl border space-y-2.5 ${
            isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Select {activeToolTab === 'UPI_BUSINESS' ? 'Business' : activeToolTab === 'BANK' ? 'Bank' : 'UPI'} App (Tap to Authenticate)
              </p>
              {activeToolTab !== 'BANK' && (
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  App Auth Ready
                </span>
              )}
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {visibleProviders.map(tool => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => openLinkModal(activeToolTab, tool.id, activeToolTab === 'BANK' ? 'MANUAL' : 'APP_AUTH')}
                  className={`w-full p-3 rounded-xl border flex items-center justify-between gap-3 transition-all active:scale-[0.98] ${
                    isDark ? 'bg-slate-950/70 border-slate-800 hover:border-purple-500/40' : 'bg-slate-50 border-slate-200 hover:border-purple-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {tool.logoUrl ? (
                      <img src={tool.logoUrl} alt={tool.name} className="w-9 h-9 rounded-xl object-contain bg-white p-1 border border-slate-200 shrink-0" />
                    ) : (
                      <span
                        className="w-9 h-9 rounded-xl text-xs font-black text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: tool.accent || '#6d28d9' }}
                      >
                        {tool.shortCode}
                      </span>
                    )}
                    <div className="text-left min-w-0">
                      <span className="text-xs font-black block truncate">{tool.name}</span>
                      <span className="text-[10px] text-slate-400">
                        {activeToolTab === 'BANK'
                          ? `Limit: ₹${tool.payoutRange || '100-50000'}`
                          : `Authenticate via ${tool.name} • ₹${tool.payoutRange || '100-50000'}`}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {activeToolTab !== 'BANK' && (
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                        isFamApp ? 'bg-[#F5A623]/15 text-[#F5A623]' : 'bg-purple-500/15 text-purple-400'
                      }`}>
                        Connect
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Account List Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className={`text-sm font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {activeToolTab === 'UPI_BUSINESS' ? 'Business Tools' : activeToolTab === 'BANK' ? 'Bank Accounts (USDT)' : 'Personal UPI Tools'} ({tabAccounts.length})
            </h2>
            <button
              onClick={() => openLinkModal(activeToolTab, '', activeToolTab === 'BANK' ? 'MANUAL' : 'APP_AUTH')}
              className="text-xs font-bold text-purple-500 hover:text-purple-400 flex items-center gap-1"
            >
              + New {activeToolTab === 'UPI_BUSINESS' ? 'Business Tool' : activeToolTab === 'BANK' ? 'Bank' : 'UPI'}
            </button>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400 animate-pulse">
              Loading verified provider accounts...
            </div>
          ) : tabAccounts.length === 0 ? (
            <div className={`p-8 rounded-3xl border border-dashed text-center ${
              isDark ? 'bg-slate-900/40 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}>
              <Smartphone className="w-10 h-10 mx-auto text-purple-500/70 mb-3" />
              <h3 className={`font-black text-sm ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                No {activeToolTab === 'UPI_BUSINESS' ? 'Business Tool' : activeToolTab === 'BANK' ? 'Bank Account' : 'Personal UPI'} Linked
              </h3>
              <p className="text-xs mt-1 max-w-[260px] mx-auto text-slate-400">
                {activeToolTab === 'BANK'
                  ? 'Link a Bank Account for USDT Sale & Crypto withdrawals.'
                  : activeToolTab === 'UPI_BUSINESS'
                  ? 'Authenticate your Business / Merchant UPI app for high-volume INR cash-outs.'
                  : 'Authenticate with Paytm, PhonePe, GPay or add your Personal UPI manually.'}
              </p>
              <button
                onClick={() => openLinkModal(activeToolTab, '', activeToolTab === 'BANK' ? 'MANUAL' : 'APP_AUTH')}
                className={`mt-4 px-5 py-2.5 font-black text-xs active:scale-95 transition-all ${
                  isFamApp
                    ? 'rounded-full bg-gradient-to-r from-[#FFAD00] to-[#F97316] text-black shadow-[0_6px_18px_rgba(255,173,0,0.28)]'
                    : 'rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                }`}
              >
                {activeToolTab === 'BANK' ? '+ Link Bank Account' : '⚡ Authenticate by App'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {tabAccounts.map((acc) => {
                const isApproved = acc.status === 'APPROVED';
                const isCodeReq = acc.status === 'CODE_REQUIRED';
                const isRelink = acc.status === 'RELINK_REQUIRED';
                const isPending = acc.status === 'PENDING_REVIEW';
                const isRejected = acc.status === 'REJECTED';

                return (
                  <div
                    key={acc.id}
                    className={`p-4 rounded-3xl border transition-all ${
                      isDark
                        ? 'bg-slate-900/80 border-slate-800/80 shadow-md'
                        : 'bg-white border-slate-200/90 shadow-sm'
                    } ${acc.isPrimary ? 'ring-2 ring-purple-500/50' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        {acc.providerLogoUrl ? (
                          <img
                            src={acc.providerLogoUrl}
                            alt={acc.providerName || 'Provider'}
                            className="w-11 h-11 rounded-2xl object-contain bg-white p-1.5 border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                            acc.accountType === 'BANK'
                              ? 'bg-blue-500/15 text-blue-500'
                              : 'bg-purple-500/15 text-purple-500'
                          }`}>
                            {acc.accountType === 'BANK' ? <Building2 className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className={`font-black text-sm truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                              {acc.holderName}
                            </h3>
                            {acc.isPrimary && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-500/20 text-purple-400 border border-purple-500/30">
                                PRIMARY
                              </span>
                            )}
                            {acc.authMethod === 'APP_AUTH' && (
                              <span className="px-1.5 py-0.5 rounded-md text-[9px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                                APP AUTH
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-slate-400 mt-0.5 truncate font-mono">
                            {acc.accountType === 'BANK'
                              ? `${acc.bankName || 'Bank'} ••${acc.accountNumber?.slice(-4)} (${acc.ifscCode})`
                              : acc.accountType === 'UPI_BUSINESS'
                              ? `${acc.merchantName || 'Merchant'} • ${acc.upiId}`
                              : `${acc.providerName ? `${acc.providerName} • ` : ''}${acc.upiId}`}
                          </p>
                          {acc.mobile && (
                            <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                              Mobile: {acc.mobile}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Status Badge */}
                      <div className="shrink-0">
                        {isApproved && (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Online
                          </span>
                        )}
                        {isCodeReq && (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 animate-pulse">
                            <KeyRound className="w-3.5 h-3.5" /> Code Required
                          </span>
                        )}
                        {isRelink && (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-orange-500/15 text-orange-400 border border-orange-500/30 flex items-center gap-1">
                            <RefreshCw className="w-3.5 h-3.5" /> Relink • Offline
                          </span>
                        )}
                        {isPending && (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-blue-500/15 text-blue-400 border border-blue-500/30 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> Verifying
                          </span>
                        )}
                        {isRejected && (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Failed
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Row for Code Verification Challenge, Relink, or Failed Retry */}
                    {(isCodeReq || isRelink || isRejected) && (
                      <div className="mt-3 pt-3 border-t border-dashed border-amber-500/30 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-amber-300 font-semibold">
                          {isRelink
                            ? 'Tool is offline — re-authenticate via App or enter code to go Online'
                            : isRejected
                            ? 'Verification failed — re-authenticate via App to restore Online status'
                            : 'System verification code confirmation required'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {acc.accountType !== 'BANK' && (isRelink || isRejected) && (
                            <button
                              type="button"
                              onClick={() => openLinkModal(acc.accountType || 'UPI', acc.providerId || '', 'APP_AUTH', acc)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs shadow-md active:scale-95 transition-all flex items-center gap-1 shrink-0"
                            >
                              <Zap className="w-3.5 h-3.5" />
                              Auth by App
                            </button>
                          )}
                          {(isCodeReq || isRelink) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAccountForCode(acc);
                                setVerificationCodeInput('');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs shadow-md active:scale-95 transition-all flex items-center gap-1 shrink-0"
                            >
                              {isRelink ? <RefreshCw className="w-3.5 h-3.5" /> : <KeyRound className="w-3.5 h-3.5" />}
                              {isRelink ? 'Relink Code' : 'Enter Code'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Footer Actions: Set Primary + Delete Tool */}
                    <div className="mt-3 pt-3 border-t border-slate-800/60 flex items-center justify-between gap-2">
                      <div>
                        {isApproved && !acc.isPrimary && (
                          <button
                            onClick={() => handleSetPrimary(acc.id)}
                            className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1"
                          >
                            <Star className="w-3.5 h-3.5" /> Set as Primary Payout
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAccount(acc.id)}
                        className="text-[11px] font-bold text-rose-400/80 hover:text-rose-400 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-rose-500/10 transition-colors"
                        title="Remove this tool"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>

                    {isRejected && acc.adminNotes && (
                      <div className="mt-2 text-[11px] text-rose-400 bg-rose-950/20 p-2 rounded-xl border border-rose-900/40">
                        Reason: {acc.adminNotes}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Link to Withdraw */}
        <div
          className={`p-4 rounded-3xl border flex items-center justify-between cursor-pointer active:scale-98 transition-all ${
            isFamApp ? 'bg-[#111116] border-white/[0.08] hover:border-[#FFAD00]/45' : isDark ? 'bg-slate-900/60 border-slate-800 hover:border-purple-600/40' : 'bg-white border-slate-200'
          }`}
          onClick={() => navigate('/withdraw')}
        >
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black ${
              isFamApp ? 'bg-[#02B377]/15 text-[#4FD6A8]' : 'bg-emerald-500/15 text-emerald-400'
            }`}>
              ₹
            </div>
            <div>
              <h4 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Ready to Withdraw?</h4>
              <p className="text-[11px] text-slate-400">Withdraw INR balance to your approved UPI account.</p>
            </div>
          </div>
          <ArrowRight className={`w-4 h-4 ${isFamApp ? 'text-[#FFAD00]' : 'text-purple-400'}`} />
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL 1: LINK PAYOUT ACCOUNT (App Auth + Manual OTP)     */}
      {/* ======================================================== */}
      {showAddModal && (
        <ModalPortal>
          <div
            onClick={() => {
              setShowAddModal(false);
              setRelinkTargetAccount(null);
            }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-6 border shadow-2xl max-h-[90dvh] overflow-y-auto animate-modal-pop ${
                isDark ? 'bg-[#0E1322] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
            <div className={`flex items-center justify-between pb-4 border-b ${
              isDark ? 'border-slate-800' : 'border-slate-100'
            }`}>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-600"></span>
                <h3 className={`font-black text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {relinkTargetAccount ? 'Re-Authenticate Tool' : 'Link Payout Account'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setRelinkTargetAccount(null);
                }}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                ✕
              </button>
            </div>

            {/* Account Type Toggle */}
            {!relinkTargetAccount && (
              <div className={`grid grid-cols-3 gap-1 p-1.5 rounded-2xl border mt-4 transition-all ${
                isFamApp ? 'bg-[#121214] border-[#2D2D32]' : isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}>
                {[
                  { id: 'UPI', label: 'Personal UPI' },
                  { id: 'UPI_BUSINESS', label: 'Business UPI' },
                  { id: 'BANK', label: 'Bank (USDT)' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAccountType(opt.id);
                      if (opt.id === 'BANK') setLinkMethod('MANUAL');
                    }}
                    className={`py-2 px-2 rounded-xl text-[11px] font-black transition-all flex items-center justify-center ${
                      accountType === opt.id
                        ? isFamApp
                          ? 'bg-[#F5A623] text-black shadow-sm'
                          : 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/30'
                        : isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Mode Switcher for UPI / Business UPI: Authenticate by App vs Manual / OTP */}
            {accountType !== 'BANK' && (
              <div className={`grid grid-cols-2 gap-1.5 p-1 rounded-2xl border mt-3 ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}>
                <button
                  type="button"
                  onClick={() => setLinkMethod('APP_AUTH')}
                  className={`py-2 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all ${
                    linkMethod === 'APP_AUTH'
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Authenticate by App</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLinkMethod('MANUAL')}
                  className={`py-2 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all ${
                    linkMethod === 'MANUAL'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Manual / OTP</span>
                </button>
              </div>
            )}

            {/* MODE A: AUTHENTICATE BY APP */}
            {accountType !== 'BANK' && linkMethod === 'APP_AUTH' ? (
              <form onSubmit={handleInitiateAppAuth} className="space-y-4 mt-4">
                <div>
                  <label className={`text-[11px] font-bold block mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    1. Select UPI App
                  </label>
                  <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                    {modalProviders.map((tool) => {
                      const active = (selectedProvider?.id || '') === tool.id;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => setSelectedProviderId(tool.id)}
                          className={`p-2.5 rounded-2xl border flex items-center gap-2 text-left transition-all ${
                            active
                              ? 'border-emerald-500 bg-emerald-500/15 ring-2 ring-emerald-500/25'
                              : isDark ? 'border-slate-800 bg-slate-950/60 hover:border-slate-700' : 'border-slate-200 bg-slate-50'
                          }`}
                        >
                          {tool.logoUrl ? (
                            <img src={tool.logoUrl} alt={tool.name} className="w-7 h-7 rounded-lg object-contain bg-white p-0.5 shrink-0" />
                          ) : (
                            <span
                              className="w-7 h-7 rounded-lg text-[10px] font-black text-white flex items-center justify-center shrink-0"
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

                {/* Permission Request Card */}
                {selectedProvider && (
                  <div className={`p-3.5 rounded-2xl border space-y-2 ${
                    isDark ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'
                  }`}>
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-emerald-500 shrink-0" />
                      <p className="text-xs font-black">
                        Allow Connection with {selectedProvider.name}?
                      </p>
                    </div>
                    <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                      Tapping Allow creates a signed authentication request. When a live UPI provider is active, <strong>{selectedProvider.name}</strong> opens for authorization; if the app cannot open on this device or preview mode is active, you can authorize in-app. Backend verifies the response and sets Dashboard status to <strong>Verified</strong> or <strong>Failed</strong>.
                    </p>
                  </div>
                )}

                {accountType === 'UPI_BUSINESS' && (
                  <div>
                    <label className={`text-[11px] font-bold block mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Merchant Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sharma Traders"
                      value={merchantName}
                      onChange={(e) => setMerchantName(e.target.value)}
                      className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border transition-all ${
                        isDark ? 'bg-slate-950/60 border-slate-800 focus:border-emerald-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-emerald-500 text-slate-900'
                      }`}
                    />
                  </div>
                )}

                <div>
                  <label className={`text-[11px] font-bold block mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    Registered Mobile Number (Displayed with Tool)
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit mobile number"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border transition-all ${
                      isDark ? 'bg-slate-950/60 border-slate-800 focus:border-emerald-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-emerald-500 text-slate-900'
                    }`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={initiatingAppAuth || !selectedProvider}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black text-sm shadow-xl shadow-emerald-500/25 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4" />
                  <span>
                    {initiatingAppAuth
                      ? 'Creating Auth Request...'
                      : `Allow & Authenticate via ${selectedProvider?.name || 'UPI App'}`}
                  </span>
                </button>
              </form>
            ) : (
              /* MODE B: MANUAL / OTP VERIFICATION FORM */
              <form onSubmit={handleAddAccount} className="space-y-4 mt-4">
                <div>
                  <label className={`text-[11px] font-bold block mb-1.5 ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}>
                    Account Holder Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="As per bank / UPI record"
                    value={holderName}
                    onChange={(e) => setHolderName(e.target.value)}
                    className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border transition-all ${
                      isDark
                        ? 'bg-slate-950/60 border-slate-800 focus:border-purple-500 text-white'
                        : 'bg-slate-50 border-slate-200 focus:border-purple-500 text-slate-900'
                    }`}
                  />
                </div>

                {accountType === 'UPI_BUSINESS' && (
                  <div>
                    <label className={`text-[11px] font-bold block mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Merchant Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sharma Traders"
                      value={merchantName}
                      onChange={(e) => setMerchantName(e.target.value)}
                      className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border transition-all ${
                        isDark ? 'bg-slate-950/60 border-slate-800 focus:border-purple-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-purple-500 text-slate-900'
                      }`}
                    />
                  </div>
                )}

                {accountType !== 'BANK' ? (
                  <div className="space-y-3">
                    <div>
                      <label className={`text-[11px] font-bold block mb-1.5 ${
                        isDark ? 'text-slate-300' : 'text-slate-700'
                      }`}>
                        {accountType === 'UPI_BUSINESS' ? 'Merchant UPI ID *' : 'UPI ID (Virtual Payment Address) *'}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. mobile@paytm or name@okaxis"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border transition-all ${
                          isDark
                            ? 'bg-slate-950/60 border-slate-800 focus:border-purple-500 text-white'
                            : 'bg-slate-50 border-slate-200 focus:border-purple-500 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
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
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold outline-none border transition-all ${
                          isDark ? 'bg-slate-950/60 border-slate-800 focus:border-purple-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-purple-500 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className={`text-[11px] font-bold block mb-1.5 ${
                        isDark ? 'text-slate-300' : 'text-slate-700'
                      }`}>
                        Bank Name (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. State Bank of India / HDFC"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className={`w-full px-4 py-2.5 rounded-2xl text-xs font-semibold outline-none border transition-all ${
                          isDark ? 'bg-slate-950/60 border-slate-800 focus:border-purple-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-purple-500 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1.5 ${
                        isDark ? 'text-slate-300' : 'text-slate-700'
                      }`}>
                        Bank Account Number
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Enter Account Number"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        className={`w-full px-4 py-2.5 rounded-2xl text-xs font-semibold outline-none border transition-all ${
                          isDark ? 'bg-slate-950/60 border-slate-800 focus:border-purple-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-purple-500 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className={`text-[11px] font-bold block mb-1.5 ${
                        isDark ? 'text-slate-300' : 'text-slate-700'
                      }`}>
                        IFSC Code
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. SBIN0001234"
                        value={ifscCode}
                        onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                        className={`w-full px-4 py-2.5 rounded-2xl text-xs font-semibold outline-none border uppercase transition-all ${
                          isDark ? 'bg-slate-950/60 border-slate-800 focus:border-purple-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-purple-500 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black text-sm shadow-xl shadow-purple-600/30 active:scale-95 transition-all mt-4 disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit for OTP / Admin Verification'}
                </button>
              </form>
            )}
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: ENTER VERIFICATION CHALLENGE CODE               */}
      {/* ======================================================== */}
      {selectedAccountForCode && (
        <ModalPortal>
          <div
            onClick={() => setSelectedAccountForCode(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-6 border shadow-2xl animate-modal-pop ${
                isDark ? 'bg-[#0E1322] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-3">
              <KeyRound className="w-6 h-6" />
            </div>

            <h3 className={`text-center font-black text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Enter Verification Code
            </h3>
            <p className={`text-center text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Please enter the challenge code issued for {selectedAccountForCode.upiId || selectedAccountForCode.accountNumber}.
            </p>

            <form onSubmit={handleVerifyCode} className="space-y-4 mt-5">
              <input
                type="text"
                required
                maxLength={8}
                placeholder="Enter 4 or 6-digit code"
                value={verificationCodeInput}
                onChange={(e) => setVerificationCodeInput(e.target.value)}
                className={`w-full text-center tracking-widest text-lg font-black py-3 rounded-2xl border outline-none transition-all ${
                  isDark
                    ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                }`}
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedAccountForCode(null)}
                  className={`flex-1 py-3 rounded-2xl font-bold text-xs transition-all ${
                    isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={verifyingCode}
                  className="flex-1 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/30 active:scale-95 transition-all disabled:opacity-50"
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
      {/* MODAL 3: MANUAL 60-SECOND LIVE VERIFICATION COUNTDOWN    */}
      {/* ======================================================== */}
      {waitingVerifyAcc && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto">
            <div className={`w-full max-w-xs max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-6 border shadow-2xl text-center space-y-4 animate-modal-pop ${
              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}>
            <div className="w-16 h-16 rounded-2xl bg-purple-500/15 text-purple-500 flex items-center justify-center mx-auto relative">
              <Clock className="w-8 h-8 animate-spin" />
              <span className="absolute -bottom-2 px-2 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-black font-mono">
                {waitCountdown}s
              </span>
            </div>

            <div>
              <h3 className="text-base font-black">Verifying Payout Tool...</h3>
              <p className="text-xs text-slate-400 mt-1">
                {waitCountdown > 2
                  ? 'Please wait 60s while our system verifies your account. If an OTP/Code is required, it will open automatically.'
                  : 'Verification window complete! You can enter the verification code issued by the system.'}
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
                  className="w-full py-3 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs shadow-md active:scale-95"
                >
                  Enter 4–6 Digit Verification Code
                </button>
              )}
              <button
                type="button"
                onClick={() => setWaitingVerifyAcc(null)}
                className={`w-full py-2.5 rounded-2xl border text-xs font-bold ${
                  isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'
                }`}
              >
                Continue in Background
              </button>
            </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 4: AUTHENTICATE BY APP (7-Step Flow Tracker)       */}
      {/* ======================================================== */}
      {activeAuthSession && (() => {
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
            <div className={`w-full max-w-sm rounded-3xl p-5 border shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto my-auto animate-modal-pop ${
              isDark ? 'bg-[#0E1322] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}>
            {/* Compact 7-Step Flow Tracker */}
            <div className={`p-3 rounded-2xl border space-y-1.5 ${
              isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                <span>{activeAuthSession.providerName || 'UPI App'} Auth Flow</span>
                <span className="font-mono">{activeAuthSession.mode || appAuthMode}</span>
              </div>
              {flowSteps.map((st, idx) => (
                <div key={st.label} className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center shrink-0 ${
                      st.state === 'done'
                        ? 'bg-emerald-500 text-slate-950'
                        : st.state === 'failed'
                        ? 'bg-rose-500 text-white'
                        : st.state === 'active'
                        ? 'bg-amber-400 text-slate-950 animate-pulse'
                        : isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-500'
                    }`}>
                      {st.state === 'done' ? '✓' : st.state === 'failed' ? '✕' : idx + 1}
                    </span>
                    <span className={`truncate ${
                      st.state === 'done'
                        ? 'font-bold text-emerald-400'
                        : st.state === 'failed'
                        ? 'font-bold text-rose-400'
                        : st.state === 'active'
                        ? 'font-black'
                        : 'opacity-55'
                    }`}>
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
                <div className={`p-3.5 rounded-2xl border text-xs text-left space-y-1.5 ${
                  isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex justify-between gap-2">
                    <span className="opacity-65">UPI ID:</span>
                    <span className="font-mono font-black text-emerald-400">{activeAuthSession.upiId}</span>
                  </div>
                  {activeAuthSession.mobile && (
                    <div className="flex justify-between gap-2">
                      <span className="opacity-65">Mobile:</span>
                      <span className="font-mono font-bold">{activeAuthSession.mobile}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="opacity-65">Dashboard Status:</span>
                    <span className="font-black text-emerald-400">Verified</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveAuthSession(null)}
                  className="w-full py-3 rounded-2xl bg-emerald-500 text-slate-950 font-black text-xs active:scale-95"
                >
                  Done
                </button>
              </div>
            ) : isFailed ? (
              <div className="text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
                  <XCircle className="w-7 h-7" />
                </div>
                <h3 className="text-base font-black text-rose-400">Dashboard Status: Failed</h3>
                <p className="text-xs text-slate-400">
                  {activeAuthSession.failureReason || 'Authorization could not be verified.'}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveAuthSession(null)}
                    className={`flex-1 py-3 rounded-2xl border text-xs font-bold ${
                      isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const pid = activeAuthSession.providerId || '';
                      setActiveAuthSession(null);
                      openLinkModal(activeToolTab, pid, 'APP_AUTH');
                    }}
                    className="flex-1 py-3 rounded-2xl bg-rose-600 text-white font-black text-xs active:scale-95"
                  >
                    Retry
                  </button>
                </div>
              </div>
            ) : (
              /* PENDING_AUTH: Waiting for User Authorization in UPI App + Provider Webhook */
              <>
                <div className="text-center space-y-1.5">
                  <h3 className="text-sm font-black">
                    {isLive
                      ? `Authorize in ${activeAuthSession.providerName || 'UPI App'}`
                      : `Complete ${activeAuthSession.providerName || 'UPI App'} Authorization`}
                  </h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {isLive
                      ? `Approve the request inside ${activeAuthSession.providerName || 'your UPI app'}. If the app does not open on this device, use the launch options below or Manual / OTP.`
                      : `Direct ${activeAuthSession.providerName || 'UPI'} app launch is unavailable without a live payment gateway on this device, so a real payment app will not open. Complete authorization below to run Backend Verification and update your Dashboard Status.`}
                  </p>
                </div>

                {isLive && activeAuthSession.intentUrl && (
                  <div className="space-y-2">
                    <a
                      href={activeAuthSession.intentUrl}
                      className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg active:scale-95"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Open {activeAuthSession.providerName || 'UPI App'}</span>
                    </a>
                    {activeAuthSession.appLinks?.universal && (
                      <a
                        href={activeAuthSession.appLinks.universal}
                        className={`w-full py-2.5 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 ${
                          isDark ? 'border-slate-700 text-slate-200' : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <span>App didn&apos;t open? Launch Any UPI App</span>
                      </a>
                    )}
                  </div>
                )}

                {activeAuthSession.mode === 'SANDBOX' && (
                  <div className={`p-3.5 rounded-2xl border space-y-2.5 ${
                    isDark ? 'bg-amber-500/10 border-amber-500/30' : 'bg-amber-50 border-amber-200'
                  }`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                        Preview / Sandbox Authorization
                      </span>
                      <span className="text-[9px] font-mono text-slate-400">{activeAuthSession.sessionId}</span>
                    </div>
                    <input
                      type="text"
                      placeholder="Enter UPI ID to authorize (e.g. 9876543210@paytm)"
                      value={sandboxUpiInput}
                      onChange={(e) => setSandboxUpiInput(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold outline-none ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    />
                    <input
                      type="tel"
                      maxLength={10}
                      placeholder="10-digit mobile"
                      value={sandboxMobileInput}
                      onChange={(e) => setSandboxMobileInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold outline-none ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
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
                  className={`w-full py-2.5 rounded-2xl border text-xs font-bold ${
                    isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'
                  }`}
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
