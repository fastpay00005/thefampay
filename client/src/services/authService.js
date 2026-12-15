/**
 * The FamPay Authentication Service
 * Communicates with backend endpoints (/api/auth) for Brevo OTP & Account Management
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL 
  ? `${import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')}/api/auth` 
  : (import.meta.env.PROD ? 'https://thefampay.onrender.com/api/auth' : '/api/auth');

async function safeFetchJson(url, options = {}) {
  try {
    const res = await fetch(url, options);
    const text = await res.text();
    try {
      const data = JSON.parse(text);
      return data;
    } catch {
      return {
        success: false,
        message: text || `Server error (${res.status})`
      };
    }
  } catch (err) {
    console.error('[Network Error]:', err);
    return {
      success: false,
      message: 'Cannot connect to backend server. Make sure server is running.'
    };
  }
}

export const authService = {
  // Validate Referral Code
  async validateReferralCode(code) {
    const clean = String(code || '').trim();
    if (!clean) return { success: true, valid: false };
    return await safeFetchJson(`${API_BASE}/validate-referral/${encodeURIComponent(clean)}`);
  },

  // Send 6-digit Email OTP via Brevo
  async sendOtp(email, fullName = '', type = 'REGISTRATION') {
    const data = await safeFetchJson(`${API_BASE}/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, fullName, type }),
    });
    if (data?.success && data.otpToken) {
      localStorage.setItem('fampay_otp_token', data.otpToken);
      sessionStorage.setItem('fampay_otp_token', data.otpToken);
    }
    return data;
  },

  // Verify OTP
  async verifyOtp(email, otp) {
    const otpToken =
      localStorage.getItem('fampay_otp_token') ||
      sessionStorage.getItem('fampay_otp_token') ||
      undefined;
    return await safeFetchJson(`${API_BASE}/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, otpToken }),
    });
  },

  // Complete Registration
  async register(payload) {
    const otpToken =
      localStorage.getItem('fampay_otp_token') ||
      sessionStorage.getItem('fampay_otp_token') ||
      undefined;
    const data = await safeFetchJson(`${API_BASE}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, otpToken }),
    });
    if (data.success && data.token) {
      localStorage.removeItem('fampay_otp_token');
      sessionStorage.removeItem('fampay_otp_token');
      localStorage.removeItem('pending_registration');
      sessionStorage.removeItem('pending_registration');
      localStorage.setItem('fampay_token', data.token);
      localStorage.setItem('fampay_user', JSON.stringify(data.user));
    }
    return data;
  },

  // Real Login (supports optional 2FA Authenticator code for Admin)
  async login(identifier, password, twoFactorCode = '') {
    const data = await safeFetchJson(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password, twoFactorCode: twoFactorCode || undefined }),
    });
    if (data.success && data.token) {
      localStorage.setItem('fampay_token', data.token);
      localStorage.setItem('fampay_user', JSON.stringify(data.user));
    }
    return data;
  },

  async adminForgotPasswordSendOtp(email) {
    return await safeFetchJson(`${API_BASE}/admin-forgot-password/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
  },

  async adminForgotPasswordReset({ email, otp, newPassword, twoFactorCode }) {
    return await safeFetchJson(`${API_BASE}/admin-forgot-password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, newPassword, twoFactorCode }),
    });
  },

  // Reset Password with Verified OTP
  async resetPassword(email, otp, newPassword) {
    return await safeFetchJson(`${API_BASE}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, newPassword }),
    });
  },

  // Sync Google OAuth User with FamPay Backend
  async googleSync(payload) {
    const data = await safeFetchJson(`${API_BASE}/google-sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (data.success && data.token) {
      localStorage.setItem('fampay_token', data.token);
      localStorage.setItem('fampay_user', JSON.stringify(data.user));
    }
    return data;
  },

  // Sign Out
  logout() {
    localStorage.removeItem('fampay_token');
    localStorage.removeItem('fampay_user');
  },

  getStoredUser() {
    try {
      const raw = localStorage.getItem('fampay_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  getStoredToken() {
    return localStorage.getItem('fampay_token');
  },

  isAuthenticated() {
    return !!localStorage.getItem('fampay_token');
  }
};
