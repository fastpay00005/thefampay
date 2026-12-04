import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../services/supabaseClient';
import { authService } from '../services/authService';
import { useApp } from '../context/AppContext';
import { Loader2, AlertCircle } from 'lucide-react';

export const AuthCallbackPage = () => {
  const navigate = useNavigate();
  const { loginUser, showToast, appName, isFamApp } = useApp();
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function handleAuth() {
      try {
        const hash = window.location.hash || '';
        const params = new URLSearchParams(window.location.search);

        // 1. Check for OAuth errors in URL
        if (params.get('error') || hash.includes('error=')) {
          const errDesc = params.get('error_description') || 'Google sign-in was cancelled or encountered an error';
          if (isMounted) {
            setErrorMsg(errDesc);
            showToast(errDesc, 'error');
            setTimeout(() => navigate('/login', { replace: true }), 2500);
          }
          return;
        }

        let activeSession = null;

        // 2. PKCE code exchange (standard in modern Supabase OAuth)
        const code = params.get('code');
        if (code) {
          try {
            const { data, error } = await supabase.auth.exchangeCodeForSession(code);
            if (data?.session) {
              activeSession = data.session;
            } else if (error) {
              console.warn('[PKCE Exchange Error]:', error.message);
            }
          } catch (codeErr) {
            console.warn('[PKCE Code Exchange Exception]:', codeErr);
          }
        }

        // 3. Fallback to getSession() (implicit / hash token flow)
        if (!activeSession) {
          const { data: sessionData } = await supabase.auth.getSession();
          if (sessionData?.session) {
            activeSession = sessionData.session;
          }
        }

        // 4. Fallback: Listen briefly for onAuthStateChange
        if (!activeSession) {
          activeSession = await new Promise((resolve) => {
            let sub = null;
            const timeout = setTimeout(() => {
              if (sub) sub.unsubscribe();
              resolve(null);
            }, 3000);

            const { data } = supabase.auth.onAuthStateChange((event, session) => {
              if (session) {
                clearTimeout(timeout);
                if (data?.subscription) data.subscription.unsubscribe();
                resolve(session);
              }
            });
            sub = data?.subscription;
          });
        }

        if (!activeSession?.user) {
          if (isMounted) {
            setErrorMsg('Unable to retrieve Google session. Please verify Google OAuth configuration in Supabase.');
            showToast('Authentication timed out. Please try again.', 'error');
            setTimeout(() => navigate('/login', { replace: true }), 2500);
          }
          return;
        }

        const user = activeSession.user;

        // Retrieve any pending referral code stored before redirect
        let pendingRef = '';
        try {
          pendingRef = localStorage.getItem('fampay_pending_ref') || '';
          localStorage.removeItem('fampay_pending_ref');
        } catch {}

        const meta = user.user_metadata || {};
        const email = user.email || '';
        const fullName = meta.full_name || meta.name || email.split('@')[0] || 'FamPay User';
        const avatar = meta.avatar_url || meta.picture || '';

        // Synchronize with The FamPay Backend
        const res = await authService.googleSync({
          email,
          fullName,
          avatar,
          googleId: user.id,
          referralCode: pendingRef
        });

        if (res.success && res.user) {
          if (isMounted) {
            loginUser(res.user);
            showToast(res.message || `Welcome to ${appName}!`, 'success');
            navigate('/', { replace: true });
          }
        } else {
          if (isMounted) {
            setErrorMsg(res.message || 'Failed to synchronize Google account with wallet.');
            showToast(res.message || 'Authentication error', 'error');
            setTimeout(() => navigate('/login', { replace: true }), 2500);
          }
        }
      } catch (err) {
        console.error('[Google Auth Callback Error]:', err);
        if (isMounted) {
          setErrorMsg(err.message || 'An unexpected error occurred during Google Sign-In.');
          showToast('Authentication failed', 'error');
          setTimeout(() => navigate('/login', { replace: true }), 2500);
        }
      }
    }

    handleAuth();

    return () => {
      isMounted = false;
    };
  }, [navigate, loginUser, showToast, appName]);

  return (
    <div className={`h-[100dvh] w-full flex items-center justify-center text-white p-4 ${
      isFamApp ? 'bg-[#080808]' : 'bg-slate-900'
    }`}>
      <div className={`w-full max-w-sm backdrop-blur-md rounded-3xl p-6 text-center border shadow-2xl space-y-4 ${
        isFamApp ? 'bg-[#1F1F21] border-[#303033]' : 'bg-slate-800/80 border-purple-500/20'
      }`}>
        <img 
          src="/favicon.svg" 
          onError={(e) => { e.currentTarget.src = '/apple-touch-icon.png'; }}
          alt="The FamPay Logo" 
          className={`w-16 h-16 rounded-2xl shadow-hero mx-auto object-contain border border-white/20 p-1 ${
            isFamApp ? 'bg-[#141416]' : 'bg-purple-900/40'
          }`}
        />

        <div>
          <h2 className="text-lg font-black text-white">{appName} Auth</h2>
          <p className="text-xs text-slate-400 mt-1">Securing your session with Google...</p>
        </div>

        {errorMsg ? (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-2 text-left">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : (
          <div className={`flex items-center justify-center gap-2 py-4 text-sm font-semibold ${
            isFamApp ? 'text-[#F5A623]' : 'text-purple-400'
          }`}>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Verifying credentials...</span>
          </div>
        )}
      </div>
    </div>
  );
};
