import React from 'react';
import { CheckCircle2, Wallet, ShoppingBag, Info, AlertCircle, X } from 'lucide-react';

export type ToastVariant = 'success' | 'wallet' | 'order' | 'info' | 'error';

export interface ToastPayload {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

interface DynamicToastProps {
  toast: ToastPayload | null;
  onDismiss: () => void;
}

export const DynamicToast: React.FC<DynamicToastProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const badgeStyle =
    toast.variant === 'error'
      ? 'bg-red-500/20 border-red-400/40 text-red-400'
      : toast.variant === 'wallet'
      ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
      : toast.variant === 'order'
      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-400'
      : toast.variant === 'info'
      ? 'apple-glass-yellow-tint border-yellow-400/40 text-[#FACC15]'
      : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-400';

  const frameBorder =
    toast.variant === 'error'
      ? 'border-red-500/45 shadow-[0_18px_40px_rgba(239,68,68,0.2)]'
      : 'border-yellow-400/45 shadow-[0_18px_42px_rgba(250,204,21,0.18)]';

  const renderIcon = () => {
    if (toast.variant === 'error') return <AlertCircle className="w-4 h-4 shrink-0" />;
    if (toast.variant === 'wallet') return <Wallet className="w-4 h-4 shrink-0" />;
    if (toast.variant === 'order') return <ShoppingBag className="w-4 h-4 shrink-0" />;
    if (toast.variant === 'info') return <Info className="w-4 h-4 shrink-0" />;
    return <CheckCircle2 className="w-4 h-4 shrink-0" />;
  };

  return (
    <div
      className="fixed top-16 left-0 right-0 z-[90] flex justify-center px-4 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <div
        className={`pointer-events-auto w-full max-w-sm rounded-full sm:rounded-[26px] apple-glass-surface border ${frameBorder} px-3.5 py-2.5 flex items-center gap-3 transition-all duration-300`}
      >
        <div
          className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${badgeStyle}`}
        >
          {renderIcon()}
        </div>

        <div className="flex-1 min-w-0">
          <div className="text-xs font-bold text-[#F8FAFC] truncate">{toast.title}</div>
          {toast.description && (
            <div className="text-[11px] text-[#CBD5E1] truncate mt-0.5">{toast.description}</div>
          )}
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close notification"
          className="w-6 h-6 rounded-full hover:bg-white/[0.1] flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
