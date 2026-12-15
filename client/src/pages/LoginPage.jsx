import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { authService } from '../services/authService';
import { signInWithGoogle } from '../services/supabaseClient';
import { Lock, Mail, Eye, EyeOff, ArrowRight, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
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

export const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { appName, appTagline, loginUser, showToast, isFamApp } = useApp();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const from = location.state?.from?.pathname || '/';

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!identifier || !password) {
      showToast('Please enter both identifier and password', 'error');
      return;
    }

    setLoading(true);
    const res = await authService.login(identifier, password);
    setLoading(false);

    if (res.success && res.user) {
      loginUser(res.user);
      showToast(`Welcome back to ${appName}!`, 'success');
      navigate(from, { replace: true });
    } else {
      showToast(res.message || 'Invalid credentials. Please verify your details.', 'error');
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setGoogleLoading(true);
      await signInWithGoogle();
    } catch (err) {
      setGoogleLoading(false);
      console.error('Google Sign-In Error:', err);
      if (err.message?.includes('provider is not enabled')) {
        showToast('Google Sign-In is not enabled yet in Supabase. Please configure it or use Email/Password.', 'error');
      } else {
        showToast(err.message || 'Failed to initiate Google Sign-In', 'error');
      }
    }
  };

  return (
    <div className={`min-h-screen w-full flex justify-center items-center p-0 sm:py-6 sm:px-4 select-none ${
      isFamApp ? 'bg-[#080808]' : 'bg-[#FAF9FE] sm:bg-[#060812]'
    }`}>
      {/* Centered Mobile Device Frame (Edge-to-edge on mobile, sleek frame on desktop) */}
      <div className={`w-full sm:max-w-[430px] min-h-screen sm:min-h-0 sm:max-h-[92vh] flex flex-col justify-between relative sm:rounded-[36px] overflow-y-auto no-scrollbar ${
        isFamApp
          ? 'famapp-scope bg-[#0B0B0C] text-white sm:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85),0_0_0_12px_#1A1A1C] sm:border-2 sm:border-[#F5A623]/25'
          : 'bg-[#FAF9FE] sm:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7),0_0_0_12px_#1E1638] sm:border-2 sm:border-purple-500/20'
      }`}>
        
        {/* Top Hero Branded Header (Separated from top edge with rounded corners) */}
        <div className="pt-3.5 sm:pt-4 px-3.5 sm:px-4 shrink-0">
          <div className={`relative text-white pt-6 pb-5 px-5 rounded-[28px] sm:rounded-[32px] shadow-xl overflow-hidden border ${
            isFamApp
              ? 'bg-gradient-to-br from-[#1F1F21] via-[#141416] to-[#080808] border-[#303033] shadow-black/50'
              : 'bg-gradient-to-br from-[#4C1D95] via-[#6D28D9] to-[#2E0854] shadow-purple-950/25 border-purple-400/25'
          }`}>
            {/* Ambient Lighting Orbs */}
            <div className={`absolute -top-10 -right-10 w-36 h-36 rounded-full blur-2xl pointer-events-none ${
              isFamApp ? 'bg-[#F5A623]/20' : 'bg-purple-400/25'
            }`} />
            <div className={`absolute -bottom-10 -left-10 w-32 h-32 rounded-full blur-xl pointer-events-none ${
              isFamApp ? 'bg-[#F79223]/15' : 'bg-amber-400/15'
            }`} />

            <div className="relative z-10 flex flex-col items-center text-center">
              {/* 3D Animated Floating Brand Emblem */}
              <div className="relative mb-2 flex items-center justify-center">
                {/* Soft Ambient Pulsing Aura */}
                <div className={`absolute w-16 h-16 rounded-full blur-xl animate-pulse pointer-events-none ${
                  isFamApp ? 'bg-[#F5A623]/25' : 'bg-amber-400/20'
                }`} />
                
                <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 via-amber-300 to-yellow-500 p-0.5 shadow-[0_8px_20px_rgba(245,158,11,0.35)] border border-amber-200/50 hover:scale-105 transition-transform duration-300 flex items-center justify-center">
                  <div className={`w-full h-full rounded-[14px] flex items-center justify-center relative overflow-hidden ${
                    isFamApp
                      ? 'bg-[#121212]'
                      : 'bg-gradient-to-br from-purple-950 via-[#5B1EB7] to-[#2E0854]'
                  }`}>
                    {/* Specular Diagonal Reflection */}
                    <div className="absolute inset-0 bg-gradient-to-tr from-white/35 via-transparent to-transparent pointer-events-none" />
                    {/* Fam Bird Brand Emblem */}
                    <FamBirdLogo className="w-7 h-7 drop-shadow-[0_2px_10px_rgba(255,149,0,0.45)]" />
                  </div>

                  {/* Floating Sparkle Pin */}
                  <div className={`absolute -top-1 -right-1 w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shadow-xs ${
                    isFamApp ? 'bg-[#F5A623] border-[#121212]' : 'bg-amber-400 border-purple-900'
                  }`}>
                    <Sparkles className={`w-2.5 h-2.5 animate-spin ${isFamApp ? 'text-black' : 'text-purple-950'}`} />
                  </div>
                </div>
              </div>

              <h1 className={`text-xl sm:text-2xl font-black tracking-tight leading-tight ${
                isFamApp ? 'fam-metallic-text' : 'text-white'
              }`}>
                {appName}
              </h1>
              
              {/* Live Platform Status Pill */}
              <div className={`mt-1.5 inline-flex items-center gap-2 backdrop-blur-md border px-3 py-0.5 rounded-full shadow-inner ${
                isFamApp ? 'bg-[#1F1F21] border-[#303033]' : 'bg-white/10 border-white/20'
              }`}>
                <span className="relative flex h-2 w-2">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isFamApp ? 'bg-[#4FD6A8]' : 'bg-emerald-400'}`}></span>
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${isFamApp ? 'bg-[#4FD6A8]' : 'bg-emerald-400'}`}></span>
                </span>
                <span className={`text-[10px] sm:text-[11px] font-bold tracking-wide ${
                  isFamApp ? 'text-[#CECECE]' : 'text-purple-100'
                }`}>
                  {appTagline || 'Instant Digital Wallet & VIP Exchange'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Form Body Area */}
        <div className="px-5 sm:px-6 py-4 flex-1 flex flex-col justify-center space-y-3.5">
          
          {/* Segmented Switcher (Sign In vs Register) */}
          <div className={`flex p-1 rounded-2xl ${isFamApp ? 'bg-[#1F1F21] border border-[#303033]' : 'bg-slate-200/80'}`}>
            <button
              type="button"
              className={`flex-1 py-2 rounded-xl text-xs font-black shadow-xs transition-all ${
                isFamApp ? 'bg-[#F5A623] text-black' : 'bg-white text-slate-900'
              }`}
            >
              Sign In
            </button>
            <Link
              to="/register"
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all text-center ${
                isFamApp ? 'text-[#A6A6A6] hover:text-white' : 'text-slate-500 hover:text-purple-700'
              }`}
            >
              Register
            </Link>
          </div>

          <div className="text-left pt-0.5">
            <h2 className={`text-base font-extrabold ${isFamApp ? 'text-white' : 'text-slate-900'}`}>Welcome Back</h2>
            <p className={`text-xs ${isFamApp ? 'text-[#A6A6A6]' : 'text-slate-500'}`}>Sign in to access your wallet &amp; trading dashboard</p>
          </div>

          {/* 1-Click Sign In with Google */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className={`w-full active:scale-98 border font-bold py-3 px-4 rounded-2xl shadow-xs transition-all flex items-center justify-center gap-2.5 text-xs disabled:opacity-60 cursor-pointer ${
              isFamApp
                ? 'bg-[#1F1F21] hover:bg-[#2A2A2D] border-[#303033] text-white'
                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {googleLoading ? (
              <>
                <Loader2 className={`w-4 h-4 animate-spin ${isFamApp ? 'text-[#F5A623]' : 'text-[#6D28D9]'}`} />
                <span className={isFamApp ? 'text-[#CECECE] font-semibold' : 'text-slate-600 font-semibold'}>Connecting to Google...</span>
              </>
            ) : (
              <>
                <GoogleIcon />
                <span>Continue with Google</span>
              </>
            )}
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 py-0.5">
            <div className={`flex-1 h-px ${isFamApp ? 'bg-[#303033]' : 'bg-slate-200'}`} />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${isFamApp ? 'text-[#A6A6A6]' : 'text-slate-400'}`}>or sign in with email</span>
            <div className={`flex-1 h-px ${isFamApp ? 'bg-[#303033]' : 'bg-slate-200'}`} />
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${isFamApp ? 'text-[#CECECE]' : 'text-slate-700'}`}>Email or Mobile Number</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="name@thefampay.com"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className={`w-full border rounded-2xl pl-10 pr-4 py-2.5 sm:py-3 text-xs font-semibold shadow-xs focus:outline-none focus:ring-2 focus:border-transparent transition-all ${
                    isFamApp
                      ? 'bg-[#1F1F21] border-[#303033] text-white placeholder-[#7A7A80] focus:ring-[#F5A623]'
                      : 'bg-white border-slate-200 text-slate-900 focus:ring-[#6D28D9]'
                  }`}
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 sm:top-3.5" />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className={`text-[11px] font-bold ${isFamApp ? 'text-[#CECECE]' : 'text-slate-700'}`}>Password</label>
                <Link to="/forgot-password" className={`text-[11px] font-bold hover:underline ${isFamApp ? 'text-[#F5A623]' : 'text-[#6D28D9]'}`}>
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`w-full border rounded-2xl pl-10 pr-10 py-2.5 sm:py-3 text-xs font-semibold shadow-xs focus:outline-none focus:ring-2 focus:border-transparent transition-all ${
                    isFamApp
                      ? 'bg-[#1F1F21] border-[#303033] text-white placeholder-[#7A7A80] focus:ring-[#F5A623]'
                      : 'bg-white border-slate-200 text-slate-900 focus:ring-[#6D28D9]'
                  }`}
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 sm:top-3.5" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3 sm:top-3.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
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
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Register Link */}
          <div className="pt-1 text-center">
            <p className={`text-xs font-medium ${isFamApp ? 'text-[#A6A6A6]' : 'text-slate-500'}`}>
              Don't have an account?{' '}
              <Link to="/register" className={`font-black hover:underline ${isFamApp ? 'text-[#F5A623]' : 'text-[#6D28D9]'}`}>
                Create Account &rarr;
              </Link>
            </p>
          </div>
        </div>

        {/* Bottom Trust Badge & Admin Portal Shortcut (for installed PWA without address bar) */}
        <div className="px-6 pb-6 pt-2 text-center shrink-0 space-y-1.5">
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Protected with 256-bit Encryption</span>
          </div>
          <Link
            to="/admin/login"
            className="inline-block text-[10.5px] font-bold text-slate-500 hover:text-amber-400 transition-colors"
          >
            Admin Portal &rarr;
          </Link>
        </div>

      </div>
    </div>
  );
};
