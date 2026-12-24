import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as webpush from 'web-push';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_STATE_PATH = path.join(__dirname, '.local_db_state.json');
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gphlejllfvcsrgdfelma.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Storage Buckets
const PROOFS_BUCKET = 'proofs';
const DATA_BUCKET = 'data';
const STATE_FILE = 'fampay_db_state.json';

// In-Memory cache to drastically cut Supabase database & storage egress
const CACHE_TTL = {
  USERS: 2 * 1000,          // 2s cache (fast admin sync)
  TRANSACTIONS: 2 * 1000,   // 2s cache (fast admin sync)
  CHANNELS: 5 * 1000,       // 5s cache (fast admin sync)
  SETTINGS: 5 * 1000,       // 5s cache (fast admin sync)
  TASKS: 5 * 1000,          // 5s cache (fast admin sync)
  NOTIFICATIONS: 2 * 1000,  // 2s cache (fast admin sync)
  UPI_ACCOUNTS: 2 * 1000,   // 2s cache (fast admin sync)
  SELL_REQUESTS: 2 * 1000,  // 2s cache (fast admin sync)
  DEPOSIT_ORDERS: 2 * 1000, // 2s cache (fast admin sync)
  BANNERS: 5 * 1000,        // 5s cache (fast admin sync)
  MAINTENANCE: 5 * 1000     // 5s cache (fast admin sync)
};

const cache = {
  users: { data: null, lastFetched: 0, version: 0, inflight: null },
  transactions: { data: null, lastFetched: 0, version: 0, inflight: null },
  channels: { data: null, lastFetched: 0, version: 0, inflight: null },
  settings: { data: null, lastFetched: 0, version: 0, inflight: null },
  tasks: { data: null, lastFetched: 0, version: 0, inflight: null },
  submissions: { data: null, lastFetched: 0, version: 0, inflight: null },
  notifications: { data: null, lastFetched: 0, version: 0, inflight: null },
  upiAccounts: { data: null, lastFetched: 0, version: 0, inflight: null },
  sellRequests: { data: null, lastFetched: 0, version: 0, inflight: null },
  depositOrders: { data: null, lastFetched: 0, version: 0, inflight: null },
  banners: { data: null, lastFetched: 0, version: 0, inflight: null },
  maintenance: { data: null, lastFetched: 0, version: 0, inflight: null }
};

export function invalidateCache(key) {
  if (cache[key]) {
    cache[key].data = null;
    cache[key].lastFetched = 0;
    cache[key].version += 1;
    cache[key].inflight = null;
  }
}

// In-Memory fallback & caching layer (Real Users Only - Demo Data Removed)
let dbState = {
  users: [
    {
      id: 'USR-ADMIN',
      uid: 'FP-ADMIN',
      fullName: 'The FamPay SuperAdmin',
      email: 'admin@thefampay.com',
      mobile: '+91 99999 88888',
      password: 'Admin@FamPay2026',
      role: 'ADMIN',
      inrBalance: 0,
      usdtBalance: 0,
      tokenBalance: 0,
      tradingVolume: 0,
      spinChances: 0,
      fundLocked: false,
      sellAllowed: true,
      pinLocked: false,
      transactionPin: '',
      pinConfigured: false,
      pinAttempts: 0,
      referralCode: 'ADMIN-ROOT',
      status: 'active',
      createdAt: new Date().toISOString()
    }
  ],
  transactions: [],
  paymentChannels: [
    {
      id: 'CH-01',
      type: 'UPI',
      label: 'VIP Instant UPI (Primary)',
      upiId: 'thefampay@yesbank',
      qrUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=upi://pay?pa=thefampay@yesbank&pn=The%20FamPay&cu=INR',
      isActive: true,
      minDeposit: 500,
      extraRewardPercent: 2,
      createdAt: new Date().toISOString()
    },
    {
      id: 'CH-02',
      type: 'BANK',
      label: 'HDFC Corporate Current A/C',
      bankName: 'HDFC Bank Ltd',
      accountNumber: '50200088991122',
      ifscCode: 'HDFC0001234',
      holderName: 'The FamPay Technologies Pvt Ltd',
      isActive: true,
      minDeposit: 1000,
      extraRewardPercent: 3,
      createdAt: new Date().toISOString()
    },
    {
      id: 'CH-03',
      type: 'CRYPTO',
      label: 'USDT TRC20 Fast Deposit',
      cryptoChain: 'TRC20',
      walletAddress: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
      isActive: true,
      minDeposit: 50,
      extraRewardPercent: 2,
      createdAt: new Date().toISOString()
    },
    {
      id: 'CH-04',
      type: 'CRYPTO',
      label: 'USDT BEP20 Low Fee Deposit',
      cryptoChain: 'BEP20',
      walletAddress: '0x55d398326f99059fF775485246999027B3197955',
      isActive: true,
      minDeposit: 50,
      extraRewardPercent: 2,
      createdAt: new Date().toISOString()
    }
  ],
  tasks: [
    {
      id: 'TASK-01',
      title: 'Human Verification: Social Community Share',
      description: 'Share The FamPay on Telegram / WhatsApp and upload screenshot proof to verify account & unlock full limits.',
      rewardInr: 200,
      type: 'HUMAN_VERIFICATION',
      status: 'ACTIVE',
      proofRequired: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 'TASK-02',
      title: 'Join Official VIP Telegram Channel',
      description: 'Subscribe to our verified Telegram broadcast channel and submit screenshot proof.',
      rewardInr: 100,
      type: 'HUMAN_VERIFICATION',
      status: 'ACTIVE',
      proofRequired: true,
      createdAt: new Date().toISOString()
    }
  ],
  taskSubmissions: [],
  settings: {
    general: {
      appName: 'The FamPay',
      appTagline: 'Instant Token Exchange & Secure Digital Wallet',
      appTheme: 'classic',
      minDeposit: 500,
      minWithdraw: 100
    },
    rates: {
      marketRate: 98.50,
      appRate: 100.00,
      tokenBuyPrice: 100.00,
      tokenSellPrice: 98.00,
      usdtInrRate: 88.50,
      extraBonusPercent: 2
    },
    referral: {
      l1Percent: 30,
      l2Percent: 10,
      l3Percent: 5
    },
    dailyRewards: {
      enabled: true,
      title: 'Daily Reward Ladder',
      tiers: [
        { name: 'Tier 1', minAmount: 500, rewardInr: 20 },
        { name: 'Tier 2', minAmount: 2500, rewardInr: 100 },
        { name: 'Tier 3', minAmount: 10000, rewardInr: 500 },
        { name: 'VIP 4', minAmount: 50000, rewardInr: 5000 }
      ]
    },
    support: {
      telegramGroup: 'https://t.me/thefampayofficial',
      telegramChannel: 'https://t.me/thefampaychannel',
      whatsapp: 'https://wa.me/919876543210',
      email: 'fastpay00005@gmail.com',
      supportEmail: 'fastpay00005@gmail.com',
      telegramEnabled: true,
      whatsappEnabled: true,
      emailEnabled: true
    },
    spin: {
      enabled: true,
      spinPrice: 50,
      welcomeFreeSpins: 1,
      minTradingVolumeForSpin: 10000,
      usdtVolumeForSpin: 100,
      prizes: [
        { id: 'p1', label: '₹10 Cash', value: 10, type: 'cash', color: '#7C3AED', textColor: '#FFFFFF', weight: 28 },
        { id: 'p2', label: '₹25 Cash', value: 25, type: 'cash', color: '#EC4899', textColor: '#FFFFFF', weight: 24 },
        { id: 'p3', label: '₹50 Cash', value: 50, type: 'cash', color: '#10B981', textColor: '#FFFFFF', weight: 18 },
        { id: 'p4', label: '₹100 Cash', value: 100, type: 'cash', color: '#F59E0B', textColor: '#FFFFFF', weight: 12 },
        { id: 'p5', label: 'Better Luck', value: 0, type: 'empty', color: '#64748B', textColor: '#FFFFFF', weight: 10 },
        { id: 'p6', label: '₹200 Cash', value: 200, type: 'cash', color: '#06B6D4', textColor: '#FFFFFF', weight: 5 },
        { id: 'p7', label: '₹500 Jackpot', value: 500, type: 'cash', color: '#EF4444', textColor: '#FFFFFF', weight: 2 },
        { id: 'p8', label: '₹5 Bonus', value: 5, type: 'cash', color: '#8B5CF6', textColor: '#FFFFFF', weight: 1 },
      ]
    }
  },
  notifications: [],
  upiAccounts: [],
  sellRequests: [],
  depositOrders: [],
  spinHistory: [],
  banners: [
    {
      id: 'BANNER-01',
      title: 'Welcome to The FamPay VIP Exchange',
      imageUrl: 'https://images.unsplash.com/photo-1621416894569-0f39ed31d247?auto=format&fit=crop&w=800&q=80',
      linkUrl: '/deposit',
      isActive: true,
      createdAt: new Date().toISOString()
    }
  ],
  maintenance: {
    isEnabled: false,
    message: 'System upgrade in progress. Normal operations will resume shortly.',
    scheduledEnd: null
  },
  userReadNotifications: {}
};

// Check if SQL tables exist
let sqlTablesAvailable = false;

export async function syncUsersFromSql() {
  if (!sqlTablesAvailable) return;
  try {
    const users = await getAllUsers();
    if (users && users.length > 0) {
      users.forEach(u => {
        const idx = dbState.users.findIndex(x => x.id === u.id || x.uid === u.uid);
        if (idx >= 0) {
          dbState.users[idx] = { ...dbState.users[idx], ...u };
        } else {
          dbState.users.push(u);
        }
      });
      console.log(`✅ Synchronized ${users.length} users into live memory state.`);
    }
  } catch (err) {
    console.warn('Sync users from SQL error:', err.message);
  }
}

export async function seedInitialSqlData() {
  if (!sqlTablesAvailable) return;
  try {
    const { data: existingTasks } = await supabase.from('tasks').select('id');
    if (!existingTasks || existingTasks.length === 0) {
      for (const t of dbState.tasks) {
        await supabase.from('tasks').insert({
          id: t.id,
          title: t.title,
          description: t.description,
          reward_inr: t.rewardInr,
          type: t.type,
          status: t.status,
          proof_required: t.proofRequired
        });
      }
      console.log('✅ Seeded default tasks into Supabase tasks table.');
    }
  } catch (err) {
    console.warn('Seeding tasks error:', err.message);
  }
}

export async function checkSqlTables() {
  try {
    const { data, error } = await supabase.from('users').select('id').limit(1);
    if (!error) {
      sqlTablesAvailable = true;
      console.log('✅ Supabase PostgreSQL Tables detected and ACTIVE!');
      await syncUsersFromSql();
      await syncSettingsFromSql();
      await seedInitialSqlData();
      return true;
    }
    sqlTablesAvailable = false;
    return false;
  } catch {
    sqlTablesAvailable = false;
    return false;
  }
}

export async function syncSettingsFromSql() {
  if (!sqlTablesAvailable) return;
  try {
    const { data, error } = await supabase.from('settings').select('*');
    if (!error && data) {
      data.forEach(item => {
        if (item.key === 'user_read_notifications') {
          dbState.userReadNotifications = item.value || {};
        } else if (item.key === 'maintenance') {
          dbState.maintenance = item.value || { isEnabled: false };
        } else if (item.key === 'banners') {
          dbState.banners = item.value || [];
        } else {
          dbState.settings[item.key] = item.value;
        }
      });
      console.log('✅ Synchronized settings and read notifications from Supabase SQL.');
    }
  } catch (err) {
    console.warn('Sync settings from SQL error:', err.message);
  }
}

// Ensure Storage Buckets exist
export async function initStorage() {
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const bucketNames = (buckets || []).map(b => b.name);

    if (!bucketNames.includes(PROOFS_BUCKET)) {
      await supabase.storage.createBucket(PROOFS_BUCKET, { public: true });
      console.log(`[Storage] Created bucket: ${PROOFS_BUCKET}`);
    }
    if (!bucketNames.includes(DATA_BUCKET)) {
      await supabase.storage.createBucket(DATA_BUCKET, { public: true });
      console.log(`[Storage] Created bucket: ${DATA_BUCKET}`);
    }

    // Only load JSON state from Storage if SQL tables are NOT available
    if (!sqlTablesAvailable) {
      let loadedFromSupabase = false;
      try {
        const { data: fileData, error } = await supabase.storage
          .from(DATA_BUCKET)
          .download(STATE_FILE);

        if (!error && fileData) {
          const text = await fileData.text();
          const parsed = JSON.parse(text);
          if (parsed && parsed.users) {
            dbState = parsed;
            loadedFromSupabase = true;
            console.log(`✅ Loaded fallback database state from Supabase Storage (${dbState.users.length} users, ${dbState.transactions.length} txs)`);
          }
        }
      } catch {}

      if (!loadedFromSupabase && fs.existsSync(LOCAL_STATE_PATH)) {
        try {
          const localText = fs.readFileSync(LOCAL_STATE_PATH, 'utf-8');
          const parsedLocal = JSON.parse(localText);
          if (parsedLocal && parsedLocal.users) {
            dbState = parsedLocal;
            console.log(`✅ Loaded local disk fallback state (${dbState.users.length} users, ${dbState.transactions.length} txs)`);
          }
        } catch (localErr) {
          console.warn('[Local State Load Error]:', localErr.message);
        }
      }
    } else {
      // With SQL active, ensure in-memory fallback has 0 fake transactions
      dbState.transactions = [];
    }
  } catch (err) {
    console.warn('[Storage Init Error]:', err.message);
    if (!sqlTablesAvailable && fs.existsSync(LOCAL_STATE_PATH)) {
      try {
        const parsedLocal = JSON.parse(fs.readFileSync(LOCAL_STATE_PATH, 'utf-8'));
        if (parsedLocal && parsedLocal.users) {
          dbState = parsedLocal;
          console.log(`✅ Loaded local disk fallback state (${dbState.users.length} users)`);
        }
      } catch {}
    }
  }
}

// Persist entire dbState to local disk & Supabase Storage bucket 'data' (Only used as fallback when SQL is unavailable)
export async function persistStateToSupabase() {
  if (sqlTablesAvailable) {
    // PostgreSQL tables are the active source of truth. Do not burn Storage egress.
    return;
  }
  const jsonStr = JSON.stringify(dbState, null, 2);
  try {
    fs.writeFileSync(LOCAL_STATE_PATH, jsonStr, 'utf-8');
  } catch (localWriteErr) {
    console.warn('[Local Persist Error]:', localWriteErr.message);
  }
  try {
    const buffer = Buffer.from(jsonStr, 'utf-8');
    await supabase.storage
      .from(DATA_BUCKET)
      .upload(STATE_FILE, buffer, {
        contentType: 'application/json',
        upsert: true
      });
  } catch (err) {
    console.error('[Persist Error]:', err.message);
  }
}

// Upload file to Supabase Storage proofs bucket
export async function uploadProofToSupabase(fileBuffer, originalName, mimeType) {
  const ext = originalName.split('.').pop() || 'png';
  const fileName = `proof_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}.${ext}`;

  const { data, error } = await supabase.storage
    .from(PROOFS_BUCKET)
    .upload(fileName, fileBuffer, {
      contentType: mimeType || 'image/jpeg',
      upsert: true
    });

  if (error) {
    throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }

  const { data: publicUrlData } = supabase.storage
    .from(PROOFS_BUCKET)
    .getPublicUrl(fileName);

  return {
    path: fileName,
    publicUrl: publicUrlData.publicUrl
  };
}

// ==========================================
// DB SERVICE METHODS (USERS)
// ==========================================
export async function getAllUsers() {
  if (cache.users.data && (Date.now() - cache.users.lastFetched < CACHE_TTL.USERS)) {
    return cache.users.data;
  }
  if (cache.users.inflight) {
    return cache.users.inflight;
  }

  if (sqlTablesAvailable) {
    const startVer = cache.users.version;
    const req = (async () => {
      try {
        const [{ data, error }, settings] = await Promise.all([
          supabase.from('users').select('*').order('created_at', { ascending: false }),
          getAppSettings().catch(() => ({}))
        ]);
        if (!error && data) {
          const rbacMeta = settings?.user_rbac_meta || dbState.settings?.user_rbac_meta || {};
          const downlineCounts = new Map();
          for (const other of data) {
            if (other.referred_by) {
              const refKey = String(other.referred_by).toUpperCase();
              downlineCounts.set(refKey, (downlineCounts.get(refKey) || 0) + 1);
            }
          }

          const mapped = data.map(u => {
            const isPaused = u.account_paused !== undefined ? Boolean(u.account_paused) : (u.status === 'paused');
            const fallbackUser = dbState.users.find(du => du.id === u.id || du.uid === u.uid) || {};
            const meta = rbacMeta[u.id] || {};
            const code = u.referral_code || fallbackUser.referralCode || `FP${Math.floor(100000 + Math.random() * 900000)}`;
            const directDownlineCount = downlineCounts.get(String(code).toUpperCase()) || 0;

            return {
              id: u.id,
              uid: u.uid,
              fullName: u.full_name,
              email: u.email,
              mobile: u.mobile,
              password: u.password,
              role: u.role,
              permissions: Array.isArray(u.permissions) ? u.permissions : (Array.isArray(meta.permissions) ? meta.permissions : fallbackUser.permissions),
              managedById: u.managed_by_id || meta.managedById || fallbackUser.managedById || null,
              pendingBalance: Number(meta.pendingBalance ?? fallbackUser.pendingBalance ?? 0),
              inrBalance: Number(u.inr_balance || 0),
              usdtBalance: Number(u.usdt_balance || 0),
              tokenBalance: Number(u.token_balance || fallbackUser.tokenBalance || 0),
              tradingVolume: Number(u.trading_volume || 0),
              spinChances: u.spin_chances || 0,
              welcomeSpinGranted: Boolean(u.welcome_spin_granted || fallbackUser.welcomeSpinGranted),
              fundLocked: Boolean(u.fund_locked),
              sellAllowed: u.sell_allowed !== false,
              accountPaused: isPaused,
              depositAllowed: meta.depositAllowed !== undefined ? Boolean(meta.depositAllowed) : (u.deposit_allowed !== undefined ? (u.deposit_allowed !== false) : true),
              autoSellEnabled: Boolean(meta.autoSellEnabled ?? fallbackUser.autoSellEnabled),
              autoSellUpdatedAt: meta.autoSellUpdatedAt || fallbackUser.autoSellUpdatedAt || null,
              unlockRequirement: meta.unlockRequirement !== undefined ? meta.unlockRequirement : (fallbackUser.unlockRequirement || null),
              pinLocked: Boolean(u.pin_locked),
              transactionPin: u.transaction_pin || '',
              pinConfigured: meta.pinConfigured === true || fallbackUser.pinConfigured === true,
              pinAttempts: u.pin_attempts || 0,
              pinAttemptWindowStart: Number(meta.pinAttemptWindowStart ?? fallbackUser.pinAttemptWindowStart ?? 0) || null,
              pinLockedUntil: Number(meta.pinLockedUntil ?? fallbackUser.pinLockedUntil ?? 0) || null,
              referralCode: code,
              referredBy: u.referred_by || fallbackUser.referredBy || null,
              referralCount: directDownlineCount || fallbackUser.referralCount || 0,
              referralBonus: Number(meta.referralBonus ?? fallbackUser.referralBonus ?? 0),
              referralEarnings: Number(meta.referralEarnings ?? fallbackUser.referralEarnings ?? 0),
              upiId: u.upi_id || fallbackUser.upiId || '',
              avatar: fallbackUser.avatar || 'avatar-1',
              status: isPaused && u.status === 'active' ? 'paused' : (u.status || 'active'),
              createdAt: u.created_at
            };
          });
          if (!mapped.some(u => u.id === 'USR-ADMIN')) {
            const defaultAdmin = dbState.users.find(u => u.id === 'USR-ADMIN');
            if (defaultAdmin) mapped.unshift(defaultAdmin);
          }
          if (cache.users.version === startVer) {
            cache.users.data = mapped;
            cache.users.lastFetched = Date.now();
          }
          return mapped;
        }
      } catch (err) {
        console.warn('getAllUsers SQL error:', err.message);
      } finally {
        if (cache.users.inflight === req) {
          cache.users.inflight = null;
        }
      }
      return dbState.users;
    })();
    cache.users.inflight = req;
    return req;
  }
  return dbState.users;
}

