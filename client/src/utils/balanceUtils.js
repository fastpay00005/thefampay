/**
 * Shared balance and Sell Orders ledger derivation utilities.
 * Keeps Home Full Balance, Assets Available INR, and Sell Orders (/token) math 100% consistent.
 */

export function mapOrderBucket(rawStatus) {
  const s = String(rawStatus || 'PENDING').toUpperCase();
  if (s === 'COMPLETED' || s === 'APPROVED' || s === 'SUCCESS' || s === 'SETTLED') return 'Success';
  if (s === 'SUBMITTED' || s === 'PROCESSING' || s === 'UNDER_REVIEW') return 'Submitted';
  if (s === 'REJECTED' || s === 'CANCELLED' || s === 'EXPIRED' || s === 'TIMEOUT' || s === 'FAILED') return 'Timeout';
  return 'Pending';
}

export function buildSellOrderItems({ sellRequests = [], transactions = [] } = {}) {
  const byRef = new Map();

  for (const req of sellRequests) {
    if (!req) continue;
    const key = String(req.id || '');
    byRef.set(key, {
      id: key,
      code: key,
      amount: Number(req.inrAmount ?? req.amount ?? 0),
      status: String(req.status || 'PENDING').toUpperCase(),
      bucket: mapOrderBucket(req.status),
      createdAt: req.createdAt || new Date().toISOString(),
      payoutUtr: req.payoutUtr || '',
      payoutLabel: req.payoutDetails?.upiId || req.payoutDetails?.accountNumber || '',
      adminNotes: req.adminNotes || '',
      isHold: false,
      tag: 'Sell',
    });
  }

  for (const tx of transactions) {
    if (!tx) continue;
    const txType = String(tx.type || '').toUpperCase();
    if (!['SELL', 'TOKEN_SELL', 'WITHDRAWAL'].includes(txType)) continue;
    const refKey = String(tx.refNumber || tx.id || '');
    if (byRef.has(refKey)) continue;

    const isHold = String(tx.method || '').toUpperCase() === 'HOLD';
    const rawCode = refKey || String(tx.id || '');
    const displayCode = rawCode.replace(/^HOLD-/i, 'ORD-');
    byRef.set(refKey || String(tx.id), {
      id: String(tx.id || refKey),
      code: displayCode,
      amount: Number(tx.amountInr ?? tx.amount ?? 0),
      status: String(tx.status || 'PENDING').toUpperCase(),
      bucket: mapOrderBucket(tx.status),
      createdAt: tx.createdAt || new Date().toISOString(),
      payoutUtr: '',
      payoutLabel: tx.channelLabel || '',
      adminNotes: tx.adminNotes || '',
      isHold,
      tag: txType === 'DEPOSIT' ? 'Deposit' : 'Sell',
    });
  }

  return Array.from(byRef.values()).sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

export function computeWalletBreakdown({ user, portfolio, transactions = [], sellRequests = [] } = {}) {
  const spendableBalance = Math.max(0, Number(user?.inrBalance ?? portfolio?.inrBalance ?? 0));
  const orderItems = buildSellOrderItems({ sellRequests, transactions });

  const activePendingItems = orderItems.filter(
    (item) => item.bucket === 'Pending' || item.bucket === 'Submitted'
  );

  let holdTxTotal = 0;
  let nonHoldPendingTotal = 0;
  let nonHoldCount = 0;
  let holdCount = 0;

  for (const item of activePendingItems) {
    if (item.isHold) {
      holdTxTotal += Number(item.amount || 0);
      holdCount += 1;
    } else {
      nonHoldPendingTotal += Number(item.amount || 0);
      nonHoldCount += 1;
    }
  }

  const manualPendingHold = Math.max(0, Number(user?.pendingBalance || 0));
  const resolvedHoldTotal = Math.max(holdTxTotal, manualPendingHold);
  const inTransactionTotal = Number((nonHoldPendingTotal + resolvedHoldTotal).toFixed(2));
  const pendingOrderCount = nonHoldCount + (resolvedHoldTotal > 0 ? Math.max(holdCount, 1) : 0);
  const fullWalletBalance = Number((spendableBalance + inTransactionTotal).toFixed(2));

  return {
    spendableBalance,
    inTransactionTotal,
    pendingOrderCount,
    fullWalletBalance,
    orderItems,
  };
}

