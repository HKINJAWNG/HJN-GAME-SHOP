import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  deleteHeroBannerInFirestore,
  deletePaymentMethodInFirestore,
  getDefaultHeroBanners,
  getDefaultPaymentProviders,
  saveHeroBannerInFirestore,
  savePaymentMethodInFirestore,
  seedDefaultHeroBannersInFirestore,
  seedDefaultPaymentMethodsInFirestore,
  uploadMediaImageToStorage,
} from '../../services/firestoreShopService';
import { HeroBannerConfig, PaymentProviderConfig } from '../../types/shop';
import { SmartImage } from '../SmartImage';
import { ToastVariant } from '../DynamicToast';
import { playErrorSound, playNotificationSound, playTopUpSuccessSound } from '../../utils/soundEffects';
import { compressImageFileToDataUrl } from '../../utils/imageCompress';

interface AdminPaymentsTabProps {
  paymentProviders?: PaymentProviderConfig[];
  onToast: (variant: ToastVariant, title: string, description?: string) => void;
}

export const AdminPaymentsTab: React.FC<AdminPaymentsTabProps> = ({
  paymentProviders,
  onToast,
}) => {
  const [items, setItems] = useState<PaymentProviderConfig[]>(() =>
    paymentProviders && paymentProviders.length > 0
      ? paymentProviders
      : getDefaultPaymentProviders()
  );
  const [savingId, setSavingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const dirtyIdsRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    if (paymentProviders && paymentProviders.length > 0) {
      setItems((prev) => {
        if (dirtyIdsRef.current.size === 0) {
          return paymentProviders.map((p) => ({ ...p }));
        }
        const byPrevId = new Map(prev.map((p) => [p.id, p]));
        const merged = paymentProviders.map((p) =>
          dirtyIdsRef.current.has(p.id) && byPrevId.has(p.id) ? byPrevId.get(p.id)! : { ...p }
        );
        for (const p of prev) {
          if (dirtyIdsRef.current.has(p.id) && !merged.some((m) => m.id === p.id)) {
            merged.push(p);
          }
        }
        return merged;
      });
    }
  }, [paymentProviders]);

  const handleFieldChange = <K extends keyof PaymentProviderConfig>(
    idx: number,
    key: K,
    value: PaymentProviderConfig[K]
  ) => {
    setItems((prev) => {
      const next = [...prev];
      if (next[idx]) {
        dirtyIdsRef.current.add(next[idx].id);
        next[idx] = { ...next[idx], [key]: value };
      }
      return next;
    });
  };

  const handleAddPayment = () => {
    const newId = `pay-${Date.now().toString(36)}`;
    setItems((prev) => [
      ...prev,
      {
        id: newId,
        name: 'New Payment',
        shortCode: 'PAY',
        logoUrl: '',
        accountName: 'Admin Name',
        accountNumber: '09 000 000 000',
        etaText: 'မနက် ၉ နာရီ မှ ည ၉ နာရီအတွင်း ၁၅ မိနစ်အတွင်း ရောက်ရှိမည်',
        available: true,
        sortOrder: prev.length,
      },
    ]);
  };

  const handleUploadLogo = async (idx: number, file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      playErrorSound();
      onToast('error', 'PNG, JPG သို့မဟုတ် WEBP ပုံဖိုင်ကိုသာ ရွေးချယ်ပါ');
      return;
    }
    const item = items[idx];
    setUploadingId(item.id);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxWidth: 512, maxHeight: 512, quality: 0.88 });
      const { url } = await uploadMediaImageToStorage('payment-logos', item.id, dataUrl, file.name);
      handleFieldChange(idx, 'logoUrl', url);
      playNotificationSound();
      onToast('success', 'Payment Logo Upload တင်ပြီးပါပြီ', 'Save ခလုတ်ကို နှိပ်၍ အတည်ပြုပါ');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Logo Upload မအောင်မြင်ပါ');
    } finally {
      setUploadingId(null);
    }
  };

  const handleSaveOne = async (item: PaymentProviderConfig) => {
    if (!item.name.trim() || !item.accountNumber.trim()) {
      playErrorSound();
      onToast('error', 'Payment Name နှင့် ဖုန်းနံပါတ် ထည့်သွင်းပါ');
      return;
    }
    setSavingId(item.id);
    try {
      await savePaymentMethodInFirestore(item);
      dirtyIdsRef.current.delete(item.id);
      playTopUpSuccessSound();
      onToast(
        'success',
        `${item.name} သိမ်းဆည်းပြီးပါပြီ`,
        item.available ? 'Status: Available' : 'Status: Disabled (Not Available)'
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'သိမ်းဆည်း၍မရပါ');
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteOne = async (item: PaymentProviderConfig) => {
    if (items.length <= 1) {
      playErrorSound();
      onToast('error', 'အနည်းဆုံး Payment Method (၁) ခု ရှိရပါမည်');
      return;
    }
    setSavingId(item.id);
    try {
      await deletePaymentMethodInFirestore(item.id);
      setItems((prev) => prev.filter((p) => p.id !== item.id));
      playNotificationSound();
      onToast('info', `${item.name} ကို ဖယ်ရှားပြီးပါပြီ`);
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'ဖယ်ရှား၍မရပါ');
    } finally {
      setSavingId(null);
    }
  };

  const handleMovePayment = async (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    const reindexed = next.map((p, i) => ({ ...p, sortOrder: i }));
    setItems(reindexed);
    reindexed.forEach((p) => dirtyIdsRef.current.add(p.id));
    setSavingId(moved.id);
    try {
      await Promise.all(reindexed.map((p) => savePaymentMethodInFirestore(p)));
      reindexed.forEach((p) => dirtyIdsRef.current.delete(p.id));
      playNotificationSound();
      onToast('success', 'Payment Account အစဉ်လိုက် ပြောင်းလဲသိမ်းဆည်းပြီးပါပြီ');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'အစဉ်လိုက် ပြောင်းလဲသိမ်းဆည်း၍မရပါ');
    } finally {
      setSavingId(null);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      await seedDefaultPaymentMethodsInFirestore();
      playNotificationSound();
      onToast('success', 'Default Payment Methods များကို Firestore ထဲသို့ ထည့်သွင်းပြီးပါပြီ');
    } catch {
      playErrorSound();
      onToast('error', 'Seed ပြုလုပ်၍မရပါ');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
            Payment Accounts &amp; Availability Control
          </h2>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">
            ငွေလွှဲမည့် Account အမည်၊ ဖုန်းနံပါတ် ပြင်ဆင်ခြင်းနှင့် Limit ပြည့်ချိန် ယာယီပိတ်/ဖွင့် (ON/OFF) ပြုလုပ်ပါ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedDefaults()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.14] text-xs font-semibold text-[#FACC15] cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{seeding ? '...' : 'Sync Defaults'}</span>
          </button>
          <button
            type="button"
            onClick={handleAddPayment}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Payment</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className="rounded-[22px] apple-glass-surface border border-white/[0.12] p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl overflow-hidden border border-white/[0.16] bg-black/60 flex items-center justify-center shrink-0">
                  {item.logoUrl ? (
                    <SmartImage src={item.logoUrl} alt={item.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-mono text-xs font-bold text-[#FACC15]">
                      {item.shortCode || 'PAY'}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#F8FAFC] truncate">{item.name}</div>
                  <div className="font-mono text-[11px] text-[#94A3B8]">
                    ID: {item.id} · Order #{item.sortOrder + 1}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={idx === 0 || savingId !== null}
                  onClick={() => void handleMovePayment(idx, -1)}
                  aria-label="Move payment up"
                  className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[#CBD5E1] disabled:opacity-35 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1 || savingId !== null}
                  onClick={() => void handleMovePayment(idx, 1)}
                  aria-label="Move payment down"
                  className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[#CBD5E1] disabled:opacity-35 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleFieldChange(idx, 'available', !item.available)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer transition-all whitespace-nowrap ${
                    item.available
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-red-500/15 border-red-400/40 text-red-300'
                  }`}
                >
                  {item.available ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Available (ON)</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Unavailable (OFF)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={savingId === item.id}
                  onClick={() => void handleSaveOne(item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {savingId === item.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save</span>
                </button>

                <button
                  type="button"
                  disabled={savingId === item.id}
                  onClick={() => void handleDeleteOne(item)}
                  aria-label={`Delete ${item.name}`}
                  className="p-2 rounded-xl bg-red-500/12 border border-red-500/25 text-red-400 hover:bg-red-500/25 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {!item.available && (
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-[11px] text-red-200">
                User View Notice: &ldquo;This Payment is not available right now, Try with another Payment&rdquo;
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-[#94A3B8] mb-1">Payment Name</label>
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => handleFieldChange(idx, 'name', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] text-[#94A3B8] mb-1">Short Code</label>
                <input
                  type="text"
                  value={item.shortCode}
                  onChange={(e) => handleFieldChange(idx, 'shortCode', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[10px] text-[#94A3B8] mb-1">Account Name</label>
                <input
                  type="text"
                  value={item.accountName}
                  onChange={(e) => handleFieldChange(idx, 'accountName', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-[#94A3B8] mb-1">Phone / Account No</label>
                <input
                  type="text"
                  value={item.accountNumber}
                  onChange={(e) => handleFieldChange(idx, 'accountNumber', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-yellow-400/30 focus:border-[#FACC15] text-xs font-mono font-bold text-[#FACC15] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-5">
                <label className="block text-[10px] text-[#94A3B8] mb-1">ETA / Status Note</label>
                <input
                  type="text"
                  value={item.etaText}
                  onChange={(e) => handleFieldChange(idx, 'etaText', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#CBD5E1] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[10px] text-[#94A3B8] mb-1">Logo URL</label>
                <input
                  type="text"
                  value={item.logoUrl}
                  onChange={(e) => handleFieldChange(idx, 'logoUrl', e.target.value)}
                  placeholder="https://... or /assets/..."
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#CBD5E1] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.14] text-xs font-semibold text-[#FACC15] cursor-pointer whitespace-nowrap">
                  {uploadingId === item.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleUploadLogo(idx, f);
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface AdminBannersTabProps {
  heroBanners?: HeroBannerConfig[];
  onToast: (variant: ToastVariant, title: string, description?: string) => void;
}

export const AdminBannersTab: React.FC<AdminBannersTabProps> = ({
  heroBanners,
  onToast,
}) => {
  const [banners, setBanners] = useState<HeroBannerConfig[]>(() =>
    heroBanners && heroBanners.length > 0 ? heroBanners : getDefaultHeroBanners()
  );
  const [savingId, setSavingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const dirtyBannerIdsRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    if (heroBanners && heroBanners.length > 0) {
      setBanners((prev) => {
        if (dirtyBannerIdsRef.current.size === 0) {
          return heroBanners.map((b) => ({ ...b }));
        }
        const byPrevId = new Map(prev.map((b) => [b.id, b]));
        const merged = heroBanners.map((b) =>
          dirtyBannerIdsRef.current.has(b.id) && byPrevId.has(b.id)
            ? byPrevId.get(b.id)!
            : { ...b }
        );
        for (const b of prev) {
          if (dirtyBannerIdsRef.current.has(b.id) && !merged.some((m) => m.id === b.id)) {
            merged.push(b);
          }
        }
        return merged;
      });
    }
  }, [heroBanners]);

  const handleFieldChange = <K extends keyof HeroBannerConfig>(
    idx: number,
    key: K,
    value: HeroBannerConfig[K]
  ) => {
    setBanners((prev) => {
      const next = [...prev];
      if (next[idx]) {
        dirtyBannerIdsRef.current.add(next[idx].id);
        next[idx] = { ...next[idx], [key]: value };
      }
      return next;
    });
  };

  const handleAddBanner = () => {
    const id = `banner-${Date.now().toString(36)}`;
    setBanners((prev) => [
      ...prev,
      {
        id,
        kicker: 'NEW PROMO',
        title: 'Special Event Promotion',
        subtitle: '24/7 Self-Service Diamond & UC Top-Up',
        ctaLabel: 'Top Up',
        imageUrl: '/assets/aistudio/Picsart_26-12-12_08-20-04-698_ecc2eb68.jpg',
        targetView: 'games',
        sortOrder: prev.length,
      },
    ]);
  };

  const handleMove = async (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= banners.length) return;
    const next = [...banners];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    const reindexed = next.map((b, i) => ({ ...b, sortOrder: i }));
    setBanners(reindexed);
    reindexed.forEach((b) => dirtyBannerIdsRef.current.add(b.id));
    setSavingId(moved.id);
    try {
      await Promise.all(
        reindexed.map((b, i) => saveHeroBannerInFirestore({ ...b, sortOrder: i }))
      );
      reindexed.forEach((b) => dirtyBannerIdsRef.current.delete(b.id));
      playNotificationSound();
      onToast('success', 'Hero Banner အစဉ်လိုက် ပြောင်းလဲသိမ်းဆည်းပြီးပါပြီ');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Banner အစဉ်လိုက် သိမ်းဆည်း၍မရပါ');
    } finally {
      setSavingId(null);
    }
  };

  const handleUploadImage = async (idx: number, file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      playErrorSound();
      onToast('error', 'PNG, JPG သို့မဟုတ် WEBP ပုံဖိုင်ကိုသာ ရွေးချယ်ပါ');
      return;
    }
    const item = banners[idx];
    setUploadingId(item.id);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxWidth: 1440, maxHeight: 900, quality: 0.84 });
      const { url } = await uploadMediaImageToStorage('banners', item.id, dataUrl, file.name);
      handleFieldChange(idx, 'imageUrl', url);
      playNotificationSound();
      onToast('success', 'Banner Image Upload တင်ပြီးပါပြီ', 'Save Banner ကို နှိပ်၍ သိမ်းဆည်းပါ');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Banner Upload မအောင်မြင်ပါ');
    } finally {
      setUploadingId(null);
    }
  };

  const handleSaveOne = async (item: HeroBannerConfig, idx: number) => {
    if (!item.imageUrl.trim()) {
      playErrorSound();
      onToast('error', 'Banner Image URL သို့မဟုတ် Upload ပုံ ထည့်သွင်းပါ');
      return;
    }
    setSavingId(item.id);
    try {
      await saveHeroBannerInFirestore({ ...item, sortOrder: idx });
      dirtyBannerIdsRef.current.delete(item.id);
      playTopUpSuccessSound();
      onToast('success', 'Hero Banner သိမ်းဆည်းပြီးပါပြီ');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Banner သိမ်းဆည်း၍မရပါ');
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteOne = async (item: HeroBannerConfig) => {
    if (banners.length <= 1) {
      playErrorSound();
      onToast('error', 'အနည်းဆုံး Banner (၁) ခု ရှိရပါမည်');
      return;
    }
    setSavingId(item.id);
    try {
      await deleteHeroBannerInFirestore(item.id);
      setBanners((prev) => prev.filter((b) => b.id !== item.id));
      playNotificationSound();
      onToast('info', 'Banner ကို ဖယ်ရှားပြီးပါပြီ');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'ဖယ်ရှား၍မရပါ');
    } finally {
      setSavingId(null);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      await seedDefaultHeroBannersInFirestore();
      playNotificationSound();
      onToast('success', 'Default Hero Banners များကို Firestore ထဲသို့ ထည့်သွင်းပြီးပါပြီ');
    } catch {
      playErrorSound();
      onToast('error', 'Seed ပြုလုပ်၍မရပါ');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
            Home Hero Banner Manager
          </h2>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">
            Home မျက်နှာစာရှိ Promotion Banner ပုံများ၊ ခေါင်းစဉ်နှင့် ခလုတ်လင့်ခ်များကို စီမံပါ (Web &amp; APK တိုက်ရိုက် Sync ဖြစ်ပါမည်)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedDefaults()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.14] text-xs font-semibold text-[#FACC15] cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{seeding ? '...' : 'Sync Defaults'}</span>
          </button>
          <button
            type="button"
            onClick={handleAddBanner}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Banner</span>
          </button>
        </div>
      </div>

      <div className="space-y-3.5">
        {banners.map((banner, idx) => (
          <div
            key={banner.id}
            className="rounded-[22px] apple-glass-surface border border-white/[0.12] p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-1 rounded-lg apple-glass-yellow text-[#06070A] font-mono text-xs font-extrabold">
                  Slide #{idx + 1}
                </span>
                <span className="text-xs font-mono text-[#94A3B8]">{banner.id}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0 || savingId !== null}
                  onClick={() => void handleMove(idx, -1)}
                  aria-label="Move up"
                  className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#CBD5E1] disabled:opacity-35 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === banners.length - 1 || savingId !== null}
                  onClick={() => void handleMove(idx, 1)}
                  aria-label="Move down"
                  className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#CBD5E1] disabled:opacity-35 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={savingId === banner.id}
                  onClick={() => void handleSaveOne(banner, idx)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {savingId === banner.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save Banner</span>
                </button>
                <button
                  type="button"
                  disabled={savingId === banner.id}
                  onClick={() => void handleDeleteOne(banner)}
                  aria-label="Delete banner"
                  className="p-2 rounded-xl bg-red-500/12 border border-red-500/25 text-red-400 hover:bg-red-500/25 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-start">
              <div className="sm:col-span-4 space-y-2">
                <div className="aspect-[16/9] rounded-xl overflow-hidden bg-black/70 border border-white/[0.12]">
                  {banner.imageUrl ? (
                    <SmartImage
                      src={banner.imageUrl}
                      alt={banner.title}
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.14] text-xs font-semibold text-[#FACC15] cursor-pointer">
                  {uploadingId === banner.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Upload Banner Image</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleUploadImage(idx, f);
                    }}
                  />
                </label>
              </div>

              <div className="sm:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-[#94A3B8] mb-1">Kicker Badge</label>
                  <input
                    type="text"
                    value={banner.kicker}
                    onChange={(e) => handleFieldChange(idx, 'kicker', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#FACC15] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#94A3B8] mb-1">CTA Label</label>
                  <input
                    type="text"
                    value={banner.ctaLabel}
                    onChange={(e) => handleFieldChange(idx, 'ctaLabel', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-[#94A3B8] mb-1">Headline Title</label>
                  <input
                    type="text"
                    value={banner.title}
                    onChange={(e) => handleFieldChange(idx, 'title', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#94A3B8] mb-1">Target Page</label>
                  <select
                    value={banner.targetView || 'games'}
                    onChange={(e) =>
                      handleFieldChange(
                        idx,
                        'targetView',
                        e.target.value as HeroBannerConfig['targetView']
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#0D0F15] border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                  >
                    <option value="games">All Games Catalog</option>
                    <option value="wallet">Wallet Top Up</option>
                    <option value="platforms">Install / Platforms</option>
                    <option value="home">Home</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-[#94A3B8] mb-1">Image URL</label>
                  <input
                    type="text"
                    value={banner.imageUrl}
                    onChange={(e) => handleFieldChange(idx, 'imageUrl', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#CBD5E1] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
