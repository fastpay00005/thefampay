import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { apiService } from '../../services/apiService';
import { ModalPortal } from './ModalPortal';
import { Lock, ShieldCheck, AlertTriangle, X } from 'lucide-react';

export const SecurityPinModal = ({ isOpen, onClose, onSuccess }) => {
  const { user, setUser, showToast, refreshUserData, isDark, isFamApp, themeTokens } = useApp();
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const isSetupMode = !user?.hasPin;

  useEffect(() => {
    if (isOpen) {
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !onClose) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user?.id) {
      showToast('Please sign in again to manage Security PIN.', 'error');
      return;
    }
    if (!isSetupMode && !/^\d{4}$/.test(currentPin)) {
      showToast('Enter your current 4-digit PIN!', 'error');
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      showToast('Security PIN must be exactly 4 digits!', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      showToast('Both PIN fields must match!', 'error');
      return;
    }

    setSavingPin(true);
    try {
      const res = await apiService.changePin(user.id, isSetupMode ? '' : currentPin, newPin);
      if (res?.success) {
        setUser((prev) => ({
          ...prev,
          ...(res.user || {}),
          hasPin: true,
          pinConfigured: true,
          pinLocked: false,
          pinAttempts: 0,
        }));
        if (refreshUserData) {
          refreshUserData(user.id).catch(() => {});
        }
        showToast(
          isSetupMode ? '4-Digit Security PIN set up successfully!' : '4-Digit Security PIN updated successfully!',
          'success'
        );
        if (onSuccess) onSuccess();
        else onClose();
      } else {
        showToast(res?.message || 'Failed to save Security PIN', 'error');
      }
    } catch {
      showToast('Network error saving PIN. Try again.', 'error');
    } finally {
      setSavingPin(false);
    }
  };

  const inputClass = isFamApp
    ? 'w-full text-center tracking-[0.75em] text-xl font-black rounded-2xl py-2.5 border bg-[#0B0B0F] border-white/[0.12] text-white placeholder-[#52525B] focus:outline-none focus:ring-2 focus:ring-[#FFAD00]'
    : `w-full text-center tracking-[0.75em] text-xl font-black rounded-xl py-2.5 border focus:outline-none focus:ring-2 focus:ring-purple-500 ${themeTokens.subBox}`;

  return (
    <ModalPortal>
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`w-full max-w-xs max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-5 shadow-2xl space-y-4 border relative animate-modal-pop ${themeTokens.modalBg}`}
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

        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center mx-auto border ${
          user?.pinLocked
            ? 'bg-rose-500/15 border-rose-500/30 text-rose-500'
            : isFamApp
            ? 'bg-[#FFAD00]/15 border-[#FFAD00]/30 text-[#FFAD00]'
            : 'bg-purple-500/15 border-purple-500/25 text-purple-600 dark:text-purple-400'
        }`}>
          {user?.pinLocked ? <AlertTriangle className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
        </div>

        <div className="text-center">
          <h3 className="text-base font-black">
            {user?.pinLocked ? 'Security PIN Locked' : isSetupMode ? 'Set Up Security PIN' : 'Change Security PIN'}
          </h3>
          <p className={`text-xs mt-1 leading-snug ${themeTokens.mutedText}`}>
            {user?.pinLocked
              ? 'Your 4-digit PIN is locked due to failed attempts. Contact Support or Admin to reset it.'
              : isSetupMode
              ? 'Create your own 4-digit Security PIN to authorize withdrawals & payouts.'
              : 'Enter your current 4-digit PIN and choose your new Security PIN.'}
          </p>
        </div>

        {user?.pinLocked ? (
          <button
            type="button"
            onClick={onClose}
            className={`w-full py-2.5 rounded-2xl text-xs font-black ${themeTokens.primaryBtn}`}
          >
            Close
          </button>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {!isSetupMode && (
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
            )}

            <div>
              <label className={`text-[10px] font-bold block mb-1 ${themeTokens.mutedText}`}>
                {isSetupMode ? 'Choose 4-Digit PIN' : 'New 4-Digit PIN'}
              </label>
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
              <label className={`text-[10px] font-bold block mb-1 ${themeTokens.mutedText}`}>Confirm 4-Digit PIN</label>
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

            <div className="flex gap-2 pt-1.5">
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
                <span>{savingPin ? 'Saving...' : isSetupMode ? 'Set PIN' : 'Save PIN'}</span>
              </button>
            </div>
          </form>
        )}
        </div>
      </div>
    </ModalPortal>
  );
};
