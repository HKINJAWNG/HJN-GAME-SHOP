import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { USER_GUIDE_STEPS } from '../data/shopData';
import { AppView } from './TopBar';

interface GuideViewProps {
  onBack: () => void;
  onNavigate: (view: AppView) => void;
}

export const GuideView: React.FC<GuideViewProps> = ({ onBack, onNavigate }) => {
  const handleStepAction = (step: string) => {
    if (step === '01') onNavigate('account');
    else if (step === '02') onNavigate('wallet');
    else onNavigate('home');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-5">
      <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="နောက်သို့"
          className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-[#06070A]" />
        </button>
        <div>
          <h1 className="font-display text-lg font-bold text-[#06070A]">အသုံးပြုနည်း လမ်းညွှန်</h1>
          <p className="text-xs text-[#06070A]/80">
            Account ဖွင့်နည်း · Wallet ငွေဖြည့်နည်း · Game Item ဝယ်ယူနည်း
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {USER_GUIDE_STEPS.map((guide, index) => (
          <div
            key={guide.step}
            className="p-5 rounded-[22px] apple-glass-surface border border-white/[0.12] space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full apple-glass-yellow text-[#06070A] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                {index + 1}
              </span>
              <h2 className="font-display text-base font-bold text-[#F8FAFC]">{guide.title}</h2>
            </div>

            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{guide.summary}</p>

            <ol className="space-y-2 text-xs text-[#94A3B8] leading-relaxed apple-glass-panel p-3.5 rounded-2xl border border-white/[0.08]">
              {guide.bullets.map((b, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono text-[#FACC15] font-semibold shrink-0">{idx + 1}.</span>
                  <span>{b}</span>
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={() => handleStepAction(guide.step)}
              className="w-full py-2.5 text-xs font-bold text-[#06070A] apple-glass-yellow hover:brightness-110 rounded-xl transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>
                {guide.step === '01'
                  ? 'Account ဖွင့်မည်'
                  : guide.step === '02'
                  ? 'Wallet ငွေဖြည့်မည်'
                  : 'Game Item များ ဝယ်ယူမည်'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
