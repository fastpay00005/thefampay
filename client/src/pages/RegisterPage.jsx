import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { authService } from '../services/authService';
import { signInWithGoogle } from '../services/supabaseClient';
import { User, Mail, Smartphone, Lock, Gift, ArrowRight, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { TermsModal } from '../components/common/TermsModal';
import { FamBirdLogo } from '../components/common/BrandIcons';

const GoogleIcon = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

export const RegisterPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { appName, appTagline, marketSettings, showToast, isFamApp } = useApp();

  const refCodeFromUrl =
    searchParams.get('ref') ||
    searchParams.get('invite') ||
    (typeof window !== 'undefined' ? localStorage.getItem('fampay_pending_ref') : '') ||
    '';

  const [formData, setFormData] = useState({
    fullName: '',
    mobile: '',
    email: '',
    password: '',
    confirmPassword: '',
    referralCode: refCodeFromUrl,
    agreeTerms: true,
  });

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [refStatus, setRefStatus] = useState({ state: 'idle', referrerName: '' });

  useEffect(() => {
    const ref = searchParams.get('ref') || searchParams.get('invite');
    if (ref) {
      setFormData(prev => ({ ...prev, referralCode: ref.trim().toUpperCase() }));
    }
  }, [searchParams]);

  useEffect(() => {
    const cleanCode = String(formData.referralCode || '').trim();
    if (!cleanCode) {
      setRefStatus({ state: 'idle', referrerName: '' });
      return undefined;
    }
    if (cleanCode.length < 4) {
      setRefStatus({ state: 'invalid', referrerName: '' });
      return undefined;
    }

    let cancelled = false;
    setRefStatus({ state: 'checking', referrerName: '' });
    const timer = setTimeout(async () => {
      const res = await authService.validateReferralCode(cleanCode);
      if (cancelled) return;
      if (res?.success && res.valid) {
        setRefStatus({ state: 'valid', referrerName: res.referrerName || '' });
      } else {
        setRefStatus({ state: 'invalid', referrerName: '' });
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [formData.referralCode]);

  const handleChange = (e) => {
    const rawValue = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    const value = e.target.name === 'mobile'
      ? String(rawValue).replace(/\D/g, '').slice(0, 10)
      : rawValue;
    setFormData({ ...formData, [e.target.name]: value });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!formData.agreeTerms) {
      showToast('Please agree to the Terms & Conditions to proceed', 'error');
      return;
    }
    if (!/^\d{10}$/.test(String(formData.mobile || ''))) {
      showToast('Please enter a valid 10-digit mobile number', 'error');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      showToast('Passwords do not match!', 'error');
      return;
    }
    if (formData.password.length < 6) {
      showToast('Password must be at least 6 characters long', 'error');
      return;
    }

    const cleanRef = String(formData.referralCode || '').trim();
    if (cleanRef) {
      if (refStatus.state === 'invalid') {
        showToast('Invalid referral code. Please enter a valid code or clear it.', 'error');
        return;
      }
      if (refStatus.state !== 'valid') {
        setLoading(true);
        const check = await authService.validateReferralCode(cleanRef);
        if (!check?.success || !check.valid) {
          setLoading(false);
          setRefStatus({ state: 'invalid', referrerName: '' });
          showToast('Invalid referral code. Please enter a valid code or clear it.', 'error');
          return;
        }
        setRefStatus({ state: 'valid', referrerName: check.referrerName || '' });
      }
    }

    setLoading(true);

    // Call Real Brevo Email OTP dispatch API
    const res = await authService.sendOtp(formData.email, formData.fullName, 'REGISTRATION');
    setLoading(false);

    if (res.success) {
      // Store temporary registration state in both localStorage & sessionStorage so mobile tab switches to Gmail never wipe it
      const serialized = JSON.stringify(formData);
      localStorage.setItem('pending_registration', serialized);
      sessionStorage.setItem('pending_registration', serialized);
      
      showToast(`Verification code sent to ${formData.email}! Check your email inbox.`, 'success');
      navigate(`/verify-otp?email=${encodeURIComponent(formData.email)}&type=REGISTRATION`);
    } else {
      showToast(res.message || 'Failed to dispatch verification code', 'error');
    }
  };

  const handleGoogleSignUp = async () => {
    const cleanRef = String(formData.referralCode || '').trim();
    if (cleanRef) {
      if (refStatus.state === 'invalid') {
        showToast('Invalid referral code. Please enter a valid code or clear it.', 'error');
        return;
      }
      if (refStatus.state !== 'valid') {
        const check = await authService.validateReferralCode(cleanRef);
        if (!check?.success || !check.valid) {
          setRefStatus({ state: 'invalid', referrerName: '' });
          showToast('Invalid referral code. Please enter a valid code or clear it.', 'error');
          return;
        }
        setRefStatus({ state: 'valid', referrerName: check.referrerName || '' });
      }
    }
    try {
      setGoogleLoading(true);
      await signInWithGoogle(cleanRef);
    } catch (err) {
      setGoogleLoading(false);
      console.error('Google Sign-Up Error:', err);
      if (err.message?.includes('provider is not enabled')) {
        showToast('Google Sign-In is not enabled yet in Supabase. Please configure it or use Email registration.', 'error');
      } else {
        showToast(err.message || 'Failed to initiate Google Sign-Up', 'error');
      }
    }
  };

  return (
    <div className={`min-h-screen w-full flex justify-center items-center p-0 sm:py-6 sm:px-4 select-none ${
      isFamApp ? 'bg-[#080808]' : 'bg-[#FAF9FE] sm:bg-[#060812]'
    }`}>
      {/* Centered Mobile Device Frame (Edge-to-edge on mobile, sleek frame on desktop) */}
      <div className={`w-full sm:max-w-[430px] min-h-screen sm:min-h-0 sm:max-h-[95vh] flex flex-col justify-between relative sm:rounded-[36px] overflow-y-auto no-scrollbar ${
        isFamApp
          ? 'famapp-scope bg-[#0B0B0C] text-white sm:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85),0_0_0_12px_#1A1A1C] sm:border-2 sm:border-[#F5A623]/25'
          : 'bg-[#FAF9FE] sm:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7),0_0_0_12px_#1E1638] sm:border-2 sm:border-purple-500/20'
      }`}>
        
        {/* Top Hero Branded Header (Separated from top edge with rounded corners) */}
        <div className="pt-2.5 sm:pt-3 px-3.5 sm:px-4 shrink-0">
          <div className={`relative text-white pt-4 pb-3.5 px-5 rounded-[24px] sm:rounded-[28px] shadow-xl overflow-hidden border ${
            isFamApp
              ? 'bg-gradient-to-br from-[#1F1F21] via-[#141416] to-[#080808] border-[#303033] shadow-black/50'
              : 'bg-gradient-to-br from-[#4C1D95] via-[#6D28D9] to-[#2E0854] shadow-purple-950/25 border-purple-400/25'
          }`}>
            {/* Ambient Lighting Orbs */}
            <div className={`absolute -top-10 -right-10 w-36 h-36 rounded-full blur-2xl pointer-events-none ${isFamApp ? 'bg-[#F5A623]/20' : 'bg-purple-400/25'}`} />
            <div className={`absolute -bottom-10 -left-10 w-32 h-32 rounded-full blur-xl pointer-events-none ${isFamApp ? 'bg-[#F79223]/15' : 'bg-amber-400/15'}`} />

            <div className="relative z-10 flex flex-col items-center text-center">
              {/* 3D Animated Floating Brand Emblem */}
              <div className="relative mb-2 flex items-center justify-center">
                <div className={`absolute w-16 h-16 rounded-full blur-xl animate-pulse pointer-events-none ${isFamApp ? 'bg-[#F5A623]/25' : 'bg-amber-400/20'}`} />
                
                <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 via-amber-300 to-yellow-500 p-0.5 shadow-[0_8px_20px_rgba(245,158,11,0.35)] border border-amber-200/50 hover:scale-105 transition-transform duration-300 flex items-center justify-center">
                  <div className={`w-full h-full rounded-[14px] flex items-center justify-center relative overflow-hidden ${
                    isFamApp ? 'bg-[#121212]' : 'bg-gradient-to-br from-purple-950 via-[#5B1EB7] to-[#2E0854]'
                  }`}>
                    <div className="absolute inset-0 bg-gradient-to-tr from-white/35 via-transparent to-transparent pointer-events-none" />
                    <FamBirdLogo className="w-7 h-7 drop-shadow-[0_2px_10px_rgba(255,149,0,0.45)]" />
                  </div>

                  <div className={`absolute -top-1 -right-1 w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shadow-xs ${
                    isFamApp ? 'bg-[#F5A623] border-[#121212]' : 'bg-amber-400 border-purple-900'
                  }`}>
                    <Sparkles className={`w-2.5 h-2.5 animate-spin ${isFamApp ? 'text-black' : 'text-purple-950'}`} />
                  </div>
                </div>
              </div>

              <h1 className={`text-xl sm:text-2xl font-black tracking-tight leading-tight ${isFamApp ? 'fam-metallic-text' : 'text-white'}`}>
                Create Account
              </h1>
              
              <div className={`mt-1.5 inline-flex items-center gap-2 backdrop-blur-md border px-3 py-0.5 rounded-full shadow-inner ${
                isFamApp ? 'bg-[#1F1F21] border-[#303033]' : 'bg-white/10 border-white/20'
              }`}>
                <span className="relative flex h-2 w-2">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isFamApp ? 'bg-[#4FD6A8]' : 'bg-emerald-400'}`}></span>
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${isFamApp ? 'bg-[#4FD6A8]' : 'bg-emerald-400'}`}></span>
                </span>
                <span className={`text-[10px] sm:text-[11px] font-bold tracking-wide ${isFamApp ? 'text-[#CECECE]' : 'text-purple-100'}`}>
                  {Number(marketSettings?.extraBonusPercent ?? 0) > 0
                    ? `Join ${appName} • Instant ${Number(marketSettings.extraBonusPercent)}% Bonus`
                    : `Join ${appName} • ${appTagline || 'Instant Digital Wallet'}`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Form Body Area */}
        <div className="px-5 sm:px-6 py-3 flex-1 flex flex-col justify-center space-y-2.5">
          
          {/* Segmented Switcher (Sign In vs Register) */}
          <div className={`flex p-1 rounded-2xl ${isFamApp ? 'bg-[#1F1F21] border border-[#303033]' : 'bg-slate-200/80'}`}>
            <Link
              to="/login"
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all text-center ${
                isFamApp ? 'text-[#A6A6A6] hover:text-white' : 'text-slate-500 hover:text-purple-700'
              }`}
            >
              Sign In
            </Link>
            <button
              type="button"
              className={`flex-1 py-2 rounded-xl text-xs font-black shadow-xs transition-all ${
                isFamApp ? 'bg-[#F5A623] text-black' : 'bg-white text-slate-900'
              }`}
            >
              Register
            </button>
          </div>

          {/* 1-Click Sign up with Google */}
          <button
            type="button"
            onClick={handleGoogleSignUp}
            disabled={googleLoading || loading}
            className={`w-full active:scale-98 border font-bold py-2.5 sm:py-3 px-4 rounded-2xl shadow-xs transition-all flex items-center justify-center gap-2.5 text-xs disabled:opacity-60 cursor-pointer ${
              isFamApp
                ? 'bg-[#18181B] hover:bg-[#222226] border-[#2E2E33] text-white'
                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {googleLoading ? (
              <>
                <Loader2 className={`w-3.5 h-3.5 animate-spin ${isFamApp ? 'text-[#F5A623]' : 'text-[#6D28D9]'}`} />
                <span className={`font-semibold ${isFamApp ? 'text-[#D4D4D8]' : 'text-slate-600'}`}>Connecting to Google...</span>
              </>
            ) : (
              <>
                <GoogleIcon />
                <span>Sign up with Google</span>
              </>
            )}
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 py-0.5">
            <div className={`flex-1 h-px ${isFamApp ? 'bg-[#2A2A2E]' : 'bg-slate-200'}`} />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${isFamApp ? 'text-[#8E8E93]' : 'text-slate-400'}`}>or register manually</span>
            <div className={`flex-1 h-px ${isFamApp ? 'bg-[#2A2A2E]' : 'bg-slate-200'}`} />
          </div>

          <form onSubmit={handleRegister} className="space-y-2.5">
            <div>
              <label className={`text-[11px] font-bold block mb-0.5 ${isFamApp ? 'text-[#CECECE]' : 'text-slate-700'}`}>Full Name</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  name="fullName"
                  placeholder="e.g. Aarav Sharma"
                  value={formData.fullName}
                  onChange={handleChange}
                  className={`w-full border rounded-2xl pl-10 pr-4 py-2.5 text-xs font-semibold shadow-xs focus:outline-none focus:ring-2 focus:border-transparent transition-all ${
                    isFamApp
                      ? 'bg-[#141416] border-[#2E2E33] text-white placeholder-[#7C7C85] focus:ring-[#F5A623]'
                      : 'bg-white border-slate-200 text-slate-900 focus:ring-[#6D28D9]'
                  }`}
                />
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>

            <div>
              <label className={`text-[11px] font-bold block mb-0.5 ${isFamApp ? 'text-[#CECECE]' : 'text-slate-700'}`}>Mobile Number</label>
              <div className="relative">
                <input
                  type="tel"
                  required
                  name="mobile"
                  inputMode="numeric"
                  maxLength={10}
                  pattern="\d{10}"
                  placeholder="Enter 10-digit mobile number"
                  value={formData.mobile}
                  onChange={handleChange}
                  className={`w-full border rounded-2xl pl-10 pr-4 py-2.5 text-xs font-semibold shadow-xs focus:outline-none focus:ring-2 focus:border-transparent transition-all ${
                    isFamApp
                      ? 'bg-[#141416] border-[#2E2E33] text-white placeholder-[#7C7C85] focus:ring-[#F5A623]'
                      : 'bg-white border-slate-200 text-slate-900 focus:ring-[#6D28D9]'
                  }`}
                />
                <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>

            <div>
              <label className={`text-[11px] font-bold block mb-0.5 ${isFamApp ? 'text-[#CECECE]' : 'text-slate-700'}`}>Email Address (For OTP)</label>
              <div className="relative">
                <input
                  type="email"
                  required
                  name="email"
                  placeholder="name@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  className={`w-full border rounded-2xl pl-10 pr-4 py-2.5 text-xs font-semibold shadow-xs focus:outline-none focus:ring-2 focus:border-transparent transition-all ${
                    isFamApp
                      ? 'bg-[#141416] border-[#2E2E33] text-white placeholder-[#7C7C85] focus:ring-[#F5A623]'
                      : 'bg-white border-slate-200 text-slate-900 focus:ring-[#6D28D9]'
                  }`}
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={`text-[11px] font-bold block mb-0.5 ${isFamApp ? 'text-[#CECECE]' : 'text-slate-700'}`}>Password</label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    name="password"
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={handleChange}
                    className={`w-full border rounded-2xl pl-9 pr-3 py-2.5 text-xs font-semibold shadow-xs focus:outline-none focus:ring-2 focus:border-transparent transition-all ${
                      isFamApp
                        ? 'bg-[#141416] border-[#2E2E33] text-white placeholder-[#7C7C85] focus:ring-[#F5A623]'
                        : 'bg-white border-slate-200 text-slate-900 focus:ring-[#6D28D9]'
                    }`}
                  />
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>

              <div>
                <label className={`text-[11px] font-bold block mb-0.5 ${isFamApp ? 'text-[#CECECE]' : 'text-slate-700'}`}>Confirm</label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    name="confirmPassword"
                    placeholder="••••••••"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className={`w-full border rounded-2xl pl-9 pr-3 py-2.5 text-xs font-semibold shadow-xs focus:outline-none focus:ring-2 focus:border-transparent transition-all ${
                      isFamApp
                        ? 'bg-[#141416] border-[#2E2E33] text-white placeholder-[#7C7C85] focus:ring-[#F5A623]'
                        : 'bg-white border-slate-200 text-slate-900 focus:ring-[#6D28D9]'
                    }`}
                  />
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>
            </div>

            <div>
              <label className={`text-[11px] font-bold block mb-0.5 ${isFamApp ? 'text-[#CECECE]' : 'text-slate-700'}`}>Referral Code (Optional)</label>
              <div className="relative">
                <input
                  type="text"
                  name="referralCode"
                  placeholder="Enter referral code"
                  value={formData.referralCode}
                  onChange={(e) => setFormData({ ...formData, referralCode: e.target.value.toUpperCase().trim() })}
                  className={`w-full rounded-2xl pl-10 pr-4 py-2.5 text-xs font-mono font-bold transition-all focus:outline-none focus:ring-2 ${
                    refStatus.state === 'invalid'
                      ? isFamApp
                        ? 'bg-rose-500/10 border border-rose-500/60 text-rose-400 focus:ring-rose-500'
                        : 'bg-rose-50 border border-rose-400 text-rose-700 focus:ring-rose-500'
                      : isFamApp
                      ? formData.referralCode
                        ? 'bg-[#F5A623]/12 border border-[#F5A623]/50 text-[#F5A623] focus:ring-[#F5A623]'
                        : 'bg-[#141416] border border-[#2E2E33] text-white placeholder:text-[#7C7C85] placeholder:font-sans placeholder:font-normal focus:ring-[#F5A623]'
                      : formData.referralCode 
                        ? 'bg-purple-50/70 border border-purple-300 text-[#6D28D9] focus:ring-[#6D28D9]' 
                        : 'bg-white border border-slate-200 text-slate-900 placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal shadow-xs focus:ring-[#6D28D9]'
                  }`}
                />
                <Gift className={`w-4 h-4 absolute left-3.5 top-3 transition-colors ${
                  refStatus.state === 'invalid'
                    ? 'text-rose-500'
                    : formData.referralCode ? (isFamApp ? 'text-[#F5A623]' : 'text-[#6D28D9]') : 'text-slate-400'
                }`} />
              </div>
              {formData.referralCode && refStatus.state === 'checking' && (
                <span className="text-[10px] font-semibold mt-0.5 block pl-1 text-slate-400">
                  Checking referral code...
                </span>
              )}
              {formData.referralCode && refStatus.state === 'valid' && (
                <span className={`text-[10px] font-semibold mt-0.5 block pl-1 ${isFamApp ? 'text-[#4FD6A8]' : 'text-emerald-600'}`}>
                  ✓ Referral code applied{refStatus.referrerName ? ` • Invited by ${refStatus.referrerName}` : ''}
                </span>
              )}
              {formData.referralCode && refStatus.state === 'invalid' && (
                <span className="text-[10px] font-semibold mt-0.5 block pl-1 text-rose-500">
                  ✗ Invalid referral code — check the code or clear it
                </span>
              )}
            </div>

            {/* Terms and Conditions */}
            <div className={`flex items-center gap-2 pt-0.5 text-xs font-semibold cursor-pointer ${isFamApp ? 'text-[#A1A1AA]' : 'text-slate-600'}`}>
              <input
                type="checkbox"
                id="terms"
                name="agreeTerms"
                checked={formData.agreeTerms}
                onChange={handleChange}
                className={`w-4 h-4 rounded cursor-pointer ${isFamApp ? 'accent-[#F5A623]' : 'text-[#6D28D9] focus:ring-[#6D28D9]'}`}
              />
              <label htmlFor="terms" className="cursor-pointer select-none">
                I agree to the{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowTermsModal(true);
                  }}
                  className={`font-bold hover:underline cursor-pointer inline p-0 bg-transparent border-0 align-baseline ${isFamApp ? 'text-[#F5A623]' : 'text-[#6D28D9]'}`}
                  title="Click to view Terms & Conditions"
                >
                  Terms & Conditions
                </button>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className={`w-full font-extrabold py-3.5 active:scale-98 transition-all flex items-center justify-center gap-2 text-xs disabled:opacity-70 cursor-pointer mt-1 ${
                isFamApp
                  ? 'rounded-full bg-[#F5A623] hover:bg-[#FBAF03] text-black shadow-none'
                  : 'rounded-2xl bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-indigo-700 hover:opacity-95 text-white shadow-lg shadow-purple-900/25'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Dispatching Email OTP...</span>
                </>
              ) : (
                <>
                  <span>Create Account & Send OTP</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Sign In Link */}
          <div className="pt-1 text-center">
            <p className={`text-xs font-medium ${isFamApp ? 'text-[#A6A6A6]' : 'text-slate-500'}`}>
              Already registered?{' '}
              <Link to="/login" className={`font-black hover:underline ${isFamApp ? 'text-[#F5A623]' : 'text-[#6D28D9]'}`}>
                Sign In &rarr;
              </Link>
            </p>
          </div>
        </div>

        {/* Bottom Trust Badge */}
        <div className="px-6 pb-6 pt-2 text-center shrink-0">
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Protected with 256-bit Encryption</span>
          </div>
        </div>

        {/* Terms & Conditions Popup Modal */}
        <TermsModal 
          isOpen={showTermsModal} 
          onClose={() => setShowTermsModal(false)} 
          onAgree={() => setFormData(prev => ({ ...prev, agreeTerms: true }))}
        />

      </div>
    </div>
  );
};
