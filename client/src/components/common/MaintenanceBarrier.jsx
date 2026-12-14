import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { Wrench, Clock, RefreshCw, ShieldCheck } from 'lucide-react';
import { FamBirdLogo, TelegramLogo } from './BrandIcons';

export const MaintenanceBarrier = ({ children }) => {
  const { maintenance, checkMaintenance, appName, supportLinks } = useApp();
  const location = useLocation();
  const [checking, setChecking] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);

  const isAdminRoute = location.pathname.startsWith('/admin');
  const isActive = !isAdminRoute && Boolean(maintenance?.isEnabled);

  useEffect(() => {
    if (!isActive) {
      setSecondsLeft(null);
      return;
    }

    const endMs = maintenance?.scheduledEnd ? new Date(maintenance.scheduledEnd).getTime() : NaN;
    let expiredFired = false;

    const tick = () => {
      if (!isNaN(endMs)) {
        const diff = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
        setSecondsLeft(diff);
        if (diff <= 0 && !expiredFired) {
          expiredFired = true;
          checkMaintenance?.();
        }
      } else {
        setSecondsLeft(null);
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    const poll = setInterval(() => {
      checkMaintenance?.();
    }, 15000);

    return () => {
      clearInterval(timer);
      clearInterval(poll);
    };
  }, [isActive, maintenance?.scheduledEnd, checkMaintenance]);

  if (!isActive) {
    return <>{children}</>;
  }

  const handleRefresh = async () => {
    setChecking(true);
    try {
      if (checkMaintenance) await checkMaintenance();
    } finally {
      setTimeout(() => setChecking(false), 600);
    }
  };

  const formatCountdown = (totalSec) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
  };

  const currentAppName = appName || 'The FamPay';
  const tgUrl = supportLinks?.telegramChannel || supportLinks?.telegramSupport || 'https://t.me/thefampayofficial';

  return (
    <div className="min-h-screen bg-[#07070A] text-white flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[26rem] h-[26rem] rounded-full bg-[#F5A623]/12 blur-[100px] pointer-events-none" />
      <div className="absolute -bottom-24 right-1/4 w-80 h-80 rounded-full bg-amber-600/10 blur-[90px] pointer-events-none" />

      <div className="w-full max-w-md rounded-[28px] p-6 sm:p-7 border border-[#F5A623]/25 bg-gradient-to-b from-[#17140E] via-[#101014] to-[#0B0B0E] shadow-[0_24px_64px_rgba(0,0,0,0.75)] relative z-10 text-center space-y-4">
        {/* Top Brand + Animated Tool Emblem */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#181510] border border-[#F5A623]/30 flex items-center justify-center p-1">
              <FamBirdLogo className="w-full h-full" />
            </div>
            <span className="text-xs font-black tracking-tight text-amber-200">{currentAppName}</span>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-[#FFAD00] border border-amber-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FFAD00] animate-ping" />
            <span>System Upgrade</span>
          </div>
        </div>

        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FFC43D] to-[#F27E00] text-black flex items-center justify-center shadow-[0_10px_28px_rgba(245,166,35,0.35)]">
          <Wrench className="w-7 h-7 animate-pulse" />
        </div>

        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">Under Maintenance</h1>
          <p className="text-xs font-semibold text-zinc-400 mt-1">
            {maintenance.message || 'System upgrade is in progress. All funds and balances are 100% secure.'}
          </p>
        </div>

        {maintenance.scheduledEnd && (
          <div className="rounded-2xl p-3.5 bg-black/40 border border-amber-500/20 space-y-1">
            {secondsLeft !== null && (
              <div className="text-2xl font-black font-mono tracking-widest text-[#FFAD00] tabular-nums">
                {formatCountdown(secondsLeft)}
              </div>
            )}
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-zinc-400">
              <Clock className="w-3.5 h-3.5 text-[#FFAD00]" />
              <span>Resumes at {new Date(maintenance.scheduledEnd).toLocaleString('en-IN')}</span>
            </div>
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={checking}
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#FFAD00] to-[#F97316] hover:brightness-105 text-black font-black text-xs active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_6px_20px_rgba(245,166,35,0.28)]"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Checking Status...' : 'Refresh & Check Status'}</span>
          </button>

          <a
            href={tgUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full py-3 rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-sky-400 font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            <TelegramLogo className="w-4 h-4 shrink-0" />
            <span>Official Telegram VIP Support</span>
          </a>
        </div>

        <div className="pt-2 border-t border-white/10 flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Funds 100% Protected • Auto-resumes when timer ends</span>
        </div>
      </div>
    </div>
  );
};
