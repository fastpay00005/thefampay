import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { AdminThemeProvider } from '../context/AdminThemeContext';
import { AdminLayout } from '../layouts/AdminLayout';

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
    <AdminThemeProvider>
      <AdminLayout>{children || <Outlet />}</AdminLayout>
    </AdminThemeProvider>
  );
};
