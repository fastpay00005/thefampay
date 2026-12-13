import React, { useState, useEffect } from 'react';
import { apiService } from '../../services/apiService';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { AdminTabBar } from '../components/AdminTabBar';
import { 
  AlertTriangle, 
  Power, 
  Clock, 
  CheckCircle2, 
  ShieldAlert,
  Save
} from 'lucide-react';

export const AdminMaintenancePage = () => {
  const { isDark } = useAdminTheme();
  const { checkMaintenance } = useApp();
  const [isEnabled, setIsEnabled] = useState(false);
  const [message, setMessage] = useState('');
  const [scheduledEnd, setScheduledEnd] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const fetchMaintenance = async () => {
    try {
      const res = await apiService.adminGetMaintenance();
      if (res.success && res.maintenance) {
        setIsEnabled(Boolean(res.maintenance.isEnabled));
        setMessage(res.maintenance.message || 'System maintenance in progress. Normal operations will resume shortly.');
        setScheduledEnd(res.maintenance.scheduledEnd || '');
      }
    } catch (e) {
      console.error('Fetch maintenance error:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMaintenance();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiService.adminUpdateMaintenance({
        isEnabled,
        message: message.trim(),
        scheduledEnd: scheduledEnd || null
      });

      if (res.success) {
        if (checkMaintenance) await checkMaintenance();
        setToastMessage(`Maintenance Mode ${isEnabled ? 'ACTIVATED' : 'DEACTIVATED'} successfully!`);
        setTimeout(() => setToastMessage(''), 3000);
      } else {
        alert(res.message || 'Failed to update maintenance settings');
      }
    } catch {
      alert('Error saving maintenance settings');
    } finally {
      setSaving(false);
    }
  };

  const handleInstantToggle = async () => {
    const nextState = !isEnabled;
    setIsEnabled(nextState);
    setSaving(true);
    try {
      const res = await apiService.adminUpdateMaintenance({
        isEnabled: nextState,
        message: message.trim() || 'System maintenance in progress. Normal operations will resume shortly.',
        scheduledEnd: scheduledEnd || null
      });
      if (res.success) {
        if (checkMaintenance) await checkMaintenance();
        setToastMessage(`Maintenance Mode ${nextState ? 'ACTIVATED' : 'DEACTIVATED'} live!`);
        setTimeout(() => setToastMessage(''), 3000);
      } else {
        setIsEnabled(!nextState);
        alert(res.message || 'Failed to toggle maintenance mode');
      }
    } catch {
      setIsEnabled(!nextState);
      alert('Network error toggling maintenance mode');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <AdminTabBar group="settings" />

        {/* Toast */}
        {toastMessage && (
          <div className={`p-4 rounded-2xl border font-bold text-sm animate-fade-up ${
            isDark ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-300 text-emerald-800'
          }`}>
            {toastMessage}
          </div>
        )}

        {/* Warning Banner if Enabled */}
        {isEnabled && (
          <div className={`p-4 rounded-2xl border flex items-center gap-3 ${
            isDark ? 'bg-amber-500/20 border-amber-500/50 text-amber-300' : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}>
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div className="text-xs">
              <span className="font-bold block">MAINTENANCE MODE IS CURRENTLY ACTIVE!</span>
              Users visiting the platform will see the maintenance announcement and countdown timer.
            </div>
          </div>
        )}

        {/* Form Card */}
        <div className={`p-5 sm:p-6 rounded-3xl border space-y-6 ${
          isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'
        }`}>
          <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b ${
            isDark ? 'border-slate-800' : 'border-slate-200'
          }`}>
            <div>
              <h2 className="text-base font-black">Maintenance Switch</h2>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Toggle site-wide maintenance barrier</p>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleInstantToggle}
              className={`px-4 py-2 rounded-2xl font-black text-xs flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                isEnabled 
                  ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30' 
                  : isDark ? 'bg-slate-800 text-slate-300 hover:text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              <Power className="w-4 h-4" />
              <span>{isEnabled ? 'ACTIVE (Enabled)' : 'OFF (Normal)'}</span>
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                Announcement Message for Users
              </label>
              <textarea
                rows="3"
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Message displayed on user app..."
                className={`w-full p-3 rounded-xl border text-xs focus:border-purple-500 outline-none leading-relaxed ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                Scheduled End Time (Optional)
              </label>
              <input
                type="datetime-local"
                value={scheduledEnd}
                onChange={(e) => setScheduledEnd(e.target.value)}
                className={`w-full px-4 py-2.5 rounded-xl border text-xs focus:border-purple-500 outline-none ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
              <span className="text-[10px] text-slate-500 mt-1 block">
                If provided, a live countdown timer will be shown to users until this timestamp.
              </span>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-black text-xs shadow-xl shadow-purple-600/30 active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Maintenance Configuration'}
            </button>
          </form>
        </div>

      </div>
  );
};

