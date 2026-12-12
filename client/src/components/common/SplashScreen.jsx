import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';

const BirdSvg = ({ className = 'w-20 h-20', flapSpeed = '0.32s' }) => (
  <svg viewBox="0 0 120 120" width="80" height="80" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="fp-bird-body" x1="15" y1="20" x2="105" y2="100" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#FFE58F" />
        <stop offset="0.45" stopColor="#FFAD00" />
        <stop offset="1" stopColor="#F97316" />
      </linearGradient>
      <linearGradient id="fp-bird-wing" x1="20" y1="10" x2="90" y2="85" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#FFF7D6" />
        <stop offset="0.55" stopColor="#FFC107" />
        <stop offset="1" stopColor="#EA580C" />
      </linearGradient>
    </defs>

    {/* Back Wing (animated flap) */}
    <path
      d="M54 58 C40 30, 16 20, 10 28 C22 44, 34 54, 48 64 Z"
      fill="url(#fp-bird-wing)"
      opacity="0.72"
      style={{
        transformOrigin: '52px 60px',
        animation: `fpWingBack ${flapSpeed} ease-in-out infinite alternate`,
      }}
    />

    {/* Sleek Tail Feathers */}
    <path
      d="M36 69 L12 86 L28 78 L18 92 L46 74 Z"
      fill="url(#fp-bird-body)"
      opacity="0.92"
    />

    {/* Main Aerodynamic Body + Chest */}
    <path
      d="M36 69 C48 54, 68 48, 86 52 C92 53, 98 51, 106 47 C99 57, 94 61, 88 64 C76 76, 56 80, 36 69 Z"
      fill="url(#fp-bird-body)"
    />

    {/* Front Hero Wing (animated flap) */}
    <path
      d="M58 59 C48 22, 24 8, 12 14 C22 36, 36 52, 52 65 Z"
      fill="url(#fp-bird-wing)"
      style={{
        transformOrigin: '56px 61px',
        animation: `fpWingFront ${flapSpeed} ease-in-out infinite alternate`,
      }}
    />

    {/* Crisp Eye & Beak Highlight */}
    <circle cx="88" cy="54" r="2.1" fill="#0A0A0D" />
    <path d="M92 50 L108 46.5 L94 55.5 Z" fill="#FFF1B8" opacity="0.9" />
  </svg>
);

