import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { FamBirdLogo } from './BrandIcons';

export const SplashScreen = ({ minDisplayTime = 1750, onFinished }) => {
  const { isFamApp: rawIsFamApp, appName } = useApp();
  const isFamApp = rawIsFamApp && (typeof window === 'undefined' || !window.location.pathname.startsWith('/admin'));
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const totalMs = Math.max(1500, Math.min(2000, Number(minDisplayTime) || 1750));
    const fadeStartMs = totalMs - 280;

    const fadeTimer = setTimeout(() => {
      setFading(true);
    }, fadeStartMs);

    const finishTimer = setTimeout(() => {
      if (onFinished) onFinished();
    }, totalMs);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(finishTimer);
    };
  }, [minDisplayTime, onFinished]);

  const isDefaultBrand = !appName || ['The FamPay', 'FamPay', 'Fam', 'fam'].includes(appName);

  return (
    <div
      className={`fixed inset-0 z-[999999] flex items-center justify-center select-none overflow-hidden ${
        fading ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        backgroundColor: isFamApp ? '#000000' : '#080612',
        transition: 'opacity 360ms cubic-bezier(0.4, 0, 0.2, 1), transform 360ms cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      {/* Subtle Studio Ambient Radial Glow Behind Lockup */}
      <div
        className="absolute w-[320px] h-[320px] rounded-full pointer-events-none blur-3xl"
        style={{
          background: isFamApp
            ? 'radial-gradient(circle, rgba(255,140,0,0.16) 0%, rgba(255,107,0,0.06) 45%, transparent 70%)'
            : 'radial-gradient(circle, rgba(168,85,247,0.22) 0%, rgba(255,149,0,0.10) 48%, transparent 70%)',
          animation: 'famAmbientGlow 2.8s ease-in-out forwards',
        }}
      />

      {/* Center Brand Lockup: Crisp "fam" Wordmark + Perched Bird Launching Up-Left */}
      <div className="relative z-10 flex items-center justify-center px-6">
        <div className="relative inline-flex items-baseline">
          <div
            className="relative"
            style={{ animation: 'famWordmarkStage 2.8s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          >
            {isDefaultBrand ? (
              <span
                className="text-[52px] sm:text-[58px] font-black tracking-[-0.055em] leading-[0.9] text-white inline-block"
                style={{ fontFamily: "'Metropolis', 'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                fam
              </span>
            ) : (
              <span
                className="text-[42px] sm:text-[48px] font-black tracking-[-0.045em] leading-[0.9] text-white inline-block"
                style={{ fontFamily: "'Metropolis', 'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                {appName}
              </span>
            )}
          </div>

          {/* Hero Official-Style Fam Bird — perched cleanly over "m" right shoulder, wings flapping only */}
          <div
            className="absolute -top-7 -right-7 sm:-top-8 sm:-right-8 pointer-events-none"
            style={{
              animation: 'famPerchedFadeIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards',
              willChange: 'transform, opacity',
            }}
          >
            <FamBirdLogo
              className="w-11 h-11 sm:w-12 sm:h-12 drop-shadow-[0_6px_18px_rgba(255,149,0,0.4)]"
              animated
            />
          </div>
        </div>
      </div>

      <style>{`
        @keyframes famUpperWingBreath {
          0% {
            transform: scaleY(1) rotate(0deg);
          }
          100% {
            transform: scaleY(0.9) rotate(-3deg);
          }
        }
        @keyframes famWordmarkStage {
          0% {
            opacity: 0;
            transform: translateY(10px) scale(0.95);
            letter-spacing: -0.025em;
          }
          22% {
            opacity: 1;
            transform: translateY(0) scale(1);
            letter-spacing: -0.055em;
          }
          80% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
          100% {
            opacity: 0.92;
            transform: scale(1.03);
          }
        }
        @keyframes famPerchedFadeIn {
          0% {
            opacity: 0;
            transform: scale(0.85);
          }
          100% {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes famAmbientGlow {
          0% {
            opacity: 0;
            transform: scale(0.8);
          }
          30% {
            opacity: 1;
            transform: scale(1);
          }
          100% {
            opacity: 0.7;
            transform: scale(1.12);
          }
        }
      `}</style>
    </div>
  );
};
