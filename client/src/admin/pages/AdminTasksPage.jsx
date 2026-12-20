import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { apiService } from '../../services/apiService';
import { ModalPortal } from '../../components/common/ModalPortal';
import {
  ShieldCheck,
  Check,
  Clock,
  Image,
  ExternalLink,
  Plus,
  X,
  FileText,
  Edit3,
  Trash2,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-react';

export const AdminTasksPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast } = useApp();

  const [tasks, setTasks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [activeView, setActiveView] = useState('TASKS'); // 'TASKS' | 'SUBMISSIONS'
  const [subFilter, setSubFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'
  const [selectedProofUrl, setSelectedProofUrl] = useState(null);
  const [loading, setLoading] = useState(true);

  // Create / Edit Task Modal State
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskReward, setTaskReward] = useState('200');
  const [taskUrl, setTaskUrl] = useState('');
  const [taskBtnText, setTaskBtnText] = useState('Open Task Link');
  const [taskStatus, setTaskStatus] = useState('ACTIVE');
  const [savingTask, setSavingTask] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await apiService.adminGetTasks();
      if (res?.success) {
        setTasks(res.tasks || []);
        setSubmissions(res.submissions || []);
      }
    } catch (err) {
      console.warn('Failed to fetch tasks:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingTaskId(null);
    setTaskTitle('');
    setTaskDesc('');
    setTaskReward('200');
    setTaskUrl('');
    setTaskBtnText('Open Task Link');
    setTaskStatus('ACTIVE');
    setShowTaskModal(true);
  };

  const openEditModal = (task) => {
    setEditingTaskId(task.id);
    setTaskTitle(task.title || '');
    setTaskDesc(task.description || '');
    setTaskReward(String(task.rewardInr || task.reward || 200));
    setTaskUrl(task.actionUrl || '');
    setTaskBtnText(task.buttonText || 'Open Task Link');
    setTaskStatus(task.status || 'ACTIVE');
    setShowTaskModal(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskDesc.trim()) {
      showToast('Title and instructions are required', 'error');
      return;
    }

    setSavingTask(true);
    try {
      const payload = {
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        rewardInr: Number(taskReward) || 0,
        actionUrl: taskUrl.trim(),
        buttonText: taskBtnText.trim() || 'Open Task Link',
        status: taskStatus,
      };
      const res = editingTaskId
        ? await apiService.adminUpdateTask(editingTaskId, payload)
        : await apiService.adminAddTask(payload);

      if (res?.success) {
        showToast(editingTaskId ? 'Task updated!' : 'New task published!', 'success');
        setShowTaskModal(false);
        await loadData();
      } else {
        showToast(res?.message || 'Failed to save task', 'error');
      }
    } catch {
      showToast('Failed to save task', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleToggleTaskStatus = async (task) => {
    const nextStatus = task.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    const res = await apiService.adminUpdateTask(task.id, { status: nextStatus });
    if (res?.success) {
      showToast(`Task ${nextStatus === 'ACTIVE' ? 'activated' : 'paused'}!`, 'info');
      await loadData();
    } else {
      showToast(res?.message || 'Failed to update task status', 'error');
    }
  };

  const handleDeleteTask = async (task) => {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;
    const res = await apiService.adminDeleteTask(task.id);
    if (res?.success) {
      showToast('Task deleted!', 'info');
      await loadData();
    } else {
      showToast(res?.message || 'Failed to delete task', 'error');
    }
  };

  const handleApproveSubmission = async (subId) => {
    try {
      const targetSub = submissions.find((s) => s.id === subId);
      const res = await apiService.adminUpdateSubmissionStatus(subId, 'APPROVED');
      if (res?.success) {
        showToast(
          targetSub?.taskId === 'FUND_UNLOCK'
            ? 'Fund unlock proof approved & user funds unlocked!'
            : 'Task proof approved & reward credited to user balance!',
          'success'
        );
        await loadData();
      } else {
        showToast(res?.message || 'Approval failed', 'error');
      }
    } catch {
      showToast('Approval failed', 'error');
    }
  };

  const handleRejectSubmission = async (subId) => {
    try {
      const res = await apiService.adminUpdateSubmissionStatus(subId, 'REJECTED');
      if (res?.success) {
        showToast('Task submission rejected', 'info');
        await loadData();
      } else {
        showToast(res?.message || 'Rejection failed', 'error');
      }
    } catch {
      showToast('Rejection failed', 'error');
    }
  };

  const filteredSubmissions = submissions.filter((s) =>
    subFilter === 'ALL' ? true : s.status === subFilter
  );

  const taskMap = Object.fromEntries(tasks.map((t) => [t.id, t]));

  const cardStyle = isDark
    ? 'bg-[#111C44] border-slate-800 shadow-md text-white'
    : 'bg-white border-slate-200/90 shadow-xs text-slate-800';

  const inputStyle = isDark
    ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 outline-none'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-blue-500 outline-none';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
            <FileText className="w-5 h-5 text-purple-500" />
            <span>Community Tasks &amp; Proof Review</span>
          </h2>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Create, edit, pause or delete promotional tasks &amp; review user screenshot proofs
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
              isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-1.5 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Publish New Task</span>
          </button>
        </div>
      </div>

      {/* Top View Switcher: All Tasks vs Proof Submissions */}
      <div
        className={`inline-flex items-center gap-1.5 p-1.5 rounded-2xl border ${
          isDark ? 'bg-white/[0.03] border-white/10' : 'bg-slate-100/90 border-slate-200/90'
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveView('TASKS')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
            activeView === 'TASKS'
              ? isDark
                ? 'bg-purple-500/20 text-purple-300 border border-purple-400/30 shadow-sm'
                : 'bg-white text-purple-600 border border-purple-200/80 shadow-sm'
              : isDark
              ? 'text-slate-400 hover:text-slate-200 border border-transparent'
              : 'text-slate-600 hover:text-slate-900 border border-transparent'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>All Tasks ({tasks.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('SUBMISSIONS')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
            activeView === 'SUBMISSIONS'
              ? isDark
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30 shadow-sm'
                : 'bg-white text-amber-600 border border-amber-200/80 shadow-sm'
              : isDark
              ? 'text-slate-400 hover:text-slate-200 border border-transparent'
              : 'text-slate-600 hover:text-slate-900 border border-transparent'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Proof Submissions ({submissions.length})</span>
        </button>
      </div>

      {/* Proof Submissions Section */}
      {activeView === 'SUBMISSIONS' && (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            <span>Proof Submissions ({filteredSubmissions.length})</span>
          </h3>

          <div className="flex items-center gap-1.5">
            {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setSubFilter(st)}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black transition-all ${
                  subFilter === st
                    ? 'bg-amber-500 text-slate-950'
                    : isDark
                    ? 'bg-slate-900 text-slate-400 border border-slate-800'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {st} ({st === 'ALL' ? submissions.length : submissions.filter((s) => s.status === st).length})
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className={`p-8 text-center rounded-2xl border text-xs text-slate-400 animate-pulse ${cardStyle}`}>
            Loading tasks &amp; submissions...
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <div className={`p-8 text-center rounded-2xl border text-xs text-slate-400 ${cardStyle}`}>
            No task proof submissions matching this filter.
          </div>
        ) : (
          filteredSubmissions.map((sub) => {
            const linkedTask = taskMap[sub.taskId];
            return (
              <div
                key={sub.id}
                className={`p-4 rounded-2xl border flex flex-col md:flex-row justify-between items-start md:items-center gap-3 transition-all ${cardStyle}`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-sm">{sub.userName || sub.userId}</span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        sub.status === 'APPROVED'
                          ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/30'
                          : sub.status === 'PENDING'
                          ? 'bg-amber-500/10 text-amber-500 border border-amber-500/30'
                          : 'bg-rose-500/10 text-rose-500 border border-rose-500/30'
                      }`}
                    >
                      {sub.status}
                    </span>
                    {sub.taskId === 'FUND_UNLOCK' ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        🔓 FUND UNLOCK PROOF (Auto-Unlocks User)
                      </span>
                    ) : linkedTask && (
                      <span className="text-[10px] font-bold text-purple-400">
                        {linkedTask.title} (+₹{linkedTask.rewardInr || linkedTask.reward || 0})
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono block">
                    Task: {sub.taskId} • {new Date(sub.submittedAt || Date.now()).toLocaleString()}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  {sub.proofUrl && (
                    <button
                      type="button"
                      onClick={() => setSelectedProofUrl(sub.proofUrl)}
                      className={`flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors ${
                        isDark
                          ? 'bg-purple-500/10 border-purple-500/20 text-purple-400 hover:bg-purple-500/20'
                          : 'bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100'
                      }`}
                    >
                      <Image className="w-3.5 h-3.5" />
                      <span>View Screenshot</span>
                    </button>
                  )}

                  {sub.status === 'PENDING' && (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => handleRejectSubmission(sub.id)}
                        className={`flex-1 sm:flex-initial text-xs font-bold px-3 py-1.5 rounded-xl border transition-all flex items-center justify-center gap-1 active:scale-95 ${
                          isDark
                            ? 'bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20'
                            : 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproveSubmission(sub.id)}
                        className="flex-1 sm:flex-initial bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-3.5 py-1.5 rounded-xl flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{sub.taskId === 'FUND_UNLOCK' ? 'Approve & Unlock Funds' : 'Approve & Credit'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      {/* Published Tasks Section (with Edit / Pause / Delete) */}
      {activeView === 'TASKS' && (
      <div className="space-y-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-purple-500 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          <span>All Tasks ({tasks.length})</span>
        </h3>

        <div className="space-y-3">
          {tasks.map((task) => {
            const isPaused = task.status === 'PAUSED';
            return (
              <div key={task.id} className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${cardStyle}`}>
                <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                          isDark
                            ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                            : 'bg-purple-50 text-purple-700 border border-purple-200'
                        }`}
                      >
                        Reward: ₹{task.rewardInr || task.reward || 200}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                          isPaused
                            ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                            : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/30'
                        }`}
                      >
                        {task.status || 'ACTIVE'}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">{task.id}</span>
                    </div>

                    <h3 className="text-sm font-black">{task.title}</h3>
                    <p className={`text-xs max-w-2xl ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {task.description}
                    </p>
                    {task.actionUrl && (
                      <a
                        href={task.actionUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-500 hover:underline pt-0.5"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{task.buttonText || 'Task Link'}: {task.actionUrl}</span>
                      </a>
                    )}
                  </div>

                  {/* Edit / Pause / Delete Controls */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(task)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 transition-all active:scale-95 ${
                        isDark
                          ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5 text-blue-500" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleTaskStatus(task)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 transition-all active:scale-95 ${
                        isPaused
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/20'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-500 hover:bg-amber-500/20'
                      }`}
                    >
                      {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                      <span>{isPaused ? 'Activate' : 'Pause'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task)}
                      className="px-3 py-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-600 hover:text-white text-xs font-bold inline-flex items-center gap-1 transition-all active:scale-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Modal: View Screenshot */}
      {selectedProofUrl && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setSelectedProofUrl(null)}>
            <div
              onClick={(e) => e.stopPropagation()}
              className={`rounded-3xl p-5 max-w-lg w-full space-y-3 border shadow-2xl ${
                isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-black">Submitted Proof</h3>
                <button type="button" onClick={() => setSelectedProofUrl(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="w-full max-h-[70vh] overflow-auto rounded-xl bg-black/50 flex items-center justify-center p-2">
                <img src={selectedProofUrl} alt="Task Proof" className="max-h-[60vh] max-w-full object-contain rounded-lg" />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <a
                  href={selectedProofUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-1.5"
                >
                  <span>Open Full Size</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal: Create / Edit Task */}
      {showTaskModal && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowTaskModal(false)}>
            <form
              onSubmit={handleSaveTask}
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl p-6 shadow-2xl border space-y-4 ${
                isDark ? 'bg-[#0D1527] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex justify-between items-center border-b pb-3 border-slate-200 dark:border-slate-800">
                <h3 className="text-base font-black">
                  {editingTaskId ? 'Edit Verification Task' : 'Publish New Verification Task'}
                </h3>
                <button type="button" onClick={() => setShowTaskModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-bold block mb-1">Task Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Join VIP Telegram Channel"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    className={`w-full rounded-xl px-3 py-2 text-xs border ${inputStyle}`}
                  />
                </div>

                <div>
                  <label className="font-bold block mb-1">Description &amp; Instructions *</label>
                  <textarea
                    required
                    rows={3}
                    placeholder="e.g. Join the channel and upload a screenshot of your joined status."
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    className={`w-full rounded-xl px-3 py-2 text-xs border ${inputStyle}`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold block mb-1">Reward Amount (₹ INR) *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={taskReward}
                      onChange={(e) => setTaskReward(e.target.value)}
                      className={`w-full rounded-xl px-3 py-2 text-xs border font-mono ${inputStyle}`}
                    />
                  </div>
                  <div>
                    <label className="font-bold block mb-1">Status</label>
                    <select
                      value={taskStatus}
                      onChange={(e) => setTaskStatus(e.target.value)}
                      className={`w-full rounded-xl px-3 py-2 text-xs border font-bold ${inputStyle}`}
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="PAUSED">PAUSED</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold block mb-1">Task Action URL (Telegram / WhatsApp / Link)</label>
                  <input
                    type="url"
                    placeholder="https://t.me/yourchannel"
                    value={taskUrl}
                    onChange={(e) => setTaskUrl(e.target.value)}
                    className={`w-full rounded-xl px-3 py-2 text-xs border ${inputStyle}`}
                  />
                </div>

                <div>
                  <label className="font-bold block mb-1">Action Button Text</label>
                  <input
                    type="text"
                    placeholder="Open Task Link"
                    value={taskBtnText}
                    onChange={(e) => setTaskBtnText(e.target.value)}
                    className={`w-full rounded-xl px-3 py-2 text-xs border ${inputStyle}`}
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTaskModal(false)}
                  className={`flex-1 py-2.5 rounded-xl border text-xs font-bold ${
                    isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTask}
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-black hover:bg-blue-700 shadow-md active:scale-95 disabled:opacity-50"
                >
                  {savingTask ? 'Saving...' : editingTaskId ? 'Save Changes' : 'Publish Task'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
