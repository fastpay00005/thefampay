import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Users, UserCheck, ShieldCheck,
  ArrowUpRight, Coins,
  Gift, Sparkles,
  Bell, Radio, Megaphone,
  SlidersHorizontal, Wrench
} from 'lucide-react';
import { useAdminTheme } from '../context/AdminThemeContext';

const hasAdminPerm = (perm) => {
  if (!perm) return true;
  let admin = {};
  try {
    admin = JSON.parse(localStorage.getItem('fampay_admin_user') || '{}');
  } catch {}
  const isFull = !admin?.role || admin.role === 'ADMIN' || admin.role === 'SUPER_ADMIN';
  if (isFull) return true;
  if (perm === 'FULL') return false;
  const perms = Array.isArray(admin?.permissions) ? admin.permissions : [];
  return perms.includes(perm);
};

export const ADMIN_TAB_GROUPS = {
  users: [
    { to: '/admin/users', label: 'Users', icon: Users, perm: 'USERS' },
    { to: '/admin/sell-users', label: 'Sell Access', icon: UserCheck, perm: 'SELL_ACCESS' },
    { to: '/admin/sub-admins', label: 'Team & Roles', icon: ShieldCheck, perm: 'FULL' },
  ],
  payouts: [
    { to: '/admin/withdrawals', label: 'Withdrawals', icon: ArrowUpRight, perm: 'WITHDRAWAL' },
    { to: '/admin/sell-requests', label: 'Sell Requests', icon: Coins, perm: 'WITHDRAWAL' },
  ],
  rewards: [
    { to: '/admin/rewards', label: 'Daily Rewards & Leaderboard', icon: Gift, perm: 'REWARDS' },
    { to: '/admin/spin', label: 'Lucky Spin', icon: Sparkles, perm: 'REWARDS' },
  ],
  alerts: [
    { to: '/admin/notifications', label: 'Notifications', icon: Bell },
    { to: '/admin/broadcast', label: 'Broadcasts', icon: Radio, perm: 'SUPPORT' },
    { to: '/admin/banners', label: 'Banners', icon: Megaphone, perm: 'MARKETING' },
  ],
  settings: [
    { to: '/admin/settings', label: 'Settings', icon: SlidersHorizontal, perm: 'SETTINGS' },
    { to: '/admin/maintenance', label: 'Maintenance', icon: Wrench, perm: 'SETTINGS' },
    { to: '/admin/security', label: 'Security & Logs', icon: ShieldCheck, perm: 'SETTINGS' },
  ],
};

export const AdminTabBar = ({ group, tabs = [] }) => {
  const { isDark } = useAdminTheme();
  const sourceTabs = group ? (ADMIN_TAB_GROUPS[group] || []) : tabs;
  const visibleTabs = sourceTabs.filter((t) => t.show !== false && hasAdminPerm(t.perm));
  if (visibleTabs.length <= 1) return null;

  return (
    <div
      className={`flex sm:inline-flex items-center gap-1 p-1 rounded-2xl border w-full sm:w-auto overflow-x-auto no-scrollbar ${
        isDark
          ? 'bg-white/[0.03] border-white/10'
          : 'bg-slate-100/90 border-slate-200/90'
      }`}
    >
      {visibleTabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                isActive
                  ? isDark
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 shadow-sm'
                    : 'bg-white text-indigo-600 border border-indigo-200/80 shadow-sm'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 border border-transparent'
              }`
            }
          >
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{tab.label}</span>
          </NavLink>
        );
      })}
    </div>
  );
};
