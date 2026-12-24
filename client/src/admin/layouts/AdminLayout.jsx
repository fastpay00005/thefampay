import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { apiService } from '../../services/apiService';
import { playAdminAlertTone } from '../../utils/soundEffects';
import { subscribeToWebPush, isWebPushSupported } from '../../utils/pushNotifications';
import { FamBirdLogo } from '../../components/common/BrandIcons';
import { ModalPortal } from '../../components/common/ModalPortal';
import { 
  LayoutDashboard, Users, ArrowLeftRight, 
  ArrowDownLeft, ArrowUpRight, Bell, ReceiptText, 
  SlidersHorizontal, ChevronLeft, ChevronRight, LogOut, 
  Menu, X, Shield, CheckCircle2,
  ChevronDown, Landmark, ShieldCheck, Megaphone, Wrench, Sparkles, ExternalLink, Gift,
  Eye, WalletCards, Clock, Sun, Moon, UserCheck, Coins, ClipboardCheck, Radio, RefreshCw, Settings, Smartphone
} from 'lucide-react';

const ADMIN_NOTIF_BADGE_META = {
  ORDER_PICKED: { label: 'Order Picked', cls: 'bg-amber-500/15 text-amber-500' },
  DEPOSIT_SUBMITTED: { label: 'Deposit Proof', cls: 'bg-emerald-500/15 text-emerald-500' },
  ORDER_CANCELLED: { label: 'Cancelled', cls: 'bg-rose-500/15 text-rose-500' },
  WITHDRAWAL_REQUEST: { label: 'Withdrawal', cls: 'bg-sky-500/15 text-sky-500' },
  SELL_REQUEST: { label: 'Cash Out', cls: 'bg-purple-500/15 text-purple-500' },
  TOOL_SUBMITTED: { label: 'Tool Link', cls: 'bg-indigo-500/15 text-indigo-400' },
};

const getNotifBadgeMeta = (type) =>
  ADMIN_NOTIF_BADGE_META[String(type || '').toUpperCase()] || {
    label: 'System Alert',
    cls: 'bg-blue-500/15 text-blue-500',
  };

