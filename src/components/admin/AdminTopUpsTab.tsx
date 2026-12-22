import React from 'react';
import { Ban, CheckCircle2, Eye, Trash2, Wallet, XCircle } from 'lucide-react';
import { WalletTransaction } from '../../types/shop';

type AdminTxRecord = WalletTransaction & { uid: string };
type TxFilter = 'Pending' | 'Processing' | 'all' | 'Completed' | 'Rejected' | 'Cancelled';

interface AdminTopUpsTabProps {
  filteredTx: AdminTxRecord[];
  txFilter: TxFilter;
  approveAmounts: Record<string, string>;
  actionTxId: string | null;
  onChangeFilter: (status: TxFilter) => void;
  onChangeApproveAmount: (txId: string, value: string) => void;
  onPreviewReceipt: (preview: { url: string; title: string }) => void;
  onApproveTopUp: (tx: AdminTxRecord) => void;
  onRejectTopUp: (tx: AdminTxRecord) => void;
  onCancelTopUp: (tx: AdminTxRecord) => void;
  onRequestPurgeAll: () => void;
  isWithin24Hours: (iso?: string) => boolean;
  formatDateTime: (iso?: string) => string;
}

export const AdminTopUpsTab: React.FC<AdminTopUpsTabProps> = ({
  filteredTx,
  txFilter,
  approveAmounts,
  actionTxId,
  onChangeFilter,
  onChangeApproveAmount,
  onPreviewReceipt,
  onApproveTopUp,
  onRejectTopUp,
  onCancelTopUp,
  onRequestPurgeAll,
  isWithin24Hours,
  formatDateTime,
}) => {
  return (
    <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-white/[0.08] flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
            Wallet ငွေဖြည့်ပြေစာ စစ်ဆေးရန် Queue
          </h2>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">
            ပြေစာပါ ပမာဏအတိုင်း ညာဘက်ကွက်တွင် Customize ပြင်ဆင်၍ Approve လုပ်နိုင်သလို ၂၄ နာရီအတွင်း Cancel ပြုလုပ်နိုင်သည်
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/[0.1] overflow-x-auto">
          {(['Pending', 'Processing', 'all', 'Completed', 'Rejected', 'Cancelled'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => onChangeFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                txFilter === status
                  ? 'apple-glass-yellow text-[#06070A] font-bold'
                  : 'text-[#94A3B8] hover:text-[#FACC15]'
              }`}
            >
              {status === 'all' ? 'All' : status}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onRequestPurgeAll}
          className="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/35 text-[11px] font-bold text-red-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete All
        </button>
      </div>

      {filteredTx.length === 0 ? (
        <div className="p-10 text-center text-xs text-[#94A3B8]">
          ရွေးချယ်ထားသော Status ဖြင့် ငွေဖြည့်မှတ်တမ်း မရှိပါ။
        </div>
      ) : (
        <div className="divide-y divide-white/[0.07]">
          {filteredTx.map((tx) => {
            const canCancel24h =
              tx.status === 'Completed' && isWithin24Hours(tx.reviewedAt || tx.createdAt);
            const customAmountVal =
              approveAmounts[tx.id] !== undefined
                ? approveAmounts[tx.id]
                : String(tx.amountMmk);

            return (
              <div
                key={tx.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {tx.receiptPreviewUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewReceipt({
                          url: tx.receiptPreviewUrl!,
                          title: `${tx.method} · ${tx.amountMmk.toLocaleString()} Ks · Order ${tx.referenceCode}`,
                        })
                      }
                      className="relative w-14 h-14 rounded-xl overflow-hidden border border-yellow-400/40 shrink-0 group cursor-pointer"
                    >
                      <img
                        src={tx.receiptPreviewUrl}
                        alt="Receipt"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Eye className="w-4 h-4 text-[#FACC15]" />
                      </span>
                    </button>
                  ) : (
                    <div className="w-14 h-14 rounded-xl apple-glass-yellow-tint border border-yellow-400/30 flex items-center justify-center shrink-0">
                      <Wallet className="w-5 h-5 text-[#FACC15]" />
                    </div>
                  )}

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs flex-wrap">
                      <span className="font-mono font-bold text-[#FACC15]">{tx.id}</span>
                      <span className="text-white/25">·</span>
                      <span
                        className={`font-semibold ${
                          tx.status === 'Pending'
                            ? 'text-[#FACC15]'
                            : tx.status === 'Processing'
                            ? 'text-sky-400'
                            : tx.status === 'Rejected' || tx.status === 'Cancelled'
                            ? 'text-red-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                      {tx.userName || 'Gamer'} ({tx.accountId || '-'}) · {tx.method}
                    </div>
                    <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
                      Payment Order ID: <strong className="text-[#CBD5E1]">{tx.referenceCode}</strong> ·{' '}
                      {formatDateTime(tx.createdAt)}
                    </div>
                    {typeof tx.originalAmountMmk === 'number' &&
                      tx.originalAmountMmk !== tx.amountMmk && (
                        <div className="text-[11px] text-amber-300 font-mono tabular-nums">
                          User requested {tx.originalAmountMmk.toLocaleString()} Ks → Adjusted to{' '}
                          {tx.amountMmk.toLocaleString()} Ks
                        </div>
                      )}
                    {tx.rejectReason && (
                      <div className="text-[11px] text-red-300">Reason: {tx.rejectReason}</div>
                    )}
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                  <div className="font-price text-base font-extrabold text-[#FACC15] tabular-nums">
                    +{tx.amountMmk.toLocaleString()} Ks
                  </div>

                  {(tx.status === 'Pending' || tx.status === 'Processing') && (
                    <div className="flex items-center gap-2 flex-wrap justify-end">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          inputMode="numeric"
                          min={100}
                          step={1}
                          value={customAmountVal}
                          aria-label="Approved amount MMK"
                          onChange={(e) => onChangeApproveAmount(tx.id, e.target.value)}
                          className="w-24 px-2.5 py-1.5 rounded-xl bg-black/50 border border-yellow-400/35 focus:border-[#FACC15] text-xs font-price font-extrabold text-[#FACC15] tabular-nums focus:outline-none"
                        />
                        <span className="text-[10px] font-price font-bold text-[#94A3B8]">Ks</span>
                      </div>
                      <button
                        type="button"
                        disabled={actionTxId === tx.id}
                        onClick={() => onRejectTopUp(tx)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/15 border border-red-500/35 text-[11px] font-bold text-red-300 hover:bg-red-500/25 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                      <button
                        type="button"
                        disabled={actionTxId === tx.id}
                        onClick={() => onApproveTopUp(tx)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-500 text-[#06070A] text-[11px] font-extrabold hover:brightness-110 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{actionTxId === tx.id ? '...' : 'Approve'}</span>
                      </button>
                    </div>
                  )}

                  {canCancel24h && (
                    <button
                      type="button"
                      disabled={actionTxId === tx.id}
                      onClick={() => onCancelTopUp(tx)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/15 border border-red-500/35 text-[11px] font-bold text-red-300 hover:bg-red-500/25 cursor-pointer whitespace-nowrap"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Cancel (24h)</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
