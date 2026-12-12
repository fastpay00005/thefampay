import crypto from 'crypto';

const DEFAULT_TOKEN_SECRET = process.env.JWT_SECRET || process.env.ADMIN_SECRET_TOKEN || 'FAMPAY_HMAC_SECRET_PROD_2026';

export function getUpiAuthProviderConfig() {
  const requested = String(process.env.UPI_AUTH_PROVIDER || '').trim().toLowerCase();

  if (
    requested === 'cashfree' &&
    process.env.CASHFREE_CLIENT_ID &&
    process.env.CASHFREE_CLIENT_SECRET
  ) {
    const isProd = String(process.env.CASHFREE_ENV || '').toLowerCase() === 'production';
    return {
      provider: 'cashfree',
      mode: 'LIVE',
      baseUrl: isProd
        ? 'https://api.cashfree.com/verification'
        : 'https://sandbox.cashfree.com/verification',
      clientId: process.env.CASHFREE_CLIENT_ID,
      clientSecret: process.env.CASHFREE_CLIENT_SECRET,
      webhookSecret: process.env.CASHFREE_WEBHOOK_SECRET || process.env.CASHFREE_CLIENT_SECRET,
      apiVersion: process.env.CASHFREE_API_VERSION || '2024-12-01'
    };
  }

  if (
    requested === 'razorpay' &&
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET
  ) {
    return {
      provider: 'razorpay',
      mode: 'LIVE',
      baseUrl: 'https://api.razorpay.com/v1',
      keyId: process.env.RAZORPAY_KEY_ID,
      keySecret: process.env.RAZORPAY_KEY_SECRET,
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET
    };
  }

  return {
    provider: 'sandbox',
    mode: 'SANDBOX',
    webhookSecret: process.env.UPI_AUTH_WEBHOOK_SECRET || DEFAULT_TOKEN_SECRET
  };
}

export function signSessionToken(sessionId, userId) {
  const payload = `${sessionId}:${userId}`;
  return crypto.createHmac('sha256', DEFAULT_TOKEN_SECRET).update(payload).digest('hex');
}

export function verifySessionToken(sessionId, userId, signature) {
  if (!sessionId || !userId || !signature) return false;
  const expected = signSessionToken(sessionId, userId);
  const sigBuf = Buffer.from(String(signature));
  const expBuf = Buffer.from(expected);
  return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
}

export function signWebhookPayload(rawPayload, secret) {
  const bodyStr = typeof rawPayload === 'string' ? rawPayload : JSON.stringify(rawPayload);
  return crypto.createHmac('sha256', secret).update(bodyStr).digest('hex');
}

export function verifyWebhookSignature(rawPayload, signature, secret) {
  if (!signature || !secret) return false;
  const expectedHex = signWebhookPayload(rawPayload, secret);
  const expectedBase64 = crypto
    .createHmac('sha256', secret)
    .update(typeof rawPayload === 'string' ? rawPayload : JSON.stringify(rawPayload))
    .digest('base64');

  const sigStr = String(signature).trim();
  for (const candidate of [expectedHex, expectedBase64]) {
    const a = Buffer.from(sigStr);
    const b = Buffer.from(candidate);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }
  return false;
}

/**
 * Rewrites a generic `upi://pay?...` deep link from a gateway into a specific UPI app scheme
 * (e.g. `paytmmp://pay?...`, `phonepe://pay?...`, `tez://upi/pay?...`) when available.
 */
export function buildTargetedAppIntentUrl(genericUpiUrl, appScheme = 'upi://pay') {
  if (!genericUpiUrl) return '';
  const queryIndex = genericUpiUrl.indexOf('?');
  const query = queryIndex >= 0 ? genericUpiUrl.slice(queryIndex) : '';
  const cleanScheme = String(appScheme || 'upi://pay').replace(/\?.*$/, '');
  return `${cleanScheme}${query}`;
}