export const AdminLayout = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark, toggleTheme } = useAdminTheme();
  const { allUsers, transactions, loadAdminData, showToast, appName, isFamApp } = useApp();
  const currentAppName = appName || 'The FamPay';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [bgPushEnabled, setBgPushEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('fampay_admin_bg_push_enabled') === '1' && 'Notification' in window && Notification.permission === 'granted';
  });
  const [enablingBgPush, setEnablingBgPush] = useState(false);
  const [testingBgPush, setTestingBgPush] = useState(false);
  const sidebarNavRef = useRef(null);

  // Live Admin Order & Deposit Notification Center
  const [adminNotifs, setAdminNotifs] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [livePushToast, setLivePushToast] = useState(null);
  const [inspectedNotif, setInspectedNotif] = useState(null);
  const latestNotifIdRef = useRef(null);
  const mobileBellRef = useRef(null);
  const desktopBellRef = useRef(null);


  const fetchAdminNotifs = async (isInitial = false) => {
    try {
      const res = await apiService.adminGetNotifications();
      if (res?.success && Array.isArray(res.notifications)) {
        setAdminNotifs(res.notifications);
        setUnreadNotifCount(Number(res.unreadCount || 0));
        const newest = res.notifications[0];
        if (newest && latestNotifIdRef.current && newest.id !== latestNotifIdRef.current && !newest.read) {
          setLivePushToast(newest);
          playAdminAlertTone();
          setTimeout(() => {
            setLivePushToast(prev => (prev?.id === newest.id ? null : prev));
          }, 9000);
        }
        if (newest) {
          latestNotifIdRef.current = newest.id;
        } else if (isInitial) {
          latestNotifIdRef.current = 'EMPTY';
        }
      }
    } catch {}
  };

  useEffect(() => {
    loadAdminData();
    fetchAdminNotifs(true);

    const syncAdminBgPush = () => {
      if (!isWebPushSupported()) return;
      let adminId = '';
      try {
        adminId = JSON.parse(localStorage.getItem('fampay_admin_user') || '{}')?.id || '';
      } catch {}
      if (Notification.permission === 'granted' && localStorage.getItem('fampay_admin_bg_push_enabled') !== '0') {
        subscribeToWebPush({
          role: 'ADMIN',
          userId: adminId,
          requestPermission: false
        }).then((r) => {
          if (r?.success) {
            localStorage.setItem('fampay_admin_bg_push_enabled', '1');
            setBgPushEnabled(true);
          }
        }).catch(() => {});
      }
    };

    syncAdminBgPush();
    const timer = setInterval(() => fetchAdminNotifs(false), 8000);
    const pushSyncTimer = setInterval(syncAdminBgPush, 5 * 60 * 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        fetchAdminNotifs(false);
        syncAdminBgPush();
      }
    };
    const handleSync = (e) => {
      if (e?.detail && Array.isArray(e.detail.notifications)) {
        setAdminNotifs(e.detail.notifications);
        setUnreadNotifCount(Number(e.detail.unreadCount || 0));
      } else {
        fetchAdminNotifs(false);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('fampay:admin-notifs-updated', handleSync);
    return () => {
      clearInterval(timer);
      clearInterval(pushSyncTimer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('fampay:admin-notifs-updated', handleSync);
    };
  }, [loadAdminData]);

  const handleOpenNotifDetail = async (notif) => {
    setNotifDropdownOpen(false);
    setLivePushToast(null);
    setInspectedNotif(null);
    if (notif?.id && !notif.read) {
      setAdminNotifs(prev => prev.map(n => (n.id === notif.id ? { ...n, read: true } : n)));
      setUnreadNotifCount(prev => Math.max(0, prev - 1));
      apiService.adminMarkNotificationRead(notif.id).catch(() => {});
    }
    const notifType = String(notif?.type || '').toUpperCase();
    if (notifType === 'TOOL_SUBMITTED' || notifType.includes('TOOL') || notifType.includes('UPI')) {
      navigate('/admin/upi-review');
      return;
    }
    navigate(notif?.id ? `/admin/notifications?id=${encodeURIComponent(notif.id)}` : '/admin/notifications');
  };

  const handleMarkAllNotifsRead = async () => {
    await apiService.adminMarkAllNotificationsRead();
    fetchAdminNotifs(false);
  };

  const handleEnableBgPush = async () => {
    setEnablingBgPush(true);
    try {
      const res = await subscribeToWebPush({ role: 'ADMIN', requestPermission: true });
      if (res?.success) {
        localStorage.setItem('fampay_admin_bg_push_enabled', '1');
        setBgPushEnabled(true);
        showToast?.('Background lockscreen alerts enabled for Admin!', 'success');
      } else if (res?.reason === 'denied') {
        showToast?.('Notification permission blocked in browser/app settings.', 'error');
      } else if (res?.reason === 'missing_vapid') {
        showToast?.('Server push key missing — check VAPID config on backend.', 'error');
      } else {
        showToast?.('Could not enable background push on this browser.', 'info');
      }
    } finally {
      setEnablingBgPush(false);
    }
  };

  const handleDisableBgPush = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) await sub.unsubscribe().catch(() => {});
      }
    } catch {}
    localStorage.setItem('fampay_admin_bg_push_enabled', '0');
    setBgPushEnabled(false);
    showToast?.('Background push turned off.', 'info');
  };

  const handleTestBgPush = async () => {
    setTestingBgPush(true);
    try {
      const r = await apiService.testPush({ role: 'ADMIN' });
      if (r?.success && r?.sent > 0) {
        showToast?.(`Test alert sent to ${r.sent} device(s)!`, 'success');
      } else if (r?.success === false && r?.message) {
        showToast?.(r.message, 'error');
      } else {
        const subRes = await subscribeToWebPush({ role: 'ADMIN', requestPermission: true });
        if (!subRes?.success) {
          showToast?.(`Push subscription failed (${subRes?.reason || 'permission denied'}).`, 'error');
          return;
        }
        const retry = await apiService.testPush({ role: 'ADMIN' });
        if (retry?.success && retry?.sent > 0) {
          showToast?.(`Test alert sent to ${retry.sent} device(s)!`, 'success');
        } else {
          showToast?.(retry?.message || 'Push synced, but no active endpoint received it. Check browser notification settings.', 'info');
        }
      }
    } catch {
      showToast?.('Failed to send test push alert.', 'error');
    } finally {
      setTestingBgPush(false);
    }
  };

  const renderNotifPopupInner = () => (
    <>
      <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0 ${
        isDark ? 'border-slate-800 bg-[#0D1527]/70' : 'border-slate-100 bg-slate-50/80'
      }`}>
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <span className="text-xs font-black tracking-tight">Live Alerts</span>
          {unreadNotifCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black">
              {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {unreadNotifCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllNotifsRead}
              className="px-2 py-1 rounded-lg bg-blue-500/12 hover:bg-blue-500/20 text-blue-500 text-[10px] font-extrabold transition-colors"
            >
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={() => setNotifDropdownOpen(false)}
            className={`p-1.5 rounded-lg border transition-colors ${
              isDark ? 'border-slate-700/80 text-slate-400 hover:text-white hover:bg-slate-800' : 'border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
            aria-label="Close alerts popup"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {isWebPushSupported() && (
        <div className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 shrink-0 ${
          bgPushEnabled
            ? (isDark ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-emerald-50/80 border-emerald-200/80')
            : (isDark ? 'bg-amber-500/10 border-amber-500/20' : 'bg-amber-50/80 border-amber-200/80')
        }`}>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full shrink-0 ${bgPushEnabled ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`} />
              <span className="text-[11px] font-black truncate">
                {bgPushEnabled ? 'Background Push: Active' : 'Background Push: Off'}
              </span>
            </div>
            <p className={`text-[10px] truncate mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {bgPushEnabled ? 'Lockscreen alerts active on this device' : 'Enable to get alerts even when app is closed'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {bgPushEnabled ? (
              <>
                <button
                  type="button"
                  disabled={testingBgPush}
                  onClick={handleTestBgPush}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black transition-all active:scale-95 disabled:opacity-50"
                >
                  {testingBgPush ? 'Sending...' : 'Test Alert'}
                </button>
                <button
                  type="button"
                  onClick={handleDisableBgPush}
                  className="px-2 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 text-[10px] font-black transition-all active:scale-95"
                >
                  Turn Off
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={enablingBgPush}
                onClick={handleEnableBgPush}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-black text-[10px] font-black transition-all active:scale-95 disabled:opacity-50"
              >
                {enablingBgPush ? 'Enabling...' : 'Enable BG Push'}
              </button>
            )}
          </div>
        </div>
      )}

      <div className={`flex-1 min-h-0 max-h-72 sm:max-h-80 overflow-y-auto divide-y ${
        isDark ? 'divide-slate-800/80' : 'divide-slate-100'
      }`}>
        {adminNotifs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No notifications yet.
          </div>
        ) : (
          adminNotifs.slice(0, 15).map((n) => {
            const badgeMeta = getNotifBadgeMeta(n.type);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => handleOpenNotifDetail(n)}
                className={`w-full text-left p-3 transition-colors flex items-start gap-2.5 ${
                  !n.read
                    ? (isDark ? 'bg-blue-500/10 hover:bg-blue-500/15' : 'bg-blue-50/70 hover:bg-blue-50')
                    : (isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50')
                }`}
              >
                <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${!n.read ? 'bg-amber-500' : 'bg-transparent'}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${badgeMeta.cls}`}>
                        {badgeMeta.label}
                      </span>
                      {n.selectedTool && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-500/15 text-indigo-400">
                          {n.selectedTool}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {new Date(n.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs font-bold mt-1 line-clamp-2 leading-snug">{n.message}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-1" />
              </button>
            );
          })
        )}
      </div>

      <div className={`px-3 py-2.5 border-t shrink-0 ${isDark ? 'border-slate-800 bg-[#0D1527]/50' : 'border-slate-100 bg-slate-50/60'}`}>
        <button
          type="button"
          onClick={() => {
            setNotifDropdownOpen(false);
            navigate('/admin/notifications');
          }}
          className="w-full py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-500 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all active:scale-95"
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Open Notifications Center</span>
        </button>
      </div>
    </>
  );

  // Preserve sidebar scroll position across navigation and clicks
  useEffect(() => {
    if (sidebarNavRef.current) {
      const savedScroll = sessionStorage.getItem('fampay_admin_sidebar_scroll');
      if (savedScroll !== null) {
        sidebarNavRef.current.scrollTop = Number(savedScroll);
      }
      // Ensure the active link remains visible without jumping
      const activeElement = sidebarNavRef.current.querySelector('[data-active="true"]');
      if (activeElement) {
        activeElement.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      }
    }
  }, [location.pathname, location.search]);

  const handleAdminLogout = () => {
    localStorage.removeItem('fampay_admin_token');
    localStorage.removeItem('fampay_admin_user');
    navigate('/admin/login');
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadAdminData();
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const pendingDepositsCount = transactions.filter(t => t.type === 'DEPOSIT' && t.status === 'PENDING').length;
  const pendingWithdrawalsCount = transactions.filter(t => t.type === 'WITHDRAWAL' && t.status === 'PENDING').length;
  const realUsersCount = allUsers.filter(u => !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(u.role)).length;

  // Accurate active state helper (distinguishes /admin from /admin?filter=buy and /admin?filter=sell)
  const isNavActive = (path, filterParam = null) => {
    if (Array.isArray(path)) {
      return path.some((p) => isNavActive(p));
    }
    if (filterParam) {
      const currentFilter = new URLSearchParams(location.search).get('filter');
      return location.pathname === '/admin' && currentFilter === filterParam;
    }
    if (path === '/admin') {
      const currentFilter = new URLSearchParams(location.search).get('filter');
      return location.pathname === '/admin' && !currentFilter;
    }
    return location.pathname.startsWith(path);
  };

  // Derive dynamic page title for top header
  const getHeaderMeta = () => {
    const path = location.pathname;
    const filter = new URLSearchParams(location.search).get('filter');
    if (path === '/admin') {
      if (filter === 'buy') return { title: 'Buy Orders', desc: 'Live user token purchase orders' };
      if (filter === 'sell') return { title: 'Sell Orders', desc: 'Live user token sell orders' };
      return { title: 'Overview', desc: 'Live users, reserves & platform activity' };
    }
    if (path === '/admin/users') return { title: 'Users', desc: 'Manage accounts, balances, locks & permissions' };
    if (path === '/admin/deposits') return { title: 'Deposits', desc: 'Verify payment proofs & approve INR/USDT deposits' };
    if (path === '/admin/withdrawals') return { title: 'Withdrawals', desc: 'Process user payout requests' };
    if (path === '/admin/sell-requests') return { title: 'Sell Requests', desc: 'Process token cash-outs & refunds' };
    if (path === '/admin/upi-review') return { title: 'UPI & Tools', desc: 'Approve, relink or manage user payout tools' };
    if (path === '/admin/channels') return { title: 'Payment Channels', desc: 'Manage UPI, IMPS & Crypto deposit orders' };
    if (path === '/admin/tasks') return { title: 'Tasks', desc: 'Create tasks & review user submissions' };
    if (path === '/admin/banners') return { title: 'Banners & Popups', desc: 'Manage home banners & announcement popups' };
    if (path === '/admin/spin') return { title: 'Lucky Spin', desc: 'Spin price, free spins & prize settings' };
    if (path === '/admin/maintenance') return { title: 'Maintenance Mode', desc: 'Schedule downtime & user maintenance notice' };
    if (path === '/admin/broadcast') return { title: 'Broadcasts', desc: 'Send alerts to all or selected users' };
    if (path === '/admin/notifications') return { title: 'Notifications', desc: 'Live order alerts, deposit slips, payouts & tool links' };
    if (path === '/admin/settings') return { title: 'Settings', desc: 'Rates, commission, theme, 2FA & support links' };
    if (path === '/admin/security') return { title: 'Security & Logs', desc: 'Suspicious activity, admin audit trail & login history' };
    if (path === '/admin/transactions') return { title: 'Transactions', desc: 'Complete history of settled transactions' };
    if (path === '/admin/sell-users') return { title: 'Sell Access', desc: 'Enable or pause Cash Out access for users' };
    if (path === '/admin/rewards' || path === '/admin/daily-rewards') return { title: 'Daily Rewards & Leaderboard', desc: 'Daily deposit tiers, live leaderboard & instant INR rewards' };
    if (path === '/admin/sub-admins') return { title: 'Team & Roles', desc: 'Manage sub-admins & access permissions' };
    return { title: 'Admin Panel', desc: `${currentAppName} Management` };
  };

  const headerMeta = getHeaderMeta();

  let currentAdminUser = {};
  try {
    currentAdminUser = JSON.parse(localStorage.getItem('fampay_admin_user') || '{}');
  } catch {}
  const isFullAdminUser = !currentAdminUser?.role || currentAdminUser.role === 'ADMIN' || currentAdminUser.role === 'SUPER_ADMIN';
  const adminDisplayName = currentAdminUser?.fullName || (isFullAdminUser ? 'Super Admin' : 'Sub-Admin');
  const adminRoleLabel = isFullAdminUser ? 'Super Admin' : 'Sub-Admin';
  const adminPerms = Array.isArray(currentAdminUser?.permissions) ? currentAdminUser.permissions : [];
  const hasPerm = (perm) => {
    if (isFullAdminUser) return true;
    if (perm === 'FULL') return false;
    return adminPerms.includes(perm);
  };

  // Navigation Structure organized by functional sections (RBAC-filtered)
  const navSections = [
    {
      title: 'OVERVIEW',
      items: [
        { to: '/admin', icon: LayoutDashboard, iconTone: 'text-indigo-500 bg-indigo-500/12', label: 'Dashboard', isActive: isNavActive('/admin'), show: true },
        { to: '/admin/transactions', icon: ReceiptText, iconTone: 'text-sky-500 bg-sky-500/12', label: 'Transactions', isActive: isNavActive('/admin/transactions'), show: hasPerm('TRANSACTIONS') || hasPerm('FINANCE') },
        { to: (hasPerm('USERS') || hasPerm('DEPOSIT')) ? '/admin/users' : '/admin/sell-users', icon: Users, iconTone: 'text-blue-500 bg-blue-500/12', label: 'Users & Access', badge: realUsersCount > 0 ? realUsersCount : null, isActive: isNavActive(['/admin/users', '/admin/sell-users', '/admin/sub-admins']), show: hasPerm('USERS') || hasPerm('DEPOSIT') || hasPerm('SELL_ACCESS') },
      ].filter(i => i.show)
    },
    {
      title: 'ORDERS & PAYOUTS',
      items: [
        { 
          to: '/admin/deposits', 
          icon: ArrowDownLeft, 
          iconTone: 'text-emerald-500 bg-emerald-500/12',
          label: 'Deposits', 
          badge: pendingDepositsCount > 0 ? pendingDepositsCount : null,
          badgeColor: 'bg-emerald-500 text-white animate-pulse',
          isActive: isNavActive('/admin/deposits'),
          show: hasPerm('DEPOSIT')
        },
        { 
          to: '/admin/withdrawals', 
          icon: ArrowUpRight, 
          iconTone: 'text-orange-500 bg-orange-500/12',
          label: 'Withdrawals & Sell', 
          badge: pendingWithdrawalsCount > 0 ? pendingWithdrawalsCount : null,
          badgeColor: 'bg-amber-500 text-white animate-pulse',
          isActive: isNavActive(['/admin/withdrawals', '/admin/sell-requests']),
          show: hasPerm('WITHDRAWAL')
        },
      ].filter(i => i.show)
    },
    {
      title: 'TOOLS & CHANNELS',
      items: [
        { to: '/admin/upi-review', icon: WalletCards, iconTone: 'text-cyan-500 bg-cyan-500/12', label: 'UPI & Tools', isActive: isNavActive('/admin/upi-review'), show: hasPerm('UPI_TOOLS') || hasPerm('WITHDRAWAL') },
        { to: '/admin/channels', icon: Landmark, iconTone: 'text-blue-500 bg-blue-500/12', label: 'Payment Channels', isActive: isNavActive('/admin/channels'), show: hasPerm('CHANNELS') },
        { to: '/admin/tasks', icon: ClipboardCheck, iconTone: 'text-teal-500 bg-teal-500/12', label: 'Tasks', isActive: isNavActive('/admin/tasks'), show: hasPerm('TASKS') || hasPerm('DEPOSIT') },
      ].filter(i => i.show)
    },
    {
      title: 'SYSTEM',
      items: [
        { to: '/admin/rewards', icon: Gift, iconTone: 'text-pink-500 bg-pink-500/12', label: 'Rewards & Spin', isActive: isNavActive(['/admin/rewards', '/admin/daily-rewards', '/admin/spin']), show: hasPerm('REWARDS') },
        { to: '/admin/notifications', icon: Bell, iconTone: 'text-amber-500 bg-amber-500/12', label: 'Alerts & Marketing', badge: unreadNotifCount > 0 ? unreadNotifCount : null, badgeColor: 'bg-rose-500 text-white animate-pulse', isActive: isNavActive(['/admin/notifications', '/admin/broadcast', '/admin/banners']), show: hasPerm('SUPPORT') || hasPerm('MARKETING') || hasPerm('DEPOSIT') || hasPerm('WITHDRAWAL') },
        { to: '/admin/settings', icon: SlidersHorizontal, iconTone: 'text-slate-400 bg-slate-500/12', label: 'Settings & Security', isActive: isNavActive(['/admin/settings', '/admin/maintenance', '/admin/security']), show: hasPerm('SETTINGS') },
      ].filter(i => i.show)
    }
  ].filter(s => s.items.length > 0);

  const renderNavLinks = (onItemClick) => (
    <div className="space-y-4">
      {navSections.map((section, sIdx) => (
        <div key={sIdx} className="space-y-1">
          {/* Section Header */}
          {!isCollapsed && (
            <div className="px-3 pb-1 text-[10px] font-black tracking-wider uppercase text-slate-400/80">
              {section.title}
            </div>
          )}

          {section.items.map((item) => {
            const Icon = item.icon;
            const active = item.isActive;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onItemClick}
                data-active={active ? 'true' : undefined}
                title={isCollapsed ? item.label : undefined}
                className={`relative flex items-center ${isCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'} rounded-xl text-xs font-bold transition-all group ${
                  active 
                    ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-lg shadow-blue-600/30 font-black ring-1 ring-white/30' 
                    : isDark 
                      ? 'text-slate-400 hover:text-white hover:bg-slate-800/60' 
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <div className={`flex items-center ${isCollapsed ? 'gap-0' : 'gap-3'} min-w-0`}>
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    active 
                      ? 'bg-white/20 text-white' 
                      : item.iconTone || (isDark 
                        ? 'bg-slate-800 text-slate-400 group-hover:text-white group-hover:bg-slate-700' 
                        : 'bg-slate-100 text-slate-600 group-hover:text-slate-900 group-hover:bg-slate-200')
                  }`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  {!isCollapsed && (
                    <span className="truncate">{item.label}</span>
                  )}
                </div>

                {!isCollapsed && item.badge !== null && item.badge !== undefined && (
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                    item.badgeColor || (isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700')
                  }`}>
                    {item.badge}
                  </span>
                )}

                {/* Collapsed Badge Dot Indicator */}
                {isCollapsed && item.badge !== null && item.badge !== undefined && (
                  <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                )}
              </NavLink>
            );
          })}

          {/* Special Sub-section for Orders under Finances & Orders */}
          {sIdx === 1 && !isCollapsed && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setOrdersOpen(!ordersOpen)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                  isNavActive('/admin', 'buy') || isNavActive('/admin', 'sell')
                    ? 'text-blue-500 font-extrabold bg-blue-500/10'
                    : isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800/40' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    isNavActive('/admin', 'buy') || isNavActive('/admin', 'sell')
                      ? 'bg-blue-500/20 text-blue-500'
                      : isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-600'
                  }`}>
                    <ArrowLeftRight className="w-4 h-4" />
                  </div>
                  <span>Trade Orders</span>
                </div>
                {ordersOpen ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
              </button>

              {ordersOpen && (
                <div className="pl-10 pr-2 py-1 space-y-1">
                  <NavLink
                    to="/admin?filter=buy"
                    onClick={onItemClick}
                    data-active={isNavActive('/admin', 'buy') ? 'true' : undefined}
                    className={`block px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                      isNavActive('/admin', 'buy')
                        ? 'bg-blue-600 text-white font-black shadow-xs'
                        : isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800/40' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    Buy Orders
                  </NavLink>
                  <NavLink
                    to="/admin?filter=sell"
                    onClick={onItemClick}
                    data-active={isNavActive('/admin', 'sell') ? 'true' : undefined}
                    className={`block px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                      isNavActive('/admin', 'sell')
                        ? 'bg-purple-600 text-white font-black shadow-xs'
                        : isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800/40' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    Sell Orders
                  </NavLink>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <div className={`min-h-screen w-full max-w-full overflow-x-hidden flex flex-col lg:flex-row font-sans transition-colors duration-200 ${
      isDark ? 'bg-[#080E1E] text-slate-100' : 'bg-[#F4F6F9] text-slate-900'
    }`}>
      
      {/* ======================================================== */}
      {/* 1. DESKTOP SIDEBAR (FIXED TO SCREEN, NON-SCROLLING)      */}
      {/* ======================================================== */}
      <aside className={`hidden lg:flex fixed top-0 bottom-0 left-0 h-screen flex-col justify-between shrink-0 select-none z-30 border-r transition-all duration-300 ${
        isCollapsed ? 'w-20' : 'w-64'
      } ${
        isDark ? 'bg-[#0D1527] border-[#1E293B]' : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div 
          ref={sidebarNavRef} 
          onScroll={(e) => sessionStorage.setItem('fampay_admin_sidebar_scroll', String(e.currentTarget.scrollTop))}
          className="flex-1 overflow-y-auto no-scrollbar py-5 px-3"
        >
          
          {/* Logo Brand Header & Collapse Toggle */}
          <div className={`px-2 pb-5 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} border-b ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0D0D11] border border-amber-400/30 flex items-center justify-center shadow-lg shadow-amber-500/15 shrink-0">
                <FamBirdLogo className="w-6 h-6" />
              </div>
              {!isCollapsed && (
                <div className="min-w-0">
                  <h1 className={`text-base font-black tracking-tight leading-none truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {currentAppName}
                  </h1>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-500">
                      {adminRoleLabel}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Collapse / Expand Toggle Button */}
            {!isCollapsed && (
              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                className={`p-1.5 rounded-xl border transition-colors ${
                  isDark 
                    ? 'border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white' 
                    : 'border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-900'
                }`}
                title="Collapse Sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Expand Button When Collapsed */}
          {isCollapsed && (
            <div className="pt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                className={`p-2 rounded-xl border transition-colors ${
                  isDark 
                    ? 'border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white' 
                    : 'border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-900'
                }`}
                title="Expand Sidebar"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Navigation Links */}
          <nav className="mt-4">
            {renderNavLinks()}
          </nav>
        </div>

        {/* Sidebar Footer with Admin Profile Avatar */}
        <div className={`p-3 border-t ${isDark ? 'border-slate-800/80 bg-[#0A1020]' : 'border-slate-100 bg-slate-50/70'}`}>
          <div className={`flex items-center ${isCollapsed ? 'justify-center p-1.5' : 'justify-between p-2.5'} rounded-2xl border transition-all ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200/80 shadow-xs'
          }`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black text-sm flex items-center justify-center shadow-sm shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              {!isCollapsed && (
                <div className="leading-tight truncate">
                  <span className={`text-xs font-black block truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {adminDisplayName}
                  </span>
                  <span className="text-[10px] text-emerald-500 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> {adminRoleLabel}
                  </span>
                </div>
              )}
            </div>

            {!isCollapsed && (
              <button
                type="button"
                onClick={handleAdminLogout}
                className={`p-2 rounded-xl border transition-all ${
                  isDark 
                    ? 'border-slate-800 text-slate-400 hover:text-rose-400 hover:bg-slate-800' 
                    : 'border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50'
                }`}
                title="Sign Out Admin"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {notifDropdownOpen && (
        <div
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="fixed inset-0 z-[45] bg-black/50 backdrop-blur-md transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* ======================================================== */}
      {/* 2. MOBILE APP TOP BAR (NATIVE APP FEEL)                  */}
      {/* ======================================================== */}
      <header className={`lg:hidden sticky top-0 z-50 px-3.5 pt-[max(env(safe-area-inset-top,0px),10px)] pb-2.5 flex items-center justify-between gap-2 border-b backdrop-blur-xl transition-colors duration-200 ${
        isDark 
          ? 'bg-[#0B132B]/90 border-slate-800/90 text-white shadow-sm' 
          : 'bg-white/90 border-slate-200/90 text-slate-900 shadow-xs'
      }`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors active:scale-95 ${
              isDark ? 'bg-slate-800/80 border-slate-700/80 text-white hover:bg-slate-800' : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200/70'
            }`}
            aria-label="Open Admin Menu"
          >
            <Menu className="w-4.5 h-4.5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#0D0D11] border border-amber-400/35 flex items-center justify-center shadow-sm shrink-0">
              <FamBirdLogo className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black tracking-tight leading-none truncate">{headerMeta.title}</span>
                <span className="px-1.5 py-0.5 rounded-md bg-blue-500/15 text-blue-500 text-[8px] font-black uppercase tracking-wider shrink-0">
                  {adminRoleLabel}
                </span>
              </div>
              <span className={`text-[10px] font-medium truncate block mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {currentAppName}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Quick Light/Dark Theme Toggle (Mobile) */}
          <button
            type="button"
            onClick={toggleTheme}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all active:scale-95 ${
              isDark ? 'bg-slate-800/80 border-slate-700/80 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-600'
            }`}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Refresh Action Button */}
          <button
            type="button"
            onClick={handleManualRefresh}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all active:scale-95 ${
              isDark ? 'bg-slate-800/80 border-slate-700/80 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
            }`}
            title="Refresh Real-time Data"
            aria-label="Refresh data"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-500' : ''}`} />
          </button>

          {/* Quick Live Order Notifications Button (Mobile) */}
          <div className="relative" ref={mobileBellRef}>
            <button
              type="button"
              onClick={() => setNotifDropdownOpen(true)}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center relative transition-all active:scale-95 ${
                isDark ? 'bg-slate-800/80 border-slate-700/80 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
              title="Live Notifications"
              aria-label="Open notifications"
            >
              <Bell className={`w-4 h-4 ${unreadNotifCount > 0 ? 'text-amber-500 animate-pulse' : ''}`} />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center shadow-sm">
                  {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                </span>
              )}
            </button>

            {notifDropdownOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`fixed left-3 right-3 top-[max(calc(env(safe-area-inset-top,0px)+58px),64px)] max-h-[calc(100dvh-140px)] flex flex-col rounded-2xl border shadow-2xl z-50 overflow-hidden animate-modal-pop lg:hidden ${
                  isDark ? 'bg-[#111C44] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                {renderNotifPopupInner()}
              </div>
            )}
          </div>

        </div>
      </header>

      {/* ======================================================== */}
      {/* 3. MOBILE SLIDE-OVER DRAWER MENU                         */}
      {/* ======================================================== */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-[60] flex">
          {/* Backdrop Overlay */}
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer Body */}
          <div className={`relative w-[285px] max-w-[85vw] h-[100dvh] flex flex-col p-4 shadow-2xl transition-all duration-300 ${
            isDark ? 'bg-[#0D1527] border-r border-slate-800 text-white' : 'bg-white border-r border-slate-200 text-slate-900'
          }`}>
            {/* Drawer Header */}
            <div className="shrink-0 flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#0D0D11] border border-amber-400/30 flex items-center justify-center shadow-sm">
                  <FamBirdLogo className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black">{currentAppName} Admin</h2>
                  <span className="text-[10px] text-blue-500 font-bold uppercase tracking-wider">{adminRoleLabel} Portal</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className={`p-1.5 rounded-lg border transition-colors active:scale-95 ${
                  isDark ? 'border-slate-700 text-slate-400 hover:text-white' : 'border-slate-200 text-slate-500 hover:text-slate-800'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Navigation in Drawer */}
            <nav className="mt-3 flex-1 min-h-0 overflow-y-auto no-scrollbar pr-1">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </nav>

            {/* Drawer Footer */}
            <div className="shrink-0 pt-3 pb-[max(env(safe-area-inset-bottom,0px),8px)] border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleAdminLogout}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold bg-rose-500/10 border border-rose-500/20 text-rose-500 hover:bg-rose-500 hover:text-white transition-all active:scale-95"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out Admin</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 4. MAIN CONTENT AREA & DESKTOP TOP HEADER                */}
      {/* ======================================================== */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
        isCollapsed ? 'lg:pl-20' : 'lg:pl-64'
      }`}>
        
        {/* Desktop Top Header Bar (Sticky at Top) */}
        <header className={`hidden lg:flex sticky top-0 z-50 px-8 py-4 items-center justify-between border-b backdrop-blur-md transition-colors duration-200 ${
          isDark 
            ? 'bg-[#0B132B]/95 border-slate-800' 
            : 'bg-white/95 border-slate-200 shadow-xs'
        }`}>
          <div>
            <h2 className={`text-lg font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {headerMeta.title}
            </h2>
            <p className={`text-xs font-medium mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {headerMeta.desc}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Pending Queue Quick Pill */}
            {(pendingDepositsCount > 0 || pendingWithdrawalsCount > 0) && (
              <button
                type="button"
                onClick={() => navigate(pendingDepositsCount > 0 ? '/admin/deposits' : '/admin/withdrawals')}
                className="px-3 py-2 rounded-xl border border-amber-500/35 bg-amber-500/12 text-amber-500 hover:bg-amber-500/20 flex items-center gap-2 text-xs font-black transition-all active:scale-95"
                title="Open pending review queue"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                <span>
                  {pendingDepositsCount + pendingWithdrawalsCount} Pending Queue
                </span>
              </button>
            )}

            {/* Live User App Theme Indicator & Quick Open */}
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className={`px-3 py-2 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all active:scale-95 ${
                isFamApp
                  ? 'bg-[#F5A623]/15 border-[#F5A623]/40 text-[#F5A623] hover:bg-[#F5A623]/25'
                  : isDark
                  ? 'bg-purple-500/15 border-purple-500/30 text-purple-300 hover:bg-purple-500/25'
                  : 'bg-purple-50 border-purple-200 text-purple-700 hover:bg-purple-100'
              }`}
              title="Open User App in new tab"
            >
              <span className={`w-2 h-2 rounded-full ${isFamApp ? 'bg-[#F5A623]' : 'bg-purple-500'}`} />
              <span>{isFamApp ? 'FamApp Theme' : 'Classic Theme'}</span>
              <ExternalLink className="w-3 h-3 opacity-80" />
            </a>

            {/* Real-time Refresh Button */}
            <button
              type="button"
              onClick={handleManualRefresh}
              className={`px-3 py-2 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all active:scale-95 ${
                isDark 
                  ? 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800' 
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
              title="Reload all Supabase real-time data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-500' : ''}`} />
              <span>Refresh Data</span>
            </button>

            {/* Live Admin Notification Bell + Dropdown */}
            <div className="relative" ref={desktopBellRef}>
              <button
                type="button"
                onClick={() => setNotifDropdownOpen(true)}
                className={`p-2.5 rounded-xl border relative transition-all active:scale-95 ${
                  isDark 
                    ? 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800' 
                    : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                }`}
                title="Live Notifications"
              >
                <Bell className={`w-4 h-4 ${unreadNotifCount > 0 ? 'text-amber-500 animate-pulse' : ''}`} />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                    {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                  </span>
                )}
              </button>

              {notifDropdownOpen && (
                <div className={`absolute right-0 mt-2.5 w-[400px] max-w-[92vw] flex flex-col rounded-2xl border shadow-2xl z-50 overflow-hidden animate-fade-up ${
                  isDark ? 'bg-[#111C44] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                }`}>
                  {renderNotifPopupInner()}
                </div>
              )}
            </div>

            {/* Quick Light/Dark Theme Toggle (Desktop) */}
            <button
              type="button"
              onClick={toggleTheme}
              className={`p-2.5 rounded-xl border transition-all active:scale-95 ${
                isDark
                  ? 'bg-slate-800/60 border-slate-700 text-amber-400 hover:bg-slate-800'
                  : 'bg-amber-50 border-amber-200 text-amber-600 hover:bg-amber-100'
              }`}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Platform Settings Quick Link */}
            <button
              type="button"
              onClick={() => navigate('/admin/settings')}
              className={`p-2.5 rounded-xl border transition-all active:scale-95 ${
                isDark 
                  ? 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800' 
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
              title="Settings & Appearance"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Dynamic Page Outlet Container */}
        <main key={location.pathname} className="p-3 sm:p-6 lg:p-8 max-w-[1600px] w-full min-w-0 overflow-x-hidden mx-auto pb-24 lg:pb-10 transition-colors duration-200 animate-fade-up select-text">
          {isWebPushSupported() && !bgPushEnabled && localStorage.getItem('fampay_admin_bg_push_enabled') !== '0' && (
            <div className={`mb-4 px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 ${
              isDark
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <Bell className="w-4 h-4 text-amber-500 shrink-0" />
                <p className="text-[11px] font-bold truncate">
                  {Notification.permission === 'denied'
                    ? 'Background alerts are blocked in browser/app settings. Enable notifications to receive live deposit & tool alerts.'
                    : 'Enable background lockscreen alerts so you get notified on every Deposit, Withdrawal & Tool request.'}
                </p>
              </div>
              {Notification.permission !== 'denied' && (
                <button
                  type="button"
                  disabled={enablingBgPush}
                  onClick={handleEnableBgPush}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-black text-[11px] font-black shrink-0 active:scale-95 transition-all disabled:opacity-50"
                >
                  {enablingBgPush ? 'Enabling...' : 'Enable Alerts'}
                </button>
              )}
            </div>
          )}
          {children || <Outlet />}
        </main>

      </div>

      {/* ======================================================== */}
      {/* 5. MOBILE BOTTOM APP DOCK (NATIVE APP BOTTOM BAR)        */}
      {/* ======================================================== */}
      {(() => {
        const isOverviewActive = isNavActive('/admin');
        const isUsersActive = isNavActive(['/admin/users', '/admin/sell-users', '/admin/sub-admins']);
        const isDepositsActive = isNavActive('/admin/deposits');
        const isPayoutsActive = isNavActive(['/admin/withdrawals', '/admin/sell-requests']);
        const isMoreActive = mobileMenuOpen || (!isOverviewActive && !isUsersActive && !isDepositsActive && !isPayoutsActive);
        const tabCls = (active) =>
          `relative flex-1 flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-bold transition-all active:scale-95 ${
            active
              ? (isDark ? 'bg-blue-500/15 text-blue-400 font-black' : 'bg-blue-50 text-blue-600 font-black')
              : (isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-900')
          }`;

        return (
          <nav className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-xl px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom,0px),8px)] flex items-center justify-between gap-1 transition-colors duration-200 ${
            isDark 
              ? 'bg-[#0D1527]/92 border-slate-800/90 text-slate-400 shadow-[0_-6px_24px_rgba(0,0,0,0.35)]' 
              : 'bg-white/92 border-slate-200/90 text-slate-600 shadow-[0_-4px_20px_rgba(15,23,42,0.08)]'
          }`}>
            <NavLink to="/admin" end className={() => tabCls(isOverviewActive)}>
              {isOverviewActive && <span className="w-4 h-0.5 rounded-full bg-blue-500 mb-0.5" />}
              <LayoutDashboard className="w-[18px] h-[18px] mb-0.5" />
              <span>Overview</span>
            </NavLink>

            <NavLink to="/admin/users" className={() => tabCls(isUsersActive)}>
              {isUsersActive && <span className="w-4 h-0.5 rounded-full bg-blue-500 mb-0.5" />}
              <Users className="w-[18px] h-[18px] mb-0.5" />
              <span>Users</span>
            </NavLink>

            <NavLink to="/admin/deposits" className={() => tabCls(isDepositsActive)}>
              {isDepositsActive && <span className="w-4 h-0.5 rounded-full bg-blue-500 mb-0.5" />}
              <div className="relative">
                <ArrowDownLeft className="w-[18px] h-[18px] mb-0.5" />
                {pendingDepositsCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-black flex items-center justify-center animate-pulse">
                    {pendingDepositsCount > 99 ? '99+' : pendingDepositsCount}
                  </span>
                )}
              </div>
              <span>Deposits</span>
            </NavLink>

            <NavLink to="/admin/withdrawals" className={() => tabCls(isPayoutsActive)}>
              {isPayoutsActive && <span className="w-4 h-0.5 rounded-full bg-blue-500 mb-0.5" />}
              <div className="relative">
                <ArrowUpRight className="w-[18px] h-[18px] mb-0.5" />
                {pendingWithdrawalsCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center animate-pulse">
                    {pendingWithdrawalsCount > 99 ? '99+' : pendingWithdrawalsCount}
                  </span>
                )}
              </div>
              <span>Payouts</span>
            </NavLink>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={tabCls(isMoreActive)}
            >
              {isMoreActive && <span className="w-4 h-0.5 rounded-full bg-blue-500 mb-0.5" />}
              <Menu className="w-[18px] h-[18px] mb-0.5" />
              <span>More</span>
            </button>
          </nav>
        );
      })()}

      {/* Live Push Notification Toast */}
      {livePushToast && (
        <div className="fixed top-16 left-3 right-3 sm:top-5 sm:left-auto sm:right-5 sm:w-96 z-[60] animate-fade-up">
          <div className={`p-3.5 sm:p-4 rounded-2xl border shadow-2xl backdrop-blur-md flex items-start gap-3 ${
            isDark ? 'bg-[#111C44]/95 border-blue-500/40 text-white' : 'bg-white/95 border-slate-200 text-slate-900'
          }`}>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              livePushToast.type === 'ORDER_PICKED' ? 'bg-amber-500/20 text-amber-500' : 'bg-emerald-500/20 text-emerald-500'
            }`}>
              <Bell className="w-4 h-4 animate-bounce" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-black tracking-tight leading-snug">{livePushToast.title}</p>
                <button
                  type="button"
                  onClick={() => setLivePushToast(null)}
                  className="p-0.5 rounded-lg opacity-50 hover:opacity-100 shrink-0"
                  aria-label="Close alert"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] opacity-80 mt-0.5 leading-snug break-words">{livePushToast.message}</p>
              <div className="flex items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => handleOpenNotifDetail(livePushToast)}
                  className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm transition-all active:scale-95"
                >
                  <Eye className="w-3 h-3" />
                  <span>View Details</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLivePushToast(null)}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold opacity-60 hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Details Modal for Picked Order / Submitted Deposit */}
      {inspectedNotif && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto" onClick={() => setInspectedNotif(null)}>
            <div
              className={`max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl border p-6 shadow-2xl space-y-4 animate-modal-pop ${
                isDark ? 'bg-[#111C44] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  inspectedNotif.type === 'ORDER_PICKED' ? 'bg-amber-500/15 text-amber-500' : 'bg-emerald-500/15 text-emerald-500'
                }`}>
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black">{inspectedNotif.title}</h3>
                  <p className="text-[11px] text-slate-400">Order #{inspectedNotif.orderId || 'N/A'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedNotif(null)}
                className="p-1.5 rounded-lg hover:bg-slate-500/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`rounded-2xl p-4 space-y-2.5 text-xs border ${
              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex justify-between">
                <span className="text-slate-400">User Name</span>
                <span className="font-bold">{inspectedNotif.userName || 'FamPay User'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">User ID / UID</span>
                <span className="font-mono font-bold text-blue-500">{inspectedNotif.userUid || inspectedNotif.userId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Selected Tool</span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-400 font-black">
                  {inspectedNotif.selectedTool || 'Not Specified'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Payment Mode</span>
                <span className="font-bold">{inspectedNotif.mode || 'UPI'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Order Amount</span>
                <span className="font-black text-emerald-500">₹{Number(inspectedNotif.packageAmount || 0).toLocaleString('en-IN')}</span>
              </div>
              {inspectedNotif.utr && (
                <div className="flex justify-between">
                  <span className="text-slate-400">UTR / Ref</span>
                  <span className="font-mono font-bold">{inspectedNotif.utr}</span>
                </div>
              )}
            </div>

            {inspectedNotif.proofUrl && (
              <div className="rounded-2xl overflow-hidden border border-slate-700/40 bg-black/20">
                <img src={inspectedNotif.proofUrl} alt="Transaction Slip" className="w-full max-h-48 object-contain" />
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setInspectedNotif(null);
                  navigate('/admin/deposits');
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-black shadow-md hover:opacity-95 transition-all active:scale-95"
              >
                Open Deposits Queue
              </button>
              <button
                type="button"
                onClick={() => setInspectedNotif(null)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold border ${
                  isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'
                }`}
              >
                Close
              </button>
            </div>
            </div>
          </div>
        </ModalPortal>
      )}

    </div>
  );
};
