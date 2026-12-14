import React from 'react';
import { useApp } from '../../context/AppContext';
import { GoldenBannerWatermark } from '../common/BrandIcons';

export const RatesBannerCard = ({
  usdtRateOverride,
  commissionOverride,
  usdtBonusOverride,
  className = '',
}) => {
  const { marketSettings, themeTokens } = useApp();

  const effectiveUsdtRate = Number(usdtRateOverride ?? marketSettings?.appRate ?? marketSettings?.usdtInrRate ?? 88.5);
  const usdtBonusPct = Number(usdtBonusOverride ?? marketSettings?.usdtBonusPercent ?? 0);
  const commissionPct = Number(
    commissionOverride ??
      marketSettings?.defaultCommissionPercent ??
      marketSettings?.extraBonusPercent ??
      5
  );
  const marketRate = Number(marketSettings?.marketRate ?? 98.5);
  const platformRate = Number(marketSettings?.appRate ?? 100);

  return (
    <div className={`rounded-2xl border px-3.5 py-3 relative overflow-hidden ${themeTokens.goldenProfileBanner} ${className}`}>
      <GoldenBannerWatermark />

      <div className="relative z-10 space-y-2">
        {/* 2-Column Main Display: USDT Ratio | INR Bonus Ratio */}
        <div className="grid grid-cols-12 items-center divide-x divide-amber-400/20">
          <div className="col-span-7 pr-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200/75 block">
              USDT Ratio
            </span>
            <p className="text-[13px] sm:text-[15px] font-black text-white font-mono tabular-nums mt-0.5 leading-tight">
              1 USDT ≈ ₹{effectiveUsdtRate.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} INR
            </p>
            <span className="text-[10.5px] font-bold text-[#4FD6A8] block mt-0.5">
              Bonus ratio: {usdtBonusPct}%
            </span>
          </div>

          <div className="col-span-5 pl-3 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200/75 block">
              INR Bonus Ratio
            </span>
            <p className="text-xl sm:text-2xl font-black text-[#FFAD00] font-mono tabular-nums mt-0.5 leading-none">
              {commissionPct}%
            </p>
            <span className="text-[10px] font-semibold text-amber-100/75 block mt-0.5">
              INR Commission
            </span>
          </div>
        </div>

        {/* Bottom Live Market vs Platform Rate Strip */}
        <div className="pt-2 border-t border-amber-400/15 flex items-center justify-between text-[10.5px] font-bold text-amber-100/80">
          <span>
            Market Rate:{' '}
            <strong className="text-white font-mono tabular-nums">
              ₹{marketRate.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </strong>
          </span>
          <span>
            Our Platform Rate:{' '}
            <strong className="text-[#FFAD00] font-mono tabular-nums">
              ₹{platformRate.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
};

