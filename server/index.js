import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import crypto from 'crypto';
import {
  supabase,
  initStorage,
  checkSqlTables,
  uploadProofToSupabase,
  getAllUsers,
  findUserByEmailOrMobile,
  findUserById,
  createNewUser,
  updateUserRecord,
  getAllTransactions,
  addTransaction,
  updateTransactionStatus,
  resolvePendingHoldTransactions,
  getAllPaymentChannels,
  addPaymentChannel,
  updatePaymentChannel,
  deletePaymentChannel,
  getAllTasks,
  addTask,
  updateTask,
  deleteTask,
  getAllTaskSubmissions,
  submitTaskProof,
  updateTaskSubmissionStatus,
  getAppSettings,
  updateAppSetting,
  getAllNotifications,
  addNotification,
  deleteNotification,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  getUserReadNotificationIds,
  getAllUpiAccounts,
  getUserUpiAccounts,
  addUpiAccount,
  updateUpiAccountStatus,
  verifyUpiAccountCode,
  deleteUpiAccount,
  setPrimaryUpiAccount,
  touchUserToolsActivity,
  relinkAllApprovedUpiAccounts,
  getUpiAuthSession,
  getLatestUserUpiAuthSession,
  createUpiAuthSession,
  updateUpiAuthSession,
  upsertVerifiedAppAuthAccount,
  getAllSellRequests,
  getUserSellRequests,
  createSellRequest,
  updateSellRequestStatus,
  DEPOSIT_PACKAGES,
  getDepositConfig,
  updateDepositConfig,
  getUserDailyCancelInfo,
  resetUserDailyCancelLimit,
  cancelDepositOrder,
  addPartnerTool,
  updatePartnerTool,
  deletePartnerTool,
  getDepositPackages,
  saveDepositPackages,
  createDepositPackage,
  updateDepositPackage,
  deleteDepositPackage,
  getAdminNotifications,
  addAdminNotification,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  deleteAdminNotification,
  clearAdminNotifications,
  deleteDepositRecord,
  getAllDepositOrders,
  getActiveDepositOrder,
  reserveDepositOrder,
  submitDepositOrderProof,
  checkDuplicateUtr,
  getAllBanners,
  getActiveBanners,
  addBanner,
  updateBanner,
  deleteBanner,
  getMaintenanceSettings,
  updateMaintenanceSettings,
  addSpinRecord,
  getSpinHistory,
  getSpinStats,
  getVapidPublicKey,
  savePushSubscription,
  removePushSubscription,
  dispatchWebPushToRole,
  getSuspiciousAlerts,
  recordSuspiciousAlert,
  resolveSuspiciousAlert,
  getAdminActivityLogs,
  recordAdminActivity,
  getLoginHistory,
  recordLoginHistory
} from './supabaseDb.js';
import {
  getUpiAuthProviderConfig,
  signSessionToken,
  verifySessionToken,
  signWebhookPayload,
  verifyWebhookSignature,
  initiateProviderUpiAuth,
  fetchProviderUpiAuthStatus
} from './upiAuthProvider.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-token', 'X-Admin-Token', 'x-webhook-signature', 'x-razorpay-signature', 'x-fampay-signature']
}));
app.use(express.json({
  limit: '2mb',
  verify: (req, res, buf) => {
    req.rawBody = buf.toString('utf8');
  }
}));

// ========================================================
// SECURITY HEADERS, RATE LIMITING, PASSWORD & HMAC TOKEN ENGINE
// ========================================================
const TOKEN_SECRET = process.env.JWT_SECRET || process.env.ADMIN_SECRET_TOKEN || 'FAMPAY_HMAC_SECRET_PROD_2026';
const ADMIN_SECRET = process.env.ADMIN_SECRET_TOKEN || 'FAMPAY_SECURE_ADMIN_TOKEN_PROD_2026';

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

const rateLimitStore = new Map();
function createRateLimiter(windowMs, maxRequests, label) {
  return (req, res, next) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || 'local';
    const key = `${label}:${ip}`;
    const now = Date.now();
    const record = rateLimitStore.get(key);
    if (!record || now > record.resetAt) {
      rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (record.count >= maxRequests) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please wait a few minutes before trying again.'
      });
    }
    record.count += 1;
    return next();
  };
}

const authRateLimiter = createRateLimiter(15 * 60 * 1000, 30, 'auth');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, stored) {
  if (!stored || !password) return false;
  if (String(stored).startsWith('scrypt$')) {
    const parts = String(stored).split('$');
    if (parts.length !== 3) return false;
    const [, salt, originalHex] = parts;
    const derived = crypto.scryptSync(String(password), salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  }
  // Backward-compatible check for legacy plaintext rows
  return String(stored) === String(password);
}

function signOtpToken(email, otp, expiresAt, type = 'REGISTRATION') {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const payload = Buffer.from(
    JSON.stringify({ e: cleanEmail, o: String(otp).trim(), x: Number(expiresAt), t: type })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyOtpChallenge({ email, otp, otpToken }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanOtp = String(otp || '').trim();
  if (!cleanEmail || !cleanOtp) return { ok: false, reason: 'Email and OTP are required' };

  if (otpToken && typeof otpToken === 'string' && otpToken.includes('.')) {
    try {
      const [payload, sig] = otpToken.split('.');
      const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
      if (sig === expectedSig) {
        const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (parsed.e === cleanEmail) {
          if (Date.now() > Number(parsed.x || 0)) {
            return { ok: false, reason: 'OTP has expired. Please request a new code.' };
          }
          if (String(parsed.o) !== cleanOtp) {
            return { ok: false, reason: 'Incorrect 6-digit verification code.' };
          }
          return { ok: true };
        }
      }
    } catch {
      // fall through to otpStore check
    }
  }

  const stored = otpStore.get(cleanEmail);
  if (!stored) {
    return { ok: false, reason: 'No OTP requested for this email or it has expired' };
  }
  if (Date.now() > stored.expiresAt) {
    otpStore.delete(cleanEmail);
    return { ok: false, reason: 'OTP has expired. Please request a new code.' };
  }
  if (stored.otp !== cleanOtp) {
    return { ok: false, reason: 'Incorrect 6-digit verification code.' };
  }
  return { ok: true };
}

function getClientIp(req) {
  const fwd = req?.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req?.headers?.['x-real-ip'] || req?.socket?.remoteAddress || req?.ip || 'Unknown';
}

function parseDeviceName(ua = '') {
  const s = String(ua);
  const browser = /Edg\//i.test(s) ? 'Edge'
    : /OPR\//i.test(s) ? 'Opera'
    : /Chrome\//i.test(s) ? 'Chrome'
    : /Safari\//i.test(s) && !/Chrome/i.test(s) ? 'Safari'
    : /Firefox\//i.test(s) ? 'Firefox'
    : 'Browser';
  const os = /Android/i.test(s) ? 'Android'
    : /iPhone|iPad|iPod/i.test(s) ? 'iOS'
    : /Windows/i.test(s) ? 'Windows'
    : /Mac OS X/i.test(s) ? 'macOS'
    : /Linux/i.test(s) ? 'Linux'
    : 'Device';
  return `${browser} on ${os}`;
}

async function recordAdminSession(user, token, req) {
  try {
    if (!user || !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(user.role)) return;
    const payload = verifyAuthToken(token);
    if (!payload?.jti) return;
    const settings = await getAppSettings();
    const store = settings?.admin_sessions || { sessions: [], revokedBefore: 0, revokedJtis: [] };
    const ua = req?.headers?.['user-agent'] || 'Unknown';
    const nowIso = new Date().toISOString();
    const nextSessions = [
      {
        jti: payload.jti,
        userId: user.id,
        email: user.email || '',
        role: user.role,
        ip: getClientIp(req),
        device: parseDeviceName(ua),
        userAgent: ua.slice(0, 180),
        createdAt: nowIso,
        lastActiveAt: nowIso
      },
      ...(Array.isArray(store.sessions) ? store.sessions : []).filter(s => s && s.jti !== payload.jti)
    ].slice(0, 25);
    await updateAppSetting('admin_sessions', { ...store, sessions: nextSessions });
  } catch (err) {
    console.warn('[AdminSession Record]:', err.message);
  }
}

function issueAuthToken(user) {
  const payload = {
    sub: user.id,
    uid: user.uid,
    role: user.role || 'USER',
    jti: crypto.randomBytes(12).toString('hex'),
    iat: Date.now(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `fp.${encoded}.${sig}`;
}

function verifyAuthToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'fp') return null;
  const [, encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload?.sub || !payload?.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function hasConfiguredPin(user) {
  if (!user) return false;
  const rawPin = String(user.transactionPin || user.securityPin || '').trim();
  return user.pinConfigured === true && /^\d{4}$/.test(rawPin);
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password, transactionPin, securityPin, ...safe } = user;
  const configured = hasConfiguredPin(user);
  return {
    ...safe,
    hasPin: configured,
    pinConfigured: configured,
    autoSellEnabled: Boolean(user.autoSellEnabled),
    autoSellUpdatedAt: user.autoSellUpdatedAt || null
  };
}

async function requireUserAuth(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const adminHeader = req.headers['x-admin-token'] || '';
  const rawToken = authHeader.replace(/^Bearer\s+/i, '').trim() || adminHeader.trim();

  if (!rawToken) {
    return res.status(401).json({ success: false, message: 'Authentication required. Please sign in again.' });
  }

  if (rawToken === ADMIN_SECRET) {
    req.authUser = { id: 'USR-ADMIN', uid: 'FP-ADMIN', role: 'ADMIN' };
    return next();
  }

  const payload = verifyAuthToken(rawToken);
  if (!payload) {
    return res.status(401).json({ success: false, message: 'Session expired or invalid. Please sign in again.' });
  }

  const user = await findUserById(payload.sub);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Account not found. Please sign in again.' });
  }
  if (user.status === 'blocked' && user.role !== 'ADMIN') {
    return res.status(403).json({ success: false, message: 'This account has been suspended by system security.' });
  }

  req.authUser = user;
  return next();
}

function assertSelfOrAdmin(req, res, targetUserId) {
  if (!req.authUser) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return false;
  }
  if (req.authUser.role === 'ADMIN') return true;
  if (
    targetUserId &&
    (String(req.authUser.id) === String(targetUserId) || String(req.authUser.uid) === String(targetUserId))
  ) {
    return true;
  }
  res.status(403).json({ success: false, message: 'Forbidden: You cannot access or modify another user account.' });
  return false;
}

// Check SQL schema first so sqlTablesAvailable is resolved before Storage fallback
const dbReadyPromise = checkSqlTables().then(() => initStorage());

app.use(async (req, res, next) => {
  if (req.path !== '/api/health') {
    await dbReadyPromise.catch(() => {});
  }
  next();
});

// Multer memory storage for direct streaming to Supabase Storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// OTP Store: email -> { otp, expiresAt, type }
const otpStore = new Map();

// ========================================================
// RFC 6238 TOTP (2FA Authenticator) Engine — Pure Node Crypto
// ========================================================
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(byteLength = 20) {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32ToBuffer(base32) {
  const clean = String(base32 || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotpAtCounter(secret, counter) {
  const key = base32ToBuffer(secret);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

function verifyTotpCode(secret, code, window = 1) {
  const cleanCode = String(code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode) || !secret) return false;
  const currentCounter = Math.floor(Date.now() / 1000 / 30);
  for (let w = -window; w <= window; w++) {
    if (generateTotpAtCounter(secret, currentCounter + w) === cleanCode) {
      return true;
    }
  }
  return false;
}

// Helper: Send OTP Email via Google Apps Script Webhook
async function sendBrevoEmail({ toEmail, toName, subject, otp, type }) {
  const senderName = process.env.SENDER_NAME || 'The FamPay';

  const isForgot = type === 'FORGOT_PASSWORD';
  const is2FA = type === 'TWO_FACTOR';
  const emailTitle = isForgot ? 'Password Reset' : is2FA ? 'Sign-In Verification' : 'Email Verification';
  const emailDesc = isForgot 
    ? 'Use the 6-digit code below to reset your password:'
    : is2FA 
    ? 'Use the 6-digit code below to confirm your sign-in:'
    : 'Use the 6-digit code below to verify your email and complete registration:';
  const defaultSubject = isForgot
    ? `${otp} — ${senderName} Password Reset Code`
    : is2FA
    ? `${otp} — ${senderName} Sign-In Code`
    : `${otp} — ${senderName} Verification Code`;

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${emailTitle}</title>
</head>
<body style="margin:0;padding:28px 16px;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:460px;margin:0 auto;background-color:#FFFFFF;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
    <tr>
      <td style="padding:22px 28px 16px 28px;border-bottom:1px solid #F1F5F9;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td>
              <span style="font-size:19px;font-weight:800;color:#1E1B4B;letter-spacing:-0.4px;">${senderName}</span>
              <span style="display:block;font-size:11px;font-weight:600;color:#64748B;margin-top:2px;">${emailTitle}</span>
            </td>
            <td align="right">
              <span style="display:inline-block;background-color:#EEF2FF;color:#4338CA;font-size:10px;font-weight:800;padding:5px 10px;border-radius:999px;letter-spacing:0.5px;">SECURITY CODE</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        <p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#334155;">Hi <strong style="color:#0F172A;">${toName || 'there'}</strong>,</p>
        <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#475569;">${emailDesc}</p>
        <div style="background-color:#F8FAFC;border:1.5px solid #CBD5E1;border-radius:14px;padding:18px 16px;text-align:center;margin:0 0 18px 0;">
          <span style="display:block;font-size:10px;font-weight:800;color:#64748B;text-transform:uppercase;letter-spacing:1.4px;margin-bottom:6px;">One-Time Code</span>
          <div style="font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:900;letter-spacing:8px;color:#4338CA;">${otp}</div>
          <span style="display:block;font-size:11px;color:#64748B;margin-top:6px;">Valid for 10 minutes</span>
        </div>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#64748B;">If you did not request this code, you can ignore this email.</p>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 28px;background-color:#F8FAFC;border-top:1px solid #F1F5F9;text-align:center;">
        <span style="font-size:11px;color:#94A3B8;font-weight:600;">${senderName} Security</span>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textContent = `${senderName} — ${emailTitle}\n\n` +
    `Hi ${toName || 'there'},\n\n` +
    `${emailDesc}\n\n` +
    `    ${otp}\n\n` +
    `This code is valid for 10 minutes.\n` +
    `If you did not request this code, no action is needed.\n\n` +
    `— ${senderName} Team`;

  return dispatchTransactionalEmail({
    toEmail,
    toName,
    subject: subject || defaultSubject,
    htmlContent,
    textContent,
    senderName,
  });
}

const webhookCooldowns = new Map(); // url -> timestamp until skipped

function getConfiguredMailWebhooks() {
  const envKeys = Object.keys(process.env)
    .filter(k => /^MAIL_WEBHOOK_URLS?(?:_\d+)?$/i.test(k))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+$/)?.[0] || '0', 10);
      const nb = parseInt(b.match(/\d+$/)?.[0] || '0', 10);
      return na - nb;
    });

  const combined = envKeys
    .map(k => process.env[k] || '')
    .join(',')
    .split(/[\n,]+/)
    .map(u => u.trim())
    .filter(u => /^https?:\/\//i.test(u));
  return [...new Set(combined)];
}

// Helper: Dispatch Transactional Email (Sequential Multi-Webhook Failover: 1 -> 2 -> 3 -> 4 -> 5)
async function dispatchTransactionalEmail({
  toEmail,
  toName,
  subject,
  htmlContent,
  textContent,
  senderName = process.env.SENDER_NAME || 'The FamPay',
}) {
  const webhookUrls = getConfiguredMailWebhooks();

  if (webhookUrls.length === 0) {
    return { ok: false, transport: 'none', data: { message: 'MAIL_WEBHOOK_URL is not configured on server.' } };
  }

  const now = Date.now();
  const readyUrls = webhookUrls.filter(u => (webhookCooldowns.get(u) || 0) <= now);
  const cooldownUrls = webhookUrls.filter(u => (webhookCooldowns.get(u) || 0) > now);
  const orderedUrls = [...readyUrls, ...cooldownUrls];

  const webhookErrors = [];

  for (let i = 0; i < orderedUrls.length; i++) {
    const hookUrl = orderedUrls[i];
    const slotNum = webhookUrls.indexOf(hookUrl) + 1;
    try {
      const hookRes = await fetch(hookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toEmail,
          toName: toName || 'User',
          subject,
          text: textContent,
          html: htmlContent,
          senderName,
        }),
        signal: AbortSignal.timeout(10000),
      });
      const hookText = await hookRes.text();
      let hookData = {};
      try { hookData = JSON.parse(hookText); } catch {}

      if (hookRes.ok && hookData.ok === true) {
        webhookCooldowns.delete(hookUrl);
        return { ok: true, transport: `webhook#${slotNum}`, data: hookData };
      }

      const rawMsg = String(hookData.error || hookText || '');
      const isQuotaOrAuth = hookRes.status === 401 || hookRes.status === 403 || /too many times|quota|limit|exceeded/i.test(rawMsg);
      webhookCooldowns.set(hookUrl, Date.now() + (isQuotaOrAuth ? 60 * 60 * 1000 : 3 * 60 * 1000));

      const cleanSnippet = hookText.trim().startsWith('<')
        ? `HTTP ${hookRes.status} (Check Apps Script Execute as: Me & Who has access: Anyone)`
        : (hookData.error || hookText.replace(/\s+/g, ' ')).slice(0, 140);
      const errSnippet = `#${slotNum} (${hookRes.status}): ${cleanSnippet}`;
      webhookErrors.push(errSnippet);
      console.error('[MAIL WEBHOOK ERROR]:', errSnippet);
    } catch (err) {
      webhookCooldowns.set(hookUrl, Date.now() + 3 * 60 * 1000);
      const errSnippet = `#${slotNum}: ${err.message}`;
      webhookErrors.push(errSnippet);
      console.error('[MAIL WEBHOOK ERROR]:', errSnippet);
    }
  }

  return {
    ok: false,
    transport: 'webhook',
    data: { message: `All ${webhookUrls.length} mail webhook(s) failed: ${webhookErrors.join(' | ')}` },
    webhookErrors,
  };
}

// Helper: Send Welcome Email (Admin-configurable subject & message)
async function sendBrevoWelcomeEmail({ toEmail, toName, uid }) {
  const senderName = process.env.SENDER_NAME || 'The FamPay';

  const settings = await getAppSettings().catch(() => ({}));
  const welcomeCfg = settings?.welcome_email || {};
  if (welcomeCfg.enabled === false) {
    return { ok: true, skipped: true };
  }

  const displayName = toName || 'there';
  const applyVars = (str) => String(str || '')
    .replace(/\{name\}/gi, displayName)
    .replace(/\{email\}/gi, toEmail || '')
    .replace(/\{app\}/gi, senderName);

  const defaultSubject = `Welcome to ${senderName}`;
  const defaultBody = `Hi {name},\n\nYour ${senderName} account ({email}) is ready.\nYou can sign in anytime to manage your wallet, orders, and payouts.\n\nNeed help? Reach out to official support inside the app.\n\n— ${senderName} Team`;

  const finalSubject = applyVars(welcomeCfg.subject?.trim() || defaultSubject);
  const textContent = applyVars(welcomeCfg.message?.trim() || defaultBody);
  const htmlSafeBody = textContent
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${finalSubject}</title>
</head>
<body style="margin:0;padding:20px 16px;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
  <div style="max-width:440px;margin:0 auto;padding:20px 16px;">
    <p style="margin:0 0 12px 0;font-size:15px;font-weight:700;color:#111827;">${senderName}</p>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#374151;">${htmlSafeBody}</p>
  </div>
</body>
</html>`;

  const result = await dispatchTransactionalEmail({
    toEmail,
    toName,
    subject: finalSubject,
    htmlContent,
    textContent,
    senderName,
  });
  console.log(`[WELCOME EMAIL] To: ${toEmail} | Transport: ${result.transport || 'none'} | Status:`, result.ok ? 'Delivered' : result.data?.message || result.error);
  return result;
}

// Root Welcome / Health Landing Page
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>The FamPay API Server</title>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; background: #060812; color: #fff; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
        .card { background: #0D1322; border: 1px solid #1E293B; border-radius: 28px; padding: 40px; max-width: 440px; width: 90%; text-align: center; box-shadow: 0 25px 60px rgba(0,0,0,0.6); }
        .badge { display: inline-flex; align-items: center; gap: 8px; background: rgba(16, 185, 129, 0.15); color: #34D399; border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 9999px; padding: 6px 14px; font-size: 12px; font-weight: 800; }
        .dot { width: 8px; height: 8px; border-radius: 50%; background: #10B981; }
        h1 { margin: 18px 0 8px; font-size: 24px; font-weight: 900; letter-spacing: -0.5px; }
        p { color: #94A3B8; font-size: 13px; margin: 0 0 24px; }
        .endpoints { background: #070B14; border: 1px solid #172033; border-radius: 16px; padding: 14px; text-align: left; font-family: monospace; font-size: 12px; color: #A78BFA; line-height: 1.8; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="badge"><span class="dot"></span> Online & Operational</div>
        <h1>The FamPay Backend API</h1>
        <p>Production Cloud Microservice running on Render & Supabase</p>
        <div class="endpoints">
          <div>⚡ GET /api/health &rarr; 200 OK</div>
          <div>⚡ GET /api/settings &rarr; Global Config</div>
          <div>⚡ GET /api/user/channels &rarr; Active Gateways</div>
        </div>
      </div>
    </body>
    </html>
  `);
});

const failedLoginTracker = new Map();

function logAdminAction(req, action, targetUserId = '', targetLabel = '', details = '') {
  const admin = req.admin || {};
  recordAdminActivity({
    adminId: admin.id || 'USR-ADMIN',
    adminName: admin.fullName || 'Super Admin',
    adminEmail: admin.email || '',
    adminRole: admin.role || 'ADMIN',
    action,
    targetUserId: String(targetUserId || ''),
    targetLabel: String(targetLabel || ''),
    details: String(details || ''),
    ip: getClientIp(req)
  }).catch(() => {});
}

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'The FamPay', timestamp: new Date().toISOString() });
});

// ========================================================
// 1. AUTHENTICATION & BREVO OTP ENDPOINTS
// ========================================================

// SEND OTP
app.post('/api/auth/send-otp', authRateLimiter, async (req, res) => {
  const { email, fullName, type = 'REGISTRATION' } = req.body;

  if (!email || !email.includes('@')) {
    return res.status(400).json({ success: false, message: 'Valid email address is required' });
  }

  let resolvedName = fullName || '';
  if (type === 'FORGOT_PASSWORD') {
    const existing = await findUserByEmailOrMobile(email);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'No account registered with this email address' });
    }
    resolvedName = existing.fullName || resolvedName;
  } else if (type === 'REGISTRATION') {
    const existing = await findUserByEmailOrMobile(email);
    if (existing) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists. Please sign in.' });
    }
  }

  const cleanEmail = email.trim().toLowerCase();
  const prevOtp = otpStore.get(cleanEmail);
  if (prevOtp && prevOtp.type === type && Date.now() - (prevOtp.sentAt || 0) < 10000) {
    return res.status(429).json({
      success: false,
      message: 'Please wait a few seconds before requesting another OTP.'
    });
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
  const otpToken = signOtpToken(cleanEmail, otp, expiresAt, type);

  otpStore.set(cleanEmail, { otp, expiresAt, type, sentAt: Date.now() });

  const brevoResult = await sendBrevoEmail({
    toEmail: email,
    toName: resolvedName || 'User',
    otp,
    type,
  });

  console.log(`[OTP DISPATCH] Email: ${email} | Code: ${otp} | Transport:`, brevoResult.ok ? brevoResult.transport : 'Error');

  if (brevoResult.ok) {
    return res.json({
      success: true,
      message: `Verification code sent to ${email}`,
      delivered: true,
      transport: brevoResult.transport || 'webhook',
      otpToken,
    });
  } else {
    console.error(`[MAIL WEBHOOK FAILED]: Dispatch rejected for ${email}. Reason:`, brevoResult.data?.message);
    return res.status(400).json({
      success: false,
      message: `Email dispatch error: ${brevoResult.data?.message || 'Check mail webhook settings'}`,
      delivered: false
    });
  }
});

// VERIFY OTP
app.post('/api/auth/verify-otp', authRateLimiter, (req, res) => {
  const { email, otp, otpToken } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ success: false, message: 'Email and OTP are required' });
  }

  const check = verifyOtpChallenge({ email, otp, otpToken });
  if (!check.ok) {
    return res.status(400).json({ success: false, message: check.reason });
  }

  return res.json({ success: true, message: 'OTP successfully verified!' });
});

