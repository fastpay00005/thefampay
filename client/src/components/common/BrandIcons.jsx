import React, { useId } from 'react';

/**
 * Official-style 3-piece Fam Bird mark: rounded left-facing songbird head/breast,
 * staggered twin-feather curved wing, and delicate curved tail crescent.
 */
export const FamBirdLogo = ({ className = 'w-8 h-8', animated = false }) => {
  const uid = useId().replace(/:/g, '');
  const wingGradId = `fam-bird-wing-${uid}`;
  const tailGradId = `fam-bird-tail-${uid}`;

  return (
    <svg
      viewBox="0 0 100 100"
      width="32"
      height="32"
      className={className}
      fill="none"
      overflow="visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={wingGradId} x1="8" y1="10" x2="94" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFC43D" />
          <stop offset="0.55" stopColor="#FFA31A" />
          <stop offset="1" stopColor="#F27E00" />
        </linearGradient>
        <linearGradient id={tailGradId} x1="25" y1="60" x2="56" y2="95" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F7941D" />
          <stop offset="1" stopColor="#DE6800" />
        </linearGradient>
      </defs>

      {/* 1. Left Bird Head, Crisp Beak, Curved Neck & Smooth Breast */}
      <path
        d="M 5 21 C 11 14, 20 13, 25 18 C 29 22, 31 28, 33 34 C 30 40, 26 46, 22 52 C 19 42, 16 32, 13 26 C 11 24, 8 23, 5 21 Z"
        fill={`url(#${wingGradId})`}
      />

      {/* 2. Raised Feathered Wing (Staggered Twin Rounded Blades + Curved Belly Fold) */}
      <path
        d="M 35 34 C 48 21, 70 11, 95 4 C 95 10, 92 14, 85 19 C 74 26, 62 32, 54 37 C 52 38.5, 53 40, 57 39 C 67 35, 76 31, 85 29 C 85 34, 82 38, 76 42 C 66 51, 56 58, 43 60 C 35 61, 28 59, 24 54 C 28 47, 32 40, 35 34 Z"
        fill={`url(#${wingGradId})`}
        style={animated ? { transformOrigin: '34px 44px', animation: 'famUpperWingBreath 0.85s ease-in-out infinite alternate' } : undefined}
      />

      {/* 3. Delicate Curved Tail Feather Crescent */}
      <path
        d="M 26 57 C 33 62, 43 62, 51 60 C 49 72, 50 84, 56 95 C 44 86, 33 74, 26 57 Z"
        fill={`url(#${tailGradId})`}
      />
    </svg>
  );
};

/**
 * Official-style Telegram brand logo SVG (circle + asymmetrical paper plane).
 * Explicit width/height defaults guarantee the SVG never renders oversized if no utility size is applied.
 */
export const TelegramLogo = ({ className = 'w-5 h-5', variant = 'color' }) => {
  if (variant === 'mono') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" className={className} fill="currentColor" aria-hidden="true">
        <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.89 6.62-1.64 7.73c-.12.55-.45.68-.91.42l-2.52-1.86-1.22 1.17c-.13.13-.25.25-.51.25l.18-2.57 4.68-4.23c.2-.18-.05-.28-.31-.1l-5.79 3.64-2.49-.78c-.54-.17-.55-.54.11-.8l9.73-3.75c.45-.16.84.11.69.88z" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 240" width="20" height="20" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="tg-brand-grad" x1="120" y1="0" x2="120" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2AABEE" />
          <stop offset="1" stopColor="#229ED9" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="120" fill="url(#tg-brand-grad)" />
      <path
        d="M54.3 118.7c35-15.2 58.3-25.3 70-30.1 33.3-13.9 40.3-16.3 44.8-16.4 1 0 3.2.2 4.6 1.4 1.2 1 1.5 2.3 1.7 3.3.2 1 .3 3.1.2 4.8-1.8 19-9.6 65.1-13.6 86.4-1.7 9-5 12-8.2 12.3-7 .6-12.3-4.6-19-9-10.6-6.9-16.5-11.2-26.8-18-11.9-7.8-4.2-12.1 2.6-19.1 1.8-1.8 32.5-29.8 33.1-32.3.1-.3.1-1.5-.6-2.1-.7-.6-1.7-.4-2.5-.2-1.1.2-17.9 11.4-50.6 33.4-4.8 3.3-9.1 4.9-13 4.8-4.3-.1-12.5-2.4-18.7-4.4-7.5-2.4-13.5-3.7-13-7.9.3-2.2 3.3-4.4 8.9-6.8z"
        fill="#FFFFFF"
      />
    </svg>
  );
};

/**
 * Official-style WhatsApp brand logo SVG (emerald circle + speech bubble + handset).
 */
