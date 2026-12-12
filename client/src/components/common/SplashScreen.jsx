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

  const isDefaultBrand = !appName || appName === 'The FamPay' || appName === 'FamPay';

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

      {/* Center Brand Lockup: Crisp Wordmark + Perched Fam Bird Launching Up-Left */}
      <div className="relative z-10 flex items-center justify-center px-6">
        <div className="relative inline-flex items-baseline">
          {/* Sleek Lowercase Geometric FamPay Wordmark */}
          <div
            className="relative"
            style={{ animation: 'famWordmarkStage 2.8s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          >
            {isDefaultBrand ? (
              <span
                className="text-[44px] sm:text-[50px] font-black tracking-[-0.05em] leading-none text-white inline-block"
                style={{ fontFamily: "'Metropolis', 'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                fam<span className="text-[#FF9500]">pay</span>
              </span>
            ) : (
              <span
                className="text-[40px] sm:text-[46px] font-black tracking-[-0.045em] leading-none text-white inline-block"
                style={{ fontFamily: "'Metropolis', 'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                {appName}
              </span>
            )}
          </div>

          {/* Luminous Curved Flight Trail (arcs up-left behind bird as it launches) */}
          <svg
            viewBox="0 0 260 180"
            width="260"
            height="180"
            className="absolute -top-36 -left-16 w-64 h-44 pointer-events-none"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="fam-trail-grad" x1="232" y1="148" x2="20" y2="18" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#FF9500" stopOpacity="0" />
                <stop offset="0.45" stopColor="#FFA726" stopOpacity="0.52" />
                <stop offset="1" stopColor="#FFE082" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M 232 146 Q 145 105, 22 22"
              stroke="url(#fam-trail-grad)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="280"
              style={{ animation: 'famTrailSweepLeft 1.3s cubic-bezier(0.25, 0.85, 0.35, 1) 1.42s both' }}
            />
          </svg>

          {/* Hero Official-Style Fam Bird — perches cleanly above top-right, then soars nose-first up-left */}
          <div
            className="absolute -top-8 -right-8 sm:-top-9 sm:-right-9 pointer-events-none"
            style={{
              animation: 'famHeroBirdArcLeft 2.75s cubic-bezier(0.22, 1, 0.36, 1) forwards',
              willChange: 'transform, opacity',
            }}
          >
            <FamBirdLogo
              className="w-12 h-12 sm:w-14 sm:h-14 drop-shadow-[0_6px_22px_rgba(255,149,0,0.42)]"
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
            transform: scaleY(0.88) rotate(-4deg);
          }
        }
        @keyframes famLowerWingBreath {
          0% {
            transform: scaleY(1) rotate(0deg);
          }
          100% {
            transform: scaleY(0.92) rotate(2deg);
          }
        }
        @keyframes famWordmarkStage {
          0% {
            opacity: 0;
            transform: translateY(12px) scale(0.95);
            letter-spacing: -0.025em;
          }
          22% {
            opacity: 1;
            transform: translateY(0) scale(1);
            letter-spacing: -0.05em;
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
            transform: translate(36px, -24px) scale(0.7) rotate(6deg);
          }
          24% {
            opacity: 1;
            transform: translate(0px, 0px) scale(1) rotate(0deg);
          }
          52% {
            opacity: 1;
            transform: translate(0px, -2px) scale(1.02) rotate(0deg);
          }
          62% {
            opacity: 1;
            transform: translate(8px, 5px) scale(0.96) rotate(-4deg);
          }
          100% {
            opacity: 0;
            transform: translate(-220px, -165px) scale(0.72) rotate(-12deg);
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
