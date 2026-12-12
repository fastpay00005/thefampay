import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { apiService } from '../../services/apiService';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Clock,
  Smartphone,
  ArrowRight
} from 'lucide-react';

export const ToolVerificationCard = () => {
  const { user, isDark, isFamApp } = useApp();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState([]);
  const [latestSession, setLatestSession] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    apiService
      .getToolAccounts(user.id)
      .then((res) => {
        if (!active || !res?.success) return;
        setAccounts(res.accounts || []);
        setLatestSession(res.latestAuthSession || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  if (!loaded) return null;

  const approvedAcc =
    accounts.find((a) => a.status === 'APPROVED' && a.isPrimary) ||
    accounts.find((a) => a.status === 'APPROVED');
  const relinkAcc = accounts.find(
    (a) => a.status === 'RELINK_REQUIRED' || a.status === 'CODE_REQUIRED'
  );
  const pendingAcc = accounts.find((a) => a.status === 'PENDING_REVIEW');
  const rejectedAcc = accounts.find((a) => a.status === 'REJECTED');
  const failedSession = latestSession?.status === 'FAILED' ? latestSession : null;
  const pendingSession = latestSession?.status === 'PENDING_AUTH' ? latestSession : null;

  let statusKey = 'UNLINKED';
  if (approvedAcc) statusKey = 'VERIFIED';
  else if (relinkAcc) statusKey = 'RELINK';
  else if (failedSession || rejectedAcc) statusKey = 'FAILED';
  else if (pendingAcc || pendingSession) statusKey = 'PENDING';

  const statusMeta = {
    VERIFIED: {
      badge: 'Verified • Online',
      badgeCls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      iconBg: 'bg-emerald-500/15 text-emerald-400',
      Icon: CheckCircle2,
      title: `${approvedAcc?.providerName ? `${approvedAcc.providerName} • ` : ''}${approvedAcc?.upiId || 'Bank Account'}`,
      subtitle: approvedAcc?.mobile
        ? `Linked No: ${approvedAcc.mobile} • Ready for instant payouts`
        : 'Authenticated & Online for instant payouts',
      cta: 'Manage'
    },
    RELINK: {
      badge: 'Offline • Relink',
      badgeCls: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
      iconBg: 'bg-orange-500/15 text-orange-400',
      Icon: RefreshCw,
      title: relinkAcc?.upiId || relinkAcc?.accountNumber || 'Payout Tool Offline',
      subtitle: 'Re-authenticate via UPI App or enter verification code',
      cta: 'Relink Now'
    },
    FAILED: {
      badge: 'Failed',
      badgeCls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      iconBg: 'bg-rose-500/15 text-rose-400',
      Icon: XCircle,
      title: failedSession?.providerName
        ? `${failedSession.providerName} Verification Failed`
        : rejectedAcc?.upiId || 'UPI Verification Failed',
      subtitle:
        failedSession?.failureReason ||
        rejectedAcc?.adminNotes ||
        'Authorization failed. Tap to retry via UPI App.',
      cta: 'Retry'
    },
    PENDING: {
      badge: 'Verifying',
      badgeCls: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
      iconBg: 'bg-blue-500/15 text-blue-400',
      Icon: Clock,
      title: pendingAcc?.upiId || pendingSession?.providerName || 'Verification In Progress',
      subtitle: 'Waiting for provider confirmation or admin check',
      cta: 'Check'
    },
    UNLINKED: {
      badge: 'Not Verified',
      badgeCls: isFamApp
        ? 'bg-amber-500/15 text-[#F5A623] border-[#F5A623]/30'
        : 'bg-slate-500/15 text-slate-400 border-slate-500/30',
      iconBg: isFamApp ? 'bg-[#F5A623]/15 text-[#F5A623]' : 'bg-purple-500/15 text-purple-400',
      Icon: Smartphone,
      title: 'Authenticate Your UPI App',
      subtitle: 'Connect Paytm, PhonePe, GPay or UPI to go Online',
      cta: 'Link App'
    }
  }[statusKey];

  const StatusIcon = statusMeta.Icon;

  return (
    <div className="px-4 py-1">
      <div
        onClick={() => navigate('/tool')}
        className={`rounded-3xl p-3.5 border flex items-center justify-between gap-3 cursor-pointer active:scale-[0.985] transition-all ${
          isFamApp
            ? 'bg-[#111116] border-white/[0.09] hover:border-[#FFAD00]/50 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_28px_rgba(0,0,0,0.55)]'
            : isDark
            ? 'rounded-2xl bg-[#121829] border-slate-800 hover:border-purple-600/40 text-white'
            : 'rounded-2xl bg-white border-slate-200 hover:border-purple-300 text-slate-900 shadow-xs'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${statusMeta.iconBg}`}>
            <StatusIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider opacity-70 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> UPI Tool Status
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border ${statusMeta.badgeCls}`}>
                {statusMeta.badge}
              </span>
            </div>
            <h4 className="text-xs font-black leading-tight truncate mt-0.5">{statusMeta.title}</h4>
            <span className={`text-[11px] block truncate mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {statusMeta.subtitle}
            </span>
          </div>
        </div>

        <button
          type="button"
          className={`px-3.5 py-1.5 font-black text-[11px] shrink-0 flex items-center gap-1 transition-all ${
            isFamApp
              ? 'rounded-full bg-gradient-to-r from-[#FFAD00] to-[#F97316] text-black shadow-[0_4px_14px_rgba(255,173,0,0.28)]'
              : 'rounded-xl bg-purple-600 text-white'
          }`}
        >
          <span>{statusMeta.cta}</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};

