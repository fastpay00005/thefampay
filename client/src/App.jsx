import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

// User Mobile-First App Pages
import { DashboardPage } from './pages/DashboardPage';
import { TokenCashOutPage } from './pages/TokenCashOutPage';
import { WithdrawPage } from './pages/WithdrawPage';
import { ToolPage } from './pages/ToolPage';
import { AssetsPage } from './pages/AssetsPage';
import { DepositPage } from './pages/DepositPage';
import { WalletPage } from './pages/WalletPage';
import { TeamsPage } from './pages/TeamsPage';
import { SettingsPage } from './pages/SettingsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { LuckySpinPage } from './pages/LuckySpinPage';
import { TasksPage } from './pages/TasksPage';
import { HistoryPage } from './pages/HistoryPage';

// Public User Authentication Pages
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { VerifyOtpPage } from './pages/VerifyOtpPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { AuthCallbackPage } from './pages/AuthCallbackPage';

// Standalone Dedicated Admin Portal
import { AdminRoute } from './admin/components/AdminRoute';
import { AdminThemeProvider } from './admin/context/AdminThemeContext';
import { AdminLoginPage } from './admin/pages/AdminLoginPage';
import { AdminOverviewPage } from './admin/pages/AdminOverviewPage';
import { AdminUsersPage } from './admin/pages/AdminUsersPage';
import { AdminDepositsPage } from './admin/pages/AdminDepositsPage';
import { AdminWithdrawalsPage } from './admin/pages/AdminWithdrawalsPage';
import { AdminChannelsPage } from './admin/pages/AdminChannelsPage';
import { AdminTasksPage } from './admin/pages/AdminTasksPage';
import { AdminBroadcastPage } from './admin/pages/AdminBroadcastPage';
import { AdminNotificationsPage } from './admin/pages/AdminNotificationsPage';
import { AdminSettingsPage } from './admin/pages/AdminSettingsPage';
import { AdminUpiReviewPage } from './admin/pages/AdminUpiReviewPage';
import { AdminSellRequestsPage } from './admin/pages/AdminSellRequestsPage';
import { AdminBannersPage } from './admin/pages/AdminBannersPage';
import { AdminMaintenancePage } from './admin/pages/AdminMaintenancePage';
import { AdminSpinPage } from './admin/pages/AdminSpinPage';
import { AdminTransactionsPage } from './admin/pages/AdminTransactionsPage';
import { AdminSellUsersPage } from './admin/pages/AdminSellUsersPage';
import { AdminRewardsPage } from './admin/pages/AdminRewardsPage';
import { AdminSubAdminsPage } from './admin/pages/AdminSubAdminsPage';
import { AdminSecurityPage } from './admin/pages/AdminSecurityPage';

import { ToastNotification } from './components/common/ToastNotification';
import { MaintenanceBarrier } from './components/common/MaintenanceBarrier';
import { ScrollToTop } from './components/common/ScrollToTop';
import { SplashScreen } from './components/common/SplashScreen';
import { PwaInstallBanner } from './components/common/PwaInstallBanner';

class GlobalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Unexpected application error' };
  }
  componentDidCatch(error, info) {
    console.error('[App ErrorBoundary]:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#090D16] text-white flex items-center justify-center p-6">
          <div className="max-w-sm w-full rounded-3xl border border-amber-500/30 bg-[#121826] p-6 text-center space-y-4 shadow-2xl">
            <h2 className="text-base font-black text-amber-400">Something went wrong</h2>
            <p className="text-xs text-slate-300 break-words">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-xl bg-amber-500 text-black text-xs font-black"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ThemeSync = () => {
  const { theme, isDark, isFamApp } = useApp();
  const location = useLocation();

  useEffect(() => {
    const root = document.documentElement;
    const isAdminRoute = location.pathname.startsWith('/admin');
    const metaTheme = document.querySelector('meta[name="theme-color"]');

    if (isAdminRoute) {
      // Keep Admin Portal isolated from User App theme
      root.classList.remove('theme-famapp');
      root.removeAttribute('data-theme');
      if (metaTheme) {
        metaTheme.setAttribute('content', '#0B1437');
      }
      return;
    }

    root.setAttribute('data-theme', theme);
    root.classList.toggle('dark', isDark);
    root.classList.toggle('theme-famapp', isFamApp);
    if (metaTheme) {
      metaTheme.setAttribute('content', isFamApp ? '#080808' : isDark ? '#0B0F19' : '#5B1EB7');
    }
  }, [location.pathname, theme, isDark, isFamApp]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref = (params.get('ref') || params.get('invite') || '').trim();
    if (ref) {
      localStorage.setItem('fampay_pending_ref', ref);
    }
  }, [location.search]);

  return null;
};

