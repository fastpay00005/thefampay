import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { apiService } from '../services/apiService';
import { playFamPayChime } from '../utils/soundEffects';
import { 
  ShieldCheck, 
  PlusCircle, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  XCircle, 
  Building2, 
  Smartphone, 
  KeyRound, 
  Star, 
  Info,
  ChevronRight,
  ArrowRight,
  Briefcase,
  ExternalLink,
  Trash2,
  RefreshCw
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const ToolPage = () => {
  const { user, isDark, isFamApp, themeTokens, showToast } = useApp();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState([]);
  const [partnerTools, setPartnerTools] = useState([]);
  const [activeToolTab, setActiveToolTab] = useState('UPI'); // 'UPI' | 'UPI_BUSINESS' | 'BANK'
  const [loading, setLoading] = useState(true);

  // Add Account Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [accountType, setAccountType] = useState('UPI'); // 'UPI' | 'UPI_BUSINESS' | 'BANK'
  const [selectedProviderId, setSelectedProviderId] = useState('');
  const [holderName, setHolderName] = useState(user?.fullName || '');
  const [upiId, setUpiId] = useState('');
  const [mobile, setMobile] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [bankName, setBankName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Verification Code Modal State + 60s Live Waiting Popup
  const [selectedAccountForCode, setSelectedAccountForCode] = useState(null);
  const [verificationCodeInput, setVerificationCodeInput] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [waitingVerifyAcc, setWaitingVerifyAcc] = useState(null);
  const [waitCountdown, setWaitCountdown] = useState(60);

  const fetchAccounts = async () => {
    if (!user?.id) return;
    try {
      const [res, toolsRes] = await Promise.all([
        apiService.getToolAccounts(user.id),
        apiService.getPartnerTools()
      ]);
      if (res.success) {
        setAccounts(res.accounts || []);
      }
      if (toolsRes?.success) {
        setPartnerTools(toolsRes.tools || []);
      }
    } catch (e) {
      console.error('Fetch accounts error:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, [user?.id]);

  // 60-Second Verification Countdown + Live Poll for Admin Ask-Code / Approve
  useEffect(() => {
    if (!waitingVerifyAcc || !user?.id) return;
    if (waitCountdown <= 0) return;

    const tick = setTimeout(() => setWaitCountdown(c => Math.max(0, c - 1)), 1000);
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

  return () => clearTimeout(tick);
  }, [waitingVerifyAcc, waitCountdown, user?.id]);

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
            showToast('Tool verified & approved!', 'success');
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
      } catch {}
    }, 2500);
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

  return () => clearInterval(poller);
  }, [waitingVerifyAcc, user?.id]);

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
        setMobile('');
        setMerchantName('');
        setBusinessCategory('');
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
    } catch (err) {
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
    } catch (err) {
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

  return (
    <AppShell title="Tool & Payout Accounts">
      <div className="px-4 py-5 space-y-5">
        
        {/* Header Hero Banner */}
        <div className={`p-5 rounded-3xl relative overflow-hidden border ${themeTokens.heroCard}`}>
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className={`px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-black uppercase tracking-tight flex items-center gap-1.5 shrink-0 ${
                isFamApp ? 'bg-white/10 text-white border border-white/15' : 'bg-white/20 backdrop-blur-md text-white border border-white/30'
              }`}>
                <ShieldCheck className="w-3.5 h-3.5" />
                Zero-KYC Verified
              </span>
              <button 
                onClick={() => setShowAddModal(true)}
                className={`px-3 py-1.5 font-extrabold text-xs shadow-md active:scale-95 transition-all flex items-center gap-1.5 shrink-0 ${
                  isFamApp ? 'rounded-full bg-white hover:bg-[#F5A623] active:bg-[#F5A623] text-black shadow-none' : 'rounded-2xl bg-white text-purple-900'
                }`}
              >
                <PlusCircle className={`w-4 h-4 ${isFamApp ? 'text-black' : 'text-purple-700'}`} />
                Add Account
              </button>
            </div>

            <h1 className={`text-xl font-black tracking-tight mt-3 ${isFamApp ? 'fam-metallic-text' : 'text-white'}`}>
              Payout &amp; Provider Tool
            </h1>
            <p className={`text-xs mt-1 leading-relaxed ${isFamApp ? 'text-[#CECECE]' : 'text-purple-100/90'}`}>
              Link your Personal or Business UPI for fast 24/7 INR withdrawals, and link a Bank Account for USDT sales.
            </p>
          </div>
        </div>

        {/* Withdrawal Details / Notice Card */}
        <div className={`p-4 rounded-2xl border flex items-start gap-3 ${
          isFamApp ? 'bg-[#1F1F21] border-[#303033] text-[#CECECE]' : isDark ? 'bg-purple-950/20 border-purple-800/30 text-purple-200' : 'bg-purple-50 border-purple-200/80 text-purple-900'
        }`}>
          <Info className={`w-5 h-5 shrink-0 mt-0.5 ${isFamApp ? 'text-white/80' : 'text-purple-500'}`} />
          <div className="text-xs space-y-1">
            <p className="font-bold">Withdrawal &amp; Payout Rules:</p>
            <p className="opacity-90 leading-relaxed">
              INR Token Cash-Out &amp; INR Withdrawals settle directly to your verified Personal or Business UPI ID. USDT sales settle directly to your verified Bank Account.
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

        {/* Vertical Top-to-Bottom Partner Providers List (NO horizontal slider) */}
        {partnerTools.filter(t => t.allowForPayout !== false && (t.accountForm || 'UPI') === activeToolTab).length > 0 && (
          <div className={`p-3.5 rounded-2xl border space-y-2.5 ${
            isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              Select {activeToolTab === 'UPI_BUSINESS' ? 'Business' : activeToolTab === 'BANK' ? 'Bank' : 'Personal'} Provider (Tap to Fill Details)
            </p>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {partnerTools
                .filter(t => t.allowForPayout !== false && (t.accountForm || 'UPI') === activeToolTab)
                .map(tool => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setAccountType(activeToolTab);
                      setSelectedProviderId(tool.id);
                      setShowAddModal(true);
                    }}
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
                        {tool.payoutRange && <span className="text-[10px] text-slate-400">Limit: ₹{tool.payoutRange}</span>}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* Account List Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className={`text-sm font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {activeToolTab === 'UPI_BUSINESS' ? 'Business Tools' : activeToolTab === 'BANK' ? 'Bank Accounts (USDT)' : 'Personal UPI Tools'} ({accounts.filter(a => (a.accountType || 'UPI') === activeToolTab).length})
            </h2>
            <button 
              onClick={() => {
                setAccountType(activeToolTab);
                setShowAddModal(true);
              }}
              className="text-xs font-bold text-purple-500 hover:text-purple-400 flex items-center gap-1"
            >
              + New {activeToolTab === 'UPI_BUSINESS' ? 'Business Tool' : activeToolTab === 'BANK' ? 'Bank' : 'UPI'}
            </button>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400 animate-pulse">
              Loading verified provider accounts...
            </div>
          ) : accounts.filter(a => (a.accountType || 'UPI') === activeToolTab).length === 0 ? (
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
                  ? 'Link your Business / Merchant UPI tool for high-volume INR cash-outs.'
                  : 'Link your Personal UPI ID for instant INR token buy/sell withdrawals.'}
              </p>
              <button
                onClick={() => {
                  setAccountType(activeToolTab);
                  setShowAddModal(true);
                }}
                className={`mt-4 px-5 py-2.5 rounded-2xl font-black text-xs active:scale-95 transition-all ${
                  isFamApp
                    ? 'bg-white hover:bg-[#F5A623] active:bg-[#F5A623] text-black'
                    : 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                }`}
              >
                + Link {activeToolTab === 'UPI_BUSINESS' ? 'Business Tool' : activeToolTab === 'BANK' ? 'Bank Account' : 'Personal UPI'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {accounts.filter(a => (a.accountType || 'UPI') === activeToolTab).map((acc) => {
                const isApproved = acc.status === 'APPROVED';
                const isCodeReq = acc.status === 'CODE_REQUIRED';
                const isRelink = acc.status === 'RELINK_REQUIRED';
                const isPending = acc.status === 'PENDING_REVIEW';
                const isRejected = acc.status === 'REJECTED';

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

  return (
                  <div
                    key={acc.id}
                    className={`p-4 rounded-3xl border transition-all ${
                      isDark 
                        ? 'bg-slate-900/80 border-slate-800/80 shadow-md' 
                        : 'bg-white border-slate-200/90 shadow-sm'
                    } ${acc.isPrimary ? 'ring-2 ring-purple-500/50' : ''}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                          acc.accountType === 'BANK' 
                            ? 'bg-blue-500/15 text-blue-500' 
                            : 'bg-purple-500/15 text-purple-500'
                        }`}>
                          {acc.accountType === 'BANK' ? <Building2 className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className={`font-black text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                              {acc.holderName}
                            </h3>
                            {acc.isPrimary && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-500/20 text-purple-400 border border-purple-500/30">
                                PRIMARY
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-slate-400 mt-0.5">
                            {acc.accountType === 'BANK'
                              ? `${acc.bankName || 'Bank'} A/C ••${acc.accountNumber?.slice(-4)} (${acc.ifscCode})`
                              : acc.accountType === 'UPI_BUSINESS'
                              ? `${acc.merchantName || 'Merchant'} • ${acc.upiId}`
                              : `${acc.providerName ? `${acc.providerName} • ` : ''}${acc.upiId}`}
                          </p>
                        </div>
                      </div>

                      {/* Status Badge */}
                      <div>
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

                    {/* Action Row for Code Verification Challenge or Relink */}
                    {(isCodeReq || isRelink) && (
                      <div className="mt-3 pt-3 border-t border-dashed border-amber-500/30 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-amber-300 font-semibold">
                          {isRelink
                            ? 'Tool is offline — enter OTP/Code to relink & go Online'
                            : 'System verification code confirmation required'}
                        </span>
                        <button
                          onClick={() => {
                            setSelectedAccountForCode(acc);
                            setVerificationCodeInput('');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs shadow-md active:scale-95 transition-all flex items-center gap-1 shrink-0"
                        >
                          {isRelink ? <RefreshCw className="w-3.5 h-3.5" /> : <KeyRound className="w-3.5 h-3.5" />}
                          {isRelink ? 'Relink Now' : 'Enter Code'}
                        </button>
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

        {/* Quick Link to Cash Out / Withdraw */}
        <div className={`p-4 rounded-3xl border flex items-center justify-between cursor-pointer active:scale-98 transition-all ${
          isDark ? 'bg-slate-900/60 border-slate-800 hover:border-purple-600/40' : 'bg-white border-slate-200'
        }`} onClick={() => navigate('/token')}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center font-black">
              ₹
            </div>
            <div>
              <h4 className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Ready to Cash Out?</h4>
              <p className="text-[11px] text-slate-400">Withdraw or cash out tokens to your approved account.</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-purple-400" />
        </div>

      </div>

      {/* ======================================================== */}
      {/* MODAL 1: ADD PROVIDER ACCOUNT (Zero-KYC)                */}
      {/* ======================================================== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-6 border shadow-2xl ${
            isDark ? 'bg-[#0E1322] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className={`flex items-center justify-between pb-4 border-b ${
              isDark ? 'border-slate-800' : 'border-slate-100'
            }`}>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-600"></span>
                <h3 className={`font-black text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Add Payout Account
                </h3>
              </div>
              <button 
                type="button"
                onClick={() => setShowAddModal(false)}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddAccount} className="space-y-4 mt-4">
              {/* 3-Way Account Type Toggle */}
              <div className={`grid grid-cols-3 gap-1 p-1.5 rounded-2xl border transition-all ${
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
                    onClick={() => setAccountType(opt.id)}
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

              {/* Account Holder Name */}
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
                {submitting ? 'Submitting...' : 'Submit for Verification'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: ENTER VERIFICATION CHALLENGE CODE              */}
      {/* ======================================================== */}
      {selectedAccountForCode && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-sm rounded-3xl p-6 border shadow-2xl ${
            isDark ? 'bg-[#0E1322] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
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
      )}

      {/* 60-SECOND LIVE VERIFICATION COUNTDOWN POPUP */}
      {waitingVerifyAcc && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-backdrop-in">
          <div className={`w-full max-w-xs rounded-3xl p-6 border shadow-2xl text-center space-y-4 animate-modal-pop ${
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
      )}

    </AppShell>
  );
};

