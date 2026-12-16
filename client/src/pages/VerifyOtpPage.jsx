import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { authService } from '../services/authService';
import { ShieldCheck, ArrowRight, RotateCw, Loader2, Sparkles, ArrowLeft, AlertCircle, Mail, X } from 'lucide-react';

export const VerifyOtpPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { loginUser, showToast, appName, isFamApp } = useApp();

  const email = searchParams.get('email') || '';
  const type = searchParams.get('type') || 'REGISTRATION';

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showSpamHint, setShowSpamHint] = useState(true);
  const [spamHintKey, setSpamHintKey] = useState(0);

  useEffect(() => {
    if (!showSpamHint) return;
    const t = setTimeout(() => setShowSpamHint(false), 15000);
    return () => clearTimeout(t);
  }, [showSpamHint, spamHintKey]);

  useEffect(() => {
    let interval = null;
    if (timer > 0) {
      interval = setInterval(() => setTimer(t => t - 1), 1000);
    } else {
      setCanResend(true);
    }
    return () => clearInterval(interval);
  }, [timer]);

  // Handle Full Clipboard Paste (e.g. "678934" pasted into any box)
  const handlePaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData ? e.clipboardData.getData('text') : '';
    const digits = pastedData.replace(/\D/g, '').slice(0, 6);
    if (!digits) return;

    const newOtp = ['', '', '', '', '', ''];
    for (let i = 0; i < digits.length; i++) {
      newOtp[i] = digits[i];
    }
    setOtp(newOtp);

    // Focus the box following the last pasted digit (or last box)
    const focusIndex = Math.min(digits.length, 5);
    const targetInput = document.getElementById(`otp-input-${focusIndex}`);
    if (targetInput) {
      targetInput.focus();
      targetInput.select();
    }
  };

  // Handle Input Changes & Mobile Keyboard Autofill
  const handleChange = (e, index) => {
    const val = e.target.value;
    const digits = val.replace(/\D/g, '');

    // If multiple digits were input (mobile SMS/Email autofill)
    if (digits.length > 1) {
      const newOtp = [...otp];
      const slice = digits.slice(0, 6);
      for (let i = 0; i < slice.length; i++) {
        newOtp[i] = slice[i];
      }
      setOtp(newOtp);
      const focusIndex = Math.min(slice.length, 5);
      const nextInput = document.getElementById(`otp-input-${focusIndex}`);
      if (nextInput) {
        nextInput.focus();
        nextInput.select();
      }
      return;
    }

    const singleDigit = digits.slice(-1);
    const newOtp = [...otp];
    newOtp[index] = singleDigit;
    setOtp(newOtp);

    // Auto-advance to next input
    if (singleDigit && index < 5) {
      const nextInput = document.getElementById(`otp-input-${index + 1}`);
      if (nextInput) {
        nextInput.focus();
        nextInput.select();
      }
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace') {
      if (!otp[index] && index > 0) {
        const newOtp = [...otp];
        newOtp[index - 1] = '';
        setOtp(newOtp);
        const prevInput = document.getElementById(`otp-input-${index - 1}`);
        if (prevInput) prevInput.focus();
      } else if (otp[index]) {
        const newOtp = [...otp];
        newOtp[index] = '';
        setOtp(newOtp);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      const prevInput = document.getElementById(`otp-input-${index - 1}`);
      if (prevInput) prevInput.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      const nextInput = document.getElementById(`otp-input-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const enteredCode = otp.join('');
    if (enteredCode.length < 6) {
      showToast('Please enter the complete 6-digit code', 'error');
      return;
    }

    setLoading(true);

    if (type === 'REGISTRATION') {
      const pendingRaw =
        localStorage.getItem('pending_registration') ||
        sessionStorage.getItem('pending_registration');
      const pending = pendingRaw ? JSON.parse(pendingRaw) : null;

      if (!pending) {
        setLoading(false);
        showToast('Registration session expired. Please register again.', 'error');
        navigate('/register');
        return;
      }

      const res = await authService.register({
        ...pending,
        otp: enteredCode,
      });

      setLoading(false);

      if (res.success) {
        localStorage.removeItem('pending_registration');
        sessionStorage.removeItem('pending_registration');
        loginUser(res.user);
        showToast('Account verified and registered successfully!', 'success');
        navigate('/');
      } else {
        showToast(res.message || 'OTP verification failed', 'error');
      }
    } else if (type === 'FORGOT_PASSWORD') {
      const res = await authService.verifyOtp(email, enteredCode);
      setLoading(false);

      if (res.success) {
        showToast('Code verified! Set your new password.', 'success');
        navigate(`/reset-password?email=${encodeURIComponent(email)}&otp=${encodeURIComponent(enteredCode)}`);
      } else {
        showToast(res.message || 'Incorrect verification code', 'error');
      }
    }
  };

  const handleResend = async () => {
    if (!canResend) return;
    setTimer(60);
    setCanResend(false);

    const res = await authService.sendOtp(email, '', type);
    if (res.success) {
      setShowSpamHint(true);
      setSpamHintKey(k => k + 1);
      showToast(`Fresh verification code sent to ${email}`, 'success');
    } else {
      showToast(res.message || 'Failed to resend code', 'error');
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
                    <ShieldCheck className={`w-6 h-6 animate-pulse ${isFamApp ? 'text-[#F5A623]' : 'text-amber-300 drop-shadow-[0_2px_8px_rgba(251,191,36,0.9)]'}`} />
                  </div>

                  <div className={`absolute -top-1 -right-1 w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shadow-xs ${
                    isFamApp ? 'bg-[#F5A623] border-[#121212]' : 'bg-amber-400 border-purple-900'
                  }`}>
                    <Sparkles className={`w-2.5 h-2.5 animate-spin ${isFamApp ? 'text-black' : 'text-purple-950'}`} />
                  </div>
                </div>
              </div>

              <h1 className={`text-xl sm:text-2xl font-black tracking-tight leading-tight ${isFamApp ? 'fam-metallic-text' : 'text-white'}`}>
                Verify Security Code
              </h1>
              
              <div className={`mt-1.5 inline-flex items-center gap-2 backdrop-blur-md border px-3 py-0.5 rounded-full shadow-inner ${
                isFamApp ? 'bg-[#1F1F21] border-[#303033]' : 'bg-white/10 border-white/20'
              }`}>
                <span className="relative flex h-2 w-2">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isFamApp ? 'bg-[#4FD6A8]' : 'bg-emerald-400'}`}></span>
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${isFamApp ? 'bg-[#4FD6A8]' : 'bg-emerald-400'}`}></span>
                </span>
                <span className={`text-[10px] sm:text-[11px] font-bold tracking-wide ${isFamApp ? 'text-[#CECECE]' : 'text-purple-100'}`}>
                  256-Bit SSL Secured Verification
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Form Body Area */}
        <div className="px-5 sm:px-6 py-4 flex-1 flex flex-col justify-center space-y-4">
          
          <div className="text-center">
            <p className={`text-xs ${isFamApp ? 'text-[#A6A6A6]' : 'text-slate-500'}`}>
              Code sent to <strong className={`break-all ${isFamApp ? 'text-white' : 'text-slate-800'}`}>{email || 'your email'}</strong>
            </p>
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            {/* 6 Digit Inputs with 1-Click Paste & Auto-Advance */}
            <div className="flex justify-between gap-1.5 sm:gap-2" onPaste={handlePaste}>
              {otp.map((digit, idx) => (
                <input
                  key={idx}
                  id={`otp-input-${idx}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={digit}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => handleChange(e, idx)}
                  onKeyDown={(e) => handleKeyDown(e, idx)}
                  className={`w-11 h-14 sm:w-12 sm:h-14 text-center text-xl font-black border rounded-2xl focus:outline-none focus:ring-2 focus:border-transparent transition-all shadow-xs ${
                    isFamApp
                      ? 'bg-[#1F1F21] border-[#303033] text-white focus:ring-[#F5A623]'
                      : 'bg-white border-slate-200 text-slate-900 focus:ring-[#6D28D9]'
                  }`}
                />
              ))}
            </div>

            {/* Resend Timer */}
            <div className="flex items-center justify-between text-xs pt-1 px-1">
              <span className="text-slate-400 font-medium">
                {timer > 0 ? `Resend code in ${timer}s` : 'Did not receive code?'}
              </span>
              <button
                type="button"
                onClick={handleResend}
                disabled={!canResend}
                className={`font-bold flex items-center gap-1.5 transition-colors ${
                  canResend ? (isFamApp ? 'text-[#F5A623] hover:underline cursor-pointer' : 'text-[#6D28D9] hover:underline cursor-pointer') : 'text-slate-500 cursor-not-allowed'
                }`}
              >
                <RotateCw className={`w-3.5 h-3.5 ${!canResend ? '' : 'hover:rotate-180 transition-transform'}`} />
                <span>Resend Code</span>
              </button>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className={`w-full font-extrabold py-3.5 active:scale-98 transition-all flex items-center justify-center gap-2 text-xs disabled:opacity-70 cursor-pointer ${
                isFamApp
                  ? 'rounded-full bg-[#F5A623] hover:bg-[#FBAF03] text-black shadow-none'
                  : 'rounded-2xl bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-indigo-700 hover:opacity-95 text-white shadow-lg shadow-purple-900/25'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying Code...</span>
                </>
              ) : (
                <>
                  <span>Verify Code &amp; Proceed</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Compact 6-Second Bilingual Spam Folder Pop-up Below Form */}
          {showSpamHint && (
            <div
              key={spamHintKey}
              className={`rounded-2xl border px-3.5 py-2.5 text-left flex items-start gap-2.5 shadow-sm transition-all animate-fade-in ${
                isFamApp
                  ? 'bg-[#1F1F21] border-[#F5A623]/40 text-amber-100'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <Mail className={`w-4 h-4 shrink-0 mt-0.5 ${isFamApp ? 'text-[#F5A623]' : 'text-amber-600'}`} />
              <div className="flex-1 min-w-0 text-[11px] leading-snug space-y-0.5">
                <p className="font-bold">OTP not in Inbox? Check your Spam folder.</p>
                <p className={isFamApp ? 'text-amber-200/85 font-medium' : 'text-amber-800 font-medium'}>
                  OTP इनबॉक्स में नहीं दिखे तो Spam फ़ोल्डर चेक करें।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSpamHint(false)}
                className="p-0.5 opacity-60 hover:opacity-100 shrink-0"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Back link */}
          <div className="pt-2 text-center">
            <Link
              to="/register"
              className={`inline-flex items-center gap-1.5 text-xs font-bold transition-colors ${
                isFamApp ? 'text-[#A6A6A6] hover:text-[#F5A623]' : 'text-slate-500 hover:text-purple-700'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Registration</span>
            </Link>
          </div>
        </div>

        {/* Bottom Trust Badge */}
        <div className="px-6 pb-6 pt-2 text-center shrink-0">
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Protected with 256-bit Encryption</span>
          </div>
        </div>

      </div>
    </div>
  );
};
