/**
 * Centralized Theme Tokens for The FamPay
 * Keeps existing 'light' and 'dark' Royal Purple / Night Fintech themes completely untouched,
 * while providing a dedicated 'famapp' theme modeled after https://www.famapp.in/
 */

export const THEME_OPTIONS = [
  {
    id: 'light',
    name: 'Light Mode',
    subtitle: 'Day Theme',
    badge: 'Light Mode',
  },
  {
    id: 'dark',
    name: 'Dark Mode',
    subtitle: 'Night Fintech',
    badge: 'Dark Mode',
  },
  {
    id: 'famapp',
    name: 'FamApp Theme',
    subtitle: 'Obsidian & Amber',
    badge: 'FamApp Edition',
  },
];

export const getThemeTokens = (theme) => {
  const isFamApp = theme === 'famapp';
  const isDark = theme === 'dark' || isFamApp;

  if (isFamApp) {
    return {
      isFamApp: true,
      isDark: true,
      outerBg: 'bg-[#050505] selection:bg-[#F5A623] selection:text-black',
      shellBg: 'bg-[#0B0B0C] text-white',
      card: 'bg-[#18181B] border-[#27272A] text-white shadow-[0_2px_12px_rgba(0,0,0,0.35)]',
      cardInteractive: 'bg-[#18181B] border-[#27272A] text-white shadow-[0_2px_12px_rgba(0,0,0,0.35)] hover:border-[#F5A623]/45 active:scale-[0.985]',
      subBox: 'bg-[#121215] border-[#2A2A30] text-white shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)]',
      input: 'bg-[#121214] border-[#2E2E33] text-white placeholder-[#7C7C85] focus:ring-2 focus:ring-[#F5A623] focus:border-[#F5A623]',
      primaryBtn: 'bg-gradient-to-b from-[#FBAF03] to-[#EE9708] hover:brightness-105 text-black font-black shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_20px_rgba(245,166,35,0.28)]',
      primaryBtnGradient: 'bg-gradient-to-b from-[#FBAF03] via-[#F5A623] to-[#D9820B] hover:brightness-105 text-black font-black shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_22px_rgba(245,166,35,0.28)]',
      secondaryBtn: 'bg-[#26262B] hover:bg-[#303036] text-white border border-[#3A3A42] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
      accentText: 'text-[#F5A623]',
      accentBadge: 'bg-[#F5A623]/15 text-[#F5A623] border border-[#F5A623]/30',
      accentIconBox: 'bg-[#F5A623]/15 text-[#F5A623] border border-[#F5A623]/25',
      positiveText: 'text-[#4FD6A8]',
      mutedText: 'text-[#A1A1AA]',
      divider: 'border-[#2D2D32]',
      tabTrack: 'bg-[#121214] border-[#2D2D32]',
      tabActive: 'bg-gradient-to-b from-[#FBAF03] to-[#F5A623] text-black font-black shadow-[0_2px_10px_rgba(245,166,35,0.25)]',
      tabInactive: 'text-[#A1A1AA] hover:text-white',
      modalBg: 'bg-[#161618] border-[#2E2E33] text-white shadow-[0_20px_60px_rgba(0,0,0,0.75)]',
      heroCard: 'bg-gradient-to-br from-[#232328] via-[#161619] to-[#0C0C0E] border border-[#323238] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_42px_rgba(0,0,0,0.68)]',
    };
  }

  if (isDark) {
    return {
      isFamApp: false,
      isDark: true,
      outerBg: 'bg-[#060812] selection:bg-purple-500 selection:text-white',
      shellBg: 'bg-[#0B0F19] text-slate-100',
      card: 'bg-[#121829] border-slate-800/90 text-white shadow-[0_2px_12px_rgba(0,0,0,0.28)]',
      cardInteractive: 'bg-[#121829] border-slate-800/90 text-white shadow-[0_2px_12px_rgba(0,0,0,0.28)] hover:border-purple-500/40 active:scale-[0.985]',
      subBox: 'bg-slate-900/75 border-slate-800 text-slate-100',
      input: 'bg-slate-900 border-slate-700 text-white placeholder-slate-400 focus:ring-2 focus:ring-purple-500',
      primaryBtn: 'bg-gradient-to-r from-[#7C3AED] via-[#6D28D9] to-indigo-700 hover:brightness-110 text-white font-black shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_20px_rgba(109,40,217,0.35)]',
      primaryBtnGradient: 'bg-gradient-to-r from-[#7C3AED] via-[#6D28D9] to-indigo-700 hover:brightness-110 text-white font-black shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_20px_rgba(109,40,217,0.35)]',
      secondaryBtn: 'bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800',
      accentText: 'text-purple-400',
      accentBadge: 'bg-purple-500/15 text-purple-300 border border-purple-500/30',
      accentIconBox: 'bg-purple-500/20 text-purple-400',
      positiveText: 'text-emerald-400',
      mutedText: 'text-slate-400',
      divider: 'border-slate-800',
      tabTrack: 'bg-slate-900 border-slate-800',
      tabActive: 'bg-slate-800 text-white shadow-xs',
      tabInactive: 'text-slate-400 hover:text-slate-200',
      modalBg: 'bg-[#0E1528] border-purple-900/50 text-white',
      heroCard: 'bg-gradient-to-r from-[#221342] via-[#321766] to-[#190F31] border border-purple-700/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_14px_36px_rgba(88,28,135,0.4)] text-white',
    };
  }

  return {
    isFamApp: false,
    isDark: false,
    outerBg: 'bg-[#060812] selection:bg-purple-500 selection:text-white',
    shellBg: 'bg-[#FAF9FE] text-slate-900',
    card: 'bg-white border-slate-200/80 text-slate-800 shadow-[0_1px_4px_rgba(15,23,42,0.04)]',
    cardInteractive: 'bg-white border-slate-200/80 text-slate-800 shadow-[0_1px_4px_rgba(15,23,42,0.04)] hover:border-purple-200 active:scale-[0.985]',
    subBox: 'bg-[#F9F7FE] border-purple-100/80 text-slate-900',
    input: 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-[#6D28D9]',
    primaryBtn: 'bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] hover:brightness-105 text-white font-black shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_20px_rgba(109,40,217,0.26)]',
    primaryBtnGradient: 'bg-gradient-to-r from-[#7C3AED] via-[#6D28D9] to-indigo-700 hover:brightness-105 text-white font-black shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_20px_rgba(109,40,217,0.26)]',
    secondaryBtn: 'bg-slate-100 border border-slate-200 text-slate-800 hover:bg-slate-200/80',
    accentText: 'text-[#6D28D9]',
    accentBadge: 'bg-purple-50 text-purple-700 border border-purple-200',
    accentIconBox: 'bg-purple-100 text-[#6D28D9]',
    positiveText: 'text-emerald-600',
    mutedText: 'text-slate-500',
    divider: 'border-slate-100',
    tabTrack: 'bg-slate-100 border-slate-200/80',
    tabActive: 'bg-white text-slate-900 shadow-xs',
    tabInactive: 'text-slate-500 hover:text-slate-800',
    modalBg: 'bg-white border-purple-100 text-slate-900',
    heroCard: 'bg-gradient-to-br from-[#6D28D9] via-[#5B1EB7] to-[#431093] border border-purple-400/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_14px_34px_rgba(91,30,183,0.28)]',
  };
};

