// API Service connecting The FamPay React Frontend to Node/Express & Supabase
const BASE_URL = import.meta.env.VITE_API_BASE_URL 
  ? `${import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')}/api` 
  : (import.meta.env.PROD ? 'https://thefampay.onrender.com/api' : '/api');

async function safeFetchJson(url, options = {}) {
  try {
    const isAdminPush = String(url).includes('/api/push/') && typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
    const isAdminUrl = String(url).includes('/api/admin/') || String(url).includes('/admin/') || isAdminPush;
    const adminToken = localStorage.getItem('fampay_admin_token') || '';
    const userToken = localStorage.getItem('fampay_token') || '';

    const headers = {
      ...(options.headers || {}),
      ...(adminToken ? { 'X-Admin-Token': adminToken } : {}),
      ...(isAdminUrl
        ? (adminToken ? { 'Authorization': `Bearer ${adminToken}` } : {})
        : (userToken ? { 'Authorization': `Bearer ${userToken}` } : {}))
    };

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;

    let res;
    try {
      res = await fetch(url, {
        ...options,
        headers,
        signal: options.signal || controller?.signal,
      });
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
    const text = await res.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { success: false, message: text || `Server error (${res.status})` };
    }

    if (
      isAdminUrl &&
      (res.status === 401 ||
        (res.status === 403 && /Invalid or expired administrative security credentials/i.test(parsed?.message || '')))
    ) {
      localStorage.removeItem('fampay_admin_token');
      localStorage.removeItem('fampay_admin_user');
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') {
        window.location.replace('/admin/login');
      }
    }

    return parsed;
  } catch (err) {
    console.error('[Network Error]:', err);
    return { success: false, message: 'Server communication error. Check connection.' };
  }
}

