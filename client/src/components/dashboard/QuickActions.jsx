import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { ActionBuy3D, ActionSell3D, ActionDeposit3D, ActionWithdraw3D } from '../common/Icons3D';
import { ArrowDownLeft, ArrowUpRight, Zap, RefreshCw } from 'lucide-react';

export const QuickActions = () => {
  const navigate = useNavigate();
  const { isDark, isFamApp, themeTokens } = useApp();

  const actions = [
    {
      label: 'Deposit',
      IconComponent: ActionDeposit3D,
      FamIcon: ArrowDownLeft,
      famColor: 'text-white/90 group-hover:text-[#F5A623] group-active:text-[#F5A623]',
      action: () => navigate('/deposit'),
    },
    {
      label: 'Withdraw',
      IconComponent: ActionWithdraw3D,
      FamIcon: ArrowUpRight,
      famColor: 'text-white/90 group-hover:text-[#F5A623] group-active:text-[#F5A623]',
      action: () => navigate('/withdraw'),
    },
    {
      label: 'Buy Token',
      IconComponent: ActionBuy3D,
      FamIcon: Zap,
      famColor: 'text-white/90 group-hover:text-[#F5A623] group-active:text-[#F5A623]',
      action: () => navigate('/token?tab=buy'),
    },
    {
      label: 'Sell Token',
      IconComponent: ActionSell3D,
      FamIcon: RefreshCw,
      famColor: 'text-white/90 group-hover:text-[#F5A623] group-active:text-[#F5A623]',
      action: () => navigate('/token?tab=sell'),
    },
  ];

  return (
    <div className="px-4 py-1.5">
      <div className={`rounded-2xl border p-3 ${themeTokens.card}`}>
        <div className="grid grid-cols-4 gap-1.5">
          {actions.map((act) => {
            const IconComponent = act.IconComponent;
            return (
              <button
                key={act.label}
                onClick={act.action}
                className={`rounded-xl py-2 px-1 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all duration-150 group ${
                  isFamApp
                    ? 'hover:bg-[#222226]'
                    : isDark
                    ? 'hover:bg-slate-800/60'
                    : 'hover:bg-purple-50/70'
                }`}
              >
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-transform duration-150 group-active:scale-95 ${
                  isFamApp
                    ? 'bg-[#1B1B20] border border-[#2C2C34]'
                    : isDark
                    ? 'bg-slate-900/80 border border-slate-800'
                    : 'bg-[#F6F3FF] border border-purple-100/80'
                }`}>
                  {isFamApp ? (
                    <act.FamIcon className={`w-5 h-5 stroke-[2.2] ${act.famColor}`} />
                  ) : (
                    <IconComponent className="w-8 h-8" />
                  )}
                </div>

                <span className={`text-[11px] font-bold leading-tight text-center block ${
                  isDark ? 'text-slate-200' : 'text-slate-700'
                }`}>
                  {act.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
