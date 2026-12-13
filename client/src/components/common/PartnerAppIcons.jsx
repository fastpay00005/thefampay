import React, { useState } from 'react';
import { Building2, Smartphone } from 'lucide-react';
import { FamBirdLogo } from './BrandIcons';

function normalizeBrandKey(id = '', name = '') {
  const raw = `${id} ${name}`.toLowerCase();
  if (raw.includes('phonepe') || raw.includes('phone pe')) return 'phonepe';
  if (raw.includes('gpay') || raw.includes('google pay') || raw.includes('googlepay') || raw.includes('tez')) return 'gpay';
  if (raw.includes('paytm')) return 'paytm';
  if (raw.includes('bhim')) return 'bhim';
  if (raw.includes('amazon')) return 'amazonpay';
  if (raw.includes('fampay') || raw.includes('famapp') || raw.includes('fam pay')) return 'fampay';
  if (raw.includes('freecharge')) return 'freecharge';
  if (raw.includes('mobikwik')) return 'mobikwik';
  if (raw.includes('cred')) return 'cred';
  if (raw.includes('airtel')) return 'airtel';
  return '';
}

function BrandVector({ brand, className }) {
  switch (brand) {
    case 'gpay':
      return (
        <div className={`${className} rounded-xl bg-white border border-slate-200/90 flex items-center justify-center p-1.5 shadow-xs shrink-0`}>
          <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
        </div>
      );

    case 'phonepe':
      return (
        <div className={`${className} rounded-xl bg-[#5F259F] flex items-center justify-center p-1 shadow-xs shrink-0`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" fill="none" aria-hidden="true">
            {/* Official PhonePe top bar + stem + curve + matra */}
            <path
              d="M35.5 18.5C32 13 24.8 11 19 13.5l1.6 3.5c4-.9 8.2.5 10.6 3.5H16v4.6h6.2v12.2c0 6.2 4.3 9.7 9.7 9.7 2.8 0 5.3-.9 7-2.4v7.9h5.3V25.1H49v-4.6H35.5v-2zm3.4 20.9c-1.5 1.8-3.6 2.8-6 2.8-3.2 0-5.4-2.1-5.4-5.4V25.1h11.4v14.3z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      );

    case 'paytm':
      return (
        <div className={`${className} rounded-xl bg-white border border-slate-200/90 flex items-center justify-center px-0.5 shadow-xs shrink-0`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <text
              x="32"
              y="35"
              textAnchor="middle"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="900"
              fontSize="16.5"
              letterSpacing="-0.7"
            >
              <tspan fill="#002970">Pay</tspan>
              <tspan fill="#00BAF2">tm</tspan>
            </text>
            <rect x="13" y="42" width="19" height="3.5" rx="1.75" fill="#002970" />
            <rect x="33" y="42" width="18" height="3.5" rx="1.75" fill="#00BAF2" />
          </svg>
        </div>
      );

    case 'bhim':
      return (
        <div className={`${className} rounded-xl bg-white border border-slate-200/90 flex items-center justify-center p-1 shadow-xs shrink-0`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <path d="M15 14L35 32L15 50H25L45 32L25 14H15Z" fill="#F47920" />
            <path d="M25 14L45 32L25 50H35L55 32L35 14H25Z" fill="#0C8C47" />
          </svg>
        </div>
      );

    case 'amazonpay':
      return (
        <div className={`${className} rounded-xl bg-white border border-slate-200/90 flex items-center justify-center p-1 shadow-xs shrink-0`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" fill="none" aria-hidden="true">
            <text
              x="32"
              y="37"
              textAnchor="middle"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="900"
              fontSize="30"
              fill="#111827"
            >
              a
            </text>
            <path
              d="M15 44C23.5 51 39 51 48 44"
              stroke="#FF9900"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M44 41.5L50.5 43.2L47.5 49"
              stroke="#FF9900"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );

    case 'fampay':
      return (
        <div className={`${className} rounded-xl bg-[#0D0D11] border border-amber-400/35 flex items-center justify-center p-1.5 shadow-xs shrink-0`}>
          <FamBirdLogo className="w-full h-full" />
        </div>
      );

    case 'freecharge':
      return (
        <div className={`${className} rounded-xl bg-[#F26522] flex items-center justify-center p-1.5 shadow-xs shrink-0`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" fill="none" aria-hidden="true">
            <path
              d="M48 32C48 40.84 40.84 48 32 48C23.16 48 16 40.84 16 32C16 23.16 23.16 16 32 16C37.2 16 41.8 18.48 44.74 22.32"
              stroke="#FFFFFF"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M36 18L24.5 34H32L28 47L39.5 30.5H32L36 18Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      );

    case 'mobikwik':
      return (
        <div className={`${className} rounded-xl bg-[#002F87] flex items-center justify-center p-1.5 shadow-xs shrink-0`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" fill="none" aria-hidden="true">
            <path
              d="M14 45V20C14 17.8 16.5 16.6 18.2 18L32 29.5L45.8 18C47.5 16.6 50 17.8 50 20V45"
              stroke="#FFFFFF"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="48" cy="18" r="5" fill="#00B5E2" />
          </svg>
        </div>
      );

    case 'cred':
      return (
        <div className={`${className} rounded-xl bg-[#0E0F12] border border-white/15 flex items-center justify-center p-1.5 shadow-xs shrink-0`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" fill="none" aria-hidden="true">
            <path
              d="M16 14H48V34C48 44 32 52 32 52C32 52 16 44 16 34V14Z"
              stroke="#FFFFFF"
              strokeWidth="4.2"
              strokeLinejoin="round"
            />
            <path
              d="M23 22H41V33C41 39 32 44 32 44C32 44 23 39 23 33V22Z"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );

    case 'airtel':
      return (
        <div className={`${className} rounded-xl bg-white border border-slate-200/90 flex items-center justify-center p-1.5 shadow-xs shrink-0`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" fill="none" aria-hidden="true">
            <path
              d="M44.5 22.5C40.5 15.5 31 13.5 23.5 18C17.5 21.6 14.5 28.5 16.5 35.5C18.2 41.5 24 45.8 30.8 45.2C36.8 44.7 41.5 40.5 43.2 35.2C45 29.8 48.2 30.2 47.8 36C47.4 41.8 43 49 34 50.5C24 52 13 45.5 11.2 34C9.5 23 17.5 12.2 29 11.2C39.8 10.2 49.5 16.5 52 27.2C53 31.5 47.2 27.2 44.5 22.5Z"
              fill="#E40000"
            />
          </svg>
        </div>
      );

    default:
      return null;
  }
}

export const PartnerAppIcon = ({
  id = '',
  name = '',
  logoUrl = '',
  shortCode = '',
  accent = '#6d28d9',
  accountType = 'UPI',
  className = 'w-8 h-8',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (logoUrl && !imgFailed) {
    return (
      <img
        src={logoUrl}
        alt={name || 'Provider'}
        onError={() => setImgFailed(true)}
        className={`${className} rounded-xl object-contain bg-white p-1 border border-slate-200/90 shrink-0`}
      />
    );
  }

  const brand = normalizeBrandKey(id, name);
  if (brand) {
    return <BrandVector brand={brand} className={className} />;
  }

  if (accountType === 'BANK') {
    return (
      <div className={`${className} rounded-xl bg-blue-500/15 text-blue-500 border border-blue-500/25 flex items-center justify-center shrink-0`}>
        <Building2 className="w-1/2 h-1/2" />
      </div>
    );
  }

  if (shortCode) {
    return (
      <span
        className={`${className} rounded-xl text-[11px] font-black text-white flex items-center justify-center shrink-0 shadow-xs`}
        style={{ backgroundColor: accent || '#6d28d9' }}
      >
        {shortCode}
      </span>
    );
  }

  return (
    <div className={`${className} rounded-xl bg-purple-500/15 text-purple-500 border border-purple-500/25 flex items-center justify-center shrink-0`}>
      <Smartphone className="w-1/2 h-1/2" />
    </div>
  );
};

