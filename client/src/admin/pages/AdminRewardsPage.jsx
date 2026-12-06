import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { apiService } from '../../services/apiService';
import { Gift, Send, Loader2, Users, User } from 'lucide-react';

export const AdminRewardsPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast, loadAdminData } = useApp();

  const [targetType, setTargetType] = useState('ONE');
  const [targetIdentifier, setTargetIdentifier] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('Special Loyalty Reward');
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState([]);

  const fetchHistory = async () => {
    const res = await apiService.adminGetRewardsHistory();
    if (res.success) setHistory(res.rewards || []);
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (isNaN(num) || num < 0.01 || num > 100000) {
      showToast('Amount must be between ₹0.01 and ₹100,000', 'error');
      return;
    }
    setSending(true);
    const res = await apiService.adminSendReward({
      targetType,
      targetIdentifier: targetIdentifier.trim(),
      amount: num,
      reason: reason.trim(),
    });
    setSending(false);
    if (res.success) {
      showToast(res.message, 'success');
      setAmount('');
      setTargetIdentifier('');
      fetchHistory();
      loadAdminData();
    } else {
      showToast(res.message || 'Failed to send reward', 'error');
    }
  };

  const cardStyle = isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-xs';
  const inputStyle = isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900';

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
          <Gift className="w-5 h-5 text-amber-500" />
          <span>Rewards Distribution</span>
        </h2>
        <p className="text-xs text-slate-400">Credit instant INR cash rewards (₹0.01 – ₹100,000) to one user or all active users</p>
      </div>

      <form onSubmit={handleSend} className={`p-5 rounded-2xl border space-y-4 ${cardStyle}`}>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTargetType('ONE')}
            className={`py-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 ${
              targetType === 'ONE' ? 'bg-blue-600 text-white border-blue-600' : isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <User className="w-3.5 h-3.5" /> Specific User
          </button>
          <button
            type="button"
            onClick={() => setTargetType('ALL')}
            className={`py-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 ${
              targetType === 'ALL' ? 'bg-blue-600 text-white border-blue-600' : isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> All Active Users
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {targetType === 'ONE' && (
            <div>
              <label className="font-bold block mb-1">Target User ID or Email *</label>
              <input
                type="text"
                required
                value={targetIdentifier}
                onChange={(e) => setTargetIdentifier(e.target.value)}
                placeholder="USR-608 or user@gmail.com"
                className={`w-full px-3 py-2.5 rounded-xl border text-xs ${inputStyle}`}
              />
            </div>
          )}

          <div>
            <label className="font-bold block mb-1">Reward Amount (₹) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max="100000"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 100"
              className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono font-bold ${inputStyle}`}
            />
          </div>

          <div className={targetType === 'ALL' ? 'sm:col-span-1' : 'sm:col-span-2'}>
            <label className="font-bold block mb-1">Reward Reason / Title</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Today's Top Trader Reward"
              className={`w-full px-3 py-2.5 rounded-xl border text-xs ${inputStyle}`}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={sending}
          className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-black text-xs flex items-center justify-center gap-2"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>Send Reward Credit</span>
        </button>
      </form>

      <div className={`rounded-2xl border overflow-hidden ${cardStyle}`}>
        <div className="px-4 py-3 border-b border-slate-200/60 dark:border-slate-800 font-black text-xs">
          Recent Rewards Audit Log ({history.length})
        </div>
        <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
          {history.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No rewards sent yet.</div>
          ) : (
            history.slice(0, 20).map((r) => (
              <div key={r.id} className="px-4 py-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold block">{r.userName || r.userId} ({r.userEmail})</span>
                  <span className="text-[11px] text-slate-400">{r.channelLabel}</span>
                </div>
                <span className="font-mono font-black text-emerald-500">+₹{Number(r.amount || 0).toLocaleString('en-IN')}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

