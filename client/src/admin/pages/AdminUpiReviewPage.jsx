import React, { useState, useEffect } from 'react';
import { apiService } from '../../services/apiService';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { ModalPortal } from '../../components/common/ModalPortal';
import { 
  ShieldCheck, 
  CheckCircle2, 
  XCircle, 
  KeyRound, 
  Clock, 
  Search, 
  Building2, 
  Smartphone,
  AlertTriangle,
  Filter,
  RefreshCw
} from 'lucide-react';

export const AdminUpiReviewPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast } = useApp();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Action Modals
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [actionType, setActionType] = useState(''); // 'APPROVE', 'REJECT', 'ASK_CODE'
  const [adminNotes, setAdminNotes] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const fetchAccounts = async () => {
    try {
      const res = await apiService.adminGetUpiAccounts();
      if (res.success) {
        setAccounts(res.accounts || []);
      }
    } catch (e) {
      console.error('Error fetching upi accounts:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const showNotification = (msg, type = 'success') => {
    if (showToast) showToast(msg, type);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const handleOpenActionModal = (acc, type) => {
    setSelectedAccount(acc);
    setActionType(type);
    setAdminNotes('');
    setCustomCode(Math.floor(1000 + Math.random() * 9000).toString());
  };

  const handleExecuteAction = async (e) => {
    e.preventDefault();
    if (!selectedAccount) return;

    setSubmittingAction(true);
    try {
      const res = await apiService.adminActionUpiAccount(
        selectedAccount.id,
        actionType,
        adminNotes.trim(),
        (actionType === 'ASK_CODE' || actionType === 'RELINK') ? customCode.trim() : ''
      );

      if (res.success) {
        showNotification(`Account ${actionType === 'APPROVE' ? 'Online' : actionType === 'RELINK' ? 'Marked Offline (Relink Code ' + customCode + ')' : actionType === 'ASK_CODE' ? 'Challenged with Code ' + customCode : 'Failed'}`);
        setSelectedAccount(null);
        await fetchAccounts();
      } else {
        showNotification(res.message || 'Action failed', 'error');
      }
    } catch {
      showNotification('Error updating account status', 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const filteredAccounts = accounts.filter(acc => {
    const matchesStatus = statusFilter === 'ALL' || acc.status === statusFilter;
    const query = searchQuery.toLowerCase();
    const matchesSearch = 
      acc.holderName?.toLowerCase().includes(query) ||
      acc.upiId?.toLowerCase().includes(query) ||
      acc.accountNumber?.includes(query) ||
      acc.userName?.toLowerCase().includes(query) ||
      acc.userEmail?.toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">

        {/* Toast alert */}
        {toastMessage && (
          <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-sm animate-fade-up">
            {toastMessage}
          </div>
        )}

        {/* Header Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <div className={`p-4 sm:p-5 rounded-2xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-xs'}`}>
            <span className="text-xs font-bold text-slate-400">Total Accounts</span>
            <div className={`text-2xl font-black mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>{accounts.length}</div>
          </div>
          <div className={`p-4 sm:p-5 rounded-2xl border ${isDark ? 'bg-slate-900 border-blue-500/30' : 'bg-white border-blue-200 shadow-xs'}`}>
            <span className="text-xs font-bold text-blue-500">Pending Review</span>
            <div className="text-2xl font-black text-blue-500 mt-1">
              {accounts.filter(a => a.status === 'PENDING_REVIEW').length}
            </div>
          </div>
          <div className={`p-4 sm:p-5 rounded-2xl border ${isDark ? 'bg-slate-900 border-amber-500/30' : 'bg-white border-amber-200 shadow-xs'}`}>
            <span className="text-xs font-bold text-amber-500">Code Required</span>
            <div className="text-2xl font-black text-amber-500 mt-1">
              {accounts.filter(a => a.status === 'CODE_REQUIRED').length}
            </div>
          </div>
          <div className={`p-4 sm:p-5 rounded-2xl border ${isDark ? 'bg-slate-900 border-emerald-500/30' : 'bg-white border-emerald-200 shadow-xs'}`}>
            <span className="text-xs font-bold text-emerald-500">Approved Accounts</span>
            <div className="text-2xl font-black text-emerald-500 mt-1">
              {accounts.filter(a => a.status === 'APPROVED').length}
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className={`flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl border ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by holder, UPI, user..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-9 pr-4 py-2 rounded-xl border text-xs outline-none focus:border-purple-500 ${
                isDark ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500' : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
              }`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
            {['ALL', 'PENDING_REVIEW', 'CODE_REQUIRED', 'RELINK_REQUIRED', 'APPROVED', 'REJECTED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all ${
                  statusFilter === st 
                    ? 'bg-purple-600 text-white shadow-sm' 
                    : isDark
                    ? 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
                }`}
              >
                {st.replace('_', ' ')} ({st === 'ALL' ? accounts.length : accounts.filter(a => a.status === st).length})
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Cards + Desktop Table */}
        <div className={`rounded-2xl border overflow-hidden ${
          isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-white shadow-xs'
        }`}>
          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-slate-200/70 dark:divide-slate-800">
            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500 animate-pulse">Loading provider accounts...</div>
            ) : filteredAccounts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No provider accounts found.</div>
            ) : (
              filteredAccounts.map((acc) => (
                <div key={acc.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-black">{acc.holderName}</span>
                        {acc.authMethod === 'APP_AUTH' && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            APP AUTH
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400">{acc.userName} ({acc.userEmail || acc.userUid})</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                      acc.accountType === 'BANK' ? 'bg-blue-500/15 text-blue-500' : 'bg-purple-500/15 text-purple-500'
                    }`}>
                      {acc.accountType}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-300">
                    {acc.accountType === 'BANK'
                      ? `${acc.bankName} • ${acc.accountNumber} (${acc.ifscCode})`
                      : acc.accountType === 'UPI_BUSINESS'
                      ? `${acc.merchantName || 'Merchant'} • ${acc.upiId}${acc.mobile ? ` • ${acc.mobile}` : ''}`
                      : `${acc.upiId}${acc.mobile ? ` • ${acc.mobile}` : ''}`}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {acc.status !== 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => handleOpenActionModal(acc, 'APPROVE')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px]"
                      >
                        Approve
                      </button>
                    )}
                    {acc.status !== 'APPROVED' && acc.status !== 'CODE_REQUIRED' && acc.status !== 'RELINK_REQUIRED' && (
                      <button
                        type="button"
                        onClick={() => handleOpenActionModal(acc, 'ASK_CODE')}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold text-[11px] inline-flex items-center gap-1"
                      >
                        <KeyRound className="w-3 h-3" /> Ask Code
                      </button>
                    )}
                    {acc.status !== 'RELINK_REQUIRED' && (
                      <button
                        type="button"
                        onClick={() => handleOpenActionModal(acc, 'RELINK')}
                        className="px-3 py-1.5 rounded-lg bg-orange-600 text-white font-bold text-[11px] inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" /> Relink
                      </button>
                    )}
                    {acc.status !== 'REJECTED' && (
                      <button
                        type="button"
                        onClick={() => handleOpenActionModal(acc, 'REJECT')}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-500 border border-rose-500/30 font-bold text-[11px]"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={`font-bold border-b uppercase tracking-wider text-[10px] ${
                isDark ? 'bg-slate-950/80 text-slate-400 border-slate-800' : 'bg-slate-50 text-slate-500 border-slate-200'
              }`}>
                <tr>
                  <th className="p-4">User</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Holder Name</th>
                  <th className="p-4">Account Details</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Verification Code</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y font-medium ${isDark ? 'divide-slate-800 text-slate-300' : 'divide-slate-100 text-slate-700'}`}>
                {loading ? (
                  <tr>
                    <td colSpan="7" className="p-8 text-center text-slate-500 animate-pulse">
                      Loading provider accounts...
                    </td>
                  </tr>
                ) : filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-8 text-center text-slate-500">
                      No accounts found matching filter.
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((acc) => (
                    <tr key={acc.id} className={`transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}>
                      <td className="p-4">
                        <div className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{acc.userName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{acc.userEmail || acc.userUid}</div>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                          acc.accountType === 'BANK'
                            ? 'bg-blue-500/15 text-blue-500'
                            : acc.accountType === 'UPI_BUSINESS'
                            ? 'bg-amber-500/15 text-amber-500'
                            : 'bg-purple-500/15 text-purple-500'
                        }`}>
                          {acc.accountType === 'UPI_BUSINESS' ? 'BUSINESS UPI' : acc.accountType}
                        </span>
                      </td>
                      <td className={`p-4 font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {acc.holderName}
                        {acc.isPrimary && (
                          <span className="ml-2 px-1.5 py-0.5 rounded text-[9px] bg-amber-500/15 text-amber-500 font-black">
                            PRIMARY
                          </span>
                        )}
                        {acc.authMethod === 'APP_AUTH' && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/15 text-emerald-400 font-black border border-emerald-500/30">
                            APP AUTH
                          </span>
                        )}
                      </td>
                      <td className="p-4 font-mono">
                        {acc.accountType !== 'BANK' ? (
                          <div>
                            <span className="text-purple-500 font-bold">{acc.upiId}</span>
                            {acc.providerName && <div className="text-[10px] text-emerald-400">{acc.providerName}</div>}
                            {acc.merchantName && <div className="text-[10px] text-amber-500">{acc.merchantName}</div>}
                            {acc.mobile && <div className="text-[10px] text-slate-400">{acc.mobile}</div>}
                          </div>
                        ) : (
                          <div>
                            <div>{acc.bankName} - {acc.accountNumber}</div>
                            <div className="text-[10px] text-slate-400">IFSC: {acc.ifscCode}</div>
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        {acc.status === 'APPROVED' && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            Online
                          </span>
                        )}
                        {acc.status === 'PENDING_REVIEW' && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30 whitespace-nowrap inline-block">
                            Pending Review
                          </span>
                        )}
                        {acc.status === 'CODE_REQUIRED' && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                            Code Required
                          </span>
                        )}
                        {acc.status === 'RELINK_REQUIRED' && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-orange-500/15 text-orange-400 border border-orange-500/30">
                            Relink / Offline
                          </span>
                        )}
                        {acc.status === 'REJECTED' && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                            Failed
                          </span>
                        )}
                      </td>
                      <td className="p-4 font-mono font-bold text-amber-400">
                        {acc.verificationCode ? `Code: ${acc.verificationCode}` : '—'}
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {acc.status !== 'APPROVED' && (
                            <button
                              onClick={() => handleOpenActionModal(acc, 'APPROVE')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-all"
                            >
                              Approve
                            </button>
                          )}
                          {acc.status !== 'APPROVED' && acc.status !== 'CODE_REQUIRED' && acc.status !== 'RELINK_REQUIRED' && (
                            <button
                              onClick={() => handleOpenActionModal(acc, 'ASK_CODE')}
                              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] transition-all flex items-center gap-1 whitespace-nowrap"
                            >
                              <KeyRound className="w-3 h-3" /> Ask Code
                            </button>
                          )}
                          {acc.status !== 'RELINK_REQUIRED' && (
                            <button
                              onClick={() => handleOpenActionModal(acc, 'RELINK')}
                              className="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold text-[11px] transition-all flex items-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3" /> Relink
                            </button>
                          )}
                          {acc.status !== 'REJECTED' && (
                            <button
                              onClick={() => handleOpenActionModal(acc, 'REJECT')}
                              className="px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white font-bold text-[11px] transition-all"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      {/* Action Dialog Modal */}
      {selectedAccount && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto" onClick={() => setSelectedAccount(null)}>
            <div className={`w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl border p-6 shadow-2xl animate-modal-pop ${isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'}`} onClick={(e) => e.stopPropagation()}>
            <h3 className="font-black text-base">
              {actionType === 'APPROVE' ? 'Approve Account (Online)' : actionType === 'RELINK' ? 'Mark Offline & Request Relink' : actionType === 'ASK_CODE' ? 'Challenge with Verification Code' : 'Mark Account Failed'}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Account: {selectedAccount.holderName} ({selectedAccount.upiId || selectedAccount.accountNumber})
            </p>

            <form onSubmit={handleExecuteAction} className="space-y-4 mt-5">
              {(actionType === 'ASK_CODE' || actionType === 'RELINK') && (
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">
                    Verification Code (Give this code to user)
                  </label>
                  <input
                    type="text"
                    required
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    className={`w-full text-center font-mono font-black text-xl py-3 rounded-xl border outline-none ${isDark ? 'bg-slate-950 border-slate-800 text-amber-400 focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-amber-600 focus:border-amber-500'}`}
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">
                  Admin Note / Reason (Optional)
                </label>
                <textarea
                  rows="2"
                  placeholder="Notes visible to admin or reason for rejection"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className={`w-full p-3 rounded-xl border text-xs outline-none ${isDark ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-purple-500'}`}
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedAccount(null)}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-xs border ${isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-600'}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className={`flex-1 py-2.5 rounded-xl font-black text-xs text-white transition-all ${
                    actionType === 'APPROVE' ? 'bg-emerald-600 hover:bg-emerald-500' : actionType === 'ASK_CODE' ? 'bg-amber-600 hover:bg-amber-500' : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {submittingAction ? 'Processing...' : 'Confirm'}
                </button>
              </div>
            </form>
            </div>
          </div>
        </ModalPortal>
      )}

    </div>
  );
};

