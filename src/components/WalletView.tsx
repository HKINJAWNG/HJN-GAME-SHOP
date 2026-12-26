import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Check,
  Copy,
  Upload,
  AlertCircle,
  Trash2,
  Bell,
  Wallet,
  X,
  ShieldCheck,
  ChevronRight,
  Ban,
} from 'lucide-react';
import { getDefaultPaymentProviders } from '../services/firestoreShopService';
import { checkDuplicateTopUpRefOnServer } from '../services/authResetService';
import { PaymentProviderConfig, WalletTransaction } from '../types/shop';
import { playErrorSound } from '../utils/soundEffects';
import { SmartImage } from './SmartImage';

interface WalletViewProps {
  walletBalance: number;
  suggestedAmount?: number;
  pendingTopUps?: WalletTransaction[];
  transactions?: WalletTransaction[];
  paymentProviders?: PaymentProviderConfig[];
  onBack: () => void;
  onOpenNotifications: () => void;
  onCopySuccess?: (text: string) => void;
  onTopUpWallet: (
    amountMmk: number,
    providerName: string,
    refCode: string,
    receiptName?: string,
    receiptPreviewUrl?: string
  ) => Promise<string> | string;
}

const QUICK_AMOUNTS = [500, 1000, 5000, 10000, 50000, 100000];

