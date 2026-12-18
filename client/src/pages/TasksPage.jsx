import React, { useState, useMemo, useEffect } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { ModalPortal } from '../components/common/ModalPortal';
import { useApp } from '../context/AppContext';
import {
  CheckCircle2,
  Clock,
  Upload,
  Image,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Gift,
  X,
  Lock,
  Copy,
  Download,
} from 'lucide-react';
import { apiService } from '../services/apiService';
import { downloadQrImage } from '../utils/downloadQr';

export const TasksPage = () => {
  const { user, tasks, submitTaskProof, supportLinks, showToast, refreshUserData, isDark, isFamApp, themeTokens } = useApp();
  const [selectedTask, setSelectedTask] = useState(null);
  const [fileName, setFileName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [filterTab, setFilterTab] = useState('ALL');
  const [unlockUtr, setUnlockUtr] = useState('');
  const [unlockFile, setUnlockFile] = useState(null);
  const [submittingUnlock, setSubmittingUnlock] = useState(false);

  const cardStyle = themeTokens.card;

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const activeTasks = useMemo(() => tasks.filter((t) => t.status !== 'PAUSED'), [tasks]);

  const stats = useMemo(() => {
    let available = 0;
    let inReview = 0;
    let completed = 0;
    let potentialReward = 0;
    let earnedReward = 0;

    for (const t of activeTasks) {
      const r = Number(t.rewardInr || t.reward || 100);
      if (t.status === 'APPROVED') {
        completed += 1;
        earnedReward += r;
      } else if (t.status === 'SUBMITTED') {
        inReview += 1;
        potentialReward += r;
      } else {
        available += 1;
        potentialReward += r;
      }
    }
    const pct = activeTasks.length > 0 ? Math.round((completed / activeTasks.length) * 100) : 0;
    return { available, inReview, completed, potentialReward, earnedReward, pct };
  }, [activeTasks]);

  const filteredTasks = useMemo(() => {
    if (filterTab === 'AVAILABLE') {
      return activeTasks.filter((t) => t.status === 'AVAILABLE' || t.status === 'ACTIVE');
    }
    if (filterTab === 'SUBMITTED') {
      return activeTasks.filter((t) => t.status === 'SUBMITTED');
    }
    if (filterTab === 'APPROVED') {
      return activeTasks.filter((t) => t.status === 'APPROVED');
    }
    return activeTasks;
  }, [activeTasks, filterTab]);

  const closeModal = () => {
    setSelectedTask(null);
    setFileName('');
    setSelectedFile(null);
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFileName(e.target.files[0].name);
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleProofSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile && !fileName) return;
    setIsSubmitting(true);
    try {
      await submitTaskProof(selectedTask.id, selectedFile || fileName);
      closeModal();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell title="Verification Tasks">
      <div className="px-4 pt-3 pb-24 space-y-4 max-w-lg mx-auto animate-fade-up">

        {/* Hero Card + Live Reward Progress */}
        <div
          className={`rounded-3xl p-5 border relative overflow-hidden ${themeTokens.heroCard}`}
        >
          {isFamApp && (
            <>
              <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#FFAD00]/55 to-transparent pointer-events-none" />
              <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#FFAD00]/10 blur-2xl pointer-events-none" />
            </>
          )}

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span
                className={`text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1 mb-1 ${
                  isFamApp ? 'text-[#FFAD00]' : 'text-purple-200'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Task Rewards &amp; Bonuses</span>
              </span>
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                Verification Task Center
              </h2>
              <p
                className={`text-xs mt-1 leading-relaxed ${
                  isFamApp ? 'text-[#9CA3AF]' : 'text-purple-100/85'
                }`}
              >
                Complete tasks, upload screenshot proof, and earn instant wallet rewards.
              </p>
            </div>
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                isFamApp
                  ? 'bg-[#FFAD00]/15 border-[#FFAD00]/30 text-[#FFAD00]'
                  : 'bg-white/15 border-white/20 text-white'
              }`}
            >
              <ShieldCheck className="w-6 h-6" />
            </div>
          </div>

          {/* Mini Stats Strip */}
          <div className="relative z-10 grid grid-cols-3 gap-2 mt-4">
            <div
              className={`p-2.5 rounded-2xl border text-center ${
                isFamApp ? 'bg-[#0B0B0F]/80 border-white/[0.08]' : 'bg-white/10 border-white/15'
              }`}
            >
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-300 block">
                Pending Pool
              </span>
              <span className={`text-sm font-black mt-0.5 block font-mono ${isFamApp ? 'text-[#FFAD00]' : 'text-amber-300'}`}>
                ₹{stats.potentialReward.toLocaleString('en-IN')}
              </span>
            </div>

            <div
              className={`p-2.5 rounded-2xl border text-center ${
                isFamApp ? 'bg-[#0B0B0F]/80 border-white/[0.08]' : 'bg-white/10 border-white/15'
              }`}
            >
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-300 block">
                Earned
              </span>
              <span className={`text-sm font-black mt-0.5 block font-mono ${isFamApp ? 'text-[#4FD6A8]' : 'text-emerald-300'}`}>
                ₹{stats.earnedReward.toLocaleString('en-IN')}
              </span>
            </div>

            <div
              className={`p-2.5 rounded-2xl border text-center ${
                isFamApp ? 'bg-[#0B0B0F]/80 border-white/[0.08]' : 'bg-white/10 border-white/15'
              }`}
            >
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-300 block">
                Progress
              </span>
              <span className="text-sm font-black mt-0.5 block font-mono text-white">
                {stats.completed}/{activeTasks.length}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          {activeTasks.length > 0 && (
            <div className="relative z-10 mt-3">
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isFamApp ? 'bg-gradient-to-r from-[#FFAD00] to-[#02B377]' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${stats.pct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Optional Fund Unlock Payment Verification Card (Only for Locked Users with QR Requirement) */}
        {user?.fundLocked && user?.unlockRequirement?.enabled && (() => {
          const req = user.unlockRequirement;
          const isUnderReview = req.status === 'UNDER_REVIEW';
          const isRejected = req.status === 'REJECTED';
          const handleUnlockSubmit = async (e) => {
            e.preventDefault();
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
                showToast?.(res.message || 'Unlock proof submitted!', 'success');
                setUnlockUtr('');
                setUnlockFile(null);
                if (refreshUserData) await refreshUserData();
              } else {
                showToast?.(res?.message || 'Failed to submit unlock proof', 'error');
              }
            } finally {
              setSubmittingUnlock(false);
            }
          };

          return (
            <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 relative overflow-hidden shadow-[0_12px_28px_-14px_rgba(244,63,94,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] ${
              isFamApp ? 'bg-[#171216] border-rose-500/40 text-white' : isDark ? 'bg-rose-950/20 border-rose-500/35 text-white' : 'bg-rose-50/70 border-rose-200 text-slate-900'
            }`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-rose-400 block">
                      Fund Unlock Verification Required
                    </span>
                    <h3 className="text-base font-black">
                      Pay ₹{Number(req.amount || 500).toLocaleString('en-IN')} to Unlock Funds
                    </h3>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 ${
                  isUnderReview
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    : isRejected
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                    : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                }`}>
                  {isUnderReview ? 'Under Review' : isRejected ? 'Rejected • Retry' : 'Action Required'}
                </span>
              </div>

              {req.note && (
                <p className={`text-xs leading-relaxed ${isDark || isFamApp ? 'text-slate-300' : 'text-slate-600'}`}>
                  {req.note}
                </p>
              )}

              {!isUnderReview ? (
                <form onSubmit={handleUnlockSubmit} className="space-y-3">
                  {(req.qrUrl || req.upiId) && (
                    <div className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row items-center gap-4 ${
                      isDark || isFamApp ? 'bg-black/35 border-white/10' : 'bg-white border-rose-100'
                    }`}>
                      {req.qrUrl && (
                        <div className="flex flex-col items-center gap-1.5 shrink-0">
                          <img src={req.qrUrl} alt="Unlock Payment QR" className="w-32 h-32 rounded-xl bg-white p-1.5 border border-slate-200" />
                          <button
                            type="button"
                            onClick={() => downloadQrImage(req.qrUrl, `unlock-qr-${req.amount || 500}.png`)}
                            className="text-[10px] font-black text-amber-400 hover:underline inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" /> Save QR
                          </button>
                        </div>
                      )}
                      <div className="flex-1 min-w-0 space-y-2 text-xs w-full">
                        {req.receiverName && (
                          <div>
                            <span className="text-[10px] text-slate-400 block">Receiver Name</span>
                            <span className="font-black">{req.receiverName}</span>
                          </div>
                        )}
                        {req.upiId && (
                          <div>
                            <span className="text-[10px] text-slate-400 block">UPI ID</span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono font-bold text-amber-400 truncate">{req.upiId}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(req.upiId);
                                  showToast?.('UPI ID copied!', 'info');
                                }}
                                className="p-1 rounded-lg bg-amber-500/15 text-amber-400 shrink-0"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                        <div>
                          <span className="text-[10px] text-slate-400 block">Exact Payable Amount</span>
                          <span className="text-sm font-black text-emerald-400">₹{Number(req.amount || 500).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <input
                      type="text"
                      value={unlockUtr}
                      onChange={(e) => setUnlockUtr(e.target.value)}
                      placeholder="UTR / Reference No. (Optional)"
                      className={`w-full px-3 py-2.5 rounded-xl border font-mono font-bold outline-none ${
                        isDark || isFamApp ? 'bg-black/40 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    />
                    <label className={`w-full px-3 py-2.5 rounded-xl border font-bold flex items-center justify-center gap-2 cursor-pointer truncate ${
                      isDark || isFamApp ? 'bg-black/40 border-white/10 text-slate-200 hover:border-amber-400/50' : 'bg-white border-slate-200 text-slate-700'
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
                  </div>

                  <button
                    type="submit"
                    disabled={submittingUnlock}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-black font-black text-xs shadow-md active:scale-95 transition-all disabled:opacity-50"
                  >
                    {submittingUnlock ? 'Submitting Proof...' : 'Submit Unlock Payment Proof'}
                  </button>
                </form>
              ) : (
                <div className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2.5 ${
                  isDark || isFamApp ? 'bg-amber-500/10 border-amber-500/25 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}>
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Your unlock payment proof is under Admin review. Funds will unlock automatically once approved.</span>
                </div>
              )}
            </div>
          );
        })()}

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { key: 'ALL', label: `All (${activeTasks.length})` },
            { key: 'AVAILABLE', label: `Active (${stats.available})` },
            { key: 'SUBMITTED', label: `In Review (${stats.inReview})` },
            { key: 'APPROVED', label: `Verified (${stats.completed})` },
          ].map((tab) => {
            const active = filterTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterTab(tab.key)}
                className={`px-3.5 py-2 rounded-xl border text-[11px] font-black whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                  active
                    ? isFamApp
                      ? 'bg-[#FFAD00]/18 border-[#FFAD00] text-[#FFAD00]'
                      : isDark
                      ? 'bg-purple-500/20 border-purple-500 text-purple-300'
                      : 'bg-purple-50 border-purple-500 text-purple-700'
                    : isFamApp
                    ? 'bg-[#111116] border-white/[0.08] text-[#9CA3AF] hover:text-white'
                    : isDark
                    ? 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Task List */}
        <div className="space-y-3">
          {filteredTasks.length === 0 ? (
            <div className={`p-8 text-center rounded-3xl border text-xs ${cardStyle}`}>
              <ShieldCheck className={`w-9 h-9 mx-auto mb-2 opacity-60 ${isFamApp ? 'text-[#FFAD00]' : 'text-purple-500'}`} />
              <p className="font-black text-sm">No tasks in this view</p>
              <p className={`text-[11px] mt-1 ${themeTokens.mutedText}`}>
                Check back soon for new reward tasks!
              </p>
            </div>
          ) : (
            filteredTasks.map((task, idx) => {
              const rewardAmount = Number(task.rewardInr || task.reward || 100);
              const isAvailable = task.status === 'AVAILABLE' || task.status === 'ACTIVE';
              const isSubmitted = task.status === 'SUBMITTED';
              const isApproved = task.status === 'APPROVED';
              const taskUrl = task.actionUrl || supportLinks.telegramChannel || 'https://t.me/thefampaychannel';

              return (
                <div
                  key={task.id}
                  className={`rounded-3xl p-4 sm:p-5 border space-y-3 transition-all ${cardStyle} ${
                    isApproved
                      ? isFamApp
                        ? 'border-[#02B377]/35'
                        : 'border-emerald-500/35'
                      : ''
                  }`}
                >
                  <div className="flex justify-between items-start gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 border font-black text-xs ${
                          isApproved
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                            : isFamApp
                            ? 'bg-[#FFAD00]/12 border-[#FFAD00]/30 text-[#FFAD00]'
                            : 'bg-purple-500/15 border-purple-500/30 text-purple-400'
                        }`}
                      >
                        {isApproved ? <CheckCircle2 className="w-4 h-4" /> : <Gift className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          <span
                            className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                              isFamApp
                                ? 'bg-[#FFAD00]/12 border-[#FFAD00]/30 text-[#FFAD00]'
                                : 'bg-purple-500/10 border-purple-500/20 text-purple-400'
                            }`}
                          >
                            +₹{rewardAmount.toLocaleString('en-IN')} Reward
                          </span>
                          <span className={`text-[10px] font-bold ${themeTokens.mutedText}`}>
                            Task #{idx + 1}
                          </span>
                        </div>
                        <h3 className={`text-sm font-black leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          {task.title}
                        </h3>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-black px-2.5 py-1 rounded-full shrink-0 border ${
                        isSubmitted
                          ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                          : isApproved
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : isFamApp
                          ? 'bg-[#02B377]/15 text-[#4FD6A8] border-[#02B377]/30'
                          : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                      }`}
                    >
                      {isSubmitted ? 'In Review' : isApproved ? 'Verified' : 'Active'}
                    </span>
                  </div>

                  <p className={`text-xs font-medium leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {task.description}
                  </p>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={taskUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`flex-1 py-2.5 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border ${
                        isFamApp
                          ? 'bg-[#16161C] border-white/10 hover:border-white/20 text-white'
                          : isDark
                          ? 'bg-slate-900 border-slate-700 hover:bg-slate-800 text-slate-200'
                          : 'bg-slate-100 border-slate-200 hover:bg-slate-200 text-slate-800'
                      }`}
                    >
                      <span className="truncate">{task.buttonText || 'Open Task Link'}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>

                    {isAvailable && (
                      <button
                        type="button"
                        onClick={() => setSelectedTask(task)}
                        className={`flex-1 py-2.5 px-3 text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                          isFamApp
                            ? 'rounded-full bg-[#FFAD00] hover:bg-[#fbbf24] text-black shadow-[0_6px_18px_rgba(255,173,0,0.22)]'
                            : 'rounded-2xl bg-[#6D28D9] hover:bg-purple-700 text-white shadow-md'
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        <span>Upload Proof</span>
                      </button>
                    )}

                    {isSubmitted && (
                      <div className="flex-1 py-2.5 px-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[11px] font-black flex items-center justify-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>In Review</span>
                      </div>
                    )}

                    {isApproved && (
                      <div className="flex-1 py-2.5 px-3 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 text-[11px] font-black flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Credited</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Upload Screenshot Proof Modal */}
      {selectedTask && (
        <ModalPortal>
          <div
            onClick={closeModal}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in overflow-y-auto"
          >
            <form
              onSubmit={handleProofSubmit}
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto my-auto rounded-3xl p-5 shadow-2xl space-y-4 border animate-modal-pop ${cardStyle}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${
                      isFamApp
                        ? 'bg-[#FFAD00]/15 border-[#FFAD00]/30 text-[#FFAD00]'
                        : 'bg-purple-500/20 border-purple-500/30 text-purple-400'
                    }`}
                  >
                    <Image className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className={`text-base font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Upload Task Proof
                    </h3>
                    <p className={`text-[11px] truncate max-w-[200px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {selectedTask.title}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div
                className={`border-2 border-dashed rounded-2xl p-4 text-center transition-colors ${
                  isDark
                    ? 'border-slate-700 hover:border-[#FFAD00] bg-slate-900/50'
                    : 'border-slate-300 hover:border-[#6D28D9] bg-slate-50'
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  required
                  onChange={handleFileChange}
                  className="hidden"
                  id="task-file-input"
                />
                <label htmlFor="task-file-input" className="cursor-pointer block space-y-2">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Proof preview"
                      className="w-full max-h-40 object-contain rounded-xl mx-auto border border-white/10"
                    />
                  ) : (
                    <Upload className={`w-8 h-8 mx-auto ${isFamApp ? 'text-[#FFAD00]' : 'text-purple-400'}`} />
                  )}
                  <span className={`text-xs font-bold block truncate ${isFamApp ? 'text-[#FFAD00]' : 'text-purple-400'}`}>
                    {fileName || 'Tap to Select Screenshot'}
                  </span>
                  <span className="text-[10px] text-slate-400 block">JPG, PNG, or WebP</span>
                </label>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeModal}
                  className={`flex-1 py-2.5 rounded-xl border text-xs font-bold ${
                    isDark
                      ? 'border-slate-800 text-slate-300 hover:bg-slate-900'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!fileName || isSubmitting}
                  className={`flex-1 py-2.5 text-xs font-black shadow-md disabled:opacity-50 active:scale-95 transition-all ${
                    isFamApp
                      ? 'rounded-full bg-[#FFAD00] hover:bg-[#fbbf24] text-black'
                      : 'rounded-xl bg-[#6D28D9] hover:bg-purple-700 text-white'
                  }`}
                >
                  {isSubmitting ? 'Uploading...' : 'Submit Proof'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </AppShell>
  );
};