export const WhatsAppLogo = ({ className = 'w-5 h-5', variant = 'color' }) => {
  if (variant === 'mono') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" className={className} fill="currentColor" aria-hidden="true">
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.1c-.25.7-1.45 1.34-2 1.42-.52.08-1.18.11-1.91-.12-.44-.14-1-.33-1.73-.64-3.04-1.31-5.02-4.38-5.17-4.58-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.6-.38.8-.38h.58c.19 0 .44-.07.69.53.25.61.86 2.1.94 2.25.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.31.31-.13.62.18.31.79 1.3 1.7 2.11 1.17 1.04 2.15 1.36 2.46 1.52.3.15.48.13.66-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.77.84 2.07.99.3.15.5.23.58.35.08.13.08.73-.17 1.43z" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 240" width="20" height="20" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="wa-brand-grad" x1="120" y1="0" x2="120" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5FFC7B" />
          <stop offset="1" stopColor="#28D146" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="120" fill="url(#wa-brand-grad)" />
      <path
        d="M120.4 45c-41.2 0-74.6 33.4-74.6 74.5 0 13.1 3.4 25.9 9.9 37.2L45 196l40.3-10.6c10.9 5.9 23.1 9.1 35.1 9.1 41.1 0 74.6-33.4 74.6-74.5C195 78.4 161.5 45 120.4 45zm0 137c-11.2 0-22.2-3-31.8-8.7l-2.3-1.4-23.9 6.3 6.4-23.3-1.5-2.4c-6.2-9.9-9.5-21.3-9.5-33 0-34.5 28.1-62.6 62.6-62.6 34.5 0 62.6 28.1 62.6 62.6 0 34.4-28.1 62.5-62.6 62.5zm34.3-46.8c-1.9-.9-11.1-5.5-12.8-6.1-1.7-.6-3-.9-4.2.9-1.3 1.9-4.9 6.1-6 7.4-1.1 1.3-2.2 1.4-4.1.5-1.9-.9-7.9-2.9-15.1-9.3-5.6-5-9.4-11.1-10.5-13-.1-.1-.2-.3-.2-.4-.8-1.5.4-2.5 1.3-3.5.9-.9 1.9-2.2 2.8-3.3.9-1.1 1.3-1.9 1.9-3.1.6-1.3.3-2.4-.2-3.3-.5-.9-4.2-10.2-5.8-13.9-1.5-3.7-3.1-3.2-4.2-3.2-1.1 0-2.4-.1-3.6-.1-1.3 0-3.3.5-5 2.4-1.7 1.9-6.6 6.4-6.6 15.7 0 9.3 6.8 18.2 7.7 19.5.9 1.3 13.3 20.4 32.3 28.6 4.5 1.9 8 3.1 10.8 4 4.5 1.4 8.7 1.2 11.9.7 3.6-.5 11.1-4.5 12.7-8.9 1.6-4.4 1.6-8.2 1.1-8.9-.5-.8-1.7-1.3-3.6-2.2z"
        fill="#FFFFFF"
      />
    </svg>
  );
};

/**
 * Subtle blackish-gold metallic sheen + watermark background overlay for Profile/Assets hero banners.
 */
export const GoldenBannerWatermark = () => (
  <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden="true">
    {/* Soft top specular gold edge */}
    <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#F5C451]/60 to-transparent" />

    {/* Warm ambient golden radial glow */}
    <div className="absolute -top-16 -right-12 w-48 h-48 rounded-full bg-[#F5B027]/[0.14] blur-2xl" />
    <div className="absolute -bottom-16 -left-10 w-44 h-44 rounded-full bg-[#D97706]/[0.10] blur-2xl" />

    {/* Diagonal subtle shiny metallic sweep */}
    <div
      className="absolute -inset-y-10 -left-1/3 w-2/3 rotate-12 bg-gradient-to-r from-transparent via-[#FCE38A]/[0.07] to-transparent"
    />

    {/* Subtle golden watermark emblem on right side */}
    <svg
      viewBox="0 0 180 180"
      width="176"
      height="176"
      className="absolute -right-4 -bottom-6 w-44 h-44 text-[#F5B942] opacity-[0.09]"
      fill="none"
    >
      <circle cx="90" cy="90" r="76" stroke="currentColor" strokeWidth="2.5" strokeDasharray="6 6" />
      <circle cx="90" cy="90" r="56" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M90 36L132 54V88C132 115.5 113.8 139.2 90 146C66.2 139.2 48 115.5 48 88V54L90 36Z"
        stroke="currentColor"
        strokeWidth="3"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path
        d="M96 63L74 94H91L84 119L108 87H91L96 63Z"
        fill="currentColor"
        fillOpacity="0.85"
      />
    </svg>
  </div>
);
