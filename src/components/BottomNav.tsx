import React from 'react';
import { Home, RotateCw, Wallet, Trophy, User } from 'lucide-react';
import { AppView } from './TopBar';

interface BottomNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onQuickAction: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeView,
  onNavigate,
  onQuickAction,
}) => {
  return (
    <nav
      aria-label="Bottom Navigation"
      className="lg:hidden fixed bottom-2.5 left-3 right-3 z-40 max-w-xl mx-auto h-[62px] rounded-[22px] apple-glass-surface border border-white/[0.16] shadow-[0_18px_44px_rgba(0,0,0,0.75)] mb-[env(safe-area-inset-bottom)]"
    >
      <div className="h-full px-1.5 grid grid-cols-5 items-center">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`apple-press relative flex flex-col items-center justify-center gap-0.5 h-full min-h-[44px] cursor-pointer transition-colors ${
            activeView === 'home' ? 'text-[#FACC15]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          <Home className="w-4 h-4 shrink-0" />
          <span className="text-[10px] font-semibold whitespace-nowrap">Home</span>
          {activeView === 'home' && (
            <span className="absolute bottom-1 w-4 h-0.5 rounded-full bg-[#FACC15]" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('lucky-spin')}
          className={`apple-press relative flex flex-col items-center justify-center gap-0.5 h-full min-h-[44px] cursor-pointer transition-colors ${
            activeView === 'lucky-spin' ? 'text-[#FACC15]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          <RotateCw className="w-4 h-4 shrink-0" />
          <span className="text-[9.5px] sm:text-[10px] font-semibold whitespace-nowrap">
            Lucky Spin
          </span>
          {activeView === 'lucky-spin' && (
            <span className="absolute bottom-1 w-4 h-0.5 rounded-full bg-[#FACC15]" aria-hidden="true" />
          )}
        </button>

        {/* Center Floating Apple Glass Yellow Wallet Action Button */}
        <div className="flex flex-col items-center justify-center">
          <button
            type="button"
            onClick={onQuickAction}
            aria-label="Wallet"
            className={`apple-press -mt-4 w-11 h-11 rounded-full apple-glass-yellow text-[#06070A] flex items-center justify-center border border-white/40 hover:brightness-110 transition-all cursor-pointer ${
              activeView === 'wallet' ? 'ring-2 ring-[#FACC15]/70 ring-offset-2 ring-offset-[#050609]' : ''
            }`}
          >
            <Wallet className="w-5 h-5 stroke-[2.2]" />
          </button>
          <span
            className={`text-[9.5px] font-semibold leading-none mt-0.5 whitespace-nowrap ${
              activeView === 'wallet' ? 'text-[#FACC15]' : 'text-[#94A3B8]'
            }`}
          >
            Wallet
          </span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('leaderboard')}
          className={`apple-press relative flex flex-col items-center justify-center gap-0.5 h-full min-h-[44px] cursor-pointer transition-colors ${
            activeView === 'leaderboard' ? 'text-[#FACC15]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          <Trophy className="w-4 h-4 shrink-0" />
          <span className="text-[9.5px] sm:text-[10px] font-semibold whitespace-nowrap">
            Leaderboard
          </span>
          {activeView === 'leaderboard' && (
            <span className="absolute bottom-1 w-4 h-0.5 rounded-full bg-[#FACC15]" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('account')}
          className={`apple-press relative flex flex-col items-center justify-center gap-0.5 h-full min-h-[44px] cursor-pointer transition-colors ${
            activeView === 'account' ? 'text-[#FACC15]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          <User className="w-4 h-4 shrink-0" />
          <span className="text-[10px] font-semibold whitespace-nowrap">Account</span>
          {activeView === 'account' && (
            <span className="absolute bottom-1 w-4 h-0.5 rounded-full bg-[#FACC15]" aria-hidden="true" />
          )}
        </button>
      </div>
    </nav>
  );
};
