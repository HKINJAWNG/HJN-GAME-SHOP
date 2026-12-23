import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  INTRO_VIDEO_FALLBACK_PATH,
  INTRO_VIDEO_PATH,
} from '../data/shopData';

interface IntroVideoOverlayProps {
  onComplete: () => void;
}

export const IntroVideoOverlay: React.FC<IntroVideoOverlayProps> = ({
  onComplete,
}) => {
  const [isClosing, setIsClosing] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const finishedRef = useRef(false);
  const removeUnlockListenersRef = useRef<() => void>(() => undefined);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.pause();
    }
    setIsClosing(true);
    window.setTimeout(() => {
      onComplete();
    }, 180);
  }, [onComplete]);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    let cancelled = false;

    const removeUnlockListeners = () => {
      window.removeEventListener('click', unlockWithAudio, { capture: true });
      window.removeEventListener('touchend', unlockWithAudio, { capture: true });
      window.removeEventListener('keydown', unlockWithAudio, { capture: true });
    };
    removeUnlockListenersRef.current = removeUnlockListeners;

    const unlockWithAudio = () => {
      if (cancelled || finishedRef.current || !videoRef.current) return;
      const el = videoRef.current;
      const wasMuted = el.muted;
      el.defaultMuted = false;
      el.muted = false;
      el.volume = 1;
      if (wasMuted && el.currentTime > 3.2) {
        el.currentTime = 0;
      }

      void el
        .play()
        .then(() => {
          if (cancelled) return;
          if (!el.muted) {
            removeUnlockListeners();
          }
        })
        .catch(() => undefined);
    };

    const startPlayback = async () => {
      videoEl.playsInline = true;
      videoEl.defaultMuted = false;
      videoEl.muted = false;
      videoEl.volume = 1;

      try {
        await videoEl.play();
      } catch {
        try {
          videoEl.muted = true;
          await videoEl.play();
        } catch {
          // Ignore cold-load autoplay errors until gesture
        }
        window.addEventListener('click', unlockWithAudio, { capture: true });
        window.addEventListener('touchend', unlockWithAudio, { capture: true });
        window.addEventListener('keydown', unlockWithAudio, { capture: true });
      }
    };

    void startPlayback();

    const safetyTimer = window.setTimeout(() => {
      if (!cancelled && !finishedRef.current) {
        finishIntro();
      }
    }, 10500);

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
      removeUnlockListeners();
      removeUnlockListenersRef.current = () => undefined;
    };
  }, [finishIntro]);

  const handleScreenTap = () => {
    const videoEl = videoRef.current;
    if (!videoEl || finishedRef.current) return;

    const wasMuted = videoEl.muted;
    videoEl.defaultMuted = false;
    videoEl.muted = false;
    videoEl.volume = 1;
    if (wasMuted && videoEl.currentTime > 3.2) {
      videoEl.currentTime = 0;
    }
    void videoEl
      .play()
      .then(() => {
        if (!videoEl.muted) {
          removeUnlockListenersRef.current();
        }
      })
      .catch(() => undefined);
  };

  return (
    <div
      data-intro-overlay="true"
      onClick={handleScreenTap}
      className={`fixed inset-0 z-[100] bg-[#000000] flex flex-col items-center justify-center select-none transition-opacity duration-150 ${
        isClosing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="HJN GAME SHOP Intro"
    >
      <video
        ref={videoRef}
        playsInline
        autoPlay
        preload="auto"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration > 0) {
            setProgress(Math.min(100, Math.round((el.currentTime / el.duration) * 100)));
          }
        }}
        onEnded={finishIntro}
        onError={finishIntro}
        className="relative z-10 w-full h-full max-w-4xl object-contain bg-[#000000]"
      >
        <source src={INTRO_VIDEO_PATH} type="video/mp4" />
        <source
          src={INTRO_VIDEO_FALLBACK_PATH}
          type="video/mp4"
          onError={finishIntro}
        />
      </video>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          finishIntro();
        }}
        className="fixed bottom-4 right-4 z-20 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 text-[11px] font-semibold text-white/85 cursor-pointer transition-colors"
      >
        Skip
      </button>

      {/* Edge-to-Edge Subtle Bottom Progress Bar */}
      <div className="fixed bottom-0 inset-x-0 z-20 h-1 bg-white/[0.1] pointer-events-none">
        <div
          className="h-full bg-[#FACC15] transition-all duration-150"
          style={{ width: `${Math.max(4, progress)}%` }}
        />
      </div>
    </div>
  );
};
