import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  LifeBuoy,
  Receipt,
  Wallet,
  X,
  Copy,
  Check,
  ChevronRight,
  Clock,
  CheckCircle2,
  Loader2,
  XCircle,
  Search,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { OrderRecord, WalletTransaction } from '../types/shop';
import { TransactionStatusBadge } from './TransactionStatusBadge';

interface OrdersViewProps {
  orders: OrderRecord[];
  transactions: WalletTransaction[];
  loadingUserData?: boolean;
  onBack: () => void;
  onGoToShop: () => void;
  onGoToWallet: () => void;
  onReportOrderIssue: (orderId: string) => void;
  onQuickReorder?: (order: OrderRecord) => void;
}

type StatusFilter = 'all' | 'pending' | 'processing' | 'completed' | 'cancelled';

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

function normalizeStatusBucket(status: string): Exclude<StatusFilter, 'all'> {
  if (status === 'Pending') return 'pending';
  if (status === 'Processing') return 'processing';
  if (status === 'Delivered' || status === 'Completed') return 'completed';
  return 'cancelled';
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  transactions,
  loadingUserData = false,
  onBack,
  onGoToShop,
  onGoToWallet,
  onReportOrderIssue,
  onQuickReorder,
}) => {
  const [activeTab, setActiveTab] = useState<'orders' | 'wallet'>('orders');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [selectedTx, setSelectedTx] = useState<WalletTransaction | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [copiedInlineKey, setCopiedInlineKey] = useState<string | null>(null);

  const handleCopyInline = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedInlineKey(key);
      window.setTimeout(() => {
        setCopiedInlineKey((prev) => (prev === key ? null : prev));
      }, 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyOrderId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyReceiptSummary = async (order: OrderRecord) => {
    const lines = [
      'HJN GAME SHOP · Order Receipt',
      `Order ID: ${order.id}`,
      `Game: ${order.gameTitle}`,
      `Item: ${order.packageLabel}${order.quantity > 1 ? ` x${order.quantity}` : ''}`,
      `Player ID: ${order.playerId}${order.zoneId ? ` (${order.zoneId})` : ''}`,
      ...(order.playerName ? [`Player Name: ${order.playerName}`] : []),
      ...(order.serverRegion ? [`Server: ${order.serverRegion}`] : []),
      ...(order.promoCode && order.discountMmk
        ? [`Promo (${order.promoCode}): -${order.discountMmk.toLocaleString()} Ks`]
        : []),
      `Paid: ${order.priceMmk.toLocaleString()} Ks`,
      `Status: ${order.status}`,
      `Date: ${formatDateTime(order.createdAt)}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const activeRecordsCount = useMemo(() => {
    const source = activeTab === 'orders' ? orders : transactions;
    const counts = {
      all: source.length,
      pending: 0,
      processing: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const item of source) {
      const bucket = normalizeStatusBucket(item.status);
      counts[bucket] += 1;
    }
    return counts;
  }, [activeTab, orders, transactions]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      if (statusFilter !== 'all' && normalizeStatusBucket(ord.status) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ord.id.toLowerCase().includes(q) ||
        ord.gameTitle.toLowerCase().includes(q) ||
        ord.packageLabel.toLowerCase().includes(q) ||
        ord.playerId.toLowerCase().includes(q) ||
        (ord.playerName || '').toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, searchQuery]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (statusFilter !== 'all' && normalizeStatusBucket(tx.status) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tx.id.toLowerCase().includes(q) ||
        tx.method.toLowerCase().includes(q) ||
        tx.referenceCode.toLowerCase().includes(q)
      );
    });
  }, [transactions, statusFilter, searchQuery]);

  const filterButtons: {
    id: StatusFilter;
    label: string;
    count: number;
    icon?: React.ComponentType<{ className?: string }>;
    activeAccentClass: string;
    idleAccentClass: string;
  }[] = [
    {
      id: 'all',
      label: 'All',
      count: activeRecordsCount.all,
      activeAccentClass: 'apple-glass-yellow text-[#06070A] font-bold',
      idleAccentClass: 'text-[#CBD5E1] hover:text-[#FACC15] hover:bg-white/[0.04]',
    },
    {
      id: 'pending',
      label: 'Pending',
      count: activeRecordsCount.pending,
      icon: Clock,
      activeAccentClass: 'bg-amber-400/20 text-[#FACC15] border border-amber-400/45 font-bold',
      idleAccentClass: 'text-[#94A3B8] hover:text-[#FACC15] hover:bg-amber-400/[0.06]',
    },
    {
      id: 'processing',
      label: 'Processing',
      count: activeRecordsCount.processing,
      icon: Loader2,
      activeAccentClass: 'bg-sky-400/20 text-sky-300 border border-sky-400/45 font-bold',
      idleAccentClass: 'text-[#94A3B8] hover:text-sky-300 hover:bg-sky-400/[0.06]',
    },
    {
      id: 'completed',
      label: 'Completed',
      count: activeRecordsCount.completed,
      icon: CheckCircle2,
      activeAccentClass: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45 font-bold',
      idleAccentClass: 'text-[#94A3B8] hover:text-emerald-300 hover:bg-emerald-400/[0.06]',
    },
    {
      id: 'cancelled',
      label: 'Cancelled',
      count: activeRecordsCount.cancelled,
      icon: XCircle,
      activeAccentClass: 'bg-rose-500/20 text-rose-300 border border-rose-400/45 font-bold',
      idleAccentClass: 'text-[#94A3B8] hover:text-rose-300 hover:bg-rose-400/[0.06]',
    },
  ];

  const handleSwitchTab = (tab: 'orders' | 'wallet') => {
    setActiveTab(tab);
    setStatusFilter('all');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
      {/* Apple Yellow Glass Header Card */}
      <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="နောက်သို့"
            className="w-10 h-10 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#06070A]" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-bold text-[#06070A] truncate">
              Order &amp; ငွေဖြည့်မှတ်တမ်း Holder
            </h1>
            <p className="text-xs text-[#06070A]/80 truncate">
              Order History &amp; Wallet Top-Up Records
            </p>
          </div>
        </div>
        <span className="font-mono text-xs font-bold px-3 py-1.5 rounded-lg bg-black/15 tabular-nums whitespace-nowrap shrink-0">
          {orders.length + transactions.length} Total
        </span>
      </div>

      {/* Apple Segmented Tab Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl apple-glass-surface border border-white/[0.12]">
        <button
          type="button"
          onClick={() => handleSwitchTab('orders')}
          className={`inline-flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'orders'
              ? 'apple-glass-yellow text-[#06070A] font-bold'
              : 'text-[#94A3B8] hover:text-[#FACC15]'
          }`}
        >
          <Receipt className="w-4 h-4 shrink-0" />
          <span className="tabular-nums">Order မှတ်တမ်း ({orders.length})</span>
        </button>
        <button
          type="button"
          onClick={() => handleSwitchTab('wallet')}
          className={`inline-flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'wallet'
              ? 'apple-glass-yellow text-[#06070A] font-bold'
              : 'text-[#94A3B8] hover:text-[#FACC15]'
          }`}
        >
          <Wallet className="w-4 h-4 shrink-0" />
          <span className="tabular-nums">ငွေဖြည့်မှတ်တမ်း ({transactions.length})</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#94A3B8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            activeTab === 'orders'
              ? 'Order ID / Game / Player ID ဖြင့် ရှာရန်...'
              : 'Transaction ID / Bank / Ref ဖြင့် ရှာရန်...'
          }
          aria-label="Search orders or transactions"
          className="w-full min-h-[44px] pl-11 pr-4 py-2.5 rounded-2xl apple-glass-surface border border-white/[0.12] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none transition-colors"
        />
      </div>

      {/* Status Filter Tabs Bar */}
      <div
        role="tablist"
        aria-label="Filter transactions by status"
        className="flex items-center gap-1 p-1 rounded-2xl apple-glass-surface border border-white/[0.12] overflow-x-auto"
      >
        {filterButtons.map((btn) => {
          const isActive = statusFilter === btn.id;
          const Icon = btn.icon;
          return (
            <button
              key={btn.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setStatusFilter(btn.id)}
              className={`flex-1 min-w-fit min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] ${
                isActive ? btn.activeAccentClass : `border border-transparent ${btn.idleAccentClass}`
              }`}
            >
              {Icon && (
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive && btn.id === 'processing' ? 'animate-spin' : ''
                  }`}
                />
              )}
              <span>{btn.label}</span>
              <span className="opacity-80">({btn.count})</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'orders' ? (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.14] p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                Game Order မှတ်တမ်း Holder
              </h2>
              <p className="text-[11px] sm:text-xs text-[#94A3B8]">
                Order တစ်ခုချင်းစီကို နှိပ်၍ အသေးစိတ် ပြေစာ ကြည့်ရှုနိုင်သည်
              </p>
            </div>
          </div>

          {loadingUserData && orders.length === 0 ? (
            <div className="space-y-2.5 animate-pulse" aria-busy="true" aria-label="Loading orders">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl apple-glass-panel border border-white/[0.08] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-3.5 w-28 rounded bg-white/[0.1]" />
                    <div className="h-5 w-20 rounded-full bg-white/[0.1]" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-4 w-44 rounded bg-white/[0.12]" />
                    <div className="h-4 w-16 rounded bg-white/[0.12]" />
                  </div>
                  <div className="h-3 w-36 rounded bg-white/[0.08]" />
                </div>
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="p-6 rounded-2xl apple-glass-panel border border-white/[0.1] text-center space-y-3">
              <p className="text-sm text-[#CBD5E1]">ဝယ်ယူထားသော Game Item မှတ်တမ်း မရှိသေးပါ။</p>
              <button
                type="button"
                onClick={onGoToShop}
                className="min-h-[44px] px-5 py-2.5 text-xs font-bold text-[#06070A] apple-glass-yellow rounded-xl cursor-pointer"
              >
                Game Item များ ဝယ်ယူမည်
              </button>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-6 rounded-2xl apple-glass-panel border border-white/[0.1] text-center space-y-2.5">
              <p className="text-xs sm:text-sm text-[#CBD5E1]">
                ရွေးချယ်ထားသော Status တွင် Order မှတ်တမ်း မရှိသေးပါ။
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="min-h-[40px] px-4 py-2 text-xs font-bold text-[#06070A] apple-glass-yellow rounded-xl cursor-pointer"
              >
                အားလုံးပြန်ကြည့်မည်
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredOrders.map((order) => {
                const isCancelled = order.status === 'Cancelled';
                const isCompleted = order.status === 'Delivered';
                const playerCopyVal = order.zoneId
                  ? `${order.playerId} (${order.zoneId})`
                  : order.playerId;
                return (
                  <div
                    key={order.id}
                    onClick={() => setSelectedOrder(order)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedOrder(order);
                      }
                    }}
                    className="p-3.5 sm:p-4 rounded-2xl apple-glass-panel border border-white/[0.1] hover:border-[#FACC15]/60 space-y-2.5 cursor-pointer transition-all"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0 text-xs">
                        <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                          {order.id}
                        </span>
                        <span className="text-[#64748B]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[11px] text-[#94A3B8] tabular-nums">
                          {formatDateTime(order.createdAt)}
                        </span>
                      </div>
                      <TransactionStatusBadge status={order.status} size="sm" />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                          {order.gameTitle} · {order.packageLabel}
                          {order.quantity > 1 ? ` x${order.quantity}` : ''}
                        </div>
                        {(order.voucherCode || order.promoCode) && (
                          <div className="text-[10px] font-mono text-emerald-400 truncate mt-0.5">
                            {order.voucherCode
                              ? `Voucher: ${order.voucherCode}`
                              : `Promo: ${order.promoCode}`}
                            {typeof order.discountMmk === 'number' && order.discountMmk > 0
                              ? ` (-${order.discountMmk.toLocaleString()} Ks)`
                              : ''}
                          </div>
                        )}
                      </div>
                      <span className="font-price text-xs sm:text-sm font-bold text-[#F8FAFC] whitespace-nowrap tabular-nums">
                        {order.priceMmk.toLocaleString()} Ks
                      </span>
                    </div>

                    {/* Inline 3-Step Live Status Stepper */}
                    {isCancelled ? (
                      <div className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-400/25 text-[11px] font-semibold text-rose-300">
                        Cancelled / Refunded
                        {order.cancelReason ? ` · ${order.cancelReason}` : ''}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 pt-0.5 text-[10px] font-semibold">
                        <span className="text-emerald-400 whitespace-nowrap">Submitted</span>
                        <span className="h-[2px] flex-1 rounded-full bg-emerald-400/80" />
                        <span
                          className={`whitespace-nowrap ${
                            isCompleted ? 'text-emerald-400' : 'text-[#FACC15]'
                          }`}
                        >
                          Processing
                        </span>
                        <span
                          className={`h-[2px] flex-1 rounded-full ${
                            isCompleted ? 'bg-emerald-400/80' : 'bg-white/[0.14]'
                          }`}
                        />
                        <span
                          className={`whitespace-nowrap ${
                            isCompleted ? 'text-emerald-400' : 'text-[#64748B]'
                          }`}
                        >
                          Completed
                        </span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-2 flex-wrap text-xs text-[#94A3B8]">
                      <span className="font-mono tabular-nums truncate">
                        {order.playerName ? `${order.playerName} · ` : ''}
                        ID: {order.playerId}
                        {order.zoneId ? ` (${order.zoneId})` : ''}
                      </span>

                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => void handleCopyInline(`ord-${order.id}`, order.id)}
                          aria-label="Copy Order ID"
                          className="min-h-[36px] px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[10px] font-semibold text-[#E2E8F0] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedInlineKey === `ord-${order.id}` ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>Order</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyInline(`pid-${order.id}`, playerCopyVal)}
                          aria-label="Copy Player ID"
                          className="min-h-[36px] px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[10px] font-semibold text-[#E2E8F0] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedInlineKey === `pid-${order.id}` ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>ID</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onReportOrderIssue(order.id)}
                          aria-label="Support for this order"
                          className="min-h-[36px] px-2.5 rounded-lg bg-yellow-400/10 hover:bg-yellow-400/20 border border-yellow-400/30 text-[10px] font-semibold text-[#FACC15] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LifeBuoy className="w-3 h-3" />
                          <span>Help</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="inline-flex items-center gap-0.5 text-[#FACC15] font-medium pl-1 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.14] p-4 sm:p-5 space-y-3.5">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
              Wallet ငွေဖြည့်မှတ်တမ်း Holder
            </h2>
            <p className="text-[11px] sm:text-xs text-[#94A3B8]">
              မှတ်တမ်းကို နှိပ်၍ ငွေလွှဲပြေစာနှင့် စစ်ဆေးမှုအခြေအနေ ကြည့်ရှုနိုင်သည်
            </p>
          </div>

          {transactions.length === 0 ? (
            <div className="p-6 rounded-2xl apple-glass-panel border border-white/[0.1] text-center space-y-3">
              <p className="text-sm text-[#CBD5E1]">Wallet ငွေဖြည့်သွင်းမှုမှတ်တမ်း မရှိသေးပါ။</p>
              <button
                type="button"
                onClick={onGoToWallet}
                className="min-h-[44px] px-5 py-2.5 text-xs font-bold text-[#06070A] apple-glass-yellow rounded-xl cursor-pointer"
              >
                Wallet ငွေဖြည့်မည်
              </button>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="p-6 rounded-2xl apple-glass-panel border border-white/[0.1] text-center space-y-2.5">
              <p className="text-xs sm:text-sm text-[#CBD5E1]">
                ရွေးချယ်ထားသော Status တွင် ငွေဖြည့်မှတ်တမ်း မရှိသေးပါ။
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="min-h-[40px] px-4 py-2 text-xs font-bold text-[#06070A] apple-glass-yellow rounded-xl cursor-pointer"
              >
                အားလုံးပြန်ကြည့်မည်
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTransactions.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelectedTx(tx)}
                  className="w-full min-h-[64px] p-3.5 sm:p-4 rounded-2xl apple-glass-panel border border-white/[0.1] hover:border-[#FACC15]/60 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {tx.receiptPreviewUrl ? (
                      <img
                        src={tx.receiptPreviewUrl}
                        alt="Receipt"
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-xl object-cover border border-yellow-400/35 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl apple-glass-yellow-tint border border-yellow-400/30 flex items-center justify-center shrink-0">
                        <Clock className="w-5 h-5 text-[#FACC15]" />
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                        {tx.method} · Ref {tx.referenceCode}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] text-[#94A3B8] tabular-nums">
                          {formatDateTime(tx.createdAt)}
                        </span>
                        <TransactionStatusBadge
                          status={tx.status}
                          size="sm"
                          etaHint={tx.status === 'Pending' ? '≤15m' : undefined}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-price text-sm font-extrabold text-[#FACC15] tabular-nums whitespace-nowrap">
                      +{tx.amountMmk.toLocaleString()} Ks
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Order Detail Holder Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
        >
          <div className="w-full max-w-md rounded-[24px] apple-glass-surface border border-white/[0.16] overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
              <h3 className="font-display text-sm font-extrabold">Order မှတ်တမ်း အသေးစိတ်</h3>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="ပိတ်မည်"
                className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-[#06070A]" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* 3-Step Live Order Progress Stepper */}
              <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1]">
                {selectedOrder.status === 'Cancelled' ? (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-rose-300 font-bold">
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>Order Cancelled &amp; Refunded</span>
                    </div>
                    <span className="font-mono text-[10px] text-[#94A3B8] tabular-nums">
                      {formatDateTime(selectedOrder.createdAt)}
                    </span>
                  </div>
                ) : (
                  (() => {
                    const isDelivered = selectedOrder.status === 'Delivered';
                    const steps = [
                      { label: 'Submitted', done: true, active: false },
                      { label: 'Processing', done: isDelivered, active: !isDelivered },
                      { label: 'Delivered', done: isDelivered, active: false },
                    ];
                    return (
                      <div className="grid grid-cols-3 gap-2 items-center text-center">
                        {steps.map((st, idx) => (
                          <div key={st.label} className="flex flex-col items-center gap-1.5 relative">
                            <span
                              className={`w-7 h-7 rounded-full flex items-center justify-center border text-[11px] font-bold ${
                                st.done
                                  ? 'bg-emerald-500 text-[#06070A] border-emerald-400'
                                  : st.active
                                  ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                                  : 'bg-white/[0.06] text-[#94A3B8] border-white/[0.15]'
                              }`}
                            >
                              {st.done ? (
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              ) : st.active ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <span
                              className={`text-[10px] font-bold ${
                                st.done
                                  ? 'text-emerald-300'
                                  : st.active
                                  ? 'text-[#FACC15]'
                                  : 'text-[#94A3B8]'
                              }`}
                            >
                              {st.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })()
                )}
              </div>

              <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1] space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Order ID</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                      {selectedOrder.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyOrderId(selectedOrder.id)}
                      className="text-[#94A3B8] hover:text-[#FACC15] cursor-pointer p-1"
                      aria-label="Order ID ကူးယူမည်"
                    >
                      {copiedId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Game</span>
                  <span className="font-semibold text-[#F8FAFC]">{selectedOrder.gameTitle}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Item</span>
                  <span className="font-semibold text-[#F8FAFC]">
                    {selectedOrder.packageLabel}
                    {selectedOrder.quantity > 1 ? ` x${selectedOrder.quantity}` : ''}
                  </span>
                </div>
                {selectedOrder.flashSaleId && (
                  <div className="flex items-center justify-between gap-2 text-[#FACC15]">
                    <span className="inline-flex items-center gap-1">
                      <Zap className="w-3 h-3" />
                      <span>Flash Deal</span>
                    </span>
                    <span className="font-mono text-[11px] font-bold">{selectedOrder.flashSaleId}</span>
                  </div>
                )}
                {selectedOrder.playerName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8]">Player Name</span>
                    <span className="font-semibold text-emerald-400">
                      {selectedOrder.playerName}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Player ID</span>
                  <span className="font-mono text-[#F8FAFC] tabular-nums">
                    {selectedOrder.playerId}
                    {selectedOrder.zoneId ? ` (${selectedOrder.zoneId})` : ''}
                  </span>
                </div>
                {selectedOrder.serverRegion && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8]">Server</span>
                    <span className="text-[#CBD5E1]">{selectedOrder.serverRegion}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">အခြေအနေ</span>
                  <TransactionStatusBadge status={selectedOrder.status} size="md" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">အချိန်</span>
                  <span className="text-[#CBD5E1] tabular-nums">
                    {formatDateTime(selectedOrder.createdAt)}
                  </span>
                </div>
                {selectedOrder.promoCode && selectedOrder.discountMmk ? (
                  <div className="flex items-center justify-between gap-2 text-emerald-300">
                    <span>Promo ({selectedOrder.promoCode})</span>
                    <span className="font-price font-extrabold tabular-nums">
                      -{selectedOrder.discountMmk.toLocaleString()} Ks
                    </span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
                  <span className="text-[#94A3B8]">ပေးချေပြီးငွေ</span>
                  <span className="font-price text-sm font-extrabold text-[#FACC15] tabular-nums">
                    {selectedOrder.priceMmk.toLocaleString()} Ks
                  </span>
                </div>
              </div>

              {selectedOrder.status === 'Cancelled' && selectedOrder.cancelReason && (
                <div className="p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-[11px] text-red-300 leading-relaxed">
                  ပယ်ဖျက်သည့်အကြောင်းအရင်း: {selectedOrder.cancelReason} (ငွေပြန်အမ်းပြီး)
                </div>
              )}

              <div className="space-y-2">
                {onQuickReorder && (
                  <button
                    type="button"
                    onClick={() => {
                      const ord = selectedOrder;
                      setSelectedOrder(null);
                      onQuickReorder(ord);
                    }}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Re-Order (ထပ်ဝယ်မည်)</span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyReceiptSummary(selectedOrder)}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl apple-glass-panel border border-white/[0.14] hover:border-[#FACC15]/60 text-xs font-semibold text-[#F8FAFC] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {copiedReceipt ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copied Receipt</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#FACC15]" />
                        <span>Copy Receipt Summary</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const oid = selectedOrder.id;
                      setSelectedOrder(null);
                      onReportOrderIssue(oid);
                    }}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl border border-yellow-400/35 text-xs font-semibold text-[#FACC15] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <LifeBuoy className="w-3.5 h-3.5" />
                    <span>Support မေးရန်</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Wallet Top-Up Detail Holder Modal */}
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
                className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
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

              <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1] space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Transaction ID</span>
                  <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                    {selectedTx.id}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">ဘဏ်</span>
                  <span className="font-semibold text-[#F8FAFC]">{selectedTx.method}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Payment Order ID / Ref</span>
                  <span className="font-mono text-[#F8FAFC] tabular-nums">
                    {selectedTx.referenceCode}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">အခြေအနေ</span>
                  <TransactionStatusBadge
                    status={selectedTx.status}
                    size="md"
                    etaHint={selectedTx.status === 'Pending' ? 'Admin စစ်ဆေးနေဆဲ' : undefined}
                  />
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
                  <span className="text-[#94A3B8]">ပမာဏ</span>
                  <span className="font-price text-base font-extrabold text-[#FACC15] tabular-nums">
                    +{selectedTx.amountMmk.toLocaleString()} Ks
                  </span>
                </div>
              </div>

              {(selectedTx.status === 'Rejected' || selectedTx.status === 'Cancelled') &&
                selectedTx.rejectReason && (
                  <div className="p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-[11px] text-red-300 leading-relaxed">
                    အကြောင်းအရင်း: {selectedTx.rejectReason}
                  </div>
                )}

              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="w-full min-h-[44px] py-2.5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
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
