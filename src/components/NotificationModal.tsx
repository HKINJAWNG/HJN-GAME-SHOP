import React from 'react';
import { X, Wallet, ShoppingBag, ShieldCheck, Smartphone, Headphones } from 'lucide-react';
import { BRAND_LOGO_PATH, HJN_SERVICES_SUMMARY } from '../data/shopData';

export type NotificationMode =
  | 'register-guide'
  | 'post-register-guide'
  | 'returning-services'
  | null;

interface NotificationModalProps {
  mode: NotificationMode;
  accountName?: string;
  onSkip: () => void;
  onHideToday?: () => void;
  onStartRegister: () => void;
  onGoToWallet: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  mode,
  accountName,
  onSkip,
  onHideToday,
  onStartRegister,
  onGoToWallet,
}) => {
  if (!mode) return null;

  const headerConfig =
    mode === 'register-guide'
      ? {
          title: 'Account ဖွင့်နည်း လမ်းညွှန်',
          subtitle: 'HJN GAME SHOP 24/7 Self-Service',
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
      <div className="relative w-full max-w-[400px] rounded-[28px] apple-glass-surface border border-white/[0.16] p-6 space-y-5 shadow-2xl">
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={onSkip}
          aria-label="Skip"
          className="absolute top-4 right-4 w-8 h-8 rounded-full apple-glass-panel border border-white/[0.14] hover:border-[#FACC15]/60 flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Clean Apple-Style Centered Brand Header */}
        <div className="flex flex-col items-center text-center pt-1">
          <div className="w-12 h-12 rounded-2xl overflow-hidden border border-yellow-400/45 bg-black/70 shadow-md mb-3">
            <img
              src={BRAND_LOGO_PATH}
              alt="HJN GAME SHOP"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <h2
            id="notif-holder-title"
            className="font-display text-base sm:text-lg font-bold text-[#F8FAFC] tracking-tight"
          >
            {headerConfig.title}
          </h2>
          <p className="text-xs text-[#FACC15] font-medium mt-0.5">{headerConfig.subtitle}</p>
        </div>

        {/* Neat Unified Apple List Container */}
        {mode === 'register-guide' && (
          <div className="rounded-2xl apple-glass-panel border border-white/[0.1] divide-y divide-white/[0.08]">
            <div className="p-3.5 flex items-start gap-3">
              <span className="w-6 h-6 rounded-full apple-glass-yellow text-[#06070A] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <p className="text-xs text-[#E2E8F0] leading-relaxed">
                Wallet စနစ်နှင့် Game Item များ ဝယ်ယူနိုင်ရန် အမည်၊ ဖုန်းနံပါတ်၊ Email ဖြင့် Account Register ပြုလုပ်ပါ။
              </p>
            </div>
            <div className="p-3.5 flex items-start gap-3">
              <span className="w-6 h-6 rounded-full apple-glass-yellow-tint border border-yellow-400/30 text-[#FACC15] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <p className="text-xs text-[#E2E8F0] leading-relaxed">
                KBZ Pay, Wave Pay, AYA PAY, UAB PAY တို့ဖြင့် ၁၅ မိနစ်အတွင်း ငွေဖြည့်သွင်းနိုင်ပါသည်။
              </p>
            </div>
            <div className="p-3.5 flex items-start gap-3">
              <span className="w-6 h-6 rounded-full apple-glass-yellow-tint border border-yellow-400/30 text-[#FACC15] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <p className="text-xs text-[#E2E8F0] leading-relaxed">
                Android APK App နှင့် iOS/Browser (www.hjngameshop.ai.studio) တို့တွင် အကောင့်တစ်ခုတည်းဖြင့် ၂၄ နာရီ ဝယ်ယူနိုင်ပါသည်။
              </p>
            </div>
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

        {mode === 'returning-services' && (
          <div className="rounded-2xl apple-glass-panel border border-white/[0.1] divide-y divide-white/[0.08]">
            {HJN_SERVICES_SUMMARY.map((line, i) => {
              const Icon = i === 0 ? Smartphone : i === 1 ? ShieldCheck : Headphones;
              return (
                <div key={i} className="p-3.5 flex items-start gap-3">
                  <span className="w-7 h-7 rounded-xl apple-glass-yellow-tint border border-yellow-400/30 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-3.5 h-3.5 text-[#FACC15]" />
                  </span>
                  <p className="text-xs text-[#E2E8F0] leading-relaxed">{line}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* Clean Action Bar */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onSkip}
            className="py-2.5 px-4 rounded-full apple-glass-panel border border-white/[0.14] text-xs font-semibold text-[#CBD5E1] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            Skip
          </button>

          {mode === 'register-guide' && (
            <button
              type="button"
              onClick={onStartRegister}
              className="py-2.5 px-4 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer"
            >
              Account ဖွင့်မည်
            </button>
          )}

          {mode === 'post-register-guide' && (
            <button
              type="button"
              onClick={onGoToWallet}
              className="py-2.5 px-4 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer"
            >
              Wallet ငွေဖြည့်မည်
            </button>
          )}

          {mode === 'returning-services' && (
            <button
              type="button"
              onClick={onSkip}
              className="py-2.5 px-4 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer"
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