function compressImageDataUrl(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const dims = [840, 640, 480];
      const qualities = [0.72, 0.56, 0.42, 0.3];
      for (const maxDimension of dims) {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        for (const q of qualities) {
          const compressed = canvas.toDataURL('image/jpeg', q);
          if (compressed.length <= 310_000) {
            resolve(compressed);
            return;
          }
        }
      }
      resolve(dataUrl.slice(0, 310_000));
    };
    img.onerror = () => reject(new Error('Invalid image file'));
    img.src = dataUrl;
  });
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const WalletView: React.FC<WalletViewProps> = ({
  walletBalance,
  suggestedAmount,
  pendingTopUps = [],
  transactions = [],
  paymentProviders,
  onBack,
  onOpenNotifications,
  onCopySuccess,
  onTopUpWallet,
}) => {
  const providersList =
    paymentProviders && paymentProviders.length > 0
      ? paymentProviders
      : getDefaultPaymentProviders();

  const [activeMode, setActiveMode] = useState<'topup' | 'history'>('topup');
  const [historyFilter, setHistoryFilter] = useState<
    'all' | 'Pending' | 'Completed' | 'Rejected' | 'Cancelled'
  >('all');
  const [selectedTx, setSelectedTx] = useState<WalletTransaction | null>(null);

  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    providersList.find((p) => p.available)?.id ?? providersList[0]?.id ?? 'kpay'
  );
  const [amountInput, setAmountInput] = useState<string>(
    suggestedAmount && suggestedAmount > 0
      ? String(Math.max(100, Math.ceil(suggestedAmount / 100) * 100))
      : ''
  );
  const [refCodeInput, setRefCodeInput] = useState<string>('');
  const [receiptName, setReceiptName] = useState<string>('');
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [isPreparingReceipt, setIsPreparingReceipt] = useState(false);
  const [copiedNum, setCopiedNum] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [duplicateRefWarning, setDuplicateRefWarning] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (suggestedAmount && suggestedAmount > 0) {
      setAmountInput(String(Math.max(100, Math.ceil(suggestedAmount / 100) * 100)));
      setActiveMode('topup');
    }
  }, [suggestedAmount]);

  useEffect(() => {
    const current = providersList.find((p) => p.id === selectedProviderId);
    if (!current || !current.available) {
      const firstAvail = providersList.find((p) => p.available);
      if (firstAvail && firstAvail.id !== selectedProviderId) {
        setSelectedProviderId(firstAvail.id);
      }
    }
  }, [providersList, selectedProviderId]);

  const provider =
    providersList.find((p) => p.id === selectedProviderId) ?? providersList[0];

  const isBlockedByPending = pendingTopUps.length > 0;
  const anyProviderAvailable = providersList.some((p) => p.available);

  const handleCopyAccountNumber = async () => {
    if (!provider || !provider.available) return;
    const rawNum = provider.accountNumber.replace(/\s+/g, '');
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(rawNum);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = rawNum;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedNum(true);
      onCopySuccess?.(`${provider.name} အကောင့်နံပါတ် Copy ယူပြီးပါပြီ`);
      setTimeout(() => setCopiedNum(false), 1800);
    }
  };

  const handleReceiptFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      playErrorSound();
      setErrorMsg('ငွေလွှဲပြေစာအတွက် Image ဖိုင် (JPG, PNG, WEBP) ကိုသာ ရွေးချယ်ပေးပါ။');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      playErrorSound();
      setErrorMsg('ပုံဖိုင်အရွယ်အစား 10MB ထက် မကျော်လွန်စေရပါ။');
      return;
    }

    setErrorMsg('');
    setIsPreparingReceipt(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        if (typeof reader.result === 'string') {
          const compressed = await compressImageDataUrl(reader.result);
          setReceiptName(file.name);
          setReceiptPreviewUrl(compressed);
        }
      } catch {
        playErrorSound();
        setErrorMsg('ပုံဖိုင်ဖတ်ယူ၍မရပါ။ အခြား Image ဖိုင် (JPG/PNG) ဖြင့် ထပ်မံကြိုးစားပါ။');
      } finally {
        setIsPreparingReceipt(false);
      }
    };
    reader.onerror = () => {
      setIsPreparingReceipt(false);
      playErrorSound();
      setErrorMsg('ပုံဖိုင်ဖတ်ယူရာတွင် အမှားရှိနေပါသည်။ ထပ်မံကြိုးစားပါ။');
    };
    reader.readAsDataURL(file);
  };

  const clearReceipt = () => {
    setReceiptName('');
    setReceiptPreviewUrl('');
    setIsPreparingReceipt(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isPreparingReceipt) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (isBlockedByPending) {
      playErrorSound();
      setErrorMsg(
        'စစ်ဆေးနေဆဲ ငွေဖြည့်အော်ဒါ (၁) ခု ရှိနေပါသေးသည်။ Admin လက်ခံအတည်ပြုပြီးမှသာ နောက်ထပ်အသစ် တင်နိုင်ပါမည်။'
      );
      return;
    }

    if (!provider || !provider.available) {
      playErrorSound();
      setErrorMsg('This Payment is not available right now, Try with another Payment');
      return;
    }

    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 100) {
      playErrorSound();
      setErrorMsg('အနည်းဆုံး ၁၀၀ MMK မှစတင်၍ ပမာဏ ရွေးချယ် သို့မဟုတ် ရိုက်ထည့်ပေးပါ။');
      return;
    }

    if (!receiptPreviewUrl) {
      playErrorSound();
      setErrorMsg('ငွေလွှဲ Screenshot ပုံကို Image Holder ထဲသို့ ထည့်သွင်းပေးပါ။');
      return;
    }

    setIsSubmitting(true);
    try {
      const manualRef = refCodeInput.trim().slice(0, 60);
      if (manualRef.length >= 4 && provider) {
        try {
          const dup = await checkDuplicateTopUpRefOnServer({
            method: provider.name,
            referenceCode: manualRef,
            action: 'check',
          });
          if (dup.duplicate) {
            playErrorSound();
            const msg = `ဤ Reference / Transaction ID (${manualRef}) ကို ငွေဖြည့်အော်ဒါအဖြစ် အသုံးပြုပြီးသား (သို့မဟုတ် စစ်ဆေးနေဆဲ) ဖြစ်ပါသည်။`;
            setDuplicateRefWarning(msg);
            setErrorMsg(msg);
            return;
          }
        } catch {
          // Allow server-side / admin review if pre-check endpoint temporarily fails
        }
      }

      const cleanRef =
        manualRef || String(Math.floor(10000000 + Math.random() * 89999999));
      const txId = await onTopUpWallet(
        parsedAmount,
        provider.name,
        cleanRef,
        receiptName,
        receiptPreviewUrl
      );
      if (txId) {
        setAmountInput('');
        setRefCodeInput('');
        setDuplicateRefWarning('');
        clearReceipt();
        setSuccessMsg('ငွေဖြည့်ခြင်း အောင်မြင်ပါတယ်');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckRefOnBlur = async () => {
    const manualRef = refCodeInput.trim();
    if (manualRef.length < 4 || !provider) {
      setDuplicateRefWarning('');
      return;
    }
    try {
      const res = await checkDuplicateTopUpRefOnServer({
        method: provider.name,
        referenceCode: manualRef,
        action: 'check',
      });
      if (res.duplicate) {
        setDuplicateRefWarning(
          `Reference ${manualRef} ကို ${provider.name} အတွက် တင်သွင်းပြီးသား ဖြစ်နေပါသည်။`
        );
      } else {
        setDuplicateRefWarning('');
      }
    } catch {
      // Ignore transient network errors on blur pre-check
    }
  };

  const renderBankBadge = (item: PaymentProviderConfig, sizeClass = 'w-11 h-11 mx-auto mb-2') => {
    const isLightLogo = item.id === 'ayapay';
    return (
      <div
        className={`${sizeClass} rounded-xl overflow-hidden border border-white/[0.16] shadow-md flex items-center justify-center shrink-0 ${
          isLightLogo ? 'bg-white' : 'bg-[#0D1017]'
        }`}
      >
        {item.logoUrl ? (
          <SmartImage
            src={item.logoUrl}
            alt={item.name}
            referrerPolicy="no-referrer"
            className={`w-full h-full ${item.id === 'ayapay' ? 'object-contain p-1' : 'object-cover'}`}
            loading="lazy"
          />
        ) : (
          <span className="font-mono text-xs font-bold text-[#FACC15]">
            {item.shortCode || item.name.slice(0, 3).toUpperCase()}
          </span>
        )}
      </div>
    );
  };

  const numericAmount = Number(amountInput);
  const displaySummaryAmount =
    Number.isFinite(numericAmount) && numericAmount > 0
      ? `${numericAmount.toLocaleString()} MMK`
      : '—';

  const filteredTransactions = transactions.filter(
    (tx) => historyFilter === 'all' || tx.status === historyFilter
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-5">
      {/* Top Apple Yellow Glass Balance Card */}
      <div className="relative overflow-hidden rounded-[26px] p-5 sm:p-6 apple-glass-yellow text-[#06070A]">
        <div
          aria-hidden="true"
          className="absolute -right-8 -bottom-10 w-36 h-36 rounded-full border-[14px] border-black/[0.08] pointer-events-none"
        />

        <div className="relative flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="နောက်သို့"
              className="w-10 h-10 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-[#06070A]" />
            </button>
            <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#06070A] truncate">
              {activeMode === 'topup' ? 'ငွေဖြည့်မည်' : 'ငွေဖြည့်မှတ်တမ်း'}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setActiveMode((prev) => (prev === 'topup' ? 'history' : 'topup'))}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/15 hover:bg-black/25 text-xs font-bold text-[#06070A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Clock className="w-3.5 h-3.5" />
            <span className="font-price tabular-nums">
              {activeMode === 'topup' ? `မှတ်တမ်း (${transactions.length})` : 'ငွေဖြည့်ရန်'}
            </span>
          </button>
        </div>

        <div className="relative flex items-end justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#06070A]/75 mb-1">လက်ကျန်ငွေ</div>
            <div className="font-price text-[34px] sm:text-[40px] font-extrabold leading-none tracking-[-0.03em] text-[#06070A] tabular-nums flex items-baseline gap-1.5">
              <span>{walletBalance.toLocaleString()}</span>
              <span className="text-base sm:text-lg font-extrabold opacity-80">Ks</span>
            </div>
          </div>

          {pendingTopUps.length > 0 && (
            <div className="px-3 py-1 rounded-full bg-black/15 text-[11px] font-price font-extrabold text-[#06070A] tabular-nums">
              Pending: {pendingTopUps.length}
            </div>
          )}
        </div>
      </div>

      {/* Apple Segmented Holder Switcher: Top Up | Top-Up History */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full apple-glass-surface border border-white/[0.12]">
        <button
          type="button"
          onClick={() => setActiveMode('topup')}
          className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold rounded-full transition-all cursor-pointer whitespace-nowrap ${
            activeMode === 'topup'
              ? 'apple-glass-yellow text-[#06070A] font-extrabold'
              : 'text-[#94A3B8] hover:text-[#FACC15]'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>Wallet ငွေဖြည့်မည်</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveMode('history')}
          className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold rounded-full transition-all cursor-pointer whitespace-nowrap ${
            activeMode === 'history'
              ? 'apple-glass-yellow text-[#06070A] font-extrabold'
              : 'text-[#94A3B8] hover:text-[#FACC15]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span className="font-price tabular-nums">ငွေဖြည့်မှတ်တမ်း ({transactions.length})</span>
        </button>
      </div>

      {activeMode === 'history' ? (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.14] p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="font-display text-sm font-bold text-[#F8FAFC]">
                Wallet ငွေဖြည့်သွင်းမှု မှတ်တမ်းများ
              </h2>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">
                မှတ်တမ်းတစ်ခုချင်းစီကို နှိပ်၍ ပြေစာနှင့် Payment Order ID ကြည့်ရှုနိုင်သည်
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-full apple-glass-panel border border-white/[0.1] overflow-x-auto max-w-full">
              {(['all', 'Pending', 'Completed', 'Rejected', 'Cancelled'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setHistoryFilter(status)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                    historyFilter === status
                      ? 'apple-glass-yellow text-[#06070A] font-bold'
                      : 'text-[#94A3B8] hover:text-[#FACC15]'
                  }`}
                >
                  {status === 'all' ? 'အားလုံး' : status}
                </button>
              ))}
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="p-6 rounded-2xl apple-glass-panel border border-white/[0.1] text-center space-y-3">
              <p className="text-xs text-[#CBD5E1]">
                {transactions.length === 0
                  ? 'ငွေဖြည့်သွင်းမှု မှတ်တမ်း မရှိသေးပါ။'
                  : 'ရွေးချယ်ထားသော Status ဖြင့် မှတ်တမ်း မရှိသေးပါ။'}
              </p>
              <button
                type="button"
                onClick={() => setActiveMode('topup')}
                className="px-4 py-2 rounded-full apple-glass-yellow text-xs font-bold text-[#06070A] cursor-pointer"
              >
                ငွေဖြည့်မည်
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTransactions.map((tx) => {
                const matchedProvider =
                  providersList.find(
                    (p) => p.name.toLowerCase() === tx.method.toLowerCase()
                  ) ?? providersList[0];

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setSelectedTx(tx)}
                    className="w-full p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1] hover:border-[#FACC15]/60 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {tx.receiptPreviewUrl ? (
                        <img
                          src={tx.receiptPreviewUrl}
                          alt="Receipt"
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover border border-yellow-400/35 shrink-0"
                        />
                      ) : matchedProvider ? (
                        renderBankBadge(matchedProvider, 'w-11 h-11')
                      ) : null}
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                          {tx.method} · Order ID: {tx.referenceCode}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] mt-0.5 flex items-center gap-2 flex-wrap">
                          <span>{formatDateTime(tx.createdAt)}</span>
                          <span
                            className={
                              tx.status === 'Pending'
                                ? 'text-[#FACC15] font-semibold'
                                : tx.status === 'Processing'
                                ? 'text-sky-400 font-semibold'
                                : tx.status === 'Rejected' || tx.status === 'Cancelled'
                                ? 'text-red-400 font-semibold'
                                : 'text-emerald-400 font-semibold'
                            }
                          >
                            {tx.status === 'Pending'
                              ? 'Pending (Admin စစ်ဆေးနေဆဲ)'
                              : tx.status === 'Processing'
                              ? '⏳ Processing (ဆောင်ရွက်နေဆဲ)'
                              : tx.status === 'Rejected'
                              ? '✕ Rejected'
                              : tx.status === 'Cancelled'
                              ? '✕ Cancelled (24h Reversal)'
                              : '✓ Completed'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-right">
                      <div>
                        <span className="font-price text-sm sm:text-base font-extrabold text-[#FACC15] tabular-nums block">
                          +{tx.amountMmk.toLocaleString()} Ks
                        </span>
                        {typeof tx.originalAmountMmk === 'number' &&
                          tx.originalAmountMmk !== tx.amountMmk && (
                            <span className="text-[10px] text-[#94A3B8] font-price font-semibold tabular-nums">
                              (မူလ {tx.originalAmountMmk.toLocaleString()})
                            </span>
                          )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {isBlockedByPending && (
            <div className="p-4 rounded-2xl bg-[#FACC15]/[0.1] border border-yellow-400/45 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#FACC15] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>စစ်ဆေးနေဆဲ ငွေဖြည့်အော်ဒါ (၁) ခု ရှိနေပါသည်</span>
                </div>
                <div className="text-[11px] text-[#E2E8F0] mt-1 leading-relaxed">
                  {pendingTopUps[0].method} · {pendingTopUps[0].amountMmk.toLocaleString()} Ks (Ref: {pendingTopUps[0].referenceCode}) ကို Admin မှ လက်ခံအတည်ပြုပြီးမှသာ နောက်ထပ် ငွေဖြည့်အော်ဒါအသစ် တင်နိုင်ပါမည်။
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveMode('history')}
                className="px-3.5 py-2 rounded-full apple-glass-yellow text-[11px] font-bold text-[#06070A] shrink-0 cursor-pointer whitespace-nowrap"
              >
                မှတ်တမ်းကြည့်
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Step 1: Bank / Payment Provider */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full apple-glass-yellow text-[#06070A] font-price text-xs font-extrabold flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="text-sm font-bold text-[#F8FAFC]">ငွေလွှဲမည့်ဘဏ်</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {providersList.map((p) => {
                  const active = p.id === selectedProviderId;
                  const unavailable = !p.available;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={unavailable}
                      onClick={() => {
                        if (unavailable) return;
                        setSelectedProviderId(p.id);
                        setErrorMsg('');
                      }}
                      className={`relative p-3 rounded-2xl border text-center transition-all ${
                        unavailable
                          ? 'apple-glass-panel border-red-500/25 opacity-65 cursor-not-allowed'
                          : active
                          ? 'apple-glass-yellow-tint border-[#FACC15] cursor-pointer'
                          : 'apple-glass-surface border-white/[0.12] hover:border-yellow-400/45 cursor-pointer'
                      }`}
                    >
                      {active && p.available && (
                        <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full apple-glass-yellow text-[#06070A] flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                      {unavailable && (
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-red-500/20 border border-red-400/40 text-[9px] font-bold text-red-300 flex items-center gap-0.5">
                          <Ban className="w-2.5 h-2.5" />
                          <span>OFF</span>
                        </span>
                      )}
                      {renderBankBadge(p)}
                      <div className="text-xs font-semibold text-[#F8FAFC] truncate">{p.name}</div>
                      {unavailable && (
                        <div className="mt-1 text-[9px] leading-snug text-red-300 font-medium">
                          This Payment is not available right now, Try with another Payment
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {!anyProviderAvailable && (
                <div className="p-3.5 rounded-2xl bg-red-500/12 border border-red-500/35 text-xs text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>This Payment is not available right now, Try with another Payment</span>
                </div>
              )}

              {provider && (
                <div className="p-3.5 rounded-2xl apple-glass-surface border border-white/[0.12] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {renderBankBadge(provider, 'w-10 h-10')}
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#94A3B8] truncate">
                        {provider.name} · {provider.accountName}
                      </div>
                      <div className="font-price text-base sm:text-lg font-extrabold text-[#F8FAFC] tracking-[0.02em] tabular-nums mt-0.5">
                        {provider.available
                          ? provider.accountNumber
                          : 'This Payment is not available right now, Try with another Payment'}
                      </div>
                    </div>
                  </div>

                  {provider.available && (
                    <button
                      type="button"
                      onClick={handleCopyAccountNumber}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedNum ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Step 2: Amount */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full apple-glass-yellow text-[#06070A] font-price text-xs font-extrabold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="text-sm font-bold text-[#F8FAFC]">ပမာဏ (အနည်းဆုံး ၁၀၀ ကျပ်)</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {QUICK_AMOUNTS.map((amt) => {
                  const active = Number(amountInput) === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        setAmountInput(String(amt));
                        setErrorMsg('');
                      }}
                      className={`min-h-[46px] py-2.5 px-2 rounded-2xl border font-price text-sm sm:text-[15px] font-extrabold tabular-nums transition-all cursor-pointer ${
                        active
                          ? 'apple-glass-yellow text-[#06070A] border-[#FACC15] shadow-md'
                          : 'apple-glass-surface border-white/[0.12] text-[#F8FAFC] hover:border-yellow-400/50'
                      }`}
                    >
                      {amt.toLocaleString()}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={100}
                    step={1}
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="ပမာဏ (ဥပမာ 500, 1000)"
                    aria-label="ပမာဏ ရိုက်ထည့်ပါ"
                    className="w-full min-h-[48px] pl-4 pr-16 py-3 text-base font-price font-extrabold apple-glass-surface border border-white/[0.12] focus:border-[#FACC15] rounded-2xl text-[#F8FAFC] placeholder:text-[#64748B] placeholder:font-sans placeholder:font-medium placeholder:text-xs focus:outline-none tabular-nums"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 font-price text-xs font-extrabold text-[#FACC15]">
                    MMK
                  </span>
                </div>

                <div>
                  <input
                    type="text"
                    value={refCodeInput}
                    onChange={(e) => {
                      setRefCodeInput(e.target.value);
                      if (duplicateRefWarning) setDuplicateRefWarning('');
                    }}
                    onBlur={() => void handleCheckRefOnBlur()}
                    placeholder="Transaction No / ID (Optional)"
                    aria-label="Payment Transaction No"
                    className={`w-full min-h-[48px] px-4 py-3 text-sm font-mono apple-glass-surface border rounded-2xl text-[#F8FAFC] placeholder:text-[#64748B] placeholder:font-sans focus:outline-none ${
                      duplicateRefWarning
                        ? 'border-red-500/70 focus:border-red-400'
                        : 'border-white/[0.12] focus:border-[#FACC15]'
                    }`}
                  />
                  {duplicateRefWarning && (
                    <p className="text-[11px] text-red-300 mt-1 px-1">{duplicateRefWarning}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Step 3: Payment Receipt Image Holder */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full apple-glass-yellow text-[#06070A] font-price text-xs font-extrabold flex items-center justify-center shrink-0">
                  3
                </span>
                <span className="text-sm font-bold text-[#F8FAFC]">ငွေလွှဲပြေစာ</span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                aria-label="ငွေလွှဲ Screenshot ထည့်ရန်"
                onChange={(e) => handleReceiptFile(e.target.files?.[0])}
                className="hidden"
              />

              {receiptPreviewUrl ? (
                <div className="rounded-2xl apple-glass-surface border border-yellow-400/45 p-3 space-y-3">
                  <div className="aspect-[16/9] w-full rounded-xl overflow-hidden bg-black/60 border border-white/[0.1]">
                    <img
                      src={receiptPreviewUrl}
                      alt="ငွေလွှဲပြေစာ Screenshot"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-[#CBD5E1] truncate">{receiptName}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 text-xs font-semibold text-[#FACC15] apple-glass-yellow-tint rounded-full cursor-pointer"
                      >
                        ပုံပြောင်းမည်
                      </button>
                      <button
                        type="button"
                        onClick={clearReceipt}
                        aria-label="ပြေစာပုံ ဖယ်ရှားမည်"
                        className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-full cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleReceiptFile(e.dataTransfer.files?.[0]);
                  }}
                  className={`rounded-2xl border border-dashed py-6 px-4 text-center transition-colors cursor-pointer ${
                    isDragging
                      ? 'border-[#FACC15] apple-glass-yellow-tint'
                      : 'border-yellow-400/40 apple-glass-surface hover:border-[#FACC15]'
                  }`}
                >
                  <div className="inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-[#FACC15]">
                    <Upload className="w-4 h-4 shrink-0" />
                    <span>
                      {isPreparingReceipt
                        ? 'ပုံဖိုင်ကို ပြင်ဆင်နေပါသည်...'
                        : 'ငွေလွှဲ Screenshot ထည့်ရန် နှိပ်ပါ'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-1">{provider?.etaText}</p>
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-center gap-2 p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-xs text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/35 space-y-2.5 backdrop-blur-xl"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                  <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{successMsg}</span>
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Admin မှ ငွေလွှဲပြေစာ စစ်ဆေးအတည်ပြုပြီးသည်နှင့် Wallet ထဲသို့ ၁၅ မိနစ်အတွင်း
                  ငွေရောက်ရှိပါမည်။
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setActiveMode('history')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full apple-glass-yellow text-xs font-bold text-[#06070A] cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>ငွေဖြည့်မှတ်တမ်းကြည့်</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenNotifications}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full apple-glass-panel border border-white/[0.16] text-xs font-semibold text-[#FACC15] cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Notification</span>
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Summary & CTA Box */}
            <div className="p-4 rounded-[22px] apple-glass-surface border border-white/[0.12] space-y-3">
              <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                <span className="text-[#94A3B8] font-medium">{provider?.name || 'Payment'} သို့ လွှဲ</span>
                <span className="font-price text-base font-extrabold text-[#F8FAFC] tabular-nums">
                  {displaySummaryAmount}
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isPreparingReceipt || isBlockedByPending || !provider?.available}
                className="w-full min-h-[48px] py-3 text-sm font-extrabold text-[#06070A] apple-glass-yellow hover:brightness-110 active:scale-[0.99] rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isBlockedByPending
                  ? 'Pending Order စစ်ဆေးနေဆဲဖြစ်၍ စောင့်ဆိုင်းပေးပါ'
                  : isPreparingReceipt
                  ? 'ပုံပြင်ဆင်နေပါသည်...'
                  : isSubmitting
                  ? 'ပေးပို့နေပါသည်...'
                  : 'ငွေဖြည့်မည်'}
              </button>
            </div>
          </form>
        </>
      )}

      {/* Detailed Wallet Top-Up Receipt Holder Modal */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedTx(null);
          }}
        >
          <div className="w-full max-w-md rounded-[24px] apple-glass-surface border border-white/[0.16] overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
              <h3 className="font-display text-sm font-extrabold">ငွေဖြည့်မှတ်တမ်း အသေးစိတ်</h3>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                aria-label="ပိတ်မည်"
                className="w-7 h-7 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-[#06070A]" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {selectedTx.receiptPreviewUrl && (
                <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden bg-black/70 border border-white/[0.1]">
                  <img
                    src={selectedTx.receiptPreviewUrl}
                    alt="ငွေလွှဲပြေစာ"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}

              <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1] space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#94A3B8]">Transaction ID</span>
                  <span className="font-mono font-bold text-[#FACC15]">{selectedTx.id}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#94A3B8]">ဘဏ် / စနစ်</span>
                  <span className="font-semibold text-[#F8FAFC]">{selectedTx.method}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#94A3B8]">Payment Order ID / Ref</span>
                  <span className="font-mono text-[#F8FAFC]">{selectedTx.referenceCode}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#94A3B8]">အချိန်</span>
                  <span className="text-[#CBD5E1]">{formatDateTime(selectedTx.createdAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#94A3B8]">အခြေအနေ</span>
                  <span
                    className={
                      selectedTx.status === 'Pending'
                        ? 'text-[#FACC15] font-bold'
                        : selectedTx.status === 'Processing'
                        ? 'text-sky-400 font-bold'
                        : selectedTx.status === 'Rejected' || selectedTx.status === 'Cancelled'
                        ? 'text-red-400 font-bold'
                        : 'text-emerald-400 font-bold'
                    }
                  >
                    {selectedTx.status === 'Pending'
                      ? 'Pending (Admin စစ်ဆေးနေဆဲ)'
                      : selectedTx.status === 'Processing'
                      ? '⏳ Processing (ဆောင်ရွက်နေဆဲ)'
                      : selectedTx.status === 'Rejected'
                      ? '✕ Rejected'
                      : selectedTx.status === 'Cancelled'
                      ? '✕ Cancelled'
                      : '✓ Completed'}
                  </span>
                </div>
                {typeof selectedTx.originalAmountMmk === 'number' &&
                  selectedTx.originalAmountMmk !== selectedTx.amountMmk && (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#94A3B8]">User တင်ခဲ့သော ပမာဏ</span>
                      <span className="font-price font-semibold text-[#CBD5E1] line-through tabular-nums">
                        {selectedTx.originalAmountMmk.toLocaleString()} Ks
                      </span>
                    </div>
                  )}
                <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
                  <span className="text-[#94A3B8]">အတည်ပြု ငွေဖြည့်ပမာဏ</span>
                  <span className="font-price text-base font-extrabold text-[#FACC15] tabular-nums">
                    +{selectedTx.amountMmk.toLocaleString()} Ks
                  </span>
                </div>
              </div>

              {selectedTx.status === 'Pending' && (
                <div className="p-3 rounded-2xl apple-glass-yellow-tint border border-yellow-400/30 text-[11px] text-[#FACC15] leading-relaxed">
                  Admin မှ ငွေလွှဲပြေစာ စစ်ဆေးပြီးမှသာ Wallet ထဲသို့ အလိုအလျောက် ငွေထည့်သွင်းပေးပါမည်။
                </div>
              )}

              {(selectedTx.status === 'Rejected' || selectedTx.status === 'Cancelled') && (
                <div className="p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-[11px] text-red-300 leading-relaxed">
                  အကြောင်းအရင်း: {selectedTx.rejectReason || 'ငွေလွှဲပြေစာ အချက်အလက် မကိုက်ညီပါ'}
                </div>
              )}

              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="w-full py-2.5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
              >
                ပိတ်မည်
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
