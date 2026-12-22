import React from 'react';
import { BarChart3, Download, Gift, TrendingUp } from 'lucide-react';

export interface AnalyticsDayBucket {
  dayKey: string;
  label: string;
  revenueMmk: number;
  profitMmk: number;
  ordersCount: number;
}

export interface AnalyticsTopGame {
  gameId: string;
  gameTitle: string;
  revenueMmk: number;
  count: number;
}

export interface AdminVoucherStats {
  issuedCount: number;
  usedCount: number;
  totalDiscountMmk: number;
}

interface AdminAnalyticsPanelProps {
  days: AnalyticsDayBucket[];
  maxRevenue: number;
  sevenDayRevenue: number;
  sevenDayProfit: number;
  topGames: AnalyticsTopGame[];
  conversionRatePct: number;
  buyersCount: number;
  totalUsersCount: number;
  voucherStats: AdminVoucherStats;
  onExportOrdersCsv: () => void;
  onExportTopUpsCsv: () => void;
}

export const AdminAnalyticsPanel: React.FC<AdminAnalyticsPanelProps> = ({
  days,
  maxRevenue,
  sevenDayRevenue,
  sevenDayProfit,
  topGames,
  conversionRatePct,
  buyersCount,
  totalUsersCount,
  voucherStats,
  onExportOrdersCsv,
  onExportTopUpsCsv,
}) => {
  return (
    <section
      aria-label="Revenue Analytics and Export"
      className="space-y-3"
    >
      {/* Conversion Rate & Voucher Redemption Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-4 rounded-2xl apple-glass-surface border border-white/[0.12] flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="text-[11px] font-medium text-[#94A3B8] inline-flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>Conversion Rate (Buyers / Users)</span>
            </div>
            <div className="font-price text-xl font-extrabold text-[#F8FAFC] tabular-nums">
              {conversionRatePct.toFixed(1)}%
            </div>
          </div>
          <div className="text-right text-[11px] font-price font-semibold text-[#CBD5E1] tabular-nums shrink-0">
            {buyersCount} / {totalUsersCount} users
          </div>
        </div>

        <div className="p-4 rounded-2xl apple-glass-surface border border-yellow-400/25 flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="text-[11px] font-medium text-[#94A3B8] inline-flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>Voucher Redemptions</span>
            </div>
            <div className="font-price text-xl font-extrabold text-[#FACC15] tabular-nums">
              {voucherStats.usedCount} / {voucherStats.issuedCount}
            </div>
          </div>
          <div className="text-right text-xs font-price font-extrabold text-emerald-400 tabular-nums shrink-0">
            -{voucherStats.totalDiscountMmk.toLocaleString()} Ks
          </div>
        </div>
      </div>

      {/* 7-Day Chart + Top 5 Best-Selling Games */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-7 rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#FACC15]" />
              <h2 className="font-display text-xs sm:text-sm font-bold text-[#F8FAFC]">
                7-Day Revenue vs Net Profit (MMT)
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
              <span className="text-[#FACC15]">
                Rev: {sevenDayRevenue.toLocaleString()} Ks
              </span>
              <span className="text-emerald-400">
                Profit: {sevenDayProfit.toLocaleString()} Ks
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4 px-1">
            {days.map((d) => {
              const revPct = Math.max(4, Math.round((d.revenueMmk / maxRevenue) * 100));
              const profPct =
                d.profitMmk > 0
                  ? Math.max(4, Math.round((d.profitMmk / maxRevenue) * 100))
                  : 0;
              return (
                <div
                  key={d.dayKey}
                  title={`${d.label}: Revenue ${d.revenueMmk.toLocaleString()} Ks | Profit ${d.profitMmk.toLocaleString()} Ks (${d.ordersCount} orders)`}
                  className="flex flex-col items-center justify-end h-full gap-1.5"
                >
                  <div className="text-[9px] font-mono text-[#94A3B8] tabular-nums truncate max-w-full">
                    {d.revenueMmk > 0 ? `${Math.round(d.revenueMmk / 1000)}k` : '0'}
                  </div>
                  <div className="w-full flex items-end justify-center gap-1 h-24">
                    <div
                      className="w-2.5 sm:w-3 rounded-t-md bg-[#FACC15]"
                      style={{ height: `${d.revenueMmk > 0 ? revPct : 3}%` }}
                    />
                    <div
                      className="w-2.5 sm:w-3 rounded-t-md bg-emerald-400"
                      style={{ height: `${profPct > 0 ? profPct : 2}%` }}
                    />
                  </div>
                  <div className="text-[10px] font-mono text-[#CBD5E1] tabular-nums whitespace-nowrap">
                    {d.label}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-white/[0.08] text-[10px] text-[#94A3B8]">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#FACC15]" />
                <span>Revenue</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                <span>Net Profit</span>
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={onExportOrdersCsv}
                className="min-h-[44px] px-3 py-1.5 rounded-xl apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] text-[11px] font-bold text-[#FACC15] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Orders CSV</span>
              </button>
              <button
                type="button"
                onClick={onExportTopUpsCsv}
                className="min-h-[44px] px-3 py-1.5 rounded-xl apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] text-[11px] font-bold text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Top-Ups CSV</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xs sm:text-sm font-bold text-[#F8FAFC]">
              Top 5 Best-Selling Games
            </h2>
            <span className="text-[10px] font-mono text-[#94A3B8]">By Active Revenue</span>
          </div>

          {topGames.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#94A3B8]">
              Order မှတ်တမ်း မရှိသေးပါ။
            </div>
          ) : (
            <div className="space-y-2">
              {topGames.map((g, idx) => (
                <div
                  key={g.gameId}
                  className="p-2.5 rounded-xl bg-black/40 border border-white/[0.08] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-lg apple-glass-yellow text-[#06070A] font-mono text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-[#F8FAFC] truncate">{g.gameTitle}</div>
                      <div className="text-[10px] text-[#94A3B8] tabular-nums">
                        {g.count} orders
                      </div>
                    </div>
                  </div>
                  <div className="font-price font-extrabold text-[#FACC15] tabular-nums shrink-0">
                    {g.revenueMmk.toLocaleString()} Ks
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
