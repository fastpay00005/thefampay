import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { apiService } from '../../services/apiService';
import { PartnerAppIcon } from '../../components/common/PartnerAppIcons';
import { ModalPortal } from '../../components/common/ModalPortal';
import {
  Bell,
  BellRing,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Search,
  Clock,
  User,
  Hash,
  Copy,
  Check,
  ExternalLink,
  Eye,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  Repeat,
  Link2,
  Ban,
  Receipt,
  Image as ImageIcon,
  Inbox,
  ChevronRight,
  ArrowLeft,
  Radio,
  Sparkles,
  Wallet
} from 'lucide-react';

const getNotifMeta = (type) => {
  switch (String(type || '').toUpperCase()) {
    case 'ORDER_PICKED':
      return {
        label: 'Order Picked',
        category: 'DEPOSITS',
        badgeClass: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
        iconBg: 'bg-amber-500/15 text-amber-500',
        icon: ArrowDownLeft,
        actionLabel: 'Open Deposits Queue',
        actionPath: '/admin/deposits',
      };
    case 'DEPOSIT_SUBMITTED':
      return {
        label: 'Deposit Proof',
        category: 'DEPOSITS',
        badgeClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
        iconBg: 'bg-emerald-500/15 text-emerald-500',
        icon: Receipt,
        actionLabel: 'Verify in Deposits',
        actionPath: '/admin/deposits',
      };
    case 'ORDER_CANCELLED':
      return {
        label: 'Order Cancelled',
        category: 'DEPOSITS',
        badgeClass: 'bg-rose-500/15 text-rose-500 border-rose-500/30',
        iconBg: 'bg-rose-500/15 text-rose-500',
        icon: Ban,
        actionLabel: 'View Deposit Orders',
        actionPath: '/admin/deposits',
      };
    case 'WITHDRAWAL_REQUEST':
      return {
        label: 'Withdrawal',
        category: 'PAYOUTS',
        badgeClass: 'bg-sky-500/15 text-sky-500 border-sky-500/30',
        iconBg: 'bg-sky-500/15 text-sky-500',
        icon: ArrowUpRight,
        actionLabel: 'Process Withdrawal',
        actionPath: '/admin/withdrawals',
      };
    case 'SELL_REQUEST':
      return {
        label: 'Cash Out / Sell',
        category: 'PAYOUTS',
        badgeClass: 'bg-purple-500/15 text-purple-500 border-purple-500/30',
        iconBg: 'bg-purple-500/15 text-purple-500',
        icon: Repeat,
        actionLabel: 'Open Sell Requests',
        actionPath: '/admin/sell-requests',
      };
    case 'TOOL_SUBMITTED':
      return {
        label: 'Tool Linked',
        category: 'TOOLS',
        badgeClass: 'bg-indigo-500/15 text-indigo-500 border-indigo-500/30',
        iconBg: 'bg-indigo-500/15 text-indigo-500',
        icon: Link2,
        actionLabel: 'Review Payout Tool',
        actionPath: '/admin/upi-review',
      };
    default:
      return {
        label: 'System Alert',
        category: 'SYSTEM',
        badgeClass: 'bg-blue-500/15 text-blue-500 border-blue-500/30',
        iconBg: 'bg-blue-500/15 text-blue-500',
        icon: Bell,
        actionLabel: 'Open Dashboard',
        actionPath: '/admin',
      };
  }
};

const formatRelativeTime = (iso) => {
  if (!iso) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
};

const formatFullDate = (iso) => {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
};

