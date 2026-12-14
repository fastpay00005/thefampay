import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { apiService } from '../../services/apiService';
import { ArrowDownLeft, Check, X, Image, Clock, CheckCircle, Eye, Copy, Trash2, Smartphone, Search, History, Download } from 'lucide-react';

export const AdminDepositsPage = () => {
  const { isDark } = useAdminTheme();
  const { transactions, loadAdminData, adminApproveDeposit, adminRejectDeposit, marketSettings, showToast } = useApp();
  const [selectedProofUrl, setSelectedProofUrl] = useState(null);
  const [currencyFilter, setCurrencyFilter] = useState('ALL'); // 'ALL' | 'INR' | 'USDT' | 'PENDING'
  const [searchQuery, setSearchQuery] = useState('');
  const [historyUser, setHistoryUser] = useState(null); // { userId, userName }
  const [deleteTargetDep, setDeleteTargetDep] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  const handleAction = async (id, fn) => {
    if (processingId) return;
    setProcessingId(id);
    try {
      await fn(id);
    } finally {
      setProcessingId(null);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const allDeposits = transactions.filter(t => t.type === 'DEPOSIT');

  const filteredDeposits = allDeposits.filter(dep => {
    if (currencyFilter === 'INR' && dep.currency !== 'INR') return false;
    if (currencyFilter === 'USDT' && dep.currency !== 'USDT') return false;
    if (currencyFilter === 'PENDING' && dep.status !== 'PENDING') return false;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay = [
        dep.orderId,
        dep.id,
        dep.userId,
        dep.userName,
        dep.refNumber,
        dep.channelLabel,
        dep.selectedTool
      ].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const cardStyle = isDark
    ? 'bg-[#111C44] border-slate-800 shadow-md text-white'
    : 'bg-white border-slate-200/90 shadow-xs text-slate-800';

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    if (showToast) showToast(`${label} copied to clipboard!`, 'info');
  };

  const confirmDeleteDeposit = async () => {
    if (!deleteTargetDep) return;
    const res = await apiService.adminDeleteDeposit(deleteTargetDep.id);
    setDeleteTargetDep(null);
    if (res?.success) {
      if (showToast) showToast('Deposit record & slip deleted!', 'info');
      loadAdminData();
    } else {
      if (showToast) showToast(res?.message || 'Could not delete record', 'error');
    }
  };

  const inrCount = allDeposits.filter(d => d.currency !== 'USDT').length;
  const usdtCount = allDeposits.filter(d => d.currency === 'USDT').length;
  const pendingCount = allDeposits.filter(d => d.status === 'PENDING').length;
  const approvedCount = allDeposits.filter(d => d.status === 'COMPLETED').length;
  const settledVolume = allDeposits
    .filter(d => d.status === 'COMPLETED')
    .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

  const exportDepositsCsv = () => {
    const headers = ['ID', 'OrderID', 'User', 'UserID', 'Currency', 'Amount', 'Method', 'UTR_Ref', 'Status', 'CreatedAt'];
    const rows = filteredDeposits.map(d => [
      d.id,
      d.orderId || '',
      (d.userName || '').replace(/"/g, '""'),
      d.userId || '',
      d.currency || 'INR',
      Number(d.amount || 0),
      (d.channelLabel || d.method || '').replace(/"/g, '""'),
      d.refNumber || '',
      d.status || '',
      d.createdAt || ''
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fampay-deposits-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (showToast) showToast('Deposits CSV downloaded!', 'success');
  };

  const usdtRate = Number(marketSettings?.appRate || marketSettings?.usdtInrRate || 88.5);

  return (
    <div className="space-y-6">
      
      {/* Header & Stats */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
            <ArrowDownLeft className="w-5 h-5 text-emerald-500" />
            <span>Deposit Review & Approval Queue</span>
          </h2>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Audit INR (UPI/IMPS/Bank) &amp; USDT on-chain deposit proofs before crediting user balances.
          </p>
        </div>

        {/* Filter Pills + CSV Export */}
        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <div className={`p-1 rounded-xl border flex items-center gap-1 text-xs font-bold overflow-x-auto no-scrollbar max-w-full ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
          }`}>
            <button
              onClick={() => setCurrencyFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                currencyFilter === 'ALL'
                  ? 'bg-purple-600 text-white font-black shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All ({allDeposits.length})
            </button>
            <button
              onClick={() => setCurrencyFilter('INR')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                currencyFilter === 'INR'
                  ? 'bg-purple-600 text-white font-black shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              INR ({inrCount})
            </button>
            <button
              onClick={() => setCurrencyFilter('USDT')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                currencyFilter === 'USDT'
                  ? 'bg-emerald-600 text-white font-black shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              USDT ({usdtCount})
            </button>
            <button
              onClick={() => setCurrencyFilter('PENDING')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                currencyFilter === 'PENDING'
                  ? 'bg-amber-600 text-white font-black shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Pending ({pendingCount})
            </button>
          </div>
          <button
            type="button"
            onClick={exportDepositsCsv}
            className={`px-3 py-2 rounded-xl border text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 ${
              isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs'
            }`}
            title="Download filtered deposits CSV"
          >
            <Download className="w-3.5 h-3.5 text-blue-500" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Settled Volume</span>
          <span className="text-lg font-black text-emerald-500 tabular-nums mt-0.5 block">₹{settledVolume.toLocaleString('en-IN')}</span>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Pending Review</span>
          <span className="text-lg font-black text-amber-500 tabular-nums mt-0.5 block">{pendingCount}</span>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Approved Orders</span>
          <span className="text-lg font-black text-blue-500 tabular-nums mt-0.5 block">{approvedCount}</span>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardStyle}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Total Records</span>
          <span className="text-lg font-black tabular-nums mt-0.5 block">{allDeposits.length}</span>
        </div>
      </div>

      {/* Search by Order ID, User ID, or UTR */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by Order ID, User ID, Name, or UTR / TxHash..."
          className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs font-semibold outline-none ${
            isDark
              ? 'bg-[#111C44] border-slate-800 text-white placeholder-slate-500 focus:border-blue-500'
              : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-500'
          }`}
        />
      </div>

      <div className="space-y-3">
        {filteredDeposits.length === 0 ? (
          <div className={`p-10 text-center rounded-2xl border text-xs text-slate-400 ${cardStyle}`}>
            <Clock className="w-8 h-8 mx-auto mb-2 opacity-50 text-blue-500" />
            <p className="font-bold">No deposit records match filter "{currencyFilter}".</p>
            <p className="text-[11px] text-slate-400 mt-0.5">New user deposit submissions will appear here for verification.</p>
          </div>
        ) : (
          filteredDeposits.map((dep) => {
            const hasProof = dep.proofUrl || dep.proof;
            const isUrl = hasProof && (hasProof.startsWith('http') || hasProof.startsWith('data:'));
            const isUsdt = dep.currency === 'USDT';
            const convertedInr = isUsdt ? (Number(dep.amount || 0) * usdtRate).toLocaleString('en-IN') : null;

            return (
              <div 
                key={dep.id} 
                className={`p-4 sm:p-5 rounded-2xl border flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-all ${cardStyle}`}
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-lg sm:text-xl font-black ${isUsdt ? 'text-cyan-400' : 'text-emerald-500'}`}>
                      {isUsdt ? `${Number(dep.amount || 0)} USDT` : `₹${Number(dep.amount || 0).toLocaleString('en-IN')}`}
                    </span>

                    {isUsdt && (
                      <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                        ≈ ₹{convertedInr} INR Credit
                      </span>
                    )}

                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                      isUsdt ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30' :
                      isDark ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}>
                      {dep.channelLabel || dep.method || (isUsdt ? 'USDT On-Chain' : 'UPI Deposit')}
                    </span>

                    {dep.selectedTool && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 flex items-center gap-1">
                        <Smartphone className="w-3 h-3" />
                        <span>{dep.selectedTool}</span>
                      </span>
                    )}

                    <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                      dep.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/30' :
                      dep.status === 'PENDING' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/30 animate-pulse' :
                      'bg-rose-500/10 text-rose-500 border border-rose-500/30'
                    }`}>
                      {dep.status}
                    </span>

                    {dep.duplicateScreenshotFlag && (
                      <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-rose-600 text-white">
                        DUPLICATE SCREENSHOT
                      </span>
                    )}
                  </div>

                  <div className="text-xs font-mono text-slate-400 flex flex-wrap items-center gap-2">
                    <span>User: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{dep.userName || dep.userId}</strong> ({dep.userId})</span>
                    {dep.orderId && (
                      <>
                        <span>•</span>
                        <span>Order: <strong className="text-blue-500">#{dep.orderId}</strong></span>
                      </>
                    )}
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      {isUsdt ? 'TxHash:' : 'UTR:'} 
                      <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>{dep.refNumber || dep.id}</strong>
                      <button 
                        type="button"
                        onClick={() => copyToClipboard(dep.refNumber || dep.id, isUsdt ? 'TxHash' : 'UTR')}
                        className="text-purple-400 hover:text-purple-300 p-0.5"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </span>
                    <span>•</span>
                    <span>{new Date(dep.createdAt || Date.now()).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  {dep.adminNotes && (
                    <p className="text-[11px] font-semibold text-slate-400">{dep.adminNotes}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {hasProof && isUrl && (
                      <button
                        type="button"
                        onClick={() => setSelectedProofUrl(dep.proofUrl || dep.proof)}
                        className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border transition-all active:scale-95 ${
                          isDark 
                            ? 'bg-blue-500/10 border-blue-500/20 text-blue-400 hover:bg-blue-500/20' 
                            : 'bg-blue-50 border-blue-200 text-blue-600 hover:bg-blue-100'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Receipt Slip</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setHistoryUser({ userId: dep.userId, userName: dep.userName || dep.userId })}
                      className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border transition-all active:scale-95 ${
                        isDark
                          ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                          : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <History className="w-3.5 h-3.5 text-indigo-500" />
                      <span>User History</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0">
                  {dep.status === 'PENDING' ? (
                    <>
                      <button
                        type="button"
                        disabled={processingId === dep.id}
                        onClick={() => handleAction(dep.id, adminRejectDeposit)}
                        className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-500 font-black text-xs transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-xs"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{processingId === dep.id ? 'Processing...' : 'Reject'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={processingId === dep.id}
                        onClick={() => handleAction(dep.id, adminApproveDeposit)}
                        className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-1.5 active:scale-95"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{processingId === dep.id ? 'Processing...' : 'Approve & Credit'}</span>
                      </button>
                    </>
                  ) : (
                    <span className={`text-xs font-bold flex items-center gap-1.5 px-3 py-1.5 rounded-xl ${
                      dep.status === 'COMPLETED' ? 'text-emerald-500 bg-emerald-500/10' : 'text-rose-500 bg-rose-500/10'
                    }`}>
                      {dep.status === 'COMPLETED' ? <CheckCircle className="w-4 h-4" /> : <X className="w-4 h-4" />}
                      <span>{dep.status === 'COMPLETED' ? 'Success' : 'Failure'}</span>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setDeleteTargetDep(dep)}
                    className="p-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-all active:scale-95"
                    title="Delete deposit & slip from database"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Proof Image Viewer Modal */}
      {selectedProofUrl && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`rounded-3xl p-5 max-w-lg w-full max-h-[90vh] flex flex-col space-y-3 border shadow-2xl ${
            isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex justify-between items-center px-1">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Image className="w-4 h-4 text-blue-500" />
                <span>Deposit Receipt Verification</span>
              </h3>
              <button 
                type="button"
                onClick={() => setSelectedProofUrl(null)} 
                className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white active:scale-95 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto rounded-2xl bg-black/40 flex items-center justify-center p-2 border border-slate-800/50">
              <img 
                src={selectedProofUrl} 
                alt="Receipt Proof" 
                className="max-h-[60vh] w-auto object-contain rounded-xl"
              />
            </div>
            <button
              type="button"
              onClick={() => setSelectedProofUrl(null)}
              className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-all active:scale-95"
            >
              Close Viewer
            </button>
          </div>
        </div>
      )}

      {/* User Full Deposit & Withdrawal History Modal */}
      {historyUser && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setHistoryUser(null)}>
          <div
            className={`rounded-3xl p-5 max-w-lg w-full max-h-[85vh] flex flex-col space-y-3 border shadow-2xl ${cardStyle}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black flex items-center gap-2">
                  <History className="w-4 h-4 text-indigo-500" />
                  <span>{historyUser.userName} — Full History</span>
                </h3>
                <p className="text-[11px] text-slate-400 font-mono">{historyUser.userId}</p>
              </div>
              <button type="button" onClick={() => setHistoryUser(null)} className="p-1.5 rounded-xl border border-slate-500/20">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {transactions
                .filter(t => t.userId === historyUser.userId && (t.type === 'DEPOSIT' || t.type === 'WITHDRAWAL'))
                .map(tx => (
                  <div key={tx.id} className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
                    isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                          tx.type === 'DEPOSIT' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
                        }`}>
                          {tx.type}
                        </span>
                        <span className="font-black">₹{Number(tx.amount || 0).toLocaleString('en-IN')}</span>
                        {tx.orderId && <span className="text-[10px] text-blue-500 font-mono">#{tx.orderId}</span>}
                      </div>
                      <p className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                        UTR/Ref: {tx.refNumber || tx.id} • {new Date(tx.createdAt || Date.now()).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black shrink-0 ${
                      tx.status === 'COMPLETED' ? 'bg-emerald-500/15 text-emerald-500' :
                      tx.status === 'REJECTED' ? 'bg-rose-500/15 text-rose-500' :
                      'bg-amber-500/15 text-amber-500'
                    }`}>
                      {tx.status}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Deposit Modal */}
      {deleteTargetDep && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setDeleteTargetDep(null)}>
          <div className={`w-full max-w-sm rounded-3xl p-6 border shadow-2xl space-y-4 ${cardStyle}`} onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-black text-rose-500">Delete Deposit Record?</h3>
            <p className="text-xs text-slate-400">
              Permanently delete deposit <strong className={isDark ? 'text-white' : 'text-slate-900'}>{deleteTargetDep.id}</strong> (₹{Number(deleteTargetDep.amount || 0).toLocaleString('en-IN')}) and its uploaded slip?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetDep(null)}
                className={`flex-1 py-2.5 rounded-xl border text-xs font-bold ${isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteDeposit}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
