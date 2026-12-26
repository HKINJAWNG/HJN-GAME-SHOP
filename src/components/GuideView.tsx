import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  UserPlus,
  Wallet,
  ShoppingBag,
  ImageIcon,
  ZoomIn,
  X,
} from 'lucide-react';
import { DEFAULT_WELCOME_IMAGE_PATH, USER_GUIDE_STEPS } from '../data/shopData';
import type { GuideCategoryKey, UserGuideConfig } from '../types/shop';
import { AppView } from './TopBar';

interface GuideViewProps {
  guideConfig?: UserGuideConfig;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
}

const CATEGORY_META: Record<
  GuideCategoryKey,
  {
    title: string;
    subtitle: string;
    ctaLabel: string;
    targetView: AppView;
    fallbackIndex: number;
    icon: React.FC<{ className?: string }>;
  }
> = {
  account: {
    title: 'Account ဖွင့်နည်း',
    subtitle: 'Register & Sign-In အဆင့်ဆင့် ပုံနှင့်တကွ',
    ctaLabel: 'Account ဖွင့်ရန် / Account သို့ သွားမည်',
    targetView: 'account',
    fallbackIndex: 0,
    icon: UserPlus,
  },
  wallet: {
    title: 'Wallet ငွေဖြည့်နည်း',
    subtitle: 'KBZ Pay / Wave / AYA / UAB ငွေသွင်းနည်း',
    ctaLabel: 'Wallet ငွေဖြည့်ရန် သွားမည်',
    targetView: 'wallet',
    fallbackIndex: 1,
    icon: Wallet,
  },
  purchase: {
    title: 'Game Item ဝယ်ယူနည်း',
    subtitle: 'Player ID စစ်ပြီး Order တင်နည်း အဆင့်ဆင့်',
    ctaLabel: 'Game Item များ ဝယ်ယူမည်',
    targetView: 'home',
    fallbackIndex: 2,
    icon: ShoppingBag,
  },
};

const CATEGORY_ORDER: GuideCategoryKey[] = ['account', 'wallet', 'purchase'];

