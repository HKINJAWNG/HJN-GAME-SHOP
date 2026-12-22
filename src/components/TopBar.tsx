import React from 'react';
import { Wallet, Plus, Bell, Menu } from 'lucide-react';
import { BRAND_LOGO_PATH } from '../data/shopData';

export type AppView =
  | 'home'
  | 'all-games'
  | 'social'
  | 'wallet'
  | 'orders'
  | 'account'
  | 'guide'
  | 'support'
  | 'notifications'
  | 'leaderboard'
  | 'lucky-spin'
  | 'invite'
  | 'privacy'
  | 'terms'
  | 'account-deletion'
  | 'id-checker';

interface TopBarProps {
  walletBalance: number;
  activeView: AppView;
  isRegistered: boolean;
  hasUnreadNotice: boolean;
  onNavigate: (view: AppView) => void;
  onOpenMenu: () => void;
  onOpenNotifications: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  walletBalance,
  activeView,
  isRegistered,
  hasUnreadNotice,
  onNavigate,
  onOpenMenu,
  onOpenNotifications,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.11] bg-[#07080C]/75 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
      <div className="max-w-4xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Custom Brand Logo + Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-1.5 sm:gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] rounded-xl min-w-0"
        >
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden border border-yellow-400/40 bg-black/60 shrink-0 shadow-sm">
            <img
              src={BRAND_LOGO_PATH}
              alt="HJN GAME SHOP Logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </span>
          <span className="font-brand text-[11px] sm:text-base font-extrabold tracking-tight text-[#F8FAFC]">
            HJN <span className="text-[#FACC15]">GAME SHOP</span>
          </span>
        </button>

        {/* Zone 2: Desktop Concise Single-line View Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-5 text-sm font-medium text-[#94A3B8]"
        >
          {(
            [
              { id: 'home', label: 'Home' },
              { id: 'all-games', label: 'Games' },
              { id: 'social', label: 'Social' },
              { id: 'orders', label: 'Orders' },
              { id: 'support', label: 'Support' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === item.id
                  ? 'text-[#FACC15] font-semibold underline underline-offset-8 decoration-[#FACC15]'
                  : 'hover:text-[#F8FAFC]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Apple Glass Wallet Pill + Notification + Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('wallet')}
            className="apple-press inline-flex items-center gap-1 sm:gap-2 pl-2 sm:pl-3 pr-1 sm:pr-1.5 py-1 rounded-full apple-glass-panel border border-yellow-400/35 hover:border-[#FACC15] transition-colors cursor-pointer whitespace-nowrap shrink-0 max-w-[132px] sm:max-w-none"
          >
            <Wallet className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
            <span className="font-price text-[13px] font-extrabold text-[#F8FAFC] tabular-nums tracking-[-0.02em] truncate">
              {isRegistered ? (
                <>
                  {walletBalance.toLocaleString()}{' '}
                  <span className="text-[#94A3B8] text-[11px] font-semibold hidden sm:inline">MMK</span>
                </>
              ) : (
                'Register'
              )}
            </span>
            <span className="w-6 h-6 rounded-full apple-glass-yellow text-[#06070A] flex items-center justify-center shrink-0">
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="အသိပေးချက်များ"
            className="apple-press relative w-9 h-9 rounded-full apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] flex items-center justify-center text-[#CBD5E1] hover:text-[#FACC15] transition-colors cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4" />
            {hasUnreadNotice && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#FACC15] ring-2 ring-[#07080C]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Menu ဖွင့်ရန်"
            className="apple-press w-9 h-9 rounded-full apple-glass-panel border border-white/[0.14] hover:border-[#FACC15] flex items-center justify-center text-[#CBD5E1] hover:text-[#FACC15] transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
