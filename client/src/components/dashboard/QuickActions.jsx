import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { GiftBox3D } from '../common/Icons3D';
import { SecurityPinModal } from '../common/SecurityPinModal';
import { Users, ReceiptText, KeyRound } from 'lucide-react';

export const QuickActions = () => {
  const navigate = useNavigate();
  const { isDark, isFamApp, themeTokens } = useApp();
  const [showPinModal, setShowPinModal] = useState(false);

  const actions = [
    {
      label: 'Lucky Spin',
      renderIcon: () => <GiftBox3D className="w-6 h-6" />,
      famBox: 'bg-[#FFAD00]/15 border-[#FFAD00]/35 shadow-[inset_0_1px_0_rgba(255,173,0,0.25)]',
      classicBox: isDark ? 'bg-amber-500/15 border-amber-500/30 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-600',
      action: () => navigate('/lucky-spin'),
    },
    {
      label: 'Team',
      Icon: Users,
      famBox: 'bg-sky-500/15 border-sky-400/35 shadow-[inset_0_1px_0_rgba(56,189,248,0.25)]',
      famColor: 'text-sky-400',
      classicBox: isDark ? 'bg-sky-500/15 border-sky-500/30 text-sky-400' : 'bg-sky-50 border-sky-200 text-sky-600',
      action: () => navigate('/teams'),
    },
    {
      label: 'History',
      Icon: ReceiptText,
      famBox: 'bg-purple-500/15 border-purple-400/35 shadow-[inset_0_1px_0_rgba(192,132,252,0.25)]',
      famColor: 'text-purple-300',
      classicBox: isDark ? 'bg-purple-500/15 border-purple-500/30 text-purple-400' : 'bg-purple-50 border-purple-200 text-[#6D28D9]',
      action: () => navigate('/history'),
    },
    {
      label: 'Security PIN',
      Icon: KeyRound,
      famBox: 'bg-[#02B377]/15 border-[#02B377]/35 shadow-[inset_0_1px_0_rgba(79,214,168,0.2)]',
      famColor: 'text-[#4FD6A8]',
      classicBox: isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-600',
      action: () => setShowPinModal(true),
    },
  ];

  return (
    <>
      <div className="px-4 py-1.5">
        <div className={`rounded-3xl border p-3 ${themeTokens.card}`}>
          <div className="grid grid-cols-4 gap-1.5">
            {actions.map((act) => {
              const Icon = act.Icon;
              return (
                <button
                  key={act.label}
                  type="button"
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
                    isFamApp ? act.famBox : act.classicBox
                  }`}>
                    {act.renderIcon ? act.renderIcon() : <Icon className={`w-5 h-5 stroke-[2.2] ${isFamApp ? act.famColor : ''}`} />}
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

      <SecurityPinModal isOpen={showPinModal} onClose={() => setShowPinModal(false)} />
    </>
  );
};