// Validate Referral Code (real-time check during registration)
app.get('/api/auth/validate-referral/:code', async (req, res) => {
  const cleanCode = String(req.params.code || '').trim().toUpperCase();
  if (!cleanCode || cleanCode.length < 4) {
    return res.json({ success: true, valid: false });
  }
  const allUsersList = await getAllUsers();
  const referrer = allUsersList.find(
    (u) =>
      u.status !== 'blocked' &&
      ((u.referralCode && u.referralCode.toUpperCase() === cleanCode) ||
        (u.uid && u.uid.toUpperCase() === cleanCode))
  );
  if (!referrer) {
    return res.json({ success: true, valid: false });
  }
  const parts = String(referrer.fullName || 'Member').trim().split(/\s+/);
  const maskedName = parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
  return res.json({
    success: true,
    valid: true,
    code: referrer.referralCode || referrer.uid,
    referrerName: maskedName,
  });
});

// REGISTER USER -> SUPABASE
app.post('/api/auth/register', authRateLimiter, async (req, res) => {
  const { fullName, mobile, email, password, referralCode, otp, otpToken } = req.body;

  if (!fullName || !email || !password || !mobile) {
    return res.status(400).json({ success: false, message: 'All required fields must be filled' });
  }
  const cleanMobileDigits = String(mobile || '').replace(/\D/g, '');
  if (!/^\d{10}$/.test(cleanMobileDigits)) {
    return res.status(400).json({ success: false, message: 'Mobile number must be exactly 10 digits' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
  }

  const otpCheck = verifyOtpChallenge({ email, otp, otpToken });
  if (!otpCheck.ok) {
    return res.status(400).json({ success: false, message: otpCheck.reason || 'Invalid or unverified OTP' });
  }

  const cleanRef = typeof referralCode === 'string' ? referralCode.trim().toUpperCase() : '';
  if (cleanRef) {
    const allUsersList = await getAllUsers();
    const referrer = allUsersList.find(
      (u) =>
        u.status !== 'blocked' &&
        ((u.referralCode && u.referralCode.toUpperCase() === cleanRef) ||
          (u.uid && u.uid.toUpperCase() === cleanRef))
    );
    if (!referrer) {
      return res.status(400).json({ success: false, message: 'Invalid referral code. Please check the code or leave it blank.' });
    }
  }

  const existing = await findUserByEmailOrMobile(email);
  if (existing) {
    return res.status(400).json({ success: false, message: 'An account with this email already exists. Please log in.' });
  }

  const newUser = await createNewUser({
    fullName,
    email,
    mobile,
    password: hashPassword(password),
    referralCode,
    inrBalance: 0,
    usdtBalance: 0
  });

  otpStore.delete(email.toLowerCase());

  // Dispatch In-App Welcome Notification only (keep email quota exclusively for OTP)
  await addNotification({
    targetType: 'SPECIFIC',
    targetUserId: newUser.id,
    title: '🎉 Welcome to The FamPay',
    message: 'Welcome to The FamPay! Instant fast token exchange and digital wallet with 24/7 withdrawals.'
  });

  return res.json({
    success: true,
    message: 'Account registered successfully on Supabase!',
    user: sanitizeUser(newUser),
    token: issueAuthToken(newUser),
  });
});

// REAL LOGIN -> SUPABASE
app.post('/api/auth/login', authRateLimiter, async (req, res) => {
  const { identifier, password } = req.body;

  if (!identifier || !password) {
    return res.status(400).json({ success: false, message: 'Please provide identifier and password' });
  }

  const user = await findUserByEmailOrMobile(identifier);

  if (!user || !verifyPassword(password, user.password)) {
    const ip = getClientIp(req);
    const trackKey = `${String(identifier).toLowerCase().trim()}|${ip}`;
    const prevFail = failedLoginTracker.get(trackKey) || { count: 0, start: Date.now() };
    const withinWindow = (Date.now() - prevFail.start) < 15 * 60 * 1000;
    const nextCount = withinWindow ? prevFail.count + 1 : 1;
    failedLoginTracker.set(trackKey, { count: nextCount, start: withinWindow ? prevFail.start : Date.now() });
    recordLoginHistory({
      userId: user?.id || '',
      uid: user?.uid || '',
      fullName: user?.fullName || String(identifier),
      email: user?.email || String(identifier),
      role: user?.role || 'USER',
      method: 'PASSWORD',
      ip,
      userAgent: req.headers['user-agent'] || '',
      status: 'FAILED',
      reason: 'Invalid credentials'
    }).catch(() => {});
    if (nextCount === 4) {
      recordSuspiciousAlert({
        type: 'FAILED_LOGIN_SPIKE',
        severity: 'MEDIUM',
        userId: user?.id || '',
        userUid: user?.uid || '',
        userName: user?.fullName || String(identifier),
        title: 'Multiple Failed Login Attempts',
        details: `${nextCount} failed password attempts for "${identifier}" within 15 minutes.`,
        ip
      }).catch(() => {});
    }
    return res.status(401).json({ success: false, message: 'Invalid email/mobile or password' });
  }

  // Transparently upgrade legacy plaintext passwords to scrypt hashes on login
  if (user.password && !String(user.password).startsWith('scrypt$')) {
    try {
      await updateUserRecord(user.id, { password: hashPassword(password) });
    } catch {}
  }

  if (user.status === 'blocked') {
    return res.status(403).json({ success: false, message: 'This account has been suspended. Please contact customer support.' });
  }

  // Grant 1-time welcome free spin for standard users only
  if (!user.welcomeSpinGranted && !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(user.role)) {
    try {
      const appSettings = await getAppSettings();
      const spinSettings = appSettings?.spin;
      const freeSpins = spinSettings?.enabled !== false ? Number(spinSettings?.welcomeFreeSpins ?? 1) : 0;
      user.spinChances = (user.spinChances || 0) + freeSpins;
      user.welcomeSpinGranted = true;
      await updateUserRecord(user.id, {
        spinChances: user.spinChances,
        welcomeSpinGranted: true
      });
    } catch (e) {
      console.warn('Welcome spin grant error:', e.message);
    }
  }

  // Enforce 2FA for Admin / Sub-Admin accounts when enabled in Admin Settings
  if (['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(user.role)) {
    const settings = await getAppSettings();
    const admin2fa = settings?.admin_2fa;
    if (admin2fa?.enabled && admin2fa?.secret) {
      const code = req.body?.twoFactorCode;
      if (!code) {
        return res.json({
          success: false,
          requires2fa: true,
          message: 'Two-Factor Authentication is active. Enter your 6-digit Authenticator code.'
        });
      }
      if (!verifyTotpCode(admin2fa.secret, code)) {
        return res.status(401).json({
          success: false,
          requires2fa: true,
          message: 'Invalid 2FA Authenticator code. Please check and try again.'
        });
      }
    }
  }

  const token = issueAuthToken(user);
  if (['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(user.role)) {
    await recordAdminSession(user, token, req);
  }
  recordLoginHistory({
    userId: user.id,
    uid: user.uid || user.id,
    fullName: user.fullName || '',
    email: user.email || '',
    role: user.role || 'USER',
    method: ['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(user.role) && req.body?.twoFactorCode ? 'ADMIN_2FA' : 'PASSWORD',
    ip: getClientIp(req),
    userAgent: req.headers['user-agent'] || '',
    status: 'SUCCESS'
  }).catch(() => {});

  return res.json({
    success: true,
    message: 'Signed in successfully!',
    user: sanitizeUser(user),
    token,
  });
});

// ADMIN FORGOT PASSWORD: SEND BREVO OTP
app.post('/api/auth/admin-forgot-password/send-otp', authRateLimiter, async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Admin email is required' });
    }
    const cleanEmail = email.toLowerCase().trim();
    const user = await findUserByEmailOrMobile(cleanEmail);
    if (!user || !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(user.role)) {
      return res.status(404).json({ success: false, message: 'No administrative account found for this email.' });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    otpStore.set(`admin_reset:${cleanEmail}`, { otp, expiresAt: Date.now() + 10 * 60 * 1000 });

    const brevoResult = await sendBrevoEmail({
      toEmail: cleanEmail,
      toName: user.fullName || 'Admin',
      subject: 'The FamPay Admin — Password Reset OTP',
      otp,
      type: 'FORGOT_PASSWORD'
    });

    if (!brevoResult.ok) {
      return res.status(500).json({ success: false, message: brevoResult.data?.message || 'Failed to send reset OTP.' });
    }

    const settings = await getAppSettings();
    return res.json({
      success: true,
      requires2fa: Boolean(settings?.admin_2fa?.enabled && settings?.admin_2fa?.secret),
      message: `6-digit reset OTP sent to ${cleanEmail}!`
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ADMIN FORGOT PASSWORD: VERIFY OTP (+ 2FA IF ENABLED) & RESET PASSWORD
app.post('/api/auth/admin-forgot-password/reset', authRateLimiter, async (req, res) => {
  try {
    const { email, otp, newPassword, twoFactorCode } = req.body || {};
    const cleanEmail = String(email || '').toLowerCase().trim();
    if (!cleanEmail || !otp || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ success: false, message: 'Email, OTP, and new password (min 6 chars) are required.' });
    }

    const stored = otpStore.get(`admin_reset:${cleanEmail}`);
    if (!stored || stored.expiresAt < Date.now() || stored.otp !== String(otp).trim()) {
      return res.status(400).json({ success: false, message: 'Invalid or expired Email OTP.' });
    }

    const user = await findUserByEmailOrMobile(cleanEmail);
    if (!user || !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(user.role)) {
      return res.status(404).json({ success: false, message: 'Admin account not found.' });
    }

    const settings = await getAppSettings();
    const admin2fa = settings?.admin_2fa;
    if (admin2fa?.enabled && admin2fa?.secret) {
      if (!verifyTotpCode(admin2fa.secret, twoFactorCode)) {
        return res.status(401).json({ success: false, message: '2FA Authenticator code is required and must be valid.' });
      }
    }

    otpStore.delete(`admin_reset:${cleanEmail}`);
    await updateUserRecord(user.id, { password: hashPassword(newPassword) });
    return res.json({ success: true, message: 'Admin password reset successfully! You can now sign in.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ADMIN 2FA STATUS, SETUP, VERIFY & TOGGLE
app.get('/api/admin/2fa/status', requireAdminAuth, async (req, res) => {
  const settings = await getAppSettings();
  const cfg = settings?.admin_2fa || {};
  return res.json({
    success: true,
    enabled: Boolean(cfg.enabled && cfg.secret),
    hasSecret: Boolean(cfg.secret),
    updatedAt: cfg.updatedAt || null
  });
});

app.post('/api/admin/2fa/setup', requireAdminAuth, async (req, res) => {
  try {
    const adminUser = await findUserById(req.admin?.id || 'USR-ADMIN');
    const adminEmail = adminUser?.email || 'admin@thefampay.com';
    const secret = generateBase32Secret(20);
    const settings = await getAppSettings();
    const current = settings?.admin_2fa || {};

    await updateAppSetting('admin_2fa', {
      ...current,
      pendingSecret: secret,
      updatedAt: new Date().toISOString()
    });

    const issuer = 'The FamPay Admin';
    const otpauthUrl = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(adminEmail)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(otpauthUrl)}`;

    return res.json({ success: true, secret, otpauthUrl, qrUrl });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/admin/2fa/verify-setup', requireAdminAuth, async (req, res) => {
  try {
    const { code } = req.body || {};
    const settings = await getAppSettings();
    const cfg = settings?.admin_2fa || {};
    if (!cfg.pendingSecret) {
      return res.status(400).json({ success: false, message: 'No pending 2FA setup found. Click Setup 2FA first.' });
    }
    if (!verifyTotpCode(cfg.pendingSecret, code)) {
      return res.status(400).json({ success: false, message: 'Invalid 6-digit code from Authenticator app.' });
    }

    await updateAppSetting('admin_2fa', {
      enabled: true,
      secret: cfg.pendingSecret,
      pendingSecret: null,
      updatedAt: new Date().toISOString()
    });

    return res.json({ success: true, enabled: true, message: '2FA Authenticator enabled successfully!' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/admin/2fa/toggle', requireAdminAuth, async (req, res) => {
  try {
    const { enabled, code } = req.body || {};
    const settings = await getAppSettings();
    const cfg = settings?.admin_2fa || {};

    if (!enabled) {
      if (cfg.secret && !verifyTotpCode(cfg.secret, code)) {
        return res.status(400).json({ success: false, message: 'Enter valid 6-digit 2FA code to disable 2FA.' });
      }
      await updateAppSetting('admin_2fa', {
        ...cfg,
        enabled: false,
        updatedAt: new Date().toISOString()
      });
      return res.json({ success: true, enabled: false, message: '2FA has been disabled.' });
    }

    if (!cfg.secret) {
      return res.status(400).json({ success: false, message: 'Please complete 2FA Authenticator setup first.' });
    }
    await updateAppSetting('admin_2fa', {
      ...cfg,
      enabled: true,
      updatedAt: new Date().toISOString()
    });
    return res.json({ success: true, enabled: true, message: '2FA has been enabled!' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// GOOGLE OAUTH SYNC (SIGN IN & SIGN UP)
app.post('/api/auth/google-sync', async (req, res) => {
  try {
    const { email, fullName, avatar, googleId, referralCode } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Google account email is required' });
    }

    const cleanEmail = email.toLowerCase().trim();
    let user = await findUserByEmailOrMobile(cleanEmail);

    if (user) {
      if (user.status === 'blocked') {
        return res.status(403).json({ success: false, message: 'This account has been suspended. Please contact customer support.' });
      }

      // Update avatar or name if newly provided
      const updates = {};
      if (!user.avatar && avatar) updates.avatar = avatar;
      if ((!user.fullName || user.fullName === 'FamPay User') && fullName) updates.fullName = fullName;
      if (Object.keys(updates).length > 0) {
        await updateUserRecord(user.id, updates);
        Object.assign(user, updates);
      }

      if (!user.welcomeSpinGranted) {
        try {
          const appSettings = await getAppSettings();
          const spinSettings = appSettings?.spin;
          const freeSpins = spinSettings?.enabled !== false ? Number(spinSettings?.welcomeFreeSpins ?? 1) : 0;
          user.spinChances = (user.spinChances || 0) + freeSpins;
          user.welcomeSpinGranted = true;
          await updateUserRecord(user.id, {
            spinChances: user.spinChances,
            welcomeSpinGranted: true
          });
        } catch (e) {
          console.warn('Google auth welcome spin grant error:', e.message);
        }
      }

      return res.json({
        success: true,
        isNewUser: false,
        message: `Welcome back, ${user.fullName || 'User'}!`,
        user: sanitizeUser(user),
        token: issueAuthToken(user)
      });
    }

    // User does not exist -> Create new account with Zero-KYC wallet
    const displayName = fullName && fullName.trim() !== '' ? fullName.trim() : cleanEmail.split('@')[0];
    const newUser = await createNewUser({
      fullName: displayName,
      email: cleanEmail,
      mobile: '',
      password: hashPassword(`google_oauth_${Date.now()}_${Math.random().toString(36).substring(7)}`),
      avatar: avatar || '',
      referralCode: referralCode || null,
      inrBalance: 0,
      usdtBalance: 0
    });

    // Dispatch In-App Welcome Notification only (keep email quota exclusively for OTP)
    await addNotification({
      targetType: 'SPECIFIC',
      targetUserId: newUser.id,
      title: '🎉 Welcome to The FamPay',
      message: 'Welcome to The FamPay! Instant fast token exchange and digital wallet with 24/7 withdrawals.'
    }).catch(err => console.warn('[Google Auth Notification]', err.message));

    return res.json({
      success: true,
      isNewUser: true,
      message: 'Account created and authenticated with Google!',
      user: sanitizeUser(newUser),
      token: issueAuthToken(newUser)
    });
  } catch (err) {
    console.error('[Google Sync Error]:', err);
    return res.status(500).json({ success: false, message: 'Internal server error during Google synchronization' });
  }
});

// RESET PASSWORD WITH OTP
app.post('/api/auth/reset-password', authRateLimiter, async (req, res) => {
  const { email, otp, otpToken, newPassword } = req.body;

  if (!email || !otp || !newPassword) {
    return res.status(400).json({ success: false, message: 'Email, OTP, and new password are required' });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
  }

  const otpCheck = verifyOtpChallenge({ email, otp, otpToken });
  if (!otpCheck.ok) {
    return res.status(400).json({ success: false, message: otpCheck.reason || 'Invalid or expired OTP' });
  }

  const user = await findUserByEmailOrMobile(email);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  await updateUserRecord(user.id, { password: hashPassword(newPassword) });
  otpStore.delete(email.toLowerCase());

  return res.json({
    success: true,
    message: 'Password has been reset successfully! You can now log in.',
  });
});

// ========================================================
// 2. FILE UPLOAD TO SUPABASE STORAGE ('proofs' bucket)
// ========================================================
app.post('/api/upload', requireUserAuth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const { publicUrl, path } = await uploadProofToSupabase(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype
    );

    return res.json({
      success: true,
      message: 'Screenshot uploaded directly to Supabase Storage!',
      url: publicUrl,
      path
    });
  } catch (err) {
    console.error('File upload error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ========================================================
// 3. USER APP FINANCIAL & TRADING API
// ========================================================

// Get User Profile
app.get('/api/user/profile/:id', requireUserAuth, async (req, res) => {
  if (!assertSelfOrAdmin(req, res, req.params.id)) return;
  const user = await findUserById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  return res.json({ success: true, user: sanitizeUser(user) });
});

// Get User Referral Downline & Multi-Tier Stats (Privacy-safe & Live Admin Rates)
app.get('/api/user/referrals/:userId', requireUserAuth, async (req, res) => {
  if (!assertSelfOrAdmin(req, res, req.params.userId)) return;
  const user = await findUserById(req.params.userId);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  const [allUsersList, allOrders, allTxs, appSettings] = await Promise.all([
    getAllUsers(),
    getAllDepositOrders(),
    getAllTransactions(),
    getAppSettings()
  ]);
  const myCode = (user.referralCode || user.uid || '').toUpperCase();
  const myCodes = new Set([user.referralCode, user.uid].filter(Boolean).map(c => String(c).toUpperCase()));
  const l1Rate = Number(appSettings?.referral?.l1Percent ?? 30);
  const l2Rate = Number(appSettings?.referral?.l2Percent ?? 10);
  const l3Rate = Number(appSettings?.referral?.l3Percent ?? 5);

  // 1. Level 1 (Direct Downline)
  const l1Users = allUsersList.filter(u => u.id !== user.id && u.referredBy && myCodes.has(u.referredBy.toUpperCase()));
  const l1Codes = new Set(l1Users.flatMap(u => [u.referralCode, u.uid].filter(Boolean).map(c => String(c).toUpperCase())));

  // 2. Level 2 (Indirect Downline)
  const l2Users = allUsersList.filter(u => u.id !== user.id && u.referredBy && l1Codes.has(u.referredBy.toUpperCase()));
  const l2Codes = new Set(l2Users.flatMap(u => [u.referralCode, u.uid].filter(Boolean).map(c => String(c).toUpperCase())));

  // 3. Level 3 (Network Downline)
  const l3Users = allUsersList.filter(u => u.id !== user.id && u.referredBy && l2Codes.has(u.referredBy.toUpperCase()));

  const maskPhone = (phone) => {
    if (!phone || phone.length < 6) return '••••••';
    return `${phone.slice(0, 2)}****${phone.slice(-3)}`;
  };

  const formatMember = (m, level, rate) => {
    const memberApprovedOrders = (allOrders || []).filter(o => (o.userId === m.id || o.userId === m.uid) && o.status === 'APPROVED');
    let totalDeposited = memberApprovedOrders.reduce((sum, o) => sum + Number(o.inrAmount || o.packageAmount || 0), 0);
    if (memberApprovedOrders.length === 0) {
      const memberCompletedDeposits = (allTxs || []).filter(
        t => (t.userId === m.id || t.userId === m.uid) && t.type === 'DEPOSIT' && t.currency === 'INR' && t.status === 'COMPLETED'
      );
      totalDeposited = memberCompletedDeposits.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    }
    const commissionEarned = Number(((totalDeposited * rate) / 100).toFixed(2));

    return {
      id: m.id,
      uid: m.uid,
      name: m.fullName ? `${m.fullName.split(' ')[0]} ${m.fullName.split(' ')[1] ? m.fullName.split(' ')[1][0] + '.' : ''}` : 'Trader',
      maskedPhone: maskPhone(m.mobile),
      level,
      commissionRate: rate,
      totalDeposited,
      commissionEarned,
      avatar: m.avatar || 'avatar-1',
      joinedAt: m.createdAt || new Date().toISOString(),
      status: m.status === 'blocked' ? 'RESTRICTED' : 'ACTIVE',
    };
  };

  const members = [
    ...l1Users.map(u => formatMember(u, 1, l1Rate)),
    ...l2Users.map(u => formatMember(u, 2, l2Rate)),
    ...l3Users.map(u => formatMember(u, 3, l3Rate)),
  ];

  const l1TotalCommission = members.filter(m => m.level === 1).reduce((s, m) => s + m.commissionEarned, 0);
  const l2TotalCommission = members.filter(m => m.level === 2).reduce((s, m) => s + m.commissionEarned, 0);
  const l3TotalCommission = members.filter(m => m.level === 3).reduce((s, m) => s + m.commissionEarned, 0);

  return res.json({
    success: true,
    data: {
      referralCode: myCode,
      rates: {
        l1Percent: l1Rate,
        l2Percent: l2Rate,
        l3Percent: l3Rate,
      },
      totalCount: members.length,
      totalEarnings: Number(user.referralEarnings || (l1TotalCommission + l2TotalCommission + l3TotalCommission) || 0),
      l1Count: l1Users.length,
      l2Count: l2Users.length,
      l3Count: l3Users.length,
      l1Earnings: l1TotalCommission,
      l2Earnings: l2TotalCommission,
      l3Earnings: l3TotalCommission,
      members,
    }
  });
});

// Update User Profile (Name, Mobile, UPI ID, Avatar)
app.post('/api/user/update-profile', requireUserAuth, async (req, res) => {
  const { userId, fullName, mobile, upiId, avatar } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const user = await findUserById(userId);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  const updates = {};
  if (fullName && fullName.trim()) updates.fullName = fullName.trim();
  if (mobile && mobile.trim()) updates.mobile = mobile.trim();
  if (upiId !== undefined) {
    updates.upiId = upiId.trim();
    if (upiId.trim()) {
      try {
        const existingAccounts = await getUserUpiAccounts(user.id);
        const exists = existingAccounts.some(a => a.upiId?.toLowerCase() === upiId.trim().toLowerCase());
        if (!exists) {
          await addUpiAccount({
            userId: user.id,
            accountType: 'UPI',
            upiId: upiId.trim(),
            holderName: fullName?.trim() || user.fullName || 'Fast Pay Member',
          });
        }
      } catch (err) {
        console.error('Error syncing upi account:', err);
      }
    }
  }
  if (avatar !== undefined) updates.avatar = avatar;

  const updatedUser = await updateUserRecord(user.id, updates);
  return res.json({ success: true, message: 'Profile updated successfully!', user: sanitizeUser(updatedUser) });
});

// Change Password
app.post('/api/user/change-password', requireUserAuth, async (req, res) => {
  const { userId, currentPassword, newPassword } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const user = await findUserById(userId);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  if (user.password && !verifyPassword(currentPassword, user.password)) {
    return res.status(400).json({ success: false, message: 'Current password does not match' });
  }

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
  }

  await updateUserRecord(user.id, { password: hashPassword(newPassword) });
  return res.json({ success: true, message: 'Password changed successfully!' });
});

// Set Up or Change 4-digit Security PIN
app.post('/api/user/change-pin', requireUserAuth, async (req, res) => {
  const { userId, currentPin, newPin } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const user = await findUserById(userId);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  if (user.pinLocked) {
    return res.status(403).json({ success: false, message: 'PIN is locked by Admin. Please contact support.' });
  }

  const alreadyConfigured = hasConfiguredPin(user);
  if (alreadyConfigured) {
    return res.status(403).json({
      success: false,
      message: 'Security PIN can only be set once. Contact Admin or Support to reset/change your PIN.'
    });
  }

  if (!newPin || !/^\d{4}$/.test(String(newPin))) {
    return res.status(400).json({ success: false, message: 'New PIN must be exactly 4 digits' });
  }

  const updated = await updateUserRecord(user.id, {
    transactionPin: String(newPin),
    pinConfigured: true,
    pinAttempts: 0
  });
  return res.json({
    success: true,
    hasPin: true,
    user: sanitizeUser(updated),
    message: alreadyConfigured ? '4-Digit Security PIN updated successfully!' : '4-Digit Security PIN set up successfully!'
  });
});

// Revoke all other login sessions
app.post('/api/user/revoke-sessions', requireUserAuth, async (req, res) => {
  const { userId } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const user = await findUserById(userId);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  await updateUserRecord(user.id, { sessionsRevokedAt: new Date().toISOString() });
  return res.json({ success: true, message: 'All other active sessions have been logged out.' });
});

// Verify 4-digit Security PIN (Max 3 wrong attempts per 24 hours)
const PIN_LOCK_WINDOW_MS = 24 * 60 * 60 * 1000;

app.post('/api/user/verify-pin', requireUserAuth, async (req, res) => {
  const { userId, pin } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const user = await findUserById(userId);

  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  const now = Date.now();
  if (user.pinLocked) {
    const lockedUntil = Number(user.pinLockedUntil || 0);
    if (lockedUntil > 0 && now >= lockedUntil) {
      await updateUserRecord(user.id, {
        pinLocked: false,
        pinAttempts: 0,
        pinAttemptWindowStart: null,
        pinLockedUntil: null
      });
      user.pinLocked = false;
      user.pinAttempts = 0;
      user.pinAttemptWindowStart = null;
      user.pinLockedUntil = null;
    } else {
      const hoursLeft = lockedUntil > now ? Math.max(1, Math.ceil((lockedUntil - now) / (60 * 60 * 1000))) : null;
      return res.status(403).json({
        success: false,
        pinLocked: true,
        message: hoursLeft
          ? `Too many wrong PIN attempts. Locked for ${hoursLeft}h (max 3 wrong PINs in 24h). Contact Admin to reset.`
          : 'Your Security PIN is locked due to 3 failed attempts. Please contact Admin support to reset it.'
      });
    }
  }

  if (!hasConfiguredPin(user)) {
    return res.status(400).json({
      success: false,
      needsPinSetup: true,
      message: 'Please set up your 4-digit Security PIN first.'
    });
  }

  if (String(user.transactionPin) !== String(pin)) {
    const prevWindowStart = Number(user.pinAttemptWindowStart || 0);
    const inSameWindow = prevWindowStart > 0 && (now - prevWindowStart) < PIN_LOCK_WINDOW_MS;
    const windowStart = inSameWindow ? prevWindowStart : now;
    const attempts = inSameWindow ? (Number(user.pinAttempts || 0) + 1) : 1;
    const isLocked = attempts >= 3;
    const lockedUntil = isLocked ? now + PIN_LOCK_WINDOW_MS : null;

    await updateUserRecord(user.id, {
      pinAttempts: attempts,
      pinAttemptWindowStart: windowStart,
      pinLocked: isLocked,
      pinLockedUntil: lockedUntil
    });

    if (isLocked) {
      recordSuspiciousAlert({
        type: 'PIN_LOCKOUT',
        severity: 'HIGH',
        userId: user.id,
        userUid: user.uid || user.id,
        userName: user.fullName || user.email || user.id,
        title: 'Security PIN Locked (3 Failed Attempts)',
        details: `User exceeded 3 wrong Security PIN attempts in 24h and was auto-locked.`,
        ip: getClientIp(req)
      }).catch(() => {});
    }

    return res.status(400).json({
      success: false,
      pinLocked: isLocked,
      attemptsRemaining: Math.max(0, 3 - attempts),
      message: isLocked
        ? '3 wrong PIN attempts in 24 hours! PIN is blocked for 24h. Contact Admin to reset.'
        : `Incorrect PIN. ${3 - attempts} attempt(s) remaining in 24h.`
    });
  }

  // Success: reset attempts and 24h window
  await updateUserRecord(user.id, {
    pinAttempts: 0,
    pinAttemptWindowStart: null,
    pinLocked: false,
    pinLockedUntil: null
  });
  return res.json({ success: true, message: 'PIN verified successfully' });
});

// Per-user in-process mutex to prevent concurrent balance/spin double-spend race conditions
const userLocks = new Map();
async function withUserLock(userId, fn) {
  const key = String(userId || '');
  const prev = userLocks.get(key) || Promise.resolve();
  let release;
  const next = new Promise((resolve) => { release = resolve; });
  userLocks.set(key, prev.then(() => next));
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (userLocks.get(key) === next) {
      userLocks.delete(key);
    }
  }
}

// Execute Token Buy or Sell Order (Server-Authoritative Pricing & Mutex Protected)
app.post('/api/user/trade', requireUserAuth, async (req, res) => {
  const { userId, action, currency = 'INR', amount, chain } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  if (action !== 'BUY' && action !== 'SELL') {
    return res.status(400).json({ success: false, message: 'Invalid trade action. Must be BUY or SELL.' });
  }
  if (currency !== 'INR' && currency !== 'USDT') {
    return res.status(400).json({ success: false, message: 'Invalid currency. Must be INR or USDT.' });
  }

  return withUserLock(userId, async () => {
  const user = await findUserById(userId);

  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  if (user.status === 'blocked') {
    return res.status(403).json({
      success: false,
      message: 'Account Blocked: Your account has been blocked by administration.'
    });
  }

  if (user.accountPaused) {
    return res.status(403).json({
      success: false,
      message: 'Account Paused: Your account trading features are temporarily paused. Contact Support.'
    });
  }

  const appSettings = await getAppSettings();
  const rates = appSettings?.rates || {};
  touchUserToolsActivity(userId).catch(() => {});
  const serverBuyRate = Number(rates.tokenBuyPrice || rates.appRate || 100);
  const serverSellRate = Number(rates.tokenSellPrice || rates.marketRate || 98);
  const serverUsdtRate = Number(rates.usdtInrRate || 88.5);
  const serverBonusPercent = Math.max(0, Number(rates.extraBonusPercent ?? 2));

  // Sell-specific validations
  if (action === 'SELL') {
    if (user.fundLocked) {
      return res.status(403).json({
        success: false,
        fundLocked: true,
        message: 'Fund Locked: Your account funds are currently locked. You cannot start selling.'
      });
    }
    if (user.sellAllowed === false) {
      return res.status(403).json({
        success: false,
        sellAllowed: false,
        message: 'Selling is currently paused on your account by Admin.'
      });
    }
    if (user.pinLocked) {
      return res.status(403).json({
        success: false,
        pinLocked: true,
        message: 'Security PIN is locked. You cannot sell until reset by Admin.'
      });
    }
    if (rates.globalSellEnabled === false) {
      return res.status(403).json({
        success: false,
        message: 'Token selling is temporarily paused globally by Admin.'
      });
    }
  }

  const numAmount = Number(amount);
  const numRate = action === 'BUY' ? serverBuyRate : serverSellRate;

  if (isNaN(numAmount) || numAmount <= 0 || !isFinite(numAmount) || numRate <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Security Alert: Trade amount must be a positive valid number.'
    });
  }

  let newInr = Number(user.inrBalance || 0);
  let newUsdt = Number(user.usdtBalance || 0);
  let newToken = Number(user.tokenBalance || 0);
  let tradeTokens = 0;
  let tradeInr = 0;

  // Buy or Sell order processing using server-authoritative rates
  if (action === 'BUY') {
    if (currency === 'INR') {
      if (newInr < numAmount) {
        return res.status(400).json({
          success: false,
          message: `Insufficient INR balance! Wallet balance: ₹${newInr.toLocaleString('en-IN')}`
        });
      }
      newInr -= numAmount;
      const baseTokens = numAmount / numRate;
      const bonusTokens = (baseTokens * serverBonusPercent) / 100;
      tradeTokens = baseTokens + bonusTokens;
      newToken += tradeTokens;
      tradeInr = numAmount;
    } else {
      if (newUsdt < numAmount) {
        return res.status(400).json({
          success: false,
          message: `Insufficient USDT balance! Wallet balance: $${newUsdt}`
        });
      }
      newUsdt -= numAmount;
      const baseTokens = (numAmount * serverUsdtRate) / numRate;
      const bonusTokens = (baseTokens * serverBonusPercent) / 100;
      tradeTokens = baseTokens + bonusTokens;
      newToken += tradeTokens;
      tradeInr = numAmount * serverUsdtRate;
    }
  } else if (action === 'SELL') {
    const qtyToSell = req.body.tokenQuantity !== undefined ? Number(req.body.tokenQuantity) : (numAmount / numRate);
    if (isNaN(qtyToSell) || qtyToSell <= 0 || !isFinite(qtyToSell)) {
      return res.status(400).json({
        success: false,
        message: 'Security Alert: Sell token quantity must be a positive valid number.'
      });
    }
    if (newToken < qtyToSell) {
      return res.status(400).json({
        success: false,
        message: `Insufficient token balance! You have ${newToken.toFixed(2)} tokens, tried to sell ${qtyToSell.toFixed(2)} tokens.`
      });
    }
    newToken -= qtyToSell;
    tradeInr = qtyToSell * numRate;
    newInr += tradeInr;
    tradeTokens = qtyToSell;
  }

  // Calculate volume accurately
  const tradeValueInr = action === 'BUY'
    ? (currency === 'INR' ? numAmount : numAmount * serverUsdtRate)
    : tradeInr;
  const currentVolume = Number(user.tradingVolume || 0);
  const newVolume = currentVolume + (isNaN(tradeValueInr) ? 0 : tradeValueInr);

  // Update volume and check if user earns Lucky Spin chances (1 chance per 10k INR or 100 USDT)
  let chances = user.spinChances || 0;
  const earnedSpins = Math.floor(newVolume / 10000);
  if (earnedSpins > chances) {
    chances = earnedSpins;
  }

  await updateUserRecord(user.id, {
    inrBalance: newInr,
    usdtBalance: newUsdt,
    tokenBalance: newToken,
    tradingVolume: newVolume,
    spinChances: chances
  });

  const tx = await addTransaction({
    userId: user.id,
    userName: user.fullName,
    userEmail: user.email,
    type: action === 'BUY' ? 'BUY' : 'SELL',
    amount: action === 'BUY' ? numAmount : tradeInr,
    currency: 'INR',
    method: chain ? `CRYPTO_${chain}` : 'INTERNAL',
    status: 'COMPLETED',
    refNumber: `ORD-${Math.floor(100000 + Math.random() * 900000)}`,
    channelLabel: `${action} ${tradeTokens.toFixed(2)} Tokens @ ₹${numRate}`
  });

  // User Notification
  await addNotification({
    targetType: 'SPECIFIC',
    targetUserId: user.id,
    title: action === 'BUY' ? '✅ Tokens Purchased!' : '✅ Tokens Sold!',
    message: action === 'BUY'
      ? `You bought ${tradeTokens.toFixed(2)} tokens for ₹${numAmount.toLocaleString('en-IN')}. Bonus included!`
      : `You sold ${tradeTokens.toFixed(2)} tokens and received ₹${tradeInr.toLocaleString('en-IN')} in your wallet.`
  });

  return res.json({
    success: true,
    message: `${action} order completed successfully!`,
    transaction: tx,
    balances: {
      inrBalance: newInr,
      usdtBalance: newUsdt,
      tokenBalance: newToken,
      tradingVolume: newVolume,
      spinChances: chances
    }
  });
  });
});

// Duplicate UTR / TxHash & Screenshot Hash Fraud Detection (PDF §7.9)
async function checkDuplicateDeposit(cleanRef, screenshotHash = '') {
  const allTxs = await getAllTransactions();
  const normRef = String(cleanRef || '').trim().toLowerCase();
  const dupRef = allTxs.find(
    (t) =>
      t.type === 'DEPOSIT' &&
      t.status !== 'REJECTED' &&
      String(t.refNumber || '').trim().toLowerCase() === normRef
  );
  if (dupRef) {
    return { isDuplicateRef: true, duplicateScreenshotFlag: false };
  }
  const dupShot = Boolean(
    screenshotHash &&
    allTxs.some((t) => t.type === 'DEPOSIT' && t.screenshotHash && t.screenshotHash === screenshotHash)
  );
  return { isDuplicateRef: false, duplicateScreenshotFlag: dupShot };
}

function hashScreenshotInput(buffer, fallbackUrl = '') {
  if (buffer && buffer.length > 0) {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }
  if (fallbackUrl && String(fallbackUrl).trim()) {
    return crypto.createHash('sha256').update(String(fallbackUrl).trim()).digest('hex');
  }
  return '';
}

// Submit Deposit Request (with duplicate UTR/txHash & screenshot-hash detection)
app.post('/api/user/deposit', requireUserAuth, async (req, res) => {
  const { userId, amount, currency = 'INR', method = 'UPI', refNumber, proofUrl, channelLabel } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const user = await findUserById(userId);

  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  if (user.status === 'blocked') {
    return res.status(403).json({ success: false, message: 'Your account is blocked.' });
  }
  if (user.accountPaused) {
    return res.status(403).json({ success: false, message: 'Your account is temporarily paused. Contact Support.' });
  }
  if (user.depositAllowed === false) {
    return res.status(403).json({ success: false, message: 'Deposits are temporarily paused on your account. Contact Support.' });
  }

  const depAmount = Number(amount);
  touchUserToolsActivity(userId).catch(() => {});
  const appSettings = await getAppSettings();
  const minDeposit = Number(appSettings?.general?.minDeposit ?? 500);
  if (isNaN(depAmount) || !isFinite(depAmount) || depAmount <= 0) {
    return res.status(400).json({ success: false, message: 'Invalid deposit amount' });
  }
  if (depAmount < minDeposit && currency === 'INR') {
    return res.status(400).json({ success: false, message: `Minimum deposit amount is ₹${minDeposit}.` });
  }
  const cleanRef = typeof refNumber === 'string' ? refNumber.trim() : '';
  if (cleanRef.length < 6) {
    return res.status(400).json({ success: false, message: 'Valid UTR / Transaction Reference (min 6 chars) is required' });
  }

  const screenshotHash = hashScreenshotInput(null, proofUrl);
  const dupCheck = await checkDuplicateDeposit(cleanRef, screenshotHash);
  if (dupCheck.isDuplicateRef) {
    return res.status(409).json({
      success: false,
      message: 'Duplicate UTR / Transaction Hash: This reference has already been submitted.'
    });
  }

  const tx = await addTransaction({
    userId: user.id,
    userName: user.fullName,
    userEmail: user.email,
    type: 'DEPOSIT',
    amount: depAmount,
    currency,
    method,
    status: 'PENDING',
    refNumber: cleanRef,
    proofUrl: proofUrl || '',
    screenshotHash,
    duplicateScreenshotFlag: dupCheck.duplicateScreenshotFlag,
    channelLabel: channelLabel || 'Deposit Channel'
  });

  try {
    await addAdminNotification({
      type: 'DEPOSIT_SUBMITTED',
      title: '📥 Manual Deposit Submitted!',
      message: `${user.fullName || user.uid || user.id} submitted ${currency} deposit of ₹${depAmount.toLocaleString('en-IN')} (Ref: ${cleanRef}).`,
      userId: user.id,
      userUid: user.uid || user.id,
      userName: user.fullName || 'FamPay User',
      orderId: tx.id,
      packageAmount: depAmount,
      selectedTool: channelLabel || method || 'Direct Channel',
      mode: method || currency,
      utr: cleanRef,
      proofUrl: proofUrl || ''
    });
  } catch {}

  return res.json({
    success: true,
    message: 'Deposit submitted for approval! Admin will verify and credit your balance.',
    transaction: tx
  });
});

// Submit Withdrawal Request
app.post('/api/user/withdraw', requireUserAuth, async (req, res) => {
  const { userId, amount, currency = 'INR', method, destinationDetails, pin } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  if (currency !== 'INR' && currency !== 'USDT') {
    return res.status(400).json({ success: false, message: 'Invalid currency. Must be INR or USDT.' });
  }

  return withUserLock(userId, async () => {
  const user = await findUserById(userId);

  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  if (user.status === 'blocked') {
    return res.status(403).json({ success: false, message: 'Your account is blocked by Admin. Withdrawals not permitted.' });
  }
  if (user.accountPaused) {
    return res.status(403).json({ success: false, message: 'Your account is temporarily paused by Admin. Withdrawals suspended.' });
  }
  if (user.fundLocked) {
    return res.status(403).json({ success: false, message: 'Fund Locked: Withdrawal not allowed.' });
  }
  if (user.pinLocked) {
    return res.status(403).json({ success: false, message: 'Security PIN is locked. Contact Admin to reset.' });
  }

  const userAccounts = await getUserUpiAccounts(user.id);
  touchUserToolsActivity(user.id).catch(() => {});
  const approvedAccounts = userAccounts.filter(a => a.status === 'APPROVED');
  if (approvedAccounts.length === 0) {
    return res.status(403).json({ success: false, message: 'Admin Approval Required: Please add and verify a payout account in the Tool tab first.' });
  }
  // Payout routing rule: USDT sale/withdraw -> Bank Account only; INR -> UPI / Business UPI only
  if (currency === 'USDT') {
    const hasBank = approvedAccounts.some(a => a.accountType === 'BANK');
    if (!hasBank) {
      return res.status(403).json({ success: false, message: 'USDT withdrawals require an approved Bank Account in the Tool tab.' });
    }
  } else {
    const hasUpi = approvedAccounts.some(a => a.accountType === 'UPI' || a.accountType === 'UPI_BUSINESS');
    if (!hasUpi) {
      return res.status(403).json({ success: false, message: 'INR withdrawals require an approved Personal or Business UPI account in the Tool tab.' });
    }
  }

  if (!hasConfiguredPin(user)) {
    return res.status(400).json({ success: false, needsPinSetup: true, message: 'Please set up your 4-digit Security PIN first.' });
  }
  const expectedPin = user.transactionPin || user.securityPin;
  if (!pin || String(expectedPin) !== String(pin)) {
    return res.status(400).json({ success: false, message: 'Invalid 4-digit Security PIN' });
  }

  const numAmount = Number(amount);
  const appSettings = await getAppSettings();
  const minWithdraw = Number(appSettings?.general?.minWithdraw ?? 100);
  if (isNaN(numAmount) || numAmount <= 0 || !isFinite(numAmount) || numAmount < minWithdraw) {
    return res.status(400).json({ success: false, message: `Withdrawal amount must be at least ₹${minWithdraw}.` });
  }

  if (currency === 'INR') {
    if (user.inrBalance < numAmount) return res.status(400).json({ success: false, message: 'Insufficient balance' });
    await updateUserRecord(user.id, { inrBalance: user.inrBalance - numAmount });
  } else {
    if (user.usdtBalance < numAmount) return res.status(400).json({ success: false, message: 'Insufficient USDT balance' });
    await updateUserRecord(user.id, { usdtBalance: user.usdtBalance - numAmount });
  }

  const tx = await addTransaction({
    userId: user.id,
    userName: user.fullName,
    userEmail: user.email,
    type: 'WITHDRAWAL',
    amount: numAmount,
    currency,
    method: method || 'BANK',
    status: 'PENDING',
    refNumber: `WD-${Math.floor(100000 + Math.random() * 900000)}`,
    channelLabel: destinationDetails || 'Withdrawal Account'
  });

  try {
    await addAdminNotification({
      type: 'WITHDRAWAL_REQUEST',
      title: '💸 Withdrawal Request Submitted',
      message: `${user.fullName || user.uid || user.id} requested ${currency} payout of ${currency === 'INR' ? `₹${numAmount.toLocaleString('en-IN')}` : `${numAmount} USDT`} via ${method || 'BANK'}.`,
      userId: user.id,
      userUid: user.uid || user.id,
      userName: user.fullName || 'FamPay User',
      orderId: tx.refNumber || tx.id,
      packageAmount: numAmount,
      selectedTool: destinationDetails || method || 'Withdrawal Account',
      mode: method || currency
    });
  } catch {}

  return res.json({
    success: true,
    message: 'Withdrawal request created successfully! Admin will process payout.',
    transaction: tx
  });
  });
});

// Dedicated Withdrawal Route (PDF §2.13)
app.post('/api/withdrawals', requireUserAuth, async (req, res) => {
  const { userId, amount, currency = 'INR', method = 'UPI', destinationDetails, pin } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  if (currency !== 'INR' && currency !== 'USDT') {
    return res.status(400).json({ success: false, message: 'Invalid currency. Must be INR or USDT.' });
  }

  return withUserLock(userId, async () => {
  const user = await findUserById(userId);

  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  if (user.status === 'blocked') {
    return res.status(403).json({ success: false, message: 'Your account is blocked by Admin. Withdrawals not permitted.' });
  }
  if (user.accountPaused) {
    return res.status(403).json({ success: false, message: 'Your account is temporarily paused by Admin. Withdrawals suspended.' });
  }
  if (user.fundLocked) {
    return res.status(403).json({ success: false, message: 'Fund Locked: Withdrawal not allowed.' });
  }
  if (user.pinLocked) {
    return res.status(403).json({ success: false, message: 'Security PIN is locked. Contact Admin to reset.' });
  }

  const userAccounts = await getUserUpiAccounts(user.id);
  touchUserToolsActivity(user.id).catch(() => {});
  const approvedAccounts = userAccounts.filter(a => a.status === 'APPROVED');
  if (approvedAccounts.length === 0) {
    return res.status(403).json({ success: false, message: 'Admin Approval Required: Please add and verify a payout account in the Tool tab first.' });
  }
  // Payout routing rule: USDT sale/withdraw -> Bank Account only; INR -> UPI / Business UPI only
  if (currency === 'USDT') {
    const hasBank = approvedAccounts.some(a => a.accountType === 'BANK');
    if (!hasBank) {
      return res.status(403).json({ success: false, message: 'USDT withdrawals require an approved Bank Account in the Tool tab.' });
    }
  } else {
    const hasUpi = approvedAccounts.some(a => a.accountType === 'UPI' || a.accountType === 'UPI_BUSINESS');
    if (!hasUpi) {
      return res.status(403).json({ success: false, message: 'INR withdrawals require an approved Personal or Business UPI account in the Tool tab.' });
    }
  }

  // Always validate user-configured 4-digit Transaction PIN
  if (!hasConfiguredPin(user)) {
    return res.status(400).json({ success: false, needsPinSetup: true, message: 'Please set up your 4-digit Security PIN first.' });
  }
  const expectedPin = user.transactionPin || user.securityPin;
  if (!pin || String(expectedPin) !== String(pin)) {
    return res.status(400).json({ success: false, message: 'Invalid 4-digit Security PIN' });
  }

  const numAmount = Number(amount);
  const appSettings = await getAppSettings();
  const minWithdraw = Number(appSettings?.general?.minWithdraw ?? 100);
  if (isNaN(numAmount) || numAmount <= 0 || !isFinite(numAmount) || numAmount < minWithdraw) {
    return res.status(400).json({ success: false, message: `Withdrawal amount must be at least ₹${minWithdraw}.` });
  }

  if (currency === 'INR') {
    if (user.inrBalance < numAmount) return res.status(400).json({ success: false, message: 'Insufficient balance' });
    await updateUserRecord(user.id, { inrBalance: user.inrBalance - numAmount });
  } else {
    if (user.usdtBalance < numAmount) return res.status(400).json({ success: false, message: 'Insufficient USDT balance' });
    await updateUserRecord(user.id, { usdtBalance: user.usdtBalance - numAmount });
  }

  const tx = await addTransaction({
    userId: user.id,
    userName: user.fullName,
    userEmail: user.email,
    type: 'WITHDRAWAL',
    amount: numAmount,
    currency,
    method,
    status: 'PENDING',
    refNumber: `WD-${Math.floor(100000 + Math.random() * 900000)}`,
    channelLabel: destinationDetails || 'UPI Withdrawal'
  });

  try {
    await addAdminNotification({
      type: 'WITHDRAWAL_REQUEST',
      title: '💸 Withdrawal Request Submitted',
      message: `${user.fullName || user.uid || user.id} requested ${currency} withdrawal of ${currency === 'INR' ? `₹${numAmount.toLocaleString('en-IN')}` : `${numAmount} USDT`} via ${method}.`,
      userId: user.id,
      userUid: user.uid || user.id,
      userName: user.fullName || 'FamPay User',
      orderId: tx.refNumber || tx.id,
      packageAmount: numAmount,
      selectedTool: destinationDetails || method || 'UPI Withdrawal',
      mode: method || currency
    });
  } catch {}

  return res.json({
    success: true,
    message: 'Withdrawal request created successfully! Admin will process payout.',
    transaction: tx
  });
  });
});

// PDF §2.9: Bind/Edit Telegram Handle
app.patch('/api/users/telegram', requireUserAuth, async (req, res) => {
  const { userId, telegramHandle } = req.body;
  if (!userId) return res.status(400).json({ success: false, message: 'userId is required' });
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const cleanHandle = telegramHandle ? telegramHandle.trim().replace(/^@/, '') : '';
  const updated = await updateUserRecord(userId, { telegramHandle: cleanHandle ? `@${cleanHandle}` : '' });
  if (!updated) return res.status(404).json({ success: false, message: 'User not found' });
  return res.json({ success: true, message: 'Telegram handle updated successfully!', user: sanitizeUser(updated) });
});

// ==========================================
// LUCKY SPIN WHEEL SYSTEM (FULL ADMIN CONTROL)
// ==========================================

const DEFAULT_SPIN_PRIZES = [
  { id: 'p1', label: '₹10 Cash', value: 10, type: 'cash', color: '#7C3AED', textColor: '#FFFFFF', weight: 28 },
  { id: 'p2', label: '₹25 Cash', value: 25, type: 'cash', color: '#EC4899', textColor: '#FFFFFF', weight: 24 },
  { id: 'p3', label: '₹50 Cash', value: 50, type: 'cash', color: '#10B981', textColor: '#FFFFFF', weight: 18 },
  { id: 'p4', label: '₹100 Cash', value: 100, type: 'cash', color: '#F59E0B', textColor: '#FFFFFF', weight: 12 },
  { id: 'p5', label: 'Better Luck', value: 0, type: 'empty', color: '#64748B', textColor: '#FFFFFF', weight: 10 },
  { id: 'p6', label: '₹200 Cash', value: 200, type: 'cash', color: '#06B6D4', textColor: '#FFFFFF', weight: 5 },
  { id: 'p7', label: '₹500 Jackpot', value: 500, type: 'cash', color: '#EF4444', textColor: '#FFFFFF', weight: 2 },
  { id: 'p8', label: '₹5 Bonus', value: 5, type: 'cash', color: '#8B5CF6', textColor: '#FFFFFF', weight: 1 }
];

// 1. Get Public Wheel Configuration (Wheel Segments & Spin Buy Price)
app.get('/api/user/spin/config', async (req, res) => {
  try {
    const settings = await getAppSettings();
    const spinSettings = settings?.spin || {};
    const enabled = spinSettings.enabled !== false;
    const spinPrice = Number(spinSettings.spinPrice) > 0 ? Number(spinSettings.spinPrice) : 50;
    const welcomeFreeSpins = spinSettings.welcomeFreeSpins !== undefined ? Number(spinSettings.welcomeFreeSpins) : 1;
    const prizes = (Array.isArray(spinSettings.prizes) && spinSettings.prizes.length >= 2)
      ? spinSettings.prizes
      : DEFAULT_SPIN_PRIZES;

    // Public segment info (strip private odds/weight)
    const sanitizedPrizes = prizes.map((p, idx) => ({
      id: p.id || `p_${idx}`,
      label: p.label || `Prize ${idx + 1}`,
      value: Number(p.value) || 0,
      type: p.type || (Number(p.value) > 0 ? 'cash' : 'empty'),
      color: p.color || '#7C3AED',
      textColor: p.textColor || '#FFFFFF'
    }));

    return res.json({
      success: true,
      enabled,
      spinPrice,
      welcomeFreeSpins,
      minTradingVolumeForSpin: Number(spinSettings.minTradingVolumeForSpin) || 10000,
      prizes: sanitizedPrizes
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// 2. Buy Spins Using Wallet Balance (Server-Authoritative Price & Mutex Protected)
app.post('/api/user/spin/buy', requireUserAuth, async (req, res) => {
  try {
    const { userId, count = 1 } = req.body;
    if (!assertSelfOrAdmin(req, res, userId)) return;

    const parsedCount = Number(count);
    if (!Number.isInteger(parsedCount) || parsedCount < 1 || parsedCount > 100) {
      return res.status(400).json({ success: false, message: 'Spin count must be a whole number between 1 and 100.' });
    }

    return await withUserLock(userId, async () => {
    const user = await findUserById(userId);

    if (!user) return res.status(404).json({ success: false, message: 'User account not found' });
    if (user.status === 'blocked') {
      return res.status(403).json({ success: false, message: 'Your account is suspended by Admin.' });
    }
    if (user.accountPaused) {
      return res.status(403).json({ success: false, message: 'Your account is temporarily paused by Admin.' });
    }

    const settings = await getAppSettings();
    const spinSettings = settings?.spin || {};
    if (spinSettings.enabled === false) {
      return res.status(400).json({ success: false, message: 'Lucky Spin Wheel is temporarily unavailable.' });
    }

    const spinPrice = Number(spinSettings.spinPrice) > 0 ? Number(spinSettings.spinPrice) : 50;
    const buyCount = parsedCount;
    const totalCost = buyCount * spinPrice;

    if (Number(user.inrBalance || 0) < totalCost) {
      return res.status(400).json({
        success: false,
        message: `Insufficient wallet balance! ₹${totalCost.toLocaleString('en-IN')} required to buy ${buyCount} spin(s). Current balance: ₹${Number(user.inrBalance || 0).toLocaleString('en-IN')}`,
        requiredAmount: totalCost,
        currentBalance: Number(user.inrBalance || 0)
      });
    }

    const newBalance = Number(user.inrBalance || 0) - totalCost;
    const newSpinChances = Number(user.spinChances || 0) + buyCount;

    await updateUserRecord(user.id, {
      inrBalance: newBalance,
      spinChances: newSpinChances
    });

    // Record internal purchase transaction
    await addTransaction({
      userId: user.id,
      userName: user.fullName,
      userEmail: user.email,
      type: 'SPIN_BUY',
      amount: totalCost,
      currency: 'INR',
      method: 'INTERNAL',
      status: 'COMPLETED',
      refNumber: `SPINBUY-${Date.now()}`,
      channelLabel: `Purchased ${buyCount} Lucky Spin(s) @ ₹${spinPrice} each`
    });

    // Notification
    await addNotification({
      targetType: 'SPECIFIC',
      targetUserId: user.id,
      title: '🎡 Spins Purchased!',
      message: `You successfully bought ${buyCount} Spin chances for ₹${totalCost}. Go spin the wheel now!`
    });

    return res.json({
      success: true,
      message: `🎉 Successfully purchased ${buyCount} spin(s) for ₹${totalCost}!`,
      spinChances: newSpinChances,
      newBalance,
      purchasedCount: buyCount
    });
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// 3. Play Lucky Spin (Verified Server-Side Odds, Mutex Protected)
app.post('/api/user/spin', requireUserAuth, async (req, res) => {
  try {
    const { userId } = req.body;
    if (!assertSelfOrAdmin(req, res, userId)) return;
    return await withUserLock(userId, async () => {
    const user = await findUserById(userId);

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.status === 'blocked') {
      return res.status(403).json({ success: false, message: 'Your account is blocked by Admin.' });
    }
    if (user.accountPaused) {
      return res.status(403).json({ success: false, message: 'Your account is temporarily paused by Admin.' });
    }

    const settings = await getAppSettings();
    const spinSettings = settings?.spin || {};
    if (spinSettings.enabled === false) {
      return res.status(400).json({ success: false, message: 'Lucky Spin Wheel is currently disabled by Admin.' });
    }

    const currentChances = Number(user.spinChances || 0);
    const spinPrice = Number(spinSettings.spinPrice) > 0 ? Number(spinSettings.spinPrice) : 50;

    if (currentChances <= 0) {
      return res.status(400).json({
        success: false,
        noChances: true,
        message: `No spin chances remaining! Buy a spin for ₹${spinPrice} to play.`
      });
    }

    const prizes = (Array.isArray(spinSettings.prizes) && spinSettings.prizes.length >= 2)
      ? spinSettings.prizes
      : DEFAULT_SPIN_PRIZES;

    // Weighted Random Selection (Guarantees Admin configured probabilities)
    const totalWeight = prizes.reduce((sum, p) => sum + (Number(p.weight) > 0 ? Number(p.weight) : 1), 0);
    let randomVal = Math.random() * totalWeight;
    let winningIndex = 0;

    for (let i = 0; i < prizes.length; i++) {
      const weight = Number(prizes[i].weight) > 0 ? Number(prizes[i].weight) : 1;
      if (randomVal < weight) {
        winningIndex = i;
        break;
      }
      randomVal -= weight;
    }

    const wonPrize = prizes[winningIndex];
    const wonAmount = Number(wonPrize.value) || 0;
    const updatedChances = currentChances - 1;
    const updatedInr = Number(user.inrBalance || 0) + wonAmount;

    await updateUserRecord(user.id, {
      spinChances: updatedChances,
      inrBalance: updatedInr
    });

    // Record Spin History Log
    await addSpinRecord({
      userId: user.id,
      userName: user.fullName,
      userEmail: user.email,
      prizeLabel: wonPrize.label,
      prizeValue: wonAmount,
      prizeType: wonPrize.type || (wonAmount > 0 ? 'cash' : 'empty')
    });

    if (wonAmount > 0) {
      await addTransaction({
        userId: user.id,
        userName: user.fullName,
        userEmail: user.email,
        type: 'SPIN_WIN',
        amount: wonAmount,
        currency: 'INR',
        method: 'INTERNAL',
        status: 'COMPLETED',
        refNumber: `SPIN-${Date.now()}`,
        channelLabel: `Lucky Spin Reward: ${wonPrize.label}`
      });

      await addNotification({
        targetType: 'SPECIFIC',
        targetUserId: user.id,
        title: '🎡 Lucky Spin Win!',
        message: `Congratulations! You won ₹${wonAmount} from Lucky Spin! Added directly to your wallet.`
      });
    }

    return res.json({
      success: true,
      winningIndex,
      wonPrize: {
        id: wonPrize.id,
        label: wonPrize.label,
        value: wonAmount,
        type: wonPrize.type || (wonAmount > 0 ? 'cash' : 'empty'),
        color: wonPrize.color
      },
      wonAmount,
      newBalance: updatedInr,
      remainingSpins: updatedChances,
      message: wonAmount > 0
        ? `🎉 Awesome! You won ${wonPrize.label} in cash reward!`
        : 'Better luck next time! Spin again to win big cash prizes.'
    });
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// 4. Get User's Personal Spin History
app.get('/api/user/spin/history/:userId', requireUserAuth, async (req, res) => {
  if (!assertSelfOrAdmin(req, res, req.params.userId)) return;
  try {
    const history = await getSpinHistory(req.params.userId, 20);
    return res.json({ success: true, history });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// 5. Admin: Get Spin Wheel Settings (With Full Prize Weights)
app.get('/api/admin/spin/settings', requireAdminAuth, async (req, res) => {
  try {
    const settings = await getAppSettings();
    const spinSettings = settings?.spin || {};
    const prizes = (Array.isArray(spinSettings.prizes) && spinSettings.prizes.length >= 2)
      ? spinSettings.prizes
      : DEFAULT_SPIN_PRIZES;

    return res.json({
      success: true,
      settings: {
        enabled: spinSettings.enabled !== false,
        spinPrice: Number(spinSettings.spinPrice) > 0 ? Number(spinSettings.spinPrice) : 50,
        welcomeFreeSpins: spinSettings.welcomeFreeSpins !== undefined ? Number(spinSettings.welcomeFreeSpins) : 1,
        minTradingVolumeForSpin: Number(spinSettings.minTradingVolumeForSpin) || 10000,
        prizes
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// 6. Admin: Update Spin Wheel Settings (Prizes, Price, Free Spins, etc.)
app.put('/api/admin/spin/settings', requireAdminAuth, async (req, res) => {
  try {
    const { enabled, spinPrice, welcomeFreeSpins, minTradingVolumeForSpin, prizes } = req.body;

    if (prizes !== undefined) {
      if (!Array.isArray(prizes) || prizes.length < 2) {
        return res.status(400).json({ success: false, message: 'At least 2 prize segments are required for the wheel.' });
      }
    }

    const cleanPrizes = prizes ? prizes.map((p, idx) => ({
      id: p.id || `p_${Date.now()}_${idx}`,
      label: (p.label || `Prize ${idx + 1}`).trim(),
      value: Math.max(0, Number(p.value) || 0),
      type: p.type || (Number(p.value) > 0 ? 'cash' : 'empty'),
      color: p.color || '#7C3AED',
      textColor: p.textColor || '#FFFFFF',
      weight: Math.max(1, Number(p.weight) || 10)
    })) : undefined;

    const current = (await getAppSettings())?.spin || {};
    const updated = {
      ...current,
      ...(enabled !== undefined && { enabled: Boolean(enabled) }),
      ...(spinPrice !== undefined && { spinPrice: Math.max(1, Number(spinPrice) || 50) }),
      ...(welcomeFreeSpins !== undefined && { welcomeFreeSpins: Math.max(0, Number(welcomeFreeSpins) || 0) }),
      ...(minTradingVolumeForSpin !== undefined && { minTradingVolumeForSpin: Math.max(0, Number(minTradingVolumeForSpin) || 10000) }),
      ...(cleanPrizes !== undefined && { prizes: cleanPrizes })
    };

    await updateAppSetting('spin', updated);
    return res.json({ success: true, message: 'Lucky Spin configuration saved successfully!', settings: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// 7. Admin: Get Spin Wheel Statistics & Analytics
app.get('/api/admin/spin/stats', requireAdminAuth, async (req, res) => {
  try {
    const stats = await getSpinStats();
    return res.json({ success: true, stats });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// 8. Admin: Manually Gift / Adjust User Spin Chances
app.post('/api/admin/spin/gift', requireAdminAuth, async (req, res) => {
  try {
    const { userId, chances = 1, note = 'Special Admin Reward' } = req.body;
    const user = await findUserById(userId);

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const giftCount = parseInt(chances, 10);
    if (isNaN(giftCount)) return res.status(400).json({ success: false, message: 'Invalid chances count' });

    const newChances = Math.max(0, (user.spinChances || 0) + giftCount);
    await updateUserRecord(user.id, { spinChances: newChances });

    if (giftCount > 0) {
      await addNotification({
        targetType: 'SPECIFIC',
        targetUserId: user.id,
        title: '🎉 Complimentary Lucky Spins!',
        message: `Admin has gifted you ${giftCount} Lucky Spin chance(s)! ${note}`
      });
    }

    return res.json({
      success: true,
      message: `Updated user spins! New balance: ${newChances} chances.`,
      spinChances: newChances
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Submit Task Verification Proof
app.post('/api/user/submit-task', requireUserAuth, async (req, res) => {
  const { taskId, userId, proofUrl } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const user = await findUserById(userId);

  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  if (!proofUrl) return res.status(400).json({ success: false, message: 'Screenshot proof URL is required' });

  const submission = await submitTaskProof({
    taskId,
    userId: user.id,
    userName: user.fullName,
    userEmail: user.email,
    proofUrl
  });

  return res.json({
    success: true,
    message: 'Proof submitted to Admin successfully! Reward will be credited after approval.',
    submission
  });
});

// Submit Fund Unlock Verification Payment Proof
app.post('/api/user/unlock-proof', requireUserAuth, async (req, res) => {
  try {
    const { userId, utr = '', proofUrl } = req.body || {};
    if (!assertSelfOrAdmin(req, res, userId)) return;
    const user = await findUserById(userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (!proofUrl) return res.status(400).json({ success: false, message: 'Payment screenshot proof is required' });

    const cleanUtr = String(utr || '').trim();
    const submission = await submitTaskProof({
      taskId: 'FUND_UNLOCK',
      userId: user.id,
      userName: user.fullName,
      userEmail: user.email,
      proofUrl
    });

    if (user.unlockRequirement && typeof user.unlockRequirement === 'object') {
      await updateUserRecord(user.id, {
        unlockRequirement: {
          ...user.unlockRequirement,
          status: 'UNDER_REVIEW',
          utr: cleanUtr,
          proofUrl,
          submittedAt: new Date().toISOString()
        }
      });
    }

    try {
      await addAdminNotification({
        type: 'FUND_UNLOCK_PROOF',
        title: '🔓 Fund Unlock Proof Submitted',
        message: `${user.fullName || user.uid || user.id} submitted unlock payment proof${cleanUtr ? ` (UTR: ${cleanUtr})` : ''}.`,
        userId: user.id,
        userUid: user.uid || user.id,
        userName: user.fullName || 'FamPay User',
        utr: cleanUtr,
        proofUrl
      });
    } catch {}

    return res.json({
      success: true,
      message: 'Unlock payment proof submitted! Admin will verify and unlock your funds shortly.',
      submission
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Get User's Transactions
app.get('/api/user/transactions/:userId', requireUserAuth, async (req, res) => {
  if (!assertSelfOrAdmin(req, res, req.params.userId)) return;
  const allTxs = await getAllTransactions();
  const userTxs = allTxs.filter(t => t.userId === req.params.userId);
  return res.json({ success: true, transactions: userTxs });
});

// Get Active Deposit Payment Channels
app.get('/api/user/channels', async (req, res) => {
  const channels = await getAllPaymentChannels();
  return res.json({ success: true, channels: channels.filter(c => c.isActive) });
});

// Get Active Tasks
app.get('/api/user/tasks', async (req, res) => {
  const tasks = await getAllTasks();
  return res.json({ success: true, tasks: tasks.filter(t => t.status === 'ACTIVE') });
});

// Get Live Exchange Settings
app.get('/api/settings', async (req, res) => {
  const settings = await getAppSettings();
  return res.json({ success: true, settings });
});

// Get User Notifications (Only relevant announcements or user-specific gifts/alerts)
app.get('/api/user/notifications/:userId', requireUserAuth, async (req, res) => {
  if (!assertSelfOrAdmin(req, res, req.params.userId)) return;
  const allNotifs = await getAllNotifications();
  const userId = req.params.userId;
  const user = await findUserById(userId);

  const readIds = await getUserReadNotificationIds(userId);
  const userObjReadIds = user ? await getUserReadNotificationIds(user.id) : [];
  const readSet = new Set([...readIds, ...userObjReadIds]);

  // Filter strictly for this specific user (or global broadcasts)
  const userNotifs = allNotifs.filter(n => 
    n.targetType === 'ALL' || 
    n.targetUserId === userId || 
    (user && (n.targetUserId === user.id || n.targetUserId === user.uid))
  ).map(n => ({
    ...n,
    read: readSet.has(n.id) || Boolean(n.read || (n.readBy && (n.readBy.includes(userId) || (user && (n.readBy.includes(user.id) || n.readBy.includes(user.uid))))))
  }));

  return res.json({ success: true, notifications: userNotifs });
});

// Mark single notification as read
app.post('/api/user/notifications/:id/read', requireUserAuth, async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  await markNotificationAsRead(id, userId);
  return res.json({ success: true, message: 'Notification marked as read' });
});

// Mark all notifications as read
app.post('/api/user/notifications/mark-all-read', requireUserAuth, async (req, res) => {
  const { userId } = req.body;
  if (!assertSelfOrAdmin(req, res, userId)) return;
  await markAllNotificationsAsRead(userId);
  return res.json({ success: true, message: 'All notifications marked as read' });
});

// ========================================================
// 4. ADMIN PANEL MANAGEMENT API (COMPLETE CONTROL & HIGH SECURITY)
// ========================================================
async function requireAdminAuth(req, res, next) {
  const token = req.headers['x-admin-token'] || req.headers['authorization'];
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: Administrative access token is required to access admin services.'
    });
  }

  const cleanToken = token.replace(/^Bearer\s+/i, '').trim();
  if (cleanToken === ADMIN_SECRET) {
    req.authUser = { id: 'USR-ADMIN', uid: 'FP-ADMIN', role: 'ADMIN' };
    return next();
  }

  const payload = verifyAuthToken(cleanToken);
  if (payload && ['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(payload.role)) {
    const settings = await getAppSettings();
    const sessionStore = settings?.admin_sessions || {};
    const revokedBefore = Number(sessionStore.revokedBefore || 0);
    const revokedJtis = Array.isArray(sessionStore.revokedJtis) ? sessionStore.revokedJtis : [];
    if ((revokedBefore && payload.iat < revokedBefore) || (payload.jti && revokedJtis.includes(payload.jti))) {
      return res.status(401).json({
        success: false,
        message: 'Session was logged out from another device. Please sign in again.'
      });
    }

    const adminUser = await findUserById(payload.sub);
    if (adminUser && ['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(adminUser.role) && adminUser.status !== 'blocked') {
      req.authUser = adminUser;
      req.authPayload = payload;
      if (payload.jti && Array.isArray(sessionStore.sessions)) {
        const idx = sessionStore.sessions.findIndex(s => s.jti === payload.jti);
        if (idx >= 0) {
          const lastMs = new Date(sessionStore.sessions[idx].lastActiveAt || 0).getTime();
          if (Date.now() - lastMs > 60000) {
            const updated = [...sessionStore.sessions];
            updated[idx] = { ...updated[idx], lastActiveAt: new Date().toISOString(), ip: getClientIp(req) };
            updateAppSetting('admin_sessions', { ...sessionStore, sessions: updated }).catch(() => {});
          }
        }
      }
      return next();
    }
  }

  return res.status(403).json({
    success: false,
    message: 'Forbidden: Invalid or expired administrative security credentials.'
  });
}

function isFullAdmin(user) {
  return user && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN');
}

function requireFullAdmin(req, res, next) {
  if (isFullAdmin(req.authUser)) return next();
  return res.status(403).json({
    success: false,
    message: 'Forbidden: Full Administrator privileges required.'
  });
}

function requireAdminPermission(permission) {
  return (req, res, next) => {
    if (isFullAdmin(req.authUser)) return next();
    const perms = Array.isArray(req.authUser?.permissions) ? req.authUser.permissions : [];
    if (perms.includes(permission)) return next();
    return res.status(403).json({
      success: false,
      message: `Forbidden: Missing '${permission}' permission.`
    });
  };
}

function scopeUsersForAdmin(req, users) {
  const normal = users.filter(u => !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(u.role));
  if (isFullAdmin(req.authUser)) return normal;
  return normal.filter(u => u.managedById === req.authUser?.id);
}

// Enforce strict administrative authentication on all /api/admin/* endpoints
app.use('/api/admin', requireAdminAuth);

// Admin Overview Analytics
app.get('/api/admin/overview', async (req, res) => {
  const users = await getAllUsers();
  const txs = await getAllTransactions();
  const normalUsers = users.filter(u => !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(u.role));

  const totalDeposits = txs.filter(t => t.type === 'DEPOSIT' && t.status === 'COMPLETED').reduce((sum, t) => sum + t.amount, 0);
  const totalWithdrawals = txs.filter(t => t.type === 'WITHDRAWAL' && t.status === 'COMPLETED').reduce((sum, t) => sum + t.amount, 0);
  const pendingDeposits = txs.filter(t => t.type === 'DEPOSIT' && t.status === 'PENDING').length;
  const pendingWithdrawals = txs.filter(t => t.type === 'WITHDRAWAL' && t.status === 'PENDING').length;

  return res.json({
    success: true,
    overview: {
      totalUsers: normalUsers.length,
      activeUsers: normalUsers.filter(u => u.status === 'active').length,
      blockedUsers: normalUsers.filter(u => u.status === 'blocked').length,
      fundLockedUsers: normalUsers.filter(u => u.fundLocked).length,
      totalDeposits,
      totalWithdrawals,
      pendingRequests: pendingDeposits + pendingWithdrawals,
      pendingDeposits,
      pendingWithdrawals,
      totalOrders: txs.length
    }
  });
});

// Admin: Get All Users (Sub-Admins scoped to assigned users)
app.get('/api/admin/users', requireAdminAuth, async (req, res) => {
  const users = await getAllUsers();
  const settings = await getAppSettings().catch(() => ({}));
  const counts = settings?.deposit_cancel_counts || {};
  const today = new Date().toISOString().slice(0, 10);
  const list = scopeUsersForAdmin(req, users).map((u) => {
    const clean = sanitizeUser(u);
    clean.depositCancelUsed = Number(counts[`${u.id}:${today}`] || 0);
    clean.depositCancelMax = 3;
    return clean;
  });
  return res.json({ success: true, users: list });
});

// Admin: Create User directly (no OTP required)
app.post('/api/admin/users', requireAdminAuth, requireFullAdmin, async (req, res) => {
  try {
    const { fullName, email, mobile, password, inrBalance = 0, usdtBalance = 0 } = req.body || {};
    if (!fullName || !email || !mobile) {
      return res.status(400).json({ success: false, message: 'Full name, email, and mobile are required' });
    }
    const cleanPassword = String(password || 'User@FamPay2026');
    if (cleanPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }
    const existing = await findUserByEmailOrMobile(email);
    if (existing) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists.' });
    }
    const newUser = await createNewUser({
      fullName: String(fullName).trim(),
      email: String(email).trim().toLowerCase(),
      mobile: String(mobile).trim(),
      password: hashPassword(cleanPassword),
      inrBalance: Number(inrBalance) || 0,
      usdtBalance: Number(usdtBalance) || 0,
    });
    return res.json({ success: true, message: 'User created successfully!', user: sanitizeUser(newUser) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to create user' });
  }
});

// ==========================================
// RBAC & SUB-ADMIN MANAGEMENT (PDF §1.3, §3, §6.5)
// ==========================================
const ALLOWED_SUB_ADMIN_PERMS = ['DEPOSIT', 'WITHDRAWAL', 'SUPPORT', 'MARKETING', 'FINANCE'];

app.get('/api/admin/sub-admins', requireFullAdmin, async (req, res) => {
  const users = await getAllUsers();
  const subAdmins = users.filter(u => u.role === 'SUB_ADMIN').map(sanitizeUser);
  const normalUsers = users.filter(u => !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(u.role));
  const enriched = subAdmins.map(sa => ({
    ...sa,
    assignedUserIds: normalUsers.filter(u => u.managedById === sa.id).map(u => u.id),
    assignedCount: normalUsers.filter(u => u.managedById === sa.id).length,
  }));
  return res.json({ success: true, subAdmins: enriched });
});

app.post('/api/admin/sub-admins', requireFullAdmin, async (req, res) => {
  try {
    const { fullName, email, password, permissions = [] } = req.body || {};
    if (!fullName || !email || !password) {
      return res.status(400).json({ success: false, message: 'fullName, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }
    const existing = await findUserByEmailOrMobile(email);
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' });
    }
    const cleanPerms = (Array.isArray(permissions) ? permissions : []).filter(p => ALLOWED_SUB_ADMIN_PERMS.includes(p));
    const subAdmin = await createNewUser({
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      mobile: '',
      password: hashPassword(password),
      role: 'SUB_ADMIN',
      permissions: cleanPerms,
      spinChances: 0
    });
    return res.json({ success: true, message: 'Sub-Admin created successfully!', subAdmin: sanitizeUser(subAdmin) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.patch('/api/admin/sub-admins/:id', requireFullAdmin, async (req, res) => {
  const target = await findUserById(req.params.id);
  if (!target || target.role !== 'SUB_ADMIN') {
    return res.status(404).json({ success: false, message: 'Sub-Admin not found' });
  }
  const { permissions, status, assignedUserIds } = req.body || {};
  const updates = {};
  if (Array.isArray(permissions)) {
    updates.permissions = permissions.filter(p => ALLOWED_SUB_ADMIN_PERMS.includes(p));
  }
  if (status === 'active' || status === 'blocked') {
    updates.status = status;
  }
  const updated = Object.keys(updates).length > 0 ? await updateUserRecord(target.id, updates) : target;

  if (Array.isArray(assignedUserIds)) {
    const allUsers = await getAllUsers();
    for (const u of allUsers) {
      if (['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(u.role)) continue;
      if (assignedUserIds.includes(u.id)) {
        if (u.managedById !== target.id) await updateUserRecord(u.id, { managedById: target.id });
      } else if (u.managedById === target.id) {
        await updateUserRecord(u.id, { managedById: null });
      }
    }
  }
  return res.json({ success: true, message: 'Sub-Admin updated!', subAdmin: sanitizeUser(updated) });
});

app.post('/api/admin/sub-admins/:id/reset-password', requireFullAdmin, async (req, res) => {
  const target = await findUserById(req.params.id);
  if (!target || target.role !== 'SUB_ADMIN') {
    return res.status(404).json({ success: false, message: 'Sub-Admin not found' });
  }
  const { newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
  }
  await updateUserRecord(target.id, { password: hashPassword(String(newPassword)) });
  return res.json({ success: true, message: 'Sub-Admin password reset successfully!' });
});

app.delete('/api/admin/sub-admins/:id', requireFullAdmin, async (req, res) => {
  const target = await findUserById(req.params.id);
  if (!target || target.role !== 'SUB_ADMIN') {
    return res.status(404).json({ success: false, message: 'Sub-Admin not found' });
  }
  await updateUserRecord(target.id, { status: 'blocked', permissions: [] });
  return res.json({ success: true, message: 'Sub-Admin deactivated!' });
});

// ==========================================
// ACTIVE SELL USERS & REWARDS MANAGEMENT (PDF §3.4, §3.20)
// ==========================================
app.get('/api/admin/sell/users', requireAdminAuth, async (req, res) => {
  if (!isFullAdmin(req.authUser) && !(Array.isArray(req.authUser?.permissions) && req.authUser.permissions.includes('SELL_ACCESS'))) {
    return res.status(403).json({ success: false, message: 'Restricted: Sell Access permission required.' });
  }
  const [users, allUpis] = await Promise.all([getAllUsers(), getAllUpiAccounts()]);
  const normalUsers = users.filter(u => !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(u.role));
  const enriched = normalUsers.map(u => {
    const safe = sanitizeUser(u);
    const userAccounts = (allUpis || [])
      .filter(a => a.userId === u.id || a.userId === u.uid)
      .map(a => ({
        id: a.id,
        accountType: a.accountType || 'UPI',
        providerName: a.providerName || a.bankName || 'Tool',
        upiId: a.upiId || '',
        bankName: a.bankName || '',
        accountNumber: a.accountNumber || '',
        ifsc: a.ifsc || '',
        holderName: a.holderName || a.accountHolder || '',
        qrUrl: a.qrUrl || a.qrCodeUrl || '',
        status: a.status || 'PENDING',
        isActive: a.isActive !== false,
        allowForPay: Boolean(a.allowForPay),
        isOnline: a.status === 'APPROVED' && a.isActive !== false,
      }));
    return {
      ...safe,
      autoSellEnabled: Boolean(u.autoSellEnabled),
      autoSellUpdatedAt: u.autoSellUpdatedAt || null,
      upiAccounts: userAccounts,
      upiIds: userAccounts.map(a => a.upiId || a.accountNumber).filter(Boolean)
    };
  });
  return res.json({ success: true, users: enriched });
});

app.post('/api/admin/sell/users/:id/disable', requireAdminAuth, async (req, res) => {
  if (!isFullAdmin(req.authUser) && !(Array.isArray(req.authUser?.permissions) && req.authUser.permissions.includes('SELL_ACCESS'))) {
    return res.status(403).json({ success: false, message: 'Restricted: Sell Access permission required.' });
  }
  const updated = await updateUserRecord(req.params.id, { sellAllowed: false, autoSellEnabled: false, autoSellUpdatedAt: new Date().toISOString() });
  if (!updated) return res.status(404).json({ success: false, message: 'User not found' });
  await addNotification({
    targetType: 'SPECIFIC',
    targetUserId: updated.id,
    title: 'Sell Disabled',
    message: 'Your token sell / cash-out access has been paused by administration.'
  });
  return res.json({ success: true, message: 'User sell access disabled!', user: sanitizeUser(updated) });
});

app.post('/api/admin/sell/users/:id/allow', requireAdminAuth, async (req, res) => {
  if (!isFullAdmin(req.authUser) && !(Array.isArray(req.authUser?.permissions) && req.authUser.permissions.includes('SELL_ACCESS'))) {
    return res.status(403).json({ success: false, message: 'Restricted: Sell Access permission required.' });
  }
  const updated = await updateUserRecord(req.params.id, { sellAllowed: true });
  if (!updated) return res.status(404).json({ success: false, message: 'User not found' });
  await addNotification({
    targetType: 'SPECIFIC',
    targetUserId: updated.id,
    title: 'Sell Access Restored',
    message: 'Your token sell / cash-out access has been restored.'
  });
  return res.json({ success: true, message: 'User sell access restored!', user: sanitizeUser(updated) });
});

// Admin: Put user INR funds in Pending Hold or Release back to Available
app.post('/api/admin/users/:id/pending-hold', requireAdminAuth, async (req, res) => {
  try {
    const { action = 'HOLD', amount, reason = 'Admin Pending Hold' } = req.body || {};
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0 || !isFinite(numAmount)) {
      return res.status(400).json({ success: false, message: 'Valid positive amount is required.' });
    }
    const user = await findUserById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const curInr = Number(user.inrBalance || 0);
    const curPending = Number(user.pendingBalance || 0);

    if (action === 'RELEASE') {
      const releaseAmt = Math.min(numAmount, curPending);
      if (releaseAmt <= 0) {
        return res.status(400).json({ success: false, message: 'No pending hold balance to release.' });
      }
      const nextPending = Math.max(0, curPending - releaseAmt);
      const updated = await updateUserRecord(user.id, {
        inrBalance: curInr + releaseAmt,
        pendingBalance: nextPending
      });
      await resolvePendingHoldTransactions(user.id, releaseAmt, nextPending, reason || 'Released to wallet by Admin');
      await addNotification({
        targetType: 'SPECIFIC',
        targetUserId: user.id,
        title: '✅ Pending Balance Released',
        message: `₹${releaseAmt.toLocaleString('en-IN')} has been released from Pending Hold to your Available Balance.`
      });
      return res.json({ success: true, message: `₹${releaseAmt} released to available balance!`, user: sanitizeUser(updated) });
    }

    // HOLD
    const deductFromAvailable = Math.min(curInr, numAmount);
    const updated = await updateUserRecord(user.id, {
      inrBalance: curInr - deductFromAvailable,
      pendingBalance: curPending + numAmount
    });
    await addTransaction({
      userId: user.id,
      userName: user.fullName || 'FamPay User',
      userEmail: user.email || '',
      type: 'WITHDRAWAL',
      amount: numAmount,
      currency: 'INR',
      method: 'HOLD',
      status: 'PENDING',
      refNumber: `HOLD-${Date.now().toString().slice(-6)}`,
      channelLabel: 'Admin Pending Hold',
      adminNotes: reason
    });
    await addNotification({
      targetType: 'SPECIFIC',
      targetUserId: user.id,
      title: '⏳ Amount Placed in Pending Hold',
      message: `₹${numAmount.toLocaleString('en-IN')} has been placed in Pending Hold by Admin (${reason}).`
    });
    return res.json({ success: true, message: `₹${numAmount} placed in Pending Hold!`, user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Admin: View User's Referral Team (L1, L2, L3 Downline)
app.get('/api/admin/users/:id/team', requireAdminAuth, async (req, res) => {
  try {
    const user = await findUserById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const [allUsers, appSettings] = await Promise.all([getAllUsers(), getAppSettings()]);
    const myCodes = new Set([user.referralCode, user.uid].filter(Boolean).map(c => String(c).toUpperCase()));
    const l1 = myCodes.size > 0 ? allUsers.filter(u => u.id !== user.id && u.referredBy && myCodes.has(u.referredBy.toUpperCase())).map(sanitizeUser) : [];
    const l1Codes = new Set(l1.flatMap(u => [u.referralCode, u.uid].filter(Boolean).map(c => String(c).toUpperCase())));
    const l2 = l1Codes.size > 0 ? allUsers.filter(u => u.id !== user.id && u.referredBy && l1Codes.has(u.referredBy.toUpperCase())).map(sanitizeUser) : [];
    const l2Codes = new Set(l2.flatMap(u => [u.referralCode, u.uid].filter(Boolean).map(c => String(c).toUpperCase())));
    const l3 = l2Codes.size > 0 ? allUsers.filter(u => u.id !== user.id && u.referredBy && l2Codes.has(u.referredBy.toUpperCase())).map(sanitizeUser) : [];
    const rates = {
      l1Percent: Number(appSettings?.referral?.l1Percent ?? 30),
      l2Percent: Number(appSettings?.referral?.l2Percent ?? 10),
      l3Percent: Number(appSettings?.referral?.l3Percent ?? 5),
    };
    return res.json({ success: true, user: sanitizeUser(user), rates, team: { l1, l2, l3 } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Admin: Daily Rewards Ladder & Live Today's Leaderboard
const DEFAULT_DAILY_REWARD_TIERS = [
  { name: 'Tier 1', minAmount: 500, rewardInr: 20 },
  { name: 'Tier 2', minAmount: 2500, rewardInr: 100 },
  { name: 'Tier 3', minAmount: 10000, rewardInr: 500 },
  { name: 'VIP 4', minAmount: 50000, rewardInr: 5000 }
];

function getIstDateKey(value) {
  try {
    const d = value ? new Date(value) : new Date();
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
  } catch {
    return '';
  }
}

app.get('/api/admin/daily-rewards', requireAdminAuth, async (req, res) => {
  try {
    const [settings, users, allTxs] = await Promise.all([
      getAppSettings(),
      getAllUsers(),
      getAllTransactions()
    ]);

    const rawCfg = settings?.dailyRewards || {};
    const tiers = (Array.isArray(rawCfg.tiers) && rawCfg.tiers.length > 0 ? rawCfg.tiers : DEFAULT_DAILY_REWARD_TIERS)
      .map((t, idx) => ({
        name: String(t.name || `Tier ${idx + 1}`).trim(),
        minAmount: Number(t.minAmount ?? 0),
        rewardInr: Number(t.rewardInr ?? 0)
      }))
      .sort((a, b) => a.minAmount - b.minAmount);

    const config = {
      enabled: rawCfg.enabled !== false,
      title: String(rawCfg.title || 'Daily Reward Ladder').trim() || 'Daily Reward Ladder',
      tiers
    };

    const todayKey = getIstDateKey(new Date());
    const depositMap = new Map();
    const rewardTodaySet = new Set();

    for (const tx of allTxs) {
      if (!tx?.userId) continue;
      const txDay = getIstDateKey(tx.createdAt);
      if (txDay !== todayKey) continue;
      if (tx.type === 'DEPOSIT' && tx.status === 'COMPLETED') {
        const cur = depositMap.get(tx.userId) || { amount: 0, count: 0 };
        cur.amount += Number(tx.amountInr ?? tx.amount ?? 0) || 0;
        cur.count += 1;
        depositMap.set(tx.userId, cur);
      }
      if ((tx.type === 'REWARD' || tx.type === 'GIFT') && String(tx.channelLabel || '').toLowerCase().includes('daily')) {
        rewardTodaySet.add(tx.userId);
      }
    }

    const normalUsers = users.filter(u => !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(u.role));
    const leaderboard = normalUsers
      .map((u) => {
        const stats = depositMap.get(u.id) || depositMap.get(u.uid) || { amount: 0, count: 0 };
        const unlocked = [...tiers].reverse().find(t => stats.amount >= t.minAmount) || null;
        return {
          id: u.id,
          uid: u.uid || u.id,
          fullName: u.fullName || 'FamPay User',
          email: u.email || '',
          todayDeposits: Number(stats.amount.toFixed(2)),
          depositCount: stats.count,
          unlockedTier: unlocked ? unlocked.name : null,
          unlockedRewardInr: unlocked ? unlocked.rewardInr : 0,
          creditedToday: rewardTodaySet.has(u.id) || rewardTodaySet.has(u.uid),
        };
      })
      .filter(entry => entry.todayDeposits > 0 || entry.creditedToday)
      .sort((a, b) => b.todayDeposits - a.todayDeposits);

    return res.json({
      success: true,
      dateKey: todayKey,
      config,
      leaderboard
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/admin/daily-rewards', requireAdminAuth, async (req, res) => {
  try {
    const { enabled = true, title = 'Daily Reward Ladder', tiers = [] } = req.body || {};
    const sourceTiers = Array.isArray(tiers) && tiers.length > 0 ? tiers : DEFAULT_DAILY_REWARD_TIERS;
    const sanitizedTiers = sourceTiers
      .slice(0, 6)
      .map((t, idx) => ({
        name: String(t.name || `Tier ${idx + 1}`).trim() || `Tier ${idx + 1}`,
        minAmount: Math.max(1, Number(t.minAmount) || 500),
        rewardInr: Math.max(1, Number(t.rewardInr) || 10)
      }))
      .sort((a, b) => a.minAmount - b.minAmount);

    const payload = {
      enabled: Boolean(enabled),
      title: String(title || 'Daily Reward Ladder').trim() || 'Daily Reward Ladder',
      tiers: sanitizedTiers
    };
    await updateAppSetting('dailyRewards', payload);
    return res.json({ success: true, message: 'Daily Rewards Leaderboard settings saved!', config: payload });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.post('/api/admin/rewards', requireAdminAuth, async (req, res) => {
  try {
    const { targetType = 'ONE', targetIdentifier = '', amount, reason = 'Admin Reward Bonus' } = req.body || {};
    const numAmount = Number(amount);
    if (isNaN(numAmount) || !isFinite(numAmount) || numAmount < 0.01 || numAmount > 100000) {
      return res.status(400).json({ success: false, message: 'Reward amount must be between ₹0.01 and ₹100,000.' });
    }
    const users = await getAllUsers();
    const activeUsers = users.filter(u => !['ADMIN', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(u.role) && u.status === 'active');

    let recipients = [];
    if (targetType === 'ALL') {
      recipients = activeUsers;
    } else {
      const cleanIdent = String(targetIdentifier || '').trim().toLowerCase();
      const found = activeUsers.find(u =>
        u.id.toLowerCase() === cleanIdent ||
        (u.uid && u.uid.toLowerCase() === cleanIdent) ||
        (u.email && u.email.toLowerCase() === cleanIdent)
      );
      if (!found) {
        return res.status(404).json({ success: false, message: 'Target active user not found (check User ID or Email).' });
      }
      recipients = [found];
    }

    for (const u of recipients) {
      await updateUserRecord(u.id, { inrBalance: Number(u.inrBalance || 0) + numAmount });
      await addTransaction({
        userId: u.id,
        userName: u.fullName,
        userEmail: u.email,
        type: 'REWARD',
        amount: numAmount,
        currency: 'INR',
        method: 'ADMIN_REWARD',
        status: 'COMPLETED',
        refNumber: `REW-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        channelLabel: String(reason).trim() || 'Admin Reward Bonus'
      });
      await addNotification({
        targetType: 'SPECIFIC',
        targetUserId: u.id,
        title: '🎁 Congratulations! Reward Credited',
        message: `You received ₹${numAmount.toLocaleString('en-IN')} reward: ${String(reason).trim() || 'Admin Reward Bonus'}`
      });
    }

    return res.json({
      success: true,
      message: `Reward of ₹${numAmount.toLocaleString('en-IN')} credited to ${recipients.length} user(s)!`,
      count: recipients.length
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/admin/rewards/history', requireAdminAuth, async (req, res) => {
  const allTxs = await getAllTransactions();
  const rewards = allTxs.filter(t => t.type === 'REWARD' || t.type === 'GIFT');
  return res.json({ success: true, rewards });
});

// Admin: 1-Click Fund Lock / Unlock (with optional QR Unlock Payment Requirement)
app.put('/api/admin/users/:id/fund-lock', async (req, res) => {
  const { isLocked, unlockRequirement } = req.body || {};
  const locked = Boolean(isLocked);

  let nextUnlockReq = null;
  if (locked && unlockRequirement && unlockRequirement.enabled) {
    const amt = Math.max(1, Number(unlockRequirement.amount || 500));
    const upiId = String(unlockRequirement.upiId || '').trim();
    const receiverName = String(unlockRequirement.receiverName || 'The FamPay').trim();
    const rawQr = String(unlockRequirement.qrUrl || '').trim();
    const qrUrl = rawQr || (upiId
      ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(`upi://pay?pa=${upiId}&pn=${receiverName}&am=${amt}&cu=INR`)}`
      : '');
    nextUnlockReq = {
      enabled: true,
      amount: amt,
      upiId,
      receiverName,
      qrUrl,
      note: String(unlockRequirement.note || '').trim(),
      status: 'REQUIRED',
      updatedAt: new Date().toISOString()
    };
  }

  const updates = { fundLocked: locked };
  if (!locked) {
    updates.unlockRequirement = null;
  } else if (unlockRequirement !== undefined) {
    updates.unlockRequirement = nextUnlockReq;
  }

  const updated = await updateUserRecord(req.params.id, updates);
  if (!updated) return res.status(404).json({ success: false, message: 'User not found' });

  logAdminAction(
    req,
    locked ? (nextUnlockReq ? 'FUND_LOCK_QR' : 'FUND_LOCK') : 'FUND_UNLOCK',
    updated.id,
    updated.fullName || updated.uid || updated.id,
    locked
      ? (nextUnlockReq ? `Locked funds with ₹${nextUnlockReq.amount} QR unlock requirement` : 'Locked user funds (Normal)')
      : 'Unlocked user funds'
  );

  if (locked) {
    const unlockMsg = nextUnlockReq
      ? `Your account funds are locked. Pay ₹${nextUnlockReq.amount.toLocaleString('en-IN')} in Verification Tasks and upload payment proof to unlock.`
      : 'Your account funds have been locked by administration. Complete verification tasks to unlock.';
    await addNotification({
      targetType: 'SPECIFIC',
      targetUserId: updated.id,
      title: '🔒 Funds Locked',
      message: unlockMsg
    });
  }

  return res.json({
    success: true,
    message: `User funds successfully ${locked ? 'LOCKED' : 'UNLOCKED'}!`,
    user: sanitizeUser(updated)
  });
});

// Admin: Change / Set User PIN or Unlock & Clear PIN
app.put('/api/admin/users/:id/reset-pin', async (req, res) => {
  const rawNewPin = req.body?.newPin !== undefined && req.body?.newPin !== null ? String(req.body.newPin).trim() : '';
  const hasExplicitPin = rawNewPin.length > 0;
  if (hasExplicitPin && !/^\d{4}$/.test(rawNewPin)) {
    return res.status(400).json({ success: false, message: 'New Security PIN must be exactly 4 digits.' });
  }
  const updated = await updateUserRecord(req.params.id, {
    transactionPin: hasExplicitPin ? rawNewPin : '',
    pinConfigured: hasExplicitPin,
    pinLocked: false,
    pinAttempts: 0,
    pinAttemptWindowStart: null,
    pinLockedUntil: null
  });
  if (!updated) return res.status(404).json({ success: false, message: 'User not found' });

  await addNotification({
    targetType: 'SPECIFIC',
    targetUserId: updated.id,
    title: hasExplicitPin ? '🔑 Security PIN Updated By Admin' : '🔑 Security PIN Reset By Admin',
    message: hasExplicitPin
      ? `Your Security PIN has been updated by Admin to ${rawNewPin}. Keep it confidential.`
      : 'Your Security PIN lock has been cleared. Tap Security PIN in the app to set up a new 4-digit PIN.'
  });

  return res.json({
    success: true,
    message: hasExplicitPin
      ? `PIN changed to ${rawNewPin} and lock cleared!`
      : 'PIN unlocked & cleared so user can set a new Security PIN!',
    user: sanitizeUser(updated)
  });
});

// Admin: Reset Daily Deposit Order Cancel Limit (3/day)
app.put('/api/admin/users/:id/reset-cancel-limit', requireAdminAuth, async (req, res) => {
  const target = await findUserById(req.params.id);
  if (!target) return res.status(404).json({ success: false, message: 'User not found' });
  const cancelInfo = await resetUserDailyCancelLimit(target.id);
  await addNotification({
    targetType: 'SPECIFIC',
    targetUserId: target.id,
    title: '🔄 Deposit Cancel Limit Reset',
    message: 'Your daily deposit order cancel limit (3/3) has been reset by Admin.'
  }).catch(() => {});
  return res.json({
    success: true,
    message: `Deposit cancel limit reset to 0/3 for ${target.fullName || target.uid || target.id}!`,
    cancelInfo
  });
});

// Admin: 1-Click Toggle Sell Allowed
app.put('/api/admin/users/:id/sell-toggle', async (req, res) => {
  const { sellAllowed } = req.body;
  const isAllowed = Boolean(sellAllowed);
  const updated = await updateUserRecord(
    req.params.id,
    isAllowed
      ? { sellAllowed: true }
      : { sellAllowed: false, autoSellEnabled: false, autoSellUpdatedAt: new Date().toISOString() }
  );
  if (!updated) return res.status(404).json({ success: false, message: 'User not found' });

  await addNotification({
    targetType: 'SPECIFIC',
    targetUserId: updated.id,
    title: isAllowed ? '✅ Selling Resumed' : '⚠️ Token Selling Paused',
    message: isAllowed 
      ? 'Token selling permission has been activated on your account.'
      : 'Token selling permission has been paused on your account by administration.'
  });

  return res.json({
    success: true,
    message: `Selling permission ${isAllowed ? 'ENABLED' : 'PAUSED'} for user!`,
    user: sanitizeUser(updated)
  });
});

// Admin: 1-Click Toggle Deposit Allowed
app.put('/api/admin/users/:id/deposit-toggle', async (req, res) => {
  const { depositAllowed } = req.body;
  const isAllowed = Boolean(depositAllowed);
  const updated = await updateUserRecord(req.params.id, { depositAllowed: isAllowed });
  if (!updated) return res.status(404).json({ success: false, message: 'User not found' });

  await addNotification({
    targetType: 'SPECIFIC',
    targetUserId: updated.id,
    title: isAllowed ? '✅ Deposits Resumed' : '⚠️ Deposits Paused',
    message: isAllowed 
      ? 'Deposit facility has been resumed on your account.'
      : 'Deposit facility has been temporarily paused on your account by administration.'
  });

  return res.json({
    success: true,
    message: `Deposit permission ${isAllowed ? 'ALLOWED' : 'PAUSED'} for user!`,
    user: sanitizeUser(updated)
  });
});

// Admin: 1-Click Toggle Account Pause
app.put('/api/admin/users/:id/account-pause', async (req, res) => {
  const { accountPaused } = req.body;
  const isPaused = Boolean(accountPaused);
  const updated = await updateUserRecord(req.params.id, { 
    accountPaused: isPaused,
    status: isPaused ? 'paused' : 'active'
  });
  if (!updated) return res.status(404).json({ success: false, message: 'User not found' });

  await addNotification({
    targetType: 'SPECIFIC',
    targetUserId: updated.id,
    title: isPaused ? '⏸️ Account Status: Paused' : '▶️ Account Status: Active',
    message: isPaused 
      ? 'Your account operations are temporarily paused by administration.' 
      : 'Your account has been resumed by administration. You can now trade and transact normally.'
  });

  return res.json({
    success: true,
    message: `User account is now ${isPaused ? 'PAUSED' : 'ACTIVE'}!`,
    user: sanitizeUser(updated)
  });
});

// Admin: Balance Adjustment & Direct Gift Funds
app.put('/api/admin/users/:id/balance', async (req, res) => {
  const { inrBalance, usdtBalance, tokenBalance, isGift, giftAmount, giftNote, fullName, referredBy, referralCode, referralEarnings } = req.body;
  const user = await findUserById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  const oldInr = Number(user.inrBalance || 0);
  const oldUsdt = Number(user.usdtBalance || 0);

  const updates = {};
  if (inrBalance !== undefined) updates.inrBalance = Number(inrBalance);
  if (usdtBalance !== undefined) updates.usdtBalance = Number(usdtBalance);
  if (tokenBalance !== undefined) updates.tokenBalance = Number(tokenBalance);
  if (req.body.spinChances !== undefined) updates.spinChances = Number(req.body.spinChances);
  if (typeof fullName === 'string' && fullName.trim()) updates.fullName = fullName.trim();
  if (referredBy !== undefined) {
    const cleanRefBy = String(referredBy || '').trim().toUpperCase();
    updates.referredBy = cleanRefBy || null;
  }
  if (typeof referralCode === 'string' && referralCode.trim()) {
    updates.referralCode = referralCode.trim().toUpperCase();
  }
  if (referralEarnings !== undefined && !isNaN(Number(referralEarnings))) {
    updates.referralEarnings = Number(referralEarnings);
  }

  // If specific gift addition was passed
  if (isGift && giftAmount && Number(giftAmount) > 0) {
    updates.inrBalance = oldInr + Number(giftAmount);
  }

  const updated = await updateUserRecord(req.params.id, updates);
  if (!updated) return res.status(404).json({ success: false, message: 'User not found' });

  logAdminAction(
    req,
    isGift ? 'GIFT_FUNDS' : 'BALANCE_ADJUST',
    updated.id,
    updated.fullName || updated.uid || updated.id,
    isGift
      ? `Gifted ₹${giftAmount} (${giftNote || 'Bonus'})`
      : `Updated user fields: ${Object.keys(updates).join(', ')}`
  );

  // Calculate if INR funds were added
  const creditedInr = (updates.inrBalance !== undefined && updates.inrBalance > oldInr)
    ? updates.inrBalance - oldInr
    : (isGift && giftAmount ? Number(giftAmount) : 0);

  const creditedUsdt = (updates.usdtBalance !== undefined && updates.usdtBalance > oldUsdt)
    ? updates.usdtBalance - oldUsdt
    : 0;

  // If INR funds were added, record transaction and send user gift notification
  if (creditedInr > 0) {
    const giftTitle = '🎁 Surprise Gift Credited!';
    const giftMsg = giftNote || `Congratulations! A gift bonus of ₹${creditedInr.toLocaleString('en-IN')} has been credited directly to your Fast Pay wallet!`;

    // 1. Add Completed Reward Transaction
    await addTransaction({
      userId: updated.id,
      userName: updated.fullName,
      userEmail: updated.email,
      type: 'REWARD',
      amount: creditedInr,
      currency: 'INR',
      method: 'GIFT_BONUS',
      status: 'COMPLETED',
      refNumber: `GIFT-${Math.floor(100000 + Math.random() * 900000)}`,
      channelLabel: 'Admin Gift Reward 🎁'
    });

    // 2. Add Notification for User
    await addNotification({
      targetType: 'SPECIFIC',
      targetUserId: updated.id,
      title: giftTitle,
      message: giftMsg
    });
  }

  // If USDT funds were added
  if (creditedUsdt > 0) {
    await addTransaction({
      userId: updated.id,
      userName: updated.fullName,
      userEmail: updated.email,
      type: 'REWARD',
      amount: creditedUsdt,
      currency: 'USDT',
      method: 'GIFT_BONUS',
      status: 'COMPLETED',
      refNumber: `GIFT-${Math.floor(100000 + Math.random() * 900000)}`,
      channelLabel: 'USDT Gift Reward 🎁'
    });

    await addNotification({
      targetType: 'SPECIFIC',
      targetUserId: updated.id,
      title: '🎁 USDT Reward Credited!',
      message: `Congratulations! A reward of $${creditedUsdt} USDT has been credited to your wallet!`
    });
  }

  return res.json({
    success: true,
    message: creditedInr > 0 ? `Gift of ₹${creditedInr.toLocaleString('en-IN')} added and notification sent!` : 'User balance adjusted successfully!',
    user: sanitizeUser(updated)
  });
});

// Admin: Direct Fund Transfer / Adjustment with Explicit Transaction Type & Status
app.post('/api/admin/users/:id/fund-adjust', async (req, res) => {
  try {
    const {
      direction = 'CREDIT',
      currency = 'INR',
      amount,
      txType = 'TRANSFER',
      txStatus = 'COMPLETED',
      note = '',
    } = req.body || {};

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Enter a valid positive amount.' });
    }

    const cleanDir = String(direction).toUpperCase() === 'DEBIT' ? 'DEBIT' : 'CREDIT';
    const cleanCurrency = String(currency).toUpperCase() === 'USDT' ? 'USDT' : 'INR';
    const allowedTypes = ['TRANSFER', 'DEPOSIT', 'REFUND', 'ADJUSTMENT', 'REWARD', 'WITHDRAWAL'];
    const cleanType = allowedTypes.includes(String(txType).toUpperCase()) ? String(txType).toUpperCase() : 'TRANSFER';
    const allowedStatuses = ['COMPLETED', 'FAILED', 'PENDING'];
    const cleanStatus = allowedStatuses.includes(String(txStatus).toUpperCase()) ? String(txStatus).toUpperCase() : 'COMPLETED';

    const user = await findUserById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const field = cleanCurrency === 'USDT' ? 'usdtBalance' : 'inrBalance';
    const currentBal = Number(user[field] || 0);
    let updatedUser = user;

    if (cleanStatus === 'COMPLETED') {
      if (cleanDir === 'DEBIT' && currentBal < numAmount) {
        return res.status(400).json({
          success: false,
          message: `Insufficient ${cleanCurrency} balance (current: ${currentBal}).`,
        });
      }
      const nextBal = cleanDir === 'DEBIT'
        ? Number((currentBal - numAmount).toFixed(2))
        : Number((currentBal + numAmount).toFixed(2));
      updatedUser = await updateUserRecord(user.id, { [field]: nextBal });
    }

    const typeLabelMap = {
      TRANSFER: cleanDir === 'DEBIT' ? 'Fund Transfer (Debit)' : 'Fund Transfer',
      DEPOSIT: 'Deposit',
      REFUND: 'Refund',
      ADJUSTMENT: cleanDir === 'DEBIT' ? 'Fund Adjustment (Debit)' : 'Fund Adjustment',
      REWARD: 'Bonus / Reward',
      WITHDRAWAL: 'Withdrawal',
    };
    const prefixMap = {
      TRANSFER: 'TRF',
      DEPOSIT: 'DEP',
      REFUND: 'RFD',
      ADJUSTMENT: 'ADJ',
      REWARD: 'REW',
      WITHDRAWAL: 'WDR',
    };
    const refNumber = `${prefixMap[cleanType] || 'TXN'}-${Math.floor(100000 + Math.random() * 900000)}`;
    const cleanNote = String(note || '').trim();
    const channelLabel = cleanNote
      ? `${typeLabelMap[cleanType]} • ${cleanNote}`
      : typeLabelMap[cleanType];

    const tx = await addTransaction({
      userId: user.id,
      userName: user.fullName || user.uid || user.id,
      userEmail: user.email || '',
      type: cleanType,
      amount: numAmount,
      currency: cleanCurrency,
      method: cleanDir === 'DEBIT' ? 'ADMIN_DEBIT' : 'ADMIN_CREDIT',
      status: cleanStatus,
      refNumber,
      channelLabel,
      adminNotes: cleanNote || `${typeLabelMap[cleanType]} (${cleanStatus}) by Admin`,
    });

    const formattedAmt = cleanCurrency === 'USDT'
      ? `$${numAmount} USDT`
      : `₹${numAmount.toLocaleString('en-IN')}`;
    const statusText = cleanStatus === 'COMPLETED' ? 'Success' : cleanStatus === 'FAILED' ? 'Failed' : 'Pending';
    await addNotification({
      targetType: 'SPECIFIC',
      targetUserId: user.id,
      title: `${typeLabelMap[cleanType]} • ${statusText}`,
      message: `${typeLabelMap[cleanType]} of ${formattedAmt} (${statusText})${cleanNote ? ` — ${cleanNote}` : ''}. Ref: ${refNumber}`,
    });

    logAdminAction(
      req,
      'FUND_ADJUST',
      user.id,
      user.fullName || user.uid || user.id,
      `${cleanDir} ${formattedAmt} as ${cleanType} (${cleanStatus})${cleanNote ? ` • ${cleanNote}` : ''}`
    );

    return res.json({
      success: true,
      message: `${typeLabelMap[cleanType]} (${formattedAmt} • ${statusText}) recorded!`,
      user: sanitizeUser(updatedUser),
      transaction: tx,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to adjust funds' });
  }
});

// Admin: Block / Unblock User
app.put('/api/admin/users/:id/status', async (req, res) => {
  const { status } = req.body;
  const newStatus = status || 'active';
  const updated = await updateUserRecord(req.params.id, { 
    status: newStatus,
    accountPaused: newStatus === 'paused'
  });
  if (!updated) return res.status(404).json({ success: false, message: 'User not found' });

  if (newStatus === 'blocked') {
    await addNotification({
      targetType: 'SPECIFIC',
      targetUserId: updated.id,
      title: '⚠️ Security Alert: Account Blocked',
      message: 'Your account has been restricted by administration. Please contact helpdesk support.'
    });
  } else if (newStatus === 'active') {
    await addNotification({
      targetType: 'SPECIFIC',
      targetUserId: updated.id,
      title: '✅ Account Restored',
      message: 'Your account is active. You have full access to exchange and trading features.'
    });
  }

  return res.json({ success: true, message: `User status set to ${newStatus.toUpperCase()}`, user: sanitizeUser(updated) });
});

// Admin: All Transactions
app.get('/api/admin/transactions', async (req, res) => {
  const txs = await getAllTransactions();
  return res.json({ success: true, transactions: txs });
});

// Admin: Approve / Reject Transaction
app.put('/api/admin/transactions/:id/status', async (req, res) => {
  const { status, adminNotes } = req.body;
  const tx = await updateTransactionStatus(req.params.id, status, adminNotes);
  if (!tx) return res.status(404).json({ success: false, message: 'Transaction not found' });
  return res.json({
    success: true,
    message: `Transaction ${req.params.id} marked as ${status}!`,
    transaction: tx
  });
});

// Admin: Payment Channels (CRUD)
app.get('/api/admin/channels', async (req, res) => {
  const channels = await getAllPaymentChannels();
  return res.json({ success: true, channels });
});

app.post('/api/admin/channels', async (req, res) => {
  const channel = await addPaymentChannel(req.body);
  return res.json({ success: true, message: 'Payment channel added successfully!', channel });
});

app.put('/api/admin/channels/:id', async (req, res) => {
  const updated = await updatePaymentChannel(req.params.id, req.body);
  if (!updated) return res.status(404).json({ success: false, message: 'Channel not found' });
  return res.json({ success: true, message: 'Payment channel updated!', channel: updated });
});

app.delete('/api/admin/channels/:id', async (req, res) => {
  await deletePaymentChannel(req.params.id);
  return res.json({ success: true, message: 'Channel deleted successfully!' });
});

// Admin: Tasks & Submissions
app.get('/api/admin/tasks', async (req, res) => {
  const tasks = await getAllTasks();
  const submissions = await getAllTaskSubmissions();
  return res.json({ success: true, tasks, submissions });
});

app.post('/api/admin/tasks', async (req, res) => {
  const task = await addTask(req.body);
  return res.json({ success: true, message: 'Task created!', task });
});

app.put('/api/admin/tasks/:id', async (req, res) => {
  const updated = await updateTask(req.params.id, req.body || {});
  if (!updated) return res.status(404).json({ success: false, message: 'Task not found' });
  return res.json({ success: true, message: 'Task updated!', task: updated });
});

app.delete('/api/admin/tasks/:id', async (req, res) => {
  await deleteTask(req.params.id);
  return res.json({ success: true, message: 'Task deleted!' });
});

app.put('/api/admin/submissions/:id/status', async (req, res) => {
  const { status } = req.body;
  const sub = await updateTaskSubmissionStatus(req.params.id, status);
  if (!sub) return res.status(404).json({ success: false, message: 'Submission not found' });
  return res.json({ success: true, message: `Submission marked as ${status}!`, submission: sub });
});

// Admin: Update Settings & Live Rates
app.get('/api/admin/settings', async (req, res) => {
  const settings = await getAppSettings();
  return res.json({ success: true, settings });
});

app.put('/api/admin/settings', async (req, res) => {
  try {
    const body = req.body || {};
    
    // Normalize support links if provided
    if (body.support && typeof body.support === 'object') {
      const wa = body.support.whatsapp || body.support.whatsappSupport || '';
      const tgChannel = body.support.telegramChannel || '';
      const tgSupport = body.support.telegramSupport || '';
      body.support.whatsapp = wa;
      body.support.whatsappSupport = wa;
      body.support.telegramChannel = tgChannel || tgSupport;
      body.support.telegramSupport = tgSupport || tgChannel;
    }

    // Preserve adminCredentialsCustomized flag if general settings are updated
    if (body.general && typeof body.general === 'object') {
      const existingSettings = await getAppSettings();
      if (existingSettings?.general?.adminCredentialsCustomized) {
        body.general.adminCredentialsCustomized = true;
      }
    }

    // Save all provided setting categories dynamically
    for (const [key, val] of Object.entries(body)) {
      if (val !== undefined && val !== null) {
        await updateAppSetting(key, val);
      }
    }

    const updatedSettings = await getAppSettings();
    logAdminAction(
      req,
      'SETTINGS_UPDATE',
      '',
      'Platform Settings',
      `Updated settings sections: ${Object.keys(body).join(', ')}`
    );
    return res.json({ success: true, message: 'Settings saved to Supabase!', settings: updatedSettings });
  } catch (err) {
    console.error('Update admin settings error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Admin: Get & Update SuperAdmin Account Email / Password
app.get('/api/admin/account', async (req, res) => {
  const adminUser = await findUserById('USR-ADMIN');
  if (!adminUser) {
    return res.status(404).json({ success: false, message: 'Admin account not found' });
  }
  return res.json({
    success: true,
    admin: sanitizeUser(adminUser),
  });
});

app.put('/api/admin/account', async (req, res) => {
  try {
    const { currentPassword, newEmail, newPassword } = req.body || {};
    const adminUser = await findUserById('USR-ADMIN');
    if (!adminUser) {
      return res.status(404).json({ success: false, message: 'Admin account not found' });
    }

    if (!currentPassword || !verifyPassword(currentPassword, adminUser.password)) {
      return res.status(401).json({ success: false, message: 'Current security password is incorrect.' });
    }

    const updates = {};
    const trimmedEmail = typeof newEmail === 'string' ? newEmail.trim().toLowerCase() : '';
    if (trimmedEmail && trimmedEmail !== String(adminUser.email || '').toLowerCase()) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        return res.status(400).json({ success: false, message: 'Please enter a valid admin email address.' });
      }
      const existingOwner = await findUserByEmailOrMobile(trimmedEmail);
      if (existingOwner && existingOwner.id !== 'USR-ADMIN') {
        return res.status(409).json({ success: false, message: 'That email is already used by another account.' });
      }
      updates.email = trimmedEmail;
    }

    if (typeof newPassword === 'string' && newPassword.trim().length > 0) {
      if (newPassword.trim().length < 6) {
        return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
      }
      updates.password = hashPassword(newPassword.trim());
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'Enter a new email or a new password to update.' });
    }

    const updatedAdmin = await updateUserRecord('USR-ADMIN', updates);
    const currentSettings = await getAppSettings();
    const currentGeneral = currentSettings?.general || {};
    await updateAppSetting('general', {
      ...currentGeneral,
      adminCredentialsCustomized: true,
    });

    const token = issueAuthToken(updatedAdmin);
    await recordAdminSession(updatedAdmin, token, req);

    return res.json({
      success: true,
      message: 'Admin credentials updated successfully!',
      admin: sanitizeUser(updatedAdmin),
      token,
    });
  } catch (err) {
    console.error('Update admin account error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Admin: Active Sessions / Devices List
app.get('/api/admin/sessions', async (req, res) => {
  try {
    const settings = await getAppSettings();
    const store = settings?.admin_sessions || {};
    const currentJti = req.authPayload?.jti || null;
    const sessions = (Array.isArray(store.sessions) ? store.sessions : []).map(s => ({
      ...s,
      isCurrent: Boolean(currentJti && s.jti === currentJti),
    }));
    return res.json({ success: true, currentJti, sessions });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Admin: Logout All Devices
app.post('/api/admin/sessions/logout-all', async (req, res) => {
  try {
    await updateAppSetting('admin_sessions', {
      sessions: [],
      revokedBefore: Date.now(),
      revokedJtis: [],
    });
    return res.json({ success: true, message: 'All active admin devices have been logged out.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Admin: Revoke Single Device Session
app.delete('/api/admin/sessions/:jti', async (req, res) => {
  try {
    const { jti } = req.params;
    const settings = await getAppSettings();
    const store = settings?.admin_sessions || { sessions: [], revokedBefore: 0, revokedJtis: [] };
    const nextSessions = (Array.isArray(store.sessions) ? store.sessions : []).filter(s => s.jti !== jti);
    const nextRevoked = [...new Set([...(Array.isArray(store.revokedJtis) ? store.revokedJtis : []), jti])].slice(-100);
    await updateAppSetting('admin_sessions', {
      ...store,
      sessions: nextSessions,
      revokedJtis: nextRevoked,
    });
    return res.json({ success: true, message: 'Device session logged out.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Admin: Broadcast Notifications
app.post('/api/admin/broadcast', async (req, res) => {
  const { title, message, targetType = 'ALL', targetUserId = null } = req.body;
  if (!title || !message) return res.status(400).json({ success: false, message: 'Title and message required' });

  const notif = await addNotification({ title, message, targetType, targetUserId });
  return res.json({ success: true, message: 'Notification broadcasted!', notification: notif });
});

// Admin: Broadcast History
app.get('/api/admin/broadcast-history', async (req, res) => {
  const notifs = await getAllNotifications();
  return res.json({ success: true, notifications: notifs });
});

// Admin: Delete Broadcast
app.delete('/api/admin/broadcast/:id', async (req, res) => {
  await deleteNotification(req.params.id);
  return res.json({ success: true, message: 'Notification deleted successfully!' });
});

// ==========================================
// 8. TOOL TAB: UPI & PROVIDER ACCOUNTS
// ==========================================
async function userHasUsdtDeposit(userId) {
  const [user, txs, orders] = await Promise.all([
    findUserById(userId),
    getAllTransactions(),
    getAllDepositOrders()
  ]);
  if (Number(user?.usdtBalance || 0) > 0) return true;
  const uidSet = new Set([userId, user?.id, user?.uid].filter(Boolean));
  const hasUsdtTx = (txs || []).some(
    (t) =>
      uidSet.has(t.userId) &&
      t.type === 'DEPOSIT' &&
      String(t.currency || '').toUpperCase() === 'USDT' &&
      t.status === 'COMPLETED'
  );
  if (hasUsdtTx) return true;
  return (orders || []).some(
    (o) =>
      uidSet.has(o.userId) &&
      o.status === 'APPROVED' &&
      (String(o.currency || '').toUpperCase() === 'USDT' || String(o.mode || '').toUpperCase() === 'CRYPTO')
  );
}

app.get('/api/tool/accounts', requireUserAuth, async (req, res) => {
  const { userId } = req.query;
  if (!userId) return res.status(400).json({ success: false, message: 'userId is required' });
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const [accounts, latestAuthSession, settings, hasUsdtDeposit] = await Promise.all([
    getUserUpiAccounts(userId),
    getLatestUserUpiAuthSession(userId),
    getAppSettings(),
    userHasUsdtDeposit(userId)
  ]);
  const providerCfg = getUpiAuthProviderConfig();
  const bankOnlyForUsdtSellers = settings?.rates?.bankOnlyForUsdtSellers !== false;
  return res.json({
    success: true,
    accounts,
    latestAuthSession,
    appAuthMode: providerCfg.mode,
    appAuthProvider: providerCfg.provider,
    bankOnlyForUsdtSellers,
    hasUsdtDeposit
  });
});

async function finalizeUpiAuthSession(session, outcome) {
  if (!session) return null;
  if (session.status === 'VERIFIED' || session.status === 'FAILED') {
    const existingAccounts = await getUserUpiAccounts(session.userId);
    const linked = session.accountId ? existingAccounts.find(a => a.id === session.accountId) : null;
    return { session, account: linked || null };
  }

  const now = new Date().toISOString();
  if (outcome.verified) {
    const cleanUpi = String(outcome.upiId || session.requestedUpiId || '').trim();
    const cleanHolder = String(outcome.holderName || session.holderName || 'Verified User').trim();
    const cleanMobile = String(outcome.mobile || session.mobile || '').trim();

    if (!cleanUpi || !/^[\w.-]+@[\w.-]{2,}$/.test(cleanUpi)) {
      const failedSession = await updateUpiAuthSession(session.sessionId, {
        status: 'FAILED',
        failureReason: 'Provider response did not include a valid UPI ID (VPA).'
      });
      return { session: failedSession, account: null };
    }

    const account = await upsertVerifiedAppAuthAccount({
      userId: session.userId,
      relinkAccountId: session.relinkAccountId || null,
      accountType: session.accountType || 'UPI',
      upiId: cleanUpi,
      holderName: cleanHolder,
      mobile: cleanMobile,
      merchantName: session.merchantName || '',
      providerId: session.providerId || '',
      providerName: session.providerName || 'UPI App',
      providerLogoUrl: session.providerLogoUrl || '',
      authSessionId: session.sessionId,
      utr: outcome.utr || '',
      status: 'APPROVED',
      adminNotes: `Verified via ${session.providerName || 'UPI App'} (${session.mode})`
    });

    const updatedSession = await updateUpiAuthSession(session.sessionId, {
      status: 'VERIFIED',
      upiId: account.upiId,
      holderName: account.holderName,
      mobile: account.mobile,
      utr: outcome.utr || '',
      accountId: account.id,
      verifiedAt: now
    });

    await addNotification({
      title: '✅ Tool Verified & Online',
      message: `${session.providerName || 'UPI App'} (${account.upiId}) verified and is now Online!`,
      targetType: 'SPECIFIC',
      targetUserId: session.userId
    });

    return { session: updatedSession, account };
  }

  const reason = outcome.failureReason || 'User declined or authorization failed in UPI app.';
  const failedSession = await updateUpiAuthSession(session.sessionId, {
    status: 'FAILED',
    failureReason: reason
  });

  if (session.relinkAccountId) {
    await updateUpiAccountStatus(session.relinkAccountId, 'REJECTED', reason);
  }

  await addNotification({
    title: '⚠️ Tool Verification Failed',
    message: `${session.providerName || 'UPI App'} authentication failed: ${reason}`,
    targetType: 'SPECIFIC',
    targetUserId: session.userId
  });

  return { session: failedSession, account: null };
}

app.post('/api/tool/app-auth/initiate', requireUserAuth, async (req, res) => {
  try {
    const {
      userId,
      providerId = '',
      accountType = 'UPI',
      relinkAccountId = null,
      mobile = '',
      merchantName = '',
      returnUrl = ''
    } = req.body || {};

    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId is required' });
    }
    if (!assertSelfOrAdmin(req, res, userId)) return;

    const user = await findUserById(userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const config = await getDepositConfig();
    const tools = config.partnerTools || [];
    const chosenTool = tools.find(t => t.id === providerId) || tools[0] || {
      id: providerId || 'upi',
      name: req.body?.providerName || 'UPI App',
      upiScheme: 'upi://pay',
      logoUrl: ''
    };

    const cleanType = String(accountType || 'UPI').toUpperCase();
    if (cleanType === 'BANK') {
      return res.status(400).json({ success: false, message: 'App Authentication supports UPI / Business UPI tools only.' });
    }

    const sessionId = `AUTH-${Date.now().toString().slice(-7)}${Math.floor(100 + Math.random() * 900)}`;
    const sessionToken = signSessionToken(sessionId, userId);

    const providerInit = await initiateProviderUpiAuth({
      sessionId,
      user,
      providerTool: chosenTool,
      accountType: cleanType,
      returnUrl
    });

    const cleanMobile = String(mobile || user.mobile || '').replace(/\D/g, '').slice(-10);
    const sessionRecord = {
      sessionId,
      sessionToken,
      userId,
      relinkAccountId: relinkAccountId || null,
      accountType: cleanType,
      providerId: chosenTool.id,
      providerName: chosenTool.name,
      providerLogoUrl: chosenTool.logoUrl || '',
      upiScheme: chosenTool.upiScheme || 'upi://pay',
      holderName: user.fullName || 'FamPay Member',
      mobile: cleanMobile,
      merchantName: cleanType === 'UPI_BUSINESS' ? String(merchantName || '').trim() : '',
      mode: providerInit.mode,
      provider: providerInit.provider,
      providerRefId: providerInit.providerRefId,
      intentUrl: providerInit.intentUrl,
      appLinks: providerInit.appLinks,
      razorpayOrder: providerInit.razorpayOrder || null,
      status: 'PENDING_AUTH',
      failureReason: '',
      accountId: null,
      expiresAt: providerInit.expiresAt,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await createUpiAuthSession(sessionRecord);

    return res.json({
      success: true,
      session: {
        sessionId: sessionRecord.sessionId,
        sessionToken: sessionRecord.sessionToken,
        providerId: sessionRecord.providerId,
        providerName: sessionRecord.providerName,
        providerLogoUrl: sessionRecord.providerLogoUrl,
        accountType: sessionRecord.accountType,
        mode: sessionRecord.mode,
        provider: sessionRecord.provider,
        intentUrl: sessionRecord.intentUrl,
        appLinks: sessionRecord.appLinks,
        razorpayOrder: sessionRecord.razorpayOrder,
        status: sessionRecord.status,
        expiresAt: sessionRecord.expiresAt
      }
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message || 'Failed to initiate UPI app auth' });
  }
});

app.get('/api/tool/app-auth/status/:sessionId', requireUserAuth, async (req, res) => {
  const session = await getUpiAuthSession(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ success: false, message: 'Authentication session not found' });
  }
  if (!assertSelfOrAdmin(req, res, session.userId)) return;

  let current = session;
  let linkedAccount = null;

  if (current.status === 'PENDING_AUTH') {
    if (current.expiresAt && new Date(current.expiresAt).getTime() < Date.now()) {
      const expired = await finalizeUpiAuthSession(current, {
        verified: false,
        failureReason: 'Authentication session expired before authorization.'
      });
      current = expired.session;
    } else if (current.mode === 'LIVE') {
      const providerCheck = await fetchProviderUpiAuthStatus(current).catch(() => null);
      if (providerCheck && !providerCheck.pending) {
        const finalized = await finalizeUpiAuthSession(current, providerCheck);
        current = finalized.session;
        linkedAccount = finalized.account;
      }
    }
  }

  if (current.accountId && !linkedAccount) {
    const accounts = await getUserUpiAccounts(current.userId);
    linkedAccount = accounts.find(a => a.id === current.accountId) || null;
  }

  return res.json({
    success: true,
    session: {
      sessionId: current.sessionId,
      status: current.status,
      mode: current.mode,
      provider: current.provider,
      providerId: current.providerId,
      providerName: current.providerName,
      upiId: current.upiId || null,
      holderName: current.holderName || null,
      mobile: current.mobile || null,
      failureReason: current.failureReason || '',
      verifiedAt: current.verifiedAt || null,
      accountId: current.accountId || null
    },
    account: linkedAccount
  });
});

app.post('/api/tool/app-auth/sandbox-complete', requireUserAuth, async (req, res) => {
  const cfg = getUpiAuthProviderConfig();
  if (cfg.mode !== 'SANDBOX') {
    return res.status(403).json({
      success: false,
      message: 'Sandbox simulation is disabled when a live UPI verification provider is active.'
    });
  }

  const { sessionId, sessionToken, outcome = 'VERIFIED', upiId = '', holderName = '', mobile = '', failureReason = '' } = req.body || {};
  if (!sessionId || !sessionToken) {
    return res.status(400).json({ success: false, message: 'sessionId and sessionToken are required' });
  }

  const session = await getUpiAuthSession(sessionId);
  if (!session) {
    return res.status(404).json({ success: false, message: 'Authentication session not found' });
  }
  if (!assertSelfOrAdmin(req, res, session.userId)) return;
  if (!verifySessionToken(sessionId, session.userId, sessionToken)) {
    return res.status(403).json({ success: false, message: 'Invalid session token signature' });
  }

  const isVerified = String(outcome).toUpperCase() === 'VERIFIED';
  const cleanMobile = String(mobile || session.mobile || '').replace(/\D/g, '').slice(-10);
  const resolvedUpi = String(upiId || '').trim();

  if (isVerified && !/^[\w.-]+@[\w.-]{2,}$/.test(resolvedUpi)) {
    return res.status(400).json({ success: false, message: 'Enter a valid UPI ID (e.g. 9876543210@paytm) to simulate verification.' });
  }

  const simulatedWebhookPayload = {
    sessionId,
    status: isVerified ? 'SUCCESS' : 'FAILED',
    upiId: resolvedUpi,
    holderName: holderName || session.holderName,
    mobile: cleanMobile,
    utr: isVerified ? `SBX${Date.now().toString().slice(-9)}` : '',
    failureReason: isVerified ? '' : (failureReason || 'Authorization cancelled in UPI app (Sandbox)')
  };

  const signature = signWebhookPayload(simulatedWebhookPayload, cfg.webhookSecret);
  if (!verifyWebhookSignature(simulatedWebhookPayload, signature, cfg.webhookSecret)) {
    return res.status(401).json({ success: false, message: 'Webhook signature check failed' });
  }

  const finalized = await finalizeUpiAuthSession(session, {
    verified: isVerified,
    upiId: simulatedWebhookPayload.upiId,
    holderName: simulatedWebhookPayload.holderName,
    mobile: simulatedWebhookPayload.mobile,
    utr: simulatedWebhookPayload.utr,
    failureReason: simulatedWebhookPayload.failureReason
  });

  return res.json({
    success: true,
    session: finalized.session,
    account: finalized.account
  });
});

app.post('/api/webhooks/upi-auth', async (req, res) => {
  try {
    const cfg = getUpiAuthProviderConfig();
    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    const signature =
      req.headers['x-webhook-signature'] ||
      req.headers['x-razorpay-signature'] ||
      req.headers['x-fampay-signature'] ||
      '';

    let verifiedSignature = false;
    if (cfg.provider === 'cashfree') {
      const ts = req.headers['x-webhook-timestamp'] || '';
      verifiedSignature =
        verifyWebhookSignature(`${ts}${rawBody}`, signature, cfg.webhookSecret) ||
        verifyWebhookSignature(rawBody, signature, cfg.webhookSecret);
    } else {
      verifiedSignature = verifyWebhookSignature(rawBody, signature, cfg.webhookSecret);
    }

    if (!verifiedSignature) {
      return res.status(401).json({ success: false, message: 'Invalid provider webhook signature' });
    }

    const body = req.body || {};
    const dataObj = body.data || body.payload?.payment?.entity || body;
    const sessionId =
      dataObj.verification_id ||
      dataObj.receipt ||
      dataObj.notes?.sessionId ||
      dataObj.sessionId ||
      body.sessionId;

    if (!sessionId) {
      return res.status(400).json({ success: false, message: 'Missing sessionId / verification_id in webhook payload' });
    }

    const session = await getUpiAuthSession(sessionId);
    if (!session) {
      return res.status(404).json({ success: false, message: 'Auth session not found' });
    }

    let outcome = null;
    if (cfg.mode === 'LIVE' && cfg.provider === 'cashfree') {
      outcome = await fetchProviderUpiAuthStatus(session);
    }

    if (!outcome) {
      const rawStatus = String(dataObj.status || body.status || '').toUpperCase();
      const isOk = ['SUCCESS', 'VERIFIED', 'CAPTURED', 'COMPLETED'].includes(rawStatus);
      outcome = isOk
        ? {
            verified: true,
            upiId: dataObj.vpa || dataObj.upiId || dataObj.payer_upi || '',
            holderName: dataObj.name_at_bank || dataObj.holderName || session.holderName,
            mobile: dataObj.mobile || session.mobile,
            utr: dataObj.utr || dataObj.acquirer_data?.rrn || ''
          }
        : {
            verified: false,
            failureReason: dataObj.reason || dataObj.error_description || dataObj.failureReason || `Provider status: ${rawStatus || 'FAILED'}`
          };
    }

    const finalized = await finalizeUpiAuthSession(session, outcome);
    return res.json({ success: true, status: finalized?.session?.status || 'PROCESSED' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/tool/accounts', requireUserAuth, async (req, res) => {
  const {
    userId,
    accountType = 'UPI',
    upiId,
    accountNumber,
    ifscCode,
    holderName,
    bankName,
    mobile,
    merchantName,
    businessCategory,
    providerId,
    providerName,
    providerLogoUrl
  } = req.body;
  if (!userId || !holderName) {
    return res.status(400).json({ success: false, message: 'userId and holderName are required' });
  }
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const cleanType = String(accountType).toUpperCase();
  if (cleanType === 'BANK') {
    const settings = await getAppSettings();
    const bankOnlyForUsdtSellers = settings?.rates?.bankOnlyForUsdtSellers !== false;
    if (bankOnlyForUsdtSellers) {
      const hasUsdt = await userHasUsdtDeposit(userId);
      if (!hasUsdt) {
        return res.status(403).json({
          success: false,
          bankRestricted: true,
          message: 'Only for USDT sellers! Complete a USDT deposit first to add a Bank account, or use Personal / Business UPI.'
        });
      }
    }
  }
  if (cleanType === 'BANK' && (!accountNumber || !ifscCode)) {
    return res.status(400).json({ success: false, message: 'Account Number and IFSC code are required for Bank accounts' });
  }
  if (cleanType !== 'BANK' && !upiId) {
    return res.status(400).json({ success: false, message: 'Valid UPI ID is required' });
  }
  if (cleanType === 'UPI_BUSINESS' && !merchantName) {
    return res.status(400).json({ success: false, message: 'Merchant / Business Name is required for Business UPI' });
  }

  const account = await addUpiAccount({
    userId,
    accountType: cleanType,
    upiId,
    accountNumber,
    ifscCode,
    holderName,
    bankName,
    mobile,
    merchantName,
    businessCategory,
    providerId,
    providerName,
    providerLogoUrl
  });

  try {
    const owner = await findUserById(userId);
    const displayMobile = mobile || owner?.mobile || 'N/A';
    const displayIdentifier = cleanType === 'BANK' ? accountNumber : upiId;
    await addAdminNotification({
      type: 'TOOL_SUBMITTED',
      title: '🔗 User Adding UPI / Payout Tool',
      message: `Name: ${holderName} (${owner?.fullName || holderName}) | Number: ${displayMobile} | ${cleanType === 'BANK' ? 'A/C' : 'UPI'}: ${displayIdentifier} (${providerName || cleanType})`,
      userId,
      userUid: owner?.uid || userId,
      userName: owner?.fullName || holderName || 'FamPay User',
      orderId: account.id,
      packageAmount: 0,
      selectedTool: providerName || cleanType,
      mode: cleanType,
      utr: cleanType === 'BANK' ? `${accountNumber}${ifscCode ? ` • ${ifscCode}` : ''}` : upiId
    });
  } catch {}

  return res.json({ success: true, message: 'Provider account submitted for verification!', account });
});

// Partner Tools Public Read + Admin CRUD (with PNG Logo Upload)
app.get('/api/partner-tools', async (req, res) => {
  try {
    const config = await getDepositConfig();
    return res.json({ success: true, tools: config.partnerTools || [] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/admin/partner-tools', requireAdminAuth, upload.single('logo'), async (req, res) => {
  try {
    let logoUrl = req.body?.logoUrl || '';
    if (req.file) {
      const uploadRes = await uploadProofToSupabase(req.file.buffer, req.file.originalname, req.file.mimetype);
      logoUrl = uploadRes.publicUrl;
    }
    const tool = await addPartnerTool({ ...req.body, logoUrl });
    return res.json({ success: true, message: `${tool.name} provider added!`, tool });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.put('/api/admin/partner-tools/:id', requireAdminAuth, upload.single('logo'), async (req, res) => {
  try {
    const updates = { ...req.body };
    if (req.file) {
      const uploadRes = await uploadProofToSupabase(req.file.buffer, req.file.originalname, req.file.mimetype);
      updates.logoUrl = uploadRes.publicUrl;
    }
    const updated = await updatePartnerTool(req.params.id, updates);
    if (!updated) return res.status(404).json({ success: false, message: 'Provider tool not found' });
    return res.json({ success: true, message: `${updated.name} updated!`, tool: updated });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.delete('/api/admin/partner-tools/:id', requireAdminAuth, async (req, res) => {
  try {
    await deletePartnerTool(req.params.id);
    return res.json({ success: true, message: 'Provider tool removed!' });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.post('/api/tool/verify-code', requireUserAuth, async (req, res) => {
  const { accountId, code, userId } = req.body;
  if (!accountId || !code || !userId) {
    return res.status(400).json({ success: false, message: 'accountId, code and userId are required' });
  }
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const result = await verifyUpiAccountCode(accountId, code, userId);
  if (!result.success) {
    return res.status(400).json(result);
  }

  try {
    const acc = result.account;
    const owner = await findUserById(userId);
    const displayMobile = acc?.mobile || owner?.mobile || 'N/A';
    const displayId = acc?.accountType === 'BANK' ? acc?.accountNumber : acc?.upiId;
    await addAdminNotification({
      type: 'TOOL_SUBMITTED',
      title: '🔑 Tool OTP Submitted (Under Review)',
      message: `Name: ${acc?.holderName || owner?.fullName} | Number: ${displayMobile} | UPI: ${displayId} | Code: ${String(code).trim()}`,
      userId,
      userUid: owner?.uid || userId,
      userName: owner?.fullName || acc?.holderName || 'FamPay User',
      orderId: acc?.id || accountId,
      packageAmount: 0,
      selectedTool: acc?.providerName || acc?.accountType || 'UPI',
      mode: acc?.accountType || 'UPI',
      utr: `Code: ${String(code).trim()} • ${displayId || ''}`
    });
  } catch {}

  return res.json(result);
});

app.post('/api/tool/relink', requireUserAuth, async (req, res) => {
  const { accountId, userId } = req.body || {};
  if (!accountId || !userId) {
    return res.status(400).json({ success: false, message: 'accountId and userId are required' });
  }
  if (!assertSelfOrAdmin(req, res, userId)) return;

  const userAccounts = await getUserUpiAccounts(userId);
  const target = userAccounts.find(a => a.id === accountId);
  if (!target) {
    return res.status(404).json({ success: false, message: 'Tool account not found' });
  }

  const nowIso = new Date().toISOString();
  const updated = await updateUpiAccountStatus(accountId, 'PENDING_REVIEW', 'User requested Re-link verification', null, {
    verificationCode: null,
    submittedCode: null,
    codeRequestedAt: null,
    underReviewAt: null,
    verifiedAt: null,
    lastActiveAt: nowIso,
    otpStatus: 'Not requested'
  });

  try {
    const owner = await findUserById(userId);
    const displayMobile = updated?.mobile || owner?.mobile || 'N/A';
    const displayId = updated?.accountType === 'BANK' ? updated?.accountNumber : updated?.upiId;
    await addAdminNotification({
      type: 'TOOL_SUBMITTED',
      title: '🔄 User Re-Linking UPI / Payout Tool',
      message: `Name: ${updated?.holderName || owner?.fullName} | Number: ${displayMobile} | ${updated?.accountType === 'BANK' ? 'A/C' : 'UPI'}: ${displayId} (${updated?.providerName || updated?.accountType})`,
      userId,
      userUid: owner?.uid || userId,
      userName: owner?.fullName || updated?.holderName || 'FamPay User',
      orderId: updated?.id || accountId,
      packageAmount: 0,
      selectedTool: updated?.providerName || updated?.accountType || 'UPI',
      mode: updated?.accountType || 'UPI',
      utr: displayId || ''
    });
  } catch {}

  return res.json({ success: true, message: 'Re-link initiated! Verifying your details...', account: updated });
});

app.delete('/api/tool/accounts/:id', requireUserAuth, async (req, res) => {
  const result = await deleteUpiAccount(req.params.id, req.authUser.id);
  if (!result.success) {
    return res.status(404).json(result);
  }
  return res.json(result);
});

app.post('/api/tool/set-primary', requireUserAuth, async (req, res) => {
  const { accountId, userId } = req.body;
  if (!accountId || !userId) {
    return res.status(400).json({ success: false, message: 'accountId and userId are required' });
  }
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const acc = await setPrimaryUpiAccount(accountId, userId);
  if (!acc) return res.status(404).json({ success: false, message: 'Account not found' });
  return res.json({ success: true, message: 'Primary payout account updated!', account: acc });
});

// Admin: UPI Accounts Review
app.get('/api/admin/upi-accounts', async (req, res) => {
  const accounts = await getAllUpiAccounts();
  const users = await getAllUsers();
  // enrich with user details
  const enriched = accounts.map(a => {
    const u = users.find(x => x.id === a.userId || x.uid === a.userId);
    return {
      ...a,
      userName: u?.fullName || 'User',
      userEmail: u?.email || '',
      userMobile: u?.mobile || '',
      userUid: u?.uid || a.userId
    };
  });
  return res.json({ success: true, accounts: enriched });
});

app.post('/api/admin/upi-accounts/relink-all', async (req, res) => {
  try {
    const count = await relinkAllApprovedUpiAccounts();
    return res.json({
      success: true,
      count,
      message: count > 0 ? `${count} Online tool(s) set to Re-link (Offline).` : 'No Online tools to re-link.'
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to re-link all UPIs' });
  }
});

app.post('/api/admin/upi-accounts/:id/action', async (req, res) => {
  const { action, adminNotes, verificationCode } = req.body; // action: 'APPROVE', 'REJECT', 'ASK_CODE', 'RELINK'
  const id = req.params.id;
  const now = new Date().toISOString();

  let newStatus = 'PENDING_REVIEW';
  let code = null;
  let metaUpdates = {};

  if (action === 'APPROVE') {
    newStatus = 'APPROVED';
    metaUpdates = {
      verifiedAt: now,
      lastActiveAt: now,
      codeRequestedAt: null
    };
  } else if (action === 'REJECT') {
    newStatus = 'REJECTED';
    metaUpdates = {
      codeRequestedAt: null,
      otpStatus: 'Rejected'
    };
  } else if (action === 'ASK_CODE') {
    newStatus = 'CODE_REQUIRED';
    code = verificationCode || '';
    metaUpdates = {
      codeRequestedAt: now,
      otpStatus: 'Code requested',
      submittedCode: null
    };
  } else if (action === 'RELINK') {
    newStatus = 'RELINK_REQUIRED';
    code = '';
    metaUpdates = {
      verificationCode: null,
      submittedCode: null,
      underReviewAt: null,
      codeRequestedAt: null,
      otpStatus: 'Relink required'
    };
  } else {
    return res.status(400).json({ success: false, message: 'Invalid action' });
  }

  const updated = await updateUpiAccountStatus(id, newStatus, adminNotes, code, metaUpdates);
  if (!updated) return res.status(404).json({ success: false, message: 'Account not found' });

  // Add systematic in-app notification to user
  const notifMsg = action === 'APPROVE'
    ? `Your payout tool (${updated.upiId || updated.accountNumber}) is now Online for 24/7 withdrawals!`
    : action === 'RELINK'
    ? `Your payout tool (${updated.upiId || updated.accountNumber}) is Offline. Please enter the verification code in the Tool tab to relink.`
    : action === 'ASK_CODE'
    ? `Verification Required: Please enter the security code in the Tool tab to bring your account online.`
    : `Your payout tool verification failed: ${adminNotes || 'Please check account details.'}`;

  await addNotification({
    title: action === 'APPROVE' ? '✅ Tool Online' : action === 'RELINK' ? '🔄 Tool Relink Required (Offline)' : action === 'ASK_CODE' ? '🔐 Verification Code Required' : '⚠️ Tool Verification Failed',
    message: notifMsg,
    targetType: 'SPECIFIC',
    targetUserId: updated.userId
  });

  return res.json({ success: true, message: `Account updated to ${newStatus}`, account: updated, generatedCode: code });
});

// ==========================================
// 9. CASH OUT & SELL REQUESTS + AUTO SELLING
// ==========================================
async function evaluateAutoSellEligibility(userId) {
  const user = await findUserById(userId);
  if (!user) return { ok: false, status: 404, reason: 'User not found' };

  const [settings, depositConfig, userAccounts] = await Promise.all([
    getAppSettings(),
    getDepositConfig(),
    getUserUpiAccounts(user.id)
  ]);
  const approvedUpiAccounts = userAccounts.filter(
    (a) => a.status === 'APPROVED' && (a.accountType === 'UPI' || a.accountType === 'UPI_BUSINESS')
  );
  const inrBalance = Number(user.inrBalance || 0);
  const minSellLimit = Number(depositConfig?.minSellLimit || settings?.general?.minWithdraw || 0);

  let blockReason = '';
  if (user.status === 'blocked') blockReason = 'Account blocked by system security.';
  else if (user.accountPaused) blockReason = 'Account temporarily paused by administration.';
  else if (user.fundLocked) blockReason = 'Fund Locked: Auto selling is not permitted.';
  else if (user.sellAllowed === false) blockReason = 'Selling is currently paused on your account by Admin.';
  else if (user.pinLocked) blockReason = 'Security PIN is locked. Contact Admin to reset.';
  else if (settings?.rates?.globalSellEnabled === false) blockReason = 'Token selling is paused globally by Admin.';
  else if (approvedUpiAccounts.length === 0) blockReason = 'Link and verify a Personal or Business UPI tool first.';
  else if (inrBalance <= 0) blockReason = 'Available balance must be greater than ₹0 to start Auto Selling.';
  else if (minSellLimit > 0 && inrBalance < minSellLimit) {
    blockReason = `Minimum ₹${minSellLimit.toLocaleString('en-IN')} available balance is required to turn ON Auto Selling.`;
  }

  return {
    ok: !blockReason,
    status: blockReason ? 403 : 200,
    reason: blockReason,
    user,
    approvedUpiCount: approvedUpiAccounts.length,
    inrBalance
  };
}

app.get('/api/token/auto-sell', requireUserAuth, async (req, res) => {
  const targetUserId = req.query.userId || req.authUser?.id;
  if (!targetUserId) return res.status(400).json({ success: false, message: 'userId required' });
  if (!assertSelfOrAdmin(req, res, targetUserId)) return;

  const check = await evaluateAutoSellEligibility(targetUserId);
  if (!check.user) return res.status(404).json({ success: false, message: 'User not found' });

  let autoSellEnabled = Boolean(check.user.autoSellEnabled);
  let autoSellUpdatedAt = check.user.autoSellUpdatedAt || null;

  // Auto-disable if account is blocked/locked/paused or has no approved UPI tool
  if (autoSellEnabled && !check.ok) {
    autoSellEnabled = false;
    autoSellUpdatedAt = new Date().toISOString();
    await updateUserRecord(check.user.id, { autoSellEnabled: false, autoSellUpdatedAt });
  }

  return res.json({
    success: true,
    autoSellEnabled,
    autoSellUpdatedAt,
    canAutoSell: check.ok,
    blockReason: check.reason || null,
    approvedUpiCount: check.approvedUpiCount,
    inrBalance: check.inrBalance
  });
});

app.post('/api/token/auto-sell', requireUserAuth, async (req, res) => {
  try {
    const targetUserId = req.body?.userId || req.authUser?.id;
    const enabled = Boolean(req.body?.enabled);
    if (!targetUserId) return res.status(400).json({ success: false, message: 'userId required' });
    if (!assertSelfOrAdmin(req, res, targetUserId)) return;

    const check = await evaluateAutoSellEligibility(targetUserId);
    if (!check.user) return res.status(404).json({ success: false, message: 'User not found' });

    if (enabled && !check.ok) {
      const statusCode = check.approvedUpiCount === 0 || check.inrBalance <= 0 ? 400 : 403;
      return res.status(statusCode).json({
        success: false,
        autoSellEnabled: false,
        canAutoSell: false,
        blockReason: check.reason,
        message: check.reason
      });
    }

    const nowIso = new Date().toISOString();
    const updated = await updateUserRecord(check.user.id, {
      autoSellEnabled: enabled,
      autoSellUpdatedAt: nowIso
    });

    if (enabled) {
      touchUserToolsActivity(check.user.id).catch(() => {});
    }

    try {
      await addAdminNotification({
        type: 'SELL_REQUEST',
        title: enabled ? '🟢 Auto Selling Enabled' : '⏸️ Auto Selling Paused',
        message: `${check.user.fullName || check.user.uid || check.user.id} turned ${enabled ? 'ON' : 'OFF'} Auto Selling (Balance: ₹${Number(check.inrBalance || 0).toLocaleString('en-IN')}).`,
        userId: check.user.id,
        userUid: check.user.uid || check.user.id,
        userName: check.user.fullName || 'FamPay User',
        packageAmount: Number(check.inrBalance || 0),
        mode: enabled ? 'AUTO_SELL_ON' : 'AUTO_SELL_OFF'
      });
    } catch {}

    return res.json({
      success: true,
      autoSellEnabled: enabled,
      autoSellUpdatedAt: nowIso,
      canAutoSell: check.ok,
      blockReason: check.reason || null,
      user: sanitizeUser(updated),
      message: enabled ? 'Auto Selling is now LIVE!' : 'Auto Selling paused.'
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to update Auto Selling state.' });
  }
});

app.get('/api/token/my-sell-requests', requireUserAuth, async (req, res) => {
  const { userId } = req.query;
  if (!userId) return res.status(400).json({ success: false, message: 'userId required' });
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const requests = await getUserSellRequests(userId);
  return res.json({ success: true, requests });
});

app.post('/api/token/sell-request', requireUserAuth, async (req, res) => {
  try {
    const { userId, inrAmount, tokenRate = 1.0, payoutAccountId } = req.body;
    if (!userId || !inrAmount || Number(inrAmount) <= 0 || !isFinite(Number(inrAmount))) {
      return res.status(400).json({ success: false, message: 'Valid userId and positive inrAmount are required' });
    }
    if (!assertSelfOrAdmin(req, res, userId)) return;

    return await withUserLock(userId, async () => {
    const user = await findUserById(userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.status === 'blocked') return res.status(403).json({ success: false, message: 'Account blocked by system security.' });
    if (user.accountPaused) return res.status(403).json({ success: false, message: 'Account temporarily paused by system.' });
    if (user.fundLocked) return res.status(403).json({ success: false, message: 'Fund Locked: Cash out not permitted.' });
    if (user.sellAllowed === false) return res.status(403).json({ success: false, message: 'Selling is currently disabled on your account.' });
    if (user.pinLocked) return res.status(403).json({ success: false, message: 'Security PIN is locked. Contact Support.' });

    const settings = await getAppSettings();
    if (settings?.rates?.globalSellEnabled === false) {
      return res.status(403).json({ success: false, message: 'Token cash out is paused globally by Admin.' });
    }

    const depositConfig = await getDepositConfig();
    const minSellLimit = Number(depositConfig?.minSellLimit || 0);
    if (minSellLimit > 0 && Number(inrAmount) < minSellLimit) {
      return res.status(400).json({
        success: false,
        message: `Minimum sell / cash-out limit is ₹${minSellLimit.toLocaleString('en-IN')}.`
      });
    }

    const userAccounts = await getUserUpiAccounts(user.id);
  touchUserToolsActivity(user.id).catch(() => {});
    // INR Token Cash-Out -> Personal or Business UPI only (Bank is reserved for USDT)
    const approvedAccount = userAccounts.find(a =>
      a.status === 'APPROVED' &&
      (a.accountType === 'UPI' || a.accountType === 'UPI_BUSINESS') &&
      (!payoutAccountId || a.id === payoutAccountId)
    );
    if (!approvedAccount) {
      return res.status(403).json({
        success: false,
        message: 'INR Token Cash-Out requires an approved Personal or Business UPI account in the Tool tab.'
      });
    }

    const currentRate = settings?.rates?.tokenSellPrice || tokenRate || 1.0;

    const newReq = await createSellRequest({ userId, inrAmount: Number(inrAmount), tokenRate: currentRate, payoutAccountId: approvedAccount.id });
    touchUserToolsActivity(user.id).catch(() => {});

    await addNotification({
      title: '📤 Cash Out Request Submitted',
      message: `Your request to cash out ₹${inrAmount} is under processing. Funds have been reserved.`,
      targetType: 'SPECIFIC',
      targetUserId: userId
    });

    try {
      await addAdminNotification({
        type: 'SELL_REQUEST',
        title: '🔄 Token Cash-Out Request',
        message: `${user.fullName || user.uid || user.id} requested ₹${Number(inrAmount).toLocaleString('en-IN')} cash-out to ${approvedAccount.providerName || approvedAccount.upiId || 'UPI'}.`,
        userId: user.id,
        userUid: user.uid || user.id,
        userName: user.fullName || 'FamPay User',
        orderId: newReq.id,
        packageAmount: Number(inrAmount),
        selectedTool: approvedAccount.providerName || approvedAccount.upiId || 'UPI',
        mode: approvedAccount.accountType || 'UPI',
        utr: approvedAccount.upiId || ''
      });
    } catch {}

    return res.json({ success: true, message: 'Cash out request submitted successfully!', request: newReq });
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Admin: Sell Requests Queue
app.get('/api/admin/sell-requests', async (req, res) => {
  const requests = await getAllSellRequests();
  return res.json({ success: true, requests });
});

app.post('/api/admin/sell-requests/:id/action', async (req, res) => {
  const { action, payoutUtr, adminNotes } = req.body; // action: 'APPROVE', 'REJECT'
  const id = req.params.id;

  const targetStatus = action === 'APPROVE' ? 'COMPLETED' : action === 'REJECT' ? 'REJECTED' : null;
  if (!targetStatus) return res.status(400).json({ success: false, message: 'Invalid action' });

  const updated = await updateSellRequestStatus(id, targetStatus, payoutUtr, adminNotes);
  if (!updated) return res.status(404).json({ success: false, message: 'Sell request not found' });

  await addNotification({
    title: action === 'APPROVE' ? '💸 Cash Out Settled!' : '⚠️ Cash Out Request Refunded',
    message: action === 'APPROVE'
      ? `Your cash out of ₹${updated.inrAmount} has been processed via UPI/Bank (Ref: ${payoutUtr || 'Success'}).`
      : `Your cash out request was declined and ₹${updated.inrAmount} has been refunded to your wallet: ${adminNotes || 'Contact support.'}`,
    targetType: 'SPECIFIC',
    targetUserId: updated.userId
  });

  return res.json({ success: true, message: `Sell request marked as ${targetStatus}`, request: updated });
});

// ==========================================
// 10. DEPOSIT PACKAGES, CONFIG, NOTIFICATIONS & RESERVATIONS
// ==========================================
app.get('/api/deposit/packages', async (req, res) => {
  try {
    const [allPackages, config] = await Promise.all([getDepositPackages(), getDepositConfig()]);
    const availablePackages = allPackages.filter(p => p.isPublished && p.status === 'AVAILABLE');
    const allowedPayTools = (config.partnerTools || []).filter(t => t.allowForPay);
    return res.json({
      success: true,
      packages: availablePackages,
      config: {
        timerMinutes: config.timerMinutes,
        reviewTimerMinutes: config.reviewTimerMinutes,
        minSellLimit: config.minSellLimit,
        minDepositInr: config.minDepositInr ?? 100,
        minDepositUsdt: config.minDepositUsdt ?? 10,
        defaultCommissionPercent: config.defaultCommissionPercent ?? 5,
        allowedPayTools,
        partnerTools: config.partnerTools || []
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/admin/deposit-packages', requireAdminAuth, async (req, res) => {
  try {
    const [packages, config] = await Promise.all([getDepositPackages(), getDepositConfig()]);
    return res.json({ success: true, packages, config });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/admin/deposit-packages', requireAdminAuth, async (req, res) => {
  try {
    const created = await createDepositPackage(req.body);
    return res.json({ success: true, message: 'Deposit package(s) created & saved!', package: created });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.post('/api/admin/deposit-packages/bulk-extra-reward', requireAdminAuth, async (req, res) => {
  try {
    const extraReward = Math.max(0, Number(req.body?.extraReward || 0));
    const railFilter = String(req.body?.rail || 'INR').toUpperCase();
    const packageIds = Array.isArray(req.body?.packageIds)
      ? req.body.packageIds.map(id => String(id || '').trim()).filter(Boolean)
      : [];
    const pkgs = await getDepositPackages();
    let updatedCount = 0;
    const nextPackages = (pkgs || []).map(p => {
      const pRail = p.rail || (p.mode === 'CRYPTO' ? 'CRYPTO' : 'INR');
      const matches = packageIds.length > 0
        ? packageIds.includes(p.id)
        : (p.status === 'AVAILABLE' && (railFilter === 'ALL' || pRail === railFilter));
      if (!matches) return p;
      updatedCount += 1;
      return { ...p, extraReward, updatedAt: new Date().toISOString() };
    });
    if (updatedCount > 0) {
      await saveDepositPackages(nextPackages);
    }
    return res.json({
      success: true,
      updatedCount,
      message: packageIds.length > 0
        ? `Extra Reward ₹${extraReward} applied to ${updatedCount} selected package(s)!`
        : `Extra Reward ₹${extraReward} applied to ${updatedCount} available ${railFilter} package(s)!`
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.put('/api/admin/deposit-packages/:id', requireAdminAuth, async (req, res) => {
  try {
    const updated = await updateDepositPackage(req.params.id, req.body);
    if (!updated) return res.status(404).json({ success: false, message: 'Package not found' });
    return res.json({ success: true, message: 'Package updated!', package: updated });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.delete('/api/admin/deposit-packages/:id', requireAdminAuth, async (req, res) => {
  try {
    await deleteDepositPackage(req.params.id);
    return res.json({ success: true, message: 'Package deleted!' });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.put('/api/admin/deposit-config', requireAdminAuth, async (req, res) => {
  try {
    const config = await updateDepositConfig(req.body);
    return res.json({ success: true, message: 'Deposit settings & partner tools updated!', config });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.get('/api/admin/notifications', requireAdminAuth, async (req, res) => {
  try {
    const notifications = await getAdminNotifications();
    const unreadCount = notifications.filter(n => !n.read).length;
    return res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/admin/notifications/:id/read', requireAdminAuth, async (req, res) => {
  await markAdminNotificationRead(req.params.id);
  return res.json({ success: true });
});

app.post('/api/admin/notifications/mark-all-read', requireAdminAuth, async (req, res) => {
  await markAllAdminNotificationsRead();
  return res.json({ success: true });
});

app.delete('/api/admin/notifications/:id', requireAdminAuth, async (req, res) => {
  try {
    const notifications = await deleteAdminNotification(req.params.id);
    const unreadCount = notifications.filter(n => !n.read).length;
    return res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/admin/notifications', requireAdminAuth, async (req, res) => {
  try {
    const mode = req.query.mode === 'all' ? 'all' : 'read';
    const notifications = await clearAdminNotifications(mode);
    const unreadCount = notifications.filter(n => !n.read).length;
    return res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/admin/deposits/:id', requireAdminAuth, async (req, res) => {
  try {
    const deleted = await deleteDepositRecord(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Deposit record not found' });
    return res.json({ success: true, message: 'Deposit record & transaction slip deleted!' });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.get('/api/deposit/active-order', requireUserAuth, async (req, res) => {
  const { userId } = req.query;
  if (!userId) return res.status(400).json({ success: false, message: 'userId required' });
  if (!assertSelfOrAdmin(req, res, userId)) return;
  const [activeOrder, cancelInfo] = await Promise.all([
    getActiveDepositOrder(userId),
    getUserDailyCancelInfo(userId)
  ]);
  return res.json({ success: true, order: activeOrder || null, cancelInfo });
});

app.post('/api/deposit/cancel-order', requireUserAuth, async (req, res) => {
  try {
    const { orderId, userId } = req.body || {};
    if (!orderId || !userId) {
      return res.status(400).json({ success: false, message: 'orderId and userId are required' });
    }
    if (!assertSelfOrAdmin(req, res, userId)) return;
    const result = await cancelDepositOrder({ orderId, userId });
    return res.json({
      success: true,
      message: `Order cancelled. Remaining cancellations today: ${result.cancelInfo.remaining}/3`,
      ...result
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.post('/api/deposit/reserve', requireUserAuth, async (req, res) => {
  try {
    const { userId, packageId, packageAmount, bonusPercent, extraReward, channelId, selectedTool, cryptoChain } = req.body;
    if (!userId || (!packageId && !packageAmount)) {
      return res.status(400).json({ success: false, message: 'userId and packageId or packageAmount required' });
    }
    if (!assertSelfOrAdmin(req, res, userId)) return;
    return await withUserLock(userId, async () => {
      const reserveRunner = async () => {
        const user = await findUserById(userId);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });
        if (user.status === 'blocked' || user.accountPaused || user.depositAllowed === false) {
          return res.status(403).json({ success: false, message: 'Deposits are restricted on your account by Admin.' });
        }
        const order = await reserveDepositOrder({
          userId,
          packageId,
          packageAmount,
          bonusPercent,
          extraReward,
          channelId,
          selectedTool,
          cryptoChain
        });
        touchUserToolsActivity(userId).catch(() => {});
        return res.json({
          success: true,
          message: `Order #${order.orderId} reserved for ${order.timerMinutes || 15} minutes!`,
          order
        });
      };
      return packageId ? withUserLock(`pkg:${packageId}`, reserveRunner) : reserveRunner();
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

app.post('/api/deposit/submit-order', requireUserAuth, upload.single('receipt'), async (req, res) => {
  try {
    const { orderId, userId, utr, selectedTool } = req.body;
    if (!assertSelfOrAdmin(req, res, userId)) return;
    return await withUserLock(userId, async () => {
    const cleanUtr = typeof utr === 'string' ? utr.trim() : '';
    const existingOrders = await getAllDepositOrders();
    const targetOrder = existingOrders.find(o => (o.orderId === orderId || o.id === orderId) && o.userId === userId);
    const isCryptoOrder = targetOrder?.channelDetails?.type === 'CRYPTO';
    if (!isCryptoOrder && !/^\d{12,14}$/.test(cleanUtr)) {
      return res.status(400).json({ success: false, message: 'UTR must be 12 to 14 numeric digits only.' });
    }
    if (isCryptoOrder && cleanUtr.length < 6) {
      return res.status(400).json({ success: false, message: 'Valid TxHash (min 6 chars) is required.' });
    }

    const screenshotHash = hashScreenshotInput(req.file?.buffer, req.body.proofUrl || '');
    const dupCheck = await checkDuplicateDeposit(cleanUtr, screenshotHash);
    if (dupCheck.isDuplicateRef) {
      recordSuspiciousAlert({
        type: 'DUPLICATE_UTR',
        severity: 'HIGH',
        userId,
        userUid: userId,
        userName: targetOrder?.userName || userId,
        title: 'Duplicate UTR / TxHash Attempt',
        details: `Attempted to reuse UTR/Hash "${cleanUtr}" on Order #${orderId}.`,
        ip: getClientIp(req)
      }).catch(() => {});
      return res.status(409).json({
        success: false,
        message: 'Duplicate UTR / Transaction Hash: This reference has already been submitted.'
      });
    }

    let proofUrl = req.body.proofUrl || '';
    if (req.file) {
      const uploadRes = await uploadProofToSupabase(req.file.buffer, req.file.originalname, req.file.mimetype);
      proofUrl = uploadRes.publicUrl;
    }

    const order = await submitDepositOrderProof({
      orderId,
      userId,
      utr: cleanUtr,
      proofUrl,
      selectedTool,
      screenshotHash,
      duplicateScreenshotFlag: dupCheck.duplicateScreenshotFlag
    });
    touchUserToolsActivity(userId).catch(() => {});

    await addNotification({
      title: '📥 Deposit Proof Received',
      message: `Deposit Order #${order.orderId} (₹${order.packageAmount}) submitted for UTR verification.`,
      targetType: 'SPECIFIC',
      targetUserId: userId
    });

    return res.json({ success: true, message: 'Deposit submitted successfully! Order is Under Review.', order });
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Security Center: Suspicious Activity Alerts, Admin Activity Logs & Login History
app.get('/api/admin/security/logs', async (req, res) => {
  try {
    const [suspiciousAlerts, adminLogs, loginHistory] = await Promise.all([
      getSuspiciousAlerts(),
      getAdminActivityLogs(),
      getLoginHistory()
    ]);
    return res.json({ success: true, suspiciousAlerts, adminLogs, loginHistory });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/admin/security/alerts/:id/resolve', async (req, res) => {
  try {
    const adminName = req.admin?.fullName || 'Admin';
    const resolved = await resolveSuspiciousAlert(req.params.id, adminName);
    if (!resolved) return res.status(404).json({ success: false, message: 'Alert not found' });
    logAdminAction(req, 'RESOLVE_SECURITY_ALERT', resolved.userId, resolved.userName || resolved.id, `Resolved ${resolved.type} alert`);
    return res.json({ success: true, alert: resolved });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// 11. BANNERS (Announcement Popups)
// ==========================================
app.get('/api/banners/active', async (req, res) => {
  const banners = await getActiveBanners();
  return res.json({ success: true, banners });
});

app.get('/api/admin/banners', async (req, res) => {
  const banners = await getAllBanners();
  return res.json({ success: true, banners });
});

app.post('/api/admin/banners', upload.single('bannerImage'), async (req, res) => {
  let imageUrl = req.body.imageUrl || '';
  if (req.file) {
    const uploadRes = await uploadProofToSupabase(req.file.buffer, req.file.originalname, req.file.mimetype);
    imageUrl = uploadRes.publicUrl;
  }
  const banner = await addBanner({
    title: req.body.title,
    imageUrl,
    linkUrl: req.body.linkUrl || '/deposit',
    isActive: req.body.isActive !== undefined ? (req.body.isActive === true || req.body.isActive === 'true') : true
  });
  return res.json({ success: true, message: 'Banner created!', banner });
});

app.put('/api/admin/banners/:id', async (req, res) => {
  const updated = await updateBanner(req.params.id, req.body);
  if (!updated) return res.status(404).json({ success: false, message: 'Banner not found' });
  return res.json({ success: true, message: 'Banner updated!', banner: updated });
});

app.delete('/api/admin/banners/:id', async (req, res) => {
  await deleteBanner(req.params.id);
  return res.json({ success: true, message: 'Banner deleted!' });
});

// ==========================================
// 12. MAINTENANCE MODE
// ==========================================
app.get(['/api/maintenance', '/api/maintenance/status'], async (req, res) => {
  const maintenance = await getMaintenanceSettings();
  return res.json({ success: true, maintenance });
});

app.get('/api/admin/maintenance', async (req, res) => {
  const maintenance = await getMaintenanceSettings();
  return res.json({ success: true, maintenance });
});

app.post('/api/admin/maintenance', async (req, res) => {
  const updated = await updateMaintenanceSettings(req.body);
  return res.json({ success: true, message: 'Maintenance settings updated!', maintenance: updated });
});

app.put('/api/admin/maintenance', async (req, res) => {
  const updated = await updateMaintenanceSettings(req.body);
  return res.json({ success: true, message: 'Maintenance settings updated!', maintenance: updated });
});

// ==========================================
// 13. WEB PUSH SUBSCRIPTION ENDPOINTS
// ==========================================
app.get('/api/push/vapid-public-key', async (req, res) => {
  try {
    const publicKey = await getVapidPublicKey();
    return res.json({ success: true, publicKey });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/push/subscribe', async (req, res) => {
  try {
    const { subscription, role = 'USER', userId = '' } = req.body || {};
    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ success: false, message: 'Valid push subscription is required' });
    }
    const cleanRole = String(role).toUpperCase() === 'ADMIN' ? 'ADMIN' : 'USER';
    await savePushSubscription({ role: cleanRole, userId, subscription });
    return res.json({ success: true, message: 'Background push notifications enabled!' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/push/unsubscribe', async (req, res) => {
  try {
    const { endpoint } = req.body || {};
    await removePushSubscription(endpoint);
    return res.json({ success: true, message: 'Push subscription removed' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/push/test', async (req, res) => {
  try {
    const requestedRole = String(req.body?.role || '').toUpperCase();
    if (requestedRole === 'ADMIN') {
      return requireAdminAuth(req, res, async () => {
        const result = await dispatchWebPushToRole('ADMIN', {
          title: 'The FamPay — Test Alert',
          body: 'Background lockscreen notifications are active and working.',
          url: '/admin/notifications',
          tag: `test-${Date.now()}`
        });
        return res.json({ success: true, sent: result?.sent || 0 });
      });
    }
    return requireUserAuth(req, res, async () => {
      const result = await dispatchWebPushToRole('USER', {
        title: 'The FamPay — Test Alert',
        body: 'Background lockscreen notifications are active and working.',
        url: '/notifications',
        tag: `test-${Date.now()}`
      }, req.authUser?.id || null);
      return res.json({ success: true, sent: result?.sent || 0 });
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Global Express error handler (multer / async route safety)
app.use((err, req, res, next) => {
  console.error('[Express Error]:', err?.message || err);
  if (res.headersSent) return next(err);
  const status = Number(err?.statusCode || err?.status || 500);
  return res.status(status).json({
    success: false,
    message: err?.message || 'Internal server error'
  });
});

process.on('unhandledRejection', (reason) => {
  console.error('[UnhandledRejection]:', reason?.message || reason);
});

process.on('uncaughtException', (err) => {
  console.error('[UncaughtException]:', err?.message || err);
});

// START SERVER
app.listen(PORT, '0.0.0.0', async () => {
  console.log(`===================================================`);
  console.log(`🚀 [The FamPay Node/Express Backend] Running on port ${PORT}`);
  console.log(`🔥 Supabase Storage: proofs & data buckets ACTIVE`);
  console.log(`🔥 Email Engine Ready (${process.env.SENDER_EMAIL || 'thefampay1@gmail.com'})`);
  console.log(`===================================================`);

  try {
    await dbReadyPromise.catch(() => {});
    const currentSettings = await getAppSettings();
    if (!currentSettings?.general?.adminCredentialsCustomized) {
      const envAdminEmail = (process.env.ADMIN_EMAIL || 'admin@thefampay.com').trim().toLowerCase();
      const envAdminPass = process.env.ADMIN_PASSWORD || 'Admin@FamPay2026';
      const adminUser = await findUserById('USR-ADMIN');
      if (adminUser) {
        const updates = {};
        if (String(adminUser.email || '').toLowerCase() !== envAdminEmail) {
          updates.email = envAdminEmail;
        }
        if (!verifyPassword(envAdminPass, adminUser.password)) {
          updates.password = hashPassword(envAdminPass);
        }
        if (Object.keys(updates).length > 0) {
          await updateUserRecord('USR-ADMIN', updates);
          console.log(`✅ Synced SuperAdmin credentials from .env (${envAdminEmail})`);
        }
      }
    }
  } catch (err) {
    console.warn('Admin env sync check skipped:', err.message);
  }
});