export async function findUserByEmailOrMobile(identifier) {
  const users = await getAllUsers();
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  const ident = raw.toLowerCase();
  return users.find(u =>
    (u.email && u.email.toLowerCase() === ident) ||
    (u.mobile && u.mobile.trim() !== '' && u.mobile.trim() === raw)
  );
}

export async function findUserById(id) {
  if (!id) return null;
  // If memory cache exists, look up instantly with 0 Supabase egress
  if (cache.users.data) {
    const found = cache.users.data.find(u => u.id === id || u.uid === id);
    if (found) return found;
  }
  const users = await getAllUsers();
  const fromList = users.find(u => u.id === id || u.uid === id);
  if (fromList) return fromList;
  return (dbState.users || []).find(u => u.id === id || u.uid === id) || null;
}

export async function createNewUser(userData) {
  const allUsersList = await getAllUsers();
  const existingCodes = new Set(allUsersList.map(u => (u.referralCode || '').toUpperCase()).filter(Boolean));
  const existingUids = new Set(
    allUsersList.flatMap(u => {
      const raw = (u.uid || '').toUpperCase();
      return raw ? [raw, raw.replace(/-/g, '')] : [];
    })
  );

  // Generate unique permanent referral code (Format: FP + 6 Digits, e.g. FP892401)
  let ownReferralCode = '';
  do {
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    ownReferralCode = `FP${randomSuffix}`;
  } while (existingCodes.has(ownReferralCode) || existingUids.has(ownReferralCode));

  // Generate collision-free unique User UID (Format: FP + 5 Digits, e.g. FP33981)
  let randomUid = '';
  do {
    randomUid = `FP${Math.floor(10000 + Math.random() * 90000)}`;
  } while (existingUids.has(randomUid) || existingCodes.has(randomUid));

  // Validate referredBy code (if user provided one during signup)
  let validReferredBy = null;
  const rawRef = userData.referredBy || userData.referralCodeEntered || (typeof userData.referralCode === 'string' && userData.referralCode.trim() !== '' ? userData.referralCode.trim().toUpperCase() : null);
  
  if (rawRef) {
    const cleanRef = rawRef.trim().toUpperCase();
    const referrer = allUsersList.find(u => 
      (u.referralCode && u.referralCode.toUpperCase() === cleanRef) ||
      (u.uid && u.uid.toUpperCase() === cleanRef)
    );
    if (referrer) {
      validReferredBy = referrer.referralCode || referrer.uid;
      referrer.referralCount = (referrer.referralCount || 0) + 1;
      await updateUserRecord(referrer.id, { referralCount: referrer.referralCount });
      console.log(`[Referral System] New user linked to referrer: ${referrer.fullName} (${validReferredBy})`);
    } else {
      console.log(`[Referral System] Provided referral code "${cleanRef}" not found. Proceeding as direct signup.`);
    }
  }

  let uniqueId = '';
  const existingIds = new Set(allUsersList.map(u => u.id));
  do {
    uniqueId = `USR-${Math.floor(1000 + Math.random() * 9000)}`;
  } while (existingIds.has(uniqueId));

  const newUser = {
    id: uniqueId,
    uid: randomUid,
    fullName: userData.fullName || 'FamPay User',
    email: (userData.email || '').toLowerCase().trim(),
    mobile: (userData.mobile || '').trim(),
    password: userData.password || `auth_${Date.now()}`,
    avatar: userData.avatar || '',
    role: userData.role || 'USER',
    inrBalance: userData.inrBalance ?? 0,
    usdtBalance: userData.usdtBalance ?? 0,
    tokenBalance: 0,
    tradingVolume: 0,
    spinChances: userData.spinChances !== undefined ? userData.spinChances : (dbState.settings?.spin?.enabled !== false ? (dbState.settings?.spin?.welcomeFreeSpins ?? 1) : 0),
    welcomeSpinGranted: true,
    fundLocked: false,
    sellAllowed: true,
    autoSellEnabled: false,
    depositAllowed: true,
    accountPaused: false,
    pinLocked: false,
    transactionPin: userData.transactionPin || '',
    pinConfigured: Boolean(userData.pinConfigured && userData.transactionPin && String(userData.transactionPin).trim().length === 4),
    pinAttempts: 0,
    referralCode: ownReferralCode,
    referredBy: validReferredBy,
    referralCount: 0,
    referralEarnings: 0,
    permissions: Array.isArray(userData.permissions) ? userData.permissions : undefined,
    managedById: userData.managedById || null,
    status: 'active',
    createdAt: new Date().toISOString()
  };

  if (newUser.permissions || newUser.managedById || newUser.pinConfigured) {
    await updateAppSetting('user_rbac_meta', {
      [newUser.id]: {
        ...(newUser.permissions ? { permissions: newUser.permissions } : {}),
        ...(newUser.managedById ? { managedById: newUser.managedById } : {}),
        ...(newUser.pinConfigured ? { pinConfigured: true } : {})
      }
    }).catch(() => {});
  }

  if (sqlTablesAvailable) {
    try {
      const sqlUserData = {
        id: newUser.id,
        uid: newUser.uid,
        full_name: newUser.fullName,
        email: newUser.email,
        mobile: newUser.mobile,
        password: newUser.password,
        role: newUser.role,
        inr_balance: newUser.inrBalance || 0,
        usdt_balance: newUser.usdtBalance || 0,
        token_balance: newUser.tokenBalance || 0,
        trading_volume: newUser.tradingVolume || 0,
        spin_chances: newUser.spinChances || 0,
        welcome_spin_granted: Boolean(newUser.welcomeSpinGranted),
        fund_locked: Boolean(newUser.fundLocked),
        sell_allowed: newUser.sellAllowed !== false,
        pin_locked: Boolean(newUser.pinLocked),
        transaction_pin: newUser.transactionPin || '',
        pin_attempts: newUser.pinAttempts || 0,
        referral_code: newUser.referralCode,
        referred_by: newUser.referredBy,
        status: newUser.status || 'active'
      };
      const { error: insertErr } = await supabase.from('users').insert(sqlUserData);
      if (insertErr) {
        console.warn('SQL insert user error (retrying core columns):', insertErr.message);
        const coreSqlUserData = {
          id: newUser.id,
          uid: newUser.uid,
          full_name: newUser.fullName,
          email: newUser.email,
          mobile: newUser.mobile,
          password: newUser.password,
          role: newUser.role,
          inr_balance: newUser.inrBalance || 0,
          usdt_balance: newUser.usdtBalance || 0,
          trading_volume: newUser.tradingVolume || 0,
          spin_chances: newUser.spinChances || 0,
          fund_locked: Boolean(newUser.fundLocked),
          sell_allowed: newUser.sellAllowed !== false,
          pin_locked: Boolean(newUser.pinLocked),
          transaction_pin: newUser.transactionPin || '',
          pin_attempts: newUser.pinAttempts || 0,
          referral_code: newUser.referralCode,
          referred_by: newUser.referredBy,
          status: newUser.status || 'active'
        };
        const { error: retryErr } = await supabase.from('users').insert(coreSqlUserData);
        if (retryErr) {
          console.error('SQL core insert user error:', retryErr.message);
        } else {
          console.log(`✅ Saved new user ${newUser.id} (${newUser.fullName}) via core columns!`);
        }
      } else {
        console.log(`✅ Saved new user ${newUser.id} (${newUser.fullName}) to Supabase PostgreSQL table!`);
      }
    } catch (err) {
      console.warn('SQL insert user error:', err.message);
    }
  }

  // Also sync to Supabase Auth
  try {
    await supabase.auth.admin.createUser({
      email: newUser.email,
      password: newUser.password,
      email_confirm: true,
      user_metadata: {
        fullName: newUser.fullName,
        mobile: newUser.mobile,
        uid: newUser.uid,
        role: newUser.role
      }
    });
  } catch (err) {
    console.log('[Supabase Auth Sync Notice]:', err.message);
  }

  dbState.users.push(newUser);
  if (Array.isArray(cache.users.data)) {
    cache.users.data = [...cache.users.data.filter(u => u.id !== newUser.id), newUser];
    cache.users.lastFetched = Date.now();
  } else {
    invalidateCache('users');
  }
  await persistStateToSupabase();
  return newUser;
}

export async function updateUserRecord(id, updates) {
  let user = dbState.users.find(u => u.id === id || u.uid === id);
  if (!user) {
    const fetched = await findUserById(id);
    if (fetched) {
      user = fetched;
      dbState.users.push(user);
    }
  }
  if (!user) return null;

  // Handle status and accountPaused coordination
  if (updates.accountPaused !== undefined) {
    if (updates.accountPaused && user.status !== 'blocked') {
      user.status = 'paused';
    } else if (!updates.accountPaused && user.status === 'paused') {
      user.status = 'active';
    }
  }

  if (updates.status === 'paused') {
    updates.accountPaused = true;
  } else if (updates.status === 'active' && user.accountPaused) {
    updates.accountPaused = false;
  }

  // UID and primary ID are permanent and immutable once created
  const safeUpdates = { ...updates };
  delete safeUpdates.id;
  delete safeUpdates.uid;

  Object.assign(user, safeUpdates);

  if (
    updates.permissions !== undefined ||
    updates.managedById !== undefined ||
    updates.pendingBalance !== undefined ||
    updates.referralBonus !== undefined ||
    updates.referralEarnings !== undefined ||
    updates.pinConfigured !== undefined ||
    updates.pinAttemptWindowStart !== undefined ||
    updates.pinLockedUntil !== undefined ||
    updates.autoSellEnabled !== undefined ||
    updates.autoSellUpdatedAt !== undefined ||
    updates.depositAllowed !== undefined ||
    updates.unlockRequirement !== undefined
  ) {
    const curSettings = await getAppSettings().catch(() => ({}));
    const prevMeta = curSettings?.user_rbac_meta?.[user.id] || {};
    await updateAppSetting('user_rbac_meta', {
      [user.id]: {
        ...prevMeta,
        ...(updates.permissions !== undefined ? { permissions: updates.permissions } : {}),
        ...(updates.managedById !== undefined ? { managedById: updates.managedById } : {}),
        ...(updates.pendingBalance !== undefined ? { pendingBalance: Number(updates.pendingBalance) } : {}),
        ...(updates.referralBonus !== undefined ? { referralBonus: Number(updates.referralBonus) } : {}),
        ...(updates.referralEarnings !== undefined ? { referralEarnings: Number(updates.referralEarnings) } : {}),
        ...(updates.pinConfigured !== undefined ? { pinConfigured: Boolean(updates.pinConfigured) } : {}),
        ...(updates.pinAttemptWindowStart !== undefined ? { pinAttemptWindowStart: updates.pinAttemptWindowStart } : {}),
        ...(updates.pinLockedUntil !== undefined ? { pinLockedUntil: updates.pinLockedUntil } : {}),
        ...(updates.autoSellEnabled !== undefined ? { autoSellEnabled: Boolean(updates.autoSellEnabled) } : {}),
        ...(updates.autoSellUpdatedAt !== undefined ? { autoSellUpdatedAt: updates.autoSellUpdatedAt } : {}),
        ...(updates.depositAllowed !== undefined ? { depositAllowed: Boolean(updates.depositAllowed) } : {}),
        ...(updates.unlockRequirement !== undefined ? { unlockRequirement: updates.unlockRequirement } : {})
      }
    }).catch(() => {});
  }

  if (sqlTablesAvailable) {
    try {
      const sqlUpdates = {};
      if (updates.fullName !== undefined) sqlUpdates.full_name = updates.fullName;
      if (updates.email !== undefined) sqlUpdates.email = updates.email;
      if (updates.mobile !== undefined) sqlUpdates.mobile = updates.mobile;
      if (updates.role !== undefined) sqlUpdates.role = updates.role;
      if (updates.inrBalance !== undefined) sqlUpdates.inr_balance = Number(updates.inrBalance);
      if (updates.usdtBalance !== undefined) sqlUpdates.usdt_balance = Number(updates.usdtBalance);
      if (updates.tokenBalance !== undefined) sqlUpdates.token_balance = Number(updates.tokenBalance);
      if (updates.tradingVolume !== undefined) sqlUpdates.trading_volume = Number(updates.tradingVolume);
      if (updates.spinChances !== undefined) sqlUpdates.spin_chances = updates.spinChances;
      if (updates.welcomeSpinGranted !== undefined) sqlUpdates.welcome_spin_granted = Boolean(updates.welcomeSpinGranted);
      if (updates.fundLocked !== undefined) sqlUpdates.fund_locked = Boolean(updates.fundLocked);
      if (updates.sellAllowed !== undefined) sqlUpdates.sell_allowed = Boolean(updates.sellAllowed);
      if (updates.pinLocked !== undefined) sqlUpdates.pin_locked = Boolean(updates.pinLocked);
      if (updates.transactionPin !== undefined) sqlUpdates.transaction_pin = updates.transactionPin;
      if (updates.pinAttempts !== undefined) sqlUpdates.pin_attempts = updates.pinAttempts;
      if (updates.referralCode !== undefined) sqlUpdates.referral_code = updates.referralCode;
      if (updates.referredBy !== undefined) sqlUpdates.referred_by = updates.referredBy;
      if (user.status !== undefined) sqlUpdates.status = user.status;
      if (updates.password !== undefined) sqlUpdates.password = updates.password;

      // Update basic fields in Supabase
      if (Object.keys(sqlUpdates).length > 0) {
        const { error: primaryErr } = await supabase.from('users').update(sqlUpdates).eq('id', user.id);
        if (primaryErr) {
          console.warn('SQL update user primary error:', primaryErr.message);
        }
      }

      // Try extra schema fields if present in table
      if (updates.accountPaused !== undefined || updates.depositAllowed !== undefined) {
        const extraSql = {};
        if (updates.accountPaused !== undefined) extraSql.account_paused = Boolean(updates.accountPaused);
        if (updates.depositAllowed !== undefined) extraSql.deposit_allowed = Boolean(updates.depositAllowed);
        try {
          await supabase.from('users').update(extraSql).eq('id', user.id);
        } catch {
          // Fallback handled by status: 'paused'
        }
      }
    } catch (err) {
      console.warn('SQL update user error:', err.message);
    }
  }

  invalidateCache('users');
  await persistStateToSupabase();
  return user;
}

// ==========================================
// TRANSACTIONS
// ==========================================
export async function getAllTransactions() {
  if (cache.transactions.data && (Date.now() - cache.transactions.lastFetched < CACHE_TTL.TRANSACTIONS)) {
    return cache.transactions.data;
  }

  if (sqlTablesAvailable) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const { data, error } = await supabase.from('transactions').select('*').order('created_at', { ascending: false });
      if (!error && data) {
        const mapped = data.map(t => {
          const orderMatch = (dbState.depositOrders || []).find(
            o => (o.orderId && String(t.channel_label || '').includes(o.orderId)) || (t.ref_number && o.utr === t.ref_number)
          );
          const baseAmount = orderMatch?.packageAmount !== undefined ? Number(orderMatch.packageAmount) : undefined;
          const commissionAmount = orderMatch
            ? Number(((Number(orderMatch.packageAmount || 0) * Number(orderMatch.bonusPercent || 0)) / 100).toFixed(2))
            : undefined;
          const extraReward = orderMatch ? Number(orderMatch.extraReward || 0) : undefined;
          const rewardAmount = orderMatch
            ? Number(((commissionAmount || 0) + (extraReward || 0)).toFixed(2))
            : undefined;
          return {
            id: t.id,
            userId: t.user_id,
            userName: t.user_name,
            userEmail: t.user_email,
            type: t.type,
            amount: Number(t.amount),
            ...(baseAmount !== undefined ? { baseAmount, commissionAmount, extraReward, rewardAmount } : {}),
            ...(orderMatch?.orderId ? { orderId: orderMatch.orderId } : {}),
            currency: t.currency,
            method: t.method,
            status: t.status,
            refNumber: t.ref_number,
            proofUrl: t.proof_url,
            channelLabel: t.channel_label,
            adminNotes: t.admin_notes,
            createdAt: t.created_at
          };
        });
        dbState.transactions = mapped;
        cache.transactions.data = mapped;
        cache.transactions.lastFetched = Date.now();
        return mapped;
      }
      if (error) console.warn(`getAllTransactions SQL attempt ${attempt + 1} error:`, error.message);
    }
  }
  return dbState.transactions;
}

export async function addTransaction(tx) {
  const newTx = {
    id: tx.id || `TX-${Math.floor(10000 + Math.random() * 90000)}`,
    userId: tx.userId,
    userName: tx.userName || 'The FamPay User',
    userEmail: tx.userEmail || '',
    type: tx.type,
    amount: Number(tx.amount),
    currency: tx.currency || 'INR',
    method: tx.method || 'UPI',
    status: tx.status || 'PENDING',
    refNumber: tx.refNumber || '',
    proofUrl: tx.proofUrl || '',
    channelLabel: tx.channelLabel || '',
    adminNotes: tx.adminNotes || '',
    selectedTool: tx.selectedTool || '',
    packageId: tx.packageId || '',
    orderId: tx.orderId || '',
    extraReward: Number(tx.extraReward || 0),
    commissionPercent: Number(tx.commissionPercent || 0),
    createdAt: new Date().toISOString()
  };

  if (sqlTablesAvailable) {
    try {
      await supabase.from('transactions').insert({
        id: newTx.id,
        user_id: newTx.userId,
        user_name: newTx.userName,
        user_email: newTx.userEmail,
        type: newTx.type,
        amount: newTx.amount,
        currency: newTx.currency,
        method: newTx.method,
        status: newTx.status,
        ref_number: newTx.refNumber,
        proof_url: newTx.proofUrl,
        channel_label: newTx.channelLabel,
        admin_notes: newTx.adminNotes
      });
    } catch (err) {
      console.warn('SQL add transaction error:', err.message);
    }
  }

  dbState.transactions.unshift(newTx);
  invalidateCache('transactions');
  await persistStateToSupabase();
  return newTx;
}

