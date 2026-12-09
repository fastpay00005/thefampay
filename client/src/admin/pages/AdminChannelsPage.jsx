import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { apiService } from '../../services/apiService';
import {
  Building2, QrCode, Coins, Plus, Trash2, Save, Zap, Clock,
  Smartphone, CheckCircle2, Eye, EyeOff, RotateCcw, Sparkles,
  IndianRupee, Layers, ShieldCheck, Sliders
} from 'lucide-react';

export const AdminChannelsPage = () => {
  const { isDark } = useAdminTheme();
  const { showToast } = useApp();

  // Top Collection Mode: 'INR' | 'CRYPTO'
  const [collectionMode, setCollectionMode] = useState('INR');
  // INR Sub-mode: 'UPI' | 'IMPS'
  const [inrSubMode, setInrSubMode] = useState('UPI');

  // Packages & Config State
  const [packages, setPackages] = useState([]);
  const [pkgFilter, setPkgFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [savingPkg, setSavingPkg] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // UPI Package Form
  const [upiId, setUpiId] = useState('');
  const [upiReceiver, setUpiReceiver] = useState('');
  const [upiAmount, setUpiAmount] = useState('');
  const [upiCommission, setUpiCommission] = useState('5');
  const [upiExtraReward, setUpiExtraReward] = useState('');
  const [upiLabel, setUpiLabel] = useState('');
  const [upiBulkCount, setUpiBulkCount] = useState('1');

  // IMPS Bank Package Form
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [holderName, setHolderName] = useState('');
  const [impsAmount, setImpsAmount] = useState('');
  const [impsCommission, setImpsCommission] = useState('5');
  const [impsExtraReward, setImpsExtraReward] = useState('');
  const [impsLabel, setImpsLabel] = useState('');
  const [impsBulkCount, setImpsBulkCount] = useState('1');

  // Crypto Package Form
  const [cryptoChain, setCryptoChain] = useState('TRC20');
  const [walletAddress, setWalletAddress] = useState('');
  const [cryptoAmount, setCryptoAmount] = useState('');
  const [cryptoCommission, setCryptoCommission] = useState('3');
  const [cryptoExtraReward, setCryptoExtraReward] = useState('');
  const [cryptoLabel, setCryptoLabel] = useState('');
  const [cryptoBulkCount, setCryptoBulkCount] = useState('1');

  // Partner Tools & Timers Config
  const [timerMinutes, setTimerMinutes] = useState(15);
  const [reviewTimerMinutes, setReviewTimerMinutes] = useState(10);
  const [minSellLimit, setMinSellLimit] = useState(500);
  const [partnerTools, setPartnerTools] = useState([]);

  const loadData = async () => {
    try {
      const res = await apiService.adminGetDepositPackages();
      if (res?.success) {
        setPackages(res.packages || []);
        if (res.config) {
          setTimerMinutes(Number(res.config.timerMinutes || 15));
          setReviewTimerMinutes(Number(res.config.reviewTimerMinutes || 10));
          setMinSellLimit(Number(res.config.minSellLimit ?? 500));
          setPartnerTools(res.config.partnerTools || []);
        }
      }
    } catch (err) {
      console.warn('Failed to load deposit packages:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const previewQrUrl = upiId.trim()
    ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
        `upi://pay?pa=${upiId.trim()}&pn=${encodeURIComponent(upiReceiver.trim() || 'The FamPay')}&am=${Number(upiAmount || 0) > 0 ? Number(upiAmount).toFixed(2) : ''}&cu=INR`
      )}`
    : '';

  const handlePublishUpi = async (e) => {
    e.preventDefault();
    if (!upiId.trim() || !upiReceiver.trim() || Number(upiAmount) <= 0) {
      showToast('Please enter UPI ID, Receiver Name, and valid Amount', 'error');
      return;
    }
    setSavingPkg(true);
    try {
      const res = await apiService.adminCreateDepositPackage({
        mode: 'UPI',
        label: upiLabel.trim() || `UPI ₹${Number(upiAmount).toLocaleString('en-IN')}`,
        upiId: upiId.trim(),
        receiverName: upiReceiver.trim(),
        amount: Number(upiAmount),
        commissionPercent: Number(upiCommission || 0),
        extraReward: Number(upiExtraReward || 0),
        bulkCount: Number(upiBulkCount || 1),
        isPublished: true
      });
      if (res?.success) {
        showToast(`${upiBulkCount > 1 ? `${upiBulkCount} UPI packages` : 'UPI package'} published to User Panel!`, 'success');
        setUpiAmount('');
        setUpiExtraReward('');
        setUpiLabel('');
        setUpiBulkCount('1');
        loadData();
      } else {
        showToast(res?.message || 'Failed to publish package', 'error');
      }
    } finally {
      setSavingPkg(false);
    }
  };

  const handlePublishImps = async (e) => {
    e.preventDefault();
    if (!bankName.trim() || !accountNumber.trim() || !ifscCode.trim() || !holderName.trim() || Number(impsAmount) <= 0) {
      showToast('Please fill Bank Name, Account Number, IFSC, Holder Name, and Amount', 'error');
      return;
    }
    setSavingPkg(true);
    try {
      const res = await apiService.adminCreateDepositPackage({
        mode: 'IMPS',
        label: impsLabel.trim() || `IMPS ₹${Number(impsAmount).toLocaleString('en-IN')}`,
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        ifscCode: ifscCode.trim().toUpperCase(),
        holderName: holderName.trim(),
        receiverName: holderName.trim(),
        amount: Number(impsAmount),
        commissionPercent: Number(impsCommission || 0),
        extraReward: Number(impsExtraReward || 0),
        bulkCount: Number(impsBulkCount || 1),
        isPublished: true
      });
      if (res?.success) {
        showToast(`${impsBulkCount > 1 ? `${impsBulkCount} IMPS packages` : 'IMPS package'} published to User Panel!`, 'success');
        setImpsAmount('');
        setImpsExtraReward('');
        setImpsLabel('');
        setImpsBulkCount('1');
        loadData();
      } else {
        showToast(res?.message || 'Failed to publish IMPS package', 'error');
      }
    } finally {
      setSavingPkg(false);
    }
  };

  const handlePublishCrypto = async (e) => {
    e.preventDefault();
    if (!walletAddress.trim() || Number(cryptoAmount) <= 0) {
      showToast('Please enter Wallet Address and valid USDT Amount', 'error');
      return;
    }
    setSavingPkg(true);
    try {
      const res = await apiService.adminCreateDepositPackage({
        mode: 'CRYPTO',
        label: cryptoLabel.trim() || `USDT (${cryptoChain}) $${cryptoAmount}`,
        cryptoChain,
        walletAddress: walletAddress.trim(),
        amount: Number(cryptoAmount),
        commissionPercent: Number(cryptoCommission || 0),
        extraReward: Number(cryptoExtraReward || 0),
        bulkCount: Number(cryptoBulkCount || 1),
        isPublished: true
      });
      if (res?.success) {
        showToast('Crypto package published to User Panel!', 'success');
        setCryptoAmount('');
        setCryptoExtraReward('');
        setCryptoLabel('');
        setCryptoBulkCount('1');
        loadData();
      } else {
        showToast(res?.message || 'Failed to publish crypto package', 'error');
      }
    } finally {
      setSavingPkg(false);
    }
  };

  const handleToggleToolPay = (toolId) => {
    setPartnerTools(prev =>
      prev.map(t => (t.id === toolId ? { ...t, allowForPay: !t.allowForPay } : t))
    );
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      const res = await apiService.adminUpdateDepositConfig({
        timerMinutes: Number(timerMinutes),
        reviewTimerMinutes: Number(reviewTimerMinutes),
        minSellLimit: Number(minSellLimit),
        partnerTools
      });
      if (res?.success) {
        showToast('Partner tools, timers & min sell limit saved!', 'success');
        loadData();
      } else {
        showToast(res?.message || 'Failed to save config', 'error');
      }
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTogglePublish = async (pkg) => {
    const res = await apiService.adminUpdateDepositPackage(pkg.id, {
      isPublished: !pkg.isPublished
    });
    if (res?.success) {
      showToast(pkg.isPublished ? 'Package hidden from User Panel' : 'Package published to User Panel!', 'info');
      loadData();
    }
  };

  const handleResetLock = async (pkg) => {
    const res = await apiService.adminUpdateDepositPackage(pkg.id, {
      status: 'AVAILABLE',
      lockedByUserId: null,
      lockedByOrderId: null,
      lockedAt: null,
      expiresAt: null
    });
    if (res?.success) {
      showToast('Order unlocked and returned to Available queue!', 'success');
      loadData();
    }
  };

  const handleDeletePackage = async (id) => {
    if (!window.confirm('Delete this deposit package?')) return;
    const res = await apiService.adminDeleteDepositPackage(id);
    if (res?.success) {
      showToast('Package deleted', 'info');
      loadData();
    }
  };

  const filteredPackages = packages.filter(p => {
    if (pkgFilter === 'ALL') return true;
    if (pkgFilter === 'UPI' || pkgFilter === 'IMPS' || pkgFilter === 'CRYPTO') return p.mode === pkgFilter;
    if (pkgFilter === 'AVAILABLE') return p.status === 'AVAILABLE';
    if (pkgFilter === 'PENDING') return p.status === 'RESERVED' || p.status === 'SUBMITTED';
    if (pkgFilter === 'COMPLETED') return p.status === 'COMPLETED';
    return true;
  });

  const allowedPayCount = partnerTools.filter(t => t.allowForPay).length;

  const cardStyle = isDark
    ? 'bg-[#111C44] border-slate-800 shadow-lg text-white'
    : 'bg-white border-slate-200/90 shadow-xs text-slate-900';

  const inputStyle = `w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold outline-none transition-all ${
    isDark
      ? 'bg-slate-900/70 border-slate-700 text-white placeholder-slate-500 focus:border-blue-500'
      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-500'
  }`;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-black tracking-tight flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md">
              <Layers className="w-5 h-5" />
            </div>
            <span>Collection & Package Control Hub</span>
          </h2>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Publish INR (UPI / IMPS) & USDT orders with commission, optional extra rewards, partner payin tools & manual timers.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500">
            {packages.filter(p => p.isPublished && p.status === 'AVAILABLE').length} Live Orders
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-500">
            {allowedPayCount} Payin Tools Active
          </span>
        </div>
      </div>

      {/* 1. TWO MAIN COLLECTION MODE CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => setCollectionMode('INR')}
          className={`p-5 rounded-2xl border text-left transition-all duration-200 flex items-center justify-between gap-4 active:scale-[0.99] ${
            collectionMode === 'INR'
              ? 'bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white border-transparent shadow-xl shadow-blue-600/20'
              : `${cardStyle} hover:border-blue-500/50`
          }`}
        >
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              collectionMode === 'INR' ? 'bg-white/20 text-white' : 'bg-blue-500/15 text-blue-500'
            }`}>
              <IndianRupee className="w-6 h-6" />
            </div>
            <div>
              <span className={`text-[10px] font-black uppercase tracking-wider ${
                collectionMode === 'INR' ? 'text-blue-100' : 'text-blue-500'
              }`}>
                Domestic Rail
              </span>
              <h3 className="text-base font-black tracking-tight mt-0.5">Start Collection with INR</h3>
              <p className={`text-xs mt-0.5 ${collectionMode === 'INR' ? 'text-white/80' : 'text-slate-400'}`}>
                Make Package with UPI (Auto QR) or IMPS Bank Transfer
              </p>
            </div>
          </div>
          <CheckCircle2 className={`w-6 h-6 shrink-0 transition-transform ${
            collectionMode === 'INR' ? 'scale-100 text-white' : 'scale-75 opacity-20'
          }`} />
        </button>

        <button
          type="button"
          onClick={() => setCollectionMode('CRYPTO')}
          className={`p-5 rounded-2xl border text-left transition-all duration-200 flex items-center justify-between gap-4 active:scale-[0.99] ${
            collectionMode === 'CRYPTO'
              ? 'bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 text-white border-transparent shadow-xl shadow-emerald-600/20'
              : `${cardStyle} hover:border-emerald-500/50`
          }`}
        >
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              collectionMode === 'CRYPTO' ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-emerald-500'
            }`}>
              <Coins className="w-6 h-6" />
            </div>
            <div>
              <span className={`text-[10px] font-black uppercase tracking-wider ${
                collectionMode === 'CRYPTO' ? 'text-emerald-100' : 'text-emerald-500'
              }`}>
                Digital Rail
              </span>
              <h3 className="text-base font-black tracking-tight mt-0.5">Start Collection with USDT / Crypto</h3>
              <p className={`text-xs mt-0.5 ${collectionMode === 'CRYPTO' ? 'text-white/80' : 'text-slate-400'}`}>
                Simple TRC20 / BEP20 USDT collection packages
              </p>
            </div>
          </div>
          <CheckCircle2 className={`w-6 h-6 shrink-0 transition-transform ${
            collectionMode === 'CRYPTO' ? 'scale-100 text-white' : 'scale-75 opacity-20'
          }`} />
        </button>
      </div>

      {/* 2. PACKAGE BUILDER + LIVE SETTINGS GRID */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Package Builder Form (7 cols) */}
        <div className={`xl:col-span-7 p-5 sm:p-6 rounded-2xl border ${cardStyle}`}>
          {collectionMode === 'INR' ? (
            <div className="space-y-5">
              {/* Sub-mode Toggle: Make Package with UPI vs Make Package with IMPS */}
              <div className={`p-1.5 rounded-2xl border grid grid-cols-2 gap-1.5 ${
                isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}>
                <button
                  type="button"
                  onClick={() => setInrSubMode('UPI')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all ${
                    inrSubMode === 'UPI'
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>Make Package with UPI</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInrSubMode('IMPS')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all ${
                    inrSubMode === 'IMPS'
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>Make Order with IMPS Transfer</span>
                </button>
              </div>

              {inrSubMode === 'UPI' ? (
                <form onSubmit={handlePublishUpi} className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-8 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">UPI ID *</label>
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="merchant@okicici"
                          className={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Receiver Name *</label>
                        <input
                          type="text"
                          value={upiReceiver}
                          onChange={(e) => setUpiReceiver(e.target.value)}
                          placeholder="e.g. Rahul Enterprises"
                          className={inputStyle}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                      <div>
                        <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block whitespace-nowrap">Amount (₹) *</label>
                        <input
                          type="number"
                          value={upiAmount}
                          onChange={(e) => setUpiAmount(e.target.value)}
                          placeholder="5000"
                          className={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block whitespace-nowrap">Commission (%)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={upiCommission}
                          onChange={(e) => setUpiCommission(e.target.value)}
                          placeholder="5"
                          className={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block whitespace-nowrap">Extra ₹ (Opt)</label>
                        <input
                          type="number"
                          value={upiExtraReward}
                          onChange={(e) => setUpiExtraReward(e.target.value)}
                          placeholder="e.g. 5"
                          className={inputStyle}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Package Title (Optional)</label>
                        <input
                          type="text"
                          value={upiLabel}
                          onChange={(e) => setUpiLabel(e.target.value)}
                          placeholder="VIP Instant UPI Order"
                          className={inputStyle}
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Qty (1–50)</label>
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={upiBulkCount}
                          onChange={(e) => setUpiBulkCount(e.target.value)}
                          className={inputStyle}
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingPkg}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 hover:opacity-95 transition-all active:scale-[0.98]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{savingPkg ? 'Publishing...' : 'Publish UPI Package to User Panel'}</span>
                    </button>
                  </div>

                  {/* Live Auto-Generated QR Preview */}
                  <div className={`md:col-span-4 rounded-2xl border p-4 flex flex-col items-center justify-center text-center ${
                    isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-500 mb-2 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Auto-Generated QR
                    </span>
                    {previewQrUrl ? (
                      <div className="bg-white p-2.5 rounded-xl shadow-sm border border-slate-200">
                        <img src={previewQrUrl} alt="Auto UPI QR" className="w-32 h-32 object-contain" />
                      </div>
                    ) : (
                      <div className="w-32 h-32 rounded-xl border-2 border-dashed border-slate-400/30 flex flex-col items-center justify-center text-slate-400 text-[11px] p-2">
                        <QrCode className="w-8 h-8 mb-1 opacity-40" />
                        <span>Enter UPI ID & Amount</span>
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 mt-2 leading-tight">
                      Both UPI ID & locked-amount QR will show to user.
                    </p>
                  </div>
                </form>
              ) : (
                <form onSubmit={handlePublishImps} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Bank Name *</label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="HDFC Bank / SBI"
                        className={inputStyle}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Holder / Receiver Name *</label>
                      <input
                        type="text"
                        value={holderName}
                        onChange={(e) => setHolderName(e.target.value)}
                        placeholder="Account Holder Name"
                        className={inputStyle}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Account Number *</label>
                      <input
                        type="text"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        placeholder="50200088991122"
                        className={inputStyle}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">IFSC Code *</label>
                      <input
                        type="text"
                        value={ifscCode}
                        onChange={(e) => setIfscCode(e.target.value)}
                        placeholder="HDFC0001234"
                        className={inputStyle}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Amount (₹) *</label>
                      <input
                        type="number"
                        value={impsAmount}
                        onChange={(e) => setImpsAmount(e.target.value)}
                        placeholder="10000"
                        className={inputStyle}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Commission (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={impsCommission}
                        onChange={(e) => setImpsCommission(e.target.value)}
                        placeholder="5"
                        className={inputStyle}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Extra Reward ₹ (Opt)</label>
                      <input
                        type="number"
                        value={impsExtraReward}
                        onChange={(e) => setImpsExtraReward(e.target.value)}
                        placeholder="5"
                        className={inputStyle}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Qty (1–50)</label>
                      <input
                        type="number"
                        min="1"
                        max="50"
                        value={impsBulkCount}
                        onChange={(e) => setImpsBulkCount(e.target.value)}
                        className={inputStyle}
                      />
                    </div>
                  </div>

                  <input
                    type="text"
                    value={impsLabel}
                    onChange={(e) => setImpsLabel(e.target.value)}
                    placeholder="Order Label (Optional, e.g. IMPS Fast Transfer)"
                    className={inputStyle}
                  />

                  <button
                    type="submit"
                    disabled={savingPkg}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 hover:opacity-95 transition-all active:scale-[0.98]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{savingPkg ? 'Publishing...' : 'Publish IMPS Bank Order to User Panel'}</span>
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handlePublishCrypto} className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black flex items-center gap-2">
                  <Coins className="w-4 h-4 text-emerald-500" />
                  <span>Make USDT / Crypto Collection Package</span>
                </h3>
                <div className="flex gap-1.5">
                  {['TRC20', 'BEP20'].map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCryptoChain(c)}
                      className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                        cryptoChain === c
                          ? 'bg-emerald-600 text-white'
                          : isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">USDT {cryptoChain} Wallet Address *</label>
                <input
                  type="text"
                  value={walletAddress}
                  onChange={(e) => setWalletAddress(e.target.value)}
                  placeholder={cryptoChain === 'TRC20' ? 'TR7NHqje...' : '0x55d398...'}
                  className={inputStyle}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Amount (USDT) *</label>
                  <input
                    type="number"
                    value={cryptoAmount}
                    onChange={(e) => setCryptoAmount(e.target.value)}
                    placeholder="100"
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Commission (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={cryptoCommission}
                    onChange={(e) => setCryptoCommission(e.target.value)}
                    placeholder="3"
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Extra Reward (Opt)</label>
                  <input
                    type="number"
                    value={cryptoExtraReward}
                    onChange={(e) => setCryptoExtraReward(e.target.value)}
                    placeholder="0"
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Qty</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={cryptoBulkCount}
                    onChange={(e) => setCryptoBulkCount(e.target.value)}
                    className={inputStyle}
                  />
                </div>
              </div>

              <input
                type="text"
                value={cryptoLabel}
                onChange={(e) => setCryptoLabel(e.target.value)}
                placeholder="Crypto Package Title (Optional)"
                className={inputStyle}
              />

              <button
                type="submit"
                disabled={savingPkg}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 hover:opacity-95 transition-all active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" />
                <span>{savingPkg ? 'Publishing...' : 'Publish USDT Crypto Package'}</span>
              </button>
            </form>
          )}
        </div>

        {/* Right: Partner Tools ("Allow for Pay") + Timers + Min Sell Limit (5 cols) */}
        <div className={`xl:col-span-5 p-5 sm:p-6 rounded-2xl border space-y-5 ${cardStyle}`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-500" />
                <span>Partner Tools & Manual Timers</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Enable "Allow for Pay" on tools users can pay with. Others stay Payout-only.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={savingConfig}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 shadow-md whitespace-nowrap shrink-0 transition-all active:scale-95"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingConfig ? 'Saving...' : 'Save Rules'}</span>
            </button>
          </div>

          {/* Timers & Min Sell Limit */}
          <div className={`p-3.5 rounded-2xl border space-y-3 ${
            isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold text-slate-400 uppercase flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-500" /> Order Payment Timer
                </span>
                <span className="text-xs font-black text-amber-500">{timerMinutes} mins</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[5, 10, 15, 20].map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTimerMinutes(m)}
                    className={`py-1.5 rounded-lg text-xs font-black transition-all ${
                      timerMinutes === m
                        ? 'bg-amber-500 text-white shadow-xs'
                        : isDark ? 'bg-slate-800 text-slate-300' : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">Under Review Timer (m)</label>
                <select
                  value={reviewTimerMinutes}
                  onChange={(e) => setReviewTimerMinutes(Number(e.target.value))}
                  className={inputStyle}
                >
                  {[5, 10, 15, 20, 30].map(m => (
                    <option key={m} value={m}>{m} Minutes</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">Min Sell Limit (₹)</label>
                <input
                  type="number"
                  value={minSellLimit}
                  onChange={(e) => setMinSellLimit(Number(e.target.value))}
                  className={inputStyle}
                />
              </div>
            </div>
          </div>

          {/* 10 Partner Tools Toggle Grid */}
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase mb-2 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-blue-500" />
              <span>Partner UPI Tools — Allow for Pay ({allowedPayCount}/{partnerTools.length})</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {partnerTools.map(tool => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => handleToggleToolPay(tool.id)}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-all active:scale-95 ${
                    tool.allowForPay
                      ? isDark
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-white'
                        : 'bg-emerald-50 border-emerald-300 text-slate-900'
                      : isDark
                      ? 'bg-slate-900/50 border-slate-800 text-slate-400'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-6 h-6 rounded-lg text-[10px] font-black text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: tool.accent || '#3b82f6' }}
                    >
                      {tool.shortCode}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{tool.name}</p>
                      <p className="text-[9px] opacity-75">{tool.allowForPay ? 'Allow for Pay' : 'Payout Only'}</p>
                    </div>
                  </div>
                  <div className={`w-8 h-4 rounded-full p-0.5 transition-colors shrink-0 ${
                    tool.allowForPay ? 'bg-emerald-500' : 'bg-slate-500/40'
                  }`}>
                    <div className={`w-3 h-3 rounded-full bg-white transition-transform ${
                      tool.allowForPay ? 'translate-x-4' : 'translate-x-0'
                    }`} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. PUBLISHED PACKAGES INVENTORY */}
      <div className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardStyle}`}>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
          <div>
            <h3 className="text-base font-black tracking-tight flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              <span>Listed Collection Orders ({packages.length})</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Only "Published" & "Available" orders appear on User Panel. Unlisted/empty means nothing shows to users.
            </p>
          </div>

          <div className={`p-1 rounded-xl border flex items-center sm:flex-wrap gap-1 text-[11px] font-bold overflow-x-auto no-scrollbar max-w-full shrink-0 ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
          }`}>
            {['ALL', 'UPI', 'IMPS', 'CRYPTO', 'AVAILABLE', 'PENDING', 'COMPLETED'].map(f => (
              <button
                key={f}
                type="button"
                onClick={() => setPkgFilter(f)}
                className={`px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 transition-all ${
                  pkgFilter === f ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading collection orders...</div>
        ) : filteredPackages.length === 0 ? (
          <div className="p-10 text-center rounded-2xl border border-dashed border-slate-500/30 text-xs text-slate-400">
            No orders match "{pkgFilter}". Create a UPI, IMPS, or USDT package above to list it on the User Panel.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredPackages.map(pkg => (
              <div
                key={pkg.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all ${
                  isDark ? 'bg-slate-900/60 border-slate-800 hover:border-slate-700' : 'bg-slate-50/70 border-slate-200 hover:border-blue-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                        pkg.mode === 'UPI'
                          ? 'bg-blue-500/15 text-blue-500'
                          : pkg.mode === 'IMPS'
                          ? 'bg-indigo-500/15 text-indigo-400'
                          : 'bg-emerald-500/15 text-emerald-500'
                      }`}>
                        {pkg.mode}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                        pkg.status === 'AVAILABLE'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : pkg.status === 'RESERVED' || pkg.status === 'SUBMITTED'
                          ? 'bg-amber-500/15 text-amber-500'
                          : 'bg-slate-500/20 text-slate-400'
                      }`}>
                        {pkg.status}
                      </span>
                    </div>
                    <h4 className="text-lg font-black mt-1.5">
                      {pkg.mode === 'CRYPTO' ? `$${pkg.amount} USDT` : `₹${Number(pkg.amount).toLocaleString('en-IN')}`}
                    </h4>
                    <p className="text-[11px] font-semibold text-emerald-500">
                      +{pkg.commissionPercent}% Comm{pkg.extraReward > 0 ? ` + ₹${pkg.extraReward} Extra Reward` : ''}
                    </p>
                  </div>

                  {pkg.mode === 'UPI' && pkg.qrUrl && (
                    <img src={pkg.qrUrl} alt="QR" className="w-12 h-12 rounded-lg bg-white p-1 border border-slate-200 shrink-0" />
                  )}
                </div>

                <div className="text-[11px] space-y-0.5 text-slate-400 border-t border-slate-500/15 pt-2">
                  {pkg.mode === 'UPI' && (
                    <>
                      <p className="truncate"><strong className="text-slate-300">UPI:</strong> {pkg.upiId}</p>
                      <p className="truncate"><strong className="text-slate-300">Name:</strong> {pkg.receiverName}</p>
                    </>
                  )}
                  {pkg.mode === 'IMPS' && (
                    <>
                      <p className="truncate"><strong className="text-slate-300">Bank:</strong> {pkg.bankName}</p>
                      <p className="font-mono truncate"><strong className="text-slate-300">A/C:</strong> {pkg.accountNumber} ({pkg.ifscCode})</p>
                    </>
                  )}
                  {pkg.mode === 'CRYPTO' && (
                    <p className="font-mono truncate"><strong className="text-slate-300">{pkg.cryptoChain}:</strong> {pkg.walletAddress}</p>
                  )}
                  {pkg.lockedByOrderId && (
                    <p className="text-amber-500 font-bold">Locked Order #{pkg.lockedByOrderId}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(pkg)}
                    className={`flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all active:scale-95 ${
                      pkg.isPublished
                        ? 'bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25'
                        : 'bg-slate-500/15 text-slate-400 hover:bg-slate-500/25'
                    }`}
                  >
                    {pkg.isPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{pkg.isPublished ? 'Published' : 'Hidden'}</span>
                  </button>

                  {pkg.status !== 'AVAILABLE' && (
                    <button
                      type="button"
                      onClick={() => handleResetLock(pkg)}
                      className="p-1.5 rounded-xl bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 transition-all active:scale-95"
                      title="Unlock & return to Available"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeletePackage(pkg.id)}
                    className="p-1.5 rounded-xl bg-rose-500/15 text-rose-500 hover:bg-rose-500 hover:text-white transition-all active:scale-95"
                    title="Delete package"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
