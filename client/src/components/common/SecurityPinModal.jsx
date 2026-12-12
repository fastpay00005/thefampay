import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { apiService } from '../../services/apiService';
import { Lock, ShieldCheck, AlertTriangle, X } from 'lucide-react';

export const SecurityPinModal = ({ isOpen, onClose }) => {
  const { user, setUser, showToast, isDark, isFamApp, themeTokens } = useApp();
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      showToast('New PIN must be exactly 4 digits!', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      showToast('New PINs do not match!', 'error');
      return;
    }

    setSavingPin(true);
    try {
      const res = await apiService.changePin(user.id, currentPin, newPin);
      if (res?.success) {
        setUser((prev) => ({ ...prev, transactionPin: newPin, pinAttempts: 0 }));
        showToast('4-Digit Security PIN updated successfully!', 'success');
        onClose();
      } else {
        showToast(res?.message || 'Failed to update PIN', 'error');
      }
    } catch {
      showToast('Network error updating PIN. Try again.', 'error');
    } finally {
      setSavingPin(false);
    }
  };

  const inputClass = isFamApp
    ? 'w-full text-center tracking-[0.75em] text-xl font-black rounded-2xl py-2.5 border bg-[#0B0B0F] border-white/[0.12] text-white placeholder-[#52525B] focus:outline-none focus:ring-2 focus:ring-[#FFAD00]'
    : `w-full text-center tracking-[0.75em] text-xl font-black rounded-xl py-2.5 border focus:outline-none focus:ring-2 focus:ring-purple-500 ${themeTokens.subBox}`;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-xs rounded-3xl p-6 shadow-2xl space-y-4 border relative animate-modal-pop ${themeTokens.modalBg}`}
      >
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            isFamApp ? 'bg-white/[0.06] text-zinc-400 hover:text-white' : isDark ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-500 hover:text-slate-800'
          }`}
          aria-label="Close Security PIN modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto border ${
          user?.pinLocked
            ? 'bg-rose-500/15 border-rose-500/30 text-rose-500'
            : isFamApp
            ? 'bg-[#FFAD00]/15 border-[#FFAD00]/30 text-[#FFAD00]'
            : 'bg-purple-500/15 border-purple-500/25 text-purple-600 dark:text-purple-400'
        }`}>
          {user?.pinLocked ? <AlertTriangle className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
        </div>

        <div className="text-center">
          <h3 className="text-base font-black">Security PIN</h3>
          <p className={`text-xs mt-1 ${themeTokens.mutedText}`}>
            {user?.pinLocked
              ? 'Your 4-digit PIN is locked due to failed attempts. Contact Support or Admin to reset it.'
              : 'Set or change your 4-digit transaction Security PIN (default for new accounts: 1234).'}
          </p>
        </div>

        {user?.pinLocked ? (
          <button
            type="button"
            onClick={onClose}
            className={`w-full py-3 rounded-2xl text-xs font-black ${themeTokens.primaryBtn}`}
          >
            Close
          </button>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className={`text-[10px] font-bold block mb-1 ${themeTokens.mutedText}`}>Current 4-Digit PIN</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                placeholder="••••"
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className={inputClass}
              />
            </div>

            <div>
              <label className={`text-[10px] font-bold block mb-1 ${themeTokens.mutedText}`}>New 4-Digit PIN</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                placeholder="••••"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className={inputClass}
              />
            </div>

            <div>
              <label className={`text-[10px] font-bold block mb-1 ${themeTokens.mutedText}`}>Confirm New PIN</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                placeholder="••••"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className={inputClass}
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className={`flex-1 py-2.5 text-xs font-bold ${isFamApp ? 'rounded-full' : 'rounded-xl'} ${themeTokens.secondaryBtn}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPin}
                className={`flex-1 py-2.5 text-xs font-black active:scale-95 transition-all flex items-center justify-center gap-1.5 ${
                  isFamApp ? 'rounded-full' : 'rounded-xl'
                } ${themeTokens.primaryBtn}`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{savingPin ? 'Saving...' : 'Save PIN'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

