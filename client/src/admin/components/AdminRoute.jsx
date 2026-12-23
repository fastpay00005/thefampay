import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { AdminThemeProvider } from '../context/AdminThemeContext';
import { AdminLayout } from '../layouts/AdminLayout';

class AdminErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Unexpected admin panel error' };
  }

  componentDidCatch(error, info) {
    console.error('[AdminPanel ErrorBoundary]:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B1437] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl border border-rose-500/30 bg-[#111C44] p-6 text-center space-y-4 shadow-2xl">
            <h2 className="text-lg font-black text-rose-400">Admin Panel Encountered an Error</h2>
            <p className="text-xs text-slate-300 break-words">{this.state.errorMessage}</p>
            <div className="flex gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  window.location.href = '/admin';
                }}
                className="px-4 py-2.5 rounded-xl bg-amber-500 text-black text-xs font-black"
              >
                Reload Overview
              </button>
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem('fampay_admin_token');
                  localStorage.removeItem('fampay_admin_user');
                  window.location.href = '/admin/login';
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold"
              >
                Re-login
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function decodeTokenPayload(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3 || parts[0] !== 'fp') return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    return JSON.parse(atob(base64 + pad));
  } catch {
    return null;
  }
}

export const AdminRoute = ({ children }) => {
  const adminToken = localStorage.getItem('fampay_admin_token');
  const payload = decodeTokenPayload(adminToken);

  if (
    !payload ||
    !payload.exp ||
    Date.now() > payload.exp ||
    !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(payload.role)
  ) {
    localStorage.removeItem('fampay_admin_token');
    localStorage.removeItem('fampay_admin_user');
    return <Navigate to="/admin/login" replace />;
  }

  try {
    const adminUser = JSON.parse(localStorage.getItem('fampay_admin_user') || '{}');
    if (!['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(adminUser?.role)) {
      localStorage.removeItem('fampay_admin_token');
      localStorage.removeItem('fampay_admin_user');
      return <Navigate to="/admin/login" replace />;
    }
  } catch {
    localStorage.removeItem('fampay_admin_token');
    localStorage.removeItem('fampay_admin_user');
    return <Navigate to="/admin/login" replace />;
  }

  return (
    <AdminErrorBoundary>
      <AdminThemeProvider>
        <AdminLayout>{children || <Outlet />}</AdminLayout>
      </AdminThemeProvider>
    </AdminErrorBoundary>
  );
};
