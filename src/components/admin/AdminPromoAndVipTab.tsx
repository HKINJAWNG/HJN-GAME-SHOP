import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Loader2,
  Percent,
  Plus,
  Tag,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from 'lucide-react';
import {
  deletePromoCodeInFirestore,
  savePromoCodeInFirestore,
  subscribePromoCodesForAdmin,
  togglePromoCodeActiveInFirestore,
} from '../../services/firestoreShopService';
import { syncAllPromoCodesToServer } from '../../services/authResetService';
import { PromoCodeRecord } from '../../types/shop';
import { VIP_TIERS } from '../../utils/vipTier';
import { ToastVariant } from '../DynamicToast';
import { playErrorSound, playNotificationSound, playTopUpSuccessSound } from '../../utils/soundEffects';

interface AdminPromoAndVipTabProps {
  onToast: (variant: ToastVariant, title: string, description?: string) => void;
}

export const AdminPromoAndVipTab: React.FC<AdminPromoAndVipTabProps> = ({ onToast }) => {
  const [promoCodes, setPromoCodes] = useState<PromoCodeRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [codeInput, setCodeInput] = useState('');
  const [discountType, setDiscountType] = useState<'fixed_mmk' | 'percent'>('fixed_mmk');
  const [discountValue, setDiscountValue] = useState('500');
  const [minOrderMmk, setMinOrderMmk] = useState('3000');
  const [maxUses, setMaxUses] = useState('100');
  const [expiresAt, setExpiresAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  useEffect(() => {
    let syncedOnce = false;
    const unsub = subscribePromoCodesForAdmin(
      (items) => {
        setPromoCodes(items);
        setLoading(false);
        if (!syncedOnce) {
          syncedOnce = true;
          void syncAllPromoCodesToServer(items);
        }
      },
      () => {
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = codeInput
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 3) {
      playErrorSound();
      onToast('error', 'Promo Code သည် အနည်းဆုံး ၃ လုံး (A-Z, 0-9) ရှိရပါမည်');
      return;
    }

    const val = Math.round(Number(discountValue) || 0);
    if (discountType === 'percent' && (val < 1 || val > 95)) {
      playErrorSound();
      onToast('error', 'Discount % သည် 1% မှ 95% အတွင်း ဖြစ်ရပါမည်');
      return;
    }
    if (discountType === 'fixed_mmk' && val < 50) {
      playErrorSound();
      onToast('error', 'Discount ငွေပမာဏ အနည်းဆုံး 50 Ks ထည့်သွင်းပါ');
      return;
    }

    setSaving(true);
    try {
      const saved = await savePromoCodeInFirestore({
        code: cleanCode,
        discountType,
        discountValue: val,
        minOrderMmk: Math.max(0, Math.round(Number(minOrderMmk) || 0)),
        maxUses: Math.max(1, Math.round(Number(maxUses) || 1)),
        expiresAt: expiresAt.trim() ? new Date(`${expiresAt}T23:59:59`).toISOString() : undefined,
        active: true,
      });
      playTopUpSuccessSound();
      onToast(
        'success',
        `Promo Code ${saved.code} သိမ်းဆည်းပြီးပါပြီ`,
        saved.discountType === 'percent'
          ? `${saved.discountValue}% Off (Min ${saved.minOrderMmk.toLocaleString()} Ks)`
          : `${saved.discountValue.toLocaleString()} Ks Off (Min ${saved.minOrderMmk.toLocaleString()} Ks)`
      );
      setCodeInput('');
      setExpiresAt('');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Promo Code သိမ်းဆည်း၍မရပါ');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (promo: PromoCodeRecord) => {
    setBusyCode(promo.code);
    try {
      await togglePromoCodeActiveInFirestore(promo);
      playNotificationSound();
      onToast(
        'info',
        `${promo.code} ကို ${promo.active ? 'ပိတ်' : 'ဖွင့်'} ထားပြီးပါပြီ`
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Status ပြောင်း၍မရပါ');
    } finally {
      setBusyCode(null);
    }
  };

  const handleDelete = async (code: string) => {
    setBusyCode(code);
    try {
      await deletePromoCodeInFirestore(code);
      playNotificationSound();
      onToast('info', `Promo Code ${code} ကို ဖျက်လိုက်ပါပြီ`);
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'ဖျက်၍မရပါ');
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Create Promo Code Card */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl apple-glass-yellow text-[#06070A] flex items-center justify-center shrink-0">
              <Tag className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                Promo Code ဖန်တီးရန် &amp; စီမံရန်
              </h2>
              <p className="text-[11px] text-[#94A3B8]">
                Checkout တွင် ဝယ်ယူသူများ Promo Code ရိုက်ထည့်၍ Discount ရယူနိုင်သည်
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-[#FACC15] tabular-nums">
            Active: {promoCodes.filter((p) => p.active).length} / {promoCodes.length}
          </span>
        </div>

        <form onSubmit={handleSavePromo} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label htmlFor="promo-code-input" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              Promo Code (A-Z, 0-9)
            </label>
            <input
              id="promo-code-input"
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="ဥပမာ: HJN500 သို့မဟုတ် VIP10"
              maxLength={32}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] font-mono text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="promo-type-select" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              Discount အမျိုးအစား
            </label>
            <select
              id="promo-type-select"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'fixed_mmk' | 'percent')}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-black/60 border border-white/[0.14] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] focus:outline-none"
            >
              <option value="fixed_mmk">Fixed MMK (ကျပ်ပမာဏ လျှော့ပေးရန်)</option>
              <option value="percent">Percent % (ရာခိုင်နှုန်း လျှော့ပေးရန်)</option>
            </select>
          </div>

          <div>
            <label htmlFor="promo-val-input" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              {discountType === 'percent' ? 'Discount (%)' : 'Discount ပမာဏ (Ks)'}
            </label>
            <div className="relative">
              <input
                id="promo-val-input"
                type="number"
                min={1}
                max={discountType === 'percent' ? 95 : 5000000}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] font-mono text-xs sm:text-sm text-[#F8FAFC] focus:outline-none tabular-nums"
              />
              {discountType === 'percent' && (
                <Percent className="w-3.5 h-3.5 text-[#FACC15] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
            </div>
          </div>

          <div>
            <label htmlFor="promo-min-input" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              အနည်းဆုံး ဝယ်ယူရမည့် ငွေ (Min Ks)
            </label>
            <input
              id="promo-min-input"
              type="number"
              min={0}
              value={minOrderMmk}
              onChange={(e) => setMinOrderMmk(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] font-mono text-xs sm:text-sm text-[#F8FAFC] focus:outline-none tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="promo-max-input" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              အများဆုံး သုံးနိုင်သည့် အကြိမ် (Max Uses)
            </label>
            <input
              id="promo-max-input"
              type="number"
              min={1}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] font-mono text-xs sm:text-sm text-[#F8FAFC] focus:outline-none tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="promo-exp-input" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              သက်တမ်းကုန်ရက် (Optional)
            </label>
            <input
              id="promo-exp-input"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] font-mono text-xs sm:text-sm text-[#F8FAFC] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2.5 rounded-xl apple-glass-yellow text-xs sm:text-sm font-extrabold text-[#06070A] inline-flex items-center justify-center gap-2 hover:brightness-110 cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>Promo Code သိမ်းဆည်းမည်</span>
            </button>
          </div>
        </form>
      </div>

      {/* Promo Codes List */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
            Promo Code စာရင်း ({promoCodes.length})
          </h3>
        </div>

        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-[#FACC15]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Promo Code များ ဖတ်ယူနေပါသည်...</span>
          </div>
        ) : promoCodes.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#94A3B8]">
            Promo Code မရှိသေးပါ — အထက်ပါ Form မှ အသစ်ဖန်တီးနိုင်ပါသည်။
          </div>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {promoCodes.map((p) => {
              const pctUsed = Math.min(100, Math.round((p.usedCount / Math.max(1, p.maxUses)) * 100));
              const isBusy = busyCode === p.code;
              return (
                <div
                  key={p.code}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02]"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-extrabold text-[#FACC15]">
                        {p.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          p.active
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                            : 'bg-white/[0.06] text-[#94A3B8] border-white/[0.14]'
                        }`}
                      >
                        {p.active ? 'ACTIVE' : 'PAUSED'}
                      </span>
                      <span className="text-xs font-bold text-[#F8FAFC] tabular-nums">
                        {p.discountType === 'percent'
                          ? `${p.discountValue}% Off`
                          : `-${p.discountValue.toLocaleString()} Ks`}
                      </span>
                    </div>

                    <div className="text-[11px] text-[#94A3B8] flex items-center gap-3 flex-wrap tabular-nums">
                      <span>Min Order: {p.minOrderMmk.toLocaleString()} Ks</span>
                      <span>
                        Used: {p.usedCount} / {p.maxUses} ({pctUsed}%)
                      </span>
                      {p.expiresAt && (
                        <span>Expires: {new Date(p.expiresAt).toLocaleDateString('en-GB')}</span>
                      )}
                    </div>

                    <div className="h-1.5 max-w-xs rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full bg-[#FACC15] rounded-full transition-all"
                        style={{ width: `${pctUsed}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggle(p)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] text-xs font-semibold text-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {p.active ? (
                        <>
                          <ToggleRight className="w-4 h-4 text-emerald-400" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <ToggleLeft className="w-4 h-4 text-[#94A3B8]" />
                          <span>Enable</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(p.code)}
                      aria-label={`Delete ${p.code}`}
                      className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-red-500/12 border border-red-500/30 hover:border-red-400 text-red-300 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* VIP Tiers Overview Reference */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Crown className="w-4 h-4 text-[#FACC15]" />
          <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
            VIP Loyalty Tiers (Auto Cashback Multiplier)
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {VIP_TIERS.map((tier) => (
            <div
              key={tier.id}
              className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${tier.badgeColorClass}`}>
                  {tier.labelMm}
                </span>
                <span className="font-mono text-xs font-extrabold text-[#FACC15] tabular-nums">
                  {tier.pointsMultiplier}x pts
                </span>
              </div>
              <div className="text-[11px] text-[#CBD5E1] tabular-nums">
                Lifetime Spend: {tier.minSpentMmk.toLocaleString()} Ks+
              </div>
              <div className="text-[10px] text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>{tier.perkText}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
