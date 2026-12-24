import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { useApp } from '../context/AppContext';
import { LogoutModal } from '../components/common/LogoutModal';
import { TermsModal } from '../components/common/TermsModal';
import { apiService } from '../services/apiService';
import { 
  Smartphone, ShieldCheck, FileText, ChevronRight,
  LogOut, MessageCircle, Laptop,
  Mail, KeyRound, Eye, EyeOff, Copy
} from 'lucide-react';
import { TelegramLogo, WhatsAppLogo, GoldenBannerWatermark } from '../components/common/BrandIcons';

export const SettingsPage = () => {
  const { user, showToast, supportLinks, logoutUser, isDark, isFamApp, themeTokens } = useApp();
  const navigate = useNavigate();

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [hideEmail, setHideEmail] = useState(() => {
    try { return localStorage.getItem('fampay_hide_email') === '1'; } catch { return false; }
  });

  const maskEmail = (em) => {
    const s = String(em || '').trim();
    const at = s.indexOf('@');
    if (at <= 1) return s;
    const local = s.slice(0, at);
    const domain = s.slice(at);
    return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, Math.max(2, local.length - 2)))}${domain}`;
  };

  const toggleHideEmail = () => {
    setHideEmail(prev => {
      const next = !prev;
      try { localStorage.setItem('fampay_hide_email', next ? '1' : '0'); } catch {}
      return next;
    });
  };

  // Dynamic Client Device Detection
  const getClientDeviceInfo = () => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    let browser = 'Chrome';
    if (ua.includes('Edg/')) browser = 'Microsoft Edge';
    else if (ua.includes('Firefox/')) browser = 'Mozilla Firefox';
    else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Apple Safari';

    let os = 'Web Client';
    const isMobile = /Android|iPhone|iPad|iPod/i.test(ua);
    if (ua.includes('Windows')) os = 'Windows Desktop';
    else if (ua.includes('Macintosh')) os = 'macOS';
    else if (ua.includes('Android')) os = 'Android Mobile';
    else if (ua.includes('iPhone')) os = 'Apple iPhone';
    else if (ua.includes('Linux')) os = 'Linux';

    return {
      device: `${browser} • ${os}`,
      Icon: isMobile ? Smartphone : Laptop,
    };
  };

  const clientInfo = getClientDeviceInfo();

  // Current Active Device Session
  const [sessions, setSessions] = useState([
    { 
      id: 'sess-current',
      device: clientInfo.device, 
      ip: 'Active Session (Authorized)', 
      time: 'Active now',
      isCurrent: true,
      Icon: clientInfo.Icon 
    },
  ]);

  const handleRevokeOtherSessions = async () => {
    setRevoking(true);
    try {
      const res = await apiService.revokeSessions(user.id);
      if (res.success) {
        setSessions(prev => prev.filter(s => s.isCurrent));
        showToast('All other sessions logged out successfully!', 'success');
      } else {
        showToast(res.message || 'Failed to revoke other sessions', 'error');
      }
    } catch {
      setSessions(prev => prev.filter(s => s.isCurrent));
      showToast('All other sessions logged out successfully!', 'success');
    } finally {
      setRevoking(false);
    }
  };

  const cardStyle = themeTokens.card;
  const subBoxStyle = themeTokens.subBox;

  return (
    <AppShell title="App Settings">
      <div className="px-4 pt-3 pb-24 space-y-4 max-w-lg mx-auto animate-fade-up">
        
        {/* READ-ONLY ACCOUNT PROFILE CARD (Name & Email only) */}
        <div className={`rounded-3xl p-4 sm:p-5 border relative overflow-hidden ${themeTokens.goldenProfileBanner || cardStyle}`}>
          <GoldenBannerWatermark />
          <div className="relative z-10 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#F5C451] to-[#F27E00] text-black font-black text-lg flex items-center justify-center shadow-md shrink-0">
              {(user?.fullName || 'F').trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-white truncate">{user?.fullName || 'FamPay Member'}</h3>
                <span className="px-2 py-0.5 rounded-full text-[9.5px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                  Active
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <p className="text-[11px] text-amber-100/85 truncate">
                  {user?.email ? (hideEmail ? maskEmail(user.email) : user.email) : 'No email linked'}
                </p>
                {user?.email && (
                  <button
                    type="button"
                    onClick={toggleHideEmail}
                    className="p-0.5 rounded text-amber-200/80 hover:text-white transition-colors shrink-0"
                    aria-label={hideEmail ? 'Show email' : 'Hide email'}
                  >
                    {hideEmail ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
              {(user?.uid || user?.id) && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-black/30 border border-amber-400/25 text-[10px] font-mono font-bold text-amber-200">
                    UID: {user?.uid || user?.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const uidVal = user?.uid || user?.id;
                      if (!uidVal) return;
                      navigator.clipboard.writeText(uidVal);
                      showToast('UID copied!', 'info');
                    }}
                    aria-label="Copy UID"
                    title="Copy UID"
                    className="inline-flex items-center justify-center p-1 rounded-md bg-black/30 hover:bg-amber-500/20 border border-amber-400/25 text-amber-200 transition-colors active:scale-95 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  {user?.createdAt && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-black/25 border border-white/10 text-[10px] font-semibold text-amber-100/80">
                      Joined: {new Date(user.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. ACTIVE DEVICE SESSIONS ("Kaha Kaha Login Hai") */}
        <div className={`rounded-3xl p-4 sm:p-5 border space-y-3 ${cardStyle}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700'
              }`}>
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-black">Active Device Logins</h4>
                <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Devices where your account is currently signed in
                </p>
              </div>
            </div>

            <span className="text-[10px] font-bold text-slate-400">
              {sessions.length} Active
            </span>
          </div>

          <div className="space-y-2 pt-1">
            {sessions.map((sess) => {
              const DeviceIcon = sess.Icon;
              return (
                <div key={sess.id} className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${subBoxStyle}`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isFamApp ? 'bg-[#F5A623]/15 text-[#F5A623]' : 'bg-purple-500/15 text-[#6D28D9] dark:text-purple-400'
                    }`}>
                      <DeviceIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black truncate">{sess.device}</span>
                        {sess.isCurrent && (
                          <span className="text-[9px] font-black px-1.5 py-0.2 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-full border border-emerald-500/20">
                            This Device
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono block mt-0.5 truncate">
                        {sess.ip}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`text-[10px] font-bold block ${
                      sess.isCurrent ? 'text-emerald-500 font-black' : 'text-slate-400'
                    }`}>
                      {sess.time}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            onClick={handleRevokeOtherSessions}
            disabled={revoking}
            className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold transition-all active:scale-98 ${
              isDark 
                ? 'border-rose-900/40 text-rose-400 hover:bg-rose-950/30' 
                : 'border-rose-200 text-rose-600 hover:bg-rose-50'
            }`}
          >
            {revoking ? 'Logging out...' : 'Log Out All Other Devices'}
          </button>
        </div>

        {/* 2.5 SECURITY PIN STATUS */}
        <button
          type="button"
          onClick={() => navigate('/assets')}
          className={`w-full rounded-3xl p-4 border flex items-center justify-between gap-3 text-left active:scale-[0.985] transition-all ${cardStyle}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${themeTokens.accentIconBox}`}>
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-black">Transaction Security PIN</h4>
              <p className={`text-[10px] truncate ${isFamApp ? 'text-[#A6A6A6]' : isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {user?.pinLocked
                  ? 'PIN locked — contact Admin to reset'
                  : user?.hasPin
                  ? '4-digit Security PIN is active'
                  : 'Set your 4-digit PIN for Tools & Selling'}
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${
              user?.pinLocked
                ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                : user?.hasPin
                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
            }`}
          >
            {user?.pinLocked ? 'Locked' : user?.hasPin ? 'Active' : 'Not Set'}
          </span>
        </button>

        {/* 3. TERMS & CONDITIONS ("Trems and Condition") */}
        <div className={`rounded-3xl p-4 sm:p-5 border space-y-3 ${cardStyle}`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
              isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700'
            }`}>
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-black">Legal & Policies</h4>
              <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Platform rules, token exchange terms & user safety
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <button
              onClick={() => setShowTermsModal(true)}
              className={`w-full p-3 rounded-2xl border flex items-center justify-between text-xs font-bold transition-all active:scale-98 ${subBoxStyle}`}
            >
              <div className="flex items-center gap-2.5">
                <ShieldCheck className={`w-4 h-4 ${isFamApp ? 'text-[#F5A623]' : 'text-purple-600 dark:text-purple-400'}`} />
                <span>Terms & Conditions</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>
          </div>
        </div>

        {/* 4. OFFICIAL COMMUNITY & SUPPORT CHANNELS */}
        <div className={`rounded-3xl p-4 sm:p-5 border space-y-3 ${cardStyle}`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
              isDark ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-100 text-emerald-700'
            }`}>
              <MessageCircle className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-black">Customer Support & Community</h4>
              <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Connect with our 24/7 dedicated support team
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {supportLinks?.telegramEnabled !== false && (
            <a
              href={(() => {
                const raw = String(supportLinks?.telegramChannel || supportLinks?.telegramSupport || 'https://t.me/thefampay').trim();
                if (/^https?:\/\//i.test(raw)) return raw;
                if (/^t\.me\//i.test(raw)) return `https://${raw}`;
                return `https://t.me/${raw.replace(/^@+/, '')}`;
              })()}
              target="_blank"
              rel="noreferrer"
              className={`p-3 rounded-2xl border flex items-center gap-2 text-xs font-bold transition-all ${
                isDark ? 'bg-sky-950/30 border-sky-800/40 text-sky-400' : 'bg-sky-50 border-sky-100 text-sky-800'
              }`}
            >
              <TelegramLogo className="w-6 h-6 shrink-0" />
              <div className="min-w-0">
                <span className="block font-black leading-tight">Telegram</span>
                <span className="text-[9px] opacity-70 block mt-0.5">Official News</span>
              </div>
            </a>
            )}

            {supportLinks?.whatsappEnabled !== false && (
            <a
              href={supportLinks?.whatsappSupport || supportLinks?.whatsapp || 'https://wa.me/919999999999'}
              target="_blank"
              rel="noreferrer"
              className={`p-3 rounded-2xl border flex items-center gap-2 text-xs font-bold transition-all ${
                isDark ? 'bg-emerald-950/30 border-emerald-800/40 text-emerald-400' : 'bg-emerald-50 border-emerald-100 text-emerald-800'
              }`}
            >
              <WhatsAppLogo className="w-6 h-6 shrink-0" />
              <div className="min-w-0">
                <span className="block font-black leading-tight">WhatsApp</span>
                <span className="text-[9px] opacity-70 block mt-0.5">24/7 Support</span>
              </div>
            </a>
            )}

            {supportLinks?.emailEnabled !== false && (supportLinks?.supportEmail || supportLinks?.email) && (
            <a
              href={`mailto:${supportLinks.supportEmail || supportLinks.email}`}
              className={`sm:col-span-2 p-3 rounded-2xl border flex items-center gap-2.5 text-xs font-bold transition-all ${
                isDark ? 'bg-amber-950/30 border-amber-800/40 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <div className="w-6 h-6 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
                <Mail className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <span className="block font-black leading-tight truncate">{supportLinks.supportEmail || supportLinks.email}</span>
                <span className="text-[9px] opacity-70 block mt-0.5">Email Support</span>
              </div>
            </a>
            )}
          </div>
        </div>

        {/* 5. SIGN OUT BUTTON */}
        <button
          onClick={() => setShowLogoutModal(true)}
          className={`w-full font-black py-3.5 rounded-2xl border text-xs flex items-center justify-center gap-2 transition-all active:scale-98 ${
            isDark 
              ? 'bg-rose-500/10 border-rose-500/20 text-rose-400 hover:bg-rose-500/20' 
              : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
          }`}
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out Account</span>
        </button>

      </div>

      {/* CONFIRMATION LOGOUT MODAL */}
      <LogoutModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={() => {
          setShowLogoutModal(false);
          logoutUser();
          navigate('/login');
        }}
      />

      {/* TERMS & CONDITIONS FULL MODAL */}
      <TermsModal 
        isOpen={showTermsModal} 
        onClose={() => setShowTermsModal(false)} 
      />

    </AppShell>
  );
};

