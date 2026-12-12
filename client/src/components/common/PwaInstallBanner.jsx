import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Download, Share, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const DISMISS_STORAGE_KEY = 'fampay_pwa_dismissed_until';
const DISMISS_DURATION_MS = 3 * 24 * 60 * 60 * 1000; // 3 days
const AUTH_PATHS = ['/login', '/register', '/verify-otp', '/forgot-password', '/reset-password', '/auth/callback'];

const isStandaloneMode = () => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator.standalone === true
  );
};

const isIosSafariBrowser = () => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
};

export const PwaInstallBanner = () => {
  const { user, appName, isFamApp, isDark, showToast } = useApp();
  const location = useLocation();

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [isIosEligible, setIsIosEligible] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      const until = parseInt(localStorage.getItem(DISMISS_STORAGE_KEY) || '0', 10);
      return Date.now() < until;
    } catch {
      return false;
    }
  });
  const [installed, setInstalled] = useState(() => isStandaloneMode());

  useEffect(() => {
    if (typeof window === 'undefined' || isStandaloneMode()) {
      setInstalled(true);
      return undefined;
    }

    if (isIosSafariBrowser()) {
      setIsIosEligible(true);
    }

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setIosGuideOpen(false);
      showToast(`${appName || 'The FamPay'} installed! Open it from your Home Screen.`, 'success');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [appName, showToast]);

  const isAdminRoute = location.pathname.startsWith('/admin');
  const canPrompt = Boolean(deferredPrompt) || isIosEligible;

  if (installed || dismissed || isAdminRoute || !canPrompt) {
    return null;
  }

  const isAuthPage = AUTH_PATHS.some((p) => location.pathname.startsWith(p));
  const hasBottomDock = Boolean(user?.isLoggedIn) && !isAuthPage;

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now() + DISMISS_DURATION_MS));
    } catch {}
    setIosGuideOpen(false);
    setDismissed(true);
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setDeferredPrompt(null);
        }
      } catch {
        setDeferredPrompt(null);
      }
      return;
    }

    if (isIosEligible) {
      setIosGuideOpen((prev) => !prev);
    }
  };

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[406px] transition-all duration-200 ${
        hasBottomDock ? (isFamApp ? 'bottom-[88px]' : 'bottom-[74px]') : 'bottom-4'
      }`}
    >
      <div
        className={`rounded-2xl p-2.5 pl-3 border backdrop-blur-xl shadow-2xl ${
          isFamApp
            ? 'bg-[#141418]/95 border-[#FFAD00]/30 text-white shadow-[0_14px_34px_rgba(0,0,0,0.85)]'
            : isDark
            ? 'bg-[#0F172A]/95 border-purple-500/30 text-white shadow-[0_14px_34px_rgba(0,0,0,0.65)]'
            : 'bg-white/95 border-purple-200 text-slate-900 shadow-[0_14px_34px_rgba(109,40,217,0.16)]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <img
            src="/icon-192.png"
            alt={appName || 'The FamPay'}
            className="w-9 h-9 rounded-xl shrink-0 border border-white/10 object-cover"
          />

          <div className="min-w-0 flex-1">
            <p className="text-xs font-black leading-tight truncate">
              Install {appName || 'The FamPay'} App
            </p>
            <p
              className={`text-[10px] font-medium leading-tight mt-0.5 truncate ${
                isFamApp ? 'text-zinc-400' : isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              1-tap access • Same account stays logged in
            </p>
          </div>

          <button
            type="button"
            onClick={handleInstallClick}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-black inline-flex items-center gap-1 shrink-0 active:scale-95 transition-all cursor-pointer ${
              isFamApp
                ? 'bg-[#FFAD00] text-black hover:bg-[#FBAF03]'
                : 'bg-gradient-to-r from-[#6D28D9] to-indigo-600 text-white hover:opacity-95'
            }`}
          >
            {isIosEligible && !deferredPrompt ? (
              <Share className="w-3 h-3" />
            ) : (
              <Download className="w-3 h-3" />
            )}
            <span>Install</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install app banner"
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isFamApp
                ? 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
                : isDark
                ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
            }`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {iosGuideOpen && (
          <div
            className={`mt-2 pt-2 border-t text-[11px] font-semibold leading-snug ${
              isFamApp
                ? 'border-white/10 text-zinc-300'
                : isDark
                ? 'border-slate-800 text-slate-300'
                : 'border-slate-100 text-slate-600'
            }`}
          >
            Tap the Safari <span className="font-black">Share</span> icon at the bottom, then choose{' '}
            <span className="font-black">Add to Home Screen</span>.
          </div>
        )}
      </div>
    </div>
  );
};

