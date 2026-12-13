import React, { useState, useEffect } from 'react';
import { apiService } from '../../services/apiService';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { ModalPortal } from '../../components/common/ModalPortal';
import { RefreshCw, Search, Coins, Clock } from 'lucide-react';

export const AdminSellRequestsPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast, loadAdminData } = useApp();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modal State
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [actionType, setActionType] = useState(''); // 'APPROVE' | 'REJECT'
  const [payoutUtr, setPayoutUtr] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchSellRequests = async () => {
    try {
      const res = await apiService.adminGetSellRequests();
      if (res.success) {
        setRequests(res.requests || []);
      }
    } catch (e) {
      console.error('Error fetching sell requests:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSellRequests();
  }, []);

  const handleOpenModal = (req, action) => {
    setSelectedRequest(req);
    setActionType(action);
    setPayoutUtr('');
    setAdminNotes('');
  };

  const handleExecuteAction = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;

    if (actionType === 'APPROVE' && !payoutUtr.trim()) {
      showToast('Please enter bank/UPI transaction UTR reference', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiService.adminActionSellRequest(
        selectedRequest.id,
        actionType,
        payoutUtr.trim(),
        adminNotes.trim()
      );

      if (res.success) {
        showToast(
          actionType === 'APPROVE'
            ? `Cash Out #${selectedRequest.id} marked as SETTLED!`
            : `Cash Out #${selectedRequest.id} REJECTED & REFUNDED to user wallet!`,
          actionType === 'APPROVE' ? 'success' : 'info'
        );
        setSelectedRequest(null);
        await fetchSellRequests();
        if (loadAdminData) loadAdminData();
      } else {
        showToast(res.message || 'Action failed', 'error');
      }
    } catch {
      showToast('Network error executing cash out action', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRequests = requests.filter(req => {
    const matchesStatus = statusFilter === 'ALL' || req.status === statusFilter;
    const query = searchQuery.toLowerCase();
    const matchesSearch = 
      req.id?.toLowerCase().includes(query) ||
      req.userName?.toLowerCase().includes(query) ||
      req.userEmail?.toLowerCase().includes(query) ||
      req.payoutDetails?.upiId?.toLowerCase().includes(query) ||
      req.payoutDetails?.holderName?.toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });

  const pendingCount = requests.filter(r => r.status === 'PENDING').length;
  const completedVolume = requests
    .filter(r => r.status === 'COMPLETED')
    .reduce((sum, r) => sum + (Number(r.inrAmount) || 0), 0);

  const cardStyle = isDark
    ? 'bg-[#111C44] border-slate-800 shadow-md text-white'
    : 'bg-white border-slate-200/90 shadow-xs text-slate-900';

  const inputStyle = isDark
    ? 'bg-slate-900/90 border-slate-700 text-white placeholder-slate-500 focus:border-purple-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-purple-500';

  return (
    <div className="space-y-6">
      <AdminTabBar group="payouts" />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
            <Coins className="w-5 h-5 text-amber-500" />
            <span>Token Cash-Out &amp; Sell Settlement Desk</span>
          </h2>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Verify user token sell orders and log payout settlement UTRs
          </p>
        </div>
        <button
          type="button"
          onClick={fetchSellRequests}
          className={`px-3 py-2 rounded-xl border text-xs font-black flex items-center gap-1.5 self-start sm:self-center transition-all active:scale-95 ${cardStyle}`}
        >
          <RefreshCw className={`w-3.5 h-3.5 text-blue-500 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className={`p-5 rounded-2xl border ${cardStyle}`}>
          <span className="text-xs font-bold text-slate-400">Total Cash Outs</span>
          <div className="text-2xl font-black mt-1 tabular-nums">{requests.length}</div>
        </div>
        <div className={`p-5 rounded-2xl border ${isDark ? 'bg-[#111C44] border-amber-500/30 text-white' : 'bg-white border-amber-200 shadow-xs text-slate-900'}`}>
          <span className="text-xs font-bold text-amber-500">Pending Settlement</span>
          <div className="text-2xl font-black text-amber-500 mt-1 tabular-nums">{pendingCount}</div>
        </div>
        <div className={`p-5 rounded-2xl border ${isDark ? 'bg-[#111C44] border-emerald-500/30 text-white' : 'bg-white border-emerald-200 shadow-xs text-slate-900'}`}>
          <span className="text-xs font-bold text-emerald-500">Total Settled Volume</span>
          <div className="text-2xl font-black text-emerald-500 mt-1 tabular-nums">
            ₹{completedVolume.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className={`flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl border ${cardStyle}`}>
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by ID, user, UPI..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-9 pr-4 py-2 rounded-xl border text-xs outline-none ${inputStyle}`}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 w-full sm:w-auto">
          {['ALL', 'PENDING', 'COMPLETED', 'REJECTED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                statusFilter === st 
                  ? 'bg-purple-600 text-white shadow-sm' 
                  : isDark
                  ? 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Requests Table (Desktop) + Card List (Mobile) */}
      <div className={`rounded-2xl border overflow-hidden ${cardStyle}`}>
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400 animate-pulse">
            Loading cash out requests...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            <Clock className="w-8 h-8 mx-auto mb-2 opacity-50 text-blue-500" />
            No cash out requests found.
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className={`md:hidden divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
              {filteredRequests.map((req) => (
                <div key={req.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-purple-500">#{req.id}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      req.status === 'COMPLETED' ? 'bg-emerald-500/15 text-emerald-500' :
                      req.status === 'PENDING' ? 'bg-amber-500/15 text-amber-500' :
                      'bg-rose-500/15 text-rose-500'
                    }`}>
                      {req.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{req.userName || req.userId}</span>
                    <span className="font-black text-emerald-500 tabular-nums">₹{Number(req.inrAmount || 0).toLocaleString('en-IN')}</span>
                  </div>
                  {req.payoutUtr && (
                    <p className="font-mono text-[11px] text-slate-400">UTR: {req.payoutUtr}</p>
                  )}
                  {req.status === 'PENDING' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleOpenModal(req, 'APPROVE')}
                        className="flex-1 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs"
                      >
                        Settle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenModal(req, 'REJECT')}
                        className="flex-1 py-2 rounded-xl bg-rose-500/15 text-rose-500 border border-rose-500/30 font-bold text-xs"
                      >
                        Reject &amp; Refund
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className={`font-bold border-b uppercase tracking-wider text-[10px] whitespace-nowrap ${
                  isDark ? 'bg-slate-900/70 text-slate-400 border-slate-800' : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}>
                  <tr>
                    <th className="p-4">Request ID</th>
                    <th className="p-4">User</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Payout Account</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Settlement UTR</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-medium ${isDark ? 'divide-slate-800 text-slate-300' : 'divide-slate-100 text-slate-700'}`}>
                  {filteredRequests.map((req) => (
                    <tr key={req.id} className={`transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}>
                      <td className="p-4 font-mono font-bold text-purple-500">{req.id}</td>
                      <td className="p-4">
                        <div className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{req.userName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{req.userEmail}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-black text-sm text-emerald-500 tabular-nums">₹{Number(req.inrAmount || 0).toLocaleString('en-IN')}</div>
                        <div className="text-[10px] text-slate-400">{req.tokenAmount} Tokens</div>
                      </td>
                      <td className="p-4">
                        <div className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{req.payoutDetails?.holderName}</div>
                        <div className="text-[11px] font-mono text-purple-500">
                          {req.payoutDetails?.upiId || `${req.payoutDetails?.bankName} ••${req.payoutDetails?.accountNumber?.slice(-4)}`}
                        </div>
                      </td>
                      <td className="p-4">
                        {req.status === 'COMPLETED' && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                            Settled
                          </span>
                        )}
                        {req.status === 'PENDING' && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 animate-pulse">
                            Pending Payout
                          </span>
                        )}
                        {req.status === 'REJECTED' && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-500 border border-rose-500/30">
                            Refunded
                          </span>
                        )}
                      </td>
                      <td className="p-4 font-mono font-bold">
                        {req.payoutUtr || '—'}
                      </td>
                      <td className="p-4 text-right">
                        {req.status === 'PENDING' && (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenModal(req, 'APPROVE')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-all"
                            >
                              Settle Payout
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenModal(req, 'REJECT')}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-600 text-rose-500 hover:text-white font-bold text-[11px] transition-all"
                            >
                              Reject &amp; Refund
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Settle / Reject Modal */}
      {selectedRequest && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto" onClick={() => setSelectedRequest(null)}>
            <div className={`w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl border p-6 shadow-2xl animate-modal-pop ${cardStyle}`} onClick={(e) => e.stopPropagation()}>
            <h3 className="font-black text-base">
              {actionType === 'APPROVE' ? 'Mark Cash Out as Settled' : 'Reject & Refund Balance'}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Request: ₹{Number(selectedRequest.inrAmount || 0).toLocaleString('en-IN')} for {selectedRequest.userName}
            </p>

            <form onSubmit={handleExecuteAction} className="space-y-4 mt-5">
              {actionType === 'APPROVE' ? (
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">
                    Bank / UPI Transaction UTR (Required)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter 12-digit payment UTR"
                    value={payoutUtr}
                    onChange={(e) => setPayoutUtr(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-xl border text-xs font-mono font-bold outline-none ${inputStyle}`}
                  />
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
                  Rejecting this request will immediately refund <strong>₹{selectedRequest.inrAmount}</strong> back to the user's available wallet balance.
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">
                  Admin Note / Reason
                </label>
                <textarea
                  rows="2"
                  placeholder="Optional note visible to user"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className={`w-full p-3 rounded-xl border text-xs outline-none ${inputStyle}`}
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className={`flex-1 py-2.5 rounded-xl border font-bold text-xs ${isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-600'}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`flex-1 py-2.5 rounded-xl font-black text-xs text-white transition-all ${
                    actionType === 'APPROVE' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {submitting ? 'Processing...' : actionType === 'APPROVE' ? 'Confirm Settle' : 'Refund Balance'}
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
