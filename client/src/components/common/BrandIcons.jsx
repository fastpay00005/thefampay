import React from 'react';

/**
 * Official-style Telegram brand logo SVG (circle + asymmetrical paper plane).
 */
export const TelegramLogo = ({ className = 'w-5 h-5', variant = 'color' }) => {
  if (variant === 'mono') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.89 6.62-1.64 7.73c-.12.55-.45.68-.91.42l-2.52-1.86-1.22 1.17c-.13.13-.25.25-.51.25l.18-2.57 4.68-4.23c.2-.18-.05-.28-.31-.1l-5.79 3.64-2.49-.78c-.54-.17-.55-.54.11-.8l9.73-3.75c.45-.16.84.11.69.88z" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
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

