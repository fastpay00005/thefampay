import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';

/**
 * Minimalist geometric swift bird emblem inspired by FamApp's signature orange flight motif.
 * Smooth aerodynamic vector curves (no cartoon eyes/beak/serrated edges) with organic glide flex.
 */
const FamBirdMark = ({ className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 120 120"
    width="56"
    height="56"
    className={className}
    fill="none"
    overflow="visible"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="fam-bird-far" x1="44" y1="10" x2="74" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#FF922B" />
        <stop offset="1" stopColor="#D9480F" />
      </linearGradient>
      <linearGradient id="fam-bird-body" x1="16" y1="88" x2="108" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#FF6B00" />
        <stop offset="0.52" stopColor="#FF9500" />
        <stop offset="1" stopColor="#FFC13B" />
      </linearGradient>
      <linearGradient id="fam-bird-wing" x1="20" y1="10" x2="64" y2="66" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#FFE082" />
        <stop offset="0.45" stopColor="#FFA41B" />
        <stop offset="1" stopColor="#F76B00" />
      </linearGradient>
    </defs>

    {/* Far Wing — subtle perspective glide depth */}
    <path
      d="M58 52 C56 34, 51 18, 45 11 C57 18, 68 30, 72 45 Z"
      fill="url(#fam-bird-far)"
      style={{
        transformOrigin: '60px 48px',
        animation: 'famWingGlideFar 0.85s cubic-bezier(0.45, 0, 0.55, 1) infinite alternate',
      }}
    />

    {/* Sleek Swift Body & Smooth Forked Tail */}
    <path
      d="M15 84 C34 70, 52 54, 70 43 C83 35, 95 33, 107 34 C96 44, 86 57, 68 69 C54 78, 40 85, 26 91 C30 85, 33 81, 37 78 C29 80, 22 82, 15 84 Z"
      fill="url(#fam-bird-body)"
    />

    {/* Front Hero Wing — sculpted geometric sweep */}
    <g
      style={{
        transformOrigin: '58px 58px',
        animation: 'famWingGlideNear 0.85s cubic-bezier(0.45, 0, 0.55, 1) infinite alternate',
      }}
    >
      <path
        d="M63 56 C53 35, 37 17, 19 11 C22 33, 30 53, 45 66 C52 63, 58 60, 63 56 Z"
        fill="url(#fam-bird-wing)"
      />
      {/* Subtle Light-Catching Fold Highlight */}
      <path
        d="M60 55 C51 39, 39 24, 24 16 C33 31, 41 47, 50 58 Z"
        fill="#FFF6D6"
        opacity="0.28"
      />
    </g>
  </svg>
);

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

      {/* Center Brand Lockup: Crisp Wordmark + Perched Orange Swift Bird Launching Across */}
      <div className="relative z-10 flex items-center justify-center px-6">
        <div className="relative inline-flex items-baseline">
          {/* Sleek Lowercase Geometric FamPay Wordmark */}
          <div
            className="relative"
            style={{ animation: 'famWordmarkStage 2.8s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          >
            {isDefaultBrand ? (
              <span
                className="text-[44px] sm:text-[50px] font-extrabold tracking-[-0.045em] leading-none text-white inline-block"
                style={{ fontFamily: "'Metropolis', 'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                fam<span className="text-[#FF9500]">pay</span>
              </span>
            ) : (
              <span
                className="text-[40px] sm:text-[46px] font-extrabold tracking-[-0.04em] leading-none text-white inline-block"
                style={{ fontFamily: "'Metropolis', 'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                {appName}
              </span>
            )}
          </div>

          {/* Luminous Curved Flight Trail (appears smoothly as bird lifts off) */}
          <svg
            viewBox="0 0 260 180"
            width="260"
            height="180"
            className="absolute -top-36 -right-52 w-64 h-44 pointer-events-none"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="fam-trail-grad" x1="20" y1="160" x2="245" y2="15" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#FF9500" stopOpacity="0" />
                <stop offset="0.45" stopColor="#FFA726" stopOpacity="0.55" />
                <stop offset="1" stopColor="#FFE082" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M 28 148 Q 112 108, 240 22"
              stroke="url(#fam-trail-grad)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="280"
              style={{ animation: 'famTrailSweep 1.35s cubic-bezier(0.25, 0.85, 0.35, 1) 1.38s both' }}
            />
          </svg>

          {/* Hero Geometric Fam Bird — glides into perch above right edge, locks cleanly, then launches across */}
          <div
            className="absolute -top-8 -right-10 sm:-top-9 sm:-right-11 pointer-events-none"
            style={{
              animation: 'famHeroBirdArc 2.75s cubic-bezier(0.22, 1, 0.36, 1) forwards',
              willChange: 'transform, opacity',
            }}
          >
            <FamBirdMark className="w-12 h-12 sm:w-14 sm:h-14 drop-shadow-[0_6px_22px_rgba(255,149,0,0.45)]" />
          </div>
        </div>
      </div>

      <style>{`
        @keyframes famWingGlideNear {
          0% {
            transform: scaleY(1) skewX(0deg) rotate(0deg);
          }
          100% {
            transform: scaleY(0.78) skewX(-5deg) rotate(5deg);
          }
        }
        @keyframes famWingGlideFar {
          0% {
            transform: scaleY(0.94) rotate(-2deg);
          }
          100% {
            transform: scaleY(1.06) rotate(4deg);
          }
        }
        @keyframes famWordmarkStage {
          0% {
            opacity: 0;
            transform: translateY(12px) scale(0.95);
            letter-spacing: -0.02em;
          }
          22% {
            opacity: 1;
            transform: translateY(0) scale(1);
            letter-spacing: -0.045em;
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
        @keyframes famHeroBirdArc {
          0% {
            opacity: 0;
            transform: translate(-54px, 28px) scale(0.68) rotate(-10deg);
          }
          24% {
            opacity: 1;
            transform: translate(0px, 0px) scale(1) rotate(0deg);
          }
          50% {
            opacity: 1;
            transform: translate(0px, -2px) scale(1.02) rotate(-2deg);
          }
          60% {
            opacity: 1;
            transform: translate(-8px, 5px) scale(0.96) rotate(4deg);
          }
          100% {
            opacity: 0;
            transform: translate(230px, -175px) scale(0.72) rotate(-8deg);
          }
        }
        @keyframes famTrailSweep {
          0% {
            stroke-dashoffset: 280;
            opacity: 0;
          }
          20% {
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
