import React from 'react';
import { useApp } from '../../context/AppContext';
import { ModalPortal } from './ModalPortal';
import { AlertTriangle, X, ExternalLink, ShieldAlert, Copy, Download } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { downloadQrImage } from '../../utils/downloadQr';

export const WarningModal = () => {
  const { warningModal, closeWarningModal, supportLinks, user, showToast, isDark, isFamApp } = useApp();
  const navigate = useNavigate();

  if (!warningModal.isOpen) return null;

  const unlockReq = user?.unlockRequirement?.enabled ? user.unlockRequirement : null;
  const hasUnlockTask = Boolean(
    user?.fundLocked &&
    unlockReq &&
    (/lock|unlock/i.test(String(warningModal.title || '')) || /lock/i.test(String(warningModal.message || '')))
  );

  const handleAction = () => {
    closeWarningModal();
    if (hasUnlockTask || (warningModal.actionText && /verification|unlock|proof/i.test(warningModal.actionText))) {
      navigate('/tasks');
    } else {
      window.open(supportLinks.telegramSupport || supportLinks.whatsappSupport || supportLinks.telegramChannel || 'https://t.me/thefampayofficial', '_blank');
    }
  };

  return (
    <ModalPortal>
      <div
        onClick={closeWarningModal}
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`w-full ${hasUnlockTask ? 'max-w-sm' : 'max-w-xs'} max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-6 shadow-2xl border text-center relative animate-modal-pop ${
            isFamApp ? 'bg-[#18181B] border-[#2D2D32] text-white' : isDark ? 'bg-[#0F172A] border-slate-800 text-white' : 'bg-white border-rose-100 text-slate-900'
          }`}
        >
        <button 
          type="button"
          onClick={closeWarningModal}
          className={`absolute right-4 top-4 w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
            isFamApp ? 'bg-[#26262B] text-[#A6A6A6] hover:text-white' : isDark ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-400 hover:text-slate-700'
          }`}
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {/* Clean Warning Icon */}
        <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto mb-4 ${
          isFamApp ? 'bg-rose-500/12 border-rose-500/25 text-rose-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-500'
        }`}>
          <ShieldAlert className="w-7 h-7" />
        </div>

        <h3 className={`text-base font-black tracking-tight leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>
          {warningModal.title || 'Action Restricted'}
        </h3>

        <p className={`text-xs font-medium mt-2 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          {warningModal.message}
        </p>

        {hasUnlockTask && unlockReq && (
          <div className={`mt-4 p-3.5 rounded-2xl border text-left space-y-3 ${
            isFamApp ? 'bg-[#101014] border-white/10' : isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-rose-50/70 border-rose-100'
          }`}>
            {unlockReq.qrUrl && (
              <div className="flex flex-col items-center gap-1.5">
                <img
                  src={unlockReq.qrUrl}
                  alt="Unlock Payment QR"
                  className="w-36 h-36 rounded-xl bg-white p-1.5 border border-slate-200 shadow-sm"
                />
                <button
                  type="button"
                  onClick={() => downloadQrImage(unlockReq.qrUrl, `unlock-qr-${unlockReq.amount || 500}.png`)}
                  className="text-[10.5px] font-black text-amber-400 hover:underline inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Save QR
                </button>
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-slate-400">Unlock Amount</span>
                <span className="font-black text-emerald-400">₹{Number(unlockReq.amount || 500).toLocaleString('en-IN')}</span>
              </div>
              {unlockReq.receiverName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] text-slate-400">Receiver Name</span>
                  <span className="font-black truncate">{unlockReq.receiverName}</span>
                </div>
              )}
              {unlockReq.upiId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] text-slate-400 shrink-0">UPI ID</span>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono font-bold text-amber-400 truncate">{unlockReq.upiId}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(unlockReq.upiId);
                        showToast?.('UPI ID copied!', 'info');
                      }}
                      className="p-1 rounded-lg bg-amber-500/15 text-amber-400 shrink-0"
                      aria-label="Copy UPI ID"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}
              {unlockReq.note && (
                <p className={`text-[10.5px] pt-1 border-t leading-relaxed ${
                  isDark || isFamApp ? 'border-white/10 text-slate-300' : 'border-rose-200/70 text-slate-600'
                }`}>
                  {unlockReq.note}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={handleAction}
            className="w-full bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-extrabold py-3.5 rounded-2xl shadow-lg shadow-rose-900/20 active:scale-98 transition-all text-xs flex items-center justify-center gap-1.5"
          >
            <span>
              {hasUnlockTask
                ? `Pay & Verify to Unlock (₹${Number(user?.unlockRequirement?.amount || 500).toLocaleString('en-IN')})`
                : (warningModal.actionText || 'Contact Support')}
            </span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={closeWarningModal}
            className="w-full py-2.5 text-xs font-bold text-slate-400 hover:text-slate-300 transition-colors"
          >
            Close Window
          </button>
        </div>
      </div>
      </div>
    </ModalPortal>
  );
};