export async function updateTransactionStatus(txId, status, adminNotes = '') {
  let tx = dbState.transactions.find(t => t.id === txId);
  if (!tx) {
    if (sqlTablesAvailable) {
      const { data } = await supabase.from('transactions').select('*').eq('id', txId).single();
      if (data) {
        tx = {
          id: data.id,
          userId: data.user_id,
          userName: data.user_name,
          userEmail: data.user_email,
          type: data.type,
          amount: Number(data.amount),
          currency: data.currency,
          method: data.method,
          status: data.status,
          refNumber: data.ref_number,
          proofUrl: data.proof_url,
          channelLabel: data.channel_label,
          adminNotes: data.admin_notes,
          createdAt: data.created_at
        };
        dbState.transactions.push(tx);
      }
    }
  }
  if (!tx) return null;

  const prevStatus = String(tx.status || '').toUpperCase();
  if (prevStatus === String(status || '').toUpperCase()) {
    return tx;
  }

  const isHoldTx =
    tx.type === 'WITHDRAWAL' &&
    (String(tx.method || '').toUpperCase() === 'HOLD' || /^HOLD-/i.test(String(tx.refNumber || '')));

  tx.status = status;
  if (adminNotes) {
    const prevNotes = String(tx.adminNotes || '');
    tx.adminNotes = /^Package:/i.test(prevNotes) && !prevNotes.includes(adminNotes)
      ? `${prevNotes} | ${adminNotes}`
      : adminNotes;
  }

  // Auto-credit/refund user balance in Supabase on approval / rejection
  if (status === 'COMPLETED') {
    let user = dbState.users.find(u => u.id === tx.userId);
    if (!user) user = await findUserById(tx.userId);
    if (user) {
      if (tx.type === 'DEPOSIT') {
        const settings = await getAppSettings();
        const usdtRate = Number(settings?.rates?.appRate || settings?.rates?.usdtInrRate || settings?.usdtInrRate || 88.5);

        if (tx.currency === 'INR') {
          const depositInr = Number(tx.amount || 0);
          const newBal = Number(user.inrBalance || 0) + depositInr;

          // PDF §3.7.1 & §4.6: Convert deposit to JTokens (amount / tokenRate) on INR deposit approval
          const tokenRate = Number(settings?.rates?.tokenBuyPrice || settings?.tokenBuyPrice || 10.0);
          const tokensToAdd = tokenRate > 0 ? Number((depositInr / tokenRate).toFixed(4)) : 0;
          const newTokenBal = Number(user.tokenBalance || 0) + tokensToAdd;

          await updateUserRecord(user.id, { inrBalance: newBal, tokenBalance: newTokenBal });

          // ----------------------------------------------------
          // 3-Generation Referral Commission Distribution (Admin-Configurable)
          // Strictly on INR deposits, USDT = 0%
          // ----------------------------------------------------
          try {
            const allUsersList = await getAllUsers();
            const l1Rate = Number(settings?.referral?.l1Percent ?? 30);
            const l2Rate = Number(settings?.referral?.l2Percent ?? 10);
            const l3Rate = Number(settings?.referral?.l3Percent ?? 5);
            
            const findReferrerByCode = (code) => {
              const clean = String(code || '').trim().toUpperCase();
              if (!clean) return null;
              return allUsersList.find(
                (u) =>
                  (u.referralCode && u.referralCode.toUpperCase() === clean) ||
                  (u.uid && u.uid.toUpperCase() === clean)
              );
            };

            const creditReferralLevel = async (referrer, rate, levelNum, msg) => {
              const commission = Number(((depositInr * rate) / 100).toFixed(2));
              if (commission <= 0) return;
              const nextBal = Number(referrer.inrBalance || 0) + commission;
              const nextEarn = Number(referrer.referralEarnings || 0) + commission;
              await updateUserRecord(referrer.id, { inrBalance: nextBal, referralEarnings: nextEarn });
              await addTransaction({
                userId: referrer.id,
                userName: referrer.fullName || 'FamPay User',
                userEmail: referrer.email || '',
                type: 'REFERRAL_BONUS',
                amount: commission,
                currency: 'INR',
                method: 'REFERRAL',
                status: 'COMPLETED',
                refNumber: `REF-L${levelNum}-${Date.now().toString().slice(-6)}`,
                channelLabel: `Level ${levelNum} Referral Bonus`,
                adminNotes: `${rate}% commission from ${user.uid || user.fullName || 'downline'} deposit ₹${depositInr}`
              });
              await addNotification({
                targetType: 'SPECIFIC',
                targetUserId: referrer.id,
                title: `🎉 Level ${levelNum} Commission Earned!`,
                message: msg(commission)
              });
            };

            // Level 1 Referrer
            if (user.referredBy && l1Rate > 0) {
              const l1User = findReferrerByCode(user.referredBy);
              if (l1User && l1User.id !== user.id) {
                await creditReferralLevel(
                  l1User,
                  l1Rate,
                  1,
                  (c) => `You earned ₹${c.toLocaleString('en-IN')} (${l1Rate}% Commission) from ${user.fullName || 'a member'}'s deposit of ₹${depositInr.toLocaleString('en-IN')}!`
                );

                // Level 2 Referrer
                if (l1User.referredBy && l2Rate > 0) {
                  const l2User = findReferrerByCode(l1User.referredBy);
                  if (l2User && l2User.id !== user.id && l2User.id !== l1User.id) {
                    await creditReferralLevel(
                      l2User,
                      l2Rate,
                      2,
                      (c) => `You earned ₹${c.toLocaleString('en-IN')} (${l2Rate}% Commission) from downline deposit of ₹${depositInr.toLocaleString('en-IN')}!`
                    );

                    // Level 3 Referrer
                    if (l2User.referredBy && l3Rate > 0) {
                      const l3User = findReferrerByCode(l2User.referredBy);
                      if (l3User && l3User.id !== user.id && l3User.id !== l1User.id && l3User.id !== l2User.id) {
                        await creditReferralLevel(
                          l3User,
                          l3Rate,
                          3,
                          (c) => `You earned ₹${c.toLocaleString('en-IN')} (${l3Rate}% Commission) from Level 3 downline deposit!`
                        );
                      }
                    }
                  }
                }
              }
            }
          } catch (commErr) {
            console.warn('Referral commission calculation error:', commErr.message);
          }
        } else if (tx.currency === 'USDT') {
          // Per PDF Spec 2.12.2 & 3.7.2: USDT is converted to INR at usdtRate and credited to Available Balance
          // Per PDF Spec 4.8: USDT deposits pay 0% referral commission (Commission is strictly 0 for USDT)
          const inrCredit = Number((Number(tx.amount || 0) * usdtRate).toFixed(2));
          const newBal = Number(user.inrBalance || 0) + inrCredit;
          await updateUserRecord(user.id, { inrBalance: newBal });
        }

        // Auto-Credit Daily Reward Ladder Tiers upon Deposit Completion
        try {
          const drCfg = settings?.dailyRewards || {};
          if (drCfg.enabled !== false) {
            const rawTiers = Array.isArray(drCfg.tiers) && drCfg.tiers.length > 0
              ? drCfg.tiers
              : [
                  { name: 'Tier 1', minAmount: 500, rewardInr: 25 },
                  { name: 'Tier 2', minAmount: 2500, rewardInr: 150 },
                  { name: 'Tier 3', minAmount: 10000, rewardInr: 500 },
                  { name: 'VIP 4', minAmount: 50000, rewardInr: 5000 }
                ];
            const tiers = rawTiers
              .map((t, i) => ({
                name: String(t.name || `Tier ${i + 1}`).trim(),
                minAmount: Number(t.minAmount ?? 0),
                rewardInr: Number(t.rewardInr ?? 0)
              }))
              .filter(t => t.minAmount > 0 && t.rewardInr > 0)
              .sort((a, b) => a.minAmount - b.minAmount);

            const todayKey = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
            const allTxsList = await getAllTransactions();
            let todayDepositsInr = 0;
            const claimedTierRefs = new Set();

            for (const item of allTxsList) {
              if (!item || (item.userId !== user.id && item.userId !== user.uid)) continue;
              const itemDay = item.createdAt
                ? new Date(new Date(item.createdAt).getTime() + 330 * 60000).toISOString().slice(0, 10)
                : '';
              if (itemDay !== todayKey) continue;
              if (item.type === 'DEPOSIT' && item.status === 'COMPLETED') {
                const amtInr = item.currency === 'USDT'
                  ? Number(item.amountInr || (Number(item.amount || 0) * usdtRate))
                  : Number(item.amountInr ?? item.amount ?? 0);
                todayDepositsInr += amtInr;
              }
              if (item.type === 'REWARD' && item.refNumber && String(item.refNumber).startsWith(`DR-${todayKey}-`)) {
                claimedTierRefs.add(String(item.refNumber));
              }
            }

            const freshUser = await findUserById(user.id);
            let runningInr = Number(freshUser?.inrBalance ?? user.inrBalance ?? 0);

            for (const tier of tiers) {
              const refCode = `DR-${todayKey}-${tier.name}`;
              if (todayDepositsInr >= tier.minAmount && !claimedTierRefs.has(refCode)) {
                claimedTierRefs.add(refCode);
                runningInr += tier.rewardInr;
                await updateUserRecord(user.id, { inrBalance: runningInr });
                await addTransaction({
                  userId: user.id,
                  userName: user.fullName || 'FamPay User',
                  userEmail: user.email || '',
                  type: 'REWARD',
                  amount: tier.rewardInr,
                  currency: 'INR',
                  method: 'SYSTEM',
                  status: 'COMPLETED',
                  refNumber: refCode,
                  channelLabel: `Daily Reward: ${tier.name}`,
                  adminNotes: `Auto-credited for completing ${tier.name} (₹${tier.minAmount})`
                });
                await addNotification({
                  targetType: 'SPECIFIC',
                  targetUserId: user.id,
                  title: '🎁 Daily Reward Auto-Credited!',
                  message: `Congratulations! You reached ${tier.name} (₹${tier.minAmount.toLocaleString('en-IN')}) today and ₹${tier.rewardInr.toLocaleString('en-IN')} has been automatically added to your wallet.`
                });
              }
            }
          }
        } catch (drErr) {
          console.warn('Daily reward auto-credit error:', drErr.message);
        }
      } else if (isHoldTx && prevStatus === 'PENDING') {
        const curPending = Number(user.pendingBalance || 0);
        const clearAmt = Math.min(curPending, Number(tx.amount || 0));
        if (clearAmt > 0) {
          await updateUserRecord(user.id, {
            pendingBalance: Math.max(0, curPending - clearAmt)
          });
        }
      }
    }

    if (tx.type === 'DEPOSIT') {
      const isUsdt = tx.currency === 'USDT';
      const settings = await getAppSettings();
      const usdtRate = Number(settings?.rates?.appRate || settings?.rates?.usdtInrRate || settings?.usdtInrRate || 88.5);
      const creditedDisplay = isUsdt 
        ? `${tx.amount} USDT (₹${(Number(tx.amount) * usdtRate).toLocaleString('en-IN')})` 
        : `₹${Number(tx.amount).toLocaleString('en-IN')}`;

      await addNotification({
        targetType: 'SPECIFIC',
        targetUserId: tx.userId,
        title: '✅ Deposit Success',
        message: `Your deposit of ${creditedDisplay} has been verified and added to your balance!`
      });
    } else if (tx.type === 'WITHDRAWAL') {
      await addNotification({
        targetType: 'SPECIFIC',
        targetUserId: tx.userId,
        title: '✅ Withdrawal Success',
        message: `Your payout of ₹${Number(tx.amount).toLocaleString('en-IN')} has been processed and settled!`
      });
    }
  } else if (status === 'REJECTED') {
    // If a withdrawal was rejected, refund the deducted amount back to user's wallet
    if (tx.type === 'WITHDRAWAL' && prevStatus === 'PENDING') {
      let user = dbState.users.find(u => u.id === tx.userId);
      if (!user) user = await findUserById(tx.userId);
      if (user) {
        if (tx.currency === 'INR') {
          const refundedBal = Number(user.inrBalance || 0) + Number(tx.amount || 0);
          if (isHoldTx) {
            const curPending = Number(user.pendingBalance || 0);
            const releaseAmt = Math.min(curPending, Number(tx.amount || 0));
            await updateUserRecord(user.id, {
              inrBalance: refundedBal,
              pendingBalance: Math.max(0, curPending - releaseAmt)
            });
          } else {
            await updateUserRecord(user.id, { inrBalance: refundedBal });
          }
        } else if (tx.currency === 'USDT') {
          const refundedBal = Number(user.usdtBalance || 0) + Number(tx.amount || 0);
          await updateUserRecord(user.id, { usdtBalance: refundedBal });
        }
      }
    }

    await addNotification({
      targetType: 'SPECIFIC',
      targetUserId: tx.userId,
      title: tx.type === 'DEPOSIT' ? '⚠️ Deposit Failed' : tx.type === 'WITHDRAWAL' ? '⚠️ Withdrawal Failed' : '⚠️ Transaction Failed',
      message: `Your ${tx.type.toLowerCase()} request (${tx.id}) failed.${adminNotes ? ' Reason: ' + adminNotes : ''}${tx.type === 'WITHDRAWAL' ? ' The amount has been refunded back to your wallet.' : ''}`
    });
  }

  if (sqlTablesAvailable) {
    try {
      await supabase.from('transactions').update({
        status,
        admin_notes: tx.adminNotes
      }).eq('id', txId);
    } catch (err) {
      console.warn('SQL update transaction error:', err.message);
    }
  }

  // Sync linked deposit order & deposit package status on Deposit Approval / Rejection
  if (tx.type === 'DEPOSIT' && (status === 'COMPLETED' || status === 'REJECTED')) {
    const orders = await getAllDepositOrders();
    const matchedOrder = orders.find(o =>
      (tx.orderId && o.orderId === tx.orderId) ||
      (tx.refNumber && o.utr && o.utr.toUpperCase() === tx.refNumber.toUpperCase())
    );
    if (matchedOrder) {
      matchedOrder.status = status;
      if (sqlTablesAvailable) {
        try {
          await supabase.from('deposit_orders').update({ status }).eq('id', matchedOrder.id);
        } catch {}
      }
      const pkgs = await getDepositPackages();
      const pkg = pkgs.find(p => p.id === matchedOrder.packageId || p.lockedByOrderId === matchedOrder.orderId);
      if (pkg) {
        pkg.status = status === 'COMPLETED' ? 'COMPLETED' : 'AVAILABLE';
        if (status === 'REJECTED') {
          pkg.lockedByUserId = null;
          pkg.lockedByOrderId = null;
          pkg.lockedAt = null;
          pkg.expiresAt = null;
        }
        await saveDepositPackages(pkgs);
      }
      invalidateCache('depositOrders');
    }
  }

  invalidateCache('transactions');
  await persistStateToSupabase();
  return tx;
}

export async function resolvePendingHoldTransactions(userId, releaseAmount, remainingPending = 0, adminNotes = 'Released to wallet by Admin') {
  const allTxs = await getAllTransactions();
  const pendingHolds = allTxs
    .filter(t =>
      t.userId === userId &&
      t.type === 'WITHDRAWAL' &&
      (String(t.method || '').toUpperCase() === 'HOLD' || /^HOLD-/i.test(String(t.refNumber || ''))) &&
      String(t.status || '').toUpperCase() === 'PENDING'
    )
    .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));

  let left = Number(releaseAmount || 0);
  const resolvedIds = [];
  for (const h of pendingHolds) {
    const amt = Number(h.amount || 0);
    if (remainingPending <= 0 || amt <= left) {
      h.status = 'REJECTED';
      h.adminNotes = adminNotes;
      const inState = dbState.transactions.find(t => t.id === h.id);
      if (inState) {
        inState.status = 'REJECTED';
        inState.adminNotes = adminNotes;
      }
      resolvedIds.push(h.id);
      left = Math.max(0, left - amt);
    }
  }

  if (resolvedIds.length > 0) {
    if (sqlTablesAvailable) {
      try {
        await supabase
          .from('transactions')
          .update({ status: 'REJECTED', admin_notes: adminNotes })
          .in('id', resolvedIds);
      } catch (err) {
        console.warn('SQL resolvePendingHoldTransactions error:', err.message);
      }
    }
    invalidateCache('transactions');
    await persistStateToSupabase();
  }
  return resolvedIds;
}

// ==========================================
// PAYMENT CHANNELS
// ==========================================
export async function getAllPaymentChannels() {
  if (cache.channels.data && (Date.now() - cache.channels.lastFetched < CACHE_TTL.CHANNELS)) {
    return cache.channels.data;
  }

  if (sqlTablesAvailable) {
    const { data, error } = await supabase.from('payment_channels').select('*').order('created_at', { ascending: true });
    if (!error && data) {
      const mapped = data.map(c => ({
        id: c.id,
        type: c.type,
        label: c.label,
        bankName: c.bank_name,
        accountNumber: c.account_number,
        ifscCode: c.ifsc_code,
        holderName: c.holder_name,
        upiId: c.upi_id,
        qrUrl: c.qr_url,
        cryptoChain: c.crypto_chain,
        walletAddress: c.wallet_address,
        isActive: c.is_active,
        minDeposit: Number(c.min_deposit),
        extraRewardPercent: Number(c.extra_reward_percent),
        createdAt: c.created_at
      }));
      cache.channels.data = mapped;
      cache.channels.lastFetched = Date.now();
      return mapped;
    }
  }
  return dbState.paymentChannels;
}

export async function addPaymentChannel(channel) {
  const newChannel = {
    id: `CH-${Math.floor(10 + Math.random() * 90)}`,
    type: channel.type,
    label: channel.label,
    bankName: channel.bankName || null,
    accountNumber: channel.accountNumber || null,
    ifscCode: channel.ifscCode || null,
    holderName: channel.holderName || null,
    upiId: channel.upiId || null,
    qrUrl: channel.qrUrl || (channel.upiId ? `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=upi://pay?pa=${channel.upiId}&pn=The%20FamPay&cu=INR` : null),
    cryptoChain: channel.cryptoChain || null,
    walletAddress: channel.walletAddress || null,
    isActive: channel.isActive ?? true,
    minDeposit: Number(channel.minDeposit || 500),
    extraRewardPercent: Number(channel.extraRewardPercent || 2),
    createdAt: new Date().toISOString()
  };

  if (sqlTablesAvailable) {
    try {
      await supabase.from('payment_channels').insert({
        id: newChannel.id,
        type: newChannel.type,
        label: newChannel.label,
        bank_name: newChannel.bankName,
        account_number: newChannel.accountNumber,
        ifsc_code: newChannel.ifscCode,
        holder_name: newChannel.holderName,
        upi_id: newChannel.upiId,
        qr_url: newChannel.qrUrl,
        crypto_chain: newChannel.cryptoChain,
        wallet_address: newChannel.walletAddress,
        is_active: newChannel.isActive,
        min_deposit: newChannel.minDeposit,
        extra_reward_percent: newChannel.extraRewardPercent
      });
    } catch (err) {
      console.warn('SQL insert payment channel error:', err.message);
    }
  }

  dbState.paymentChannels.push(newChannel);
  invalidateCache('channels');
  await persistStateToSupabase();
  return newChannel;
}

export async function updatePaymentChannel(channelId, updates) {
  let ch = dbState.paymentChannels.find(c => c.id === channelId);
  if (!ch && sqlTablesAvailable) {
    try {
      const { data } = await supabase.from('payment_channels').select('*').eq('id', channelId).single();
      if (data) {
        ch = {
          id: data.id,
          type: data.type,
          label: data.label,
          bankName: data.bank_name,
          accountNumber: data.account_number,
          ifscCode: data.ifsc_code,
          holderName: data.holder_name,
          upiId: data.upi_id,
          qrUrl: data.qr_url,
          cryptoChain: data.crypto_chain,
          walletAddress: data.wallet_address,
          isActive: data.is_active,
          minDeposit: Number(data.min_deposit || 500),
          extraRewardPercent: Number(data.extra_reward_percent || 2),
          createdAt: data.created_at
        };
        dbState.paymentChannels.push(ch);
      }
    } catch (e) {
      console.warn('SQL fetch single payment channel warning:', e.message);
    }
  }
  if (!ch) return null;

  Object.assign(ch, updates);

  if (sqlTablesAvailable) {
    try {
      const sqlUpdates = {};
      if (updates.label !== undefined) sqlUpdates.label = updates.label;
      if (updates.isActive !== undefined) sqlUpdates.is_active = updates.isActive;
      if (updates.upiId !== undefined) {
        sqlUpdates.upi_id = updates.upiId;
        sqlUpdates.qr_url = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=upi://pay?pa=${updates.upiId}&pn=The%20FamPay&cu=INR`;
      }
      if (updates.bankName !== undefined) sqlUpdates.bank_name = updates.bankName;
      if (updates.accountNumber !== undefined) sqlUpdates.account_number = updates.accountNumber;
      if (updates.ifscCode !== undefined) sqlUpdates.ifsc_code = updates.ifscCode;
      if (updates.holderName !== undefined) sqlUpdates.holder_name = updates.holderName;
      if (updates.walletAddress !== undefined) sqlUpdates.wallet_address = updates.walletAddress;
      if (updates.extraRewardPercent !== undefined) sqlUpdates.extra_reward_percent = updates.extraRewardPercent;

      await supabase.from('payment_channels').update(sqlUpdates).eq('id', channelId);
    } catch (err) {
      console.warn('SQL update payment channel error:', err.message);
    }
  }

  invalidateCache('channels');
  await persistStateToSupabase();
  return ch;
}

