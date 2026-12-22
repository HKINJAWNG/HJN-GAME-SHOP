import React from 'react';
import { CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';

export type TransactionStatusType =
  | 'Pending'
  | 'Processing'
  | 'Completed'
  | 'Delivered'
  | 'Cancelled'
  | 'Rejected';

interface TransactionStatusBadgeProps {
  status: TransactionStatusType | string;
  size?: 'sm' | 'md';
  etaHint?: string;
}

interface StatusVisualConfig {
  label: string;
  containerClass: string;
  sheenClass?: string;
  variant: 'pending' | 'processing' | 'completed' | 'failed';
}

function getStatusConfig(status: string, etaHint?: string): StatusVisualConfig {
  switch (status) {
    case 'Pending':
      return {
        label: etaHint ? `Pending (${etaHint})` : 'Pending',
        containerClass:
          'text-[#FACC15] bg-amber-400/12 border-amber-400/35 shadow-[inset_0_1px_0_rgba(253,224,71,0.18)]',
        sheenClass: 'bg-gradient-to-r from-transparent via-amber-300/25 to-transparent',
        variant: 'pending',
      };
    case 'Processing':
      return {
        label: 'Processing',
        containerClass:
          'text-sky-300 bg-sky-400/12 border-sky-400/35 shadow-[inset_0_1px_0_rgba(125,211,252,0.18)]',
        sheenClass: 'bg-gradient-to-r from-transparent via-sky-300/25 to-transparent',
        variant: 'processing',
      };
    case 'Completed':
    case 'Delivered':
      return {
        label: status === 'Delivered' ? 'Delivered' : 'Completed',
        containerClass:
          'text-emerald-300 bg-emerald-500/12 border-emerald-400/35 shadow-[inset_0_1px_0_rgba(110,231,183,0.18)]',
        sheenClass: 'bg-gradient-to-r from-transparent via-emerald-300/25 to-transparent',
        variant: 'completed',
      };
    case 'Rejected':
      return {
        label: 'Rejected',
        containerClass: 'text-rose-300 bg-rose-500/12 border-rose-400/35',
        variant: 'failed',
      };
    case 'Cancelled':
    default:
      return {
        label: status || 'Cancelled',
        containerClass: 'text-rose-300 bg-rose-500/12 border-rose-400/35',
        variant: 'failed',
      };
  }
}

export const TransactionStatusBadge: React.FC<TransactionStatusBadgeProps> = ({
  status,
  size = 'sm',
  etaHint,
}) => {
  const cfg = getStatusConfig(status, etaHint);
  const sizeClasses =
    size === 'md'
      ? 'px-3 py-1 text-xs gap-1.5 rounded-lg'
      : 'px-2.5 py-0.5 text-[11px] gap-1.5 rounded-lg';

  const iconSize = size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3';

  return (
    <span
      className={`relative overflow-hidden inline-flex items-center font-semibold border whitespace-nowrap shrink-0 tabular-nums transition-colors duration-200 ${sizeClasses} ${cfg.containerClass}`}
    >
      {/* Compositor-only sheen sweep for active / settled transactions */}
      {cfg.variant === 'pending' && cfg.sheenClass && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-1/2 animate-status-sheen ${cfg.sheenClass}`}
        />
      )}
      {cfg.variant === 'processing' && cfg.sheenClass && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-1/2 animate-status-sheen ${cfg.sheenClass}`}
        />
      )}
      {cfg.variant === 'completed' && cfg.sheenClass && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-1/2 animate-status-completed-glint ${cfg.sheenClass}`}
        />
      )}

      {/* Semantic status icon (never color-only) */}
      <span className="relative z-10 inline-flex items-center justify-center shrink-0">
        {cfg.variant === 'pending' && (
          <Clock className={`${iconSize} animate-status-breathe`} aria-hidden="true" />
        )}
        {cfg.variant === 'processing' && (
          <Loader2 className={`${iconSize} animate-spin`} aria-hidden="true" />
        )}
        {cfg.variant === 'completed' && (
          <CheckCircle2
            className={`${iconSize} animate-status-check-settle`}
            aria-hidden="true"
          />
        )}
        {cfg.variant === 'failed' && <XCircle className={iconSize} aria-hidden="true" />}
      </span>

      <span className="relative z-10">{cfg.label}</span>
    </span>
  );
};
