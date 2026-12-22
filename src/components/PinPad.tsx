import React, { useEffect, useState } from 'react';
import { Delete, Loader2, ShieldCheck } from 'lucide-react';
import { playClickSound } from '../utils/soundEffects';

interface PinPadProps {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (pin: string) => void;
  length?: number;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  shakeKey?: number;
  label?: string;
  subLabel?: string;
  autoSubmit?: boolean;
  submitLabel?: string;
  allowVariableLength?: boolean;
  maxLength?: number;
  minLength?: number;
  showDigits?: boolean;
  compact?: boolean;
}

const KEY_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

export const PinPad: React.FC<PinPadProps> = ({
  value,
  onChange,
  onComplete,
  length = 6,
  disabled = false,
  loading = false,
  error,
  shakeKey = 0,
  label,
  subLabel,
  autoSubmit = false,
  submitLabel = 'Confirm PIN',
  allowVariableLength = false,
  maxLength,
  minLength = 4,
  showDigits = false,
  compact = false,
}) => {
  const [shaking, setShaking] = useState(false);
  const effectiveMax = maxLength ?? (allowVariableLength ? 12 : length);

  useEffect(() => {
    if (shakeKey > 0) {
      setShaking(true);
      const t = window.setTimeout(() => setShaking(false), 420);
      return () => window.clearTimeout(t);
    }
  }, [shakeKey]);

  const handleDigit = (digit: string) => {
    if (disabled || loading) return;
    if (value.length >= effectiveMax) return;
    playClickSound();
    const next = `${value}${digit}`;
    onChange(next);
    if (autoSubmit && !allowVariableLength && next.length === length && onComplete) {
      window.setTimeout(() => onComplete(next), 90);
    }
  };

  const handleBackspace = () => {
    if (disabled || loading || value.length === 0) return;
    playClickSound();
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled || loading || value.length === 0) return;
    playClickSound();
    onChange('');
  };

  // Support physical keyboard when PinPad is visible
  useEffect(() => {
    if (disabled || loading) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        handleClear();
      } else if (e.key === 'Enter' && onComplete) {
        const ready = allowVariableLength ? value.length >= minLength : value.length === length;
        if (ready) {
          e.preventDefault();
          onComplete(value);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const dotsCount = allowVariableLength ? Math.max(length, Math.min(effectiveMax, Math.max(6, value.length))) : length;
  const isReady = allowVariableLength ? value.length >= minLength : value.length === length;

  return (
    <div className="w-full space-y-4 select-none">
      {(label || subLabel) && (
        <div className="text-center space-y-1">
          {label && (
            <div className="font-display text-sm font-bold text-[#F8FAFC] tracking-tight">
              {label}
            </div>
          )}
          {subLabel && (
            <p className="text-[11px] text-[#94A3B8] leading-relaxed">{subLabel}</p>
          )}
        </div>
      )}

      {/* Masked Dot Indicator Bar */}
      <div
        className={`flex items-center justify-center gap-2.5 sm:gap-3 py-2.5 px-3 rounded-2xl bg-black/45 border border-white/[0.1] transition-transform ${
          shaking ? 'animate-pin-shake border-red-400/60' : error ? 'border-red-500/40' : ''
        }`}
        aria-live="polite"
        aria-label={`PIN entered: ${value.length} digits`}
      >
        {Array.from({ length: dotsCount }).map((_, idx) => {
          const filled = idx < value.length;
          return (
            <div
              key={idx}
              className={`transition-all duration-150 flex items-center justify-center ${
                showDigits
                  ? `w-8 h-9 rounded-lg border font-mono text-base font-extrabold tabular-nums ${
                      filled
                        ? 'bg-[#FACC15]/15 border-[#FACC15] text-[#FFF500]'
                        : 'bg-white/[0.03] border-white/[0.12] text-white/20'
                    }`
                  : `w-3.5 h-3.5 rounded-full border ${
                      filled
                        ? 'bg-[#FFF500] border-[#FFF500] scale-110 shadow-[0_0_12px_rgba(255,245,0,0.65)]'
                        : 'bg-white/[0.06] border-white/[0.22]'
                    }`
              }`}
            >
              {showDigits ? (filled ? value[idx] : '•') : null}
            </div>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="text-center text-xs font-medium text-red-300 bg-red-500/10 border border-red-500/25 rounded-xl px-3 py-2"
        >
          {error}
        </div>
      )}

      {/* Tactile 3x4 Apple SaaS Glass Numeric Pad */}
      <div className={`grid grid-cols-3 ${compact ? 'gap-2' : 'gap-2.5'} max-w-[300px] mx-auto`}>
        {KEY_ROWS.map((row) =>
          row.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={disabled || loading || value.length >= effectiveMax}
              onClick={() => handleDigit(digit)}
              aria-label={`PIN digit ${digit}`}
              className={`${
                compact ? 'h-12 text-lg' : 'h-14 text-xl'
              } rounded-2xl bg-white/[0.06] hover:bg-white/[0.13] active:bg-[#FFF500] active:text-[#050609] active:scale-95 border border-white/[0.12] hover:border-[#FACC15]/50 font-display font-bold text-[#F8FAFC] tabular-nums transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]`}
            >
              {digit}
            </button>
          ))
        )}

        <button
          type="button"
          disabled={disabled || loading || value.length === 0}
          onClick={handleClear}
          aria-label="Clear PIN"
          className={`${
            compact ? 'h-12 text-[11px]' : 'h-14 text-xs'
          } rounded-2xl bg-white/[0.03] hover:bg-white/[0.1] active:scale-95 border border-white/[0.08] font-mono font-bold uppercase tracking-wider text-[#94A3B8] hover:text-[#F8FAFC] transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed`}
        >
          Clear
        </button>

        <button
          type="button"
          disabled={disabled || loading || value.length >= effectiveMax}
          onClick={() => handleDigit('0')}
          aria-label="PIN digit 0"
          className={`${
            compact ? 'h-12 text-lg' : 'h-14 text-xl'
          } rounded-2xl bg-white/[0.06] hover:bg-white/[0.13] active:bg-[#FFF500] active:text-[#050609] active:scale-95 border border-white/[0.12] hover:border-[#FACC15]/50 font-display font-bold text-[#F8FAFC] tabular-nums transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]`}
        >
          0
        </button>

        <button
          type="button"
          disabled={disabled || loading || value.length === 0}
          onClick={handleBackspace}
          aria-label="Delete last digit"
          className={`${
            compact ? 'h-12' : 'h-14'
          } rounded-2xl bg-white/[0.03] hover:bg-red-500/15 active:scale-95 border border-white/[0.08] hover:border-red-400/35 text-[#CBD5E1] hover:text-red-300 flex items-center justify-center transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed`}
        >
          <Delete className="w-5 h-5" />
        </button>
      </div>

      {onComplete && !autoSubmit && (
        <button
          type="button"
          disabled={disabled || loading || !isReady}
          onClick={() => onComplete(value)}
          className="w-full min-h-[46px] py-3 px-4 rounded-2xl apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>စစ်ဆေးနေပါသည်...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>{submitLabel}</span>
            </>
          )}
        </button>
      )}
    </div>
  );
};
