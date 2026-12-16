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
  { id: 'CODE_REQUIRED', label: 'Code Requested' },
  { id: 'UNDER_REVIEW', label: 'Under Review' },
  { id: 'APPROVED', label: 'Online' },
  { id: 'REJECTED', label: 'Offline / Relink' },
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

  // Confirm Approve Modal (NO note field)
  const [approveTarget, setApproveTarget] = useState(null);
  // Reject Modal
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  // Bulk Re-link All Modal (silent action)
  const [confirmRelinkAll, setConfirmRelinkAll] = useState(false);
  const [relinkingAll, setRelinkingAll] = useState(false);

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
        setApproveTarget(null);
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

  const onlineCount = accounts.filter((a) => a.status === 'APPROVED').length;

  const handleRelinkAll = async () => {
    setRelinkingAll(true);
    try {
      const res = await apiService.adminRelinkAllUpiAccounts();
      if (res?.success) {
        if (showToast) showToast(res.message || 'All Online UPIs marked for Re-link (silent).', 'info');
        setConfirmRelinkAll(false);
        await fetchAccounts(true);
      } else {
        if (showToast) showToast(res?.message || 'Failed to re-link all UPIs', 'error');
      }
    } catch {
      if (showToast) showToast('Network error during bulk re-link', 'error');
    } finally {
      setRelinkingAll(false);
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
      acc.accountType,
      acc.accountType === 'UPI_BUSINESS' ? 'Business UPI' : acc.accountType === 'BANK' ? 'Bank USDT' : 'Personal UPI',
      acc.merchantName,
      acc.businessCategory,
      acc.submittedCode,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  }).sort((a, b) => {
    const tb = Math.max(
      new Date(b.updatedAt || 0).getTime(),
      new Date(b.underReviewAt || 0).getTime(),
      new Date(b.codeRequestedAt || 0).getTime(),
      new Date(b.createdAt || 0).getTime()
    );
    const ta = Math.max(
      new Date(a.updatedAt || 0).getTime(),
      new Date(a.underReviewAt || 0).getTime(),
      new Date(a.codeRequestedAt || 0).getTime(),
      new Date(a.createdAt || 0).getTime()
    );
    return tb - ta;
  });

  const getStatusBadge = (status) => {
    if (status === 'APPROVED') {
      return { label: 'ONLINE', cls: 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30' };
    }
    if (status === 'UNDER_REVIEW') {
      return { label: 'UNDER REVIEW', cls: 'bg-purple-500/15 text-purple-400 border border-purple-500/30' };
    }
    if (status === 'CODE_REQUIRED') {
      return { label: 'CODE REQUESTED', cls: 'bg-sky-500/15 text-sky-400 border border-sky-500/30' };
    }
    if (status === 'REJECTED' || status === 'RELINK_REQUIRED') {
      return {
        label: status === 'RELINK_REQUIRED' ? 'EXPIRED / OFFLINE' : 'REJECTED',
        cls: 'bg-rose-500/15 text-rose-500 border border-rose-500/30',
      };
    }
    return { label: 'PENDING', cls: 'bg-amber-500/15 text-amber-500 border border-amber-500/30' };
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
      className={`p-1 rounded-md border transition-colors shrink-0 ${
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
        className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 ${
          isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'
        }`}
      >
        {/* Header + Bulk Re-link All + Refresh */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black tracking-tight">UPI &amp; Tool Review</h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              All user payout details, submitted OTPs, 1-click Ask Code &amp; Approve/Reject
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={onlineCount === 0}
              onClick={() => setConfirmRelinkAll(true)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${
                isDark
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
                  : 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Re-link All UPIs ({onlineCount})</span>
            </button>

            <button
              type="button"
              onClick={() => fetchAccounts(false)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 ${
                isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Status Filter Pills + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              const count = getTabCount(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : isDark
                      ? 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search UPI, name, UID, OTP..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs outline-none focus:border-blue-500 ${
                isDark
                  ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500'
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
              }`}
            />
          </div>
        </div>

        {/* Compact Account Cards */}
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400 animate-pulse">
            Loading UPI &amp; tool accounts...
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No payout tools match this filter.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAccounts.map((acc) => {
              const badge = getStatusBadge(acc.status);
              const primaryIdentifier =
                acc.accountType === 'BANK'
                  ? `${acc.accountNumber}${acc.ifscCode ? ` (${acc.ifscCode})` : ''}`
                  : acc.upiId;
              const upiNumber = acc.mobile || acc.userMobile || '—';
              const userIdLabel = acc.userUid || acc.userId || '—';
              const displayOtp = acc.submittedCode ? String(acc.submittedCode).trim() : '';
              const isBusiness = acc.accountType === 'UPI_BUSINESS';
              const isBank = acc.accountType === 'BANK';
              const categoryMeta = isBusiness
                ? { label: 'Business UPI', cls: 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30' }
                : isBank
                ? { label: 'Bank (USDT)', cls: 'bg-amber-500/15 text-amber-500 border border-amber-500/30' }
                : { label: 'Personal UPI', cls: 'bg-sky-500/15 text-sky-400 border border-sky-500/30' };
              const otpStatusLabel =
                acc.otpStatus ||
                (acc.status === 'UNDER_REVIEW'
                  ? 'Submitted'
                  : acc.status === 'CODE_REQUIRED'
                  ? 'Requested'
                  : acc.status === 'RELINK_REQUIRED'
                  ? 'Expired'
                  : 'Not requested');
              const isBusy = busyId.startsWith(`${acc.id}:`);
              const leftAccentCls =
                acc.status === 'APPROVED'
                  ? 'border-l-emerald-500'
                  : acc.status === 'UNDER_REVIEW'
                  ? 'border-l-purple-500'
                  : acc.status === 'CODE_REQUIRED'
                  ? 'border-l-sky-500'
                  : acc.status === 'REJECTED' || acc.status === 'RELINK_REQUIRED'
                  ? 'border-l-rose-500'
                  : 'border-l-amber-500';
              const userInitial = String(acc.userName || acc.holderName || 'U').trim().charAt(0).toUpperCase();

              return (
                <div
                  key={acc.id}
                  className={`rounded-2xl border border-l-4 shadow-sm overflow-hidden transition-all ${leftAccentCls} ${
                    isDark
                      ? 'bg-[#0B1224] border-slate-800 hover:border-slate-700'
                      : 'bg-white border-slate-200/90 hover:border-slate-300 shadow-[0_2px_10px_rgba(15,23,42,0.05)]'
                  }`}
                >
                  {/* Distinct User Banner Strip */}
                  <div
                    className={`px-3.5 py-2 border-b flex flex-wrap items-center justify-between gap-2 ${
                      isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-100/80 border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-500 border border-indigo-500/30 flex items-center justify-center text-[11px] font-black shrink-0">
                        {userInitial}
                      </span>
                      <span className="text-xs font-black truncate">
                        {acc.userName || acc.holderName || 'FamPay User'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-500 font-mono text-[10px] font-black shrink-0">
                        {userIdLabel}
                      </span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div className="p-3.5 space-y-2.5">
                  {/* Top Row: Identifier + Category + OTP Code + Action Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="text-sm font-black font-mono tracking-tight break-all">
                        {primaryIdentifier}
                      </span>
                      <CopyBtn value={primaryIdentifier} idKey={`${acc.id}-upi`} />

                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${categoryMeta.cls}`}>
                        {categoryMeta.label}
                      </span>

                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                          isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 border border-slate-200 text-slate-700'
                        }`}
                      >
                        {acc.providerName || acc.bankName || acc.accountType}
                      </span>

                      {displayOtp && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-purple-600/15 border border-purple-500/35 text-purple-400 font-mono font-black text-xs">
                          <span>OTP: {displayOtp}</span>
                          <CopyBtn value={displayOtp} idKey={`${acc.id}-code`} />
                        </span>
                      )}
                    </div>

                    {/* Action Buttons: Approve (Confirm modal), Ask Code (Direct 1-click), Reject */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {acc.status !== 'APPROVED' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setApproveTarget(acc)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] inline-flex items-center gap-1 shadow-xs active:scale-95 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}

                      {acc.status !== 'APPROVED' && acc.status !== 'CODE_REQUIRED' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDirectAction(acc, 'ASK_CODE')}
                          className={`px-3 py-1.5 rounded-xl border font-bold text-[11px] inline-flex items-center gap-1 active:scale-95 disabled:opacity-50 ${
                            isDark
                              ? 'bg-slate-900 border-slate-700 text-amber-400 hover:bg-slate-800'
                              : 'bg-white border-amber-300 text-amber-600 hover:bg-amber-50'
                          }`}
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>{busyId === `${acc.id}:ASK_CODE` ? 'Asking...' : 'Ask Code'}</span>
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
                          className="px-3 py-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-600 text-rose-500 hover:text-white font-bold text-[11px] inline-flex items-center gap-1 active:scale-95 disabled:opacity-50 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Stacked Vertical Details List (with Copy on every row) */}
                  {(() => {
                    const upiNameLabel = `${acc.providerName || acc.bankName || 'UPI'} ${
                      isBusiness ? 'Business' : isBank ? '(Bank)' : 'Personal'
                    }`;
                    const timeStr = new Date(acc.updatedAt || acc.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const detailRows = [
                      { key: 'uid', label: 'User ID', value: userIdLabel, extra: acc.userName ? `(${acc.userName})` : '', mono: true },
                      { key: 'uname', label: 'UPI Name', value: upiNameLabel, mono: false },
                      { key: 'upiid', label: isBank ? 'Bank A/C' : 'UPI ID', value: primaryIdentifier, mono: true },
                      { key: 'num', label: 'Number', value: upiNumber, mono: true },
                      { key: 'name', label: 'Name', value: acc.holderName || '—', mono: false },
                      ...(isBusiness && acc.merchantName ? [{ key: 'merch', label: 'Merchant', value: acc.merchantName, mono: false }] : []),
                      {
                        key: 'otp',
                        label: 'OTP',
                        value: displayOtp || otpStatusLabel,
                        copyValue: displayOtp || '',
                        extra: `• ${timeStr}`,
                        mono: Boolean(displayOtp),
                        highlight: Boolean(displayOtp),
                      },
                    ];
                    return (
                      <div
                        className={`pt-2 border-t divide-y text-xs ${
                          isDark
                            ? 'border-slate-800/80 divide-slate-800/60 text-slate-200'
                            : 'border-slate-200/80 divide-slate-200/70 text-slate-800'
                        }`}
                      >
                        {detailRows.map((row) => {
                          const canCopy = (row.copyValue !== undefined ? row.copyValue : row.value) && (row.copyValue !== undefined ? row.copyValue : row.value) !== '—';
                          const copyTarget = row.copyValue !== undefined ? row.copyValue : row.value;
                          return (
                            <div key={row.key} className="py-1.5 flex items-center gap-2 min-w-0">
                              <span className="w-20 shrink-0 text-[10.5px] font-bold uppercase tracking-wide text-slate-400">
                                {row.label}
                              </span>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`truncate ${
                                    row.highlight
                                      ? 'font-mono font-black text-purple-400'
                                      : row.mono
                                      ? 'font-mono font-bold'
                                      : 'font-bold'
                                  }`}
                                >
                                  {row.value}
                                </span>
                                {canCopy && <CopyBtn value={copyTarget} idKey={`${acc.id}-${row.key}`} />}
                                {row.extra && (
                                  <span className="text-[11px] text-slate-400 truncate hidden sm:inline">
                                    {row.extra}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirm Approve Modal (NO Admin Note / Reason input) */}
      {approveTarget && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
            onClick={() => setApproveTarget(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-xs rounded-3xl border p-5 shadow-2xl space-y-4 text-center animate-modal-pop ${
                isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-black text-base">Confirm Approve Tool?</h3>
                <p className="text-xs text-slate-400 mt-1">
                  This will mark <strong className="font-mono">{approveTarget.upiId || approveTarget.accountNumber}</strong> ({approveTarget.holderName}) as <strong>Online</strong>.
                </p>
                {approveTarget.submittedCode && (
                  <p className="mt-2 inline-block px-3 py-1 rounded-lg bg-purple-500/15 text-purple-400 font-mono font-black text-xs">
                    Submitted OTP: {approveTarget.submittedCode}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setApproveTarget(null)}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-xs border ${
                    isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyId === `${approveTarget.id}:APPROVE`}
                  onClick={() => handleDirectAction(approveTarget, 'APPROVE')}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs active:scale-95 disabled:opacity-50"
                >
                  {busyId === `${approveTarget.id}:APPROVE` ? 'Approving...' : 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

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
                rows="2"
                placeholder="Optional reason (user will see Offline + Re-link)"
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

      {/* Bulk Re-link All Online UPIs Modal (Silent) */}
      {confirmRelinkAll && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
            onClick={() => setConfirmRelinkAll(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-xs rounded-3xl border p-5 shadow-2xl space-y-4 text-center animate-modal-pop ${
                isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center mx-auto">
                <RefreshCw className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-black text-base">Re-link All Online UPIs?</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Silently sets all <strong>{onlineCount}</strong> currently Online UPI/payout tools to <strong>Offline (Re-link)</strong> without sending notification alerts.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmRelinkAll(false)}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-xs border ${
                    isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={relinkingAll}
                  onClick={handleRelinkAll}
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs active:scale-95 disabled:opacity-50"
                >
                  {relinkingAll ? 'Updating...' : 'Confirm All'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
