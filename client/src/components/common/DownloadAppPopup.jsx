import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { ModalPortal } from './ModalPortal';
import { triggerAppInstallOrDownload } from '../../utils/installApp';
import { Download, X, Smartphone, ShieldCheck } from 'lucide-react';

export const DownloadAppPopup = () => {
  const { user, appName, apkDownloadUrl, showToast, isFamApp } = useApp();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user?.id || ['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(user.role)) return;

    const isInstalled =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)')?.matches ||
        window.navigator?.standalone === true ||
        localStorage.getItem('fampay_app_installed') === '1' ||
        document.referrer?.includes('android-app://') ||
        /fampayapp|\bwv\b/i.test(navigator.userAgent || ''));
    if (isInstalled) return;

    const today = new Date().toISOString().slice(0, 10);
    const storageKey = `fampay_dl_popup_${user.id}`;
    const sessionKey = `fampay_dl_popup_seen_session_${user.id}`;

    if (sessionStorage.getItem(sessionKey) === today) return;

    let record = { date: today, count: 0 };
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.date === today) record = parsed;
      }
    } catch {}

    if (record.count >= 3) return;

    const timer = setTimeout(() => {
      sessionStorage.setItem(sessionKey, today);
      localStorage.setItem(storageKey, JSON.stringify({ date: today, count: record.count + 1 }));
      setOpen(true);
    }, 1200);

    return () => clearTimeout(timer);
  }, [user?.id, user?.role]);

  if (!open) return null;

  const currentAppName = appName || 'The FamPay';

  const handleDownload = async () => {
    await triggerAppInstallOrDownload(apkDownloadUrl, showToast);
    setOpen(false);
  };

  return (
    <ModalPortal>
      <div
        onClick={() => setOpen(false)}
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`w-full max-w-sm rounded-3xl p-6 border shadow-2xl relative text-center space-y-4 animate-modal-pop ${
            isFamApp
              ? 'bg-[#141418] border-[#F5A623]/30 text-white'
              : 'bg-white dark:bg-[#0D1527] border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white'
          }`}
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-400"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          <img
            src="/app-icon.png"
            alt={currentAppName}
            className="w-16 h-16 rounded-2xl mx-auto shadow-lg border border-amber-400/30 object-cover"
          />

          <div className="space-y-1">
            <h3 className="text-lg font-black tracking-tight">Download {currentAppName} App</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Install the official Android app for faster deposits, instant order alerts, and smoother trading.
            </p>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleDownload}
              className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#FFAD00] to-[#F97316] text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 active:scale-95 transition-all"
            >
              <Download className="w-4 h-4" />
              <span>Download Official App</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full py-2.5 rounded-full text-xs font-bold text-slate-400 hover:text-white transition-colors"
            >
              Maybe Later
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[10.5px] text-emerald-400 font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Official Verified Build</span>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};