export const AdminNotificationsPage = () => {
  const { isDark } = useAdminTheme();
  const { allUsers, showToast } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState(() => searchParams.get('id') || '');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(() => Boolean(searchParams.get('id')));
  const [copiedKey, setCopiedKey] = useState('');
  const [zoomProofUrl, setZoomProofUrl] = useState('');
  const [busyAction, setBusyAction] = useState('');

  const broadcastSync = useCallback((list) => {
    const unreadCount = list.filter((n) => !n.read).length;
    window.dispatchEvent(
      new CustomEvent('fampay:admin-notifs-updated', {
        detail: { notifications: list, unreadCount },
      })
    );
  }, []);

  const loadNotifications = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const res = await apiService.adminGetNotifications();
      if (res?.success && Array.isArray(res.notifications)) {
        setNotifications(res.notifications);
        broadcastSync(res.notifications);
      }
    } catch (err) {
      console.warn('Failed to fetch admin notifications:', err);
    } finally {
      setLoading(false);
      if (showSpinner) setTimeout(() => setRefreshing(false), 350);
    }
  }, [broadcastSync]);

  useEffect(() => {
    loadNotifications(false);
    const timer = setInterval(() => loadNotifications(false), 10000);
    return () => clearInterval(timer);
  }, [loadNotifications]);

  // Sync URL query param ?id= smoothly & mark deep-linked item read
  useEffect(() => {
    const urlId = searchParams.get('id');
    if (!urlId || notifications.length === 0) return;

    const target = notifications.find((n) => n.id === urlId);
    if (!target) return;

    setSelectedId(target.id);
    setMobileDetailOpen(true);

    if (!target.read) {
      setNotifications((prev) => {
        const next = prev.map((n) => (n.id === target.id ? { ...n, read: true } : n));
        broadcastSync(next);
        return next;
      });
      apiService.adminMarkNotificationRead(target.id).catch(() => {});
    }
  }, [searchParams, notifications.length, broadcastSync]);

  // Auto-select newest notification on desktop if none selected yet
  useEffect(() => {
    if (!selectedId && notifications.length > 0) {
      setSelectedId(notifications[0].id);
    } else if (selectedId && notifications.length > 0 && !notifications.some((n) => n.id === selectedId)) {
      setSelectedId(notifications[0].id);
    }
  }, [notifications, selectedId]);

  const counts = useMemo(() => {
    const unread = notifications.filter((n) => !n.read).length;
    const deposits = notifications.filter((n) => ['ORDER_PICKED', 'DEPOSIT_SUBMITTED', 'ORDER_CANCELLED'].includes(n.type)).length;
    const payouts = notifications.filter((n) => ['WITHDRAWAL_REQUEST', 'SELL_REQUEST'].includes(n.type)).length;
    const tools = notifications.filter((n) => n.type === 'TOOL_SUBMITTED').length;
    return {
      all: notifications.length,
      unread,
      deposits,
      payouts,
      tools,
      byType: {
        ORDER_PICKED: notifications.filter((n) => n.type === 'ORDER_PICKED').length,
        DEPOSIT_SUBMITTED: notifications.filter((n) => n.type === 'DEPOSIT_SUBMITTED').length,
        ORDER_CANCELLED: notifications.filter((n) => n.type === 'ORDER_CANCELLED').length,
        WITHDRAWAL_REQUEST: notifications.filter((n) => n.type === 'WITHDRAWAL_REQUEST').length,
        SELL_REQUEST: notifications.filter((n) => n.type === 'SELL_REQUEST').length,
        TOOL_SUBMITTED: notifications.filter((n) => n.type === 'TOOL_SUBMITTED').length,
      },
    };
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notifications.filter((n) => {
      if (activeFilter === 'UNREAD' && n.read) return false;
      if (activeFilter === 'DEPOSITS' && !['ORDER_PICKED', 'DEPOSIT_SUBMITTED', 'ORDER_CANCELLED'].includes(n.type)) return false;
      if (activeFilter === 'PAYOUTS' && !['WITHDRAWAL_REQUEST', 'SELL_REQUEST'].includes(n.type)) return false;
      if (
        !['ALL', 'UNREAD', 'DEPOSITS', 'PAYOUTS'].includes(activeFilter) &&
        String(n.type || '').toUpperCase() !== activeFilter
      ) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        n.title,
        n.message,
        n.userName,
        n.userUid,
        n.userId,
        n.orderId,
        n.utr,
        n.selectedTool,
        n.mode,
        String(n.packageAmount || ''),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [notifications, activeFilter, searchQuery]);

  const selectedNotif = useMemo(() => {
    return (
      notifications.find((n) => n.id === selectedId) ||
      filteredNotifications[0] ||
      notifications[0] ||
      null
    );
  }, [notifications, filteredNotifications, selectedId]);

  const resolvedUser = useMemo(() => {
    if (!selectedNotif || !Array.isArray(allUsers)) return null;
    return (
      allUsers.find(
        (u) =>
          (selectedNotif.userId && u.id === selectedNotif.userId) ||
          (selectedNotif.userUid && (u.uid === selectedNotif.userUid || u.id === selectedNotif.userUid))
      ) || null
    );
  }, [selectedNotif, allUsers]);

  const handleSelectNotif = async (notif) => {
    setSelectedId(notif.id);
    setMobileDetailOpen(true);
    setSearchParams({ id: notif.id }, { replace: true });

    if (!notif.read) {
      setNotifications((prev) => {
        const next = prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n));
        broadcastSync(next);
        return next;
      });
      await apiService.adminMarkNotificationRead(notif.id).catch(() => {});
    }
  };

  const handleMarkAllRead = async () => {
    if (counts.unread === 0) return;
    setBusyAction('mark-all');
    try {
      await apiService.adminMarkAllNotificationsRead();
      setNotifications((prev) => {
        const next = prev.map((n) => ({ ...n, read: true }));
        broadcastSync(next);
        return next;
      });
      showToast('All notifications marked as read', 'success');
    } catch {
      showToast('Failed to mark all as read', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleDeleteOne = async (notifId) => {
    setBusyAction(`del-${notifId}`);
    try {
      const res = await apiService.adminDeleteNotification(notifId);
      if (res?.success && Array.isArray(res.notifications)) {
        setNotifications(res.notifications);
        broadcastSync(res.notifications);
        if (selectedId === notifId) {
          const nextFirst = res.notifications[0]?.id || '';
          setSelectedId(nextFirst);
          setMobileDetailOpen(false);
          if (nextFirst) setSearchParams({ id: nextFirst }, { replace: true });
          else setSearchParams({}, { replace: true });
        }
        showToast('Notification removed', 'info');
      }
    } catch {
      showToast('Failed to delete notification', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleClearRead = async () => {
    const readCount = notifications.filter((n) => n.read).length;
    if (readCount === 0) {
      showToast('No read notifications to clear', 'info');
      return;
    }
    setBusyAction('clear-read');
    try {
      const res = await apiService.adminClearNotifications('read');
      if (res?.success && Array.isArray(res.notifications)) {
        setNotifications(res.notifications);
        broadcastSync(res.notifications);
        if (!res.notifications.some((n) => n.id === selectedId)) {
          setSelectedId(res.notifications[0]?.id || '');
          setMobileDetailOpen(false);
          setSearchParams({}, { replace: true });
        }
        showToast(`Cleared ${readCount} read notification${readCount > 1 ? 's' : ''}`, 'success');
      }
    } catch {
      showToast('Failed to clear read notifications', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleCopy = (label, value) => {
    if (!value) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(label);
    showToast(`${label} copied!`, 'info');
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const surfaceCard = isDark
    ? 'bg-[#111C44] border-slate-800 text-white'
    : 'bg-white border-slate-200 text-slate-900 shadow-xs';
  const subSurface = isDark
    ? 'bg-[#0B1437]/80 border-slate-800/80'
    : 'bg-slate-50 border-slate-200/80';

  const filterPills = [
    { key: 'ALL', label: 'All Alerts', count: counts.all },
    { key: 'UNREAD', label: 'Unread', count: counts.unread },
    { key: 'ORDER_PICKED', label: 'Order Picked', count: counts.byType.ORDER_PICKED },
    { key: 'DEPOSIT_SUBMITTED', label: 'Deposit Proof', count: counts.byType.DEPOSIT_SUBMITTED },
    { key: 'WITHDRAWAL_REQUEST', label: 'Withdrawals', count: counts.byType.WITHDRAWAL_REQUEST },
    { key: 'SELL_REQUEST', label: 'Cash Out / Sell', count: counts.byType.SELL_REQUEST },
    { key: 'TOOL_SUBMITTED', label: 'Tool Links', count: counts.byType.TOOL_SUBMITTED },
    { key: 'ORDER_CANCELLED', label: 'Cancelled', count: counts.byType.ORDER_CANCELLED },
  ];

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${surfaceCard}`}>
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
            <BellRing className={`w-5 h-5 text-amber-500 ${counts.unread > 0 ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black tracking-tight">System Notification Center</h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Feed
              </span>
              {counts.unread > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white">
                  {counts.unread} Unread
                </span>
              )}
            </div>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Complete feed of order reservations, deposit slips, payouts, cash-outs, cancellations & tool links.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => loadNotifications(true)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
              isDark ? 'bg-slate-800/80 border-slate-700 hover:bg-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-blue-500' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            disabled={counts.unread === 0 || busyAction === 'mark-all'}
            onClick={handleMarkAllRead}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed ${
              counts.unread > 0
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                : isDark
                  ? 'bg-slate-800 text-slate-500 border border-slate-700'
                  : 'bg-slate-100 text-slate-400 border border-slate-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Mark All Read</span>
          </button>

          <button
            type="button"
            disabled={busyAction === 'clear-read' || notifications.every((n) => !n.read)}
            onClick={handleClearRead}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed ${
              isDark ? 'bg-rose-500/10 border-rose-500/25 text-rose-400 hover:bg-rose-500/20' : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Read</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/admin/broadcast')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
              isDark ? 'bg-sky-500/10 border-sky-500/25 text-sky-400 hover:bg-sky-500/20' : 'bg-sky-50 border-sky-200 text-sky-600 hover:bg-sky-100'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Send Broadcast</span>
          </button>
        </div>
      </div>

      {/* KPI Quick Category Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { key: 'ALL', label: 'Total Alerts', value: counts.all, tone: 'text-blue-500 bg-blue-500/12 border-blue-500/25', icon: Bell },
          { key: 'UNREAD', label: 'Unread Alerts', value: counts.unread, tone: 'text-rose-500 bg-rose-500/12 border-rose-500/25', icon: BellRing },
          { key: 'DEPOSITS', label: 'Deposits & Orders', value: counts.deposits, tone: 'text-emerald-500 bg-emerald-500/12 border-emerald-500/25', icon: ArrowDownLeft },
          { key: 'PAYOUTS', label: 'Payouts & Sell', value: counts.payouts, tone: 'text-purple-500 bg-purple-500/12 border-purple-500/25', icon: ArrowUpRight },
          { key: 'TOOL_SUBMITTED', label: 'Tool Submissions', value: counts.tools, tone: 'text-indigo-500 bg-indigo-500/12 border-indigo-500/25', icon: Link2 },
        ].map((card) => {
          const IconComp = card.icon;
          const isSelected = activeFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setActiveFilter(card.key)}
              className={`rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] ${surfaceCard} ${
                isSelected ? 'ring-2 ring-amber-500 border-amber-500/50' : 'hover:border-slate-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {card.label}
                </span>
                <span className={`w-7 h-7 rounded-xl border flex items-center justify-center ${card.tone}`}>
                  <IconComp className="w-3.5 h-3.5" />
                </span>
              </div>
              <p className="text-2xl font-black mt-2">{card.value}</p>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Tabs */}
      <div className={`rounded-2xl border p-3.5 space-y-3 ${surfaceCard}`}>
        <div className="relative">
          <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by user name, UID, order ID, UTR, UPI app, or alert message..."
            className={`w-full pl-10 pr-9 py-2.5 rounded-xl border text-xs font-medium outline-none transition-colors ${
              isDark
                ? 'bg-[#0B1437] border-slate-700/80 text-white placeholder:text-slate-500 focus:border-amber-500'
                : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-amber-500'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {filterPills.map((pill) => {
            const active = activeFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setActiveFilter(pill.key)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                    : isDark
                      ? 'bg-[#0B1437]/80 border-slate-800 text-slate-300 hover:border-slate-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    active ? 'bg-slate-950/15 text-slate-950' : isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Master-Detail Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Feed List (hidden on mobile when inspecting detail) */}
        <div
          className={`lg:col-span-5 rounded-2xl border overflow-hidden ${surfaceCard} ${
            mobileDetailOpen ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className={`px-4 py-3 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
            <span className="text-xs font-black uppercase tracking-wider">
              Notifications Feed ({filteredNotifications.length})
            </span>
            <span className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Click any item to inspect
            </span>
          </div>

          <div className={`max-h-[680px] overflow-y-auto divide-y ${isDark ? 'divide-slate-800/70' : 'divide-slate-100'}`}>
            {loading ? (
              <div className="p-8 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-amber-500" />
                <span>Loading notifications...</span>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="p-10 text-center flex flex-col items-center gap-2">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${subSurface}`}>
                  <Inbox className="w-6 h-6 text-slate-400" />
                </div>
                <p className="text-sm font-bold mt-1">No matching notifications</p>
                <p className={`text-xs max-w-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {searchQuery || activeFilter !== 'ALL'
                    ? 'Try clearing your search or switching to All Alerts.'
                    : 'Live order picks, deposit proofs, withdrawals, cash-outs, and tool submissions will appear here automatically.'}
                </p>
              </div>
            ) : (
              filteredNotifications.map((n) => {
                const meta = getNotifMeta(n.type);
                const MetaIcon = meta.icon;
                const isSelected = selectedNotif?.id === n.id;

                return (
                  <div
                    key={n.id}
                    onClick={() => handleSelectNotif(n)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectNotif(n);
                      }
                    }}
                    className={`p-4 cursor-pointer transition-all flex items-start gap-3 ${
                      isSelected
                        ? isDark
                          ? 'bg-amber-500/12 border-l-4 border-l-amber-500'
                          : 'bg-amber-50 border-l-4 border-l-amber-500'
                        : !n.read
                          ? isDark
                            ? 'bg-blue-500/8 hover:bg-slate-800/50'
                            : 'bg-blue-50/60 hover:bg-slate-50'
                          : isDark
                            ? 'hover:bg-slate-800/40'
                            : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.iconBg}`}>
                      <MetaIcon className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {!n.read && <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />}
                          <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                          {Number(n.packageAmount || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-500/15 text-emerald-500">
                              ₹{Number(n.packageAmount).toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                        <span className={`text-[10px] font-semibold shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>

                      <p className="text-xs font-extrabold mt-1.5 line-clamp-1">{n.title}</p>
                      <p className={`text-xs mt-0.5 line-clamp-2 leading-snug ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                        {n.message}
                      </p>

                      <div className="flex items-center justify-between gap-2 mt-2">
                        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                          {n.selectedTool && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/12 text-indigo-400 text-[10px] font-bold">
                              {n.selectedTool}
                            </span>
                          )}
                          {n.orderId && (
                            <span className={`font-mono text-[10px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              #{n.orderId}
                            </span>
                          )}
                          {n.proofUrl && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-500 text-[10px] font-bold">
                              <ImageIcon className="w-2.5 h-2.5" /> Slip
                            </span>
                          )}
                        </div>

                        <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-amber-500 shrink-0">
                          <span>View</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Full Detail Inspector Panel */}
        <div
          className={`lg:col-span-7 rounded-2xl border overflow-hidden lg:sticky lg:top-20 ${surfaceCard} ${
            mobileDetailOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          {!selectedNotif ? (
            <div className="p-12 text-center flex flex-col items-center justify-center gap-3">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${subSurface}`}>
                <Bell className="w-7 h-7 text-slate-400" />
              </div>
              <p className="text-sm font-black">Select a notification</p>
              <p className={`text-xs max-w-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Pick any notification from the feed to inspect customer details, order ID, UTR reference, payout tool, receipt slip, and direct actions.
              </p>
            </div>
          ) : (() => {
            const meta = getNotifMeta(selectedNotif.type);
            const MetaIcon = meta.icon;
            const displayName = resolvedUser?.fullName || selectedNotif.userName || 'FamPay User';
            const displayUid = resolvedUser?.uid || selectedNotif.userUid || selectedNotif.userId || '-';
            const hasAmount = Number(selectedNotif.packageAmount || 0) > 0;

            return (
              <div>
                {/* Inspector Header */}
                <div className={`p-4 sm:p-5 border-b flex items-start justify-between gap-3 ${isDark ? 'border-slate-800 bg-[#0D173A]' : 'border-slate-100 bg-slate-50/70'}`}>
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileDetailOpen(false)}
                      className={`lg:hidden p-2 rounded-xl border shrink-0 ${
                        isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
                      }`}
                      title="Back to list"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>

                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${meta.iconBg}`}>
                      <MetaIcon className="w-5 h-5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            selectedNotif.read
                              ? isDark
                                ? 'bg-slate-800 text-slate-400'
                                : 'bg-slate-200 text-slate-600'
                              : 'bg-amber-500/20 text-amber-500'
                          }`}
                        >
                          {selectedNotif.read ? 'Read' : 'Unread'}
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-black tracking-tight mt-1">{selectedNotif.title}</h3>
                      <p className={`text-[11px] flex items-center gap-1.5 mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatFullDate(selectedNotif.createdAt)}</span>
                        <span>({formatRelativeTime(selectedNotif.createdAt)})</span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyAction === `del-${selectedNotif.id}`}
                    onClick={() => handleDeleteOne(selectedNotif.id)}
                    className={`p-2 rounded-xl border shrink-0 transition-all active:scale-95 ${
                      isDark
                        ? 'bg-rose-500/10 border-rose-500/25 text-rose-400 hover:bg-rose-500/20'
                        : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                    }`}
                    title="Delete Notification"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Body */}
                <div className="p-4 sm:p-5 space-y-4">
                  {/* Full Message Card */}
                  <div className={`rounded-2xl border p-4 ${subSurface}`}>
                    <p className={`text-[10px] font-black uppercase tracking-wider mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      Alert Message
                    </p>
                    <p className="text-sm font-semibold leading-relaxed">{selectedNotif.message}</p>
                  </div>

                  {/* Structured Data Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Customer Block */}
                    <div className={`rounded-2xl border p-3.5 ${subSurface}`}>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          <User className="w-3 h-3" /> Customer Account
                        </span>
                        {resolvedUser?.status && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${
                              resolvedUser.status === 'active'
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-rose-500/15 text-rose-500'
                            }`}
                          >
                            {resolvedUser.status}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-black truncate">{displayName}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono text-xs font-bold text-blue-500 truncate">{displayUid}</span>
                        {displayUid !== '-' && (
                          <button
                            type="button"
                            onClick={() => handleCopy('User UID', displayUid)}
                            className="p-1 rounded-md hover:bg-blue-500/15 text-blue-500"
                            title="Copy UID"
                          >
                            {copiedKey === 'User UID' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          </button>
                        )}
                      </div>
                      {(resolvedUser?.mobile || resolvedUser?.email) && (
                        <p className={`text-[11px] mt-1 truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          {[resolvedUser?.mobile, resolvedUser?.email].filter(Boolean).join(' • ')}
                        </p>
                      )}
                      {resolvedUser && (
                        <p className="text-[11px] font-bold text-emerald-500 mt-1 flex items-center gap-1">
                          <Wallet className="w-3 h-3" />
                          <span>Wallet: ₹{Number(resolvedUser.inrBalance || 0).toLocaleString('en-IN')}</span>
                          {Number(resolvedUser.usdtBalance || 0) > 0 && (
                            <span className="text-sky-400 ml-1">• {Number(resolvedUser.usdtBalance).toFixed(2)} USDT</span>
                          )}
                        </p>
                      )}
                    </div>

                    {/* Amount & Mode Block */}
                    <div className={`rounded-2xl border p-3.5 ${subSurface}`}>
                      <span className={`text-[10px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        Transaction Amount & Mode
                      </span>
                      {hasAmount ? (
                        <p className="text-2xl font-black text-emerald-500">
                          {selectedNotif.mode === 'USDT'
                            ? `${Number(selectedNotif.packageAmount).toLocaleString('en-IN')} USDT`
                            : `₹${Number(selectedNotif.packageAmount).toLocaleString('en-IN')}`}
                        </p>
                      ) : (
                        <p className="text-sm font-bold text-indigo-400">Account / Verification Event</p>
                      )}
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-lg bg-blue-500/15 text-blue-400 text-[11px] font-black uppercase">
                          {selectedNotif.mode || 'UPI'}
                        </span>
                        {selectedNotif.orderId && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-500/15 text-xs font-mono font-bold">
                            <Hash className="w-3 h-3 opacity-70" />
                            <span>{selectedNotif.orderId}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy('Order ID', selectedNotif.orderId)}
                              className="ml-0.5 hover:text-amber-500"
                              title="Copy Order ID"
                            >
                              {copiedKey === 'Order ID' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Payment App / Tool Used */}
                    {(selectedNotif.selectedTool || selectedNotif.mode) && (
                      <div className={`rounded-2xl border p-3.5 ${subSurface}`}>
                        <span className={`text-[10px] font-black uppercase tracking-wider block mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          Payment App / Tool Used
                        </span>
                        <div className="flex items-center gap-2.5">
                          <PartnerAppIcon
                            id={selectedNotif.selectedTool || selectedNotif.mode}
                            name={selectedNotif.selectedTool || selectedNotif.mode}
                            accountType={String(selectedNotif.mode).toUpperCase() === 'BANK' ? 'BANK' : 'UPI'}
                            className="w-9 h-9"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-black truncate">
                              {selectedNotif.selectedTool || 'Standard UPI / Channel'}
                            </p>
                            <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              Channel Mode: {selectedNotif.mode || 'UPI'}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* UTR / Account Reference */}
                    {selectedNotif.utr && (
                      <div className={`rounded-2xl border p-3.5 ${subSurface}`}>
                        <span className={`text-[10px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          UTR / Reference / Payout Handle
                        </span>
                        <div className="flex items-center justify-between gap-2 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-2">
                          <span className="font-mono text-xs sm:text-sm font-black text-emerald-500 break-all">
                            {selectedNotif.utr}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('UTR / Reference', selectedNotif.utr)}
                            className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-500 shrink-0"
                            title="Copy UTR"
                          >
                            {copiedKey === 'UTR / Reference' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Receipt / Transaction Slip Image Viewer */}
                  {selectedNotif.proofUrl && (
                    <div className={`rounded-2xl border p-4 space-y-2.5 ${subSurface}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          <ImageIcon className="w-3.5 h-3.5 text-emerald-500" /> Submitted Payment Slip
                        </span>
                        <button
                          type="button"
                          onClick={() => setZoomProofUrl(selectedNotif.proofUrl)}
                          className="text-xs font-bold text-blue-500 hover:underline flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Zoom Fullscreen</span>
                        </button>
                      </div>

                      <div
                        onClick={() => setZoomProofUrl(selectedNotif.proofUrl)}
                        className="rounded-xl overflow-hidden border border-slate-700/50 bg-black/40 cursor-zoom-in"
                      >
                        <img
                          src={selectedNotif.proofUrl}
                          alt="Transaction Proof Slip"
                          className="w-full max-h-80 object-contain mx-auto"
                        />
                      </div>
                    </div>
                  )}

                  {/* Quick Action Buttons */}
                  <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => navigate(meta.actionPath)}
                      className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>{meta.actionLabel}</span>
                      <ExternalLink className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('/admin/users')}
                      className={`py-3 px-4 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-95 ${
                        isDark ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-white' : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <User className="w-4 h-4 text-blue-500" />
                      <span>Open Users</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Fullscreen Proof Image Zoom Modal */}
      {zoomProofUrl && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in"
            onClick={() => setZoomProofUrl('')}
          >
            <div
              className="relative max-w-3xl w-full rounded-2xl bg-[#0B1437] border border-slate-700 p-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-2 pb-2 border-b border-slate-800">
                <span className="text-xs font-black text-white">Transaction Receipt Proof</span>
                <button
                  type="button"
                  onClick={() => setZoomProofUrl('')}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img
                src={zoomProofUrl}
                alt="Zoomed Payment Receipt"
                className="w-full max-h-[80vh] object-contain mt-2 rounded-xl"
              />
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