export const SplashScreen = ({ minDisplayTime = 3000, onFinished }) => {
  const { isFamApp: rawIsFamApp, appName } = useApp();
  const isFamApp = rawIsFamApp && (typeof window === 'undefined' || !window.location.pathname.startsWith('/admin'));
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const totalMs = Math.max(3000, Number(minDisplayTime) || 3000);
    const fadeStartMs = totalMs - 380;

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

  const particles = [
    { top: '18%', left: '16%', delay: '0.2s', dur: '1.8s', size: 6 },
    { top: '26%', left: '78%', delay: '0.45s', dur: '2.1s', size: 5 },
    { top: '68%', left: '20%', delay: '0.7s', dur: '1.9s', size: 7 },
    { top: '72%', left: '82%', delay: '0.35s', dur: '2.2s', size: 5 },
    { top: '38%', left: '12%', delay: '1.0s', dur: '1.7s', size: 4 },
    { top: '34%', left: '88%', delay: '1.15s', dur: '1.8s', size: 6 },
  ];

  const miniFlock = [
    { top: '22%', left: '10%', delay: '0.85s', scale: '0.48' },
    { top: '28%', left: '72%', delay: '1.15s', scale: '0.42' },
    { top: '66%', left: '15%', delay: '1.35s', scale: '0.44' },
  ];

  return (
    <div
      className={`fixed inset-0 z-[999999] flex flex-col items-center justify-center select-none overflow-hidden ${
        fading ? 'opacity-0 scale-110 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        backgroundColor: isFamApp ? '#060608' : '#0B0718',
        transition: 'opacity 380ms cubic-bezier(0.4, 0, 0.2, 1), transform 380ms cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      {/* Ambient Golden Glow */}
      <div
        className="absolute w-[340px] h-[340px] rounded-full pointer-events-none blur-3xl"
        style={{
          background: isFamApp
            ? 'radial-gradient(circle, rgba(255,173,0,0.24) 0%, rgba(249,115,22,0.12) 45%, transparent 72%)'
            : 'radial-gradient(circle, rgba(168,85,247,0.32) 0%, rgba(255,173,0,0.16) 50%, transparent 72%)',
          animation: 'fpGlowPulse 2.4s ease-in-out infinite alternate',
        }}
      />

      {/* Ambient Drifting Sparkles */}
      {particles.map((pt, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-[#FFAD00] pointer-events-none"
          style={{
            top: pt.top,
            left: pt.left,
            width: pt.size,
            height: pt.size,
            boxShadow: '0 0 12px rgba(255,173,0,0.85)',
            animation: `fpSparkle ${pt.dur} ease-in-out ${pt.delay} infinite`,
          }}
        />
      ))}

      {/* Subtle Secondary Birds Gliding Across Background */}
      {miniFlock.map((b, i) => (
        <div
          key={i}
          className="absolute pointer-events-none opacity-0"
          style={{
            top: b.top,
            left: b.left,
            transform: `scale(${b.scale})`,
            animation: `fpMiniBirdSoar 1.85s cubic-bezier(0.25, 0.85, 0.35, 1) ${b.delay} forwards`,
          }}
        >
          <BirdSvg className="w-16 h-16 drop-shadow-[0_4px_12px_rgba(255,173,0,0.5)]" flapSpeed="0.24s" />
        </div>
      ))}

      {/* Central FamPay Wordmark + Flying Bird Stage */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6">
        {/* Ring Pulse */}
        <div
          className={`absolute w-52 h-52 rounded-full border pointer-events-none ${
            isFamApp ? 'border-[#FFAD00]/25' : 'border-amber-300/25'
          }`}
          style={{ animation: 'fpRingExpand 2.2s cubic-bezier(0.15, 0.85, 0.25, 1) infinite' }}
        />

        {/* Hero Flying Bird (Enters, Perches / Flaps above FamPay, Then Flies Across Screen for ~3s) */}
        <div
          className="relative mb-2"
          style={{
            animation: 'fpHeroBirdFlight 2.75s cubic-bezier(0.22, 1, 0.36, 1) forwards',
            willChange: 'transform, opacity',
          }}
        >
          <div className="relative">
            <BirdSvg
              className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-[0_10px_28px_rgba(255,173,0,0.55)]"
              flapSpeed="0.28s"
            />
          </div>
        </div>

        {/* Iconic FamPay Brand Typography */}
        <div
          className="flex flex-col items-center text-center"
          style={{ animation: 'fpWordmarkReveal 0.85s cubic-bezier(0.16, 1, 0.3, 1) 0.15s both' }}
        >
          <div className="flex items-baseline gap-1">
            <span className="text-4xl sm:text-[42px] font-black tracking-tight text-white">
              {appName && appName !== 'The FamPay' ? appName : (
                <>
                  Fam<span className="bg-gradient-to-r from-[#FFE082] via-[#FFAD00] to-[#F97316] bg-clip-text text-transparent">Pay</span>
                </>
              )}
            </span>
          </div>

          <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[#FFAD00]/85 mt-1.5">
            Instant Digital Wallet
          </p>

          {/* Smooth 3-Second Golden Flight Progress Line */}
          <div className="mt-5 w-44 h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FFE082] via-[#FFAD00] to-[#F97316] shadow-[0_0_14px_rgba(255,173,0,0.9)]"
              style={{ animation: 'fpProgress3s 2.7s cubic-bezier(0.25, 0.75, 0.35, 1) forwards' }}
            />
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fpWingFront {
          0% {
            transform: rotate(-18deg) scaleY(1);
          }
          100% {
            transform: rotate(24deg) scaleY(0.84);
          }
        }
        @keyframes fpWingBack {
          0% {
            transform: rotate(10deg) scaleY(0.95);
          }
          100% {
            transform: rotate(-22deg) scaleY(0.78);
          }
        }
        @keyframes fpHeroBirdFlight {
          0% {
            opacity: 0;
            transform: translate(-110px, 55px) scale(0.55) rotate(-14deg);
          }
          24% {
            opacity: 1;
            transform: translate(0px, 0px) scale(1.06) rotate(4deg);
          }
          48% {
            opacity: 1;
            transform: translate(6px, -10px) scale(1.02) rotate(-3deg);
          }
          72% {
            opacity: 1;
            transform: translate(-4px, -4px) scale(1.05) rotate(6deg);
          }
          100% {
            opacity: 0;
            transform: translate(190px, -140px) scale(0.72) rotate(16deg);
          }
        }
        @keyframes fpMiniBirdSoar {
          0% {
            opacity: 0;
            transform: translate(-30px, 24px) scale(0.38) rotate(-8deg);
          }
          25% {
            opacity: 0.72;
          }
          100% {
            opacity: 0;
            transform: translate(170px, -110px) scale(0.65) rotate(12deg);
          }
        }
        @keyframes fpWordmarkReveal {
          0% {
            opacity: 0;
            transform: translateY(14px) scale(0.96);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        @keyframes fpRingExpand {
          0% {
            transform: scale(0.7);
            opacity: 0.75;
          }
          100% {
            transform: scale(1.65);
            opacity: 0;
          }
        }
        @keyframes fpGlowPulse {
          0% {
            transform: scale(0.95);
            opacity: 0.65;
          }
          100% {
            transform: scale(1.12);
            opacity: 1;
          }
        }
        @keyframes fpSparkle {
          0%, 100% {
            opacity: 0;
            transform: scale(0.4) translateY(8px);
          }
          50% {
            opacity: 0.9;
            transform: scale(1.15) translateY(-10px);
          }
        }
        @keyframes fpProgress3s {
          0% {
            width: 0%;
          }
          65% {
            width: 78%;
          }
          100% {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
};
