import React from 'react';
import { LogOut, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const LogoutModal = ({ isOpen, onClose, onConfirm }) => {
  const { isDark, isFamApp } = useApp();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className={`w-full max-w-xs rounded-3xl p-6 shadow-2xl text-center space-y-4 relative border animate-scale-up ${
        isFamApp
          ? 'bg-[#1F1F21] border-[#303033] text-white'
          : isDark
          ? 'bg-[#0E1528] border-slate-800 text-white'
          : 'bg-white border-purple-100 text-slate-900'
      }`}>
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className={`absolute top-4 right-4 p-1 rounded-full transition-colors ${
            isFamApp ? 'text-[#A6A6A6] hover:text-white hover:bg-[#2A2A2D]' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
          }`}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Premium Logout Icon */}
        <div className={`w-16 h-16 rounded-3xl flex items-center justify-center mx-auto shadow-lg ${
          isFamApp
            ? 'bg-[#F5A623] text-black shadow-[#F5A623]/20'
            : 'bg-gradient-to-tr from-rose-500 to-purple-600 text-white shadow-rose-500/25'
        }`}>
          <LogOut className="w-8 h-8" />
        </div>

        <div>
          <h3 className={`text-lg font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>Confirm Sign Out</h3>
          <p className={`text-xs mt-1 font-medium leading-relaxed ${isFamApp ? 'text-[#CECECE]' : isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Are you sure you want to log out of your <strong className={isFamApp ? 'text-[#F5A623]' : 'text-purple-700 dark:text-purple-400'}>The FamPay</strong> account?
          </p>
        </div>

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 py-3 rounded-2xl border text-xs font-bold active:scale-95 transition-all ${
              isFamApp
                ? 'border-[#303033] bg-[#141416] text-[#CECECE] hover:bg-[#2A2A2D]'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            Cancel
          </button>
          
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 py-3 text-xs font-black shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5 ${
              isFamApp
                ? 'rounded-full bg-[#F5A623] hover:bg-[#FBAF03] text-black shadow-none'
                : 'rounded-2xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white shadow-rose-900/20'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Yes, Logout</span>
          </button>
        </div>

      </div>
    </div>
  );
};
