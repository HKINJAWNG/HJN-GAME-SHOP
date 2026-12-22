import React, { useEffect, useState } from 'react';
import { X, Smartphone, Globe, Download, Copy, Check, ShieldCheck } from 'lucide-react';
import { PLATFORM_CHANNELS } from '../data/shopData';
import { AndroidApkConfig } from '../types/shop';

interface PlatformModalProps {
  initialPlatformId: string | null;
  apkConfig?: AndroidApkConfig;
  pwaInstallable?: boolean;
  pwaInstalled?: boolean;
  onPromptPwaInstall?: () => void;
  onDirectApkDownload?: () => void;
  onClose: () => void;
}

export const PlatformModal: React.FC<PlatformModalProps> = ({
  initialPlatformId,
  apkConfig,
  pwaInstallable = false,
  pwaInstalled = false,
  onPromptPwaInstall,
  onDirectApkDownload,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>(
    initialPlatformId === 'ios-web' ? 'ios-web' : 'android'
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialPlatformId) {
      setSelectedId(initialPlatformId === 'ios-web' ? 'ios-web' : 'android');
      setCopied(false);
    }
  }, [initialPlatformId]);

  if (!initialPlatformId) return null;

  const activePlatform =
    PLATFORM_CHANNELS.find((p) => p.id === selectedId) ?? PLATFORM_CHANNELS[0];
  const iosDomain = apkConfig?.iosDomain?.trim() || 'www.hjngameshop.ai.studio';
  const hasApkReady = Boolean(apkConfig?.apkUrl?.trim());

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-[26px] apple-glass-surface border border-white/[0.16] overflow-hidden shadow-2xl">
        <div className="px-5 py-4 apple-glass-yellow text-[#06070A] flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold opacity-80">HJN GAME SHOP INSTALL</div>
            <h3 className="font-display text-lg font-bold">{activePlatform.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ပိတ်မည်"
            className="w-9 h-9 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4 text-[#06070A]" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Apple 2-Tab Segmented Switcher (Android APK / iOS & Web) */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full apple-glass-panel border border-white/[0.12]">
            {PLATFORM_CHANNELS.map((ch) => {
              const active = ch.id === activePlatform.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedId(ch.id)}
                  className={`py-2.5 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    active
                      ? 'apple-glass-yellow text-[#06070A] font-bold'
                      : 'text-[#94A3B8] hover:text-[#FACC15]'
                  }`}
                >
                  {ch.id === 'android' ? (
                    <Smartphone className="w-3.5 h-3.5" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  <span className="truncate">
                    {ch.id === 'android' ? 'Android APK' : 'iOS / Web App'}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
            {activePlatform.description}
          </p>

          {activePlatform.id === 'android' && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl apple-glass-panel border border-yellow-400/25 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#FACC15]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Official HJN APK Installer</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                    v{apkConfig?.versionName || '1.0.0'}
                    {apkConfig?.fileSizeMb ? ` · ${apkConfig.fileSizeMb} MB` : ''}
                  </span>
                </div>

                {apkConfig?.releaseNote && (
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{apkConfig.releaseNote}</p>
                )}

                {hasApkReady ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (onDirectApkDownload) {
                        onDirectApkDownload();
                      } else if (apkConfig?.apkUrl) {
                        const a = document.createElement('a');
                        a.href = apkConfig.apkUrl;
                        a.download = apkConfig.fileName || 'HJN-GAME-SHOP.apk';
                        a.rel = 'noopener noreferrer';
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                      }
                    }}
                    className="w-full py-3 px-4 rounded-full apple-glass-yellow text-xs sm:text-sm font-extrabold text-[#06070A] hover:brightness-110 transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>APK Download &amp; Install လုပ်မည်</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 leading-relaxed">
                    Admin Panel မှ APK ဖိုင် Upload မတင်ရသေးပါ။ တင်ပြီးသည်နှင့် Browser မှ
                    တိုက်ရိုက် Download လုပ်၍ Install နိုင်ပါမည်။
                  </div>
                )}
              </div>

              <ol className="space-y-1.5 text-xs text-[#94A3B8] apple-glass-panel p-3.5 rounded-2xl border border-white/[0.1]">
                <li>1. Download ခလုတ်ကို နှိပ်ပြီး .apk ဖိုင်ကို Browser မှ Download ရယူပါ။</li>
                <li>2. Download ပြီးပါက ဖိုင်ကို နှိပ်၍ Install ပြုလုပ်အသုံးပြုပါ။</li>
              </ol>
            </div>
          )}

          {activePlatform.id === 'ios-web' && (
            <div className="space-y-3">
              <ol className="space-y-1.5 text-xs text-[#94A3B8] apple-glass-panel p-3.5 rounded-2xl border border-white/[0.1]">
                <li>
                  1. iPhone / iPad Safari Browser တွင်{' '}
                  <strong className="text-[#F8FAFC]">{iosDomain}</strong> ဟု ရိုက်ရှာပြီး
                  ဝင်ရောက်ပါ။
                </li>
                <li>
                  2. အောက်ခြေ Share Icon ကို နှိပ်ပြီး{' '}
                  <strong className="text-[#F8FAFC]">Add to Home Screen</strong> ကို ရွေးချယ်၍
                  App ကဲ့သို့ အသုံးပြုပါ။
                </li>
              </ol>

              <div className="flex items-center justify-between gap-2 p-3 rounded-2xl apple-glass-panel border border-yellow-400/25">
                <span className="font-mono text-xs font-bold text-[#FACC15] truncate">
                  {iosDomain}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(iosDomain)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full apple-glass-yellow text-xs font-bold text-[#06070A] cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>
          )}

          {/* One-Tap PWA Web App Install CTA */}
          {pwaInstalled ? (
            <div className="p-3 rounded-2xl bg-emerald-500/12 border border-emerald-400/35 flex items-center justify-between gap-2 text-xs text-emerald-300 font-semibold">
              <span className="inline-flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>PWA Web App အဖြစ် Install လုပ်ပြီးသားဖြစ်ပါသည်</span>
              </span>
            </div>
          ) : (
            pwaInstallable &&
            onPromptPwaInstall && (
              <button
                type="button"
                onClick={onPromptPwaInstall}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-2xl apple-glass-panel border border-yellow-400/40 hover:border-[#FACC15] text-xs sm:text-sm font-bold text-[#FACC15] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Install Web App (PWA · Fast Home Screen Shortcut)</span>
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