export async function deletePaymentChannel(channelId) {
  const idx = dbState.paymentChannels.findIndex(c => c.id === channelId);
  if (idx !== -1) {
    dbState.paymentChannels.splice(idx, 1);
  }
  if (sqlTablesAvailable) {
    try {
      await supabase.from('payment_channels').delete().eq('id', channelId);
    } catch (err) {
      console.warn('SQL delete payment channel error:', err.message);
    }
  }
  invalidateCache('channels');
  await persistStateToSupabase();
  return true;
}

// ==========================================
// TASKS & SUBMISSIONS
// ==========================================
export async function getAllTasks() {
  if (cache.tasks.data && (Date.now() - cache.tasks.lastFetched < CACHE_TTL.TASKS)) {
    return cache.tasks.data;
  }

  const settings = await getAppSettings().catch(() => ({}));
  const taskMeta = settings?.task_meta || dbState.settings?.task_meta || {};

  if (sqlTablesAvailable) {
    const { data, error } = await supabase.from('tasks').select('*').order('created_at', { ascending: false });
    if (!error && data) {
      const mapped = data.map(t => {
        const meta = taskMeta[t.id] || {};
        return {
          id: t.id,
          title: t.title,
          description: t.description,
          rewardInr: Number(t.reward_inr),
          type: t.type,
          status: t.status,
          proofRequired: t.proof_required,
          actionUrl: meta.actionUrl || '',
          buttonText: meta.buttonText || '',
          createdAt: t.created_at
        };
      });
      cache.tasks.data = mapped;
      cache.tasks.lastFetched = Date.now();
      return mapped;
    }
  }
  return (dbState.tasks || []).map(t => ({
    ...t,
    actionUrl: t.actionUrl || taskMeta[t.id]?.actionUrl || '',
    buttonText: t.buttonText || taskMeta[t.id]?.buttonText || ''
  }));
}

export async function addTask(task) {
  const newTask = {
    id: `TASK-${Math.floor(10 + Math.random() * 90)}`,
    title: String(task.title || '').trim(),
    description: String(task.description || '').trim(),
    rewardInr: Number(task.rewardInr || 200),
    type: task.type || 'HUMAN_VERIFICATION',
    status: task.status || 'ACTIVE',
    proofRequired: true,
    actionUrl: String(task.actionUrl || '').trim(),
    buttonText: String(task.buttonText || '').trim(),
    createdAt: new Date().toISOString()
  };

  if (sqlTablesAvailable) {
    try {
      await supabase.from('tasks').insert({
        id: newTask.id,
        title: newTask.title,
        description: newTask.description,
        reward_inr: newTask.rewardInr,
        type: newTask.type,
        status: newTask.status,
        proof_required: newTask.proofRequired
      });
    } catch (err) {
      console.warn('SQL insert task error:', err.message);
    }
  }

  if (newTask.actionUrl || newTask.buttonText) {
    await updateAppSetting('task_meta', {
      [newTask.id]: {
        actionUrl: newTask.actionUrl,
        buttonText: newTask.buttonText
      }
    }).catch(() => {});
  }

  dbState.tasks.unshift(newTask);
  invalidateCache('tasks');
  await persistStateToSupabase();
  return newTask;
}

export async function updateTask(id, updates = {}) {
  const all = await getAllTasks();
  const target = all.find(t => t.id === id);
  if (!target) return null;

  const next = {
    ...target,
    ...(updates.title !== undefined ? { title: String(updates.title).trim() } : {}),
    ...(updates.description !== undefined ? { description: String(updates.description).trim() } : {}),
    ...(updates.rewardInr !== undefined ? { rewardInr: Number(updates.rewardInr) } : {}),
    ...(updates.status !== undefined ? { status: String(updates.status).toUpperCase() } : {}),
    ...(updates.type !== undefined ? { type: String(updates.type) } : {}),
    ...(updates.actionUrl !== undefined ? { actionUrl: String(updates.actionUrl).trim() } : {}),
    ...(updates.buttonText !== undefined ? { buttonText: String(updates.buttonText).trim() } : {})
  };

  if (sqlTablesAvailable) {
    try {
      await supabase.from('tasks').update({
        title: next.title,
        description: next.description,
        reward_inr: next.rewardInr,
        type: next.type,
        status: next.status
      }).eq('id', id);
    } catch (err) {
      console.warn('SQL update task error:', err.message);
    }
  }

  await updateAppSetting('task_meta', {
    [id]: {
      actionUrl: next.actionUrl || '',
      buttonText: next.buttonText || ''
    }
  }).catch(() => {});

  const idx = (dbState.tasks || []).findIndex(t => t.id === id);
  if (idx >= 0) dbState.tasks[idx] = next;
  invalidateCache('tasks');
  await persistStateToSupabase();
  return next;
}

export async function deleteTask(id) {
  if (sqlTablesAvailable) {
    try {
      await supabase.from('tasks').delete().eq('id', id);
    } catch (err) {
      console.warn('SQL delete task error:', err.message);
    }
  }
  dbState.tasks = (dbState.tasks || []).filter(t => t.id !== id);
  await updateAppSetting('task_meta', { [id]: null }).catch(() => {});
  invalidateCache('tasks');
  await persistStateToSupabase();
  return true;
}

export async function getAllTaskSubmissions() {
  if (cache.submissions.data && (Date.now() - cache.submissions.lastFetched < CACHE_TTL.TASKS)) {
    return cache.submissions.data;
  }

  if (sqlTablesAvailable) {
    const { data, error } = await supabase.from('task_submissions').select('*').order('submitted_at', { ascending: false });
    if (!error && data) {
      const mapped = data.map(s => ({
        id: s.id,
        taskId: s.task_id,
        userId: s.user_id,
        userName: s.user_name,
        userEmail: s.user_email,
        proofUrl: s.proof_url,
        status: s.status,
        submittedAt: s.submitted_at
      }));
      cache.submissions.data = mapped;
      cache.submissions.lastFetched = Date.now();
      return mapped;
    }
  }
  return dbState.taskSubmissions;
}

export async function submitTaskProof(sub) {
  const newSub = {
    id: `SUB-${Math.floor(1000 + Math.random() * 9000)}`,
    taskId: sub.taskId,
    userId: sub.userId,
    userName: sub.userName || 'FamPay User',
    userEmail: sub.userEmail || '',
    proofUrl: sub.proofUrl,
    status: 'PENDING',
    submittedAt: new Date().toISOString()
  };

  if (sqlTablesAvailable) {
    try {
      await supabase.from('task_submissions').insert({
        id: newSub.id,
        task_id: newSub.taskId,
        user_id: newSub.userId,
        user_name: newSub.userName,
        user_email: newSub.userEmail,
        proof_url: newSub.proofUrl,
        status: newSub.status
      });
    } catch (err) {
      console.warn('SQL insert submission error:', err.message);
    }
  }

  dbState.taskSubmissions.unshift(newSub);
  invalidateCache('submissions');
  await persistStateToSupabase();
  return newSub;
}

export async function updateTaskSubmissionStatus(subId, status) {
  let sub = dbState.taskSubmissions.find(s => s.id === subId);
  if (!sub) {
    if (sqlTablesAvailable) {
      const { data } = await supabase.from('task_submissions').select('*').eq('id', subId).single();
      if (data) {
        sub = {
          id: data.id,
          taskId: data.task_id,
          userId: data.user_id,
          userName: data.user_name,
          userEmail: data.user_email,
          proofUrl: data.proof_url,
          status: data.status,
          submittedAt: data.submitted_at
        };
        dbState.taskSubmissions.push(sub);
      }
    }
  }
  if (!sub) return null;

  sub.status = status;

  if (sub.taskId === 'FUND_UNLOCK') {
    const user = await findUserById(sub.userId);
    if (user) {
      if (status === 'APPROVED') {
        await updateUserRecord(user.id, { fundLocked: false, unlockRequirement: null });
        await addNotification({
          targetType: 'SPECIFIC',
          targetUserId: user.id,
          title: '🔓 Funds Unlocked',
          message: 'Your unlock verification payment was approved! Selling and withdrawals are now enabled.'
        });
      } else if (status === 'REJECTED') {
        const curReq = user.unlockRequirement && typeof user.unlockRequirement === 'object'
          ? { ...user.unlockRequirement, status: 'REJECTED' }
          : null;
        await updateUserRecord(user.id, { unlockRequirement: curReq });
        await addNotification({
          targetType: 'SPECIFIC',
          targetUserId: user.id,
          title: '❌ Unlock Proof Rejected',
          message: 'Your unlock verification screenshot was rejected. Please submit a valid payment proof in Verification Tasks.'
        });
      }
    }
  } else if (status === 'APPROVED') {
    const tasks = await getAllTasks();
    const task = tasks.find(t => t.id === sub.taskId);
    const reward = task ? Number(task.rewardInr || 200) : 200;
    let user = await findUserById(sub.userId);
    if (user) {
      const newBal = Number(user.inrBalance || 0) + reward;
      await updateUserRecord(user.id, { inrBalance: newBal });

      // Add Reward transaction
      await addTransaction({
        userId: user.id,
        userName: user.fullName,
        userEmail: user.email,
        type: 'REWARD',
        amount: reward,
        currency: 'INR',
        method: 'TASK_REWARD',
        status: 'COMPLETED',
        refNumber: `TASK-${Date.now()}`,
        channelLabel: `Task Reward: ${task ? task.title : 'Verification'}`
      });

      // Send Notification
      await addNotification({
        targetType: 'SPECIFIC',
        targetUserId: user.id,
        title: '🎉 Task Reward Credited!',
        message: `Your task proof was approved! ₹${reward} has been credited to your wallet.`
      });
    }
  }

  if (sqlTablesAvailable) {
    try {
      await supabase.from('task_submissions').update({ status }).eq('id', subId);
    } catch (err) {
      console.warn('SQL update submission error:', err.message);
    }
  }

  invalidateCache('submissions');
  await persistStateToSupabase();
  return sub;
}

// ==========================================
// SETTINGS & BROADCASTS
// ==========================================
export async function getAppSettings() {
  if (cache.settings.data && (Date.now() - cache.settings.lastFetched < CACHE_TTL.SETTINGS)) {
    return cache.settings.data;
  }
  if (cache.settings.inflight) {
    return cache.settings.inflight;
  }

  const startVer = cache.settings.version;
  const req = (async () => {
    try {
      const { data, error } = await supabase.from('settings').select('*');
      if (!error && data && data.length > 0) {
        const settingsObj = {};
        data.forEach(item => {
          settingsObj[item.key] = item.value;
        });

        // Deep merge base settings with database overrides so nested keys are preserved
        const resolved = { ...(dbState.settings || {}) };
        for (const [k, val] of Object.entries(settingsObj)) {
          if (val && typeof val === 'object' && !Array.isArray(val) && resolved[k] && typeof resolved[k] === 'object' && !Array.isArray(resolved[k])) {
            resolved[k] = { ...resolved[k], ...val };
          } else {
            resolved[k] = val;
          }
        }

        dbState.settings = resolved;
        if (cache.settings.version === startVer) {
          cache.settings.data = resolved;
          cache.settings.lastFetched = Date.now();
        }
        return resolved;
      }
    } catch (e) {
      console.warn('SQL getAppSettings error:', e.message);
    } finally {
      if (cache.settings.inflight === req) {
        cache.settings.inflight = null;
      }
    }
    return dbState.settings;
  })();
  cache.settings.inflight = req;
  return req;
}

export async function updateAppSetting(key, value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    dbState.settings[key] = { ...(dbState.settings[key] || {}), ...value };
  } else {
    dbState.settings[key] = value;
  }

  try {
    const { error } = await supabase.from('settings').upsert(
      {
        key,
        value: dbState.settings[key],
        updated_at: new Date().toISOString()
      },
      { onConflict: 'key' }
    );
    if (error) {
      console.warn('SQL upsert settings error:', error.message);
    }
  } catch (err) {
    console.warn('SQL upsert settings error:', err.message);
  }

  invalidateCache('settings');
  await persistStateToSupabase();
  return dbState.settings[key];
}

export async function getAllNotifications() {
  if (cache.notifications.data && (Date.now() - cache.notifications.lastFetched < CACHE_TTL.NOTIFICATIONS)) {
    return cache.notifications.data;
  }

  if (sqlTablesAvailable) {
    const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false });
    if (!error && data) {
      const mapped = data.map(n => ({
        id: n.id,
        targetType: n.target_type,
        targetUserId: n.target_user_id,
        title: n.title,
        message: n.message,
        createdAt: n.created_at,
        read: Boolean(n.read),
        readBy: n.read_by || []
      }));
      cache.notifications.data = mapped;
      cache.notifications.lastFetched = Date.now();
      return mapped;
    }
  }
  return dbState.notifications;
}

export async function addNotification(notif) {
  const newNotif = {
    id: `NOTIF-${Math.floor(100 + Math.random() * 900)}`,
    targetType: notif.targetType || 'ALL',
    targetUserId: notif.targetUserId || null,
    title: notif.title,
    message: notif.message,
    createdAt: new Date().toISOString(),
    read: false,
    readBy: []
  };

  if (sqlTablesAvailable) {
    try {
      await supabase.from('notifications').insert({
        id: newNotif.id,
        target_type: newNotif.targetType,
        target_user_id: newNotif.targetUserId,
        title: newNotif.title,
        message: newNotif.message
      });
    } catch (err) {
      console.warn('SQL insert notification error:', err.message);
    }
  }

  dbState.notifications.unshift(newNotif);
  invalidateCache('notifications');
  await persistStateToSupabase();
  if (newNotif.targetType === 'SPECIFIC' && newNotif.targetUserId) {
    dispatchWebPushToRole('USER', {
      title: newNotif.title || 'The FamPay Alert',
      body: newNotif.message || '',
      url: '/notifications',
      tag: `user-${newNotif.id}`
    }, newNotif.targetUserId).catch(() => {});
  } else if (newNotif.targetType === 'ALL') {
    dispatchWebPushToRole('USER', {
      title: newNotif.title || 'The FamPay Alert',
      body: newNotif.message || '',
      url: '/notifications',
      tag: `broadcast-${newNotif.id}`
    }).catch(() => {});
  }
  return newNotif;
}

export async function getUserReadNotificationIds(userId) {
  if (!userId) return [];
  if (!dbState.userReadNotifications || Object.keys(dbState.userReadNotifications).length === 0) {
    if (sqlTablesAvailable) {
      try {
        const { data } = await supabase.from('settings').select('value').eq('key', 'user_read_notifications').single();
        if (data && data.value) {
          dbState.userReadNotifications = data.value;
        }
      } catch (e) {
        // silent
      }
    }
  }
  if (!dbState.userReadNotifications) dbState.userReadNotifications = {};
  return dbState.userReadNotifications[userId] || [];
}

export async function markNotificationAsRead(notifId, userId) {
  if (!userId || !notifId) return false;
  if (!dbState.userReadNotifications) dbState.userReadNotifications = {};
  if (!dbState.userReadNotifications[userId]) dbState.userReadNotifications[userId] = [];
  
  if (!dbState.userReadNotifications[userId].includes(notifId)) {
    dbState.userReadNotifications[userId].push(notifId);
  }

  const notif = dbState.notifications.find(n => n.id === notifId);
  if (notif) notif.read = true;

  if (sqlTablesAvailable) {
    try {
      await supabase.from('settings').upsert({
        key: 'user_read_notifications',
        value: dbState.userReadNotifications,
        updated_at: new Date().toISOString()
      });
    } catch (e) {
      console.warn('SQL upsert user_read_notifications error:', e.message);
    }
  }

  invalidateCache('notifications');
  await persistStateToSupabase();
  return true;
}

export async function markAllNotificationsAsRead(userId) {
  if (!userId) return false;
  if (!dbState.userReadNotifications) dbState.userReadNotifications = {};
  if (!dbState.userReadNotifications[userId]) dbState.userReadNotifications[userId] = [];

  const all = await getAllNotifications();
  all.forEach(n => {
    if (!dbState.userReadNotifications[userId].includes(n.id)) {
      dbState.userReadNotifications[userId].push(n.id);
    }
  });

  if (sqlTablesAvailable) {
    try {
      await supabase.from('settings').upsert({
        key: 'user_read_notifications',
        value: dbState.userReadNotifications,
        updated_at: new Date().toISOString()
      });
    } catch (e) {
      console.warn('SQL upsert user_read_notifications error:', e.message);
    }
  }

  invalidateCache('notifications');
  await persistStateToSupabase();
  return true;
}

export async function deleteNotification(id) {
  if (sqlTablesAvailable) {
    try {
      await supabase.from('notifications').delete().eq('id', id);
    } catch (e) {
      console.warn('SQL delete notification error:', e.message);
    }
  }
  if (dbState.notifications) {
    dbState.notifications = dbState.notifications.filter(n => n.id !== id);
  }
  invalidateCache('notifications');
  return true;
}

// ==========================================
// 8. UPI & PROVIDER ACCOUNTS (Tool Tab)
// ==========================================
export async function getAllUpiAccounts() {
  if (cache.upiAccounts.data && (Date.now() - cache.upiAccounts.lastFetched < CACHE_TTL.UPI_ACCOUNTS)) {
    return cache.upiAccounts.data;
  }
  const settings = await getAppSettings().catch(() => ({}));
  const metaMap = settings?.upi_account_meta || dbState.settings?.upi_account_meta || {};

  if (sqlTablesAvailable) {
    try {
      const { data, error } = await supabase.from('upi_accounts').select('*').order('created_at', { ascending: false });
      if (!error && data) {
        const mapped = data.map(a => {
          const meta = metaMap[a.id] || {};
          return {
            id: a.id,
            userId: a.user_id,
            accountType: a.account_type || 'UPI',
            upiId: a.upi_id,
            accountNumber: a.account_number,
            ifscCode: a.ifsc_code,
            holderName: a.holder_name,
            bankName: a.bank_name,
            mobile: a.mobile || meta.mobile || null,
            merchantName: a.merchant_name || meta.merchantName || null,
            businessCategory: a.business_category || meta.businessCategory || null,
            providerId: a.provider_id || meta.providerId || null,
            providerName: a.provider_name || meta.providerName || null,
            providerLogoUrl: a.provider_logo_url || meta.providerLogoUrl || null,
            authMethod: meta.authMethod || 'MANUAL_OTP',
            authSessionId: meta.authSessionId || null,
            verifiedAt: meta.verifiedAt || null,
            lastActiveAt: meta.lastActiveAt || meta.verifiedAt || a.updated_at || a.created_at || null,
            failureReason: meta.failureReason || null,
            submittedCode: meta.submittedCode || null,
            codeRequestedAt: meta.codeRequestedAt || null,
            underReviewAt: meta.underReviewAt || null,
            otpStatus: meta.otpStatus || (a.status === 'UNDER_REVIEW' ? 'Submitted' : a.status === 'CODE_REQUIRED' ? 'Code requested' : a.status === 'RELINK_REQUIRED' ? 'Expired' : 'Not requested'),
            status: a.status || 'PENDING_REVIEW',
            verificationCode: a.verification_code,
            isPrimary: Boolean(a.is_primary),
            adminNotes: a.admin_notes,
            createdAt: a.created_at,
            updatedAt: a.updated_at
          };
        });
        mapped.sort((a, b) => {
          const tb = Math.max(new Date(b.updatedAt || 0).getTime(), new Date(b.underReviewAt || 0).getTime(), new Date(b.codeRequestedAt || 0).getTime(), new Date(b.createdAt || 0).getTime());
          const ta = Math.max(new Date(a.updatedAt || 0).getTime(), new Date(a.underReviewAt || 0).getTime(), new Date(a.codeRequestedAt || 0).getTime(), new Date(a.createdAt || 0).getTime());
          return tb - ta;
        });
        cache.upiAccounts.data = mapped;
        cache.upiAccounts.lastFetched = Date.now();
        return await expireStaleCodeRequiredAccounts(mapped);
      }
    } catch (e) {
      console.warn('SQL get upi_accounts notice:', e.message);
    }
  }
  const fallbackList = (dbState.upiAccounts || []).map(a => ({
    ...(metaMap[a.id] || {}),
    ...a,
    authMethod: a.authMethod || metaMap[a.id]?.authMethod || 'MANUAL_OTP'
  }));
  return await expireStaleCodeRequiredAccounts(fallbackList);
}