export async function initiateProviderUpiAuth({
  sessionId,
  user,
  providerTool,
  accountType = 'UPI',
  returnUrl = ''
}) {
  const cfg = getUpiAuthProviderConfig();
  const appName = providerTool?.name || 'UPI App';
  const appScheme = providerTool?.upiScheme || 'upi://pay';

  if (cfg.provider === 'cashfree') {
    const response = await fetch(`${cfg.baseUrl}/reverse-penny-drop`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': cfg.clientId,
        'x-client-secret': cfg.clientSecret,
        'x-api-version': cfg.apiVersion
      },
      body: JSON.stringify({
        verification_id: sessionId,
        redirect_url: returnUrl || undefined
      })
    });

    const data = await response.json();
    if (!response.ok || !data?.upi_link) {
      throw new Error(data?.message || 'Cashfree Reverse Penny Drop initiation failed');
    }

    const targetedUrl = buildTargetedAppIntentUrl(data.upi_link, appScheme);
    return {
      mode: 'LIVE',
      provider: 'cashfree',
      providerRefId: String(data.ref_id || sessionId),
      genericIntentUrl: data.upi_link,
      intentUrl: targetedUrl || data.upi_link,
      appLinks: {
        targeted: targetedUrl || data.upi_link,
        universal: data.upi_link,
        qrCode: data.qr_code || ''
      },
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    };
  }

  if (cfg.provider === 'razorpay') {
    const basicAuth = Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64');
    const response = await fetch(`${cfg.baseUrl}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${basicAuth}`
      },
      body: JSON.stringify({
        amount: 100, // Rs 1.00 refundable auth
        currency: 'INR',
        receipt: sessionId,
        notes: {
          userId: user.id,
          purpose: 'UPI_APP_AUTH',
          accountType,
          selectedApp: appName
        }
      })
    });
    const orderData = await response.json();
    if (!response.ok || !orderData?.id) {
      throw new Error(orderData?.error?.description || 'Razorpay UPI Auth order creation failed');
    }
    return {
      mode: 'LIVE',
      provider: 'razorpay',
      providerRefId: orderData.id,
      genericIntentUrl: '',
      intentUrl: '',
      razorpayOrder: {
        orderId: orderData.id,
        keyId: cfg.keyId,
        amount: orderData.amount,
        currency: orderData.currency
      },
      appLinks: {
        targeted: '',
        universal: ''
      },
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    };
  }

  // SANDBOX / TEST MODE (no live gateway keys configured yet)
  const sandboxParams = new URLSearchParams({
    pa: process.env.SANDBOX_MERCHANT_VPA || 'thefampay.verify@okaxis',
    pn: 'The FamPay Auth',
    am: '1.00',
    cu: 'INR',
    tr: sessionId,
    tn: `Verify ${appName} (${accountType})`
  });
  const genericIntentUrl = `upi://pay?${sandboxParams.toString()}`;
  const targetedUrl = buildTargetedAppIntentUrl(genericIntentUrl, appScheme);

  return {
    mode: 'SANDBOX',
    provider: 'sandbox',
    providerRefId: sessionId,
    genericIntentUrl,
    intentUrl: targetedUrl,
    appLinks: {
      targeted: targetedUrl,
      universal: genericIntentUrl
    },
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
  };
}

export async function fetchProviderUpiAuthStatus(session) {
  const cfg = getUpiAuthProviderConfig();

  if (cfg.provider === 'cashfree' && session?.provider === 'cashfree') {
    const res = await fetch(
      `${cfg.baseUrl}/reverse-penny-drop?verification_id=${encodeURIComponent(session.sessionId)}`,
      {
        headers: {
          'x-client-id': cfg.clientId,
          'x-client-secret': cfg.clientSecret,
          'x-api-version': cfg.apiVersion
        }
      }
    );
    const data = await res.json();
    if (!res.ok) {
      return { verified: false, pending: true, rawStatus: data?.status || 'UNKNOWN' };
    }
    const status = String(data.status || '').toUpperCase();
    if (status === 'SUCCESS' || status === 'VERIFIED') {
      return {
        verified: true,
        failed: false,
        pending: false,
        upiId: data.vpa || '',
        holderName: data.name_at_bank || '',
        utr: data.utr || '',
        rawStatus: status
      };
    }
    if (status === 'FAILED' || status === 'EXPIRED' || status === 'REJECTED') {
      return {
        verified: false,
        failed: true,
        pending: false,
        failureReason: data.reason || `Provider returned ${status}`,
        rawStatus: status
      };
    }
    return { verified: false, failed: false, pending: true, rawStatus: status };
  }

  return null;
}

