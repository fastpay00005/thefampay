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
      outerBg: 'bg-[#020203] selection:bg-[#FFAD00] selection:text-black',
      shellBg: 'bg-[#060608] text-[#FCFCFC]',
      card: 'bg-[#111116] border-white/[0.08] text-[#FCFCFC] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_28px_rgba(0,0,0,0.55)]',
      cardInteractive: 'bg-[#111116] border-white/[0.08] text-[#FCFCFC] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_28px_rgba(0,0,0,0.55)] hover:border-[#FFAD00]/50 active:scale-[0.985]',
      subBox: 'bg-[#0B0B0F] border-white/[0.08] text-[#FCFCFC] shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)]',
      input: 'bg-[#0B0B0F] border-white/[0.12] text-[#FCFCFC] placeholder-[#71717A] focus:ring-2 focus:ring-[#FFAD00] focus:border-[#FFAD00]',
      primaryBtn: 'bg-gradient-to-r from-[#FFAD00] via-[#FF9E00] to-[#F97316] hover:brightness-110 text-[#070709] font-black shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_rgba(255,173,0,0.28)] transition-all',
      primaryBtnGradient: 'bg-gradient-to-r from-[#FFAD00] via-[#FF9E00] to-[#F97316] hover:brightness-110 text-[#070709] font-black shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_rgba(255,173,0,0.28)] transition-all',
      secondaryBtn: 'bg-[#17171D] hover:bg-[#202028] active:border-[#FFAD00]/60 text-[#FCFCFC] border border-white/[0.12]',
      accentText: 'text-[#FFAD00]',
      accentBadge: 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/30',
      accentIconBox: 'bg-[#FFAD00]/15 text-[#FFAD00] border border-[#FFAD00]/25',
      positiveText: 'text-[#02B377]',
      mutedText: 'text-[#9CA3AF]',
      divider: 'border-white/[0.08]',
      tabTrack: 'bg-[#0B0B0F] border-white/[0.08]',
      tabActive: 'bg-gradient-to-r from-[#FFAD00] to-[#FF9500] text-black font-black shadow-[0_4px_14px_rgba(255,173,0,0.32)]',
      tabInactive: 'text-[#9CA3AF] hover:text-[#FCFCFC]',
      modalBg: 'bg-[#111116] border-white/[0.1] text-[#FCFCFC] shadow-[0_24px_64px_rgba(0,0,0,0.9)]',
      heroCard: 'bg-gradient-to-br from-[#1B1B22] via-[#101015] to-[#07070A] border border-white/[0.12] text-[#FCFCFC] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_20px_48px_rgba(0,0,0,0.8)]',
      goldenProfileBanner: 'bg-gradient-to-br from-[#18140C] via-[#0E0C08] to-[#070605] border border-[#EAB308]/30 text-[#FFFDF7] shadow-[inset_0_1px_0_rgba(245,196,81,0.22),0_18px_44px_rgba(0,0,0,0.72)]',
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
      goldenProfileBanner: 'bg-gradient-to-br from-[#1A150D] via-[#100D08] to-[#080706] border border-amber-400/30 text-white shadow-[inset_0_1px_0_rgba(245,196,81,0.22),0_18px_42px_rgba(0,0,0,0.68)]',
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
    goldenProfileBanner: 'bg-gradient-to-br from-[#1C160D] via-[#110E09] to-[#080706] border border-amber-400/35 text-white shadow-[inset_0_1px_0_rgba(245,196,81,0.25),0_18px_40px_rgba(15,12,6,0.45)]',
  };
};