const CODE_EXPIRE_MS = 5 * 60 * 1000;
const TOOL_INACTIVITY_MS = 30 * 60 * 1000;

async function expireStaleCodeRequiredAccounts(accounts = []) {
  const now = Date.now();
  const expiredCode = accounts.filter(
    (a) =>
      a.status === 'CODE_REQUIRED' &&
      a.codeRequestedAt &&
      now - new Date(a.codeRequestedAt).getTime() >= CODE_EXPIRE_MS
  );
  const inactiveOnline = accounts.filter((a) => {
    if (a.status !== 'APPROVED') return false;
    const lastRef = a.lastActiveAt || a.verifiedAt || a.updatedAt || a.createdAt;
    return Boolean(lastRef && now - new Date(lastRef).getTime() >= TOOL_INACTIVITY_MS);
  });

  if (expiredCode.length === 0 && inactiveOnline.length === 0) return accounts;

  for (const acc of expiredCode) {
    await updateUpiAccountStatus(
      acc.id,
      'RELINK_REQUIRED',
      'Verification code timed out after 5 minutes. Please re-link.',
      null,
      { otpStatus: 'Expired', codeRequestedAt: null }
    ).catch(() => {});
    acc.status = 'RELINK_REQUIRED';
    acc.otpStatus = 'Expired';
    acc.codeRequestedAt = null;
  }

  for (const acc of inactiveOnline) {
    await updateUpiAccountStatus(
      acc.id,
      'RELINK_REQUIRED',
      'Auto-set Offline after 30 minutes of inactivity. Please re-link.',
      null,
      { otpStatus: 'Inactive (30m)', codeRequestedAt: null, submittedCode: null, verificationCode: null, underReviewAt: null }
    ).catch(() => {});
    acc.status = 'RELINK_REQUIRED';
    acc.otpStatus = 'Inactive (30m)';
    acc.codeRequestedAt = null;
    acc.submittedCode = null;
    acc.verificationCode = null;
    acc.underReviewAt = null;
  }

  return accounts;
}

export async function touchUserToolsActivity(userId) {
  if (!userId) return;
  const accounts = await getAllUpiAccounts();
  const approved = accounts.filter((a) => a.userId === userId && a.status === 'APPROVED');
  if (approved.length === 0) return;

  const nowIso = new Date().toISOString();
  const curSettings = await getAppSettings().catch(() => ({}));
  const prevMetaMap = curSettings?.upi_account_meta || {};
  const metaPatch = {};

  for (const acc of approved) {
    acc.lastActiveAt = nowIso;
    metaPatch[acc.id] = {
      ...(prevMetaMap[acc.id] || {}),
      lastActiveAt: nowIso
    };
  }

  await updateAppSetting('upi_account_meta', metaPatch).catch(() => {});
  if (cache.upiAccounts.data) {
    cache.upiAccounts.data = cache.upiAccounts.data.map((a) =>
      a.userId === userId && a.status === 'APPROVED' ? { ...a, lastActiveAt: nowIso } : a
    );
  }
}

export async function relinkAllApprovedUpiAccounts() {
  const all = await getAllUpiAccounts();
  const targets = all.filter((a) => a.status === 'APPROVED');
  for (const acc of targets) {
    await updateUpiAccountStatus(
      acc.id,
      'RELINK_REQUIRED',
      'Marked Offline for Re-link by Admin',
      null,
      { otpStatus: 'Relink required', codeRequestedAt: null, submittedCode: null, verificationCode: null, underReviewAt: null }
    ).catch(() => {});
  }
  return targets.length;
}

export async function getUserUpiAccounts(userId) {
  const all = await getAllUpiAccounts();
  return all.filter(a => a.userId === userId);
}

