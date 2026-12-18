import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAdminTheme } from '../context/AdminThemeContext';
import { apiService } from '../../services/apiService';
import { PartnerAppIcon } from '../../components/common/PartnerAppIcons';
import {
  Building2, QrCode, Coins, Plus, Trash2, Save, Zap, Clock,
  Smartphone, CheckCircle2, Eye, EyeOff, RotateCcw, Sparkles,
  IndianRupee, Layers, ShieldCheck, Sliders, Edit2, Upload, X, Search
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
  const [pkgSearch, setPkgSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingPkg, setSavingPkg] = useState(false);

  // Edit Package Modal State
  const [editingPkg, setEditingPkg] = useState(null);
  const [editPkgForm, setEditPkgForm] = useState({});
  const [savingEditPkg, setSavingEditPkg] = useState(false);
  const [bulkExtraInput, setBulkExtraInput] = useState('');
  const [applyingBulkExtra, setApplyingBulkExtra] = useState(false);
  const [selectedPkgIds, setSelectedPkgIds] = useState([]);

  const togglePkgSelection = (pkgId) => {
    setSelectedPkgIds(prev => (
      prev.includes(pkgId) ? prev.filter(id => id !== pkgId) : [...prev, pkgId]
    ));
  };

  const selectAllVisiblePackages = () => {
    const visibleIds = filteredPackages.map(p => p.id);
    setSelectedPkgIds(visibleIds);
  };

  const handleBulkApplyExtraReward = async () => {
    const val = Number(bulkExtraInput);
    if (bulkExtraInput === '' || isNaN(val) || val < 0) {
      showToast('Enter a valid Extra Reward amount (0 or more)', 'error');
      return;
    }
    setApplyingBulkExtra(true);
    try {
      const res = await apiService.adminBulkUpdateExtraReward(val, 'ALL', selectedPkgIds);
      if (res?.success) {
        showToast(res.message || `Extra Reward ₹${val} applied!`, 'success');
        setBulkExtraInput('');
        setSelectedPkgIds([]);
        await loadData();
      } else {
        showToast(res?.message || 'Failed to apply extra reward', 'error');
      }
    } finally {
      setApplyingBulkExtra(false);
    }
  };

  const openEditPkgModal = (pkg) => {
    setEditingPkg(pkg);
    setEditPkgForm({
      amount: String(pkg.amount ?? ''),
      commissionPercent: String(pkg.commissionPercent ?? 0),
      extraReward: String(pkg.extraReward ?? 0),
      label: pkg.label || '',
      upiId: pkg.upiId || '',
      receiverName: pkg.receiverName || '',
      bankName: pkg.bankName || '',
      accountNumber: pkg.accountNumber || '',
      ifscCode: pkg.ifscCode || '',
      holderName: pkg.holderName || '',
      cryptoChain: pkg.cryptoChain || 'TRC20',
      walletAddress: pkg.walletAddress || '',
    });
  };

  const handleSaveEditPkg = async (e) => {
    e.preventDefault();
    if (!editingPkg) return;
    const amt = Number(editPkgForm.amount);
    if (!amt || amt <= 0 || !isFinite(amt)) {
      showToast('Please enter a valid amount', 'error');
      return;
    }
    setSavingEditPkg(true);
    try {
      const payload = {
        amount: amt,
        commissionPercent: Number(editPkgForm.commissionPercent || 0),
        extraReward: Number(editPkgForm.extraReward || 0),
        label: String(editPkgForm.label || '').trim(),
      };
      if (editingPkg.mode === 'UPI') {
        payload.upiId = String(editPkgForm.upiId || '').trim();
        payload.receiverName = String(editPkgForm.receiverName || '').trim();
      } else if (editingPkg.mode === 'IMPS') {
        payload.bankName = String(editPkgForm.bankName || '').trim();
        payload.accountNumber = String(editPkgForm.accountNumber || '').trim();
        payload.ifscCode = String(editPkgForm.ifscCode || '').trim().toUpperCase();
        payload.holderName = String(editPkgForm.holderName || '').trim();
      } else if (editingPkg.mode === 'CRYPTO') {
        payload.cryptoChain = String(editPkgForm.cryptoChain || 'TRC20').toUpperCase();
        payload.walletAddress = String(editPkgForm.walletAddress || '').trim();
      }
      const res = await apiService.adminUpdateDepositPackage(editingPkg.id, payload);
      if (res?.success) {
        showToast('Package updated!', 'success');
        setEditingPkg(null);
        loadData();
      } else {
        showToast(res?.message || 'Failed to update package', 'error');
      }
    } catch {
      showToast('Failed to update package', 'error');
    } finally {
      setSavingEditPkg(false);
    }
  };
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

  // Crypto Package Form (isolated per chain: TRC20 vs BEP20)
  const [cryptoChain, setCryptoChain] = useState('TRC20');
  const [cryptoForms, setCryptoForms] = useState({
    TRC20: { walletAddress: '', amount: '100', commission: '3', extraReward: '', label: '', bulkCount: '1' },
    BEP20: { walletAddress: '', amount: '100', commission: '3', extraReward: '', label: '', bulkCount: '1' },
  });
  const [manualCryptoWallets, setManualCryptoWallets] = useState({
    TRC20: { id: null, walletAddress: '', isActive: true },
    BEP20: { id: null, walletAddress: '', isActive: true },
  });
  const [savingManualWallet, setSavingManualWallet] = useState(false);
  const activeCryptoForm = cryptoForms[cryptoChain] || cryptoForms.TRC20;
  const updateCryptoForm = (patch) =>
    setCryptoForms((prev) => ({
      ...prev,
      [cryptoChain]: { ...(prev[cryptoChain] || prev.TRC20), ...patch },
    }));

  // Partner Tools & Timers Config
  const [timerMinutes, setTimerMinutes] = useState(15);
  const [reviewTimerMinutes, setReviewTimerMinutes] = useState(10);
  const [minSellLimit, setMinSellLimit] = useState(500);
  const [minDepositInr, setMinDepositInr] = useState(100);
  const [minDepositUsdt, setMinDepositUsdt] = useState(10);
  const [defaultCommissionPercent, setDefaultCommissionPercent] = useState(5);
  const [partnerTools, setPartnerTools] = useState([]);

  // Add / Edit Partner Provider Modal State
  const [showToolModal, setShowToolModal] = useState(false);
  const [editingToolId, setEditingToolId] = useState(null);
  const [toolName, setToolName] = useState('');
  const [toolShortCode, setToolShortCode] = useState('');
  const [toolAccent, setToolAccent] = useState('#0bb6c6');
  const [toolLogoUrl, setToolLogoUrl] = useState('');
  const [toolLogoFile, setToolLogoFile] = useState(null);
  const [toolLogoPreview, setToolLogoPreview] = useState('');
  const [toolPayinRange, setToolPayinRange] = useState('100-50000');
  const [toolPayoutRange, setToolPayoutRange] = useState('100-50000');
  const [toolAccountForm, setToolAccountForm] = useState('UPI'); // 'UPI' | 'UPI_BUSINESS' | 'BANK'
  const [toolTutorialUrl, setToolTutorialUrl] = useState('');
  const [toolDownloadUrl, setToolDownloadUrl] = useState('');
  const [toolAllowPay, setToolAllowPay] = useState(true);
  const [toolAllowPayout, setToolAllowPayout] = useState(true);
  const [savingTool, setSavingTool] = useState(false);

  const openAddToolModal = () => {
    setEditingToolId(null);
    setToolName('');
    setToolShortCode('');
    setToolAccent('#0bb6c6');
    setToolLogoUrl('');
    setToolLogoFile(null);
    setToolLogoPreview('');
    setToolPayinRange('100-50000');
    setToolPayoutRange('100-50000');
    setToolAccountForm('UPI');
    setToolTutorialUrl('');
    setToolDownloadUrl('');
    setToolAllowPay(true);
    setToolAllowPayout(true);
    setShowToolModal(true);
  };

  const openEditToolModal = (tool) => {
    setEditingToolId(tool.id);
    setToolName(tool.name || '');
    setToolShortCode(tool.shortCode || '');
    setToolAccent(tool.accent || '#0bb6c6');
    setToolLogoUrl(tool.logoUrl || '');
    setToolLogoFile(null);
    setToolLogoPreview(tool.logoUrl || '');
    setToolPayinRange(tool.payinRange || '100-50000');
    setToolPayoutRange(tool.payoutRange || '100-50000');
    setToolAccountForm(tool.accountForm || 'UPI');
    setToolTutorialUrl(tool.tutorialUrl || '');
    setToolDownloadUrl(tool.downloadUrl || '');
    setToolAllowPay(tool.allowForPay !== false);
    setToolAllowPayout(tool.allowForPayout !== false);
    setShowToolModal(true);
  };

  const handleToolLogoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setToolLogoFile(file);
      setToolLogoPreview(URL.createObjectURL(file));
    }
  };

  const handleSaveToolModal = async (e) => {
    e.preventDefault();
    if (!toolName.trim()) {
      showToast('Provider name is required', 'error');
      return;
    }
    setSavingTool(true);
    try {
      const fd = new FormData();
      fd.append('name', toolName.trim());
      fd.append('shortCode', (toolShortCode.trim() || toolName.trim().slice(0, 2)).toUpperCase());
      fd.append('accent', toolAccent.trim() || '#0bb6c6');
      fd.append('logoUrl', toolLogoUrl.trim());
      fd.append('payinRange', toolPayinRange.trim());
      fd.append('payoutRange', toolPayoutRange.trim());
      fd.append('accountForm', toolAccountForm);
      fd.append('tutorialUrl', toolTutorialUrl.trim());
      fd.append('downloadUrl', toolDownloadUrl.trim());
      fd.append('allowForPay', String(toolAllowPay));
      fd.append('allowForPayout', String(toolAllowPayout));
      if (toolLogoFile) {
        fd.append('logo', toolLogoFile);
      }

      const res = editingToolId
        ? await apiService.adminUpdatePartnerTool(editingToolId, fd)
        : await apiService.adminAddPartnerTool(fd);

      if (res?.success) {
        showToast(res.message || 'Provider saved!', 'success');
        setShowToolModal(false);
        loadData();
      } else {
        showToast(res?.message || 'Failed to save provider', 'error');
      }
    } finally {
      setSavingTool(false);
    }
  };

  const handleDeleteTool = async (tool) => {
    if (!window.confirm(`Remove "${tool.name}" from partner tools?`)) return;
    const res = await apiService.adminDeletePartnerTool(tool.id);
    if (res?.success) {
      showToast(`${tool.name} removed!`, 'info');
      loadData();
    } else {
      showToast(res?.message || 'Could not remove provider', 'error');
    }
  };

  const loadData = async () => {
    try {
      const [pkgRes, chRes] = await Promise.allSettled([
        apiService.adminGetDepositPackages(),
        apiService.adminGetChannels(),
      ]);

      if (pkgRes.status === 'fulfilled' && pkgRes.value?.success) {
        const res = pkgRes.value;
        setPackages(res.packages || []);
        if (res.config) {
          setTimerMinutes(Number(res.config.timerMinutes || 15));
          setReviewTimerMinutes(Number(res.config.reviewTimerMinutes || 10));
          setMinSellLimit(Number(res.config.minSellLimit ?? 500));
          setMinDepositInr(Number(res.config.minDepositInr ?? 100));
          setMinDepositUsdt(Number(res.config.minDepositUsdt ?? 10));
          const defComm = Number(res.config.defaultCommissionPercent ?? 5);
          setDefaultCommissionPercent(defComm);
          setUpiCommission(String(defComm));
          setImpsCommission(String(defComm));
          setPartnerTools(res.config.partnerTools || []);
        }
      }

      if (chRes.status === 'fulfilled' && chRes.value?.success) {
        const channels = chRes.value.channels || [];
        const trc = channels.find((c) => c.type === 'CRYPTO' && String(c.cryptoChain || '').toUpperCase() === 'TRC20');
        const bep = channels.find((c) => c.type === 'CRYPTO' && String(c.cryptoChain || '').toUpperCase() === 'BEP20');
        setManualCryptoWallets({
          TRC20: { id: trc?.id || null, walletAddress: trc?.walletAddress || '', isActive: trc ? trc.isActive !== false : true },
          BEP20: { id: bep?.id || null, walletAddress: bep?.walletAddress || '', isActive: bep ? bep.isActive !== false : true },
        });
      }
    } catch (err) {
      console.warn('Failed to load deposit packages:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveManualCryptoWallet = async (chain) => {
    const entry = manualCryptoWallets[chain] || { id: null, walletAddress: '', isActive: true };
    const cleanAddr = String(entry.walletAddress || '').trim();
    if (!cleanAddr) {
      showToast(`Please enter a ${chain} wallet address`, 'error');
      return;
    }
    setSavingManualWallet(true);
    try {
      const payload = {
        type: 'CRYPTO',
        cryptoChain: chain,
        label: `USDT (${chain})`,
        walletAddress: cleanAddr,
        isActive: entry.isActive !== false,
      };
      const res = entry.id
        ? await apiService.adminUpdateChannel(entry.id, payload)
        : await apiService.adminAddChannel(payload);
      if (res?.success) {
        showToast(`${chain} manual deposit wallet saved!`, 'success');
        await loadData();
      } else {
        showToast(res?.message || `Failed to save ${chain} wallet`, 'error');
      }
    } catch {
      showToast(`Failed to save ${chain} wallet`, 'error');
    } finally {
      setSavingManualWallet(false);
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
    const cur = cryptoForms[cryptoChain] || cryptoForms.TRC20;
    const cleanAddr = String(cur.walletAddress || '').trim();
    if (!cleanAddr) {
      showToast(`Please enter ${cryptoChain} Wallet Address`, 'error');
      return;
    }
    const cleanAmt = Number(cur.amount);
    if (!cleanAmt || cleanAmt <= 0 || !isFinite(cleanAmt)) {
      showToast('Please enter a valid USDT Amount (e.g. 100)', 'error');
      return;
    }
    setSavingPkg(true);
    try {
      const res = await apiService.adminCreateDepositPackage({
        mode: 'CRYPTO',
        label: cur.label.trim() || `USDT (${cryptoChain}) $${cleanAmt}`,
        cryptoChain,
        walletAddress: cleanAddr,
        amount: cleanAmt,
        commissionPercent: Number(cur.commission || 0),
        extraReward: Number(cur.extraReward || 0),
        bulkCount: Number(cur.bulkCount || 1),
        isPublished: true
      });
      if (res?.success) {
        showToast(`${cryptoChain} package published to User Panel!`, 'success');
        updateCryptoForm({ extraReward: '', label: '', bulkCount: '1' });
        setPkgFilter(cryptoChain);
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
        minDepositInr: Number(minDepositInr),
        minDepositUsdt: Number(minDepositUsdt),
        defaultCommissionPercent: Number(defaultCommissionPercent),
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

  const pkgQuery = pkgSearch.trim().toLowerCase();
  const filteredPackages = packages.filter(p => {
    const matchesTab = (() => {
      if (pkgFilter === 'ALL') return true;
      if (pkgFilter === 'UPI' || pkgFilter === 'IMPS' || pkgFilter === 'CRYPTO') return p.mode === pkgFilter;
      if (pkgFilter === 'TRC20' || pkgFilter === 'BEP20') {
        return p.mode === 'CRYPTO' && String(p.cryptoChain || 'TRC20').toUpperCase() === pkgFilter;
      }
      if (pkgFilter === 'AVAILABLE') return p.status === 'AVAILABLE';
      if (pkgFilter === 'PENDING') return p.status === 'RESERVED' || p.status === 'SUBMITTED';
      if (pkgFilter === 'COMPLETED') return p.status === 'COMPLETED';
      return true;
    })();
    if (!matchesTab) return false;
    if (!pkgQuery) return true;
    const haystack = [
      p.amount,
      p.bankName,
      p.accountHolder,
      p.receiverName,
      p.upiId,
      p.accountNumber,
      p.ifsc,
      p.walletAddress,
      p.label,
      p.mode,
    ].map(v => String(v || '').toLowerCase()).join(' ');
    return haystack.includes(pkgQuery);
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
    <div className="space-y-5 sm:space-y-6 min-w-0 max-w-full overflow-x-hidden animate-fade-up">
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
          onClick={() => {
            setCollectionMode('INR');
            setPkgFilter(inrSubMode);
          }}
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
          onClick={() => {
            setCollectionMode('CRYPTO');
            setPkgFilter(cryptoChain);
          }}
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
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 min-w-0">
        {/* Left: Package Builder Form (7 cols) */}
        <div className={`xl:col-span-7 min-w-0 p-4 sm:p-6 rounded-2xl border ${cardStyle}`}>
          {collectionMode === 'INR' ? (
            <div className="space-y-5">
              {/* Sub-mode Toggle: Make Package with UPI vs Make Package with IMPS */}
              <div className={`p-1.5 rounded-2xl border grid grid-cols-2 gap-1.5 ${
                isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}>
                <button
                  type="button"
                  onClick={() => {
                    setInrSubMode('UPI');
                    setPkgFilter('UPI');
                  }}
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
                  onClick={() => {
                    setInrSubMode('IMPS');
                    setPkgFilter('IMPS');
                  }}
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
                        <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block whitespace-nowrap">Extra Reward (₹)</label>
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black flex items-center gap-2">
                  <Coins className="w-4 h-4 text-emerald-500" />
                  <span>Make USDT / Crypto Collection Package</span>
                </h3>
                <div className="flex gap-1.5">
                  {['TRC20', 'BEP20'].map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCryptoChain(c);
                        setPkgFilter(c);
                      }}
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
                  value={activeCryptoForm.walletAddress}
                  onChange={(e) => updateCryptoForm({ walletAddress: e.target.value })}
                  placeholder={cryptoChain === 'TRC20' ? 'TR7NHqje...' : '0x55d398...'}
                  className={inputStyle}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Amount (USDT) *</label>
                  <input
                    type="number"
                    value={activeCryptoForm.amount}
                    onChange={(e) => updateCryptoForm({ amount: e.target.value })}
                    placeholder="100"
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Commission (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={activeCryptoForm.commission}
                    onChange={(e) => updateCryptoForm({ commission: e.target.value })}
                    placeholder="3"
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase mb-1 block">Extra Reward (Opt)</label>
                  <input
                    type="number"
                    value={activeCryptoForm.extraReward}
                    onChange={(e) => updateCryptoForm({ extraReward: e.target.value })}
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
                    value={activeCryptoForm.bulkCount}
                    onChange={(e) => updateCryptoForm({ bulkCount: e.target.value })}
                    className={inputStyle}
                  />
                </div>
              </div>

              <input
                type="text"
                value={activeCryptoForm.label}
                onChange={(e) => updateCryptoForm({ label: e.target.value })}
                placeholder={`${cryptoChain} Package Title (Optional)`}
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

              {/* Direct Manual USDT Wallet (Works without any Package) */}
              <div className={`mt-4 pt-4 border-t space-y-2.5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-black flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Direct Manual {cryptoChain} Wallet (No Package Needed)</span>
                    </h4>
                    <p className="text-[10px] text-slate-400">
                      Used when users choose Manual Deposit on {cryptoChain} without selecting a package.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setManualCryptoWallets((prev) => ({
                        ...prev,
                        [cryptoChain]: { ...prev[cryptoChain], isActive: !prev[cryptoChain]?.isActive },
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black border ${
                      manualCryptoWallets[cryptoChain]?.isActive !== false
                        ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                        : 'bg-slate-500/15 text-slate-400 border-slate-500/30'
                    }`}
                  >
                    {manualCryptoWallets[cryptoChain]?.isActive !== false ? 'Active' : 'Paused'}
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={manualCryptoWallets[cryptoChain]?.walletAddress || ''}
                    onChange={(e) =>
                      setManualCryptoWallets((prev) => ({
                        ...prev,
                        [cryptoChain]: { ...prev[cryptoChain], walletAddress: e.target.value },
                      }))
                    }
                    placeholder={`Enter ${cryptoChain} wallet address...`}
                    className={inputStyle}
                  />
                  <button
                    type="button"
                    disabled={savingManualWallet}
                    onClick={() => handleSaveManualCryptoWallet(cryptoChain)}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:opacity-95 text-white text-xs font-black shrink-0 flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingManualWallet ? 'Saving...' : `Save ${cryptoChain}`}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Right: Partner Tools ("Allow for Pay") + Timers + Min Sell Limit (5 cols) */}
        <div className={`xl:col-span-5 min-w-0 p-4 sm:p-6 rounded-2xl border space-y-5 ${cardStyle}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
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

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">Review Timer</label>
                <select
                  value={reviewTimerMinutes}
                  onChange={(e) => setReviewTimerMinutes(Number(e.target.value))}
                  className={inputStyle}
                >
                  {[5, 10, 15, 20, 30].map(m => (
                    <option key={m} value={m}>{m} Min</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">Default Comm (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={defaultCommissionPercent}
                  onChange={(e) => setDefaultCommissionPercent(Number(e.target.value))}
                  className={inputStyle}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">Min Sell (₹)</label>
                <input
                  type="number"
                  value={minSellLimit}
                  onChange={(e) => setMinSellLimit(Number(e.target.value))}
                  className={inputStyle}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">Min Deposit (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={minDepositInr}
                  onChange={(e) => setMinDepositInr(Number(e.target.value))}
                  className={inputStyle}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">Min Deposit (USDT)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={minDepositUsdt}
                  onChange={(e) => setMinDepositUsdt(Number(e.target.value))}
                  className={inputStyle}
                />
              </div>
            </div>
          </div>

          {/* Partner Tools List + Add/Edit/Delete/PNG */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <p className="text-[11px] font-bold text-slate-400 uppercase flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-blue-500" />
                <span>Partner Tools ({allowedPayCount}/{partnerTools.length} Payin)</span>
              </p>
              <button
                type="button"
                onClick={openAddToolModal}
                className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black flex items-center gap-1 shadow-xs whitespace-nowrap transition-all active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Provider</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {partnerTools.map(tool => (
                <div
                  key={tool.id}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                    tool.allowForPay
                      ? isDark
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-white'
                        : 'bg-emerald-50 border-emerald-300 text-slate-900'
                      : isDark
                      ? 'bg-slate-900/50 border-slate-800 text-slate-400'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleToolPay(tool.id)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <PartnerAppIcon
                      id={tool.id}
                      name={tool.name}
                      logoUrl={tool.logoUrl}
                      shortCode={tool.shortCode}
                      accent={tool.accent}
                      accountType={tool.accountForm || 'UPI'}
                      className="w-7 h-7"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{tool.name}</p>
                      <p className="text-[9px] opacity-75 truncate">
                        {tool.allowForPay ? 'Payin ON' : 'Payout'} • {tool.accountForm === 'UPI_BUSINESS' ? 'Business' : tool.accountForm || 'UPI'}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleToolPay(tool.id)}
                      className={`w-7 h-4 rounded-full p-0.5 transition-colors ${
                        tool.allowForPay ? 'bg-emerald-500' : 'bg-slate-500/40'
                      }`}
                      title="Toggle Allow for Pay"
                    >
                      <div className={`w-3 h-3 rounded-full bg-white transition-transform ${
                        tool.allowForPay ? 'translate-x-3' : 'translate-x-0'
                      }`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditToolModal(tool)}
                      className="p-1 rounded-lg hover:bg-blue-500/15 text-blue-500"
                      title="Edit Provider / PNG"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTool(tool)}
                      className="p-1 rounded-lg hover:bg-rose-500/15 text-rose-500"
                      title="Remove Provider"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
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
            {['ALL', 'UPI', 'IMPS', 'CRYPTO', 'TRC20', 'BEP20', 'AVAILABLE', 'PENDING', 'COMPLETED'].map(f => (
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

        {/* Search Listed Orders by Amount, Bank Name, Holder Name */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={pkgSearch}
            onChange={(e) => setPkgSearch(e.target.value)}
            placeholder="Search by Amount (e.g. 13000), Bank Name, Holder Name, UPI ID..."
            className={`w-full pl-10 pr-9 py-2.5 rounded-xl border text-xs font-semibold outline-none ${
              isDark ? 'bg-slate-900/70 border-slate-800 text-white placeholder:text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
            }`}
          />
          {pkgSearch && (
            <button
              type="button"
              onClick={() => setPkgSearch('')}
              className="absolute right-3 top-2.5 p-0.5 rounded-md text-slate-400 hover:text-white"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Quick 1-Click Bulk Extra Reward Bar */}
        <div className={`p-3 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 ${
          isDark ? 'bg-slate-900/60 border-amber-500/25' : 'bg-amber-50/70 border-amber-200'
        }`}>
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            <div className="text-[11px]">
              <span className="font-black block">
                {selectedPkgIds.length > 0
                  ? `Extra Reward — ${selectedPkgIds.length} Selected Package(s)`
                  : 'Quick Extra Reward (All Available Orders)'}
              </span>
              <span className="text-slate-400">
                {selectedPkgIds.length > 0
                  ? 'Tick/untick cards below to customize which products get this Extra Reward'
                  : 'Tick specific cards below, or apply to all available packages in one click'}
              </span>
            </div>
          </div>
          <div className="flex items-center flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={selectAllVisiblePackages}
              disabled={filteredPackages.length === 0}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all disabled:opacity-40 ${
                isDark ? 'border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-500/50' : 'border-slate-300 bg-white text-slate-700 hover:border-amber-400'
              }`}
            >
              Select All ({filteredPackages.length})
            </button>
            {selectedPkgIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedPkgIds([])}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                  isDark ? 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white' : 'border-slate-300 bg-white text-slate-500 hover:text-slate-900'
                }`}
              >
                Clear ({selectedPkgIds.length})
              </button>
            )}
            <input
              type="number"
              min="0"
              value={bulkExtraInput}
              onChange={(e) => setBulkExtraInput(e.target.value)}
              placeholder="₹ Extra (e.g. 5)"
              className={`w-28 px-3 py-1.5 rounded-xl border text-xs font-bold outline-none ${
                isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
            <button
              type="button"
              disabled={applyingBulkExtra}
              onClick={handleBulkApplyExtraReward}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-black text-xs font-black whitespace-nowrap active:scale-95 disabled:opacity-50"
            >
              {applyingBulkExtra
                ? 'Applying...'
                : selectedPkgIds.length > 0
                ? `Apply to Selected (${selectedPkgIds.length})`
                : 'Apply to All'}
            </button>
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
            {filteredPackages.map(pkg => {
              const isSelected = selectedPkgIds.includes(pkg.id);
              const extraVal = Number(pkg.extraReward || 0);
              return (
              <div
                key={pkg.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all ${
                  isSelected
                    ? (isDark ? 'bg-amber-500/10 border-amber-500 ring-1 ring-amber-500/40' : 'bg-amber-50 border-amber-500 ring-1 ring-amber-400')
                    : (isDark ? 'bg-slate-900/60 border-slate-800 hover:border-slate-700' : 'bg-slate-50/70 border-slate-200 hover:border-blue-300')
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <label className="inline-flex items-center cursor-pointer mr-0.5" title="Select for bulk Extra Reward">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => togglePkgSelection(pkg.id)}
                          className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                        />
                      </label>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                        pkg.mode === 'UPI'
                          ? 'bg-blue-500/15 text-blue-500'
                          : pkg.mode === 'IMPS'
                          ? 'bg-indigo-500/15 text-indigo-400'
                          : 'bg-emerald-500/15 text-emerald-500'
                      }`}>
                        {pkg.mode === 'CRYPTO' ? `USDT ${pkg.cryptoChain || 'TRC20'}` : pkg.mode}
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
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                        extraVal > 0
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : (isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-600')
                      }`}>
                        {extraVal > 0 ? `+₹${extraVal} Extra` : '₹0 Extra'}
                      </span>
                    </div>
                    <h4 className="text-lg font-black mt-1.5">
                      {pkg.mode === 'CRYPTO' ? `$${pkg.amount} USDT` : `₹${Number(pkg.amount).toLocaleString('en-IN')}`}
                    </h4>
                    <p className="text-[11px] font-semibold text-emerald-500">
                      +{pkg.commissionPercent}% Comm{extraVal > 0 ? ` + ₹${extraVal} Extra Reward` : ''}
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
                    <div className="mt-1 p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 space-y-0.5">
                      <p className="font-black">Locked Order #{pkg.lockedByOrderId}</p>
                      {(pkg.lockedByUserName || pkg.lockedByUserId) && (
                        <p className="text-[10px]">
                          Picked by: <strong>{pkg.lockedByUserName || pkg.lockedByUserId}</strong> ({pkg.lockedByUserUid || pkg.lockedByUserId})
                        </p>
                      )}
                      {pkg.lockedByTool && (
                        <p className="text-[10px]">Tool: <strong>{pkg.lockedByTool}</strong></p>
                      )}
                    </div>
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
                    <span>{pkg.isPublished ? 'Enabled' : 'Disabled'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditPkgModal(pkg)}
                    className="py-1.5 px-2.5 rounded-xl bg-blue-500/15 text-blue-500 hover:bg-blue-500/25 text-[11px] font-bold flex items-center gap-1 transition-all active:scale-95"
                    title="Edit package"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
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
              );
            })}
          </div>
        )}
      </div>

      {/* ADD / EDIT PARTNER PROVIDER MODAL (Matching Client Spec + PNG Upload) */}
      {showToolModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in" onClick={() => setShowToolModal(false)}>
          <div
            className={`w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border p-5 sm:p-6 space-y-4 shadow-2xl animate-modal-pop ${cardStyle}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">{editingToolId ? 'Edit Provider' : 'Add New Provider / UPI App'}</h3>
              <button type="button" onClick={() => setShowToolModal(false)} className="p-1.5 rounded-xl hover:bg-slate-500/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveToolModal} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">Name *</label>
                  <input
                    type="text"
                    required
                    value={toolName}
                    onChange={(e) => setToolName(e.target.value)}
                    placeholder="e.g. MoneyView / PhonePe"
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">Short label</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={toolShortCode}
                    onChange={(e) => setToolShortCode(e.target.value)}
                    placeholder="e.g. MV"
                    className={inputStyle}
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3 items-center">
                <div className="col-span-5">
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">Brand colour</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={toolAccent}
                      onChange={(e) => setToolAccent(e.target.value)}
                      className="w-10 h-9 rounded-xl border border-slate-300 cursor-pointer bg-transparent p-0.5"
                    />
                    <input
                      type="text"
                      value={toolAccent}
                      onChange={(e) => setToolAccent(e.target.value)}
                      className={inputStyle}
                    />
                  </div>
                </div>
                <div className="col-span-7">
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">PNG App Logo (Upload or URL)</label>
                  <div className="flex items-center gap-2">
                    {toolLogoPreview && (
                      <img src={toolLogoPreview} alt="Logo" className="w-9 h-9 rounded-xl object-contain bg-white p-1 border border-slate-200 shrink-0" />
                    )}
                    <label className="flex-1 px-3 py-2 rounded-xl border border-dashed border-blue-500/40 bg-blue-500/5 text-blue-500 text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1.5 hover:bg-blue-500/10">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload PNG</span>
                      <input type="file" accept="image/png,image/webp,image/jpeg" onChange={handleToolLogoFileChange} className="hidden" />
                    </label>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">Or PNG Logo URL (Optional)</label>
                <input
                  type="url"
                  value={toolLogoUrl}
                  onChange={(e) => {
                    setToolLogoUrl(e.target.value);
                    if (!toolLogoFile) setToolLogoPreview(e.target.value);
                  }}
                  placeholder="https://.../icon.png"
                  className={inputStyle}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">Account form</label>
                <select
                  value={toolAccountForm}
                  onChange={(e) => setToolAccountForm(e.target.value)}
                  className={inputStyle}
                >
                  <option value="UPI">UPI — UPI ID, mobile, holder</option>
                  <option value="UPI_BUSINESS">UPI Business — merchant fields</option>
                  <option value="BANK">Bank — account number, IFSC</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">Payin range (optional)</label>
                  <input
                    type="text"
                    value={toolPayinRange}
                    onChange={(e) => setToolPayinRange(e.target.value)}
                    placeholder="100-50000"
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">Payout range (optional)</label>
                  <input
                    type="text"
                    value={toolPayoutRange}
                    onChange={(e) => setToolPayoutRange(e.target.value)}
                    placeholder="100-50000"
                    className={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">Tutorial video link (optional)</label>
                <input
                  type="url"
                  value={toolTutorialUrl}
                  onChange={(e) => setToolTutorialUrl(e.target.value)}
                  placeholder="https://..."
                  className={inputStyle}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">App download / set link (optional)</label>
                <input
                  type="url"
                  value={toolDownloadUrl}
                  onChange={(e) => setToolDownloadUrl(e.target.value)}
                  placeholder="https://..."
                  className={inputStyle}
                />
              </div>

              <div className="flex items-center gap-4 pt-1 text-xs font-bold">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={toolAllowPay} onChange={(e) => setToolAllowPay(e.target.checked)} className="rounded" />
                  <span>Allow for Pay (Deposit)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={toolAllowPayout} onChange={(e) => setToolAllowPayout(e.target.checked)} className="rounded" />
                  <span>Allow for Payout</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingTool}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-black shadow-lg active:scale-[0.98]"
              >
                {savingTool ? 'Saving Provider...' : editingToolId ? 'Save Provider Changes' : 'Add Provider'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Deposit Package Modal */}
      {editingPkg && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto" onClick={() => setEditingPkg(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-3xl border p-5 space-y-4 my-auto shadow-2xl ${cardStyle}`}
          >
            <div className="flex items-center justify-between border-b border-slate-500/15 pb-3">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-blue-500" />
                <span>Edit {editingPkg.mode === 'CRYPTO' ? `USDT (${editingPkg.cryptoChain || 'TRC20'})` : editingPkg.mode} Package</span>
              </h3>
              <button type="button" onClick={() => setEditingPkg(null)} className="p-1.5 rounded-xl hover:bg-slate-500/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditPkg} className="space-y-3 text-xs">
              {editingPkg.mode === 'UPI' && (
                <>
                  <div>
                    <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">UPI ID</label>
                    <input
                      type="text"
                      required
                      value={editPkgForm.upiId || ''}
                      onChange={(e) => setEditPkgForm({ ...editPkgForm, upiId: e.target.value })}
                      className={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">Receiver Name</label>
                    <input
                      type="text"
                      value={editPkgForm.receiverName || ''}
                      onChange={(e) => setEditPkgForm({ ...editPkgForm, receiverName: e.target.value })}
                      className={inputStyle}
                    />
                  </div>
                </>
              )}

              {editingPkg.mode === 'IMPS' && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">Bank Name</label>
                      <input
                        type="text"
                        required
                        value={editPkgForm.bankName || ''}
                        onChange={(e) => setEditPkgForm({ ...editPkgForm, bankName: e.target.value })}
                        className={inputStyle}
                      />
                    </div>
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">Holder Name</label>
                      <input
                        type="text"
                        value={editPkgForm.holderName || ''}
                        onChange={(e) => setEditPkgForm({ ...editPkgForm, holderName: e.target.value })}
                        className={inputStyle}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">Account Number</label>
                      <input
                        type="text"
                        required
                        value={editPkgForm.accountNumber || ''}
                        onChange={(e) => setEditPkgForm({ ...editPkgForm, accountNumber: e.target.value })}
                        className={inputStyle}
                      />
                    </div>
                    <div>
                      <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">IFSC Code</label>
                      <input
                        type="text"
                        required
                        value={editPkgForm.ifscCode || ''}
                        onChange={(e) => setEditPkgForm({ ...editPkgForm, ifscCode: e.target.value })}
                        className={inputStyle}
                      />
                    </div>
                  </div>
                </>
              )}

              {editingPkg.mode === 'CRYPTO' && (
                <>
                  <div>
                    <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">Chain Network</label>
                    <select
                      value={editPkgForm.cryptoChain || 'TRC20'}
                      onChange={(e) => setEditPkgForm({ ...editPkgForm, cryptoChain: e.target.value })}
                      className={inputStyle}
                    >
                      <option value="TRC20">TRC20</option>
                      <option value="BEP20">BEP20</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">Wallet Address</label>
                    <input
                      type="text"
                      required
                      value={editPkgForm.walletAddress || ''}
                      onChange={(e) => setEditPkgForm({ ...editPkgForm, walletAddress: e.target.value })}
                      className={inputStyle}
                    />
                  </div>
                </>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">
                    Amount ({editingPkg.mode === 'CRYPTO' ? 'USDT' : '₹'})
                  </label>
                  <input
                    type="number"
                    required
                    step="any"
                    value={editPkgForm.amount || ''}
                    onChange={(e) => setEditPkgForm({ ...editPkgForm, amount: e.target.value })}
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">Comm (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editPkgForm.commissionPercent || ''}
                    onChange={(e) => setEditPkgForm({ ...editPkgForm, commissionPercent: e.target.value })}
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-bold text-slate-400 uppercase mb-1 block">Extra (₹)</label>
                  <input
                    type="number"
                    value={editPkgForm.extraReward || ''}
                    onChange={(e) => setEditPkgForm({ ...editPkgForm, extraReward: e.target.value })}
                    className={inputStyle}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingEditPkg}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-lg active:scale-[0.98]"
              >
                {savingEditPkg ? 'Saving...' : 'Save Package Changes'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
