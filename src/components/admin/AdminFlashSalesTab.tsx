import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Loader2,
  Pencil,
  Plus,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  deleteFlashSaleInFirestore,
  saveFlashSaleInFirestore,
  subscribeAllFlashSalesForAdmin,
  toggleFlashSaleActiveInFirestore,
} from '../../services/firestoreShopService';
import { syncAllFlashSalesToServer } from '../../services/authResetService';
import { FlashSaleRecord, GameProduct } from '../../types/shop';
import { ToastVariant } from '../DynamicToast';
import {
  playErrorSound,
  playNotificationSound,
  playTopUpSuccessSound,
} from '../../utils/soundEffects';

interface AdminFlashSalesTabProps {
  gamesCatalog: GameProduct[];
  onToast: (variant: ToastVariant, title: string, description?: string) => void;
}

function toDatetimeLocalValue(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (!Number.isFinite(date.getTime())) return '';
  const tzOffsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

function defaultStartsAtLocal(): string {
  return toDatetimeLocalValue(new Date().toISOString());
}

function defaultEndsAtLocal(): string {
  return toDatetimeLocalValue(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString());
}

export const AdminFlashSalesTab: React.FC<AdminFlashSalesTabProps> = ({
  gamesCatalog,
  onToast,
}) => {
  const [sales, setSales] = useState<FlashSaleRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const firstGame = gamesCatalog[0];
  const firstPkg = firstGame?.packages[0];

  const [editingId, setEditingId] = useState<string>('');
  const [gameId, setGameId] = useState<string>(firstGame?.id ?? 'mlbb');
  const [packageId, setPackageId] = useState<string>(firstPkg?.id ?? '');
  const [salePriceInput, setSalePriceInput] = useState<string>(
    firstPkg ? String(Math.max(100, Math.round(firstPkg.priceMmk * 0.85))) : '4500'
  );
  const [totalStockInput, setTotalStockInput] = useState<string>('50');
  const [startsAtInput, setStartsAtInput] = useState<string>(defaultStartsAtLocal);
  const [endsAtInput, setEndsAtInput] = useState<string>(defaultEndsAtLocal);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const selectedGame = useMemo(
    () => gamesCatalog.find((g) => g.id === gameId) ?? gamesCatalog[0],
    [gamesCatalog, gameId]
  );

  const availablePackages = useMemo(
    () => selectedGame?.packages ?? [],
    [selectedGame]
  );

  const selectedPackage = useMemo(
    () => availablePackages.find((p) => p.id === packageId) ?? availablePackages[0],
    [availablePackages, packageId]
  );

  useEffect(() => {
    let syncedOnce = false;
    const unsub = subscribeAllFlashSalesForAdmin(
      (items) => {
        setSales(items);
        setLoading(false);
        if (!syncedOnce) {
          syncedOnce = true;
          void syncAllFlashSalesToServer(items);
        }
      },
      () => {
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const handleGameChange = (nextGameId: string) => {
    setGameId(nextGameId);
    const g = gamesCatalog.find((item) => item.id === nextGameId);
    const pkg = g?.packages[0];
    if (pkg) {
      setPackageId(pkg.id);
      if (!editingId) {
        setSalePriceInput(String(Math.max(100, Math.round(pkg.priceMmk * 0.85))));
      }
    } else {
      setPackageId('');
    }
  };

  const handlePackageChange = (nextPkgId: string) => {
    setPackageId(nextPkgId);
    const pkg = availablePackages.find((p) => p.id === nextPkgId);
    if (pkg && !editingId) {
      setSalePriceInput(String(Math.max(100, Math.round(pkg.priceMmk * 0.85))));
    }
  };

  const handleEditSale = (sale: FlashSaleRecord) => {
    setEditingId(sale.id);
    setGameId(sale.gameId);
    setPackageId(sale.packageId);
    setSalePriceInput(String(sale.salePriceMmk));
    setTotalStockInput(String(sale.totalStock));
    setStartsAtInput(toDatetimeLocalValue(sale.startsAt));
    setEndsAtInput(toDatetimeLocalValue(sale.endsAt));
  };

  const resetForm = () => {
    setEditingId('');
    const pkg = selectedGame?.packages[0];
    if (pkg) {
      setPackageId(pkg.id);
      setSalePriceInput(String(Math.max(100, Math.round(pkg.priceMmk * 0.85))));
    }
    setTotalStockInput('50');
    setStartsAtInput(defaultStartsAtLocal());
    setEndsAtInput(defaultEndsAtLocal());
  };

  const handleSaveSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGame || !selectedPackage) {
      playErrorSound();
      onToast('error', 'Game နှင့် Package ကို ရွေးချယ်ပါ');
      return;
    }

    const salePriceMmk = Math.round(Number(salePriceInput) || 0);
    const originalPriceMmk = selectedPackage.priceMmk;
    if (salePriceMmk < 100 || salePriceMmk >= originalPriceMmk) {
      playErrorSound();
      onToast(
        'error',
        `Flash Sale ဈေးနှုန်းသည် 100 Ks မှ ${(originalPriceMmk - 1).toLocaleString()} Ks အတွင်း ဖြစ်ရပါမည်`
      );
      return;
    }

    const totalStock = Math.max(1, Math.round(Number(totalStockInput) || 1));
    const startMs = new Date(startsAtInput).getTime();
    const endMs = new Date(endsAtInput).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      playErrorSound();
      onToast('error', 'Ends At အချိန်သည် Starts At ထက် နောက်ကျရပါမည်');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveFlashSaleInFirestore({
        id: editingId || undefined,
        gameId: selectedGame.id,
        packageId: selectedPackage.id,
        packageLabel: selectedPackage.label,
        originalPriceMmk,
        salePriceMmk,
        totalStock,
        startsAt: new Date(startMs).toISOString(),
        endsAt: new Date(endMs).toISOString(),
        active: true,
      });
      playTopUpSuccessSound();
      onToast(
        'success',
        `Flash Sale ${saved.id} သိမ်းဆည်းပြီးပါပြီ`,
        `${selectedGame.title} · ${selectedPackage.label} → ${salePriceMmk.toLocaleString()} Ks`
      );
      resetForm();
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Flash Sale သိမ်းဆည်း၍မရပါ');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (sale: FlashSaleRecord) => {
    setBusyId(sale.id);
    try {
      await toggleFlashSaleActiveInFirestore(sale);
      playNotificationSound();
      onToast(
        'info',
        `${sale.packageLabel} Flash Deal ကို ${sale.active ? 'ပိတ်' : 'ဖွင့်'} လိုက်ပါပြီ`
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Status ပြောင်း၍မရပါ');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (saleId: string) => {
    setBusyId(saleId);
    try {
      await deleteFlashSaleInFirestore(saleId);
      if (editingId === saleId) resetForm();
      playNotificationSound();
      onToast('info', `Flash Sale ${saleId} ကို ဖျက်လိုက်ပါပြီ`);
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'ဖျက်၍မရပါ');
    } finally {
      setBusyId(null);
    }
  };

  const originalPrice = selectedPackage?.priceMmk ?? 0;
  const parsedSale = Math.round(Number(salePriceInput) || 0);
  const discountPct =
    originalPrice > 0 && parsedSale > 0 && parsedSale < originalPrice
      ? Math.round(((originalPrice - parsedSale) / originalPrice) * 100)
      : 0;

  return (
    <div className="space-y-4">
      {/* Create / Edit Flash Sale Card */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl apple-glass-yellow text-[#06070A] flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                Flash Sales &amp; Limited-Time Deals
              </h2>
              <p className="text-[11px] text-[#94A3B8]">
                HomePage နှင့် Shop တွင် Countdown + Stock ကန့်သတ်ချက်ဖြင့် အထူးလျှော့ဈေး တင်နိုင်သည်
              </p>
            </div>
          </div>

          <span className="text-xs font-mono text-[#FACC15] tabular-nums">
            Active: {sales.filter((s) => s.active).length} / {sales.length}
          </span>
        </div>

        <form onSubmit={handleSaveSale} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label htmlFor="flash-game-select" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              Game ရွေးချယ်ရန်
            </label>
            <select
              id="flash-game-select"
              value={gameId}
              onChange={(e) => handleGameChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-black/60 border border-white/[0.14] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] focus:outline-none"
            >
              {gamesCatalog.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flash-pkg-select" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              Package ရွေးချယ်ရန်
            </label>
            <select
              id="flash-pkg-select"
              value={selectedPackage?.id ?? ''}
              onChange={(e) => handlePackageChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-black/60 border border-white/[0.14] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] focus:outline-none"
            >
              {availablePackages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.priceMmk.toLocaleString()} Ks)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flash-sale-price" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              Flash Sale ဈေး (မူရင်း: {originalPrice.toLocaleString()} Ks)
              {discountPct > 0 ? ` · -${discountPct}%` : ''}
            </label>
            <input
              id="flash-sale-price"
              type="number"
              min={100}
              max={Math.max(100, originalPrice - 1)}
              value={salePriceInput}
              onChange={(e) => setSalePriceInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] font-mono text-xs sm:text-sm text-[#FACC15] font-bold focus:outline-none tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="flash-stock-input" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              စုစုပေါင်း Stock အရေအတွက် (Total Stock)
            </label>
            <input
              id="flash-stock-input"
              type="number"
              min={1}
              max={100000}
              value={totalStockInput}
              onChange={(e) => setTotalStockInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] font-mono text-xs sm:text-sm text-[#F8FAFC] focus:outline-none tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="flash-starts-input" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              စတင်မည့်အချိန် (Starts At)
            </label>
            <input
              id="flash-starts-input"
              type="datetime-local"
              value={startsAtInput}
              onChange={(e) => setStartsAtInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] font-mono text-xs text-[#F8FAFC] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="flash-ends-input" className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              ကုန်ဆုံးမည့်အချိန် (Ends At)
            </label>
            <input
              id="flash-ends-input"
              type="datetime-local"
              value={endsAtInput}
              onChange={(e) => setEndsAtInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] font-mono text-xs text-[#F8FAFC] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-end gap-2 pt-1">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[44px] px-4 py-2 rounded-xl apple-glass-panel border border-white/[0.14] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2.5 rounded-xl apple-glass-yellow text-xs sm:text-sm font-extrabold text-[#06070A] inline-flex items-center justify-center gap-2 hover:brightness-110 cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>{editingId ? 'Flash Sale ပြင်ဆင်သိမ်းဆည်းမည်' : 'Flash Sale အသစ်ဖန်တီးမည်'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Flash Sales List */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
            Flash Deals စာရင်း ({sales.length})
          </h3>
        </div>

        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-[#FACC15]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Flash Deals များ ဖတ်ယူနေပါသည်...</span>
          </div>
        ) : sales.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#94A3B8]">
            Flash Deal မရှိသေးပါ — အထက်ပါ Form မှ အထူးလျှော့ဈေး ဖန်တီးနိုင်ပါသည်။
          </div>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {sales.map((s) => {
              const gameTitle =
                gamesCatalog.find((g) => g.id === s.gameId)?.title ?? s.gameId.toUpperCase();
              const remaining = Math.max(0, s.totalStock - s.claimedCount);
              const pctClaimed = Math.min(
                100,
                Math.round((s.claimedCount / Math.max(1, s.totalStock)) * 100)
              );
              const nowMs = Date.now();
              const startsMs = new Date(s.startsAt).getTime();
              const endsMs = new Date(s.endsAt).getTime();
              const timeStatus =
                !s.active
                  ? 'PAUSED'
                  : remaining <= 0
                  ? 'SOLD OUT'
                  : nowMs > endsMs
                  ? 'EXPIRED'
                  : nowMs < startsMs
                  ? 'SCHEDULED'
                  : 'LIVE';
              const isBusy = busyId === s.id;

              return (
                <div
                  key={s.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02]"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-extrabold text-[#FACC15]">
                        {s.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          timeStatus === 'LIVE'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                            : timeStatus === 'SCHEDULED'
                            ? 'bg-sky-500/15 text-sky-300 border-sky-400/35'
                            : 'bg-white/[0.06] text-[#94A3B8] border-white/[0.14]'
                        }`}
                      >
                        {timeStatus}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-[#F8FAFC] truncate">
                        {gameTitle} · {s.packageLabel}
                      </span>
                    </div>

                    <div className="text-xs flex items-center gap-2.5 flex-wrap tabular-nums">
                      <span className="font-price font-extrabold text-[#FACC15]">
                        {s.salePriceMmk.toLocaleString()} Ks
                      </span>
                      <span className="font-price text-[#94A3B8] line-through">
                        {s.originalPriceMmk.toLocaleString()} Ks
                      </span>
                      <span className="text-[#CBD5E1]">
                        Stock: {remaining} / {s.totalStock} left ({s.claimedCount} claimed)
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] font-mono tabular-nums">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>
                        {new Date(s.startsAt).toLocaleString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        →{' '}
                        {new Date(s.endsAt).toLocaleString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div className="h-1.5 max-w-xs rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full bg-[#FACC15] rounded-full transition-all"
                        style={{ width: `${pctClaimed}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleEditSale(s)}
                      aria-label={`Edit ${s.id}`}
                      className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] text-[#CBD5E1] hover:text-[#FACC15] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggle(s)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] text-xs font-semibold text-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {s.active ? (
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
                      onClick={() => void handleDelete(s.id)}
                      aria-label={`Delete ${s.id}`}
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
    </div>
  );
};
