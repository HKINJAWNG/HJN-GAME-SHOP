const SFX_STORAGE_KEY = 'hjn_ui_sfx_enabled';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioCtx) {
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function isSoundEnabled(): boolean {
  try {
    const val = localStorage.getItem(SFX_STORAGE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SFX_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage error
  }
}

function scheduleTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType,
  peakGain: number
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.012, durationSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/** Crisp Apple-glass tactile click for buttons, cards, tabs, and controls */
export function playClickSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  scheduleTone(ctx, 1180, 560, 0, 0.028, 'triangle', 0.055);
}

/** Ascending warm chime for successful Wallet Top-Up submission */
export function playTopUpSuccessSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  scheduleTone(ctx, 523.25, 523.25, 0, 0.14, 'sine', 0.09); // C5
  scheduleTone(ctx, 659.25, 659.25, 0.07, 0.14, 'sine', 0.09); // E5
  scheduleTone(ctx, 783.99, 783.99, 0.14, 0.18, 'sine', 0.095); // G5
  scheduleTone(ctx, 1046.5, 1046.5, 0.22, 0.34, 'triangle', 0.085); // C6
}

/** Sparkling esports confirmation chord for successful Game Item Order */
export function playOrderSuccessSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  scheduleTone(ctx, 392.0, 392.0, 0, 0.12, 'triangle', 0.085); // G4
  scheduleTone(ctx, 493.88, 493.88, 0.06, 0.14, 'triangle', 0.085); // B4
  scheduleTone(ctx, 587.33, 587.33, 0.12, 0.16, 'sine', 0.095); // D5
  scheduleTone(ctx, 783.99, 783.99, 0.19, 0.36, 'sine', 0.105); // G5
}

/** Shimmering two-tone bell when Game Item delivered / notification arrives */
export function playNotificationSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  scheduleTone(ctx, 880.0, 880.0, 0, 0.18, 'sine', 0.09); // A5
  scheduleTone(ctx, 1318.5, 1318.5, 0.11, 0.32, 'sine', 0.095); // E6
  scheduleTone(ctx, 1760.0, 1760.0, 0.12, 0.24, 'triangle', 0.035); // shimmer harmonic
}

/** Soft low alert tone for form / validation errors */
export function playErrorSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  scheduleTone(ctx, 240, 180, 0, 0.09, 'sawtooth', 0.045);
  scheduleTone(ctx, 200, 150, 0.1, 0.12, 'sawtooth', 0.04);
}
