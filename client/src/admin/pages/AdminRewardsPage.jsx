import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { apiService } from '../../services/apiService';
import {
  Gift, Send, Loader2, Users, User, Trophy, Flame, Save, RefreshCw, CheckCircle2
} from 'lucide-react';

const DEFAULT_TIERS = [
  { name: 'Tier 1', minAmount: 500, rewardInr: 20 },
  { name: 'Tier 2', minAmount: 2500, rewardInr: 100 },
  { name: 'Tier 3', minAmount: 10000, rewardInr: 500 },
  { name: 'VIP 4', minAmount: 50000, rewardInr: 5000 },
];

export const AdminRewardsPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast, loadAdminData, refreshSettings } = useApp();

  // Manual Reward State
  const [targetType, setTargetType] = useState('ONE');
  const [targetIdentifier, setTargetIdentifier] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('Special Loyalty Reward');
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState([]);

  // Daily Rewards Ladder & Leaderboard State
  const [dailyEnabled, setDailyEnabled] = useState(true);
  const [dailyTitle, setDailyTitle] = useState('Daily Reward Ladder');
  const [dailyTiers, setDailyTiers] = useState(DEFAULT_TIERS);
  const [leaderboard, setLeaderboard] = useState([]);
  const [dateKey, setDateKey] = useState('');
  const [loadingDaily, setLoadingDaily] = useState(true);
  const [savingDaily, setSavingDaily] = useState(false);
  const [creditingUserId, setCreditingUserId] = useState('');

  const fetchAllData = async () => {
    setLoadingDaily(true);
    try {
      const [histRes, dailyRes] = await Promise.all([
        apiService.adminGetRewardsHistory(),
        apiService.adminGetDailyRewards(),
      ]);
      if (histRes?.success) {
        setHistory(histRes.rewards || []);
      }
      if (dailyRes?.success) {
        if (dailyRes.config) {
          setDailyEnabled(dailyRes.config.enabled !== false);
          setDailyTitle(dailyRes.config.title || 'Daily Reward Ladder');
          if (Array.isArray(dailyRes.config.tiers) && dailyRes.config.tiers.length > 0) {
            setDailyTiers(dailyRes.config.tiers);
          }
        }
        setLeaderboard(dailyRes.leaderboard || []);
        setDateKey(dailyRes.dateKey || '');
      }
    } catch (err) {
      console.warn('Failed to load rewards & leaderboard:', err?.message);
    } finally {
      setLoadingDaily(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleSaveDailyConfig = async (e) => {
    e.preventDefault();
    setSavingDaily(true);
    try {
      const res = await apiService.adminUpdateDailyRewards({
        enabled: dailyEnabled,
        title: dailyTitle.trim() || 'Daily Reward Ladder',
        tiers: dailyTiers.map((t, idx) => ({
          name: String(t.name || `Tier ${idx + 1}`).trim(),
          minAmount: Number(t.minAmount) || 500,
          rewardInr: Number(t.rewardInr) || 10,
        })),
      });
      if (res?.success) {
        showToast(res.message || 'Daily Reward Ladder updated!', 'success');
        if (refreshSettings) await refreshSettings();
        await fetchAllData();
      } else {
        showToast(res?.message || 'Failed to update Daily Rewards config', 'error');
      }
    } catch {
      showToast('Network error saving Daily Rewards config', 'error');
    } finally {
      setSavingDaily(false);
    }
  };

  const handleCreditLeaderboardUser = async (entry) => {
    if (!entry?.unlockedRewardInr || entry.unlockedRewardInr <= 0) return;
    setCreditingUserId(entry.id);
    try {
      const res = await apiService.adminSendReward({
        targetType: 'ONE',
        targetIdentifier: entry.id,
        amount: Number(entry.unlockedRewardInr),
        reason: `Daily Reward (${entry.unlockedTier || 'Tier'} • ${dateKey || 'Today'})`,
      });
      if (res?.success) {
        showToast(res.message || `Credited ₹${entry.unlockedRewardInr} to ${entry.fullName}!`, 'success');
        await fetchAllData();
        if (loadAdminData) loadAdminData();
      } else {
        showToast(res?.message || 'Failed to credit tier reward', 'error');
      }
    } finally {
      setCreditingUserId('');
    }
  };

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
    if (res?.success) {
      showToast(res.message, 'success');
      setAmount('');
      setTargetIdentifier('');
      fetchAllData();
      if (loadAdminData) loadAdminData();
    } else {
      showToast(res?.message || 'Failed to send reward', 'error');
    }
  };

  const updateTierField = (index, field, val) => {
    setDailyTiers((prev) =>
      prev.map((t, i) => (i === index ? { ...t, [field]: val } : t))
    );
  };

  const cardStyle = isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-xs';
  const inputStyle = isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900';

  return (
    <div className="space-y-6 max-w-4xl">
      <AdminTabBar group="rewards" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <span>Daily Rewards &amp; Leaderboard</span>
          </h2>
          <p className="text-xs text-slate-400">
            Track today&apos;s top depositors ({dateKey || 'IST Today'}), configure ladder tiers, and credit rewards in 1 click
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAllData}
          disabled={loadingDaily}
          className={`px-3.5 py-2 rounded-xl border text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 ${
            isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingDaily ? 'animate-spin' : ''}`} />
          <span>Refresh Leaderboard</span>
        </button>
      </div>

      {/* 1. LIVE DAILY DEPOSIT LEADERBOARD (TODAY IST) */}
      <div className={`rounded-2xl border overflow-hidden ${cardStyle}`}>
        <div className="px-4 py-3 border-b border-slate-200/60 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-500" />
            <span className="font-black text-xs uppercase tracking-wider">
              Today&apos;s Daily Deposit Leaderboard ({leaderboard.length})
            </span>
          </div>
          {dateKey && <span className="text-[10px] font-mono text-slate-400">IST Date: {dateKey}</span>}
        </div>

        {loadingDaily ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading leaderboard...</div>
        ) : leaderboard.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No completed deposits today yet. Users appear ranked here automatically once today&apos;s deposits are approved.
          </div>
        ) : (
          <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
            {leaderboard.map((row, idx) => (
              <div key={row.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-7 h-7 rounded-lg font-black flex items-center justify-center shrink-0 ${
                    idx === 0
                      ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40'
                      : idx === 1
                      ? 'bg-slate-400/20 text-slate-400 border border-slate-400/40'
                      : idx === 2
                      ? 'bg-orange-500/20 text-orange-400 border border-orange-500/40'
                      : 'bg-slate-800/40 text-slate-400'
                  }`}>
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-black truncate">{row.fullName}</span>
                      <span className="text-[10px] font-mono text-slate-400">{row.uid}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 block truncate">
                      {row.email} • {row.depositCount} deposit{row.depositCount === 1 ? '' : 's'} today
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="font-mono font-black block text-sm">
                      ₹{Number(row.todayDeposits || 0).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] font-bold text-amber-500 block">
                      {row.unlockedTier ? `${row.unlockedTier} (+₹${row.unlockedRewardInr})` : 'Below Tier 1'}
                    </span>
                  </div>

                  {row.unlockedRewardInr > 0 && (
                    row.creditedToday ? (
                      <span className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 font-black text-[10.5px] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Credited
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={creditingUserId === row.id}
                        onClick={() => handleCreditLeaderboardUser(row)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-black text-[11px] active:scale-95 transition-all disabled:opacity-50"
                      >
                        {creditingUserId === row.id ? 'Sending...' : `Credit ₹${row.unlockedRewardInr}`}
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. CONFIGURE DAILY REWARD LADDER TIERS */}
      <form onSubmit={handleSaveDailyConfig} className={`p-5 rounded-2xl border space-y-4 ${cardStyle}`}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500" />
              <span>Daily Reward Ladder Configuration (User Home)</span>
            </h3>
            <p className="text-[11px] text-slate-400">Edit tier targets and reward amounts shown live on the user dashboard</p>
          </div>

          <button
            type="button"
            onClick={() => setDailyEnabled(!dailyEnabled)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition-all ${
              dailyEnabled
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-500'
                : 'bg-rose-500/15 border-rose-500/35 text-rose-500'
            }`}
          >
            {dailyEnabled ? 'Active on Home' : 'Hidden on Home'}
          </button>
        </div>

        <div className="text-xs">
          <label className="font-bold block mb-1">Card Heading</label>
          <input
            type="text"
            value={dailyTitle}
            onChange={(e) => setDailyTitle(e.target.value)}
            placeholder="Daily Reward Ladder"
            className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${inputStyle}`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {dailyTiers.map((tier, idx) => (
            <div key={idx} className={`p-3 rounded-xl border space-y-2 ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-500 block">
                Slot #{idx + 1}
              </span>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-bold block mb-1 opacity-70">Label</label>
                  <input
                    type="text"
                    required
                    value={tier.name}
                    onChange={(e) => updateTierField(idx, 'name', e.target.value)}
                    className={`w-full px-2 py-1.5 rounded-lg border text-xs font-bold ${inputStyle}`}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold block mb-1 opacity-70">Target (₹)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={tier.minAmount}
                    onChange={(e) => updateTierField(idx, 'minAmount', e.target.value)}
                    className={`w-full px-2 py-1.5 rounded-lg border text-xs font-mono font-bold ${inputStyle}`}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold block mb-1 opacity-70">Reward (₹)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={tier.rewardInr}
                    onChange={(e) => updateTierField(idx, 'rewardInr', e.target.value)}
                    className={`w-full px-2 py-1.5 rounded-lg border text-xs font-mono font-bold ${inputStyle}`}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={savingDaily}
          className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs flex items-center justify-center gap-2 transition-all active:scale-98"
        >
          {savingDaily ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>Save Daily Reward Tiers</span>
        </button>
      </form>

      {/* 3. DIRECT REWARD CREDIT FORM */}
      <form onSubmit={handleSend} className={`p-5 rounded-2xl border space-y-4 ${cardStyle}`}>
        <div>
          <h3 className="text-sm font-black flex items-center gap-2">
            <Gift className="w-4 h-4 text-pink-500" />
            <span>Direct Reward Distribution</span>
          </h3>
          <p className="text-[11px] text-slate-400">Credit instant INR cash rewards (₹0.01 – ₹100,000) to one user or all active users</p>
        </div>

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
