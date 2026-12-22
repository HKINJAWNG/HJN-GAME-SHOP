import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected error occurred',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMsg = 'စနစ်အတွင်း အမှားအယွင်းတစ်ခု ဖြစ်ပေါ်နေပါသည်။ စာမျက်နှာကို ပြန်လည်ဖွင့်ပေးပါ။';
      if (this.state.errorMessage.includes('Missing or insufficient permissions')) {
        friendlyMsg = 'ခွင့်ပြုချက် မပြည့်စုံသဖြင့် လုပ်ဆောင်ချက် မအောင်မြင်ပါ။ Google Account ဖြင့် ပြန်လည်ဝင်ရောက်ပေးပါ။';
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-4 text-[#F8FAFC]">
          <div className="w-full max-w-md p-6 rounded-[26px] apple-glass-surface border border-red-500/35 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-red-500/15 border border-red-400/40 flex items-center justify-center text-red-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-lg font-bold text-[#F8FAFC]">
              ချိတ်ဆက်မှု အမှားအယွင်း
            </h1>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">{friendlyMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ပြန်လည်ဖွင့်မည်</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
