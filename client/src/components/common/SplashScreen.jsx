import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { FamBirdLogo } from './BrandIcons';

export const SplashScreen = ({ minDisplayTime = 3000, onFinished }) => {
  const { isFamApp: rawIsFamApp, appName } = useApp();
  const isFamApp = rawIsFamApp && (typeof window === 'undefined' || !window.location.pathname.startsWith('/admin'));
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const totalMs = Math.max(3000, Number(minDisplayTime) || 3000);
    const fadeStartMs = totalMs - 360;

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

          {/* Subtle Curved Flight Trail Following Takeoff Up-Left */}
          <svg
            viewBox="0 0 260 180"
            width="260"
            height="180"
            className="absolute -top-36 -left-24 w-64 h-44 pointer-events-none"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="fam-trail-grad" x1="226" y1="146" x2="20" y2="18" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#FF9500" stopOpacity="0" />
                <stop offset="0.45" stopColor="#FFA726" stopOpacity="0.48" />
                <stop offset="1" stopColor="#FFE082" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M 226 146 Q 142 104, 22 22"
              stroke="url(#fam-trail-grad)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="280"
              style={{ animation: 'famTrailSweepLeft 1.3s cubic-bezier(0.25, 0.85, 0.35, 1) 1.42s both' }}
            />
          </svg>

          {/* Hero Official-Style Fam Bird — perches cleanly over "m" right shoulder, then glides up-left */}
          <div
            className="absolute -top-7 -right-7 sm:-top-8 sm:-right-8 pointer-events-none"
            style={{
              animation: 'famHeroBirdArcLeft 2.75s cubic-bezier(0.22, 1, 0.36, 1) forwards',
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
        @keyframes famHeroBirdArcLeft {
          0% {
            opacity: 0;
            transform: translate(30px, -20px) scale(0.72) rotate(5deg);
          }
          24% {
            opacity: 1;
            transform: translate(0px, 0px) scale(1) rotate(0deg);
          }
          54% {
            opacity: 1;
            transform: translate(0px, -2px) scale(1.02) rotate(0deg);
          }
          64% {
            opacity: 1;
            transform: translate(6px, 4px) scale(0.96) rotate(-3deg);
          }
          100% {
            opacity: 0;
            transform: translate(-210px, -155px) scale(0.75) rotate(-10deg);
          }
        }
        @keyframes famTrailSweepLeft {
          0% {
            stroke-dashoffset: 280;
            opacity: 0;
          }
          22% {
            opacity: 1;
          }
          100% {
            stroke-dashoffset: -280;
            opacity: 0;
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