export default function App() {
  const [showSplash, setShowSplash] = useState(
    () => typeof window === 'undefined' || !window.location.pathname.startsWith('/admin')
  );

  return (
    <AppProvider>
      {showSplash && <SplashScreen minDisplayTime={1750} onFinished={() => setShowSplash(false)} />}
      <BrowserRouter>
        <ThemeSync />
        <ScrollToTop />
        <ToastNotification />
        <PwaInstallBanner />
        <MaintenanceBarrier>
          <GlobalErrorBoundary>
          <Routes>
            {/* ========================================= */}
            {/* 1. PUBLIC USER AUTHENTICATION             */}
            {/* ========================================= */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-otp" element={<VerifyOtpPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/auth/callback" element={<AuthCallbackPage />} />

            {/* ========================================= */}
            {/* 2. PROTECTED USER MOBILE APP (5 Spec Tabs)*/}
            {/* ========================================= */}
            <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/deposit" element={<ProtectedRoute><DepositPage /></ProtectedRoute>} />
            <Route path="/tool" element={<ProtectedRoute><ToolPage /></ProtectedRoute>} />
            <Route path="/teams" element={<ProtectedRoute><TeamsPage /></ProtectedRoute>} />
            <Route path="/assets" element={<ProtectedRoute><AssetsPage /></ProtectedRoute>} />
            
            {/* Cash Out & Trade */}
            <Route path="/token" element={<ProtectedRoute><TokenCashOutPage /></ProtectedRoute>} />
            <Route path="/trade" element={<ProtectedRoute><TokenCashOutPage /></ProtectedRoute>} />
            <Route path="/withdraw" element={<ProtectedRoute><WithdrawPage /></ProtectedRoute>} />
            
            {/* Wallet, Profile & Utilities */}
            <Route path="/wallet" element={<ProtectedRoute><WalletPage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
            <Route path="/lucky-spin" element={<ProtectedRoute><LuckySpinPage /></ProtectedRoute>} />
            <Route path="/tasks" element={<ProtectedRoute><TasksPage /></ProtectedRoute>} />
            <Route path="/history" element={<ProtectedRoute><HistoryPage mode="all" /></ProtectedRoute>} />
            <Route path="/history/deposits" element={<ProtectedRoute><HistoryPage mode="deposits" /></ProtectedRoute>} />
            <Route path="/history/withdrawals" element={<ProtectedRoute><HistoryPage mode="withdrawals" /></ProtectedRoute>} />
            <Route path="/history/quota" element={<ProtectedRoute><HistoryPage mode="quota" /></ProtectedRoute>} />

            {/* ========================================= */}
            {/* 3. DEDICATED STANDALONE ADMIN PORTAL      */}
            {/* ========================================= */}
            <Route path="/admin/login" element={<AdminThemeProvider><AdminLoginPage /></AdminThemeProvider>} />
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminOverviewPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/deposits" element={<AdminDepositsPage />} />
              <Route path="/admin/withdrawals" element={<AdminWithdrawalsPage />} />
              <Route path="/admin/sell-requests" element={<AdminSellRequestsPage />} />
              <Route path="/admin/upi-review" element={<AdminUpiReviewPage />} />
              <Route path="/admin/channels" element={<AdminChannelsPage />} />
              <Route path="/admin/tasks" element={<AdminTasksPage />} />
              <Route path="/admin/banners" element={<AdminBannersPage />} />
              <Route path="/admin/spin" element={<AdminSpinPage />} />
              <Route path="/admin/maintenance" element={<AdminMaintenancePage />} />
              <Route path="/admin/broadcast" element={<AdminBroadcastPage />} />
              <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
              <Route path="/admin/settings" element={<AdminSettingsPage />} />
              <Route path="/admin/transactions" element={<AdminTransactionsPage />} />
              <Route path="/admin/sell-users" element={<AdminSellUsersPage />} />
              <Route path="/admin/rewards" element={<AdminRewardsPage />} />
              <Route path="/admin/daily-rewards" element={<AdminRewardsPage />} />
              <Route path="/admin/sub-admins" element={<AdminSubAdminsPage />} />
              <Route path="/admin/security" element={<AdminSecurityPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </GlobalErrorBoundary>
        </MaintenanceBarrier>
      </BrowserRouter>
    </AppProvider>
  );
}
