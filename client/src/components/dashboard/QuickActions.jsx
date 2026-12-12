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
      famBox: 'bg-[#02B377]/15 border-[#02B377]/35 shadow-[inset_0_1px_0_rgba(79,214,168,0.2)]',
      famColor: 'text-[#4FD6A8]',
      action: () => navigate('/deposit'),
    },
    {
      label: 'Withdraw',
      IconComponent: ActionWithdraw3D,
      FamIcon: ArrowUpRight,
      famBox: 'bg-[#FFAD00]/15 border-[#FFAD00]/35 shadow-[inset_0_1px_0_rgba(255,173,0,0.25)]',
      famColor: 'text-[#FFAD00]',
      action: () => navigate('/withdraw'),
    },
    {
      label: 'Buy Token',
      IconComponent: ActionBuy3D,
      FamIcon: Zap,
      famBox: 'bg-sky-500/15 border-sky-400/35 shadow-[inset_0_1px_0_rgba(56,189,248,0.25)]',
      famColor: 'text-sky-400',
      action: () => navigate('/token?tab=buy'),
    },
    {
      label: 'Sell Token',
      IconComponent: ActionSell3D,
      FamIcon: RefreshCw,
      famBox: 'bg-orange-500/15 border-orange-400/35 shadow-[inset_0_1px_0_rgba(251,146,60,0.25)]',
      famColor: 'text-orange-400',
      action: () => navigate('/token?tab=sell'),
    },
  ];

  return (
    <div className="px-4 py-1.5">
      <div className={`rounded-3xl border p-3 ${themeTokens.card}`}>
        <div className="grid grid-cols-4 gap-1.5">
          {actions.map((act) => {
            const IconComponent = act.IconComponent;
            return (
              <button
                key={act.label}
                onClick={act.action}
                className={`rounded-2xl py-2 px-1 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all duration-150 group ${
                  isFamApp
                    ? 'hover:bg-white/[0.04]'
                    : isDark
                    ? 'hover:bg-slate-800/60'
                    : 'hover:bg-purple-50/70'
                }`}
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border transition-all duration-150 group-hover:-translate-y-0.5 group-active:scale-95 ${
                  isFamApp
                    ? act.famBox
                    : isDark
                    ? 'bg-slate-900/80 border-slate-800'
                    : 'bg-[#F6F3FF] border-purple-100/80'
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
