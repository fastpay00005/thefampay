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

export function isSuccessfulStatus(rawStatus) {
  const s = String(rawStatus || '').toUpperCase();
  return s === 'COMPLETED' || s === 'SUCCESS' || s === 'APPROVED' || s === 'SETTLED';
}

export function parseDepositBreakdown(tx) {
  const totalAmount = Number(tx?.amountInr ?? tx?.amount ?? 0) || 0;
  const notes = String(tx?.adminNotes || '');
  const pkgMatch = notes.match(/Package:\s*₹([\d.,]+)\s*\+\s*([\d.]+)%\s*\(₹([\d.,]+)\)(?:\s*\+\s*₹([\d.,]+)\s*Extra\s*Reward)?/i);

  if (pkgMatch) {
    const baseAmount = Number(pkgMatch[1].replace(/,/g, '')) || 0;
    const commissionAmount = Number(pkgMatch[3].replace(/,/g, '')) || 0;
    const extraReward = Number((pkgMatch[4] || '0').replace(/,/g, '')) || 0;
    const rewardAmount = Number((commissionAmount + extraReward).toFixed(2));
    return {
      baseAmount,
      commissionAmount,
      extraReward,
      rewardAmount,
      totalAmount: totalAmount || Number((baseAmount + rewardAmount).toFixed(2)),
    };
  }

  if (tx?.baseAmount !== undefined && Number(tx.baseAmount) > 0) {
    const baseAmount = Number(tx.baseAmount);
    const rewardAmount = Number(tx.rewardAmount ?? Math.max(0, totalAmount - baseAmount));
    const extraReward = Number(tx.extraReward || 0);
    const commissionAmount = Number(
      (tx.commissionAmount !== undefined ? tx.commissionAmount : Math.max(0, rewardAmount - extraReward)).toFixed(2)
    );
    return {
      baseAmount,
      commissionAmount,
      extraReward: Number(extraReward.toFixed(2)),
      rewardAmount: Number(rewardAmount.toFixed(2)),
      totalAmount,
    };
  }

  const pct = Number(tx?.commissionPercent || 0);
  const extraReward = Number(tx?.extraReward || 0);
  if (pct > 0 || extraReward > 0) {
    const withoutExtra = Math.max(0, totalAmount - extraReward);
    const baseAmount = pct > 0 ? Number((withoutExtra / (1 + pct / 100)).toFixed(2)) : withoutExtra;
    const commissionAmount = Number(Math.max(0, withoutExtra - baseAmount).toFixed(2));
    const rewardAmount = Number((commissionAmount + extraReward).toFixed(2));
    return {
      baseAmount,
      commissionAmount,
      extraReward: Number(extraReward.toFixed(2)),
      rewardAmount,
      totalAmount,
    };
  }

  return { baseAmount: totalAmount, commissionAmount: 0, extraReward: 0, rewardAmount: 0, totalAmount };
}

export function computeTotalUserEarnings({ user, portfolio, transactions = [] } = {}) {
  let depositRewards = 0;
  let referralRewards = 0;
  let otherRewards = 0;

  for (const tx of transactions || []) {
    if (!tx || !isSuccessfulStatus(tx.status)) continue;
    const t = String(tx.type || '').toUpperCase();
    const amt = Number(tx.amountInr ?? tx.amount ?? 0) || 0;
    if (t === 'DEPOSIT' || t === 'BUY' || t === 'TOKEN_BUY') {
      depositRewards += parseDepositBreakdown(tx).rewardAmount;
    } else if (t === 'REFERRAL_BONUS') {
      referralRewards += amt;
    } else if (['REWARD', 'SPIN_WIN', 'GIFT', 'TASK_REWARD'].includes(t)) {
      otherRewards += amt;
    }
  }

  const effectiveReferral = Math.max(referralRewards, Number(user?.referralEarnings || 0));
  const computed = Number((depositRewards + effectiveReferral + otherRewards).toFixed(2));
  return Math.max(computed, Number(portfolio?.totalEarnings || 0));
}

