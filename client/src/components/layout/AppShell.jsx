import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { NavHome3D, NavDeposit3D, NavTools3D, NavTeams3D, NavAssets3D } from '../common/PremiumIcons3D';
import { WarningModal } from '../common/WarningModal';
import { DownloadAppPopup } from '../common/DownloadAppPopup';
import { ModalPortal } from '../common/ModalPortal';
import { TelegramLogo, WhatsAppLogo, FamBirdLogo } from '../common/BrandIcons';
import { 
  Bell, ArrowLeft, Coins, Headphones, X, ExternalLink, Mail, RefreshCw,
  ChevronRight, Crown, Home, ArrowDownLeft, Wrench, Users, Wallet
} from 'lucide-react';

export const AppShell = ({ children, hideHeader = false, hideBottomNav = false, title }) => {
  const { user, notifications, isDark, isFamApp, themeTokens, appName, supportLinks, refreshUserData, fetchGlobalConfig, showToast } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [navRefreshing, setNavRefreshing] = useState(false);

  const handleNavbarRefresh = async () => {
    if (navRefreshing) return;
    setNavRefreshing(true);
    try {
      window.dispatchEvent(new Event('fampay:manual-refresh'));
      await Promise.all([
        fetchGlobalConfig?.(),
        user?.id ? refreshUserData?.(user.id) : Promise.resolve(),
      ]);
      showToast?.('Updated', 'info');
    } finally {
      setTimeout(() => setNavRefreshing(false), 350);
    }
  };
  const unreadCount = notifications.filter(n => !n.read).length;
  const mainRef = useRef(null);

  // Auto scroll to top on every route change
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [location.pathname, location.search]);

  const currentAppName = appName || 'The FamPay';

  const displayName = user.role === 'ADMIN' 
    ? 'Super Admin' 
    : (user.fullName && !user.fullName.includes('SuperAdmin') ? user.fullName : `${currentAppName} Member`);

  const userInitials = user.fullName 
    ? user.fullName.trim().charAt(0).toUpperCase() 
    : (user.username ? user.username.trim().charAt(0).toUpperCase() : 'H');

  const navItems = [
    { to: '/', label: 'Home', IconComponent: NavHome3D, FamIcon: Home },
    { to: '/deposit', label: 'Deposit', IconComponent: NavDeposit3D, FamIcon: ArrowDownLeft },
    { to: '/tool', label: 'Tool', IconComponent: NavTools3D, FamIcon: Wrench },
    { to: '/teams', label: 'Teams', IconComponent: NavTeams3D, FamIcon: Users },
    { to: '/assets', label: 'Assets', IconComponent: NavAssets3D, FamIcon: Wallet },
  ];

  return (
    <div className={`min-h-screen flex justify-center transition-colors duration-200 ${themeTokens.outerBg}`}>
      {/* Centered Mobile Native App Container */}
      <div className={`w-full max-w-[430px] min-h-screen flex flex-col relative shadow-[0_0_60px_rgba(0,0,0,0.7)] transition-colors duration-200 ${
        isFamApp ? 'famapp-scope' : ''
      } ${themeTokens.shellBg}`}>
        
        {/* Top Navbar - Sleek, Tactile Fintech Header */}
        {!hideHeader && (
          <header 
            style={{ paddingTop: 'max(env(safe-area-inset-top, 0px) + 0.8rem, 0.9rem)' }}
            className={`sticky top-0 px-4 pb-3 relative z-40 border-b backdrop-blur-xl transition-all duration-200 ${
              isFamApp
                ? 'bg-[#0E0E10]/95 text-white border-[#2A2A2E] shadow-[0_8px_24px_rgba(0,0,0,0.5)]'
                : isDark 
                ? 'bg-[#0E1424]/95 text-white border-slate-800/90 shadow-[0_8px_24px_rgba(0,0,0,0.45)]' 
                : 'bg-white/95 text-slate-900 border-purple-100 shadow-[0_4px_20px_rgba(109,40,217,0.08)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2.5">
              {/* Left: Profile Greeting (Home) OR Back + Page Title (Inner Pages) */}
              {location.pathname === '/' || !title ? (
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left group active:scale-[0.98] transition-transform cursor-pointer"
                  title="My Profile & Account"
                >
                  <div className="relative shrink-0">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm shadow-md transition-transform group-hover:scale-105 overflow-hidden ${
                      isFamApp
                        ? 'bg-gradient-to-br from-[#2C2211] via-[#5A4218] to-[#1A150B] text-amber-100 border border-amber-400/35 group-active:border-[#F5A623]'
                        : isDark
                        ? 'bg-gradient-to-br from-[#5B4116] via-[#8F651F] to-[#2B1F0A] text-amber-50 shadow-amber-900/30 border border-amber-400/35'
                        : 'bg-gradient-to-br from-[#6B4E1B] via-[#B47E1E] to-[#3B2A0E] text-amber-50 shadow-amber-700/25 border border-amber-300/40'
                    }`}>
                      {user.role === 'ADMIN' ? (
                        <Crown className={`w-[18px] h-[18px] ${isFamApp ? 'text-amber-300' : 'text-amber-200'}`} />
                      ) : (
                        <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none" aria-hidden="true">
                          <circle
                            cx="18"
                            cy="12.5"
                            r="5.5"
                            fill="#FEF3C7"
                            fillOpacity="0.94"
                          />
                          <path
                            d="M7.5 30.5C7.5 24.4249 12.201 19.5 18 19.5C23.799 19.5 28.5 24.4249 28.5 30.5"
                            fill="#FEF3C7"
                            fillOpacity="0.94"
                          />
                          <circle
                            cx="16.3"
                            cy="10.8"
                            r="1.4"
                            fill="#5A4218"
                            fillOpacity="0.45"
                          />
                        </svg>
                      )}
                    </div>
                    <span className={`absolute -bottom-0.5 -right-0.5 block h-3 w-3 rounded-full border-2 ${
                      isFamApp
                        ? 'bg-[#4FD6A8] border-[#0E0E10]'
                        : isDark
                        ? 'bg-emerald-400 border-[#0E1424]'
                        : 'bg-emerald-500 border-white'
                    }`} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      {isFamApp ? (
                        <span className="text-[11px] font-black tracking-tight leading-none text-white">
                          <span className="text-[#F5A623]">fam</span>app
                        </span>
                      ) : (
                        <span className={`text-[10px] font-black uppercase tracking-wider leading-none ${
                          isDark ? 'text-purple-400' : 'text-[#6D28D9]'
                        }`}>
                          {user.role === 'ADMIN' ? 'Super Admin' : currentAppName}
                        </span>
                      )}
                      <FamBirdLogo className="w-3.5 h-3.5 shrink-0 -mt-0.5" />
                    </div>
                    <div className="flex items-center gap-0.5 mt-0.5">
                      <h2 className={`text-sm font-black tracking-tight leading-tight truncate ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}>
                        {displayName}
                      </h2>
                      <ChevronRight className={`w-3.5 h-3.5 shrink-0 opacity-60 group-hover:translate-x-0.5 transition-transform ${
                        isDark ? 'text-slate-400' : 'text-[#6D28D9]'
                      }`} />
                    </div>
                  </div>
                </button>
              ) : (
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <button
                    onClick={() => navigate(-1)}
                    className={`w-9 h-9 rounded-2xl border flex items-center justify-center active:scale-95 transition-all shrink-0 ${
                      isFamApp
                        ? 'bg-[#1F1F21] border-[#303033] text-white hover:bg-[#2A2A2D]'
                        : isDark
                        ? 'bg-slate-800/80 border-slate-700 text-white hover:bg-slate-800'
                        : 'bg-purple-50 border-purple-200/80 text-[#6D28D9] hover:bg-purple-100'
                    }`}
                    title="Go Back"
                  >
                    <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <span className={`text-[10px] font-bold uppercase tracking-wider block leading-tight ${
                      isFamApp ? 'text-[#F5A623]' : isDark ? 'text-purple-400' : 'text-[#6D28D9]'
                    }`}>{currentAppName}</span>
                    <h2 className={`text-sm font-black tracking-tight leading-tight truncate ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`}>
                      {title}
                    </h2>
                  </div>
                </div>
              )}

              {/* Right: Vibrant Token Pill + Crisp Squircle Action Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => navigate('/token')}
                  className={`h-9 px-3 rounded-full flex items-center gap-1.5 text-[11px] font-black active:scale-95 transition-all shadow-sm ${
                    isFamApp
                      ? location.pathname === '/token'
                        ? 'bg-gradient-to-r from-[#FFAD00] to-[#F97316] text-black shadow-[0_4px_16px_rgba(255,173,0,0.35)]'
                        : 'bg-[#16161C] border border-[#FFAD00]/35 text-[#FFAD00] hover:bg-[#FFAD00] hover:text-black'
                      : isDark
                      ? 'rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white hover:brightness-110 shadow-purple-900/30'
                      : 'rounded-2xl bg-gradient-to-r from-[#6D28D9] to-[#5B21B6] text-white hover:brightness-110 shadow-purple-600/20'
                  }`}
                  title="Sell Orders"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>Orders</span>
                </button>

                <button
                  type="button"
                  onClick={handleNavbarRefresh}
                  disabled={navRefreshing}
                  className={`w-9 h-9 rounded-2xl border flex items-center justify-center active:scale-95 transition-all ${
                    isFamApp
                      ? 'bg-[#1F1F21] border-[#303033] text-[#F5A623] hover:bg-[#2A2A2D]'
                      : isDark
                      ? 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:text-white'
                      : 'bg-[#F5F3FF] border-purple-200/70 text-[#6D28D9] hover:bg-purple-100'
                  }`}
                  title="Refresh"
                  aria-label="Refresh"
                >
                  <RefreshCw className={`w-4 h-4 ${navRefreshing ? 'animate-spin' : ''}`} />
                </button>

                <button
                  onClick={() => setShowSupportModal(true)}
                  className={`w-9 h-9 rounded-2xl border flex items-center justify-center active:scale-95 transition-all ${
                    isFamApp
                      ? 'bg-[#1F1F21] border-[#303033] text-[#CECECE] hover:text-white hover:bg-[#2A2A2D]'
                      : isDark
                      ? 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:text-white'
                      : 'bg-[#F5F3FF] border-purple-200/70 text-[#6D28D9] hover:bg-purple-100'
                  }`}
                  title="24/7 Customer Support"
                >
                  <Headphones className="w-4 h-4" />
                </button>

                <button 
                  onClick={() => navigate('/notifications')}
                  className={`w-9 h-9 rounded-2xl border flex items-center justify-center relative active:scale-95 transition-all ${
                    isFamApp
                      ? location.pathname === '/notifications'
                        ? 'bg-[#F5A623]/15 border-[#F5A623]/50 text-[#F5A623]'
                        : 'bg-[#1B1B1F] border-[#303033] text-white/80 hover:text-[#F5A623] active:text-[#F5A623]'
                      : isDark
                      ? 'bg-slate-800/80 border-slate-700/80 text-amber-400 hover:bg-slate-800'
                      : 'bg-amber-50 border-amber-200/80 text-amber-600 hover:bg-amber-100'
                  }`}
                  title="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                    </span>
                  )}
                </button>
              </div>
            </div>
          </header>
        )}

        {/* Support Modal Popup (PDF §2.19) */}
        {showSupportModal && (
          <ModalPortal>
            <div
              onClick={() => setShowSupportModal(false)}
              className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-6 shadow-2xl border space-y-5 text-center relative animate-modal-pop ${themeTokens.modalBg}`}
              >
              <button
                onClick={() => setShowSupportModal(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-800/40 hover:bg-slate-800/80 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto shadow-lg ${
                isFamApp
                  ? 'bg-[#F5A623] text-black shadow-[#F5A623]/20'
                  : 'bg-gradient-to-tr from-purple-600 to-indigo-600 text-white shadow-purple-600/30'
              }`}>
                <Headphones className="w-7 h-7" />
              </div>

              <div>
                <h3 className="text-base font-black tracking-tight">24/7 Official Support</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Connect instantly with {currentAppName} customer support executives.
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                {/* Telegram Channel */}
                {supportLinks?.telegramEnabled !== false && (
                <a
                  href={supportLinks?.telegramChannel || supportLinks?.telegramSupport || 'https://t.me/thefampayofficial'}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setShowSupportModal(false)}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 text-white font-black text-xs shadow-md shadow-blue-500/20 active:scale-95 transition-all flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <TelegramLogo className="w-5 h-5 shrink-0 rounded-full ring-1 ring-white/40" />
                    <span>Official Telegram VIP</span>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>
                )}

                {/* WhatsApp Support */}
                {supportLinks?.whatsappEnabled !== false && (
                <a
                  href={supportLinks?.whatsappSupport || supportLinks?.whatsapp || 'https://wa.me/919876543210'}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setShowSupportModal(false)}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-black text-xs shadow-md shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <WhatsAppLogo className="w-5 h-5 shrink-0 rounded-full ring-1 ring-white/40" />
                    <span>WhatsApp VIP Support</span>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>
                )}

                {/* Email Support */}
                {supportLinks?.emailEnabled !== false && (supportLinks?.supportEmail || supportLinks?.email) && (
                <a
                  href={`mailto:${supportLinks.supportEmail || supportLinks.email}`}
                  onClick={() => setShowSupportModal(false)}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-black font-black text-xs shadow-md shadow-amber-500/20 active:scale-95 transition-all flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-5 h-5 rounded-full bg-black/15 flex items-center justify-center shrink-0">
                      <Mail className="w-3.5 h-3.5" />
                    </div>
                    <span className="truncate">{supportLinks.supportEmail || supportLinks.email}</span>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
                </a>
                )}

                {supportLinks?.telegramEnabled === false && supportLinks?.whatsappEnabled === false && supportLinks?.emailEnabled === false && (
                  <p className="text-xs text-slate-400 py-2">
                    Support channels are currently paused by administration.
                  </p>
                )}
              </div>

              <p className="text-[10px] text-slate-500 pt-1">
                Average reply time: &lt; 2 minutes
              </p>
              </div>
            </div>
          </ModalPortal>
        )}

        {/* Scrollable Page Body */}
        <main ref={mainRef} className={`flex-1 overflow-y-auto no-scrollbar ${isFamApp ? 'pb-28' : 'pb-24'}`}>
          {children}
        </main>

        {/* Global Warning Pop-up Modal */}
        <WarningModal />
        <DownloadAppPopup />

        {/* FIXED BOTTOM NAVIGATION DOCK (Floating Pill Dock for FamApp, Classic Bar for Light/Dark) */}
        {!hideBottomNav && (
          <nav className={`fixed z-40 flex items-center justify-around transition-all duration-200 backdrop-blur-2xl ${
            isFamApp
              ? 'bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[406px] rounded-[26px] bg-[#121218]/92 border border-white/[0.12] px-2 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_44px_rgba(0,0,0,0.9)]'
              : isDark 
              ? 'bottom-0 w-full max-w-[430px] border-t min-h-[64px] py-1.5 pb-[max(env(safe-area-inset-bottom,0px),6px)] px-2 bg-[#0D1322]/95 border-slate-800/80 shadow-[0_-4px_30px_rgba(0,0,0,0.5)]' 
              : 'bottom-0 w-full max-w-[430px] border-t min-h-[64px] py-1.5 pb-[max(env(safe-area-inset-bottom,0px),6px)] px-2 bg-white/95 border-purple-100/90 shadow-[0_-4px_25px_rgba(109,40,217,0.09)]'
          }`}>
            {navItems.map((item) => {
              const IconComp = item.IconComponent;
              const FamIconComp = item.FamIcon;
              const isActive = location.pathname === item.to || (item.to.includes('?') && location.pathname + location.search === item.to);
              return (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className={`flex flex-col items-center justify-center transition-all duration-200 group ${
                    isFamApp
                      ? isActive
                        ? 'px-3.5 py-1.5 rounded-2xl bg-[#FFAD00]/16 border border-[#FFAD00]/35 scale-[1.03]'
                        : 'px-3 py-1.5 rounded-2xl opacity-75 hover:opacity-100 active:scale-95'
                      : isActive
                        ? 'py-1 px-3 rounded-2xl scale-105'
                        : 'py-1 px-3 rounded-2xl opacity-70 hover:opacity-100'
                  }`}
                >
                  <div className="mb-0.5">
                    {isFamApp ? (
                      <FamIconComp className={`w-5 h-5 transition-colors ${
                        isActive ? 'text-[#FFAD00] stroke-[2.5]' : 'text-zinc-400 group-hover:text-white group-active:text-[#FFAD00] stroke-[2]'
                      }`} />
                    ) : (
                      <IconComp active={isActive} />
                    )}
                  </div>
                  <span className={`text-[10.5px] tracking-tight leading-none ${
                    isActive 
                      ? isFamApp
                        ? 'text-[#FFAD00] font-black'
                        : isDark ? 'text-purple-400 font-black' : 'text-[#6D28D9] font-black' 
                      : isFamApp
                        ? 'text-zinc-400 group-hover:text-white group-active:text-[#FFAD00] font-bold'
                        : isDark ? 'text-slate-400 font-bold' : 'text-slate-500 font-bold'
                  }`}>
                    {item.label}
                  </span>
                </NavLink>
              );
            })}
          </nav>
        )}

      </div>
    </div>
  );
};