export const apiService = {
  // File Upload to Supabase Storage
  async uploadFile(file) {
    const formData = new FormData();
    formData.append('file', file);
    return await safeFetchJson(`${BASE_URL}/upload`, {
      method: 'POST',
      body: formData,
    });
  },

  async uploadProofFile(file) {
    return await this.uploadFile(file);
  },

  // User Profile & Settings
  async getUserProfile(userId) {
    return await safeFetchJson(`${BASE_URL}/user/profile/${userId}`);
  },

  async getUserReferrals(userId) {
    return await safeFetchJson(`${BASE_URL}/user/referrals/${userId}`);
  },

  async updateUserProfile(userId, data) {
    return await safeFetchJson(`${BASE_URL}/user/update-profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, ...data }),
    });
  },

  async changePassword(userId, currentPassword, newPassword) {
    return await safeFetchJson(`${BASE_URL}/user/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, currentPassword, newPassword }),
    });
  },

  async changePin(userId, currentPin, newPin) {
    return await safeFetchJson(`${BASE_URL}/user/change-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, currentPin, newPin }),
    });
  },

  async revokeSessions(userId) {
    return await safeFetchJson(`${BASE_URL}/user/revoke-sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
  },

  async getSettings() {
    return await safeFetchJson(`${BASE_URL}/settings`);
  },

  async getChannels() {
    return await safeFetchJson(`${BASE_URL}/user/channels`);
  },

  async getTasks() {
    return await safeFetchJson(`${BASE_URL}/user/tasks`);
  },

  async getUserTransactions(userId) {
    return await safeFetchJson(`${BASE_URL}/user/transactions/${userId}`);
  },

  async getUserNotifications(userId) {
    return await safeFetchJson(`${BASE_URL}/user/notifications/${userId}`);
  },

  async markNotificationAsRead(notifId, userId) {
    return await safeFetchJson(`${BASE_URL}/user/notifications/${notifId}/read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
  },

  async markAllNotificationsAsRead(userId) {
    return await safeFetchJson(`${BASE_URL}/user/notifications/mark-all-read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
  },

  // PIN Verification (Max 3 attempts, Sell only)
  async verifyPin(userId, pin) {
    return await safeFetchJson(`${BASE_URL}/user/verify-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, pin }),
    });
  },

  // Trading (Buy / Sell)
  async executeTrade(tradeData) {
    return await safeFetchJson(`${BASE_URL}/user/trade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tradeData),
    });
  },

  // Deposit with UTR and Supabase Screenshot URL
  async submitDeposit(depositData) {
    return await safeFetchJson(`${BASE_URL}/user/deposit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(depositData),
    });
  },

  // Withdrawal
  async submitWithdrawal(withdrawData) {
    return await safeFetchJson(`${BASE_URL}/withdrawals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(withdrawData),
    });
  },

  // PDF §2.9: Bind/Edit Telegram Handle
  async bindTelegramHandle(userId, telegramHandle) {
    return await safeFetchJson(`${BASE_URL}/users/telegram`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, telegramHandle })
    });
  },

  // Lucky Spin
  async getSpinConfig() {
    return await safeFetchJson(`${BASE_URL}/user/spin/config`);
  },

  async buySpins(userId, count = 1) {
    return await safeFetchJson(`${BASE_URL}/user/spin/buy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, count }),
    });
  },

  async executeSpin(userId) {
    return await safeFetchJson(`${BASE_URL}/user/spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
  },

  async getUserSpinHistory(userId) {
    return await safeFetchJson(`${BASE_URL}/user/spin/history/${userId}`);
  },

  // Task Submission
  async submitTaskProof(taskId, userId, proofUrl) {
    return await safeFetchJson(`${BASE_URL}/user/submit-task`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId, userId, proofUrl }),
    });
  },

  async submitUnlockProof({ userId, utr = '', proofUrl }) {
    return await safeFetchJson(`${BASE_URL}/user/unlock-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, utr, proofUrl }),
    });
  },

  // ==========================================
  // ADMIN PANEL CONTROLS (COMPLETE CONTROL)
  // ==========================================
  async adminGetOverview() {
    return await safeFetchJson(`${BASE_URL}/admin/overview`);
  },

  async adminGetUsers() {
    return await safeFetchJson(`${BASE_URL}/admin/users`);
  },

  async adminCreateUser(userData) {
    return await safeFetchJson(`${BASE_URL}/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
  },

  async adminToggleFundLock(userId, isLocked, unlockRequirement = undefined) {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/fund-lock`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        isLocked,
        ...(unlockRequirement !== undefined ? { unlockRequirement } : {}),
      }),
    });
  },

  async adminResetPin(userId, newPin = '') {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/reset-pin`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPin }),
    });
  },

  async adminResetCancelLimit(userId) {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/reset-cancel-limit`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
    });
  },

  async adminToggleSell(userId, sellAllowed) {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/sell-toggle`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sellAllowed }),
    });
  },

  async adminToggleDeposit(userId, depositAllowed) {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/deposit-toggle`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ depositAllowed }),
    });
  },

  async adminToggleAccountPause(userId, accountPaused) {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/account-pause`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountPaused }),
    });
  },

  async adminAdjustBalance(userId, balances) {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/balance`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(balances),
    });
  },

  async adminFundAdjust(userId, payload) {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/fund-adjust`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  async adminUpdateUserStatus(userId, status) {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
  },

  async adminGetTransactions() {
    return await safeFetchJson(`${BASE_URL}/admin/transactions`);
  },

  async adminUpdateTransactionStatus(txId, status, adminNotes = '') {
    return await safeFetchJson(`${BASE_URL}/admin/transactions/${txId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, adminNotes }),
    });
  },

  async adminGetChannels() {
    return await safeFetchJson(`${BASE_URL}/admin/channels`);
  },

  async adminAddChannel(channelData) {
    return await safeFetchJson(`${BASE_URL}/admin/channels`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(channelData),
    });
  },

  async adminUpdateChannel(channelId, channelData) {
    return await safeFetchJson(`${BASE_URL}/admin/channels/${channelId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(channelData),
    });
  },

  async adminDeleteChannel(channelId) {
    return await safeFetchJson(`${BASE_URL}/admin/channels/${channelId}`, {
      method: 'DELETE',
    });
  },

  async adminGetTasks() {
    return await safeFetchJson(`${BASE_URL}/admin/tasks`);
  },

  async adminAddTask(taskData) {
    return await safeFetchJson(`${BASE_URL}/admin/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(taskData),
    });
  },

  async adminUpdateTask(taskId, taskData) {
    return await safeFetchJson(`${BASE_URL}/admin/tasks/${taskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(taskData),
    });
  },

  async adminDeleteTask(taskId) {
    return await safeFetchJson(`${BASE_URL}/admin/tasks/${taskId}`, {
      method: 'DELETE',
    });
  },

  async adminUpdateSubmissionStatus(subId, status) {
    return await safeFetchJson(`${BASE_URL}/admin/submissions/${subId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
  },

  async adminGetSettings() {
    return await safeFetchJson(`${BASE_URL}/admin/settings`);
  },

  async adminUpdateSettings(settingsData) {
    return await safeFetchJson(`${BASE_URL}/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settingsData),
    });
  },

  async adminGetAccount() {
    return await safeFetchJson(`${BASE_URL}/admin/account`);
  },

  async adminUpdateAccount(accountData) {
    return await safeFetchJson(`${BASE_URL}/admin/account`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(accountData),
    });
  },

  async adminGetSubAdmins() {
    return await safeFetchJson(`${BASE_URL}/admin/sub-admins`);
  },

  async adminCreateSubAdmin(data) {
    return await safeFetchJson(`${BASE_URL}/admin/sub-admins`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async adminUpdateSubAdmin(id, data) {
    return await safeFetchJson(`${BASE_URL}/admin/sub-admins/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async adminResetSubAdminPassword(id, newPassword) {
    return await safeFetchJson(`${BASE_URL}/admin/sub-admins/${id}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword }),
    });
  },

  async adminDeleteSubAdmin(id) {
    return await safeFetchJson(`${BASE_URL}/admin/sub-admins/${id}`, {
      method: 'DELETE',
    });
  },

  async adminGetSellUsers() {
    return await safeFetchJson(`${BASE_URL}/admin/sell/users`);
  },

  async adminDisableUserSell(id) {
    return await safeFetchJson(`${BASE_URL}/admin/sell/users/${id}/disable`, { method: 'POST' });
  },

  async adminAllowUserSell(id) {
    return await safeFetchJson(`${BASE_URL}/admin/sell/users/${id}/allow`, { method: 'POST' });
  },

  async adminSendReward(data) {
    return await safeFetchJson(`${BASE_URL}/admin/rewards`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async adminGetRewardsHistory() {
    return await safeFetchJson(`${BASE_URL}/admin/rewards/history`);
  },

  async adminGetDailyRewards() {
    return await safeFetchJson(`${BASE_URL}/admin/daily-rewards`);
  },

  async adminUpdateDailyRewards(config) {
    return await safeFetchJson(`${BASE_URL}/admin/daily-rewards`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
  },

  async updateSettings(settingsData) {
    return this.adminUpdateSettings(settingsData);
  },

  async adminBroadcast(broadcastData) {
    return await safeFetchJson(`${BASE_URL}/admin/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(broadcastData),
    });
  },

  async adminGetBroadcastHistory() {
    return await safeFetchJson(`${BASE_URL}/admin/broadcast-history`);
  },

  async adminDeleteBroadcast(id) {
    return await safeFetchJson(`${BASE_URL}/admin/broadcast/${id}`, {
      method: 'DELETE',
    });
  },

  // ==========================================
  // TOOL TAB: UPI & PROVIDER ACCOUNTS
  // ==========================================
  async getToolAccounts(userId) {
    return await safeFetchJson(`${BASE_URL}/tool/accounts?userId=${userId}`);
  },

  async addToolAccount(data) {
    return await safeFetchJson(`${BASE_URL}/tool/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async verifyToolCode(accountId, code, userId) {
    return await safeFetchJson(`${BASE_URL}/tool/verify-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, code, userId }),
    });
  },

  async relinkToolAccount(accountId, userId) {
    return await safeFetchJson(`${BASE_URL}/tool/relink`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, userId }),
    });
  },

  async setPrimaryToolAccount(accountId, userId) {
    return await safeFetchJson(`${BASE_URL}/tool/set-primary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, userId }),
    });
  },

  async deleteToolAccount(accountId) {
    return await safeFetchJson(`${BASE_URL}/tool/accounts/${accountId}`, {
      method: 'DELETE',
    });
  },

  async initiateToolAppAuth(data) {
    return await safeFetchJson(`${BASE_URL}/tool/app-auth/initiate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async getToolAppAuthStatus(sessionId) {
    return await safeFetchJson(`${BASE_URL}/tool/app-auth/status/${encodeURIComponent(sessionId)}`);
  },

  async completeSandboxToolAppAuth(data) {
    return await safeFetchJson(`${BASE_URL}/tool/app-auth/sandbox-complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  // ==========================================
  // TOKEN / CASH OUT SELL REQUESTS
  // ==========================================
  async getAutoSellStatus(userId) {
    return await safeFetchJson(`${BASE_URL}/token/auto-sell?userId=${encodeURIComponent(userId)}`);
  },

  async toggleAutoSell(userId, enabled) {
    return await safeFetchJson(`${BASE_URL}/token/auto-sell`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, enabled }),
    });
  },

  async getMySellRequests(userId) {
    return await safeFetchJson(`${BASE_URL}/token/my-sell-requests?userId=${userId}`);
  },

  async submitSellRequest(data) {
    return await safeFetchJson(`${BASE_URL}/token/sell-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  // ==========================================
  // DEPOSIT PACKAGES & RESERVATIONS
  // ==========================================
  async getDepositPackages() {
    return await safeFetchJson(`${BASE_URL}/deposit/packages`);
  },

  async getActiveDepositOrder(userId) {
    return await safeFetchJson(`${BASE_URL}/deposit/active-order?userId=${userId}`);
  },

  async reserveDepositOrder(data) {
    return await safeFetchJson(`${BASE_URL}/deposit/reserve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async submitDepositOrderProof(formData) {
    return await safeFetchJson(`${BASE_URL}/deposit/submit-order`, {
      method: 'POST',
      body: formData,
    });
  },

  async cancelDepositOrder(data) {
    return await safeFetchJson(`${BASE_URL}/deposit/cancel-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async adminGetDepositPackages() {
    return await safeFetchJson(`${BASE_URL}/admin/deposit-packages`);
  },

  async adminCreateDepositPackage(data) {
    return await safeFetchJson(`${BASE_URL}/admin/deposit-packages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async adminUpdateDepositPackage(id, data) {
    return await safeFetchJson(`${BASE_URL}/admin/deposit-packages/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async adminBulkUpdateExtraReward(extraReward, rail = 'INR', packageIds = []) {
    return await safeFetchJson(`${BASE_URL}/admin/deposit-packages/bulk-extra-reward`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        extraReward: Number(extraReward || 0),
        rail,
        packageIds: Array.isArray(packageIds) ? packageIds : [],
      }),
    });
  },

  async adminDeleteDepositPackage(id) {
    return await safeFetchJson(`${BASE_URL}/admin/deposit-packages/${id}`, {
      method: 'DELETE',
    });
  },

  async adminUpdateDepositConfig(config) {
    return await safeFetchJson(`${BASE_URL}/admin/deposit-config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
  },

  async adminGetNotifications() {
    return await safeFetchJson(`${BASE_URL}/admin/notifications`);
  },

  async adminMarkNotificationRead(id) {
    return await safeFetchJson(`${BASE_URL}/admin/notifications/${id}/read`, {
      method: 'POST',
    });
  },

  async adminMarkAllNotificationsRead() {
    return await safeFetchJson(`${BASE_URL}/admin/notifications/mark-all-read`, {
      method: 'POST',
    });
  },

  async adminDeleteNotification(id) {
    return await safeFetchJson(`${BASE_URL}/admin/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async adminClearNotifications(mode = 'read') {
    return await safeFetchJson(`${BASE_URL}/admin/notifications?mode=${encodeURIComponent(mode)}`, {
      method: 'DELETE',
    });
  },

  async adminDeleteDeposit(txId) {
    return await safeFetchJson(`${BASE_URL}/admin/deposits/${txId}`, {
      method: 'DELETE',
    });
  },

  async adminGet2faStatus() {
    return await safeFetchJson(`${BASE_URL}/admin/2fa/status`);
  },

  async adminSetup2fa() {
    return await safeFetchJson(`${BASE_URL}/admin/2fa/setup`, {
      method: 'POST',
    });
  },

  async adminVerify2faSetup(code) {
    return await safeFetchJson(`${BASE_URL}/admin/2fa/verify-setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
  },

  async adminToggle2fa(enabled, code = '') {
    return await safeFetchJson(`${BASE_URL}/admin/2fa/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled, code }),
    });
  },

  async adminGetSessions() {
    return await safeFetchJson(`${BASE_URL}/admin/sessions`);
  },

  async adminLogoutAllSessions() {
    return await safeFetchJson(`${BASE_URL}/admin/sessions/logout-all`, {
      method: 'POST',
    });
  },

  async adminRevokeSession(jti) {
    return await safeFetchJson(`${BASE_URL}/admin/sessions/${encodeURIComponent(jti)}`, {
      method: 'DELETE',
    });
  },

  // Partner Tools (Dynamic Provider List + PNG Logo)
  async getPartnerTools() {
    return await safeFetchJson(`${BASE_URL}/partner-tools`);
  },

  async adminAddPartnerTool(formData) {
    return await safeFetchJson(`${BASE_URL}/admin/partner-tools`, {
      method: 'POST',
      body: formData,
    });
  },

  async adminUpdatePartnerTool(toolId, formData) {
    return await safeFetchJson(`${BASE_URL}/admin/partner-tools/${toolId}`, {
      method: 'PUT',
      body: formData,
    });
  },

  async adminDeletePartnerTool(toolId) {
    return await safeFetchJson(`${BASE_URL}/admin/partner-tools/${toolId}`, {
      method: 'DELETE',
    });
  },

  async adminPendingHold(userId, action, amount, reason = 'Admin Pending Hold') {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/pending-hold`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, amount, reason }),
    });
  },

  async adminGetUserTeam(userId) {
    return await safeFetchJson(`${BASE_URL}/admin/users/${userId}/team`);
  },

  // ==========================================
  // BANNERS & ANNOUNCEMENTS
  // ==========================================
  async getActiveBanners() {
    return await safeFetchJson(`${BASE_URL}/banners/active`);
  },

  async getMaintenanceStatus() {
    return await safeFetchJson(`${BASE_URL}/maintenance/status`);
  },

  // ==========================================
  // ADMIN QUEUES & MANAGEMENT
  // ==========================================
  async adminGetUpiAccounts() {
    return await safeFetchJson(`${BASE_URL}/admin/upi-accounts`);
  },

  async adminActionUpiAccount(id, action, adminNotes = '', verificationCode = '') {
    return await safeFetchJson(`${BASE_URL}/admin/upi-accounts/${id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, adminNotes, verificationCode }),
    });
  },

  async adminRelinkAllUpiAccounts() {
    return await safeFetchJson(`${BASE_URL}/admin/upi-accounts/relink-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
  },

  async adminGetSellRequests() {
    return await safeFetchJson(`${BASE_URL}/admin/sell-requests`);
  },

  async adminActionSellRequest(id, action, payoutUtr = '', adminNotes = '') {
    return await safeFetchJson(`${BASE_URL}/admin/sell-requests/${id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payoutUtr, adminNotes }),
    });
  },

  async adminGetBanners() {
    return await safeFetchJson(`${BASE_URL}/admin/banners`);
  },

  async adminAddBanner(formData) {
    return await safeFetchJson(`${BASE_URL}/admin/banners`, {
      method: 'POST',
      body: formData,
    });
  },

  async adminUpdateBanner(id, data) {
    return await safeFetchJson(`${BASE_URL}/admin/banners/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async adminDeleteBanner(id) {
    return await safeFetchJson(`${BASE_URL}/admin/banners/${id}`, {
      method: 'DELETE',
    });
  },

  async adminGetMaintenance() {
    return await safeFetchJson(`${BASE_URL}/admin/maintenance`);
  },

  async adminUpdateMaintenance(data) {
    return await safeFetchJson(`${BASE_URL}/admin/maintenance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  // Admin: Lucky Spin Controls
  async adminGetSpinSettings() {
    return await safeFetchJson(`${BASE_URL}/admin/spin/settings`);
  },

  async adminUpdateSpinSettings(settings) {
    return await safeFetchJson(`${BASE_URL}/admin/spin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
  },

  async adminGetSpinStats() {
    return await safeFetchJson(`${BASE_URL}/admin/spin/stats`);
  },

  async adminGiftSpins(userId, chances, note) {
    return await safeFetchJson(`${BASE_URL}/admin/spin/gift`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, chances, note }),
    });
  },

  async getVapidPublicKey() {
    return await safeFetchJson(`${BASE_URL}/push/vapid-public-key`);
  },

  async subscribePush(payload) {
    return await safeFetchJson(`${BASE_URL}/push/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  async unsubscribePush(endpoint) {
    return await safeFetchJson(`${BASE_URL}/push/unsubscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    });
  },

  async testPush(payload = {}) {
    return await safeFetchJson(`${BASE_URL}/push/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  async adminGetSecurityLogs() {
    return await safeFetchJson(`${BASE_URL}/admin/security/logs`);
  },

  async adminResolveSuspiciousAlert(alertId) {
    return await safeFetchJson(`${BASE_URL}/admin/security/alerts/${encodeURIComponent(alertId)}/resolve`, {
      method: 'POST',
    });
  },
};