export const GuideView: React.FC<GuideViewProps> = ({
  guideConfig,
  onBack,
  onNavigate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<GuideCategoryKey | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  const welcomeUrl =
    guideConfig?.welcomeImageUrl?.trim() || DEFAULT_WELCOME_IMAGE_PATH;

  if (selectedCategory) {
    const meta = CATEGORY_META[selectedCategory];
    const Icon = meta.icon;
    const steps = guideConfig?.guides?.[selectedCategory] ?? [];
    const fallbackGuide = USER_GUIDE_STEPS[meta.fallbackIndex];

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-5">
        {/* Header */}
        <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            aria-label="Guide Hub သို့ ပြန်သွားမည်"
            className="w-9 h-9 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#06070A]" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-bold text-[#06070A] truncate">
              {meta.title}
            </h1>
            <p className="text-xs text-[#06070A]/80 truncate">{meta.subtitle}</p>
          </div>
        </div>

        {/* Uploaded Step-by-Step Guide Images */}
        {steps.length > 0 ? (
          <div className="space-y-4">
            {steps.map((step, idx) => (
              <div
                key={step.id}
                className="rounded-[24px] apple-glass-surface border border-white/[0.12] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-white/[0.08] flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full apple-glass-yellow text-[#06070A] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC] truncate">
                    {step.title || `အဆင့် ${idx + 1}`}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setLightboxImage({
                      url: step.imageUrl,
                      title: step.title || `${meta.title} - အဆင့် ${idx + 1}`,
                    })
                  }
                  className="group relative block w-full bg-[#090A0E] overflow-hidden cursor-zoom-in"
                >
                  <img
                    src={step.imageUrl}
                    alt={step.title || `Guide Step ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[540px] object-contain mx-auto"
                  />
                  <span className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-white/20 text-[11px] font-semibold text-white inline-flex items-center gap-1 opacity-90 group-hover:opacity-100">
                    <ZoomIn className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>အကြီးချဲ့ကြည့်မည်</span>
                  </span>
                </button>

                {step.caption && (
                  <p className="px-4 py-3.5 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                    {step.caption}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-5 rounded-[24px] apple-glass-surface border border-white/[0.12] space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl apple-glass-yellow-tint border border-yellow-400/30 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5 text-[#FACC15]" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#F8FAFC]">
                  {fallbackGuide?.title || meta.title}
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  အသေးစိတ် လမ်းညွှန်စာသား (Admin Panel မှ ပုံများ ထပ်တင်နိုင်ပါသည်)
                </p>
              </div>
            </div>

            {fallbackGuide && (
              <>
                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  {fallbackGuide.summary}
                </p>
                <ol className="space-y-2.5 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed apple-glass-panel p-4 rounded-2xl border border-white/[0.08]">
                  {fallbackGuide.bullets.map((b, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono text-[#FACC15] font-bold shrink-0">
                        {idx + 1}.
                      </span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        )}

        {/* Direct Action CTA Button at Bottom of Step Page */}
        <div className="pt-2 space-y-2.5">
          <button
            type="button"
            onClick={() => onNavigate(meta.targetView)}
            className="apple-press w-full py-3.5 px-5 text-sm font-extrabold text-[#06070A] apple-glass-yellow hover:brightness-110 rounded-2xl transition-all inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
          >
            <span>{meta.ctaLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            className="w-full py-2.5 text-xs font-semibold text-[#94A3B8] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            အခြား User Guide များ ပြန်ကြည့်ရန်
          </button>
        </div>

        {/* Lightbox Zoom Overlay */}
        {lightboxImage && (
          <div
            className="fixed inset-0 z-[70] bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setLightboxImage(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="ပိတ်မည်"
              className="fixed top-4 right-4 w-10 h-10 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-white hover:text-[#FACC15] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.title}
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[84vh] object-contain rounded-2xl border border-white/15"
            />
            <p className="mt-3 text-xs text-[#CBD5E1] text-center">{lightboxImage.title}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-5">
      {/* Header */}
      <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="နောက်သို့"
          className="w-9 h-9 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-[#06070A]" />
        </button>
        <div>
          <h1 className="font-display text-lg font-bold text-[#06070A]">
            အသုံးပြုနည်း User Guide
          </h1>
          <p className="text-xs text-[#06070A]/80">
            သိလိုရာ Box ကို နှိပ်ပြီး အဆင့်ဆင့် ပုံနှင့်တကွ ကြည့်ရှုပါ
          </p>
        </div>
      </div>

      {/* Welcome 1:1 Image Preview Card */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 flex items-center gap-4">
        <button
          type="button"
          onClick={() =>
            setLightboxImage({
              url: welcomeUrl,
              title: 'HJN GAME SHOP မှ ကြိုဆိုပါတယ်',
            })
          }
          className="w-20 h-20 sm:w-24 sm:h-24 aspect-square rounded-2xl overflow-hidden border border-yellow-400/35 bg-black shrink-0 cursor-zoom-in"
        >
          <img
            src={welcomeUrl}
            alt="HJN Welcome"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </button>
        <div className="min-w-0 space-y-1">
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC] truncate">
            {guideConfig?.welcomeTitle || 'HJN GAME SHOP မှ ကြိုဆိုပါတယ်'}
          </h2>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            {guideConfig?.welcomeSubtitle ||
              'Self Top-Up & Reseller ဈေးနှုန်းများဖြင့် ၂၄ နာရီ ဝယ်ယူနိုင်ပါသည်'}
          </p>
        </div>
      </div>

      {/* 3 Selectable Guide Category Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {CATEGORY_ORDER.map((key) => {
          const meta = CATEGORY_META[key];
          const Icon = meta.icon;
          const items = guideConfig?.guides?.[key] ?? [];
          const coverUrl = items[0]?.imageUrl;

          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedCategory(key)}
              className="apple-press group text-left rounded-[24px] apple-glass-surface border border-white/[0.12] hover:border-[#FACC15]/70 p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer"
            >
              <div className="space-y-3 w-full">
                {coverUrl ? (
                  <div className="w-full aspect-[4/3] rounded-2xl overflow-hidden border border-white/[0.1] bg-[#090A0E]">
                    <img
                      src={coverUrl}
                      alt={meta.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                ) : (
                  <div className="w-full aspect-[4/3] rounded-2xl apple-glass-yellow-tint border border-yellow-400/25 flex flex-col items-center justify-center gap-2">
                    <Icon className="w-8 h-8 text-[#FACC15]" />
                    <span className="text-[11px] font-medium text-[#CBD5E1] inline-flex items-center gap-1">
                      <ImageIcon className="w-3 h-3" />
                      <span>Guide ကြည့်ရန်</span>
                    </span>
                  </div>
                )}

                <div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC] group-hover:text-[#FACC15] transition-colors">
                    {meta.title}
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">{meta.subtitle}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-xs font-semibold text-[#FACC15] w-full">
                <span>{items.length > 0 ? `${items.length} ပုံ ပါဝင်သည်` : 'အသေးစိတ်ဖတ်ရန်'}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Lightbox for Welcome thumbnail */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[70] bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="ပိတ်မည်"
            className="fixed top-4 right-4 w-10 h-10 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-white hover:text-[#FACC15] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage.url}
            alt={lightboxImage.title}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[84vh] object-contain rounded-2xl border border-white/15"
          />
          <p className="mt-3 text-xs text-[#CBD5E1] text-center">{lightboxImage.title}</p>
        </div>
      )}
    </div>
  );
};
