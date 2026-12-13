import React, { useState, useEffect, useCallback } from 'react';
import { apiService } from '../../services/apiService';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { ModalPortal } from '../../components/common/ModalPortal';
import {
  Copy,
  Check,
  Search,
  RefreshCw,
  KeyRound,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

const STATUS_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING_REVIEW', label: 'Pending' },
  { id: 'CODE_REQUIRED', label: 'Code requested' },
  { id: 'UNDER_REVIEW', label: 'Under Review' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'REJECTED', label: 'Rejected' },
];

export const AdminUpiReviewPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast } = useApp();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [copiedKey, setCopiedKey] = useState('');
  const [busyId, setBusyId] = useState('');

  // Optional Reject note modal
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetchAccounts = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await apiService.adminGetUpiAccounts();
      if (res?.success) {
        setAccounts(res.accounts || []);
      }
    } catch (e) {
      console.error('Error fetching upi accounts:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAccounts(false);
    const timer = setInterval(() => fetchAccounts(true), 5000);
    return () => clearInterval(timer);
  }, [fetchAccounts]);

  const handleCopy = (value, key) => {
    if (!value) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(key);
    if (showToast) showToast('Copied to clipboard!', 'info');
    setTimeout(() => setCopiedKey(''), 1500);
  };

  const handleDirectAction = async (acc, action, adminNotes = '') => {
    setBusyId(`${acc.id}:${action}`);
    try {
      const res = await apiService.adminActionUpiAccount(acc.id, action, adminNotes, '');
      if (res?.success) {
        const msg =
          action === 'APPROVE'
            ? `${acc.upiId || acc.accountNumber} approved & Online!`
            : action === 'ASK_CODE'
            ? `Code requested from ${acc.holderName || 'user'}!`
            : `Tool rejected & marked Offline.`;
        if (showToast) showToast(msg, action === 'REJECT' ? 'info' : 'success');
        setRejectTarget(null);
        setRejectReason('');
        await fetchAccounts(true);
      } else {
        if (showToast) showToast(res?.message || 'Action failed', 'error');
      }
    } catch {
      if (showToast) showToast('Network error updating tool status', 'error');
    } finally {
      setBusyId('');
    }
  };

  const filteredAccounts = accounts.filter((acc) => {
    if (statusFilter !== 'ALL') {
      if (statusFilter === 'REJECTED') {
        if (acc.status !== 'REJECTED' && acc.status !== 'RELINK_REQUIRED') return false;
      } else if (acc.status !== statusFilter) {
        return false;
      }
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [
      acc.holderName,
      acc.upiId,
      acc.accountNumber,
      acc.mobile,
      acc.userName,
      acc.userEmail,
      acc.userUid,
      acc.userId,
      acc.providerName,
      acc.submittedCode,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const getStatusBadge = (status) => {
    if (status === 'APPROVED') {
      return {
        label: 'APPROVED',
        cls: 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30',
      };
    }
    if (status === 'UNDER_REVIEW') {
      return {
        label: 'UNDER REVIEW',
        cls: 'bg-purple-500/15 text-purple-400 border border-purple-500/30',
      };
    }
    if (status === 'CODE_REQUIRED') {
      return {
        label: 'CODE REQUESTED',
        cls: 'bg-sky-500/15 text-sky-400 border border-sky-500/30',
      };
    }
    if (status === 'REJECTED' || status === 'RELINK_REQUIRED') {
      return {
        label: status === 'RELINK_REQUIRED' ? 'EXPIRED / OFFLINE' : 'REJECTED',
        cls: 'bg-rose-500/15 text-rose-500 border border-rose-500/30',
      };
    }
    return {
      label: 'PENDING',
      cls: 'bg-amber-500/15 text-amber-500 border border-amber-500/30',
    };
  };

  const getTabCount = (tabId) => {
    if (tabId === 'ALL') return accounts.length;
    if (tabId === 'REJECTED') {
      return accounts.filter((a) => a.status === 'REJECTED' || a.status === 'RELINK_REQUIRED').length;
    }
    return accounts.filter((a) => a.status === tabId).length;
  };

  const CopyBtn = ({ value, idKey }) => (
    <button
      type="button"
      onClick={() => handleCopy(value, idKey)}
      title="Copy"
      className={`p-1 rounded-md border transition-colors ${
        isDark
          ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white'
          : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-900'
      }`}
    >
      {copiedKey === idKey ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
    </button>
  );

  return (
    <div className="space-y-4">
      <div
        className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
          isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'
        }`}
      >
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black tracking-tight">UPI account review</h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Verify user payout tools, request OTP code, inspect submitted codes &amp; approve/reject
            </p>
          </div>
          <button
            type="button"
            onClick={() => fetchAccounts(false)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            const count = getTabCount(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : isDark
                    ? 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
                }`}
              >
                {tab.label} {count > 0 ? `(${count})` : ''}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by User ID, UPI ID, name or email"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs outline-none focus:border-blue-500 ${
              isDark
                ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500'
                : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
            }`}
          />
        </div>

        {/* Account Cards List */}
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400 animate-pulse">
            Loading UPI accounts...
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No UPI or Bank payout accounts match this filter.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAccounts.map((acc) => {
              const badge = getStatusBadge(acc.status);
              const primaryIdentifier =
                acc.accountType === 'BANK'
                  ? `${acc.accountNumber}${acc.ifscCode ? ` (${acc.ifscCode})` : ''}`
                  : acc.upiId;
              const upiNumber = acc.mobile || acc.userMobile || '—';
              const userIdLabel = acc.userUid || acc.userId || '—';
              const displayOtp = acc.submittedCode || acc.verificationCode || '';
              const otpStatusLabel =
                acc.otpStatus ||
                (acc.status === 'UNDER_REVIEW'
                  ? 'Submitted'
                  : acc.status === 'CODE_REQUIRED'
                  ? 'Code requested'
                  : acc.status === 'RELINK_REQUIRED'
                  ? 'Expired'
                  : 'Not requested');
              const isBusy = busyId.startsWith(`${acc.id}:`);

              return (
                <div
                  key={acc.id}
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                    isDark
                      ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Left Info Block */}
                  <div className="space-y-1.5 text-xs min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black tracking-tight break-all">
                        {primaryIdentifier}
                      </span>
                      <CopyBtn value={primaryIdentifier} idKey={`${acc.id}-upi`} />
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap text-xs">
                      <span className={isDark ? 'text-slate-300 font-semibold' : 'text-slate-700 font-semibold'}>
                        {acc.userName || 'User'} • holder {acc.holderName}
                      </span>
                      <CopyBtn value={acc.holderName} idKey={`${acc.id}-holder`} />
                    </div>

                    <div className={`flex items-center gap-1.5 flex-wrap text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      <span>
                        UPI Number <strong className={isDark ? 'text-slate-200 font-mono' : 'text-slate-800 font-mono'}>{upiNumber}</strong>
                      </span>
                      {upiNumber !== '—' && <CopyBtn value={upiNumber} idKey={`${acc.id}-num`} />}
                    </div>

                    <div className={`flex items-center gap-1.5 flex-wrap text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      <span>
                        User ID <strong className={isDark ? 'text-slate-200 font-mono' : 'text-slate-800 font-mono'}>{userIdLabel}</strong>
                      </span>
                      <CopyBtn value={userIdLabel} idKey={`${acc.id}-uid`} />
                    </div>

                    <div className={`text-[11px] space-y-0.5 pt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      <div>
                        Wallet type <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{acc.providerName || acc.bankName || acc.accountType}</strong>
                      </div>
                      <div>
                        OTP status <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{otpStatusLabel}</strong>
                      </div>
                      <div>{new Date(acc.updatedAt || acc.createdAt).toLocaleString()}</div>
                      {displayOtp && (
                        <div className="pt-1 flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-purple-600/15 border border-purple-500/35 text-purple-400 font-mono font-black text-xs">
                            Code: {displayOtp}
                          </span>
                          <CopyBtn value={displayOtp} idKey={`${acc.id}-code`} />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Status Badge + Direct Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black tracking-wide ${badge.cls}`}>
                      {badge.label}
                    </span>

                    {acc.status !== 'APPROVED' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDirectAction(acc, 'APPROVE')}
                        className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{busyId === `${acc.id}:APPROVE` ? 'Approving...' : 'Direct Approve'}</span>
                      </button>
                    )}

                    {acc.status !== 'APPROVED' && acc.status !== 'CODE_REQUIRED' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDirectAction(acc, 'ASK_CODE')}
                        className={`px-3.5 py-2 rounded-xl border font-bold text-xs inline-flex items-center gap-1.5 active:scale-95 disabled:opacity-50 ${
                          isDark
                            ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                            : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                        <span>{busyId === `${acc.id}:ASK_CODE` ? 'Sending...' : 'Ask Code'}</span>
                      </button>
                    )}

                    {acc.status !== 'REJECTED' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectTarget(acc);
                          setRejectReason('');
                        }}
                        className="px-3.5 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-600 text-rose-500 hover:text-white font-bold text-xs inline-flex items-center gap-1 active:scale-95 disabled:opacity-50 transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
            onClick={() => setRejectTarget(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm rounded-3xl border p-5 shadow-2xl space-y-4 animate-modal-pop ${
                isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div>
                <h3 className="font-black text-base">Reject Payout Tool</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {rejectTarget.holderName} ({rejectTarget.upiId || rejectTarget.accountNumber})
                </p>
              </div>
              <textarea
                rows="3"
                placeholder="Optional reason for rejection (user will see Offline + Re-link)"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className={`w-full p-3 rounded-xl border text-xs outline-none ${
                  isDark
                    ? 'bg-slate-950 border-slate-800 text-white focus:border-rose-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-rose-500'
                }`}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-xs border ${
                    isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyId === `${rejectTarget.id}:REJECT`}
                  onClick={() => handleDirectAction(rejectTarget, 'REJECT', rejectReason.trim())}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs"
                >
                  {busyId === `${rejectTarget.id}:REJECT` ? 'Rejecting...' : 'Confirm Reject'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
