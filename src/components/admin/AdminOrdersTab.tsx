import React from 'react';
import { Ban, Copy, ExternalLink, Eye, Search, Trash2 } from 'lucide-react';
import { GameProduct, OrderRecord } from '../../types/shop';

type AdminOrderRecord = OrderRecord & {
  uid: string;
  accountId?: string;
  userName?: string;
};

interface AdminOrdersTabProps {
  filteredOrders: AdminOrderRecord[];
  gamesCatalog: GameProduct[];
  orderSearch: string;
  actionOrderId: string | null;
  onChangeSearch: (value: string) => void;
  onRequestPurgeAll: () => void;
  onSelectOrderDetail: (order: AdminOrderRecord) => void;
  onToggleOrderStatus: (order: AdminOrderRecord) => void;
  onCancelOrder: (order: AdminOrderRecord) => void;
  getMmkShopUrlForGame: (gameId: string, mmkSlug?: string) => string;
  formatDateTime: (iso?: string) => string;
  onCopiedIdNotice: (gameTitle: string, idStr: string) => void;
}

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({
  filteredOrders,
  gamesCatalog,
  orderSearch,
  actionOrderId,
  onChangeSearch,
  onRequestPurgeAll,
  onSelectOrderDetail,
  onToggleOrderStatus,
  onCancelOrder,
  getMmkShopUrlForGame,
  formatDateTime,
  onCopiedIdNotice,
}) => {
  return (
    <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-white/[0.08] flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
            Customer Game Orders ({filteredOrders.length})
          </h2>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">
            Order ID, Date, Player ID &amp; Server ID စစ်ဆေးခြင်းနှင့် Cancel &amp; Refund စီမံခန့်ခွဲခြင်း
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={orderSearch}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Search Order ID, Game, Player ID..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onRequestPurgeAll}
            className="px-3 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/35 text-[11px] font-bold text-red-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete All
          </button>
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="p-10 text-center text-xs text-[#94A3B8]">
          Order မှတ်တမ်း မတွေ့ရှိပါ။
        </div>
      ) : (
        <div className="divide-y divide-white/[0.07]">
          {filteredOrders.map((order) => {
            const profit =
              typeof order.costMmk === 'number' ? order.priceMmk - order.costMmk : null;
            const matchedGame = gamesCatalog.find((g) => g.id === order.gameId);
            const mmkUrl = getMmkShopUrlForGame(order.gameId, matchedGame?.mmkSlug);

            return (
              <div
                key={order.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectOrderDetail(order)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectOrderDetail(order);
                  }
                }}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs flex-wrap">
                    <span className="font-mono font-bold text-[#FACC15]">{order.id}</span>
                    <span className="text-white/25">·</span>
                    <span
                      className={`font-semibold ${
                        order.status === 'Cancelled'
                          ? 'text-red-400'
                          : order.status === 'Processing'
                          ? 'text-[#FACC15]'
                          : 'text-emerald-400'
                      }`}
                    >
                      {order.status === 'Cancelled'
                        ? '✕ Cancelled'
                        : order.status === 'Processing'
                        ? '⏳ Processing'
                        : '✓ Delivered'}
                    </span>
                    <span className="text-white/25">·</span>
                    <span className="text-[11px] text-[#94A3B8] tabular-nums">
                      {formatDateTime(order.createdAt)}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                    {order.gameTitle} · {order.packageLabel}
                    {order.quantity > 1 ? ` x${order.quantity}` : ''}
                  </div>
                  <div className="text-[11px] text-[#CBD5E1] font-mono truncate">
                    User: {order.userName || '-'} (#{order.accountId || '-'}) · ID:{' '}
                    <strong className="text-[#FACC15]">{order.playerId}</strong>
                    {order.zoneId ? ` (${order.zoneId})` : ''}
                    {order.serverRegion ? ` · ${order.serverRegion}` : ''}
                    {order.playerName ? ` · IGN: ${order.playerName}` : ''}
                  </div>
                  {(order.voucherCode || order.promoCode) && (
                    <div className="text-[10px] font-mono text-emerald-400 truncate">
                      {order.voucherCode ? `Voucher: ${order.voucherCode}` : `Promo: ${order.promoCode}`}
                      {typeof order.discountMmk === 'number' && order.discountMmk > 0
                        ? ` (-${order.discountMmk.toLocaleString()} Ks)`
                        : ''}
                    </div>
                  )}
                  {order.cancelReason && (
                    <div className="text-[11px] text-red-300">Reason: {order.cancelReason}</div>
                  )}
                </div>

                <div
                  className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="text-right">
                    <div className="font-price text-xs sm:text-sm font-bold text-[#F8FAFC]">
                      {order.priceMmk.toLocaleString()} Ks
                    </div>
                    {profit !== null && order.status !== 'Cancelled' && (
                      <div className="text-[10px] font-price text-emerald-400">
                        Profit: +{profit.toLocaleString()} Ks
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={() => onSelectOrderDetail(order)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-[11px] font-semibold text-[#FACC15] cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Details</span>
                    </button>

                    {order.status !== 'Cancelled' && (
                      <>
                        <a
                          href={mmkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            const idStr = order.zoneId
                              ? `${order.playerId} (${order.zoneId})`
                              : order.playerId;
                            void navigator.clipboard.writeText(idStr).catch(() => undefined);
                            onCopiedIdNotice(order.gameTitle, idStr);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl apple-glass-yellow text-[11px] font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer whitespace-nowrap"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Supplier</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          disabled={actionOrderId === order.id}
                          onClick={() => onToggleOrderStatus(order)}
                          className="px-2.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-[11px] font-semibold text-[#E2E8F0] cursor-pointer whitespace-nowrap"
                        >
                          {order.status === 'Processing' ? 'Mark Delivered' : 'Mark Processing'}
                        </button>
                        <button
                          type="button"
                          disabled={actionOrderId === order.id}
                          onClick={() => onCancelOrder(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-500/15 border border-red-500/35 text-[11px] font-bold text-red-300 hover:bg-red-500/25 cursor-pointer whitespace-nowrap"
                        >
                          <Ban className="w-3 h-3" />
                          <span>Cancel</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
