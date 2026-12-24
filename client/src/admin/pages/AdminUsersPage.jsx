import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { apiService } from '../../services/apiService';
import { 
  Users, Lock, Unlock, RefreshCw, Search, Edit3, 
  ShieldOff, ShieldCheck, Check, Play, Pause, ArrowDownLeft,
  ArrowUpRight, AlertTriangle, X, Phone, Mail, KeyRound, UserCheck, Ban, Gift,
  ShoppingCart, Shield, Clock, ArrowLeftRight, Copy
} from 'lucide-react';

export const AdminUsersPage = () => {
  const { isDark } = useAdminTheme();

  const { 
    allUsers, 
    transactions,
    loadAdminData, 
    adminResetPin, 
    adminToggleFundLock, 
    adminToggleSellAllowed, 
    adminToggleDepositAllowed,
    adminToggleAccountPaused,
    adminUpdateUserStatus,
    adminAdjustBalance,
    adminFundAdjust,
    showToast 
  } = useApp();

  const getUserDisplayId = (u) => {
    const rawDigits = String(u?.uid || u?.id || '10089').replace(/\D/g, '');
    return (rawDigits.slice(-5) || '10089').padStart(5, '0');
  };

  const copyAdminText = (e, val, label) => {
    e?.stopPropagation?.();
    if (!val) return;
    navigator.clipboard.writeText(String(val));
    showToast(`${label} copied!`, 'info');
  };

  const [inspectedUser, setInspectedUser] = useState(null);
  const [historyFilter, setHistoryFilter] = useState('ALL');

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [editingUser, setEditingUser] = useState(null);
  const [modalTab, setModalTab] = useState('ADJUST'); // 'ADJUST' | 'GIFT' | 'DIRECT'
  const [adjustDirection, setAdjustDirection] = useState('CREDIT');
  const [adjustCurrency, setAdjustCurrency] = useState('INR');
  const [adjustType, setAdjustType] = useState('TRANSFER');
  const [adjustStatus, setAdjustStatus] = useState('COMPLETED');
  const [adjustAmount, setAdjustAmount] = useState('500');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustPreset, setAdjustPreset] = useState('DIRECT_TRANSFER');
  const [savingAdjust, setSavingAdjust] = useState(false);

  const FUND_REASON_PRESETS = [
    { id: 'DIRECT_TRANSFER', label: 'Direct Fund Transfer (+)', dir: 'CREDIT', type: 'TRANSFER', status: 'COMPLETED', note: 'Direct Fund Transfer' },
    { id: 'MANUAL_DEPOSIT', label: 'Manual Deposit (+)', dir: 'CREDIT', type: 'DEPOSIT', status: 'COMPLETED', note: 'Manual Deposit Credited' },
    { id: 'REFUND_CREDIT', label: 'Refund Credited (+)', dir: 'CREDIT', type: 'REFUND', status: 'COMPLETED', note: 'Refund Credited' },
    { id: 'BONUS_REWARD', label: 'Bonus / Reward (+)', dir: 'CREDIT', type: 'REWARD', status: 'COMPLETED', note: 'Bonus / Reward Credited' },
    { id: 'ADJUST_CREDIT', label: 'Balance Adjustment (+)', dir: 'CREDIT', type: 'ADJUSTMENT', status: 'COMPLETED', note: 'Balance Adjustment' },
    { id: 'ADJUST_DEBIT', label: 'Balance Deduction (-)', dir: 'DEBIT', type: 'ADJUSTMENT', status: 'COMPLETED', note: 'Balance Deduction' },
    { id: 'PAYOUT_DEBIT', label: 'Withdrawal / Payout (-)', dir: 'DEBIT', type: 'WITHDRAWAL', status: 'COMPLETED', note: 'Manual Payout Debit' },
    { id: 'FAILED_DEPOSIT', label: 'Failed Deposit (Log)', dir: 'CREDIT', type: 'DEPOSIT', status: 'FAILED', note: 'Failed Deposit' },
    { id: 'FAILED_TXN', label: 'Failed Transaction (Log)', dir: 'CREDIT', type: 'TRANSFER', status: 'FAILED', note: 'Failed Transaction' },
    { id: 'FAILED_REFUND', label: 'Failed Refund (Log)', dir: 'CREDIT', type: 'REFUND', status: 'FAILED', note: 'Failed Refund' },
  ];

  const applyFundPreset = (presetId) => {
    setAdjustPreset(presetId);
    const p = FUND_REASON_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setAdjustDirection(p.dir);
    setAdjustType(p.type);
    setAdjustStatus(p.status);
    setAdjustNote(p.note);
  };
  const [editInr, setEditInr] = useState('');
  const [editUsdt, setEditUsdt] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editReferralCode, setEditReferralCode] = useState('');
  const [fundLockTarget, setFundLockTarget] = useState(null);
  const [lockMode, setLockMode] = useState('NORMAL'); // 'NORMAL' | 'QR_UNLOCK'
  const [unlockAmount, setUnlockAmount] = useState('500');
  const [unlockUpiId, setUnlockUpiId] = useState('');
  const [unlockReceiverName, setUnlockReceiverName] = useState('The FamPay');
  const [unlockNote, setUnlockNote] = useState('Pay the verification amount and upload payment screenshot + UTR to unlock your funds.');
  const [savingFundLock, setSavingFundLock] = useState(false);

  const handleFundLockButtonClick = (u) => {
    if (u.fundLocked) {
      adminToggleFundLock(u.id, true);
      return;
    }
    setFundLockTarget(u);
    setLockMode('NORMAL');
    setUnlockAmount('500');
    setUnlockUpiId('');
    setUnlockReceiverName('The FamPay');
    setUnlockNote('Pay the verification amount and upload payment screenshot + UTR to unlock your funds.');
  };

  const handleConfirmFundLock = async (e) => {
    e.preventDefault();
    if (!fundLockTarget) return;
    if (lockMode === 'QR_UNLOCK') {
      if (!unlockAmount || Number(unlockAmount) <= 0) {
        showToast('Enter a valid unlock amount (₹)', 'error');
        return;
      }
      if (!unlockUpiId.trim()) {
        showToast('Enter UPI ID for unlock payment QR', 'error');
        return;
      }
    }
    setSavingFundLock(true);
    try {
      const unlockReq = lockMode === 'QR_UNLOCK'
        ? {
            enabled: true,
            amount: Number(unlockAmount),
            upiId: unlockUpiId.trim(),
            receiverName: unlockReceiverName.trim() || 'The FamPay',
            note: unlockNote.trim(),
          }
        : null;
      const ok = await adminToggleFundLock(fundLockTarget.id, false, unlockReq);
      if (ok) setFundLockTarget(null);
    } finally {
      setSavingFundLock(false);
    }
  };
  const [editReferredBy, setEditReferredBy] = useState('');
  const [editReferralEarnings, setEditReferralEarnings] = useState('');
  const [giftAmount, setGiftAmount] = useState('500');
  const [giftNote, setGiftNote] = useState('Special Surprise Gift 🎁');

  // Pending Hold Modal State
  const [holdUser, setHoldUser] = useState(null);
  const [holdAction, setHoldAction] = useState('HOLD');
  const [holdAmount, setHoldAmount] = useState('500');
  const [holdReason, setHoldReason] = useState('Payment verification hold');
  const [savingHold, setSavingHold] = useState(false);

  // PIN Change / Reset Modal State
  const [pinModalUser, setPinModalUser] = useState(null);
  const [newPinInput, setNewPinInput] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const openPinModal = (u) => {
    setPinModalUser(u);
    setNewPinInput('');
  };

  const handleSetCustomPin = async (e) => {
    e.preventDefault();
    if (!pinModalUser) return;
    if (!/^\d{4}$/.test(newPinInput)) {
      showToast('Enter a valid 4-digit PIN (e.g. 4829)', 'error');
      return;
    }
    setSavingPin(true);
    try {
      const ok = await adminResetPin(pinModalUser.id, newPinInput);
      if (ok) setPinModalUser(null);
    } finally {
      setSavingPin(false);
    }
  };

  const handleUnlockClearPin = async () => {
    if (!pinModalUser) return;
    setSavingPin(true);
    try {
      const ok = await adminResetPin(pinModalUser.id, '');
      if (ok) setPinModalUser(null);
    } finally {
      setSavingPin(false);
    }
  };

  const [resettingCancelId, setResettingCancelId] = useState('');
  const handleResetCancelLimit = async (u) => {
    if (!u?.id || resettingCancelId) return;
    setResettingCancelId(u.id);
    try {
      const res = await apiService.adminResetCancelLimit(u.id);
      if (res?.success) {
        showToast(res.message || 'Deposit cancel limit reset to 0/3!', 'success');
        await loadAdminData();
      } else {
        showToast(res?.message || 'Failed to reset cancel limit', 'error');
      }
    } catch {
      showToast('Failed to reset cancel limit', 'error');
    } finally {
      setResettingCancelId('');
    }
  };

  // Referral Team Modal State
  const [teamData, setTeamData] = useState(null); // { user, team: { l1, l2, l3 } }
  const [loadingTeam, setLoadingTeam] = useState(false);

  const handleOpenTeamModal = async (u) => {
    setLoadingTeam(true);
    setTeamData({ user: u, team: { l1: [], l2: [], l3: [] } });
    const res = await apiService.adminGetUserTeam(u.id);
    setLoadingTeam(false);
    if (res?.success) {
      setTeamData({ user: res.user || u, team: res.team || { l1: [], l2: [], l3: [] } });
    } else {
      showToast(res?.message || 'Could not load user team', 'error');
    }
  };

  const handleSavePendingHold = async (e) => {
    e.preventDefault();
    if (!holdUser || Number(holdAmount) <= 0) return;
    setSavingHold(true);
    try {
      const res = await apiService.adminPendingHold(holdUser.id, holdAction, Number(holdAmount), holdReason);
      if (res?.success) {
        showToast(res.message || 'Pending hold updated!', 'success');
        setHoldUser(null);
        await loadAdminData();
      } else {
        showToast(res?.message || 'Failed to update pending hold', 'error');
      }
    } finally {
      setSavingHold(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const regularUsers = allUsers.filter(u => !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(u.role));
  const totalWalletInr = regularUsers.reduce((s, u) => s + (Number(u.inrBalance) || 0), 0);
  const totalPendingInr = regularUsers.reduce((s, u) => s + (Number(u.pendingBalance) || 0), 0);
  const totalWalletUsdt = regularUsers.reduce((s, u) => s + (Number(u.usdtBalance) || 0), 0);

  const filtered = regularUsers.filter(u => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = 
      u.fullName?.toLowerCase().includes(term) ||
      getUserDisplayId(u).includes(term) ||
      u.uid?.toLowerCase().includes(term) ||
      u.email?.toLowerCase().includes(term) ||
      u.mobile?.includes(term) ||
      u.referralCode?.toLowerCase().includes(term) ||
      u.referredBy?.toLowerCase().includes(term);

    if (!matchesSearch) return false;

    if (statusFilter === 'ACTIVE') return u.status === 'active' && !u.accountPaused;
    if (statusFilter === 'PAUSED') return u.accountPaused;
    if (statusFilter === 'BLOCKED') return u.status === 'blocked';
    if (statusFilter === 'LOCKED') return u.fundLocked || u.pinLocked;

    return true;
  });

  const openBalanceModal = (u, defaultTab = 'GIFT') => {
    setEditingUser(u);
    setModalTab(defaultTab);
    setEditInr(u.inrBalance || 0);
    setEditUsdt(u.usdtBalance || 0);
    setEditFullName(u.fullName || '');
    setEditReferralCode(u.referralCode || '');
    setEditReferredBy(u.referredBy || '');
    setEditReferralEarnings(u.referralEarnings || 0);
    setGiftAmount('500');
    setGiftNote('Special Surprise Gift 🎁');
  };

  const handleSaveBalance = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    const success = await adminAdjustBalance(editingUser.id, {
      inrBalance: Number(editInr),
      usdtBalance: Number(editUsdt),
      fullName: editFullName.trim() || undefined,
      referralCode: editReferralCode.trim().toUpperCase() || undefined,
      referredBy: editReferredBy.trim().toUpperCase(),
      referralEarnings: Number(editReferralEarnings || 0),
      giftNote: giftNote.trim() || undefined
    });
    if (success) {
      setEditingUser(null);
    }
  };

  const handleCreditGift = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    const numGift = Number(giftAmount);
    if (!numGift || numGift <= 0) {
      showToast('Please enter a valid gift amount', 'error');
      return;
    }
    const success = await adminAdjustBalance(editingUser.id, {
      isGift: true,
      giftAmount: numGift,
      giftNote: giftNote.trim() || undefined
    });
    if (success) {
      setEditingUser(null);
    }
  };

  const handleFundAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!editingUser || savingAdjust) return;
    const numAmt = Number(adjustAmount);
    if (!numAmt || numAmt <= 0) {
      showToast('Please enter a valid positive amount', 'error');
      return;
    }
    setSavingAdjust(true);
    try {
      const ok = await adminFundAdjust(editingUser.id, {
        direction: adjustDirection,
        currency: adjustCurrency,
        amount: numAmt,
        txType: adjustType,
        txStatus: adjustStatus,
        note: adjustNote.trim(),
      });
      if (ok) {
        setAdjustNote('');
        setEditingUser(null);
      }
    } finally {
      setSavingAdjust(false);
    }
  };

  const cardStyle = isDark
    ? 'bg-[#111C44] border-slate-800 shadow-md text-white'
    : 'bg-white border-slate-200/90 shadow-xs text-slate-800';

  return (
    <div className="space-y-6">
      <AdminTabBar group="users" />
      
      {/* Page Header & Search */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-500" />
            <span>User Accounts & Permissions</span>
          </h2>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Live control over balances, trading status, fund lock & security PIN
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <input
            type="text"
            placeholder="Search UID, Name, Email, Phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full rounded-xl pl-9 pr-4 py-2.5 text-xs font-semibold border transition-all ${
              isDark 
                ? 'bg-slate-800/80 border-slate-700 text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500' 
                : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-blue-500 shadow-xs'
            }`}
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
        </div>
      </div>

      {/* User Portfolio KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Registered Members</span>
          <span className="text-lg font-black tabular-nums mt-0.5 block">{regularUsers.length}</span>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Total Wallet INR</span>
          <span className="text-lg font-black text-emerald-500 tabular-nums mt-0.5 block">₹{totalWalletInr.toLocaleString('en-IN')}</span>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Total Pending Hold</span>
          <span className="text-lg font-black text-amber-500 tabular-nums mt-0.5 block">₹{totalPendingInr.toLocaleString('en-IN')}</span>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Total Wallet USDT</span>
          <span className="text-lg font-black text-blue-500 tabular-nums mt-0.5 block">${totalWalletUsdt.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Filter Tabs (Horizontal Scrollable on Mobile) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 text-xs font-bold">
        {[
          { key: 'ALL', label: `All Users (${regularUsers.length})` },
          { key: 'ACTIVE', label: `Active (${regularUsers.filter(u => u.status === 'active' && !u.accountPaused).length})` },
          { key: 'PAUSED', label: `Paused (${regularUsers.filter(u => u.accountPaused).length})` },
          { key: 'BLOCKED', label: `Blocked (${regularUsers.filter(u => u.status === 'blocked').length})` },
          { key: 'LOCKED', label: `Locked (${regularUsers.filter(u => u.fundLocked || u.pinLocked).length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-xl border whitespace-nowrap transition-all active:scale-95 ${
              statusFilter === tab.key
                ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-600/20 font-extrabold'
                : isDark 
                ? 'bg-slate-800/40 border-slate-700 text-slate-300 hover:bg-slate-800' 
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 shadow-2xs'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Mobile Card-Based User List (App Feel) */}
      <div className="sm:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className={`p-8 text-center rounded-2xl border text-xs text-slate-400 ${cardStyle}`}>
            No users found matching your search.
          </div>
        ) : (
          filtered.map((u) => (
            <div key={u.id} className={`p-4 rounded-2xl border space-y-3 ${cardStyle}`}>
              {/* Header: User Info & Balance */}
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => { setInspectedUser(u); setHistoryFilter('ALL'); }}
                  className="flex items-center gap-2.5 min-w-0 text-left group"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 font-black text-sm flex items-center justify-center shrink-0 group-hover:bg-blue-500/20 transition-colors">
                    {(u.fullName || 'U').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <span className="font-black text-sm block truncate group-hover:text-blue-500 transition-colors">{u.fullName}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-blue-500 font-mono font-bold">UID: {u.uid || u.id}</span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => copyAdminText(e, u.uid || u.id, 'UID')}
                        onKeyDown={(e) => e.key === 'Enter' && copyAdminText(e, u.uid || u.id, 'UID')}
                        aria-label="Copy UID"
                        className="p-0.5 rounded hover:bg-blue-500/20 text-blue-400 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </span>
                    </div>
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-[10px] text-slate-400 block truncate">{u.email}</span>
                      {u.email && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => copyAdminText(e, u.email, 'Email')}
                          onKeyDown={(e) => e.key === 'Enter' && copyAdminText(e, u.email, 'Email')}
                          aria-label="Copy Email"
                          className="p-0.5 rounded hover:bg-slate-500/20 text-slate-400 shrink-0 cursor-pointer"
                        >
                          <Copy className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="text-right shrink-0">
                  <span className="text-sm font-black text-emerald-500 block">
                    ₹{Number(u.inrBalance || 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    ${u.usdtBalance || 0} USDT
                  </span>
                </div>
              </div>

              {/* Referral & Network Strip */}
              <div className={`p-2.5 rounded-xl border text-[11px] grid grid-cols-3 gap-2 text-center ${
                isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-purple-50/70 border-purple-100'
              }`}>
                <div>
                  <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider">Ref Code</span>
                  <span className="font-mono font-black text-purple-600 dark:text-purple-400 text-xs">
                    {u.referralCode || 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider">Invited By</span>
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-300 text-xs truncate block">
                    {u.referredBy || 'Direct'}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider">Team / Earned</span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400 text-xs">
                    {u.referralCount || 0} (₹{Number(u.referralEarnings || 0).toLocaleString('en-IN')})
                  </span>
                </div>
              </div>

              {/* Wallet Actions Bar */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openBalanceModal(u, 'GIFT')}
                  className="flex-1 py-1.5 px-3 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-xs"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>Send Gift ₹</span>
                </button>
                <button
                  type="button"
                  onClick={() => openBalanceModal(u, 'DIRECT')}
                  className={`flex-1 py-1.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                    isDark ? 'border-slate-700 bg-slate-800/80 text-blue-400 hover:bg-slate-800' : 'border-slate-200 bg-slate-100 text-blue-600 hover:bg-slate-200'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Balance</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setHoldUser(u);
                    setHoldAction('HOLD');
                    setHoldAmount('500');
                  }}
                  className={`flex-1 py-1.5 px-3 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                    isDark ? 'border-amber-500/30 bg-amber-500/10 text-amber-400' : 'border-amber-200 bg-amber-50 text-amber-700'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>Pending Hold</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTeamModal(u)}
                  className={`flex-1 py-1.5 px-3 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                    isDark ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-400' : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                  }`}
                >
                  <Users className="w-3 h-3" />
                  <span>View Team</span>
                </button>
              </div>

              {/* Status Badges Grid */}
              <div className="grid grid-cols-2 gap-2 text-[10px] font-bold">
                {/* Account Status */}
                <button
                  type="button"
                  onClick={() => adminUpdateUserStatus(u.id, u.status === 'blocked' ? 'active' : 'blocked')}
                  className={`py-2 px-2.5 rounded-xl border flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                    u.status === 'blocked'
                      ? 'bg-rose-500/10 text-rose-500 border-rose-500/30 font-black'
                      : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                  }`}
                >
                  {u.status === 'blocked' ? <Ban className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                  <span>{u.status === 'blocked' ? 'BLOCKED' : 'ACTIVE'}</span>
                </button>

                {/* Account Pause */}
                <button
                  type="button"
                  onClick={() => adminToggleAccountPaused(u.id, u.accountPaused ?? false)}
                  className={`py-2 px-2.5 rounded-xl border flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                    u.accountPaused
                      ? 'bg-amber-500/10 text-amber-500 border-amber-500/30 font-black'
                      : isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {u.accountPaused ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 text-emerald-500" />}
                  <span>{u.accountPaused ? 'Account Paused' : 'Account Normal'}</span>
                </button>

                {/* Sell Permission */}
                <button
                  type="button"
                  onClick={() => adminToggleSellAllowed(u.id, u.sellAllowed ?? true)}
                  className={`py-2 px-2.5 rounded-xl border flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                    u.sellAllowed !== false
                      ? 'bg-purple-500/10 text-purple-500 border-purple-500/30'
                      : 'bg-amber-500/10 text-amber-500 border-amber-500/30 font-black'
                  }`}
                >
                  <ShoppingCart className="w-3 h-3" />
                  <span>Sell: {u.sellAllowed !== false ? 'ALLOWED' : 'PAUSED'}</span>
                </button>

                {/* Fund Lock */}
                <button
                  type="button"
                  onClick={() => handleFundLockButtonClick(u)}
                  className={`py-2 px-2.5 rounded-xl border flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                    u.fundLocked 
                      ? 'bg-rose-500/10 text-rose-500 border-rose-500/30 font-black' 
                      : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                  }`}
                >
                  {u.fundLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>Funds: {u.fundLocked ? 'LOCKED' : 'UNLOCKED'}</span>
                </button>
              </div>

              {/* PIN Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                <div className="flex items-center gap-1.5 font-mono text-slate-400">
                  <KeyRound className="w-3.5 h-3.5 text-blue-500" />
                  <span>PIN: <strong className={u.pinLocked ? 'text-rose-500' : u.hasPin ? 'text-emerald-500' : 'text-amber-500'}>
                    {u.pinLocked ? 'LOCKED' : u.hasPin ? 'Configured' : 'Not Set'}
                  </strong></span>
                </div>

                <button
                  type="button"
                  onClick={() => openPinModal(u)}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-black px-3 py-1.5 rounded-xl text-[10px] flex items-center gap-1.5 shadow-xs active:scale-95 transition-all"
                >
                  <KeyRound className="w-3 h-3" />
                  <span>Change / Reset</span>
                </button>
              </div>

              {/* Deposit Cancel Limit Reset */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                <span className="font-mono text-slate-400">
                  Cancel Limit:{' '}
                  <strong className={Number(u.depositCancelUsed || 0) >= 3 ? 'text-rose-500' : 'text-emerald-500'}>
                    {Number(u.depositCancelUsed || 0)}/{Number(u.depositCancelMax || 3)}
                  </strong>
                </span>
                <button
                  type="button"
                  disabled={resettingCancelId === u.id}
                  onClick={() => handleResetCancelLimit(u)}
                  className="bg-amber-500/15 hover:bg-amber-500/25 text-amber-500 border border-amber-500/30 font-black px-3 py-1.5 rounded-xl text-[10px] flex items-center gap-1 active:scale-95 transition-all disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${resettingCancelId === u.id ? 'animate-spin' : ''}`} />
                  <span>Reset Cancel</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className={`hidden sm:block overflow-x-auto rounded-2xl border ${cardStyle}`}>
        <table className="w-full text-left text-xs">
          <thead className={`border-b text-[10px] font-black uppercase tracking-wider whitespace-nowrap ${
            isDark ? 'bg-slate-900/60 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
          }`}>
            <tr>
              <th className="py-3 px-2 xl:px-3">User Details</th>
              <th className="py-3 px-2 xl:px-3">Referral</th>
              <th className="py-3 px-2 xl:px-3">Balances</th>
              <th className="py-3 px-2 xl:px-3">Status</th>
              <th className="py-3 px-2 xl:px-3">Permissions</th>
              <th className="py-3 px-2 xl:px-3">Fund Lock</th>
              <th className="py-3 px-2 xl:px-3 text-right">PIN & Reset</th>
            </tr>
          </thead>
          <tbody className={`divide-y font-medium ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400 text-xs">
                  No users found matching your search.
                </td>
              </tr>
            ) : (
              filtered.map((u) => (
                <tr key={u.id} className={`transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/80'}`}>
                  
                  {/* User Details */}
                  <td className="py-3 px-2 xl:px-3">
                    <button
                      type="button"
                      onClick={() => { setInspectedUser(u); setHistoryFilter('ALL'); }}
                      className="flex items-center gap-2 text-left group w-full"
                    >
                      <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 font-black text-xs flex items-center justify-center shrink-0 group-hover:bg-blue-500/20 transition-colors">
                        {(u.fullName || 'U').slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 max-w-[140px] xl:max-w-[170px]">
                        <span className={`font-black block truncate text-xs group-hover:text-blue-500 transition-colors ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          {u.fullName}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-blue-500 font-mono font-bold whitespace-nowrap">
                            UID: {u.uid || u.id}
                          </span>
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => copyAdminText(e, u.uid || u.id, 'UID')}
                            onKeyDown={(e) => e.key === 'Enter' && copyAdminText(e, u.uid || u.id, 'UID')}
                            aria-label="Copy UID"
                            className="p-0.5 rounded hover:bg-blue-500/20 text-blue-400 shrink-0 cursor-pointer"
                          >
                            <Copy className="w-2.5 h-2.5" />
                          </span>
                        </div>
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[10px] text-slate-400 truncate block">
                            {u.email}
                          </span>
                          {u.email && (
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => copyAdminText(e, u.email, 'Email')}
                              onKeyDown={(e) => e.key === 'Enter' && copyAdminText(e, u.email, 'Email')}
                              aria-label="Copy Email"
                              className="p-0.5 rounded hover:bg-slate-500/20 text-slate-400 shrink-0 cursor-pointer"
                            >
                              <Copy className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </td>

                  {/* Referral & Team Network */}
                  <td className="py-3 px-2 xl:px-3 whitespace-nowrap">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Code:</span>
                        <span className="text-[11px] font-mono font-black text-purple-600 dark:text-purple-400">
                          {u.referralCode || 'N/A'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">By:</span>
                        <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300">
                          {u.referredBy || 'Direct'}
                        </span>
                      </div>
                      <div className="text-[10px] font-black text-emerald-500">
                        {u.referralCount || 0} downline • ₹{Number(u.referralEarnings || 0).toLocaleString('en-IN')}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenTeamModal(u)}
                        className="mt-1 px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-500 text-[10px] font-black inline-flex items-center gap-1 hover:bg-indigo-500/25 active:scale-95"
                      >
                        <Users className="w-3 h-3" />
                        <span>View Team</span>
                      </button>
                    </div>
                  </td>

                  {/* Wallet Balances */}
                  <td className="py-3 px-2 xl:px-3 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div>
                        <span className="font-black text-emerald-500 block text-xs">
                          ₹{Number(u.inrBalance || 0).toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold block">
                          ${u.usdtBalance || 0} USDT
                        </span>
                        {Number(u.pendingBalance || 0) > 0 && (
                          <span className="text-[10px] text-amber-500 font-black block">
                            ₹{Number(u.pendingBalance).toLocaleString('en-IN')} Pending
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openBalanceModal(u, 'GIFT')}
                          className="px-2 py-1 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 text-[10px] font-black flex items-center gap-1 transition-all active:scale-95 shadow-xs"
                          title="Add Gift / Reward Funds"
                        >
                          <Gift className="w-3 h-3" />
                          <span>Gift</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setHoldUser(u);
                            setHoldAction('HOLD');
                            setHoldAmount('500');
                          }}
                          className="p-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 transition-all active:scale-95"
                          title="Put/Release Pending Hold (₹500 / ₹200)"
                        >
                          <Clock className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openBalanceModal(u, 'DIRECT')}
                          className={`p-1.5 rounded-xl border text-blue-500 transition-colors active:scale-95 ${
                            isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'
                          }`}
                          title="Adjust Direct Balances"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </td>

                  {/* Account Status (Active / Paused / Blocked) */}
                  <td className="py-3.5 px-4">
                    <div className="flex flex-col gap-1 items-start">
                      <button
                        type="button"
                        onClick={() => adminUpdateUserStatus(u.id, u.status === 'blocked' ? 'active' : 'blocked')}
                        className={`text-[10px] font-black px-2.5 py-1 rounded-xl border flex items-center gap-1 transition-all active:scale-95 ${
                          u.status === 'blocked'
                            ? 'bg-rose-500/10 text-rose-500 border-rose-500/30'
                            : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                        }`}
                      >
                        {u.status === 'blocked' ? <Ban className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                        <span>{u.status === 'blocked' ? 'BLOCKED' : 'ACTIVE'}</span>
                      </button>

                      {/* Account Pause Toggle */}
                      <button
                        type="button"
                        onClick={() => adminToggleAccountPaused(u.id, u.accountPaused ?? false)}
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 transition-all active:scale-95 ${
                          u.accountPaused 
                            ? 'bg-amber-500/10 text-amber-500 border border-amber-500/30' 
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {u.accountPaused ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5 text-emerald-500" />}
                        <span>{u.accountPaused ? 'Paused' : 'Normal'}</span>
                      </button>
                    </div>
                  </td>

                  {/* Trading Permissions (Sell & Deposit) */}
                  <td className="py-3 px-2 xl:px-3 whitespace-nowrap">
                    <div className="flex flex-col gap-1.5 items-start">
                      <button
                        type="button"
                        onClick={() => adminToggleSellAllowed(u.id, u.sellAllowed ?? true)}
                        className={`text-[10px] font-black px-2.5 py-0.5 rounded-lg border flex items-center gap-1 whitespace-nowrap transition-all active:scale-95 ${
                          u.sellAllowed !== false
                            ? 'bg-purple-500/10 text-purple-500 border-purple-500/30'
                            : 'bg-amber-500/10 text-amber-500 border-amber-500/30'
                        }`}
                      >
                        <ShoppingCart className="w-3 h-3 shrink-0" />
                        <span>Sell: {u.sellAllowed !== false ? 'ALLOWED' : 'PAUSED'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => adminToggleDepositAllowed(u.id, u.depositAllowed ?? true)}
                        className={`text-[10px] font-black px-2.5 py-0.5 rounded-lg border flex items-center gap-1 whitespace-nowrap transition-all active:scale-95 ${
                          u.depositAllowed !== false
                            ? 'bg-sky-500/10 text-sky-500 border-sky-500/30'
                            : 'bg-amber-500/10 text-amber-500 border-amber-500/30'
                        }`}
                      >
                        <ArrowDownLeft className="w-3 h-3 shrink-0" />
                        <span>Deposit: {u.depositAllowed !== false ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>
                  </td>

                  {/* Fund Security (Lock/Unlock) */}
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleFundLockButtonClick(u)}
                      className={`text-[10px] font-black px-2.5 py-1 rounded-xl border transition-all flex items-center gap-1.5 active:scale-95 ${
                        u.fundLocked 
                          ? 'bg-rose-500/10 text-rose-500 border-rose-500/30 shadow-xs' 
                          : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                      }`}
                    >
                      {u.fundLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      <span>{u.fundLocked ? 'LOCKED' : 'UNLOCKED'}</span>
                    </button>
                  </td>

                  {/* Security PIN + 1-Click Reset */}
                  <td className="py-3 px-2 xl:px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {u.pinLocked ? (
                        <span className="text-[10px] font-black text-rose-500 bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 rounded-lg inline-flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" />
                          <span>LOCKED</span>
                        </span>
                      ) : (
                        <span className={`text-[11px] font-mono font-bold inline-flex items-center gap-1 ${u.hasPin ? 'text-emerald-500' : 'text-amber-500'}`}>
                          <KeyRound className="w-3 h-3 text-blue-500" />
                          <span>{u.hasPin ? 'Configured' : 'Not Set'}</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => openPinModal(u)}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-[10px] px-2.5 py-1 rounded-lg shadow-xs transition-all inline-flex items-center gap-1 active:scale-95"
                        title="Change user's 4-digit PIN or unlock & clear"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Change / Reset</span>
                      </button>

                      <button
                        type="button"
                        disabled={resettingCancelId === u.id}
                        onClick={() => handleResetCancelLimit(u)}
                        className="bg-amber-500/15 hover:bg-amber-500/25 text-amber-500 border border-amber-500/30 font-extrabold text-[10px] px-2.5 py-1 rounded-lg transition-all inline-flex items-center gap-1 active:scale-95 disabled:opacity-50"
                        title="Reset daily deposit order cancel limit (3/day)"
                      >
                        <RefreshCw className={`w-3 h-3 ${resettingCancelId === u.id ? 'animate-spin' : ''}`} />
                        <span>Cancel {Number(u.depositCancelUsed || 0)}/{Number(u.depositCancelMax || 3)}</span>
                      </button>
                    </div>
                  </td>

                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Change / Reset Security PIN */}
      {pinModalUser && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div
            className={`w-full max-w-sm rounded-3xl p-5 sm:p-6 shadow-2xl border space-y-4 my-auto transition-all ${
              isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black">Manage Security PIN</h3>
                  <p className="text-[11px] text-slate-400">
                    {pinModalUser.fullName} ({pinModalUser.uid || pinModalUser.id})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPinModalUser(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs flex items-center justify-between px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/70">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">Current Status:</span>
              <span className={`font-black ${pinModalUser.pinLocked ? 'text-rose-500' : pinModalUser.hasPin ? 'text-emerald-500' : 'text-amber-500'}`}>
                {pinModalUser.pinLocked ? 'LOCKED (3 Wrong Attempts)' : pinModalUser.hasPin ? 'Configured' : 'Not Set'}
              </span>
            </div>

            <form onSubmit={handleSetCustomPin} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Set New 4-Digit PIN (Give to User)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Enter 4-digit PIN (e.g. 4829)"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-center font-mono text-lg font-black tracking-[0.4em] outline-none ${
                    isDark
                      ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-500'
                  }`}
                />
              </div>

              <button
                type="submit"
                disabled={savingPin || newPinInput.length !== 4}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-black text-xs transition-all active:scale-95"
              >
                {savingPin ? 'Saving PIN...' : 'Change & Assign New PIN'}
              </button>
            </form>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={savingPin}
                onClick={handleUnlockClearPin}
                className={`w-full py-2.5 rounded-xl font-bold text-xs border transition-all active:scale-95 flex items-center justify-center gap-1.5 ${
                  isDark
                    ? 'border-slate-700 hover:bg-slate-800 text-slate-300'
                    : 'border-slate-200 hover:bg-slate-100 text-slate-700'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Unlock & Clear PIN (Let User Set)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Gift Funds & Balance Control */}
      {editingUser && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div 
            className={`w-full max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl border space-y-4 my-auto transition-all ${
              isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <Gift className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black">Wallet & Gift Funds Manager</h3>
                  <p className="text-[10px] text-slate-400">Credit rewards or adjust live wallet balances</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* User Info Strip */}
            <div className={`p-3 rounded-2xl border flex items-center justify-between ${
              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="min-w-0">
                <span className="font-black text-xs block truncate">{editingUser.fullName}</span>
                <span className="text-[10px] text-blue-500 font-mono font-bold block">{editingUser.uid} • {editingUser.email}</span>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] text-slate-400 block font-semibold">Current Balance</span>
                <span className="text-xs font-black text-emerald-500">
                  ₹{Number(editingUser.inrBalance || 0).toLocaleString('en-IN')}
                </span>
                <span className="text-[10px] text-slate-400 block font-bold">
                  ${editingUser.usdtBalance || 0} USDT
                </span>
              </div>
            </div>

            {/* Mode Switch Tabs */}
            <div className={`grid grid-cols-3 p-1 rounded-xl border text-[11px] font-black gap-1 ${
              isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-100 border-slate-200'
            }`}>
              <button
                type="button"
                onClick={() => setModalTab('ADJUST')}
                className={`py-2 px-1.5 rounded-lg transition-all flex items-center justify-center gap-1 active:scale-95 ${
                  modalTab === 'ADJUST'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 font-black'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Transfer / Adjust</span>
              </button>
              <button
                type="button"
                onClick={() => setModalTab('GIFT')}
                className={`py-2 px-1.5 rounded-lg transition-all flex items-center justify-center gap-1 active:scale-95 ${
                  modalTab === 'GIFT'
                    ? 'bg-amber-500 text-white shadow-md shadow-amber-500/20 font-black'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Gift className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Gift / Bonus</span>
              </button>
              <button
                type="button"
                onClick={() => setModalTab('DIRECT')}
                className={`py-2 px-1.5 rounded-lg transition-all flex items-center justify-center gap-1 active:scale-95 ${
                  modalTab === 'DIRECT'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-black'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Direct Edit</span>
              </button>
            </div>

            {/* TAB 0: FUND TRANSFER / ADJUSTMENT */}
            {modalTab === 'ADJUST' && (
              <form onSubmit={handleFundAdjustSubmit} className="space-y-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    Quick Reason / Action Preset (1-Click)
                  </label>
                  <select
                    value={adjustPreset}
                    onChange={(e) => applyFundPreset(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-black outline-none ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    {FUND_REASON_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setAdjustDirection('CREDIT')}
                    className={`py-2 rounded-xl border font-black transition-all ${
                      adjustDirection === 'CREDIT'
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                        : isDark ? 'bg-slate-900 border-slate-700 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    + Credit (Add Funds)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustDirection('DEBIT')}
                    className={`py-2 rounded-xl border font-black transition-all ${
                      adjustDirection === 'DEBIT'
                        ? 'bg-rose-500/15 border-rose-500 text-rose-400'
                        : isDark ? 'bg-slate-900 border-slate-700 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    - Debit (Deduct Funds)
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-1">Currency</label>
                    <select
                      value={adjustCurrency}
                      onChange={(e) => setAdjustCurrency(e.target.value)}
                      className={`w-full px-2.5 py-2 rounded-xl border font-bold outline-none ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USDT">USDT ($)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-1">User Sees Type</label>
                    <select
                      value={adjustType}
                      onChange={(e) => setAdjustType(e.target.value)}
                      className={`w-full px-2.5 py-2 rounded-xl border font-bold outline-none ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      <option value="TRANSFER">Transfer</option>
                      <option value="DEPOSIT">Deposit</option>
                      <option value="REFUND">Refund</option>
                      <option value="ADJUSTMENT">Adjustment</option>
                      <option value="REWARD">Bonus / Reward</option>
                      <option value="WITHDRAWAL">Withdrawal</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-1">Tx Status</label>
                    <select
                      value={adjustStatus}
                      onChange={(e) => setAdjustStatus(e.target.value)}
                      className={`w-full px-2.5 py-2 rounded-xl border font-bold outline-none ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      <option value="COMPLETED">Success</option>
                      <option value="FAILED">Failed</option>
                      <option value="PENDING">Pending</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-extrabold block mb-1">
                    Amount ({adjustCurrency === 'USDT' ? '$' : '₹'})
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={adjustAmount}
                    onChange={(e) => setAdjustAmount(e.target.value)}
                    placeholder="Enter amount..."
                    className={`w-full px-3 py-2.5 rounded-xl border text-sm font-black outline-none ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="text-[11px] font-extrabold block mb-1">
                    Note / Reason for User (Optional)
                  </label>
                  <input
                    type="text"
                    value={adjustNote}
                    onChange={(e) => setAdjustNote(e.target.value)}
                    placeholder="e.g. Direct bank transfer / Balance adjustment"
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold outline-none ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div className={`p-2.5 rounded-xl border text-[10.5px] space-y-1 ${
                  isDark ? 'bg-slate-900/70 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}>
                  <div className="flex justify-between font-black">
                    <span>Balance After Action:</span>
                    <span className={adjustStatus === 'COMPLETED' ? 'text-emerald-500' : 'text-amber-500'}>
                      {adjustStatus !== 'COMPLETED'
                        ? 'Unchanged (Logs status only)'
                        : adjustCurrency === 'USDT'
                        ? `$${Math.max(0, Number(editingUser.usdtBalance || 0) + (adjustDirection === 'DEBIT' ? -1 : 1) * Number(adjustAmount || 0)).toFixed(2)} USDT`
                        : `₹${Math.max(0, Number(editingUser.inrBalance || 0) + (adjustDirection === 'DEBIT' ? -1 : 1) * Number(adjustAmount || 0)).toLocaleString('en-IN')}`}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    User sees: <strong>{adjustType}</strong> • <strong>{adjustDirection === 'DEBIT' ? '-' : '+'}{adjustCurrency === 'USDT' ? `$${adjustAmount || 0}` : `₹${adjustAmount || 0}`}</strong> • <strong>{adjustStatus === 'COMPLETED' ? 'Success' : adjustStatus}</strong>
                  </p>
                  <div className="pt-1 border-t border-slate-500/20 text-[10px]">
                    <span className="text-slate-400 block">Notification sent to user:</span>
                    <span className="font-bold text-blue-400 block">
                      {({
                        TRANSFER: adjustDirection === 'DEBIT' ? 'Fund Transfer (Debit)' : 'Fund Transfer',
                        DEPOSIT: 'Deposit',
                        REFUND: 'Refund',
                        ADJUSTMENT: adjustDirection === 'DEBIT' ? 'Fund Adjustment (Debit)' : 'Fund Adjustment',
                        REWARD: 'Bonus / Reward',
                        WITHDRAWAL: 'Withdrawal',
                      }[adjustType] || adjustType)} • {adjustStatus === 'COMPLETED' ? 'Success' : adjustStatus === 'FAILED' ? 'Failed' : 'Pending'}
                    </span>
                    <span className="opacity-85">
                      {({
                        TRANSFER: adjustDirection === 'DEBIT' ? 'Fund Transfer (Debit)' : 'Fund Transfer',
                        DEPOSIT: 'Deposit',
                        REFUND: 'Refund',
                        ADJUSTMENT: adjustDirection === 'DEBIT' ? 'Fund Adjustment (Debit)' : 'Fund Adjustment',
                        REWARD: 'Bonus / Reward',
                        WITHDRAWAL: 'Withdrawal',
                      }[adjustType] || adjustType)} of {adjustCurrency === 'USDT' ? `$${Number(adjustAmount || 0)} USDT` : `₹${Number(adjustAmount || 0).toLocaleString('en-IN')}`} ({adjustStatus === 'COMPLETED' ? 'Success' : adjustStatus === 'FAILED' ? 'Failed' : 'Pending'}){adjustNote.trim() ? ` — ${adjustNote.trim()}` : ''}.
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingAdjust}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md active:scale-95 transition-all disabled:opacity-50"
                >
                  {savingAdjust ? 'Processing...' : `Confirm ${adjustType} (${adjustDirection})`}
                </button>
              </form>
            )}

            {/* TAB 1: ADD GIFT / BONUS */}
            {modalTab === 'GIFT' && (
              <form onSubmit={handleCreditGift} className="space-y-3.5">
                <div>
                  <label className="text-[11px] font-extrabold block mb-1.5 text-slate-400">
                    Quick Preset Amounts:
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {['100', '250', '500', '1000', '2000', '5000'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setGiftAmount(preset)}
                        className={`py-1.5 rounded-xl border text-xs font-black transition-all active:scale-95 ${
                          giftAmount === preset
                            ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                            : isDark 
                            ? 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800' 
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        +₹{Number(preset).toLocaleString('en-IN')}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-extrabold block mb-1">
                    Amount to Credit (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Enter gift amount..."
                    value={giftAmount}
                    onChange={(e) => setGiftAmount(e.target.value)}
                    className={`w-full px-3 py-2.5 rounded-xl border text-sm font-black focus:ring-2 focus:ring-amber-500 transition-all ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="text-[11px] font-extrabold block mb-1">
                    Gift Title / Notification Message
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Special Surprise Gift 🎁"
                    value={giftNote}
                    onChange={(e) => setGiftNote(e.target.value)}
                    className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold focus:ring-2 focus:ring-amber-500 transition-all ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                {/* Calculation Summary Box */}
                <div className={`p-3 rounded-2xl border text-xs space-y-1 ${
                  isDark ? 'bg-amber-500/5 border-amber-500/20 text-amber-200/90' : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}>
                  <div className="flex justify-between font-black">
                    <span>New Balance after Gift:</span>
                    <span className="text-emerald-500">
                      ₹{(Number(editingUser.inrBalance || 0) + Number(giftAmount || 0)).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    ⚡ Auto-records a <strong>REWARD</strong> transaction and delivers instant <strong>"🎁 Surprise Gift Credited!"</strong> notification to user.
                  </p>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className={`flex-1 py-2.5 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                      isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-2 py-2.5 rounded-xl bg-amber-500 text-white text-xs font-black hover:bg-amber-600 shadow-md shadow-amber-500/25 active:scale-95 transition-all flex items-center justify-center gap-1.5"
                  >
                    <Gift className="w-4 h-4" />
                    <span>Credit ₹{Number(giftAmount || 0).toLocaleString('en-IN')} Gift Now</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: DIRECT BALANCE EDIT */}
            {modalTab === 'DIRECT' && (
              <form onSubmit={handleSaveBalance} className="space-y-3.5">
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="font-extrabold block mb-1">Set INR Balance (₹)</label>
                    <input
                      type="number"
                      value={editInr}
                      onChange={(e) => setEditInr(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl border text-sm font-black focus:ring-2 focus:ring-blue-500 ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="font-extrabold block mb-1">Set USDT Balance ($)</label>
                    <input
                      type="number"
                      value={editUsdt}
                      onChange={(e) => setEditUsdt(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl border text-sm font-black focus:ring-2 focus:ring-blue-500 ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="font-extrabold block mb-1">Full Name</label>
                    <input
                      type="text"
                      value={editFullName}
                      onChange={(e) => setEditFullName(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-bold focus:ring-2 focus:ring-blue-500 ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="font-extrabold block mb-1">Own Referral Code</label>
                      <input
                        type="text"
                        value={editReferralCode}
                        onChange={(e) => setEditReferralCode(e.target.value.toUpperCase())}
                        className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold uppercase focus:ring-2 focus:ring-blue-500 ${
                          isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="font-extrabold block mb-1">Referred By (Upline)</label>
                      <input
                        type="text"
                        placeholder="e.g. FP123456"
                        value={editReferredBy}
                        onChange={(e) => setEditReferredBy(e.target.value.toUpperCase())}
                        className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold uppercase focus:ring-2 focus:ring-blue-500 ${
                          isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-extrabold block mb-1">Referral Earnings (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editReferralEarnings}
                      onChange={(e) => setEditReferralEarnings(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-bold focus:ring-2 focus:ring-blue-500 ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="font-extrabold block mb-1">Admin Note / Reason (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Account Balance Correction"
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl border text-xs focus:ring-2 focus:ring-blue-500 ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className={`flex-1 py-2.5 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                      isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-black hover:bg-blue-700 shadow-md shadow-blue-600/25 active:scale-95 transition-all"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      )}

      {/* Modal: Pending Hold / Release Balance */}
      {holdUser && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setHoldUser(null)}>
          <div className={`w-full max-w-sm rounded-3xl p-5 sm:p-6 shadow-2xl border space-y-4 ${
            isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" />
                <span>Pending Hold — {holdUser.fullName}</span>
              </h3>
              <button type="button" onClick={() => setHoldUser(null)} className="p-1 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-400 flex justify-between">
              <span>Available: <strong className="text-emerald-500">₹{Number(holdUser.inrBalance || 0).toLocaleString('en-IN')}</strong></span>
              <span>Pending Hold: <strong className="text-amber-500">₹{Number(holdUser.pendingBalance || 0).toLocaleString('en-IN')}</strong></span>
            </div>
            <form onSubmit={handleSavePendingHold} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {['HOLD', 'RELEASE'].map(act => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => {
                      setHoldAction(act);
                      if (act === 'RELEASE' && Number(holdUser?.pendingBalance || 0) > 0) {
                        setHoldAmount(String(holdUser.pendingBalance));
                      }
                    }}
                    className={`py-2 rounded-xl text-xs font-black border ${
                      holdAction === act
                        ? act === 'HOLD' ? 'bg-amber-500 text-black border-transparent' : 'bg-emerald-600 text-white border-transparent'
                        : isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {act === 'HOLD' ? 'Put in Pending' : 'Release to Wallet'}
                  </button>
                ))}
              </div>
              <input
                type="number"
                required
                min="1"
                value={holdAmount}
                onChange={(e) => setHoldAmount(e.target.value)}
                placeholder="Amount (e.g. 500 or 200)"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold ${
                  isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
              <input
                type="text"
                value={holdReason}
                onChange={(e) => setHoldReason(e.target.value)}
                placeholder="Reason (e.g. Payment verification)"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
                  isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
              <button
                type="submit"
                disabled={savingHold}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black"
              >
                {savingHold ? 'Updating...' : holdAction === 'HOLD' ? 'Confirm Pending Hold' : 'Release Pending Funds'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: User Referral Team (L1 / L2 / L3) */}
      {teamData && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setTeamData(null)}>
          <div className={`w-full max-w-lg max-h-[85vh] flex flex-col rounded-3xl p-5 sm:p-6 shadow-2xl border space-y-4 ${
            isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-500" />
                  <span>{teamData.user.fullName} — Referral Team</span>
                </h3>
                <p className="text-[11px] text-slate-400 font-mono">
                  Code: {teamData.user.referralCode || 'N/A'} • Earned: ₹{Number(teamData.user.referralEarnings || 0).toLocaleString('en-IN')}
                </p>
              </div>
              <button type="button" onClick={() => setTeamData(null)} className="p-1 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
              {loadingTeam ? (
                <p className="text-center py-6 text-slate-400 animate-pulse">Loading referral downline...</p>
              ) : (
                [
                  { label: 'Level 1 (Direct)', list: teamData.team.l1, color: 'text-emerald-500' },
                  { label: 'Level 2', list: teamData.team.l2, color: 'text-blue-500' },
                  { label: 'Level 3', list: teamData.team.l3, color: 'text-purple-500' }
                ].map(lvl => (
                  <div key={lvl.label} className={`p-3 rounded-2xl border space-y-2 ${
                    isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <p className={`font-black text-[11px] uppercase ${lvl.color}`}>
                      {lvl.label} ({lvl.list.length})
                    </p>
                    {lvl.list.length === 0 ? (
                      <p className="text-[11px] text-slate-400">No members in this level.</p>
                    ) : (
                      lvl.list.map(m => (
                        <div key={m.id} className="flex items-center justify-between py-1 border-t border-slate-500/10">
                          <div>
                            <span className="font-bold block">{m.fullName}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{m.uid} • {m.email}</span>
                          </div>
                          <span className="font-mono font-bold text-emerald-500">₹{Number(m.inrBalance || 0).toLocaleString('en-IN')}</span>
                        </div>
                      ))
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* User Full Profile & History Pop-Up Modal */}
      {inspectedUser && (() => {
        const currentUserObj = allUsers.find(x => x.id === inspectedUser.id) || inspectedUser;
        const userTxs = (transactions || [])
          .filter(tx => tx.userId === currentUserObj.id || (currentUserObj.uid && tx.userUid === currentUserObj.uid))
          .sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));

        const filteredUserTxs = userTxs.filter(tx => {
          const t = String(tx.type || '').toUpperCase();
          if (historyFilter === 'ALL') return true;
          if (historyFilter === 'DEPOSIT') return t.includes('DEPOSIT') || t === 'BUY' || t === 'BUY_ORDER';
          if (historyFilter === 'WITHDRAW') return t.includes('WITHDRAW');
          if (historyFilter === 'SELL') return t.includes('SELL') || t.includes('TRADE');
          if (historyFilter === 'REWARD') return t.includes('SPIN') || t.includes('REWARD') || t.includes('BONUS') || t.includes('REFERRAL') || t.includes('GIFT');
          return true;
        });

        return (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 select-text">
            <div className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
              isDark ? 'bg-[#0F172A] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}>
              {/* Modal Header */}
              <div className={`p-4 sm:p-5 border-b flex items-center justify-between gap-3 shrink-0 ${
                isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-100 bg-slate-50/80'
              }`}>
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-blue-500/15 text-blue-500 font-black text-base flex items-center justify-center shrink-0">
                    {(currentUserObj.fullName || 'U').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-black text-base truncate">{currentUserObj.fullName || 'User'}</h3>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-500 font-mono font-black text-[11px]">
                        <span>UID: {currentUserObj.uid || currentUserObj.id}</span>
                        <button
                          type="button"
                          onClick={(e) => copyAdminText(e, currentUserObj.uid || currentUserObj.id, 'UID')}
                          aria-label="Copy UID"
                          className="p-0.5 rounded hover:bg-blue-500/20 text-blue-400"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </span>
                      <span className={`px-2 py-0.5 rounded-md font-black text-[10px] ${
                        currentUserObj.status === 'blocked'
                          ? 'bg-rose-500/15 text-rose-500'
                          : currentUserObj.accountPaused
                          ? 'bg-amber-500/15 text-amber-500'
                          : 'bg-emerald-500/15 text-emerald-500'
                      }`}>
                        {currentUserObj.status === 'blocked' ? 'BLOCKED' : currentUserObj.accountPaused ? 'PAUSED' : 'ACTIVE'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 min-w-0 flex-wrap">
                      <p className="text-[11px] text-slate-400 truncate">
                        {currentUserObj.email || 'No email'} {currentUserObj.mobile ? `• ${currentUserObj.mobile}` : ''}
                      </p>
                      {currentUserObj.email && (
                        <button
                          type="button"
                          onClick={(e) => copyAdminText(e, currentUserObj.email, 'Email')}
                          aria-label="Copy Email"
                          className="p-0.5 rounded hover:bg-slate-500/20 text-slate-400 shrink-0"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedUser(null)}
                  className={`p-2 rounded-xl border transition-colors ${
                    isDark ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-200 hover:bg-slate-100 text-slate-600'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* Wallet Balances */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className={`p-3 rounded-2xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Available INR</span>
                    <span className="text-base font-black text-emerald-500">₹{Number(currentUserObj.inrBalance || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className={`p-3 rounded-2xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Pending Hold</span>
                    <span className="text-base font-black text-amber-500">₹{Number(currentUserObj.pendingBalance || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className={`p-3 rounded-2xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">USDT Balance</span>
                    <span className="text-base font-black text-blue-500">{Number(currentUserObj.usdtBalance || 0).toFixed(2)} USDT</span>
                  </div>
                  <div className={`p-3 rounded-2xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Ref Earnings</span>
                    <span className="text-base font-black text-purple-500">₹{Number(currentUserObj.referralEarnings || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {/* Full Account Details */}
                <div className={`p-3.5 rounded-2xl border grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs ${
                  isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50/70 border-slate-200'
                }`}>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Payout UPI</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold break-all">{currentUserObj.payoutUpi || 'Not set'}</span>
                      {currentUserObj.payoutUpi && (
                        <button
                          type="button"
                          onClick={(e) => copyAdminText(e, currentUserObj.payoutUpi, 'Payout UPI')}
                          aria-label="Copy Payout UPI"
                          className="p-0.5 rounded hover:bg-slate-500/20 text-slate-400 shrink-0"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Telegram</span>
                    <span className="font-mono font-bold">{currentUserObj.telegramHandle || 'Not set'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Referral Code</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-purple-500">{currentUserObj.referralCode || 'N/A'}</span>
                      {currentUserObj.referralCode && (
                        <button
                          type="button"
                          onClick={(e) => copyAdminText(e, currentUserObj.referralCode, 'Referral Code')}
                          aria-label="Copy Referral Code"
                          className="p-0.5 rounded hover:bg-purple-500/20 text-purple-400 shrink-0"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Invited By</span>
                    <span className="font-mono font-bold">{currentUserObj.referredBy || 'Direct'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Security PIN</span>
                    <span className={`font-bold ${currentUserObj.pinLocked ? 'text-rose-500' : currentUserObj.hasPin ? 'text-emerald-500' : 'text-amber-500'}`}>
                      {currentUserObj.pinLocked ? 'LOCKED' : currentUserObj.hasPin ? 'Configured' : 'Not Set'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Auto Sell / Funds</span>
                    <span className="font-bold">
                      {currentUserObj.sellingActive ? 'Selling ON' : 'Selling OFF'} • {currentUserObj.fundLocked ? 'Locked' : 'Unlocked'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Registered / Joined</span>
                    <span className="font-bold">
                      {currentUserObj.createdAt
                        ? new Date(currentUserObj.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          })
                        : 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Quick Admin Actions */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openBalanceModal(currentUserObj, 'GIFT')}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1"
                  >
                    <Gift className="w-3.5 h-3.5" /> Gift
                  </button>
                  <button
                    type="button"
                    onClick={() => openBalanceModal(currentUserObj, 'DIRECT')}
                    className="px-3 py-1.5 rounded-xl bg-blue-500/15 text-blue-500 border border-blue-500/30 text-[11px] font-bold flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Balance
                  </button>
                  <button
                    type="button"
                    onClick={() => { setHoldUser(currentUserObj); setHoldAction('ADD'); setHoldAmount(''); setHoldReason(''); }}
                    className="px-3 py-1.5 rounded-xl bg-orange-500/15 text-orange-500 border border-orange-500/30 text-[11px] font-bold flex items-center gap-1"
                  >
                    <Clock className="w-3.5 h-3.5" /> Hold
                  </button>
                  <button
                    type="button"
                    onClick={() => openPinModal(currentUserObj)}
                    className="px-3 py-1.5 rounded-xl bg-purple-500/15 text-purple-500 border border-purple-500/30 text-[11px] font-bold flex items-center gap-1"
                  >
                    <KeyRound className="w-3.5 h-3.5" /> PIN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenTeamModal(currentUserObj)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-500/15 text-indigo-500 border border-indigo-500/30 text-[11px] font-bold flex items-center gap-1"
                  >
                    <Users className="w-3.5 h-3.5" /> Team
                  </button>
                  <button
                    type="button"
                    onClick={() => adminUpdateUserStatus(currentUserObj.id, currentUserObj.status === 'blocked' ? 'active' : 'blocked')}
                    className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 ${
                      currentUserObj.status === 'blocked'
                        ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                    }`}
                  >
                    {currentUserObj.status === 'blocked' ? <UserCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                    {currentUserObj.status === 'blocked' ? 'Unblock' : 'Block'}
                  </button>
                </div>

                {/* User Full Transaction History */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="font-black text-xs uppercase tracking-wider text-slate-400">
                      User History ({filteredUserTxs.length})
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { key: 'ALL', label: 'All' },
                        { key: 'DEPOSIT', label: 'Deposits' },
                        { key: 'WITHDRAW', label: 'Withdraws' },
                        { key: 'SELL', label: 'Sell' },
                        { key: 'REWARD', label: 'Rewards' }
                      ].map(tab => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setHistoryFilter(tab.key)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                            historyFilter === tab.key
                              ? 'bg-blue-600 text-white'
                              : isDark ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredUserTxs.length === 0 ? (
                    <div className={`p-6 rounded-2xl border text-center text-xs text-slate-400 ${
                      isDark ? 'border-slate-800 bg-slate-900/30' : 'border-slate-200 bg-slate-50'
                    }`}>
                      No history records found for this filter.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {filteredUserTxs.map((tx, idx) => {
                        const st = String(tx.status || '').toUpperCase();
                        const stColor = ['COMPLETED', 'SUCCESS', 'APPROVED'].includes(st)
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : ['FAILED', 'REJECTED', 'CANCELLED'].includes(st)
                          ? 'bg-rose-500/15 text-rose-500'
                          : 'bg-amber-500/15 text-amber-500';
                        return (
                          <div
                            key={tx.id || idx}
                            className={`p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
                              isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-black">{tx.type || 'TRANSACTION'}</span>
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${stColor}`}>{st || 'PENDING'}</span>
                                {tx.orderCode && (
                                  <span className="text-[10px] font-mono text-slate-400">#{tx.orderCode}</span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                {tx.utr ? `UTR: ${tx.utr}` : tx.upiId ? `UPI: ${tx.upiId}` : tx.description || tx.details || 'Wallet operation'}
                                {tx.createdAt ? ` • ${new Date(tx.createdAt).toLocaleString('en-IN')}` : ''}
                              </p>
                            </div>
                            <span className="font-mono font-black text-sm shrink-0">
                              ₹{Number(tx.inrAmount || tx.amount || 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* FUND LOCK MODAL (Normal Lock vs Optional QR Unlock Task) */}
      {fundLockTarget && (
        <div
          onClick={() => setFundLockTarget(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in"
        >
          <form
            onSubmit={handleConfirmFundLock}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-3xl border p-5 shadow-2xl space-y-4 animate-modal-pop ${
              isDark ? 'bg-[#0F172A] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black">Lock User Funds</h3>
                  <p className="text-[11px] text-slate-400">
                    {fundLockTarget.fullName} ({fundLockTarget.uid || fundLockTarget.id})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFundLockTarget(null)}
                className="p-1.5 rounded-xl bg-slate-500/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setLockMode('NORMAL')}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  lockMode === 'NORMAL'
                    ? 'border-rose-500 bg-rose-500/10 text-rose-400'
                    : (isDark ? 'border-slate-800 bg-slate-900/50 text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-600')
                }`}
              >
                <span className="font-black block">Normal Lock</span>
                <span className="text-[10px] opacity-80">Standard lock &amp; warning</span>
              </button>
              <button
                type="button"
                onClick={() => setLockMode('QR_UNLOCK')}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  lockMode === 'QR_UNLOCK'
                    ? 'border-amber-500 bg-amber-500/10 text-amber-400'
                    : (isDark ? 'border-slate-800 bg-slate-900/50 text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-600')
                }`}
              >
                <span className="font-black block">Lock + QR Unlock</span>
                <span className="text-[10px] opacity-80">User pays &amp; uploads proof</span>
              </button>
            </div>

            {lockMode === 'QR_UNLOCK' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold block mb-1">Unlock Amount (₹)</label>
                    <input
                      type="number"
                      min="1"
                      value={unlockAmount}
                      onChange={(e) => setUnlockAmount(e.target.value)}
                      required
                      className={`w-full px-3 py-2 rounded-xl border font-bold outline-none ${
                        isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold block mb-1">Receiver Name</label>
                    <input
                      type="text"
                      value={unlockReceiverName}
                      onChange={(e) => setUnlockReceiverName(e.target.value)}
                      placeholder="The FamPay"
                      className={`w-full px-3 py-2 rounded-xl border font-bold outline-none ${
                        isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">UPI ID (Auto-generates QR)</label>
                  <input
                    type="text"
                    value={unlockUpiId}
                    onChange={(e) => setUnlockUpiId(e.target.value)}
                    placeholder="merchant@upi"
                    required
                    className={`w-full px-3 py-2 rounded-xl border font-mono font-bold outline-none ${
                      isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">User Instructions (Optional)</label>
                  <textarea
                    rows={2}
                    value={unlockNote}
                    onChange={(e) => setUnlockNote(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-[11px] outline-none ${
                      isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setFundLockTarget(null)}
                className={`flex-1 py-2.5 rounded-xl border text-xs font-bold ${
                  isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingFundLock}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black disabled:opacity-50"
              >
                {savingFundLock ? 'Locking...' : (lockMode === 'QR_UNLOCK' ? 'Lock + Set QR Unlock' : 'Confirm Normal Lock')}
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
