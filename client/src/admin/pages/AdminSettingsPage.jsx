import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { apiService } from '../../services/apiService';
import { Settings, Save, Sun, Moon, MessageCircle, Check, Loader2, Palette, Sparkles, Smartphone, ExternalLink, Shield, Lock, Mail, Eye, EyeOff, ShieldCheck, QrCode, Copy, LogOut, Monitor, RefreshCw } from 'lucide-react';

export const AdminSettingsPage = () => {
  const { isDark, setTheme } = useAdminTheme();

  const { 
    marketSettings, 
    setMarketSettings, 
    supportLinks, 
    setSupportLinks,
    appName,
    setAppName,
    appTagline: globalAppTagline,
    setAppTagline: setGlobalAppTagline,
    appTheme,
    setAppTheme,
    showToast,
    refreshSettings
  } = useApp();

  const [appNameInput, setAppNameInput] = useState(appName || 'The FamPay');
  const [appTagline, setAppTagline] = useState('Instant Token Exchange & Secure Digital Wallet');
  const [appThemeInput, setAppThemeInput] = useState(appTheme || 'classic');
  const [minDeposit, setMinDeposit] = useState(500);
  const [minWithdraw, setMinWithdraw] = useState(100);
  const [apkDownloadUrl, setApkDownloadUrl] = useState('');
  const [l1Percent, setL1Percent] = useState(30);
  const [l2Percent, setL2Percent] = useState(10);
  const [l3Percent, setL3Percent] = useState(5);
  const [savingTheme, setSavingTheme] = useState(false);

  const [marketRate, setMarketRate] = useState(marketSettings.marketRate || 98.5);
  const [appRate, setAppRate] = useState(marketSettings.appRate || 100);
  const [bonusPercent, setBonusPercent] = useState(marketSettings.extraBonusPercent || 2);
  const [globalSell, setGlobalSell] = useState(marketSettings.globalSellEnabled ?? true);
  const [bankOnlyForUsdtSellers, setBankOnlyForUsdtSellers] = useState(
    marketSettings.bankOnlyForUsdtSellers ?? true
  );

  const [tgSupport, setTgSupport] = useState(supportLinks.telegramSupport || '');
  const [tgChannel, setTgChannel] = useState(supportLinks.telegramChannel || 'https://t.me/thefampayofficial');
  const [tgGroup, setTgGroup] = useState(supportLinks.telegramGroup || 'https://t.me/thefampaygroup');
  const [waSupport, setWaSupport] = useState(supportLinks.whatsappSupport || 'https://wa.me/919999988888');
  const [supportEmail, setSupportEmail] = useState(supportLinks.supportEmail || supportLinks.email || 'fastpay00005@gmail.com');
  const [tgEnabled, setTgEnabled] = useState(supportLinks.telegramEnabled !== false);
  const [waEnabled, setWaEnabled] = useState(supportLinks.whatsappEnabled !== false);
  const [emailEnabled, setEmailEnabled] = useState(supportLinks.emailEnabled !== false);
  const [welcomeEnabled, setWelcomeEnabled] = useState(true);
  const [welcomeSubject, setWelcomeSubject] = useState('Welcome to The FamPay');
  const [welcomeMessage, setWelcomeMessage] = useState('Hi {name},\n\nYour account ({email}) is now active. You can sign in anytime to access your dashboard.');
  const [isSaving, setIsSaving] = useState(false);

  // Admin Account Credentials State
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [currentAdminPassword, setCurrentAdminPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [showAdminPasswords, setShowAdminPasswords] = useState(false);
  const [savingCredentials, setSavingCredentials] = useState(false);

  // Admin 2FA Authenticator State
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [twoFaHasSecret, setTwoFaHasSecret] = useState(false);
  const [twoFaSetupData, setTwoFaSetupData] = useState(null); // { secret, qrUrl }
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaLoading, setTwoFaLoading] = useState(false);

  // Active Admin Devices & Sessions State
  const [adminSessions, setAdminSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  const loadAdminSessions = async () => {
    setLoadingSessions(true);
    try {
      const res = await apiService.adminGetSessions();
      if (res?.success) {
        setAdminSessions(Array.isArray(res.sessions) ? res.sessions : []);
      }
    } catch {} finally {
      setLoadingSessions(false);
    }
  };

  const handleLogoutAllDevices = async () => {
    setLoggingOutAll(true);
    try {
      const res = await apiService.adminLogoutAllSessions();
      if (res?.success) {
        showToast('All admin devices logged out. Signing out...', 'success');
        localStorage.removeItem('fampay_token');
        localStorage.removeItem('fampay_user');
        setTimeout(() => {
          window.location.href = '/admin/login';
        }, 700);
      } else {
        showToast(res?.message || 'Failed to log out all devices', 'error');
      }
    } catch {
      showToast('Failed to log out all devices', 'error');
    } finally {
      setLoggingOutAll(false);
    }
  };

  const handleRevokeSession = async (jti, isCurrent) => {
    try {
      const res = await apiService.adminRevokeSession(jti);
      if (res?.success) {
        showToast('Device session logged out', 'info');
        if (isCurrent) {
          localStorage.removeItem('fampay_token');
          localStorage.removeItem('fampay_user');
          window.location.href = '/admin/login';
          return;
        }
        loadAdminSessions();
      }
    } catch {
      showToast('Failed to revoke session', 'error');
    }
  };

  const load2faStatus = async () => {
    try {
      const res = await apiService.adminGet2faStatus();
      if (res?.success) {
        setTwoFaEnabled(Boolean(res.enabled));
        setTwoFaHasSecret(Boolean(res.hasSecret));
      }
    } catch {}
  };

  useEffect(() => {
    load2faStatus();
    loadAdminSessions();
  }, []);

  const handleStart2faSetup = async () => {
    setTwoFaLoading(true);
    try {
      const res = await apiService.adminSetup2fa();
      if (res?.success) {
        setTwoFaSetupData({ secret: res.secret, qrUrl: res.qrUrl });
        setTwoFaCode('');
      } else {
        showToast(res?.message || 'Could not start 2FA setup', 'error');
      }
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleVerify2faSetup = async (e) => {
    e.preventDefault();
    if (twoFaCode.trim().length !== 6) {
      showToast('Enter 6-digit code from Authenticator app', 'error');
      return;
    }
    setTwoFaLoading(true);
    try {
      const res = await apiService.adminVerify2faSetup(twoFaCode.trim());
      if (res?.success) {
        showToast('2FA Authenticator enabled!', 'success');
        setTwoFaEnabled(true);
        setTwoFaHasSecret(true);
        setTwoFaSetupData(null);
        setTwoFaCode('');
      } else {
        showToast(res?.message || 'Invalid 6-digit code', 'error');
      }
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleToggle2fa = async (nextEnabled) => {
    if (!nextEnabled && twoFaCode.trim().length !== 6) {
      showToast('Enter your current 6-digit 2FA code below to disable 2FA', 'error');
      return;
    }
    setTwoFaLoading(true);
    try {
      const res = await apiService.adminToggle2fa(nextEnabled, twoFaCode.trim());
      if (res?.success) {
        setTwoFaEnabled(Boolean(res.enabled));
        setTwoFaCode('');
        showToast(res.message || `2FA ${nextEnabled ? 'enabled' : 'disabled'}`, 'info');
      } else {
        showToast(res?.message || 'Failed to update 2FA', 'error');
      }
    } finally {
      setTwoFaLoading(false);
    }
  };

  useEffect(() => {
    apiService.adminGetAccount().then(res => {
      if (res.success && res.admin?.email) {
        setAdminEmailInput(res.admin.email);
      }
    });
    apiService.adminGetSettings().then(res => {
      if (res.success && res.settings) {
        if (res.settings.general) {
          if (res.settings.general.appName) setAppNameInput(res.settings.general.appName);
          if (res.settings.general.appTagline) setAppTagline(res.settings.general.appTagline);
          if (res.settings.general.appTheme) {
            const resolvedTheme = res.settings.general.appTheme === 'famapp' ? 'famapp' : 'classic';
            setAppThemeInput(resolvedTheme);
            setAppTheme(resolvedTheme);
          }
          if (res.settings.general.minDeposit !== undefined) setMinDeposit(res.settings.general.minDeposit);
          if (res.settings.general.minWithdraw !== undefined) setMinWithdraw(res.settings.general.minWithdraw);
          if (res.settings.general.apkDownloadUrl !== undefined) setApkDownloadUrl(res.settings.general.apkDownloadUrl);
        }
        if (res.settings.referral) {
          setL1Percent(res.settings.referral.l1Percent ?? 30);
          setL2Percent(res.settings.referral.l2Percent ?? 10);
          setL3Percent(res.settings.referral.l3Percent ?? 5);
        }
        if (res.settings.rates) {
          setMarketRate(res.settings.rates.marketRate ?? 98.5);
          setAppRate(res.settings.rates.appRate ?? 100);
          setBonusPercent(res.settings.rates.extraBonusPercent ?? 2);
          if (res.settings.rates.globalSellEnabled !== undefined) {
            setGlobalSell(res.settings.rates.globalSellEnabled);
          }
          if (res.settings.rates.bankOnlyForUsdtSellers !== undefined) {
            setBankOnlyForUsdtSellers(res.settings.rates.bankOnlyForUsdtSellers !== false);
          }
        }
        if (res.settings.welcome_email) {
          const we = res.settings.welcome_email;
          if (we.enabled !== undefined) setWelcomeEnabled(we.enabled !== false);
          if (we.subject !== undefined) setWelcomeSubject(we.subject);
          if (we.message !== undefined) setWelcomeMessage(we.message);
        }
        if (res.settings.support) {
          const sup = res.settings.support;
          setTgSupport(sup.telegramSupport ?? '');
          setTgChannel(sup.telegramChannel ?? 'https://t.me/thefampayofficial');
          setTgGroup(sup.telegramGroup ?? 'https://t.me/thefampaygroup');
          setWaSupport(sup.whatsapp ?? sup.whatsappSupport ?? 'https://wa.me/919999988888');
          setSupportEmail(sup.supportEmail ?? sup.email ?? 'fastpay00005@gmail.com');
          setTgEnabled(sup.telegramEnabled !== false);
          setWaEnabled(sup.whatsappEnabled !== false);
          setEmailEnabled(sup.emailEnabled !== false);
        }
      }
    });
  }, []);

  const handleSwitchUserAppTheme = async (nextAppTheme) => {
    const normalized = nextAppTheme === 'famapp' ? 'famapp' : 'classic';
    setAppThemeInput(normalized);
    setAppTheme(normalized);
    localStorage.setItem('fampay_app_theme', normalized);
    setSavingTheme(true);
    try {
      const res = await apiService.adminUpdateSettings({
        general: {
          appName: appNameInput.trim() || 'The FamPay',
          appTagline: appTagline.trim(),
          appTheme: normalized,
          minDeposit: Number(minDeposit),
          minWithdraw: Number(minWithdraw),
        }
      });
      if (res.success) {
        if (refreshSettings) refreshSettings();
        showToast(
          normalized === 'famapp'
            ? 'FamApp Official Theme enabled globally for all users!'
            : 'Classic Royal Purple Theme restored for all users!',
          'success'
        );
      } else {
        showToast(res.message || 'Theme updated locally', 'info');
      }
    } catch {
      showToast('Theme updated locally (check server connection to persist)', 'info');
    } finally {
      setSavingTheme(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const updatedGeneral = {
        appName: appNameInput.trim() || 'The FamPay',
        appTagline: appTagline.trim(),
        appTheme: appThemeInput,
        minDeposit: Number(minDeposit),
        minWithdraw: Number(minWithdraw),
        apkDownloadUrl: apkDownloadUrl.trim(),
      };
      const updatedReferral = {
        l1Percent: Number(l1Percent),
        l2Percent: Number(l2Percent),
        l3Percent: Number(l3Percent),
      };
      const updatedRates = {
        marketRate: Number(marketRate),
        appRate: Number(appRate),
        usdtInrRate: Number(appRate),
        tokenBuyPrice: Number(appRate),
        tokenSellPrice: Number(marketRate),
        extraBonusPercent: Number(bonusPercent),
        globalSellEnabled: globalSell,
        bankOnlyForUsdtSellers,
      };
      const normalizeTgUrl = (raw) => {
        const val = String(raw || '').trim();
        if (!val) return '';
        if (/^https?:\/\//i.test(val)) return val;
        if (/^t\.me\//i.test(val)) return `https://${val}`;
        return `https://t.me/${val.replace(/^@+/, '')}`;
      };
      const normalizeWaUrl = (raw) => {
        const val = String(raw || '').trim();
        if (!val) return '';
        if (/^https?:\/\//i.test(val)) return val;
        const digits = val.replace(/[^\d]/g, '');
        return digits ? `https://wa.me/${digits}` : val;
      };
      const cleanTgChannel = normalizeTgUrl(tgChannel);
      const cleanTgGroup = normalizeTgUrl(tgGroup);
      const cleanTgSupport = normalizeTgUrl(tgSupport) || cleanTgChannel;
      const cleanWaSupport = normalizeWaUrl(waSupport);
      const updatedSupport = {
        telegramChannel: cleanTgChannel,
        telegramGroup: cleanTgGroup,
        telegramSupport: cleanTgSupport,
        whatsapp: cleanWaSupport,
        whatsappSupport: cleanWaSupport,
        email: supportEmail.trim(),
        supportEmail: supportEmail.trim(),
        telegramEnabled: tgEnabled,
        whatsappEnabled: waEnabled,
        emailEnabled: emailEnabled,
      };

      setMarketSettings(prev => ({
        ...prev,
        ...updatedRates,
        ...updatedReferral,
        minDepositLimit: Number(updatedGeneral.minDeposit ?? prev.minDepositLimit),
        minWithdrawalLimit: Number(updatedGeneral.minWithdraw ?? prev.minWithdrawalLimit),
      }));
      setSupportLinks(prev => ({
        ...prev,
        ...updatedSupport
      }));

      const res = await apiService.adminUpdateSettings({
        general: updatedGeneral,
        rates: updatedRates,
        support: updatedSupport,
        referral: updatedReferral,
        welcome_email: {
          enabled: welcomeEnabled,
          subject: welcomeSubject.trim() || 'Welcome to The FamPay',
          message: welcomeMessage.trim() || 'Hi {name},\n\nYour account ({email}) is now active. You can sign in anytime to access your dashboard.',
        },
      });

      setIsSaving(false);
      if (res.success) {
        setAppName(updatedGeneral.appName);
        setAppTheme(updatedGeneral.appTheme);
        if (setGlobalAppTagline) setGlobalAppTagline(updatedGeneral.appTagline || 'Instant Digital Wallet & VIP Exchange');
        localStorage.setItem('fampay_app_name', updatedGeneral.appName);
        localStorage.setItem('fampay_app_tagline', updatedGeneral.appTagline || 'Instant Digital Wallet & VIP Exchange');
        localStorage.setItem('fampay_app_theme', updatedGeneral.appTheme);
        document.title = updatedGeneral.appName;
        if (refreshSettings) refreshSettings();
        showToast('Platform settings saved successfully to Supabase!', 'success');
      } else {
        showToast(res.message || 'Saved settings', 'info');
      }
    } catch (err) {
      setIsSaving(false);
      showToast('Settings saved to session', 'info');
    }
  };

  const cardStyle = isDark
    ? 'bg-[#111C44] border-slate-800 shadow-md text-white'
    : 'bg-white border-slate-200/90 shadow-xs text-slate-800';

  const inputStyle = isDark
    ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-blue-500';

  return (
    <div className="space-y-6">
      <AdminTabBar group="settings" />
      
      <div>
        <h2 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
          <Settings className="w-5 h-5 text-blue-500" />
          <span>Platform Settings & Appearance</span>
        </h2>
        <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          Configure theme display mode, live exchange rates, purchase bonus rules, and official support channels
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6 max-w-2xl">
        
        {/* ======================================================== */}
        {/* 1. BRAND & PLATFORM IDENTITY (DYNAMIC APP NAME & LIMITS) */}
        {/* ======================================================== */}
        <div className={`p-4 sm:p-6 rounded-2xl border space-y-4 ${cardStyle}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black flex items-center gap-2">
              <Settings className="w-4 h-4 text-purple-500" />
              <span>Platform Brand & Global Limits</span>
            </h3>
            <span className="text-[10px] font-bold text-purple-500 uppercase tracking-wider">Live Control</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-bold block mb-1">Application Name (Headers & Titles)</label>
              <input
                type="text"
                required
                value={appNameInput}
                onChange={(e) => setAppNameInput(e.target.value)}
                placeholder="The FamPay"
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold ${inputStyle}`}
              />
            </div>

            <div>
              <label className="font-bold block mb-1">Platform Tagline</label>
              <input
                type="text"
                value={appTagline}
                onChange={(e) => setAppTagline(e.target.value)}
                placeholder="Instant Token Exchange & Secure Wallet"
                className={`w-full px-3 py-2.5 rounded-xl border text-xs ${inputStyle}`}
              />
            </div>

            <div>
              <label className="font-bold block mb-1">Minimum Deposit Amount (₹)</label>
              <input
                type="number"
                value={minDeposit}
                onChange={(e) => setMinDeposit(e.target.value)}
                placeholder="500"
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono font-bold ${inputStyle}`}
              />
            </div>

            <div>
              <label className="font-bold block mb-1">Minimum Cash Out Limit (₹)</label>
              <input
                type="number"
                value={minWithdraw}
                onChange={(e) => setMinWithdraw(e.target.value)}
                placeholder="100"
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono font-bold ${inputStyle}`}
              />
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 2. USER APP BRAND THEME (ADMIN-ONLY GLOBAL CONTROL)      */}
        {/* ======================================================== */}
        <div className={`p-4 sm:p-6 rounded-2xl border space-y-4 ${cardStyle}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-amber-500" />
                <span>User App Brand Theme (Global)</span>
              </h3>
              <p className={`text-[11px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Controls the live visual theme for all end users (Login, Home, Wallet &amp; Pages). Users cannot override this.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className={`text-[10px] font-bold px-2.5 py-1 rounded-full border flex items-center gap-1 transition-all ${
                  isDark
                    ? 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>Open App</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <span className={`text-[10px] font-black px-2.5 py-1 rounded-full shrink-0 ${
                appThemeInput === 'famapp'
                  ? 'bg-[#F5A623] text-black'
                  : 'bg-purple-500/15 text-purple-400 border border-purple-500/30'
              }`}>
                {savingTheme ? 'Saving...' : appThemeInput === 'famapp' ? 'FamApp Live' : 'Classic Live'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Classic Royal Purple Theme */}
            <button
              type="button"
              disabled={savingTheme}
              onClick={() => handleSwitchUserAppTheme('classic')}
              className={`p-4 rounded-xl border text-left flex items-start gap-3 transition-all active:scale-98 ${
                appThemeInput === 'classic'
                  ? isDark
                    ? 'border-purple-500 bg-purple-600/15 ring-2 ring-purple-500/30 text-white'
                    : 'border-purple-600 bg-purple-50 ring-2 ring-purple-500/25 text-slate-900'
                  : isDark
                  ? 'border-slate-800 hover:bg-slate-800/50 text-slate-300'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6D28D9] to-[#4C1D95] text-white flex items-center justify-center shrink-0 shadow-sm font-black">
                F
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black">Classic Theme</span>
                  {appThemeInput === 'classic' && (
                    <span className="text-[10px] font-black text-purple-400 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Active
                    </span>
                  )}
                </div>
                <p className={`text-[10px] mt-1 leading-snug ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Existing Royal Purple &amp; Day/Night user theme (preserved as-is).
                </p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="w-3 h-3 rounded-full bg-[#FAF9FE] border border-slate-400" />
                  <span className="w-3 h-3 rounded-full bg-[#6D28D9]" />
                  <span className="w-3 h-3 rounded-full bg-[#0B0F19] border border-slate-600" />
                </div>
              </div>
            </button>

            {/* FamApp Official Theme (famapp.in) */}
            <button
              type="button"
              disabled={savingTheme}
              onClick={() => handleSwitchUserAppTheme('famapp')}
              className={`p-4 rounded-xl border text-left flex items-start gap-3 transition-all active:scale-98 ${
                appThemeInput === 'famapp'
                  ? 'border-[#F5A623] bg-[#1F1F21] ring-2 ring-[#F5A623]/40 text-white'
                  : isDark
                  ? 'border-slate-800 bg-[#141416]/70 hover:border-[#F5A623]/50 text-slate-200'
                  : 'border-slate-300 bg-[#121212] hover:border-[#F5A623] text-white'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#EEA602] via-[#F79223] to-[#C56D09] text-black flex items-center justify-center shrink-0 shadow-sm font-black text-base">
                f
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-white flex items-center gap-1">
                    FamApp Official
                    <Sparkles className="w-3 h-3 text-[#F5A623]" />
                  </span>
                  {appThemeInput === 'famapp' && (
                    <span className="text-[10px] font-black text-[#F5A623] flex items-center gap-1">
                      <Check className="w-3 h-3" /> Active
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[#CECECE] mt-1 leading-snug">
                  famapp.in obsidian black (#080808), charcoal cards (#1F1F21) &amp; amber (#F5A623).
                </p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="w-3 h-3 rounded-full bg-[#080808] border border-white/30" />
                  <span className="w-3 h-3 rounded-full bg-[#1F1F21] border border-white/30" />
                  <span className="w-3 h-3 rounded-full bg-[#F5A623]" />
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 3. ADMIN PORTAL APPEARANCE (DARK / LIGHT MODE)           */}
        {/* ======================================================== */}
        <div className={`p-4 sm:p-6 rounded-2xl border space-y-4 ${cardStyle}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black flex items-center gap-2">
              <Palette className="w-4 h-4 text-indigo-500" />
              <span>Admin Appearance & Color Theme</span>
            </h3>
            <span className="text-[10px] font-bold text-blue-500 uppercase tracking-wider">Interface</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Dark Mode Option */}
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`p-3.5 sm:p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all active:scale-95 ${
                isDark 
                  ? 'border-blue-500 bg-blue-600/15 text-white ring-2 ring-blue-500/30 font-black shadow-sm' 
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 text-slate-600'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-indigo-400 shadow-sm">
                <Moon className="w-5 h-5" />
              </div>
              <div className="text-center">
                <span className="text-xs font-black block">Dark Mode</span>
                <span className="text-[10px] text-slate-400">Night & High Contrast</span>
              </div>
              {isDark && (
                <span className="text-[10px] font-bold text-blue-500 flex items-center gap-1">
                  <Check className="w-3 h-3" /> Active
                </span>
              )}
            </button>

            {/* Light Mode Option */}
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`p-3.5 sm:p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all active:scale-95 ${
                !isDark 
                  ? 'border-blue-500 bg-blue-50 text-blue-700 ring-2 ring-blue-500/30 font-black shadow-sm' 
                  : 'border-slate-800 hover:bg-slate-800/60 text-slate-400'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-sm">
                <Sun className="w-5 h-5" />
              </div>
              <div className="text-center">
                <span className="text-xs font-black block">Light Mode</span>
                <span className="text-[10px] text-slate-400">Clean White & Day</span>
              </div>
              {!isDark && (
                <span className="text-[10px] font-bold text-blue-600 flex items-center gap-1">
                  <Check className="w-3 h-3" /> Active
                </span>
              )}
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 2. MARKET RATES BOX                                      */}
        {/* ======================================================== */}
        <div className={`p-4 sm:p-6 rounded-2xl border space-y-4 ${cardStyle}`}>
          <h3 className="text-sm font-black flex items-center gap-2">
            <Settings className="w-4 h-4 text-blue-500" />
            <span>Exchange Rates & Reward Formula</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-bold block mb-1">External Market Rate (₹)</label>
              <input
                type="number"
                step="0.01"
                value={marketRate}
                onChange={(e) => setMarketRate(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono font-bold ${inputStyle}`}
              />
            </div>

            <div>
              <label className="font-bold block mb-1 text-blue-500">The FamPay App Rate (₹)</label>
              <input
                type="number"
                step="0.01"
                value={appRate}
                onChange={(e) => setAppRate(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono font-black ${
                  isDark ? 'bg-slate-800 border-blue-500/40 text-blue-400' : 'bg-blue-50/50 border-blue-200 text-blue-600'
                }`}
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="font-bold block mb-1">Extra Reward Bonus % (On Purchases)</label>
            <input
              type="number"
              step="0.1"
              value={bonusPercent}
              onChange={(e) => setBonusPercent(e.target.value)}
              className={`w-full px-3 py-2.5 rounded-xl border text-xs font-black ${
                isDark ? 'bg-slate-800 border-emerald-500/40 text-emerald-400' : 'bg-emerald-50/50 border-emerald-200 text-emerald-600'
              }`}
            />
            <span className="text-[10px] text-slate-400 mt-1 block">
              Example: 2% bonus on ₹10,000 order gives ₹200 extra bonus tokens.
            </span>
          </div>

          {/* 3-Level Referral Commission (%) Settings */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <p className="text-xs font-black text-indigo-500">Referral Commission Rates (% on INR Deposits)</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="font-bold block mb-1 text-[11px]">Level 1 (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={l1Percent}
                  onChange={(e) => setL1Percent(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold ${inputStyle}`}
                />
              </div>
              <div>
                <label className="font-bold block mb-1 text-[11px]">Level 2 (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={l2Percent}
                  onChange={(e) => setL2Percent(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold ${inputStyle}`}
                />
              </div>
              <div>
                <label className="font-bold block mb-1 text-[11px]">Level 3 (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={l3Percent}
                  onChange={(e) => setL3Percent(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold ${inputStyle}`}
                />
              </div>
            </div>
          </div>

          {/* Android App APK Download URL */}
          <div className="text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
            <label className="font-bold block mb-1">Android App APK Download URL (Shown to Users)</label>
            <input
              type="url"
              value={apkDownloadUrl}
              onChange={(e) => setApkDownloadUrl(e.target.value)}
              placeholder="https://.../thefampay.apk"
              className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold ${inputStyle}`}
            />
          </div>

          {/* Master Global Sell Switch */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <span className="font-bold block">Global Token Selling Switch</span>
              <span className="text-slate-400 text-[11px]">Enable or pause token selling for all platform users</span>
            </div>
            <button
              type="button"
              onClick={() => setGlobalSell(!globalSell)}
              className={`w-12 h-6 rounded-full transition-colors relative p-1 active:scale-95 shrink-0 ${
                globalSell ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform transform ${
                globalSell ? 'translate-x-6' : 'translate-x-0'
              }`} />
            </button>
          </div>

          {/* Bank Account: Only for USDT Sellers Switch */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs gap-3">
            <div>
              <span className="font-bold block">Bank Tool: Only for USDT Sellers</span>
              <span className="text-slate-400 text-[11px]">
                When enabled, only users with a USDT deposit can add Bank accounts (others can add UPI only)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setBankOnlyForUsdtSellers(!bankOnlyForUsdtSellers)}
              className={`w-12 h-6 rounded-full transition-colors relative p-1 active:scale-95 shrink-0 ${
                bankOnlyForUsdtSellers ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform transform ${
                bankOnlyForUsdtSellers ? 'translate-x-6' : 'translate-x-0'
              }`} />
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 3. COMMUNITY & SUPPORT HANDLES                           */}
        {/* ======================================================== */}
        <div className={`p-4 sm:p-6 rounded-2xl border space-y-4 ${cardStyle}`}>
          <h3 className="text-sm font-black flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-emerald-500" />
            <span>Community & Official Support Links</span>
          </h3>

          <div className="space-y-3 text-xs">
            {/* Telegram + Toggle */}
            <div className={`p-3 rounded-xl border space-y-2.5 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-slate-50/70'}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-black text-sky-500">Telegram Support</span>
                <button
                  type="button"
                  onClick={() => setTgEnabled(!tgEnabled)}
                  className={`w-11 h-6 rounded-full transition-colors relative p-1 active:scale-95 shrink-0 ${
                    tgEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  title="Toggle Telegram support visibility in user app"
                >
                  <div className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform transform ${tgEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
              <div>
                <label className="font-bold block mb-1">Telegram Customer Support (@username or t.me link)</label>
                <input
                  type="text"
                  value={tgSupport}
                  onChange={(e) => setTgSupport(e.target.value)}
                  placeholder="@fampaysupport or https://t.me/fampaysupport"
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono ${inputStyle}`}
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Official Telegram Channel</label>
                <input
                  type="url"
                  value={tgChannel}
                  onChange={(e) => setTgChannel(e.target.value)}
                  placeholder="https://t.me/thefampayofficial"
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono ${inputStyle}`}
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Official Telegram Group</label>
                <input
                  type="url"
                  value={tgGroup}
                  onChange={(e) => setTgGroup(e.target.value)}
                  placeholder="https://t.me/thefampaygroup"
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono ${inputStyle}`}
                />
              </div>
            </div>

            {/* WhatsApp + Toggle */}
            <div className={`p-3 rounded-xl border space-y-2.5 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-slate-50/70'}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-black text-emerald-500">WhatsApp Support</span>
                <button
                  type="button"
                  onClick={() => setWaEnabled(!waEnabled)}
                  className={`w-11 h-6 rounded-full transition-colors relative p-1 active:scale-95 shrink-0 ${
                    waEnabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  title="Toggle WhatsApp support visibility in user app"
                >
                  <div className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform transform ${waEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
              <div>
                <label className="font-bold block mb-1">WhatsApp Customer Support URL / Number</label>
                <input
                  type="text"
                  value={waSupport}
                  onChange={(e) => setWaSupport(e.target.value)}
                  placeholder="https://wa.me/919999988888"
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono ${inputStyle}`}
                />
              </div>
            </div>

            {/* Email + Toggle */}
            <div className={`p-3 rounded-xl border space-y-2.5 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-slate-50/70'}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-black text-amber-500">Email Support</span>
                <button
                  type="button"
                  onClick={() => setEmailEnabled(!emailEnabled)}
                  className={`w-11 h-6 rounded-full transition-colors relative p-1 active:scale-95 shrink-0 ${
                    emailEnabled ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  title="Toggle Email support visibility in user app"
                >
                  <div className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform transform ${emailEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
              <div>
                <label className="font-bold block mb-1">Support Email Address</label>
                <input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  placeholder="support@thefampay.com"
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono ${inputStyle}`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Welcome Email Editor */}
        <div className={`p-4 sm:p-6 rounded-2xl border space-y-4 ${cardStyle}`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-500" />
              <div>
                <h2 className="text-sm font-black">Welcome Email Message (New User)</h2>
                <p className="text-[11px] text-slate-400">
                  Customize the email sent after registration. Variables: <code>{'{name}'}</code>, <code>{'{email}'}</code>, <code>{'{app}'}</code>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWelcomeEnabled(v => !v)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition-colors ${
                welcomeEnabled
                  ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                  : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
              }`}
            >
              {welcomeEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold block mb-1 text-slate-400">Email Subject</label>
              <input
                type="text"
                value={welcomeSubject}
                onChange={(e) => setWelcomeSubject(e.target.value)}
                placeholder="Welcome to The FamPay"
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold ${inputStyle}`}
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1 text-slate-400">Email Body Message</label>
              <textarea
                rows={4}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                placeholder="Hi {name}, your account ({email}) is now active."
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-medium leading-relaxed ${inputStyle}`}
              />
            </div>
          </div>
        </div>

        {/* Save Button */}
        <button
          type="submit"
          disabled={isSaving}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-3.5 rounded-2xl shadow-lg shadow-blue-600/20 active:scale-98 transition-all flex items-center justify-center gap-2 text-xs"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>Save Configuration Changes</span>
        </button>

      </form>

      {/* ======================================================== */}
      {/* 4. SUPERADMIN CREDENTIALS (EMAIL & PASSWORD)             */}
      {/* ======================================================== */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!currentAdminPassword) {
            showToast('Please enter your current security password', 'error');
            return;
          }
          if (newAdminPassword && newAdminPassword.length < 6) {
            showToast('New password must be at least 6 characters', 'error');
            return;
          }
          if (newAdminPassword && newAdminPassword !== confirmAdminPassword) {
            showToast('New password and confirm password do not match', 'error');
            return;
          }
          setSavingCredentials(true);
          try {
            const res = await apiService.adminUpdateAccount({
              currentPassword: currentAdminPassword,
              newEmail: adminEmailInput.trim(),
              newPassword: newAdminPassword.trim() || undefined,
            });
            if (res.success) {
              if (res.token && res.token.startsWith('fp.')) {
                localStorage.setItem('fampay_admin_token', res.token);
              }
              if (res.admin) {
                localStorage.setItem('fampay_admin_user', JSON.stringify(res.admin));
                setAdminEmailInput(res.admin.email || adminEmailInput);
              }
              setCurrentAdminPassword('');
              setNewAdminPassword('');
              setConfirmAdminPassword('');
              showToast('Admin email/password updated successfully!', 'success');
            } else {
              showToast(res.message || 'Failed to update admin credentials', 'error');
            }
          } catch (err) {
            showToast(err.message || 'Error updating admin credentials', 'error');
          } finally {
            setSavingCredentials(false);
          }
        }}
        autoComplete="off"
        className={`p-4 sm:p-6 rounded-2xl border space-y-4 ${cardStyle}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Shield className="w-4 h-4 text-rose-500" />
              <span>Admin Login Email &amp; Password</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Update your SuperAdmin login email or security password directly from here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdminPasswords(!showAdminPasswords)}
            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 ${
              isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {showAdminPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showAdminPasswords ? 'Hide' : 'Show'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="font-bold block mb-1">Admin Login Email</label>
            <div className="relative">
              <input
                type="email"
                required
                autoComplete="off"
                value={adminEmailInput}
                onChange={(e) => setAdminEmailInput(e.target.value)}
                placeholder="admin@thefampay.com"
                className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs font-medium ${inputStyle}`}
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          <div>
            <label className="font-bold block mb-1">Current Security Password *</label>
            <div className="relative">
              <input
                type={showAdminPasswords ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={currentAdminPassword}
                onChange={(e) => setCurrentAdminPassword(e.target.value)}
                placeholder="Enter current password"
                className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs ${inputStyle}`}
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          <div>
            <label className="font-bold block mb-1">New Password (Optional)</label>
            <div className="relative">
              <input
                type={showAdminPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                placeholder="Leave blank to keep same"
                className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs ${inputStyle}`}
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          <div>
            <label className="font-bold block mb-1">Confirm New Password</label>
            <div className="relative">
              <input
                type={showAdminPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmAdminPassword}
                onChange={(e) => setConfirmAdminPassword(e.target.value)}
                placeholder="Re-enter new password"
                className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs ${inputStyle}`}
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingCredentials}
          className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black py-3 rounded-2xl shadow-lg shadow-rose-600/20 active:scale-98 transition-all flex items-center justify-center gap-2 text-xs disabled:opacity-50"
        >
          {savingCredentials ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
          <span>Update Admin Email &amp; Password</span>
        </button>
      </form>

      {/* 5. TWO-FACTOR AUTHENTICATION (2FA AUTHENTICATOR)         */}
      <div className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${cardStyle}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black tracking-tight flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Two-Factor Authentication (2FA)</span>
            </h3>
            <p className={`text-[11px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              When ON, Admin Login &amp; Password Reset require a 6-digit code from Google Authenticator / Authy.
            </p>
          </div>
          <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase self-start sm:self-center ${
            twoFaEnabled
              ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
              : 'bg-slate-500/15 text-slate-400 border border-slate-500/20'
          }`}>
            {twoFaEnabled ? '2FA Active' : '2FA Off'}
          </span>
        </div>

        {twoFaSetupData ? (
          <form onSubmit={handleVerify2faSetup} className={`p-4 rounded-2xl border space-y-4 ${
            isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs shrink-0">
                <img src={twoFaSetupData.qrUrl} alt="2FA QR Code" className="w-36 h-36 object-contain" />
              </div>
              <div className="space-y-2 text-xs flex-1 min-w-0">
                <p className="font-black text-blue-500 flex items-center gap-1.5">
                  <QrCode className="w-4 h-4" />
                  <span>1. Scan QR in Google Authenticator</span>
                </p>
                <p className="text-[11px] opacity-75">
                  Or enter this secret key manually in your Authenticator app:
                </p>
                <div className="flex items-center gap-2">
                  <code className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold break-all border ${
                    isDark ? 'bg-slate-950 border-slate-700 text-amber-400' : 'bg-white border-slate-200 text-slate-800'
                  }`}>
                    {twoFaSetupData.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(twoFaSetupData.secret);
                      showToast('2FA secret copied!', 'info');
                    }}
                    className="p-2 rounded-xl bg-blue-500/15 text-blue-500 hover:bg-blue-500/25 shrink-0"
                    title="Copy Secret"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={twoFaCode}
                onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit code to verify"
                className={`flex-1 rounded-xl px-4 py-2.5 border text-xs font-mono font-bold tracking-widest outline-none ${inputStyle}`}
              />
              <button
                type="submit"
                disabled={twoFaLoading}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <Check className="w-4 h-4" />
                <span>Verify &amp; Enable 2FA</span>
              </button>
              <button
                type="button"
                onClick={() => setTwoFaSetupData(null)}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold ${
                  isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'
                }`}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {twoFaEnabled ? (
              <>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit 2FA code to disable"
                  className={`flex-1 rounded-xl px-4 py-2.5 border text-xs font-mono font-bold tracking-widest outline-none ${inputStyle}`}
                />
                <button
                  type="button"
                  disabled={twoFaLoading}
                  onClick={() => handleToggle2fa(false)}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 hover:bg-rose-500 hover:text-white text-xs font-black transition-all active:scale-95"
                >
                  Disable 2FA
                </button>
              </>
            ) : (
              <>
                {twoFaHasSecret && (
                  <button
                    type="button"
                    disabled={twoFaLoading}
                    onClick={() => handleToggle2fa(true)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all active:scale-95"
                  >
                    Turn ON Existing 2FA
                  </button>
                )}
                <button
                  type="button"
                  disabled={twoFaLoading}
                  onClick={handleStart2faSetup}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
                >
                  <QrCode className="w-4 h-4" />
                  <span>{twoFaHasSecret ? 'Re-Setup Authenticator QR' : 'Setup 2FA Authenticator'}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Active Admin Devices & Logout All Devices */}
      <div className={`p-5 sm:p-6 rounded-3xl border space-y-4 ${cardStyle}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-sm font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Active Admin Devices & IP Sessions
              </h3>
              <p className="text-[11px] text-slate-400">
                Monitor signed-in admin browsers/IPs and log out all devices anytime.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAdminSessions}
              disabled={loadingSessions}
              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingSessions ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleLogoutAllDevices}
              disabled={loggingOutAll}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all active:scale-95 disabled:opacity-60"
            >
              {loggingOutAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
              <span>Logout All Devices</span>
            </button>
          </div>
        </div>

        {loadingSessions && adminSessions.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">Loading active devices...</p>
        ) : adminSessions.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            No tracked device sessions yet. Sign in again to register this device & IP.
          </p>
        ) : (
          <div className="space-y-2.5">
            {adminSessions.map((s) => (
              <div
                key={s.jti}
                className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                  isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {s.device || 'Admin Browser'}
                    </span>
                    {s.isCurrent && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-black">
                        Current Device
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-500 font-mono text-[10px] font-bold">
                      IP: {s.ip || 'Unknown'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    {s.email} • Last active: {s.lastActiveAt ? new Date(s.lastActiveAt).toLocaleString('en-IN') : 'Just now'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevokeSession(s.jti, s.isCurrent)}
                  className="px-3 py-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-[11px] font-bold shrink-0 hover:bg-rose-500/20"
                >
                  Logout
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
