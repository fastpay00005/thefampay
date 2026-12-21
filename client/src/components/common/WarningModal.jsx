import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { ModalPortal } from './ModalPortal';
import { apiService } from '../../services/apiService';
import { X, ExternalLink, ShieldAlert, Copy, Download, Upload, Clock, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { downloadQrImage } from '../../utils/downloadQr';

export const WarningModal = () => {
  const { warningModal, closeWarningModal, supportLinks, user, showToast, refreshUserData, isDark, isFamApp } = useApp();
  const navigate = useNavigate();
  const [unlockUtr, setUnlockUtr] = useState('');
  const [unlockFile, setUnlockFile] = useState(null);
  const [submittingUnlock, setSubmittingUnlock] = useState(false);

  useEffect(() => {
    if (!warningModal.isOpen) {
      setUnlockUtr('');
      setUnlockFile(null);
      setSubmittingUnlock(false);
    }
  }, [warningModal.isOpen]);

  if (!warningModal.isOpen) return null;

  const unlockReq = user?.unlockRequirement?.enabled ? user.unlockRequirement : null;
  const hasUnlockTask = Boolean(
    user?.fundLocked &&
    unlockReq &&
    (/lock|unlock/i.test(String(warningModal.title || '')) || /lock|suspend|active|unlock/i.test(String(warningModal.message || '')))
  );
  const isUnderReview = unlockReq?.status === 'UNDER_REVIEW';
  const isRejected = unlockReq?.status === 'REJECTED';

  const handleAction = () => {
    closeWarningModal();
    if (hasUnlockTask || (warningModal.actionText && /verification|unlock|proof/i.test(warningModal.actionText))) {
      navigate('/tasks');
    } else {
      window.open(supportLinks.telegramSupport || supportLinks.whatsappSupport || supportLinks.telegramChannel || 'https://t.me/thefampayofficial', '_blank');
    }
  };

  const handleUnlockSubmit = async (e) => {
    e.preventDefault();
    if (!user?.id || submittingUnlock) return;
    if (!unlockFile) {
      showToast?.('Please upload your payment screenshot', 'error');
      return;
    }
    setSubmittingUnlock(true);
    try {
      const upRes = await apiService.uploadProofFile(unlockFile);
      if (!upRes?.success || !upRes.url) {
        showToast?.(upRes?.message || 'Screenshot upload failed', 'error');
        return;
      }
      const res = await apiService.submitUnlockProof({
        userId: user.id,
        utr: unlockUtr.trim(),
        proofUrl: upRes.url,
      });
      if (res?.success) {
        showToast?.(res.message || 'Unlock proof submitted! Under Admin review.', 'success');
        setUnlockUtr('');
        setUnlockFile(null);
        if (refreshUserData) await refreshUserData(user.id);
      } else {
        showToast?.(res?.message || 'Failed to submit unlock proof', 'error');
      }
    } catch {
      showToast?.('Network error submitting unlock proof. Try again.', 'error');
    } finally {
      setSubmittingUnlock(false);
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
              {unlockReq.note && String(unlockReq.note).trim() !== String(warningModal.message || '').trim() && (
                <p className={`text-[10.5px] pt-1 border-t leading-relaxed ${
                  isDark || isFamApp ? 'border-white/10 text-slate-300' : 'border-rose-200/70 text-slate-600'
                }`}>
                  {unlockReq.note}
                </p>
              )}
            </div>

            {isUnderReview ? (
              <div className={`p-3 rounded-xl border text-[11px] flex items-center gap-2 ${
                isDark || isFamApp ? 'bg-amber-500/10 border-amber-500/25 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}>
                <Clock className="w-4 h-4 shrink-0" />
                <span>Your unlock payment proof is under Admin review. Funds will unlock automatically once approved.</span>
              </div>
            ) : (
              <form onSubmit={handleUnlockSubmit} className="space-y-2.5 pt-2 border-t border-white/10">
                {isRejected && (
                  <p className="text-[10.5px] font-bold text-rose-400">
                    Previous proof was rejected. Please upload a valid payment screenshot &amp; UTR.
                  </p>
                )}
                <input
                  type="text"
                  value={unlockUtr}
                  onChange={(e) => setUnlockUtr(e.target.value)}
                  placeholder="UTR / Reference No. (Optional)"
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono font-bold outline-none ${
                    isDark || isFamApp ? 'bg-black/50 border-white/15 text-white placeholder-slate-500' : 'bg-white border-slate-200 text-slate-900'
                  }`}
                />
                <label className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer truncate ${
                  isDark || isFamApp ? 'bg-black/50 border-white/15 text-slate-200 hover:border-amber-400/50' : 'bg-white border-slate-200 text-slate-700'
                }`}>
                  <Upload className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="truncate">{unlockFile ? unlockFile.name : 'Upload Payment Screenshot *'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setUnlockFile(e.target.files?.[0] || null)}
                  />
                </label>
                <button
                  type="submit"
                  disabled={submittingUnlock}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FFAD00] to-[#F97316] hover:brightness-110 text-black font-black text-xs shadow-md active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {submittingUnlock ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Submitting Proof...</span>
                    </>
                  ) : (
                    <span>Submit Unlock Payment Proof</span>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        <div className="mt-4 space-y-2">
          {!hasUnlockTask && (
            <button
              type="button"
              onClick={handleAction}
              className="w-full bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-extrabold py-3.5 rounded-2xl shadow-lg shadow-rose-900/20 active:scale-98 transition-all text-xs flex items-center justify-center gap-1.5"
            >
              <span>{warningModal.actionText || 'Contact Support'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}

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
