import React from 'react';
import {
  X,
  Home,
  Wallet,
  Bell,
  Headphones,
  ShoppingBag,
  BookOpen,
  User,
  Smartphone,
  Volume2,
  VolumeX,
  ShieldCheck,
  Trophy,
  Gift,
  FileText,
  Lock,
  Trash2,
  UserCheck,
  Gamepad2,
  Sparkles,
  RotateCw,
} from 'lucide-react';
import { AppView } from './TopBar';
import { BRAND_LOGO_PATH } from '../data/shopData';

interface SideMenuDrawerProps {
  isOpen: boolean;
  activeView: AppView;
  hasUnreadNotice?: boolean;
  soundEnabled?: boolean;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
  onOpenPlatforms: () => void;
  onReplayIntro?: () => void;
  onToggleSound?: () => void;
}

export const SideMenuDrawer: React.FC<SideMenuDrawerProps> = ({
  isOpen,
  activeView,
  hasUnreadNotice = false,
  soundEnabled = true,
  onClose,
  onNavigate,
  onOpenPlatforms,
  onReplayIntro,
  onToggleSound,
}) => {
  if (!isOpen) return null;

  const menuItems = [
    { id: 'home', label: 'Home', icon: Home, action: () => onNavigate('home') },
    { id: 'all-games', label: 'Available Games (9)', icon: Gamepad2, action: () => onNavigate('all-games') },
    { id: 'social', label: 'Social & App Services (9)', icon: Sparkles, action: () => onNavigate('social') },
    { id: 'wallet', label: 'ငွေသွင်းရန်', icon: Wallet, action: () => onNavigate('wallet') },
    {
      id: 'notifications',
      label: 'အသိပေးချက်များ',
      icon: Bell,
      badge: hasUnreadNotice ? 'New' : undefined,
      action: () => onNavigate('notifications'),
    },
    {
      id: 'support',
      label: 'Admin နှင့်စကားပြောရန် (24/7)',
      icon: Headphones,
      action: () => onNavigate('support'),
    },
    { id: 'orders', label: 'အော်ဒါ & မှတ်တမ်းများ', icon: ShoppingBag, action: () => onNavigate('orders') },
    {
      id: 'id-checker',
      label: 'Game ID စစ်မည် & Calculators',
      icon: UserCheck,
      action: () => onNavigate('id-checker'),
    },
    { id: 'lucky-spin', label: 'Lucky Spin (Daily Free)', icon: RotateCw, action: () => onNavigate('lucky-spin') },
    { id: 'leaderboard', label: 'Leaderboard (Top Rankings)', icon: Trophy, action: () => onNavigate('leaderboard') },
    { id: 'invite', label: 'Invite & Earn', icon: Gift, action: () => onNavigate('invite') },
    { id: 'guide', label: 'အသုံးပြုနည်း User Guide', icon: BookOpen, action: () => onNavigate('guide') },
    { id: 'account', label: 'Account', icon: User, action: () => onNavigate('account') },
    {
      id: 'platforms',
      label: 'Android APK · iOS & Web',
      icon: Smartphone,
      action: () => {
        onClose();
        onOpenPlatforms();
      },
    },
    { id: 'privacy', label: 'Privacy Policy', icon: Lock, action: () => onNavigate('privacy') },
    { id: 'terms', label: 'Terms & Conditions', icon: FileText, action: () => onNavigate('terms') },
    { id: 'account-deletion', label: 'Delete Account', icon: Trash2, action: () => onNavigate('account-deletion') },
    {
      id: 'admin',
      label: 'Admin Panel',
      icon: ShieldCheck,
      action: () => onNavigate('admin'),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-black/65 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Menu Bar"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-72 sm:w-80 h-full apple-glass-surface border-r border-white/[0.14] p-4 flex flex-col justify-between overflow-y-auto">
        <div className="space-y-4">
          {/* Header with Custom HJN Logo */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.1]">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl overflow-hidden border border-yellow-400/40 bg-black/60 shrink-0">
                <img
                  src={BRAND_LOGO_PATH}
                  alt="HJN GAME SHOP Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </span>
              <span className="font-brand text-sm font-extrabold tracking-tight text-[#F8FAFC]">
                HJN <span className="text-[#FACC15]">GAME SHOP</span>
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Menu ပိတ်မည်"
              className="w-8 h-8 rounded-full apple-glass-panel border border-white/[0.12] flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Apple Glass Menu List */}
          <div className="space-y-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`relative w-full p-2.5 rounded-2xl border flex items-center gap-3 text-left transition-all cursor-pointer ${
                    isActive
                      ? 'apple-glass-yellow-tint border-[#FACC15]/70'
                      : 'apple-glass-panel border-white/[0.1] hover:border-yellow-400/45'
                  }`}
                >
                  <span className="w-8 h-8 rounded-xl apple-glass-yellow-tint border border-yellow-400/25 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#FACC15]" />
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-[#F8FAFC] truncate">
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="ml-auto px-1.5 py-0.5 rounded-full apple-glass-yellow text-[#06070A] font-mono text-[9px] font-bold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 mt-4 border-t border-white/[0.1] space-y-2.5 text-[11px] text-[#94A3B8]">
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="w-full px-3 py-2 rounded-xl apple-glass-panel border border-white/[0.12] hover:border-[#FACC15]/60 flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[#E2E8F0]">
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#FACC15]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-[#94A3B8]" />
                )}
                <span>UI Sound Effects</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                  soundEnabled
                    ? 'apple-glass-yellow text-[#06070A]'
                    : 'bg-white/10 text-[#94A3B8]'
                }`}
              >
                {soundEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          <div className="flex items-center justify-between gap-2">
            <div>
              <div>24/7 Self-Service Esports Store</div>
              <div className="text-[#FACC15] mt-0.5">Wallet Top-Up ≤ 15 Mins</div>
            </div>
            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="px-2.5 py-1 rounded-full apple-glass-panel border border-white/[0.14] text-[10px] font-semibold text-[#FACC15] hover:border-[#FACC15] cursor-pointer shrink-0"
              >
                Intro ကြည့်ရန်
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