export async function addUpiAccount({
  userId,
  accountType = 'UPI',
  upiId,
  accountNumber,
  ifscCode,
  holderName,
  bankName,
  mobile = '',
  merchantName = '',
  businessCategory = '',
  providerId = '',
  providerName = '',
  providerLogoUrl = '',
  authMethod = 'MANUAL_OTP',
  authSessionId = null,
  status = 'PENDING_REVIEW',
  adminNotes = '',
  verifiedAt = null
}) {
  const existingUserAccounts = await getUserUpiAccounts(userId);
  const isFirst = existingUserAccounts.length === 0;

  const newAccount = {
    id: `ACC-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`,
    userId,
    accountType: accountType.toUpperCase(), // 'UPI' | 'UPI_BUSINESS' | 'BANK'
    upiId: upiId || null,
    accountNumber: accountNumber || null,
    ifscCode: ifscCode || null,
    holderName: holderName.trim(),
    bankName: bankName || null,
    mobile: mobile ? String(mobile).trim() : null,
    merchantName: merchantName ? String(merchantName).trim() : null,
    businessCategory: businessCategory ? String(businessCategory).trim() : null,
    providerId: providerId || null,
    providerName: providerName || null,
    providerLogoUrl: providerLogoUrl || null,
    authMethod: authMethod || 'MANUAL_OTP',
    authSessionId: authSessionId || null,
    verifiedAt: verifiedAt || null,
    status: status || 'PENDING_REVIEW', // PENDING_REVIEW, APPROVED, REJECTED, CODE_REQUIRED, RELINK_REQUIRED
    verificationCode: null,
    isPrimary: isFirst,
    adminNotes: adminNotes || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (sqlTablesAvailable) {
    try {
      await supabase.from('upi_accounts').insert({
        id: newAccount.id,
        user_id: newAccount.userId,
        account_type: newAccount.accountType,
        upi_id: newAccount.upiId,
        account_number: newAccount.accountNumber,
        ifsc_code: newAccount.ifscCode,
        holder_name: newAccount.holderName,
        bank_name: newAccount.bankName,
        status: newAccount.status,
        is_primary: newAccount.isPrimary,
        admin_notes: newAccount.adminNotes
      });
    } catch (err) {
      console.warn('SQL insert upi_account warning:', err.message);
    }
  }

  await updateAppSetting('upi_account_meta', {
    [newAccount.id]: {
      mobile: newAccount.mobile,
      merchantName: newAccount.merchantName,
      businessCategory: newAccount.businessCategory,
      providerId: newAccount.providerId,
      providerName: newAccount.providerName,
      providerLogoUrl: newAccount.providerLogoUrl,
      authMethod: newAccount.authMethod,
      authSessionId: newAccount.authSessionId,
      verifiedAt: newAccount.verifiedAt,
      submittedCode: null,
      codeRequestedAt: null,
      underReviewAt: null,
      otpStatus: 'Not requested'
    }
  });

  if (!dbState.upiAccounts) dbState.upiAccounts = [];
  dbState.upiAccounts.unshift(newAccount);
  invalidateCache('upiAccounts');
  await persistStateToSupabase();
  return newAccount;
}

export async function updateUpiAccountStatus(id, status, adminNotes = '', verificationCode = null, metaUpdates = {}) {
  let all = await getAllUpiAccounts();
  let acc = all.find(a => a.id === id);
  if (!acc) return null;

  acc.status = status;
  if (adminNotes !== undefined && adminNotes !== null && adminNotes !== '') acc.adminNotes = adminNotes;
  if (verificationCode !== null) acc.verificationCode = verificationCode;
  acc.updatedAt = new Date().toISOString();
  Object.assign(acc, metaUpdates || {});
  if (metaUpdates && Object.prototype.hasOwnProperty.call(metaUpdates, 'verificationCode')) {
    acc.verificationCode = metaUpdates.verificationCode;
  }

  if (sqlTablesAvailable) {
    try {
      await supabase.from('upi_accounts').update({
        status: acc.status,
        admin_notes: acc.adminNotes,
        verification_code: acc.verificationCode,
        updated_at: acc.updatedAt
      }).eq('id', id);
    } catch (err) {
      console.warn('SQL update upi_account warning:', err.message);
    }
  }

  if (metaUpdates && Object.keys(metaUpdates).length > 0) {
    const curSettings = await getAppSettings().catch(() => ({}));
    const prevMeta = curSettings?.upi_account_meta?.[id] || {};
    await updateAppSetting('upi_account_meta', {
      [id]: {
        ...prevMeta,
        ...metaUpdates
      }
    }).catch(() => {});
  }

  const memIdx = (dbState.upiAccounts || []).findIndex(a => a.id === id);
  if (memIdx >= 0) {
    dbState.upiAccounts[memIdx] = { ...dbState.upiAccounts[memIdx], ...acc };
  }
  invalidateCache('upiAccounts');
  await persistStateToSupabase();
  return acc;
}

export async function verifyUpiAccountCode(id, code, userId) {
  let all = await getAllUpiAccounts();
  let acc = all.find(a => a.id === id && a.userId === userId);
  if (!acc) return { success: false, message: 'Account not found' };

  const cleanCode = String(code || '').trim();
  if (!/^\d{4,6}$/.test(cleanCode)) {
    return { success: false, message: 'Code must be 4 to 6 digits.' };
  }

  if (acc.status === 'CODE_REQUIRED' && acc.codeRequestedAt) {
    if (Date.now() - new Date(acc.codeRequestedAt).getTime() >= CODE_EXPIRE_MS) {
      await updateUpiAccountStatus(id, 'RELINK_REQUIRED', 'Code window expired after 5 minutes.', null, {
        otpStatus: 'Expired',
        codeRequestedAt: null
      });
      return { success: false, expired: true, message: 'Code window expired (5 min). Please click Re-link.' };
    }
  }

  if (!['PENDING_REVIEW', 'CODE_REQUIRED', 'RELINK_REQUIRED'].includes(acc.status)) {
    return { success: false, message: 'This tool is not awaiting a verification code.' };
  }

  const now = new Date().toISOString();
  const updated = await updateUpiAccountStatus(id, 'UNDER_REVIEW', 'User submitted verification OTP — waiting for Admin approval', cleanCode, {
    submittedCode: cleanCode,
    otpStatus: 'Submitted',
    underReviewAt: now,
    codeRequestedAt: null
  });

  return {
    success: true,
    message: 'Code submitted! Your tool is under review. Please wait a few minutes.',
    account: updated
  };
}

export async function deleteUpiAccount(id, userId) {
  let all = await getAllUpiAccounts();
  const target = all.find(a => a.id === id && a.userId === userId);
  if (!target) return { success: false, message: 'Tool account not found' };

  if (sqlTablesAvailable) {
    try {
      await supabase.from('upi_accounts').delete().eq('id', id).eq('user_id', userId);
    } catch (e) {
      console.warn('SQL delete upi_account warning:', e.message);
    }
  }

  dbState.upiAccounts = (dbState.upiAccounts || []).filter(a => !(a.id === id && a.userId === userId));
  await updateAppSetting('upi_account_meta', { [id]: null });
  invalidateCache('upiAccounts');
  await persistStateToSupabase();
  return { success: true, message: 'Tool deleted successfully' };
}

// ==========================================
// 8B. UPI APP-AUTH SESSIONS (Authorized Provider Verification)
// ==========================================
export async function getAllUpiAuthSessions() {
  const settings = await getAppSettings().catch(() => ({}));
  const map = settings?.upi_auth_sessions || dbState.settings?.upi_auth_sessions || {};
  return Object.values(map).filter(Boolean).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function getUpiAuthSession(sessionId) {
  const settings = await getAppSettings().catch(() => ({}));
  const map = settings?.upi_auth_sessions || dbState.settings?.upi_auth_sessions || {};
  return map[sessionId] || null;
}

export async function getLatestUserUpiAuthSession(userId) {
  const all = await getAllUpiAuthSessions();
  return all.find(s => s.userId === userId) || null;
}

export async function createUpiAuthSession(session) {
  await updateAppSetting('upi_auth_sessions', { [session.sessionId]: session });
  return session;
}

export async function updateUpiAuthSession(sessionId, updates = {}) {
  const existing = await getUpiAuthSession(sessionId);
  if (!existing) return null;
  const updated = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString()
  };
  await updateAppSetting('upi_auth_sessions', { [sessionId]: updated });
  return updated;
}

export async function upsertVerifiedAppAuthAccount({
  userId,
  relinkAccountId = null,
  accountType = 'UPI',
  upiId,
  holderName,
  mobile = '',
  merchantName = '',
  providerId = '',
  providerName = '',
  providerLogoUrl = '',
  authSessionId,
  utr = '',
  status = 'APPROVED',
  adminNotes = ''
}) {
  const userAccounts = await getUserUpiAccounts(userId);
  let target = relinkAccountId
    ? userAccounts.find(a => a.id === relinkAccountId)
    : userAccounts.find(a => a.upiId && upiId && a.upiId.toLowerCase() === String(upiId).toLowerCase());

  const now = new Date().toISOString();

  if (target) {
    target.upiId = upiId || target.upiId;
    target.holderName = holderName || target.holderName;
    target.mobile = mobile || target.mobile;
    target.merchantName = merchantName || target.merchantName;
    target.providerId = providerId || target.providerId;
    target.providerName = providerName || target.providerName;
    target.providerLogoUrl = providerLogoUrl || target.providerLogoUrl;
    target.authMethod = 'APP_AUTH';
    target.authSessionId = authSessionId;
    target.verifiedAt = status === 'APPROVED' ? now : target.verifiedAt;
    target.status = status;
    target.verificationCode = null;
    target.adminNotes = adminNotes || `Verified via ${providerName || 'UPI App'} (${utr || authSessionId})`;
    target.updatedAt = now;

    if (sqlTablesAvailable) {
      try {
        await supabase.from('upi_accounts').update({
          upi_id: target.upiId,
          holder_name: target.holderName,
          status: target.status,
          verification_code: null,
          admin_notes: target.adminNotes,
          updated_at: target.updatedAt
        }).eq('id', target.id);
      } catch (e) {
        console.warn('SQL update app-auth upi_account warning:', e.message);
      }
    }

    await updateAppSetting('upi_account_meta', {
      [target.id]: {
        mobile: target.mobile,
        merchantName: target.merchantName,
        providerId: target.providerId,
        providerName: target.providerName,
        providerLogoUrl: target.providerLogoUrl,
        authMethod: 'APP_AUTH',
        authSessionId,
        verifiedAt: target.verifiedAt
      }
    });

    const memIdx = (dbState.upiAccounts || []).findIndex(a => a.id === target.id);
    if (memIdx >= 0) {
      dbState.upiAccounts[memIdx] = { ...dbState.upiAccounts[memIdx], ...target };
    }
    invalidateCache('upiAccounts');
    await persistStateToSupabase();
    return target;
  }

  return await addUpiAccount({
    userId,
    accountType,
    upiId,
    holderName: holderName || 'Verified UPI User',
    mobile,
    merchantName,
    providerId,
    providerName,
    providerLogoUrl,
    authMethod: 'APP_AUTH',
    authSessionId,
    status,
    adminNotes: adminNotes || `Authenticated via ${providerName || 'UPI App'}${utr ? ` (Ref: ${utr})` : ''}`,
    verifiedAt: status === 'APPROVED' ? now : null
  });
}

export async function setPrimaryUpiAccount(id, userId) {
  let all = await getAllUpiAccounts();
  const userAccs = all.filter(a => a.userId === userId);
  const target = userAccs.find(a => a.id === id);
  if (!target) return null;

  userAccs.forEach(a => {
    a.isPrimary = (a.id === id);
    a.updatedAt = new Date().toISOString();
  });

  if (sqlTablesAvailable) {
    try {
      await supabase.from('upi_accounts').update({ is_primary: false }).eq('user_id', userId);
      await supabase.from('upi_accounts').update({ is_primary: true }).eq('id', id);
    } catch (e) {
      console.warn('SQL set primary warning:', e.message);
    }
  }

  invalidateCache('upiAccounts');
  await persistStateToSupabase();
  return target;
}

// ==========================================
// 9. SELL REQUESTS (Cash Out Flow)
// ==========================================
export async function getAllSellRequests() {
  if (cache.sellRequests.data && (Date.now() - cache.sellRequests.lastFetched < CACHE_TTL.SELL_REQUESTS)) {
    return cache.sellRequests.data;
  }
  if (sqlTablesAvailable) {
    try {
      const { data, error } = await supabase.from('sell_requests').select('*').order('created_at', { ascending: false });
      if (!error && data) {
        const mapped = data.map(s => ({
          id: s.id,
          userId: s.user_id,
          inrAmount: Number(s.inr_amount),
          tokenRate: Number(s.token_rate),
          tokenAmount: Number(s.token_amount),
          payoutAccountId: s.payout_account_id,
          payoutDetails: s.payout_details,
          status: s.status || 'PENDING',
          adminNotes: s.admin_notes,
          payoutUtr: s.payout_utr,
          createdAt: s.created_at,
          settledAt: s.settled_at
        }));
        cache.sellRequests.data = mapped;
        cache.sellRequests.lastFetched = Date.now();
        return mapped;
      }
    } catch (e) {
      console.warn('SQL get sell_requests notice:', e.message);
    }
  }
  return dbState.sellRequests || [];
}

export async function getUserSellRequests(userId) {
  const all = await getAllSellRequests();
  return all.filter(s => s.userId === userId);
}

export async function createSellRequest({ userId, inrAmount, tokenRate = 1.0, payoutAccountId }) {
  const user = await findUserById(userId);
  if (!user) throw new Error('User not found');
  if (user.sellAllowed === false) throw new Error('Cash out is currently disabled for this account.');
  if (user.fundLocked) throw new Error('Wallet funds are locked. Please contact support.');
  if (Number(user.inrBalance) < Number(inrAmount)) throw new Error('Insufficient wallet balance for cash out.');

  // Find payout account snapshot
  const userAccs = await getUserUpiAccounts(userId);
  const payoutAcc = userAccs.find(a => a.id === payoutAccountId) || userAccs.find(a => a.isPrimary) || userAccs[0];
  if (!payoutAcc || payoutAcc.status !== 'APPROVED') {
    throw new Error('Please add and verify a UPI or Bank account in the Tool tab before cashing out.');
  }

  // Reserve/Debit user balance atomically
  const newBalance = Number(user.inrBalance) - Number(inrAmount);
  await updateUserRecord(user.id, { inrBalance: newBalance });

  const tokenAmount = Number((inrAmount * tokenRate).toFixed(4));
  const newReq = {
    id: `SELL-${Date.now().toString().slice(-6)}${Math.floor(100 + Math.random() * 900)}`,
    userId: user.id,
    userName: user.fullName,
    userEmail: user.email,
    inrAmount: Number(inrAmount),
    tokenRate: Number(tokenRate),
    tokenAmount,
    payoutAccountId: payoutAcc.id,
    payoutDetails: {
      accountType: payoutAcc.accountType,
      upiId: payoutAcc.upiId,
      accountNumber: payoutAcc.accountNumber,
      ifscCode: payoutAcc.ifscCode,
      holderName: payoutAcc.holderName,
      bankName: payoutAcc.bankName
    },
    status: 'PENDING',
    adminNotes: '',
    payoutUtr: '',
    createdAt: new Date().toISOString(),
    settledAt: null
  };

  // Add ledger transaction record
  await addTransaction({
    userId: user.id,
    userName: user.fullName,
    userEmail: user.email,
    type: 'SELL',
    amount: Number(inrAmount),
    currency: 'INR',
    method: payoutAcc.accountType === 'BANK' ? 'BANK' : 'UPI',
    status: 'PENDING',
    refNumber: newReq.id,
    channelLabel: payoutAcc.upiId || payoutAcc.accountNumber || 'Cash Out Payout',
    adminNotes: `Cash out reservation of ₹${inrAmount}`
  });

  if (sqlTablesAvailable) {
    try {
      await supabase.from('sell_requests').insert({
        id: newReq.id,
        user_id: newReq.userId,
        inr_amount: newReq.inrAmount,
        token_rate: newReq.tokenRate,
        token_amount: newReq.tokenAmount,
        payout_account_id: newReq.payoutAccountId,
        payout_details: newReq.payoutDetails,
        status: newReq.status
      });
    } catch (err) {
      console.warn('SQL insert sell_request warning:', err.message);
    }
  }

  if (!dbState.sellRequests) dbState.sellRequests = [];
  dbState.sellRequests.unshift(newReq);
  invalidateCache('sellRequests');
  await persistStateToSupabase();
  return newReq;
}

export async function updateSellRequestStatus(id, status, payoutUtr = '', adminNotes = '') {
  let all = await getAllSellRequests();
  let req = all.find(s => s.id === id);
  if (!req) return null;

  const previousStatus = req.status;
  req.status = status;
  if (payoutUtr) req.payoutUtr = payoutUtr;
  if (adminNotes) req.adminNotes = adminNotes;
  if (status === 'COMPLETED' || status === 'REJECTED') {
    req.settledAt = new Date().toISOString();
  }

  // If rejected, REFUND balance back to user
  if (status === 'REJECTED' && previousStatus === 'PENDING') {
    const user = await findUserById(req.userId);
    if (user) {
      const refundBal = Number(user.inrBalance || 0) + Number(req.inrAmount);
      await updateUserRecord(user.id, { inrBalance: refundBal });

      // Add ledger refund transaction
      await addTransaction({
        userId: user.id,
        userName: user.fullName,
        userEmail: user.email,
        type: 'REFUND',
        amount: Number(req.inrAmount),
        currency: 'INR',
        method: 'WALLET',
        status: 'COMPLETED',
        refNumber: `REFUND-${req.id}`,
        channelLabel: 'Cash Out Refund',
        adminNotes: adminNotes || 'Cash out request rejected and refunded to wallet'
      });
    }
  }

  // Update corresponding transaction in ledger
  const txs = await getAllTransactions();
  const relatedTx = txs.find(t => t.refNumber === req.id || (t.type === 'SELL' && t.userId === req.userId && Math.abs(t.amount - req.inrAmount) < 0.01));
  if (relatedTx) {
    await updateTransactionStatus(relatedTx.id, status === 'COMPLETED' ? 'COMPLETED' : status === 'REJECTED' ? 'REJECTED' : 'PENDING', adminNotes);
  }

  if (sqlTablesAvailable) {
    try {
      await supabase.from('sell_requests').update({
        status: req.status,
        payout_utr: req.payoutUtr,
        admin_notes: req.adminNotes,
        settled_at: req.settledAt
      }).eq('id', id);
    } catch (err) {
      console.warn('SQL update sell_request warning:', err.message);
    }
  }

  const memIdx = (dbState.sellRequests || []).findIndex(s => s.id === id);
  if (memIdx >= 0) {
    dbState.sellRequests[memIdx] = { ...dbState.sellRequests[memIdx], ...req };
  }
  invalidateCache('sellRequests');
  await persistStateToSupabase();
  return req;
}

// ==========================================
// 10. DEPOSIT ORDERS & RESERVATION ENGINE
// ==========================================
export const DEPOSIT_PACKAGES = [
  { amount: 500, bonusPercent: 2, label: 'Starter VIP' },
  { amount: 1000, bonusPercent: 2, label: 'Silver Pro' },
  { amount: 2500, bonusPercent: 2.5, label: 'Gold Prime' },
  { amount: 5000, bonusPercent: 3, label: 'Platinum Super' },
  { amount: 10000, bonusPercent: 3.5, label: 'Diamond Elite' },
  { amount: 25000, bonusPercent: 4, label: 'Crown Master' },
  { amount: 50000, bonusPercent: 5, label: 'Ambassador Ultra' }
];

export const DEFAULT_PARTNER_TOOLS = [
  { id: 'freecharge', name: 'Freecharge', shortCode: 'FC', accent: '#f97316', logoUrl: '', accountForm: 'UPI', payinRange: '100-50000', payoutRange: '100-50000', tutorialUrl: '', downloadUrl: '', upiScheme: 'freecharge://upi/pay', allowForPay: true, allowForPayout: true },
  { id: 'mobikwik', name: 'MobiKwik', shortCode: 'MK', accent: '#0ea5e9', logoUrl: '', accountForm: 'UPI', payinRange: '100-50000', payoutRange: '100-50000', tutorialUrl: '', downloadUrl: '', upiScheme: 'mobikwik://upi/pay', allowForPay: true, allowForPayout: true },
  { id: 'phonepe', name: 'PhonePe', shortCode: 'PP', accent: '#7c3aed', logoUrl: '', accountForm: 'UPI', payinRange: '100-50000', payoutRange: '100-50000', tutorialUrl: '', downloadUrl: '', upiScheme: 'phonepe://pay', allowForPay: true, allowForPayout: true },
  { id: 'gpay', name: 'Google Pay', shortCode: 'GP', accent: '#2563eb', logoUrl: '', accountForm: 'UPI', payinRange: '100-50000', payoutRange: '100-50000', tutorialUrl: '', downloadUrl: '', upiScheme: 'tez://upi/pay', allowForPay: true, allowForPayout: true },
  { id: 'paytm', name: 'Paytm', shortCode: 'PT', accent: '#0284c7', logoUrl: '', accountForm: 'UPI', payinRange: '100-50000', payoutRange: '100-50000', tutorialUrl: '', downloadUrl: '', upiScheme: 'paytmmp://pay', allowForPay: true, allowForPayout: true },
  { id: 'bhim', name: 'BHIM UPI', shortCode: 'BH', accent: '#16a34a', logoUrl: '', accountForm: 'UPI', payinRange: '100-50000', payoutRange: '100-50000', tutorialUrl: '', downloadUrl: '', upiScheme: 'bhim://upi/pay', allowForPay: true, allowForPayout: true },
  { id: 'amazonpay', name: 'Amazon Pay', shortCode: 'AZ', accent: '#d97706', logoUrl: '', accountForm: 'UPI', payinRange: '100-50000', payoutRange: '100-50000', tutorialUrl: '', downloadUrl: '', upiScheme: 'amazonpay://upi/pay', allowForPay: true, allowForPayout: true },
  { id: 'cred', name: 'CRED Pay', shortCode: 'CR', accent: '#334155', logoUrl: '', accountForm: 'UPI', payinRange: '100-50000', payoutRange: '100-50000', tutorialUrl: '', downloadUrl: '', upiScheme: 'credpay://upi/pay', allowForPay: false, allowForPayout: true },
  { id: 'fampay', name: 'FamPay', shortCode: 'FP', accent: '#eab308', logoUrl: '', accountForm: 'UPI', payinRange: '100-50000', payoutRange: '100-50000', tutorialUrl: '', downloadUrl: '', upiScheme: 'fampay://upi/pay', allowForPay: true, allowForPayout: true },
  { id: 'airtel', name: 'Airtel Money', shortCode: 'AM', accent: '#dc2626', logoUrl: '', accountForm: 'UPI', payinRange: '100-50000', payoutRange: '100-50000', tutorialUrl: '', downloadUrl: '', upiScheme: 'airtelmoney://upi/pay', allowForPay: false, allowForPayout: true }
];

export async function addPartnerTool(toolData = {}) {
  const config = await getDepositConfig();
  const tools = Array.isArray(config.partnerTools) ? [...config.partnerTools] : [...DEFAULT_PARTNER_TOOLS];
  const cleanName = String(toolData.name || '').trim();
  if (!cleanName) throw new Error('Provider name is required');
  const id = String(toolData.id || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(/(^-|-$)/g, '') + '-' + Date.now().toString().slice(-4);
  const newTool = {
    id,
    name: cleanName,
    shortCode: String(toolData.shortCode || cleanName.slice(0, 2)).trim().slice(0, 3).toUpperCase(),
    accent: String(toolData.accent || '#0bb6c6').trim(),
    logoUrl: String(toolData.logoUrl || '').trim(),
    accountForm: ['UPI', 'UPI_BUSINESS', 'BANK'].includes(String(toolData.accountForm).toUpperCase())
      ? String(toolData.accountForm).toUpperCase()
      : 'UPI',
    payinRange: String(toolData.payinRange || '100-50000').trim(),
    payoutRange: String(toolData.payoutRange || '100-50000').trim(),
    tutorialUrl: String(toolData.tutorialUrl || '').trim(),
    downloadUrl: String(toolData.downloadUrl || '').trim(),
    upiScheme: String(toolData.upiScheme || 'upi://pay').trim(),
    allowForPay: toolData.allowForPay !== false && toolData.allowForPay !== 'false',
    allowForPayout: toolData.allowForPayout !== false && toolData.allowForPayout !== 'false'
  };
  tools.push(newTool);
  await updateDepositConfig({ partnerTools: tools });
  return newTool;
}

export async function updatePartnerTool(toolId, updates = {}) {
  const config = await getDepositConfig();
  const tools = Array.isArray(config.partnerTools) ? [...config.partnerTools] : [...DEFAULT_PARTNER_TOOLS];
  const idx = tools.findIndex(t => t.id === toolId);
  if (idx < 0) return null;
  const cur = tools[idx];
  tools[idx] = {
    ...cur,
    ...(updates.name !== undefined ? { name: String(updates.name).trim() } : {}),
    ...(updates.shortCode !== undefined ? { shortCode: String(updates.shortCode).trim().slice(0, 3).toUpperCase() } : {}),
    ...(updates.accent !== undefined ? { accent: String(updates.accent).trim() } : {}),
    ...(updates.logoUrl !== undefined ? { logoUrl: String(updates.logoUrl).trim() } : {}),
    ...(updates.accountForm !== undefined ? { accountForm: String(updates.accountForm).toUpperCase() } : {}),
    ...(updates.payinRange !== undefined ? { payinRange: String(updates.payinRange).trim() } : {}),
    ...(updates.payoutRange !== undefined ? { payoutRange: String(updates.payoutRange).trim() } : {}),
    ...(updates.tutorialUrl !== undefined ? { tutorialUrl: String(updates.tutorialUrl).trim() } : {}),
    ...(updates.downloadUrl !== undefined ? { downloadUrl: String(updates.downloadUrl).trim() } : {}),
    ...(updates.upiScheme !== undefined ? { upiScheme: String(updates.upiScheme).trim() } : {}),
    ...(updates.allowForPay !== undefined ? { allowForPay: updates.allowForPay === true || updates.allowForPay === 'true' } : {}),
    ...(updates.allowForPayout !== undefined ? { allowForPayout: updates.allowForPayout === true || updates.allowForPayout === 'true' } : {})
  };
  await updateDepositConfig({ partnerTools: tools });
  return tools[idx];
}

export async function deletePartnerTool(toolId) {
  const config = await getDepositConfig();
  const tools = (config.partnerTools || []).filter(t => t.id !== toolId);
  await updateDepositConfig({ partnerTools: tools });
  return true;
}

export const DEFAULT_DEPOSIT_CONFIG = {
  timerMinutes: 15,
  reviewTimerMinutes: 10,
  minSellLimit: 500,
  minDepositInr: 100,
  minDepositUsdt: 10,
  defaultCommissionPercent: 5,
  partnerTools: DEFAULT_PARTNER_TOOLS
};

export function buildUpiQrUrl({ upiId, receiverName = 'The FamPay', amount }) {
  if (!upiId) return '';
  const params = new URLSearchParams({
    pa: String(upiId).trim(),
    pn: String(receiverName || 'The FamPay').trim(),
    cu: 'INR'
  });
  if (Number(amount) > 0) {
    params.set('am', Number(amount).toFixed(2));
  }
  const upiUri = `upi://pay?${params.toString()}`;
  return `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(upiUri)}`;
}

export async function getDepositConfig() {
  const settings = await getAppSettings();
  const saved = settings?.deposit_config || dbState.settings?.deposit_config || {};
  return {
    timerMinutes: Number(saved.timerMinutes || DEFAULT_DEPOSIT_CONFIG.timerMinutes),
    reviewTimerMinutes: Number(saved.reviewTimerMinutes || DEFAULT_DEPOSIT_CONFIG.reviewTimerMinutes),
    minSellLimit: Number(saved.minSellLimit ?? DEFAULT_DEPOSIT_CONFIG.minSellLimit),
    minDepositInr: Number(saved.minDepositInr ?? DEFAULT_DEPOSIT_CONFIG.minDepositInr),
    minDepositUsdt: Number(saved.minDepositUsdt ?? DEFAULT_DEPOSIT_CONFIG.minDepositUsdt),
    defaultCommissionPercent: Number(saved.defaultCommissionPercent ?? DEFAULT_DEPOSIT_CONFIG.defaultCommissionPercent),
    partnerTools: Array.isArray(saved.partnerTools)
      ? saved.partnerTools
      : DEFAULT_PARTNER_TOOLS
  };
}

export async function updateDepositConfig(updates = {}) {
  const current = await getDepositConfig();
  const next = {
    timerMinutes: Math.max(1, Math.min(120, Number(updates.timerMinutes ?? current.timerMinutes))),
    reviewTimerMinutes: Math.max(1, Math.min(120, Number(updates.reviewTimerMinutes ?? current.reviewTimerMinutes))),
    minSellLimit: Math.max(0, Number(updates.minSellLimit ?? current.minSellLimit)),
    minDepositInr: Math.max(0, Number(updates.minDepositInr ?? current.minDepositInr ?? 100)),
    minDepositUsdt: Math.max(0, Number(updates.minDepositUsdt ?? current.minDepositUsdt ?? 10)),
    defaultCommissionPercent: Math.max(0, Math.min(100, Number(updates.defaultCommissionPercent ?? current.defaultCommissionPercent))),
    partnerTools: Array.isArray(updates.partnerTools) ? updates.partnerTools : current.partnerTools
  };
  await updateAppSetting('deposit_config', next);
  return next;
}

export async function getUserDailyCancelInfo(userId) {
  const settings = await getAppSettings();
  const counts = settings?.deposit_cancel_counts || dbState.depositCancelCounts || {};
  const today = new Date().toISOString().slice(0, 10);
  const key = `${userId}:${today}`;
  const used = Number(counts[key] || 0);
  return { used, remaining: Math.max(0, 3 - used), maxDaily: 3 };
}

export async function resetUserDailyCancelLimit(userId) {
  const settings = await getAppSettings();
  const counts = { ...(settings?.deposit_cancel_counts || dbState.depositCancelCounts || {}) };
  const today = new Date().toISOString().slice(0, 10);
  const key = `${userId}:${today}`;
  counts[key] = 0;
  dbState.depositCancelCounts = counts;
  await updateAppSetting('deposit_cancel_counts', counts);
  invalidateCache('settings');
  return { used: 0, remaining: 3, maxDaily: 3 };
}

export async function cancelDepositOrder({ orderId, userId }) {
  const info = await getUserDailyCancelInfo(userId);
  if (info.used >= 3) {
    throw new Error('Daily cancel limit reached (3/3). You cannot cancel more orders today.');
  }

  const all = await getAllDepositOrders();
  const order = all.find(o => (o.orderId === orderId || o.id === orderId) && o.userId === userId);
  if (!order) throw new Error('Active deposit order not found.');
  if (order.status !== 'RESERVED') {
    throw new Error('Only pending reserved orders can be cancelled.');
  }

  order.status = 'CANCELLED';
  order.cancelledAt = new Date().toISOString();

  if (sqlTablesAvailable) {
    try {
      const { error: updErr } = await supabase
        .from('deposit_orders')
        .update({ status: 'CANCELLED' })
        .eq('id', order.id);
      if (updErr) {
        console.warn('SQL cancel deposit_order warning:', updErr.message);
      }
    } catch (e) {
      console.warn('SQL cancel deposit_order error:', e.message);
    }
  }

  const memIdx = (dbState.depositOrders || []).findIndex(o => o.id === order.id);
  if (memIdx >= 0) dbState.depositOrders[memIdx] = { ...dbState.depositOrders[memIdx], ...order };
  invalidateCache('depositOrders');
  invalidateCache('settings');

  // Release linked package back to AVAILABLE
  const pkgId = order.packageId || order.channelDetails?.packageId;
  if (pkgId) {
    const packages = await getDepositPackages();
    const pkg = packages.find(p => p.id === pkgId);
    if (pkg) {
      pkg.status = 'AVAILABLE';
      pkg.lockedByUserId = null;
      pkg.lockedByOrderId = null;
      pkg.lockedAt = null;
      pkg.expiresAt = null;
      await saveDepositPackages(packages);
    }
  }

  // Increment daily cancel counter
  const settings = await getAppSettings();
  const counts = { ...(settings?.deposit_cancel_counts || dbState.depositCancelCounts || {}) };
  const today = new Date().toISOString().slice(0, 10);
  const key = `${userId}:${today}`;
  counts[key] = info.used + 1;
  dbState.depositCancelCounts = counts;
  await updateAppSetting('deposit_cancel_counts', counts);

  try {
    const owner = await findUserById(order.userId);
    await addAdminNotification({
      type: 'ORDER_CANCELLED',
      title: '🚫 Deposit Order Cancelled',
      message: `${owner?.fullName || order.userName || order.userId} cancelled ${order.channelDetails?.mode || 'INR'} order #${order.orderId} (₹${Number(order.packageAmount || 0).toLocaleString('en-IN')}).`,
      userId: order.userId,
      userUid: owner?.uid || order.userId,
      userName: owner?.fullName || order.userName || 'FamPay User',
      orderId: order.orderId,
      packageAmount: Number(order.packageAmount || 0),
      selectedTool: order.selectedTool || order.channelDetails?.selectedTool || '',
      mode: order.channelDetails?.mode || 'UPI'
    });
  } catch {}

  await persistStateToSupabase();
  return {
    order,
    cancelInfo: { used: counts[key], remaining: Math.max(0, 3 - counts[key]), maxDaily: 3 }
  };
}

export async function getDepositPackages() {
  const settings = await getAppSettings();
  let list = Array.isArray(settings?.deposit_packages)
    ? settings.deposit_packages
    : (Array.isArray(dbState.depositPackages) ? dbState.depositPackages : []);

  // Auto-release any RESERVED packages whose lock timer has expired
  const nowIso = new Date().toISOString();
  let mutated = false;
  list = list.map(pkg => {
    if (pkg.status === 'RESERVED' && pkg.expiresAt && pkg.expiresAt <= nowIso) {
      mutated = true;
      return {
        ...pkg,
        status: 'AVAILABLE',
        lockedByUserId: null,
        lockedByOrderId: null,
        lockedAt: null,
        expiresAt: null
      };
    }
    return pkg;
  });
  if (mutated) {
    await saveDepositPackages(list);
  }
  return list;
}

export async function saveDepositPackages(packages) {
  dbState.depositPackages = packages;
  await updateAppSetting('deposit_packages', packages);
  return packages;
}

export async function createDepositPackage(payload = {}) {
  const mode = (payload.mode || 'UPI').toUpperCase(); // 'UPI' | 'IMPS' | 'CRYPTO'
  const rail = mode === 'CRYPTO' ? 'CRYPTO' : 'INR';
  const amount = Number(payload.amount || 0);
  if (amount <= 0) throw new Error('Valid package amount is required');

  const commissionPercent = Number(payload.commissionPercent ?? payload.bonusPercent ?? 0);
  const extraReward = Number(payload.extraReward || 0);
  const bulkCount = Math.max(1, Math.min(50, Number(payload.bulkCount || 1)));

  const packages = await getDepositPackages();
  const created = [];

  for (let i = 0; i < bulkCount; i++) {
    const id = `PKG-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const qrUrl = mode === 'UPI'
      ? (payload.qrUrl || buildUpiQrUrl({ upiId: payload.upiId, receiverName: payload.receiverName, amount }))
      : null;

    const pkg = {
      id,
      rail,
      mode,
      label: (payload.label || `${mode} ₹${amount.toLocaleString('en-IN')} Order`).trim(),
      amount,
      commissionPercent,
      extraReward,
      upiId: mode === 'UPI' ? (payload.upiId || '').trim() : null,
      receiverName: (payload.receiverName || payload.holderName || 'The FamPay').trim(),
      qrUrl,
      accountNumber: mode === 'IMPS' ? (payload.accountNumber || '').trim() : null,
      ifscCode: mode === 'IMPS' ? (payload.ifscCode || '').trim().toUpperCase() : null,
      bankName: mode === 'IMPS' ? (payload.bankName || '').trim() : null,
      holderName: mode === 'IMPS' ? (payload.holderName || payload.receiverName || '').trim() : null,
      cryptoChain: mode === 'CRYPTO' ? (payload.cryptoChain || 'TRC20').trim().toUpperCase() : null,
      walletAddress: mode === 'CRYPTO' ? (payload.walletAddress || '').trim() : null,
      isPublished: payload.isPublished !== false,
      status: 'AVAILABLE',
      lockedByUserId: null,
      lockedByOrderId: null,
      lockedAt: null,
      expiresAt: null,
      createdAt: new Date().toISOString()
    };
    packages.unshift(pkg);
    created.push(pkg);
  }

  await saveDepositPackages(packages);
  return bulkCount === 1 ? created[0] : created;
}

export async function updateDepositPackage(packageId, updates = {}) {
  const packages = await getDepositPackages();
  const idx = packages.findIndex(p => p.id === packageId);
  if (idx < 0) return null;
  const current = packages[idx];
  const nextAmount = updates.amount !== undefined ? Number(updates.amount) : current.amount;
  const nextUpiId = updates.upiId !== undefined ? updates.upiId : current.upiId;
  const nextReceiver = updates.receiverName !== undefined ? updates.receiverName : current.receiverName;

  const updated = {
    ...current,
    ...updates,
    amount: nextAmount,
    commissionPercent: updates.commissionPercent !== undefined ? Number(updates.commissionPercent) : current.commissionPercent,
    extraReward: updates.extraReward !== undefined ? Number(updates.extraReward) : current.extraReward,
    qrUrl: current.mode === 'UPI'
      ? buildUpiQrUrl({ upiId: nextUpiId, receiverName: nextReceiver, amount: nextAmount })
      : current.qrUrl
  };
  packages[idx] = updated;
  await saveDepositPackages(packages);

  // Sync any active (locked / pending) deposit orders tied to this package so edited amount/details reflect immediately
  try {
    const orders = await getAllDepositOrders();
    let touched = false;
    for (const order of orders) {
      if (order.packageId === packageId && ['RESERVED', 'SUBMITTED'].includes(String(order.status || '').toUpperCase())) {
        order.packageAmount = nextAmount;
        if (updated.commissionPercent !== undefined) order.bonusPercent = Number(updated.commissionPercent);
        if (order.channelDetails) {
          order.channelDetails.upiId = updated.upiId;
          order.channelDetails.receiverName = updated.receiverName;
          order.channelDetails.accountNumber = updated.accountNumber;
          order.channelDetails.ifscCode = updated.ifscCode;
          order.channelDetails.holderName = updated.holderName;
          order.channelDetails.bankName = updated.bankName;
          order.channelDetails.walletAddress = updated.walletAddress;
          order.channelDetails.cryptoChain = updated.cryptoChain;
          order.channelDetails.extraReward = Number(updated.extraReward || 0);
          if (order.channelDetails.type === 'UPI' && updated.upiId) {
            order.channelDetails.qrUrl = buildUpiQrUrl({
              upiId: updated.upiId,
              receiverName: updated.receiverName,
              amount: nextAmount
            });
          }
          if (order.channelDetails.type === 'CRYPTO') {
            const rate = Number(order.channelDetails.usdtRate || 88.5);
            order.channelDetails.expectedInr = Math.round(nextAmount * rate);
          }
        }
        if (sqlTablesAvailable) {
          try {
            await supabase.from('deposit_orders').update({
              package_amount: order.packageAmount,
              bonus_percent: order.bonusPercent,
              channel_details: order.channelDetails
            }).eq('id', order.id);
          } catch {}
        }
        touched = true;
      }
    }
    if (touched) {
      invalidateCache('depositOrders');
      await persistStateToSupabase();
    }
  } catch (err) {
    console.warn('Sync active order on package edit error:', err.message);
  }

  return updated;
}

export async function deleteDepositPackage(packageId) {
  const packages = await getDepositPackages();
  const filtered = packages.filter(p => p.id !== packageId);
  await saveDepositPackages(filtered);
  return true;
}

export async function getAdminNotifications() {
  const settings = await getAppSettings();
  const list = Array.isArray(settings?.admin_notifications)
    ? settings.admin_notifications
    : (Array.isArray(dbState.adminNotifications) ? dbState.adminNotifications : []);
  return list.slice(0, 60);
}

export async function addAdminNotification(notif = {}) {
  const list = await getAdminNotifications();
  const entry = {
    id: `ANOT-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    type: notif.type || 'INFO', // 'ORDER_PICKED' | 'DEPOSIT_SUBMITTED'
    title: notif.title || 'Admin Alert',
    message: notif.message || '',
    userId: notif.userId || '',
    userUid: notif.userUid || '',
    userName: notif.userName || '',
    orderId: notif.orderId || '',
    packageAmount: Number(notif.packageAmount || 0),
    selectedTool: notif.selectedTool || '',
    mode: notif.mode || 'UPI',
    utr: notif.utr || '',
    proofUrl: notif.proofUrl || '',
    read: false,
    createdAt: new Date().toISOString()
  };
  list.unshift(entry);
  const trimmed = list.slice(0, 60);
  dbState.adminNotifications = trimmed;
  await updateAppSetting('admin_notifications', trimmed);

  const notifType = String(entry.type || '').toUpperCase();
  const targetUrl =
    notifType === 'TOOL_SUBMITTED' || notifType.includes('TOOL') || notifType.includes('UPI')
      ? '/admin/upi-review'
      : notifType.includes('DEPOSIT') || notifType.includes('ORDER')
      ? '/admin/deposits'
      : notifType.includes('WITHDRAWAL')
      ? '/admin/withdrawals'
      : notifType.includes('SELL')
      ? '/admin/sell-users'
      : '/admin/notifications';

  dispatchWebPushToRole('ADMIN', {
    title: entry.title || 'FamPay Admin Alert',
    body: entry.message || 'New platform activity requires review.',
    url: targetUrl,
    tag: `admin-${entry.id}`
  }).catch(() => {});

  return entry;
}

export async function markAdminNotificationRead(notifId) {
  const list = await getAdminNotifications();
  const updated = list.map(n => (n.id === notifId ? { ...n, read: true } : n));
  dbState.adminNotifications = updated;
  await updateAppSetting('admin_notifications', updated);
  return true;
}

export async function markAllAdminNotificationsRead() {
  const list = await getAdminNotifications();
  const updated = list.map(n => ({ ...n, read: true }));
  dbState.adminNotifications = updated;
  await updateAppSetting('admin_notifications', updated);
  return true;
}

export async function deleteAdminNotification(notifId) {
  const list = await getAdminNotifications();
  const updated = list.filter(n => n.id !== notifId);
  await updateAppSetting('admin_notifications', updated);
  return updated;
}

export async function clearAdminNotifications(mode = 'read') {
  const list = await getAdminNotifications();
  const updated = mode === 'all' ? [] : list.filter(n => !n.read);
  await updateAppSetting('admin_notifications', updated);
  return updated;
}

export async function getAllDepositOrders() {
  if (cache.depositOrders.data && (Date.now() - cache.depositOrders.lastFetched < CACHE_TTL.DEPOSIT_ORDERS)) {
    return cache.depositOrders.data;
  }
  if (cache.depositOrders.inflight) {
    return cache.depositOrders.inflight;
  }
  if (sqlTablesAvailable) {
    const startVer = cache.depositOrders.version;
    const req = (async () => {
      try {
        const { data, error } = await supabase.from('deposit_orders').select('*').order('created_at', { ascending: false });
        if (!error && data) {
          const mapped = data.map(o => ({
            id: o.id,
            orderId: o.order_id,
            userId: o.user_id,
            packageAmount: Number(o.package_amount),
            bonusPercent: Number(o.bonus_percent || 2),
            channelId: o.channel_id,
            channelDetails: o.channel_details,
            packageId: o.channel_details?.packageId || o.channel_id,
            selectedTool: o.channel_details?.selectedTool || '',
            extraReward: Number(o.channel_details?.extraReward || 0),
            reviewExpiresAt: o.channel_details?.reviewExpiresAt || null,
            status: o.status || 'RESERVED',
            expiresAt: o.expires_at,
            utr: o.utr,
            proofUrl: o.proof_url,
            createdAt: o.created_at,
            submittedAt: o.submitted_at
          }));
          if (cache.depositOrders.version === startVer) {
            cache.depositOrders.data = mapped;
            cache.depositOrders.lastFetched = Date.now();
          }
          return mapped;
        }
      } catch (e) {
        console.warn('SQL get deposit_orders notice:', e.message);
      } finally {
        if (cache.depositOrders.inflight === req) {
          cache.depositOrders.inflight = null;
        }
      }
      return dbState.depositOrders || [];
    })();
    cache.depositOrders.inflight = req;
    return req;
  }
  return dbState.depositOrders || [];
}

export async function getActiveDepositOrder(userId) {
  const all = await getAllDepositOrders();
  const now = new Date().toISOString();
  // An active order is RESERVED or SUBMITTED and not expired (or submitted pending admin review)
  return all.find(o => o.userId === userId && (o.status === 'SUBMITTED' || (o.status === 'RESERVED' && o.expiresAt > now)));
}

export async function checkDuplicateUtr(utr) {
  if (!utr || !utr.trim()) return false;
  const cleanUtr = utr.trim().toUpperCase();

  // Check deposit orders
  const orders = await getAllDepositOrders();
  const orderMatch = orders.some(o => o.utr && o.utr.toUpperCase() === cleanUtr && o.status !== 'REJECTED');
  if (orderMatch) return true;

  // Check transactions table
  const txs = await getAllTransactions();
  const txMatch = txs.some(t => t.refNumber && t.refNumber.toUpperCase() === cleanUtr && t.status !== 'REJECTED');
  return txMatch;
}

export async function reserveDepositOrder({ userId, packageId, packageAmount, bonusPercent = 2, extraReward = 0, channelId, selectedTool = '', cryptoChain = '' }) {
  const user = await findUserById(userId);
  if (!user) throw new Error('User not found');
  if (user.depositAllowed === false) throw new Error('Deposits are currently disabled for this account.');

  const config = await getDepositConfig();
  const packages = await getDepositPackages();
  let pkg = null;
  if (packageId) {
    pkg = packages.find(p => p.id === packageId);
    if (!pkg) throw new Error('Selected deposit package not found.');
    if (!pkg.isPublished) throw new Error('This package is not published.');
    if (pkg.status === 'RESERVED' && pkg.lockedByUserId !== user.id) {
      throw new Error('This order was just picked by another user. Please pick another order.');
    }
    if (pkg.status === 'COMPLETED' || pkg.status === 'SUBMITTED') {
      throw new Error('This order is no longer available.');
    }
    if (pkg.mode !== 'CRYPTO') {
      const allowedPayTools = (config.partnerTools || []).filter((t) => t.allowForPay);
      const userAccounts = await getUserUpiAccounts(user.id);
      const approvedUpi = userAccounts.filter(
        (a) => a.status === 'APPROVED' && (a.accountType || 'UPI') !== 'BANK'
      );
      const matchingOnline = approvedUpi.filter((a) => {
        if (allowedPayTools.length === 0) return true;
        return allowedPayTools.some(
          (t) =>
            (a.providerId && t.id === a.providerId) ||
            (a.providerName && t.name.toLowerCase() === a.providerName.toLowerCase())
        );
      });
      if (matchingOnline.length === 0) {
        throw new Error('Please connect and verify an Allow-for-Pay tool online first.');
      }
      if (selectedTool) {
        const cleanSel = String(selectedTool).trim().toLowerCase();
        const hasSelected = matchingOnline.some(
          (a) => String(a.providerName || a.holderName || '').trim().toLowerCase() === cleanSel
        );
        if (!hasSelected) {
          throw new Error('Selected payment tool is not online or not enabled for Payin.');
        }
      }
    }
  }

  // Resolve channel details either from the Admin-published package or fallback payment channel
  let channelDetails = null;
  let resolvedChannelId = channelId || 'CH-01';
  let resolvedAmount = Number(packageAmount || pkg?.amount || 0);
  let resolvedCommission = Number(pkg ? pkg.commissionPercent : bonusPercent);
  let resolvedExtraReward = Number(pkg ? (pkg.extraReward || 0) : extraReward);

  if (pkg) {
    resolvedChannelId = pkg.id;
    channelDetails = {
      type: pkg.mode === 'CRYPTO' ? 'CRYPTO' : (pkg.mode === 'IMPS' ? 'BANK' : 'UPI'),
      mode: pkg.mode,
      label: pkg.label,
      upiId: pkg.upiId,
      receiverName: pkg.receiverName,
      accountNumber: pkg.accountNumber,
      ifscCode: pkg.ifscCode,
      holderName: pkg.holderName,
      bankName: pkg.bankName,
      qrUrl: pkg.qrUrl || (pkg.upiId ? buildUpiQrUrl({ upiId: pkg.upiId, receiverName: pkg.receiverName, amount: resolvedAmount }) : null),
      walletAddress: pkg.walletAddress,
      cryptoChain: pkg.cryptoChain,
      packageId: pkg.id,
      extraReward: resolvedExtraReward,
      selectedTool: selectedTool || ''
    };
  } else if (cryptoChain) {
    const cleanChain = String(cryptoChain).trim().toUpperCase();
    const minUsdt = Number(config.minDepositUsdt ?? 0);
    if (minUsdt > 0 && resolvedAmount < minUsdt) {
      throw new Error(`Minimum USDT deposit is $${minUsdt} USDT.`);
    }
    const channels = await getAllPaymentChannels();
    const matchedChannel =
      channels.find(
        (c) => c.type === 'CRYPTO' && String(c.cryptoChain || '').toUpperCase() === cleanChain && c.isActive !== false
      ) ||
      channels.find((c) => c.type === 'CRYPTO' && c.isActive !== false);

    const matchedPkg = packages.find(
      (p) => p.mode === 'CRYPTO' && p.isPublished !== false && String(p.cryptoChain || '').toUpperCase() === cleanChain && p.walletAddress
    );

    const walletAddr = matchedPkg?.walletAddress || matchedChannel?.walletAddress || '';
    if (!walletAddr) {
      throw new Error(`No ${cleanChain} deposit wallet is configured by Admin.`);
    }

    const appSettings = await getAppSettings().catch(() => ({}));
    const rates = appSettings?.rates || {};
    const usdtRate = Number(rates.appRate || rates.usdtInrRate || rates.marketRate || 88.5);
    const cfgBonus = Number(matchedChannel?.extraRewardPercent ?? rates.extraBonusPercent ?? bonusPercent ?? 0);
    resolvedCommission = cfgBonus;
    resolvedChannelId = matchedChannel?.id || matchedPkg?.id || `CH-${cleanChain}`;
    const qrUrl =
      matchedChannel?.qrUrl ||
      matchedPkg?.qrUrl ||
      `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(walletAddr)}`;

    channelDetails = {
      type: 'CRYPTO',
      mode: 'CRYPTO',
      label: matchedChannel?.label || `USDT (${cleanChain})`,
      cryptoChain: cleanChain,
      walletAddress: walletAddr,
      qrUrl,
      usdtRate,
      expectedInr: Math.round(resolvedAmount * usdtRate),
      extraReward: resolvedExtraReward,
      selectedTool: selectedTool || cleanChain
    };
  } else {
    const channels = await getAllPaymentChannels();
    const channel = channels.find(c => c.id === channelId) || channels[0];
    const minInr = Number(config.minDepositInr ?? 0);
    if (minInr > 0 && resolvedAmount < minInr) {
      throw new Error(`Minimum deposit is ₹${minInr.toLocaleString('en-IN')}.`);
    }
    resolvedChannelId = channel?.id || 'CH-01';
    channelDetails = channel ? {
      type: channel.type,
      mode: channel.type === 'BANK' ? 'IMPS' : channel.type,
      label: channel.label,
      upiId: channel.upiId,
      receiverName: channel.holderName || 'The FamPay',
      accountNumber: channel.accountNumber,
      ifscCode: channel.ifscCode,
      holderName: channel.holderName,
      bankName: channel.bankName,
      qrUrl: channel.qrUrl,
      walletAddress: channel.walletAddress,
      cryptoChain: channel.cryptoChain,
      extraReward: resolvedExtraReward,
      selectedTool: selectedTool || ''
    } : null;
  }

  // Generate unique 11-digit numeric Order ID (e.g. 20261116001)
  const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  const orderId = `${datePrefix}${randomSuffix}`;

  const timerMinutes = Number(config.timerMinutes || 15);
  const expiresAt = new Date(Date.now() + timerMinutes * 60 * 1000).toISOString();

  const newOrder = {
    id: `ORD-${Date.now()}`,
    orderId,
    packageId: pkg?.id || null,
    userId: user.id,
    userUid: user.uid || user.id,
    userName: user.fullName,
    userEmail: user.email,
    packageAmount: resolvedAmount,
    bonusPercent: resolvedCommission,
    extraReward: resolvedExtraReward,
    selectedTool: selectedTool || '',
    timerMinutes,
    channelId: resolvedChannelId,
    channelDetails,
    status: 'RESERVED',
    expiresAt,
    utr: '',
    proofUrl: '',
    createdAt: new Date().toISOString(),
    submittedAt: null
  };

  if (pkg) {
    pkg.status = 'RESERVED';
    pkg.lockedByUserId = user.id;
    pkg.lockedByUserName = user.fullName || 'FamPay User';
    pkg.lockedByUserUid = user.uid || user.id;
    pkg.lockedByTool = selectedTool || '';
    pkg.lockedByOrderId = orderId;
    pkg.lockedAt = new Date().toISOString();
    pkg.expiresAt = expiresAt;
    await saveDepositPackages(packages);
  }

  if (sqlTablesAvailable) {
    try {
      await supabase.from('deposit_orders').insert({
        id: newOrder.id,
        order_id: newOrder.orderId,
        user_id: newOrder.userId,
        package_amount: newOrder.packageAmount,
        bonus_percent: newOrder.bonusPercent,
        channel_id: newOrder.channelId,
        channel_details: newOrder.channelDetails,
        status: newOrder.status,
        expires_at: newOrder.expiresAt
      });
    } catch (err) {
      console.warn('SQL insert deposit_order warning:', err.message);
    }
  }

  if (!dbState.depositOrders) dbState.depositOrders = [];
  dbState.depositOrders.unshift(newOrder);
  invalidateCache('depositOrders');

  // Fire live Admin Notification: Someone picked the order!
  await addAdminNotification({
    type: 'ORDER_PICKED',
    title: '🔔 Someone Picked an Order!',
    message: `${user.fullName || user.uid || user.id} picked ${channelDetails?.mode || 'INR'} order #${orderId} (₹${resolvedAmount.toLocaleString('en-IN')})${selectedTool ? ` via ${selectedTool}` : ''}.`,
    userId: user.id,
    userUid: user.uid || user.id,
    userName: user.fullName || 'FamPay User',
    orderId,
    packageAmount: resolvedAmount,
    selectedTool: selectedTool || '',
    mode: channelDetails?.mode || 'UPI'
  });

  await persistStateToSupabase();
  return newOrder;
}

export async function submitDepositOrderProof({ orderId, userId, utr, proofUrl, selectedTool }) {
  if (!utr || !utr.trim()) throw new Error('UTR / Reference number is required');

  const isDuplicate = await checkDuplicateUtr(utr);
  if (isDuplicate) {
    throw new Error('This UTR has already been submitted or processed in the system. Duplicate submissions are rejected.');
  }

  const all = await getAllDepositOrders();
  let order = all.find(o => (o.orderId === orderId || o.id === orderId) && o.userId === userId);
  if (!order) throw new Error('Deposit reservation order not found');

  const config = await getDepositConfig();
  const reviewMinutes = Number(config.reviewTimerMinutes || 10);
  const reviewExpiresAt = new Date(Date.now() + reviewMinutes * 60 * 1000).toISOString();
  const finalTool = selectedTool || order.selectedTool || order.channelDetails?.selectedTool || '';

  order.status = 'SUBMITTED';
  order.utr = utr.trim().toUpperCase();
  order.proofUrl = proofUrl || '';
  order.submittedAt = new Date().toISOString();
  order.selectedTool = finalTool;
  order.reviewExpiresAt = reviewExpiresAt;
  order.reviewTimerMinutes = reviewMinutes;
  if (order.channelDetails) {
    order.channelDetails.selectedTool = finalTool;
    order.channelDetails.reviewExpiresAt = reviewExpiresAt;
  }

  const extraReward = Number(order.extraReward ?? order.channelDetails?.extraReward ?? 0);
  const bonusAmount = Number(((order.packageAmount * order.bonusPercent) / 100).toFixed(2));
  const totalCredit = order.packageAmount + bonusAmount + extraReward;
  const user = await findUserById(userId);

  await addTransaction({
    userId: order.userId,
    userName: order.userName || user?.fullName || 'FamPay User',
    userEmail: order.userEmail || user?.email || '',
    type: 'DEPOSIT',
    amount: totalCredit,
    currency: order.channelDetails?.type === 'CRYPTO' ? 'USDT' : 'INR',
    method: order.channelDetails?.mode || order.channelDetails?.type || 'UPI',
    status: 'PENDING',
    refNumber: order.utr,
    proofUrl: order.proofUrl,
    selectedTool: finalTool,
    packageId: order.packageId || order.channelDetails?.packageId || '',
    orderId: order.orderId,
    extraReward,
    commissionPercent: order.bonusPercent,
    channelLabel: `${order.channelDetails?.label || 'Direct Deposit'} (Order #${order.orderId})${finalTool ? ` • ${finalTool}` : ''}`,
    adminNotes: `Package: ₹${order.packageAmount} + ${order.bonusPercent}% (₹${bonusAmount})${extraReward > 0 ? ` + ₹${extraReward} Extra Reward` : ''}${finalTool ? ` | Tool: ${finalTool}` : ''}`
  });

  // Update linked package status to SUBMITTED
  const pkgId = order.packageId || order.channelDetails?.packageId;
  if (pkgId) {
    const packages = await getDepositPackages();
    const pkg = packages.find(p => p.id === pkgId);
    if (pkg) {
      pkg.status = 'SUBMITTED';
      await saveDepositPackages(packages);
    }
  }

  if (sqlTablesAvailable) {
    try {
      await supabase.from('deposit_orders').update({
        status: order.status,
        utr: order.utr,
        proof_url: order.proofUrl,
        submitted_at: order.submittedAt,
        channel_details: order.channelDetails
      }).eq('id', order.id);
    } catch (err) {
      console.warn('SQL submit deposit_order warning:', err.message);
    }
  }

  const memIdx = (dbState.depositOrders || []).findIndex(o => o.id === order.id);
  if (memIdx >= 0) {
    dbState.depositOrders[memIdx] = { ...dbState.depositOrders[memIdx], ...order };
  }
  invalidateCache('depositOrders');

  // Fire live Admin Notification for submitted UTR & Transaction Slip
  await addAdminNotification({
    type: 'DEPOSIT_SUBMITTED',
    title: '📥 Deposit Slip & UTR Submitted!',
    message: `${user?.fullName || order.userName || order.userId} submitted UTR ${order.utr} for ₹${order.packageAmount.toLocaleString('en-IN')}${finalTool ? ` via ${finalTool}` : ''}.`,
    userId: order.userId,
    userUid: user?.uid || order.userId,
    userName: user?.fullName || order.userName || 'FamPay User',
    orderId: order.orderId,
    packageAmount: order.packageAmount,
    selectedTool: finalTool,
    mode: order.channelDetails?.mode || 'UPI',
    utr: order.utr,
    proofUrl: order.proofUrl
  });

  await persistStateToSupabase();
  return order;
}

export async function deleteDepositRecord(txId) {
  const txs = await getAllTransactions();
  const tx = txs.find(t => t.id === txId);
  if (!tx) return false;

  dbState.transactions = (dbState.transactions || []).filter(t => t.id !== txId);

  if (sqlTablesAvailable) {
    try {
      await supabase.from('transactions').delete().eq('id', txId);
    } catch (err) {
      console.warn('SQL delete transaction warning:', err.message);
    }
  }

  // Also clean up proof/order record if linked
  if (tx.orderId || tx.refNumber) {
    dbState.depositOrders = (dbState.depositOrders || []).filter(o =>
      o.orderId !== tx.orderId && (!tx.refNumber || o.utr !== tx.refNumber)
    );
    if (sqlTablesAvailable && tx.orderId) {
      try {
        await supabase.from('deposit_orders').delete().eq('order_id', tx.orderId);
      } catch {}
    }
    invalidateCache('depositOrders');
  }

  invalidateCache('transactions');
  await persistStateToSupabase();
  return true;
}

// ==========================================
// 11. BANNERS (Announcement Popups)
// ==========================================
export async function getAllBanners() {
  if (cache.banners.data && (Date.now() - cache.banners.lastFetched < CACHE_TTL.BANNERS)) {
    return cache.banners.data;
  }
  if (sqlTablesAvailable) {
    try {
      const { data, error } = await supabase.from('settings').select('value').eq('key', 'banners').single();
      if (!error && data && Array.isArray(data.value)) {
        cache.banners.data = data.value;
        cache.banners.lastFetched = Date.now();
        dbState.banners = data.value;
        return data.value;
      }
    } catch (e) {
      console.warn('SQL get banners notice:', e.message);
    }
  }
  return dbState.banners || [];
}

export async function getActiveBanners() {
  const all = await getAllBanners();
  return all.filter(b => b.isActive);
}

export async function addBanner({ title, imageUrl, linkUrl = '/deposit', isActive = true }) {
  const newBanner = {
    id: `BNR-${Date.now().toString().slice(-6)}`,
    title: title || 'Special Announcement',
    imageUrl,
    linkUrl,
    isActive: Boolean(isActive),
    createdAt: new Date().toISOString()
  };

  const all = await getAllBanners();
  all.unshift(newBanner);
  dbState.banners = all;

  if (sqlTablesAvailable) {
    try {
      await supabase.from('settings').upsert({
        key: 'banners',
        value: all,
        updated_at: new Date().toISOString()
      });
    } catch (e) {
      console.warn('SQL upsert banners error:', e.message);
    }
  }

  invalidateCache('banners');
  return newBanner;
}

export async function updateBanner(id, updates) {
  let all = await getAllBanners();
  let bnr = all.find(b => b.id === id);
  if (!bnr) return null;

  if (updates.title !== undefined) bnr.title = updates.title;
  if (updates.imageUrl !== undefined) bnr.imageUrl = updates.imageUrl;
  if (updates.linkUrl !== undefined) bnr.linkUrl = updates.linkUrl;
  if (updates.isActive !== undefined) bnr.isActive = Boolean(updates.isActive);

  dbState.banners = all;

  if (sqlTablesAvailable) {
    try {
      await supabase.from('settings').upsert({
        key: 'banners',
        value: all,
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });
    } catch (e) {
      console.warn('SQL upsert banners error:', e.message);
    }
  }

  invalidateCache('banners');
  invalidateCache('settings');
  await persistStateToSupabase();
  return bnr;
}

export async function deleteBanner(id) {
  let all = await getAllBanners();
  all = all.filter(b => b.id !== id);
  dbState.banners = all;

  if (sqlTablesAvailable) {
    try {
      await supabase.from('settings').upsert({
        key: 'banners',
        value: all,
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });
    } catch (e) {
      console.warn('SQL delete banner error:', e.message);
    }
  }

  invalidateCache('banners');
  invalidateCache('settings');
  await persistStateToSupabase();
  return true;
}

// ==========================================
// 12. MAINTENANCE SETTINGS
// ==========================================
async function finalizeMaintenanceRead(val) {
  const resolved = val || {
    isEnabled: false,
    message: 'System maintenance in progress. Normal operations will resume shortly.',
    scheduledEnd: null
  };
  if (resolved.isEnabled && resolved.scheduledEnd) {
    const endMs = new Date(resolved.scheduledEnd).getTime();
    if (!isNaN(endMs) && Date.now() >= endMs) {
      const autoDisabled = {
        ...resolved,
        isEnabled: false,
        scheduledEnd: null,
        updatedAt: new Date().toISOString()
      };
      if (sqlTablesAvailable) {
        try {
          await supabase.from('settings').upsert({
            key: 'maintenance',
            value: autoDisabled,
            updated_at: autoDisabled.updatedAt
          }, { onConflict: 'key' });
        } catch {}
      }
      dbState.maintenance = autoDisabled;
      invalidateCache('maintenance');
      await persistStateToSupabase();
      return autoDisabled;
    }
  }
  return resolved;
}

export async function getMaintenanceSettings() {
  if (cache.maintenance.data && (Date.now() - cache.maintenance.lastFetched < CACHE_TTL.MAINTENANCE)) {
    return finalizeMaintenanceRead(cache.maintenance.data);
  }
  if (sqlTablesAvailable) {
    try {
      const { data, error } = await supabase.from('settings').select('value').eq('key', 'maintenance').single();
      if (!error && data && data.value) {
        const checked = await finalizeMaintenanceRead(data.value);
        cache.maintenance.data = checked;
        cache.maintenance.lastFetched = Date.now();
        dbState.maintenance = checked;
        return checked;
      }
    } catch (e) {
      console.warn('SQL get maintenance notice:', e.message);
    }
  }
  return finalizeMaintenanceRead(dbState.maintenance);
}

export async function updateMaintenanceSettings({ isEnabled, message, scheduledEnd }) {
  const current = await getMaintenanceSettings();
  const updated = {
    isEnabled: isEnabled !== undefined ? Boolean(isEnabled) : current.isEnabled,
    message: message !== undefined ? message : current.message,
    scheduledEnd: scheduledEnd !== undefined ? scheduledEnd : current.scheduledEnd,
    updatedAt: new Date().toISOString()
  };

  if (sqlTablesAvailable) {
    try {
      await supabase.from('settings').upsert({
        key: 'maintenance',
        value: updated,
        updated_at: updated.updatedAt
      }, { onConflict: 'key' });
    } catch (e) {
      console.warn('SQL update maintenance error:', e.message);
    }
  }

  dbState.maintenance = updated;
  invalidateCache('maintenance');
  await persistStateToSupabase();
  return updated;
}

// ==========================================
// 13. SPIN WHEEL ENGINE & HISTORY
// ==========================================
export async function addSpinRecord({ userId, userName, userEmail, prizeLabel, prizeValue, prizeType = 'cash' }) {
  if (!dbState.spinHistory) dbState.spinHistory = [];
  
  const record = {
    id: `SPIN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    userName: userName || 'Trader',
    userEmail: userEmail || '',
    prizeLabel: prizeLabel || 'Reward',
    prizeValue: Number(prizeValue) || 0,
    prizeType: prizeType || 'cash',
    createdAt: new Date().toISOString()
  };

  dbState.spinHistory.unshift(record);
  if (dbState.spinHistory.length > 500) {
    dbState.spinHistory = dbState.spinHistory.slice(0, 500);
  }

  if (sqlTablesAvailable) {
    try {
      await supabase.from('spin_history').insert({
        id: record.id,
        user_id: record.userId,
        user_name: record.userName,
        user_email: record.userEmail,
        prize_label: record.prizeLabel,
        prize_value: record.prizeValue,
        prize_type: record.prizeType,
        created_at: record.createdAt
      });
    } catch {
      // Table may not yet be migrated in external instance; memory fallback serves properly
    }
  }

  return record;
}

export async function getSpinHistory(userId = null, limit = 50) {
  if (!dbState.spinHistory) dbState.spinHistory = [];

  if (sqlTablesAvailable) {
    try {
      let query = supabase.from('spin_history').select('*').order('created_at', { ascending: false }).limit(limit);
      if (userId) query = query.eq('user_id', userId);
      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        return data.map(item => ({
          id: item.id,
          userId: item.user_id,
          userName: item.user_name,
          userEmail: item.user_email,
          prizeLabel: item.prize_label,
          prizeValue: Number(item.prize_value || 0),
          prizeType: item.prize_type || 'cash',
          createdAt: item.created_at
        }));
      }
    } catch {}
  }

  if (userId) {
    return dbState.spinHistory.filter(s => s.userId === userId).slice(0, limit);
  }
  return dbState.spinHistory.slice(0, limit);
}

export async function getSpinStats() {
  const allTxs = await getAllTransactions();
  const spinBuyTxs = allTxs.filter(t => t.type === 'SPIN_BUY' && t.status === 'COMPLETED');
  const spinWinTxs = allTxs.filter(t => t.type === 'SPIN_WIN' && t.status === 'COMPLETED');

  const totalSpinRevenue = spinBuyTxs.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const totalPrizesPaid = spinWinTxs.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const recentSpins = await getSpinHistory(null, 50);

  return {
    totalSpinsPlayed: Math.max((dbState.spinHistory?.length || 0), spinWinTxs.length),
    totalSpinRevenue,
    totalPrizesPaid,
    netProfit: totalSpinRevenue - totalPrizesPaid,
    recentSpins
  };
}

// ==========================================
// 14. WEB PUSH NOTIFICATIONS (VAPID)
// ==========================================
async function getVapidKeys() {
  const envPub = String(process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPriv = String(process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = String(process.env.VAPID_SUBJECT || 'mailto:support@thefampay.app').trim();
  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv, subject };
  }

  const settings = await getAppSettings();
  if (settings?.vapid_keys?.publicKey && settings?.vapid_keys?.privateKey) {
    return {
      publicKey: settings.vapid_keys.publicKey,
      privateKey: settings.vapid_keys.privateKey,
      subject
    };
  }

  const generated = webpush.generateVAPIDKeys();
  const saved = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject
  };
  await updateAppSetting('vapid_keys', saved);
  return saved;
}

export async function getVapidPublicKey() {
  const keys = await getVapidKeys();
  return keys.publicKey;
}

async function getPushSubscriptions() {
  const settings = await getAppSettings();
  return Array.isArray(settings?.push_subscriptions) ? settings.push_subscriptions : [];
}

export async function savePushSubscription({ role = 'USER', userId = '', subscription }) {
  if (!subscription || !subscription.endpoint) return false;
  const list = await getPushSubscriptions();
  const filtered = list.filter((s) => s?.subscription?.endpoint !== subscription.endpoint);
  filtered.unshift({
    role: String(role || 'USER').toUpperCase(),
    userId: String(userId || ''),
    subscription,
    updatedAt: new Date().toISOString()
  });
  await updateAppSetting('push_subscriptions', filtered.slice(0, 200));
  return true;
}

export async function removePushSubscription(endpoint) {
  if (!endpoint) return false;
  const list = await getPushSubscriptions();
  const filtered = list.filter((s) => s?.subscription?.endpoint !== endpoint);
  if (filtered.length !== list.length) {
    await updateAppSetting('push_subscriptions', filtered);
  }
  return true;
}

export async function dispatchWebPushToRole(role = 'ADMIN', payload = {}, targetUserId = null) {
  try {
    const keys = await getVapidKeys();
    webpush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
    const list = await getPushSubscriptions();
    const targetRole = String(role || 'ADMIN').toUpperCase();
    const targets = list.filter((item) => {
      if (!item?.subscription?.endpoint) return false;
      if (item.role !== targetRole) return false;
      if (targetUserId && item.userId !== targetUserId) return false;
      return true;
    });
    if (targets.length === 0) return { sent: 0 };

    const msg = JSON.stringify({
      title: payload.title || 'The FamPay Alert',
      body: payload.body || '',
      url: payload.url || (targetRole === 'ADMIN' ? '/admin/notifications' : '/notifications'),
      tag: payload.tag || `fampay-${Date.now()}`
    });

    const staleEndpoints = new Set();
    let sent = 0;
    await Promise.allSettled(
      targets.map(async (t) => {
        try {
          await webpush.sendNotification(t.subscription, msg, {
            urgency: 'high',
            TTL: 86400
          });
          sent += 1;
        } catch (err) {
          const code = err?.statusCode;
          console.warn('[WebPush Error]:', code || err.message, err?.body || '');
          if (code === 404 || code === 410) {
            staleEndpoints.add(t.subscription.endpoint);
          }
        }
      })
    );

    if (staleEndpoints.size > 0) {
      const cleaned = list.filter((s) => !staleEndpoints.has(s?.subscription?.endpoint));
      await updateAppSetting('push_subscriptions', cleaned);
    }
    return { sent };
  } catch (err) {
    console.warn('Web push dispatch skipped:', err.message);
    return { sent: 0 };
  }
}

// ==========================================
// SECURITY CENTER: SUSPICIOUS ALERTS, ADMIN AUDIT LOGS, LOGIN HISTORY
// ==========================================
async function appendBoundedSettingList(settingKey, entry, maxItems = 250) {
  try {
    const settings = await getAppSettings().catch(() => ({}));
    const existing = Array.isArray(settings?.[settingKey]) ? settings[settingKey] : [];
    const next = [entry, ...existing].slice(0, maxItems);
    await updateAppSetting(settingKey, next);
    return entry;
  } catch (err) {
    console.warn(`Security log (${settingKey}) warning:`, err.message);
    return entry;
  }
}

export async function getSuspiciousAlerts() {
  const settings = await getAppSettings().catch(() => ({}));
  return Array.isArray(settings?.suspicious_alerts) ? settings.suspicious_alerts : [];
}

export async function recordSuspiciousAlert({
  type = 'GENERAL',
  severity = 'MEDIUM',
  userId = '',
  userUid = '',
  userName = '',
  title = 'Suspicious Activity Detected',
  details = '',
  ip = ''
} = {}) {
  const entry = {
    id: `SUS-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
    type,
    severity,
    userId,
    userUid,
    userName,
    title,
    details,
    ip: String(ip || '').slice(0, 64),
    status: 'OPEN',
    createdAt: new Date().toISOString()
  };
  return appendBoundedSettingList('suspicious_alerts', entry, 200);
}

export async function resolveSuspiciousAlert(alertId, resolvedBy = 'Admin') {
  const list = await getSuspiciousAlerts();
  let found = null;
  const next = list.map((a) => {
    if (a.id !== alertId) return a;
    found = { ...a, status: 'RESOLVED', resolvedBy, resolvedAt: new Date().toISOString() };
    return found;
  });
  if (!found) return null;
  await updateAppSetting('suspicious_alerts', next);
  return found;
}

export async function getAdminActivityLogs() {
  const settings = await getAppSettings().catch(() => ({}));
  return Array.isArray(settings?.admin_activity_logs) ? settings.admin_activity_logs : [];
}

export async function recordAdminActivity({
  adminId = 'USR-ADMIN',
  adminName = 'Admin',
  adminEmail = '',
  adminRole = 'ADMIN',
  action = 'ADMIN_ACTION',
  targetUserId = '',
  targetLabel = '',
  details = '',
  ip = ''
} = {}) {
  const entry = {
    id: `ALOG-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
    adminId,
    adminName,
    adminEmail,
    adminRole,
    action,
    targetUserId,
    targetLabel,
    details,
    ip: String(ip || '').slice(0, 64),
    createdAt: new Date().toISOString()
  };
  return appendBoundedSettingList('admin_activity_logs', entry, 300);
}

export async function getLoginHistory() {
  const settings = await getAppSettings().catch(() => ({}));
  return Array.isArray(settings?.login_history) ? settings.login_history : [];
}

export async function recordLoginHistory({
  userId = '',
  uid = '',
  fullName = '',
  email = '',
  role = 'USER',
  method = 'PASSWORD',
  ip = '',
  userAgent = '',
  status = 'SUCCESS',
  reason = ''
} = {}) {
  const entry = {
    id: `LOG-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
    userId,
    uid,
    fullName,
    email,
    role,
    method,
    ip: String(ip || '').slice(0, 64),
    userAgent: String(userAgent || '').slice(0, 140),
    status,
    reason,
    createdAt: new Date().toISOString()
  };
  return appendBoundedSettingList('login_history', entry, 300);
}


