import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck, Lock, Mail, ArrowRight, Loader2, Eye, EyeOff,
  KeyRound, ArrowLeft, Sun, Moon, CheckCircle2, Smartphone
} from 'lucide-react';
import { authService } from '../../services/authService';
import { useAdminTheme } from '../context/AdminThemeContext';
import { FamBirdLogo } from '../../components/common/BrandIcons';

export const AdminLoginPage = () => {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useAdminTheme();

  // Mode: 'LOGIN' | '2FA' | 'FORGOT_EMAIL' | 'FORGOT_RESET'
  const [mode, setMode] = useState('LOGIN');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot Password State
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotRequires2fa, setForgotRequires2fa] = useState(false);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please provide administrative email and password');
      return;
    }
    if (mode === '2FA' && (!twoFactorCode || twoFactorCode.trim().length !== 6)) {
      setError('Please enter the 6-digit code from your Authenticator app');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await authService.login(
        email.trim(),
        password,
        mode === '2FA' ? twoFactorCode.trim() : ''
      );
      setLoading(false);

      if (res.requires2fa) {
        setMode('2FA');
        setError(mode === '2FA' ? (res.message || 'Invalid 2FA code') : '');
        return;
      }

      if (res.success && res.user && ['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(res.user.role) && res.token && res.token.startsWith('fp.')) {
        localStorage.setItem('fampay_admin_token', res.token);
        localStorage.setItem('fampay_admin_user', JSON.stringify(res.user));
        navigate('/admin');
      } else if (res.success && res.user && !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(res.user.role)) {
        setError('Access Denied: Account does not possess administrative privileges.');
      } else {
        setError(res.message || 'Invalid Administrative Credentials. Access Restricted.');
      }
    } catch {
      setLoading(false);
      setError('Administrative authentication server unreachable. Make sure the backend server is running.');
    }
  };

  const handleSendForgotOtp = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter your admin email address');
      return;
    }
    setLoading(true);
    setError('');
    setSuccessMsg('');
    const res = await authService.adminForgotPasswordSendOtp(email.trim());
    setLoading(false);
    if (res.success) {
      setForgotRequires2fa(Boolean(res.requires2fa));
      setSuccessMsg(res.message || 'OTP sent to your admin email!');
      setMode('FORGOT_RESET');
    } else {
      setError(res.message || 'Could not send reset OTP');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetOtp.trim() || newPassword.length < 6) {
      setError('Enter 6-digit Email OTP and new password (min 6 chars)');
      return;
    }
    if (forgotRequires2fa && twoFactorCode.trim().length !== 6) {
      setError('2FA is enabled on this admin account. Enter your 6-digit Authenticator code.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccessMsg('');
    const res = await authService.adminForgotPasswordReset({
      email: email.trim(),
      otp: resetOtp.trim(),
      newPassword,
      twoFactorCode: forgotRequires2fa ? twoFactorCode.trim() : ''
    });
    setLoading(false);
    if (res.success) {
      setSuccessMsg(res.message || 'Password reset! Sign in with your new password.');
      setPassword('');
      setResetOtp('');
      setNewPassword('');
      setTwoFactorCode('');
      setMode('LOGIN');
    } else {
      setError(res.message || 'Password reset failed');
    }
  };

  const pageBg = isDark
    ? 'bg-[#070B19] text-white'
    : 'bg-gradient-to-br from-[#EEF2FF] via-[#F8FAFC] to-[#E0E7FF] text-slate-900';

  const cardBg = isDark
    ? 'bg-[#0F172A]/90 border-slate-800 shadow-[0_24px_64px_rgba(0,0,0,0.6)]'
    : 'bg-white/95 border-slate-200/90 shadow-[0_24px_64px_rgba(37,99,235,0.12)]';

  const inputBg = isDark
    ? 'bg-slate-900/90 border-slate-700 text-white placeholder-slate-500 focus:border-blue-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white';

  return (
    <div className={`min-h-screen relative overflow-hidden flex items-center justify-center p-4 transition-colors duration-300 ${pageBg}`}>
      {/* Ambient Animated Background Orbs */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-blue-500/20 blur-3xl animate-pulse" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl animate-pulse" />

      {/* Top Corner Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        className={`fixed top-4 right-4 z-20 p-2.5 rounded-2xl border backdrop-blur-md transition-all active:scale-95 ${
          isDark
            ? 'bg-slate-900/80 border-slate-700 text-amber-400 hover:bg-slate-800'
            : 'bg-white/90 border-slate-200 text-slate-700 hover:bg-white shadow-sm'
        }`}
        title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      <div className={`relative z-10 w-full max-w-md rounded-[28px] border backdrop-blur-xl p-6 sm:p-8 space-y-6 animate-modal-pop ${cardBg}`}>
        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-amber-500/40 via-orange-500/30 to-amber-400/40 blur-md opacity-60 animate-pulse" />
            <div className="relative w-16 h-16 rounded-2xl bg-[#0D0D11] border border-amber-400/35 flex items-center justify-center text-white shadow-xl">
              {mode === '2FA' ? (
                <Smartphone className="w-8 h-8 text-amber-400" />
              ) : mode.startsWith('FORGOT') ? (
                <KeyRound className="w-8 h-8 text-amber-400" />
              ) : (
                <FamBirdLogo className="w-9 h-9 drop-shadow-[0_4px_14px_rgba(255,149,0,0.45)]" />
              )}
            </div>
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Sign In</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight">
              {mode === '2FA'
                ? 'Two-Factor Verification'
                : mode.startsWith('FORGOT')
                ? 'Reset Admin Password'
                : 'The FamPay Admin'}
            </h1>
            <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {mode === '2FA'
                ? 'Enter the 6-digit code from your Authenticator app'
                : mode === 'FORGOT_EMAIL'
                ? 'We will send a 6-digit verification OTP to your admin email'
                : mode === 'FORGOT_RESET'
                ? 'Verify Email OTP and set a strong new password'
                : 'Sign in to manage collections, deposits & live payouts'}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-500 text-xs font-bold animate-fade-up">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-2 animate-fade-up">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* STEP 1 & 2: LOGIN / 2FA FORM */}
        {(mode === 'LOGIN' || mode === '2FA') && (
          <form onSubmit={handleAdminLogin} autoComplete="off" className="space-y-4">
            {mode === 'LOGIN' ? (
              <>
                <div>
                  <label className="text-xs font-bold block mb-1.5">Admin Email</label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      autoComplete="off"
                      placeholder="admin@thefampay.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`w-full border rounded-xl pl-10 pr-4 py-3 text-xs font-semibold outline-none transition-all ${inputBg}`}
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold">Security Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setSuccessMsg('');
                        setMode('FORGOT_EMAIL');
                      }}
                      className="text-[11px] font-bold text-blue-600 hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      placeholder="Enter admin password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`w-full border rounded-xl pl-10 pr-10 py-3 text-xs font-semibold outline-none transition-all ${inputBg}`}
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-slate-400 hover:text-blue-500 p-0.5"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-3 animate-fade-up">
                <div>
                  <label className="text-xs font-bold block mb-1.5 text-center">6-Digit Authenticator Code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className={`w-full border rounded-2xl py-3.5 text-center text-xl font-mono font-black tracking-[0.45em] outline-none transition-all ${inputBg}`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTwoFactorCode('');
                    setError('');
                    setMode('LOGIN');
                  }}
                  className="text-xs font-bold text-slate-400 hover:text-blue-500 flex items-center gap-1 mx-auto"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Email & Password</span>
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:brightness-105 text-white font-black text-xs shadow-xl shadow-blue-600/25 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                <>
                  <span>{mode === '2FA' ? 'Verify 2FA & Sign In' : 'Authenticate Admin'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* STEP 3A: FORGOT PASSWORD — SEND EMAIL OTP */}
        {mode === 'FORGOT_EMAIL' && (
          <form onSubmit={handleSendForgotOtp} className="space-y-4 animate-fade-up">
            <div>
              <label className="text-xs font-bold block mb-1.5">Registered Admin Email</label>
              <div className="relative">
                <input
                  type="email"
                  required
                  placeholder="admin@thefampay.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full border rounded-xl pl-10 pr-4 py-3 text-xs font-semibold outline-none transition-all ${inputBg}`}
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black text-xs shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Send Reset OTP</span>}
            </button>

            <button
              type="button"
              onClick={() => { setError(''); setMode('LOGIN'); }}
              className="w-full text-xs font-bold text-slate-400 hover:text-blue-500 flex items-center justify-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          </form>
        )}

        {/* STEP 3B: FORGOT PASSWORD — VERIFY OTP (+ 2FA IF ON) & RESET */}
        {mode === 'FORGOT_RESET' && (
          <form onSubmit={handleResetPassword} className="space-y-3.5 animate-fade-up">
            <div>
              <label className="text-xs font-bold block mb-1">6-Digit Email OTP</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className={`w-full border rounded-xl px-4 py-2.5 text-xs font-mono font-bold tracking-widest outline-none ${inputBg}`}
              />
            </div>

            {forgotRequires2fa && (
              <div>
                <label className="text-xs font-bold block mb-1 text-indigo-500">2FA Authenticator Code (Required)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit 2FA code"
                  className={`w-full border rounded-xl px-4 py-2.5 text-xs font-mono font-bold tracking-widest outline-none ${inputBg}`}
                />
              </div>
            )}

            <div>
              <label className="text-xs font-bold block mb-1">New Admin Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className={`w-full border rounded-xl px-4 py-2.5 text-xs font-semibold outline-none ${inputBg}`}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black text-xs shadow-lg flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Reset Password</span>}
            </button>

            <button
              type="button"
              onClick={() => { setError(''); setMode('LOGIN'); }}
              className="w-full text-xs font-bold text-slate-400 hover:text-blue-500 flex items-center justify-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Cancel & Back to Login</span>
            </button>
          </form>
        )}

        <p className={`text-[11px] text-center pt-2 border-t ${isDark ? 'border-slate-800 text-slate-500' : 'border-slate-100 text-slate-400'}`}>
          The FamPay Admin • Protected with 2FA &amp; Encrypted Sessions
        </p>
      </div>
    </div>
  );
};
