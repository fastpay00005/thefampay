import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { AdminThemeProvider } from '../context/AdminThemeContext';
import { AdminLayout } from '../layouts/AdminLayout';

export const AdminRoute = ({ children }) => {
  const adminToken = localStorage.getItem('fampay_admin_token');

  if (!adminToken || !adminToken.startsWith('fp.')) {
    localStorage.removeItem('fampay_admin_token');
    return <Navigate to="/admin/login" replace />;
  }

  try {
    const adminUser = JSON.parse(localStorage.getItem('fampay_admin_user') || '{}');
    if (!['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(adminUser?.role)) {
      localStorage.removeItem('fampay_admin_token');
      return <Navigate to="/admin/login" replace />;
    }
  } catch {
    localStorage.removeItem('fampay_admin_token');
    return <Navigate to="/admin/login" replace />;
  }

  return (
    <AdminThemeProvider>
      <AdminLayout>{children || <Outlet />}</AdminLayout>
    </AdminThemeProvider>
  );
};
