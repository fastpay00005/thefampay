import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { apiService } from '../../services/apiService';
import {
  ShieldAlert,
  Activity,
  History,
  RefreshCw,
  CheckCircle2,
  Search,
  Lock,
  Ban,
  AlertTriangle,
  Clock,
  User,
} from 'lucide-react';

export const AdminSecurityPage = () => {
  const { isDark } = useAdminTheme();
  const { adminToggleFundLock, adminUpdateUserStatus, showToast } = useApp();

  const [activeTab, setActiveTab] = useState('SUSPICIOUS'); // 'SUSPICIOUS' | 'ADMIN_LOGS' | 'LOGIN_HISTORY'
  const [suspiciousAlerts, setSuspiciousAlerts] = useState([]);
  const [adminLogs, setAdminLogs] = useState([]);
  const [loginHistory, setLoginHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [resolvingId, setResolvingId] = useState('');

  const loadLogs = useCallback(async () => {
    try {
      const res = await apiService.adminGetSecurityLogs();
      if (res?.success) {
        setSuspiciousAlerts(Array.isArray(res.suspiciousAlerts) ? res.suspiciousAlerts : []);
        setAdminLogs(Array.isArray(res.adminLogs) ? res.adminLogs : []);
        setLoginHistory(Array.isArray(res.loginHistory) ? res.loginHistory : []);
      }
    } catch (err) {
      console.warn('Security logs load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleResolveAlert = async (alertId) => {
    setResolvingId(alertId);
    try {
      const res = await apiService.adminResolveSuspiciousAlert(alertId);
      if (res?.success) {
        setSuspiciousAlerts((prev) => prev.map((a) => (a.id === alertId ? res.alert : a)));
        showToast?.('Security alert marked resolved!', 'success');
      }
    } finally {
      setResolvingId('');
    }
  };

  const q = search.trim().toLowerCase();

  const filteredAlerts = useMemo(() => {
    if (!q) return suspiciousAlerts;
    return suspiciousAlerts.filter((a) =>
      `${a.title} ${a.details} ${a.userName} ${a.userUid} ${a.userId} ${a.type} ${a.ip}`.toLowerCase().includes(q)
    );
  }, [suspiciousAlerts, q]);

  const filteredAdminLogs = useMemo(() => {
    if (!q) return adminLogs;
    return adminLogs.filter((l) =>
      `${l.adminName} ${l.adminEmail} ${l.action} ${l.targetLabel} ${l.targetUserId} ${l.details} ${l.ip}`.toLowerCase().includes(q)
    );
  }, [adminLogs, q]);

  const filteredLogins = useMemo(() => {
    if (!q) return loginHistory;
    return loginHistory.filter((l) =>
      `${l.fullName} ${l.email} ${l.uid} ${l.role} ${l.method} ${l.ip} ${l.status}`.toLowerCase().includes(q)
    );
  }, [loginHistory, q]);

  const openAlertsCount = suspiciousAlerts.filter((a) => a.status !== 'RESOLVED').length;

  const cardStyle = isDark
    ? 'bg-[#111C44] border-slate-800/90 text-white shadow-md'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-xs';

  return (
    <div className="space-y-5">
      <AdminTabBar group="settings" />

      {/* Header */}
      <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${cardStyle}`}>
        <div>
          <h2 className="text-base sm:text-lg font-black flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-500" />
            <span>Security Center &amp; Audit Logs</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Monitor suspicious activity, Admin/Sub-Admin audit trail, and login history
          </p>
        </div>

        <button
          type="button"
          onClick={loadLogs}
          className={`px-3.5 py-2 rounded-xl border text-xs font-black flex items-center gap-1.5 self-start sm:self-auto active:scale-95 ${
            isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Logs</span>
        </button>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className={`p-1 rounded-2xl border flex items-center gap-1 overflow-x-auto no-scrollbar ${
          isDark ? 'bg-[#111C44] border-slate-800' : 'bg-slate-100 border-slate-200'
        }`}>
          {[
            { id: 'SUSPICIOUS', label: `Suspicious (${openAlertsCount})`, icon: AlertTriangle },
            { id: 'ADMIN_LOGS', label: `Admin Logs (${adminLogs.length})`, icon: Activity },
            { id: 'LOGIN_HISTORY', label: `Login History (${loginHistory.length})`, icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 whitespace-nowrap transition-all ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user, UID, IP, action..."
            className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs font-semibold outline-none ${
              isDark ? 'bg-[#111C44] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          />
        </div>
      </div>

      {/* TAB 1: SUSPICIOUS ACTIVITY */}
      {activeTab === 'SUSPICIOUS' && (
        <div className="space-y-2.5">
          {filteredAlerts.length === 0 ? (
            <div className={`p-10 rounded-2xl border text-center text-xs text-slate-400 ${cardStyle}`}>
              No suspicious activity alerts detected.
            </div>
          ) : (
            filteredAlerts.map((a) => (
              <div key={a.id} className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${cardStyle}`}>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                      a.severity === 'HIGH' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    }`}>
                      {a.severity}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                      a.status === 'RESOLVED' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                    }`}>
                      {a.status}
                    </span>
                    <h4 className="text-xs font-black">{a.title}</h4>
                  </div>
                  <p className="text-xs text-slate-300">{a.details}</p>
                  <div className="flex items-center gap-3 flex-wrap text-[10.5px] text-slate-400 font-mono">
                    {a.userName && <span>User: {a.userName} ({a.userUid || a.userId})</span>}
                    {a.ip && <span>IP: {a.ip}</span>}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(a.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {a.userId && (
                    <>
                      <button
                        type="button"
                        onClick={() => adminToggleFundLock(a.userId, false)}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 text-[11px] font-black inline-flex items-center gap-1"
                      >
                        <Lock className="w-3 h-3" /> Lock Funds
                      </button>
                      <button
                        type="button"
                        onClick={() => adminUpdateUserStatus(a.userId, 'blocked')}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-[11px] font-black inline-flex items-center gap-1"
                      >
                        <Ban className="w-3 h-3" /> Block
                      </button>
                    </>
                  )}
                  {a.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      disabled={resolvingId === a.id}
                      onClick={() => handleResolveAlert(a.id)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{resolvingId === a.id ? 'Saving...' : 'Resolve'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: ADMIN ACTIVITY LOGS */}
      {activeTab === 'ADMIN_LOGS' && (
        <div className="space-y-2">
          {filteredAdminLogs.length === 0 ? (
            <div className={`p-10 rounded-2xl border text-center text-xs text-slate-400 ${cardStyle}`}>
              No admin activity logs recorded yet.
            </div>
          ) : (
            filteredAdminLogs.map((log) => (
              <div key={log.id} className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${cardStyle}`}>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-400 text-[10px] font-black uppercase">
                      {log.action}
                    </span>
                    <span className="text-xs font-black">{log.adminName}</span>
                    <span className="text-[10px] text-slate-400 uppercase font-bold">({log.adminRole})</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {log.targetLabel ? `Target: ${log.targetLabel} • ` : ''}{log.details}
                  </p>
                </div>
                <div className="text-[10.5px] text-slate-400 font-mono shrink-0 sm:text-right">
                  {log.ip && <span className="block">IP: {log.ip}</span>}
                  <span>{new Date(log.createdAt).toLocaleString('en-IN')}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: LOGIN HISTORY */}
      {activeTab === 'LOGIN_HISTORY' && (
        <div className="space-y-2">
          {filteredLogins.length === 0 ? (
            <div className={`p-10 rounded-2xl border text-center text-xs text-slate-400 ${cardStyle}`}>
              No login history recorded yet.
            </div>
          ) : (
            filteredLogins.map((item) => (
              <div key={item.id} className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${cardStyle}`}>
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-slate-500/15 text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black">{item.fullName || item.email}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase ${
                        item.status === 'SUCCESS' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                      }`}>
                        {item.status}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-400 text-[9.5px] font-black uppercase">
                        {item.role} • {item.method}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">
                      {item.email}{item.uid ? ` • ${item.uid}` : ''}{item.reason ? ` • ${item.reason}` : ''}
                    </p>
                  </div>
                </div>
                <div className="text-[10.5px] text-slate-400 font-mono shrink-0 sm:text-right">
                  {item.ip && <span className="block">IP: {item.ip}</span>}
                  <span>{new Date(item.createdAt).toLocaleString('en-IN')}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
