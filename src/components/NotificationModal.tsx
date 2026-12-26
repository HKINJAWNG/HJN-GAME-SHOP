import React from 'react';
import { X, Wallet, ShoppingBag } from 'lucide-react';
import { DEFAULT_WELCOME_IMAGE_PATH } from '../data/shopData';

export type NotificationMode =
  | 'register-guide'
  | 'post-register-guide'
  | 'returning-services'
  | null;

interface NotificationModalProps {
  mode: NotificationMode;
  accountName?: string;
  welcomeImageUrl?: string;
  onSkip: () => void;
  onHideToday?: () => void;
  onStartRegister: () => void;
  onGoToWallet: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  mode,
  accountName,
  welcomeImageUrl,
  onSkip,
  onHideToday,
  onStartRegister,
  onGoToWallet,
}) => {
  if (!mode) return null;

  const resolvedWelcomeImage =
    welcomeImageUrl && welcomeImageUrl.trim()
      ? welcomeImageUrl.trim()
      : DEFAULT_WELCOME_IMAGE_PATH;

  const headerConfig =
    mode === 'register-guide'
      ? {
          title: 'HJN GAME SHOP မှ ကြိုဆိုပါတယ်',
          subtitle: '24/7 Self Top-Up & Reseller Price',
        }
      : mode === 'post-register-guide'
      ? {
          title: 'Wallet ငွေဖြည့်နည်းနှင့် ဝယ်ယူနည်း',
          subtitle: 'အဆင့် ၂ ဆင့်ဖြင့် ကိုယ်တိုင်အသုံးပြုပါ',
        }
      : {
          title: `ကြိုဆိုပါတယ် ${accountName || 'Gamer'}`,
          subtitle: 'HJN GAME SHOP ဝန်ဆောင်မှုများ',
        };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-holder-title"
    >
      <div className="relative w-full max-w-[390px] rounded-[28px] apple-glass-surface border border-white/[0.16] p-5 space-y-4 shadow-2xl">
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={onSkip}
          aria-label="ပိတ်မည်"
          className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full bg-black/55 backdrop-blur-md border border-white/[0.18] hover:border-[#FACC15]/70 flex items-center justify-center text-[#E2E8F0] hover:text-[#FACC15] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Clean Header */}
        <div className="text-center pr-6 pl-6 pt-0.5">
          <h2
            id="notif-holder-title"
            className="font-display text-base sm:text-lg font-bold text-[#F8FAFC] tracking-tight"
          >
            {headerConfig.title}
          </h2>
          <p className="text-xs text-[#FACC15] font-medium mt-0.5">{headerConfig.subtitle}</p>
        </div>

        {/* 1:1 Square Welcome Image for Welcome & Register Guide */}
        {(mode === 'returning-services' || mode === 'register-guide') && (
          <div className="w-full max-w-[320px] mx-auto aspect-square rounded-2xl overflow-hidden border border-yellow-400/35 bg-[#090A0E] shadow-lg">
            <img
              src={resolvedWelcomeImage}
              alt="HJN GAME SHOP Welcome"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.src !== window.location.origin + DEFAULT_WELCOME_IMAGE_PATH) {
                  img.src = DEFAULT_WELCOME_IMAGE_PATH;
                }
              }}
            />
          </div>
        )}

        {mode === 'post-register-guide' && (
          <div className="rounded-2xl apple-glass-panel border border-white/[0.1] divide-y divide-white/[0.08]">
            <div className="p-3.5 flex items-start gap-3">
              <span className="w-8 h-8 rounded-xl apple-glass-yellow-tint border border-yellow-400/30 flex items-center justify-center shrink-0 mt-0.5">
                <Wallet className="w-4 h-4 text-[#FACC15]" />
              </span>
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-[#F8FAFC]">
                  ၁။ Wallet ထဲ ငွေဖြည့်နည်း (≤ ၁၅ မိနစ်)
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  KBZ Pay, Wave Pay, AYA PAY, UAB PAY တစ်ခုခုသို့ လွှဲပြီး ငွေလွှဲပြေစာ Screenshot ထည့်သွင်းပါ။
                </p>
              </div>
            </div>

            <div className="p-3.5 flex items-start gap-3">
              <span className="w-8 h-8 rounded-xl apple-glass-yellow-tint border border-yellow-400/30 flex items-center justify-center shrink-0 mt-0.5">
                <ShoppingBag className="w-4 h-4 text-[#FACC15]" />
              </span>
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-[#F8FAFC]">၂။ Game Item ဝယ်ယူနည်း</div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  နှစ်သက်ရာ Game &amp; Item ကိုရွေးပြီး Player ID စစ်ဆေးကာ ၂၄ နာရီ ကိုယ်တိုင်ဝယ်ယူပါ။
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Clean Action Bar */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onSkip}
            className="apple-press py-2.5 px-4 rounded-full apple-glass-panel border border-white/[0.14] text-xs font-semibold text-[#CBD5E1] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            Skip
          </button>

          {mode === 'register-guide' && (
            <button
              type="button"
              onClick={onStartRegister}
              className="apple-press py-2.5 px-4 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer"
            >
              Account ဖွင့်မည်
            </button>
          )}

          {mode === 'post-register-guide' && (
            <button
              type="button"
              onClick={onGoToWallet}
              className="apple-press py-2.5 px-4 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer"
            >
              Wallet ငွေဖြည့်မည်
            </button>
          )}

          {mode === 'returning-services' && (
            <button
              type="button"
              onClick={onSkip}
              className="apple-press py-2.5 px-4 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer"
            >
              စတင်ဝယ်ယူမည်
            </button>
          )}
        </div>

        {mode === 'returning-services' && onHideToday && (
          <div className="text-center pt-0.5">
            <button
              type="button"
              onClick={onHideToday}
              className="text-[11px] font-medium text-[#94A3B8] hover:text-[#FACC15] transition-colors cursor-pointer"
            >
              ဒီနေ့အတွက် ထပ်မပြတော့ပါ
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
