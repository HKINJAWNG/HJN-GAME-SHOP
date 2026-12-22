import React, { useEffect, useState } from 'react';
import {
  Plus,
  ShoppingBag,
  Clock,
  BookOpen,
  Star,
  Phone,
  Send,
  MessageCircle,
  Globe,
  ShieldCheck,
  KeyRound,
  Monitor,
  Bell,
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  UserPlus,
  LogOut,
  Trophy,
  Gift,
  Trash2,
  FileText,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Share2,
  Crown,
} from 'lucide-react';
import { getDefaultSupportChannels } from '../services/firestoreShopService';
import {
  changePasswordWithOldPassword,
  fetchPasswordStatus,
  fetchPurchasePinStatus,
  setPurchasePin,
} from '../services/authResetService';
import {
  SupportChannelConfig,
  SupportChannelIconType,
  UserAccount,
  VoucherRecord,
} from '../types/shop';
import { AppView } from './TopBar';
import { PinPad } from './PinPad';
import { playErrorSound, playTopUpSuccessSound } from '../utils/soundEffects';
import { getVipTierInfo } from '../utils/vipTier';

interface AccountViewProps {
  account: UserAccount | null;
  loadingUserData?: boolean;
  walletBalance: number;
  ordersCount: number;
  totalSpentMmk?: number;
  vouchers?: VoucherRecord[];
  supportChannels?: SupportChannelConfig[];
  onNavigate: (view: AppView) => void;
  onOpenRegister: () => void;
  onOpenServiceNotif: () => void;
  onOpenForgotPassword?: () => void;
  onCopySuccess?: (text: string) => void;
  onLogout: () => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  account,
  loadingUserData = false,
  walletBalance,
  ordersCount,
  totalSpentMmk,
  vouchers = [],
  supportChannels,
  onNavigate,
  onOpenRegister,
  onOpenServiceNotif,
  onOpenForgotPassword,
  onCopySuccess,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<'info' | 'security' | 'contact'>('info');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showPasswordPanel, setShowPasswordPanel] = useState(false);

  // Verified password state
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [loadingPwStatus, setLoadingPwStatus] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwSubmitting, setPwSubmitting] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  // 6-Digit Purchase PIN state
  const [showPinPanel, setShowPinPanel] = useState(false);
  const [hasPurchasePin, setHasPurchasePin] = useState<boolean | null>(null);
  const [pinStep, setPinStep] = useState<'current' | 'new' | 'confirm'>('new');
  const [pinValue, setPinValue] = useState('');
  const [currentPinDraft, setCurrentPinDraft] = useState('');
  const [newPinDraft, setNewPinDraft] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [pinError, setPinError] = useState('');
  const [pinSuccess, setPinSuccess] = useState('');
  const [pinShakeKey, setPinShakeKey] = useState(0);

  useEffect(() => {
    if (!account || activeTab !== 'security') return;
    let active = true;
    setLoadingPwStatus(true);
    void Promise.all([fetchPasswordStatus(), fetchPurchasePinStatus()])
      .then(([pwRes, pinRes]) => {
        if (!active) return;
        setHasPassword(pwRes.hasPassword);
        setHasPurchasePin(pinRes.hasPin);
      })
      .catch(() => {
        if (!active) return;
        setHasPassword(null);
        setHasPurchasePin(null);
      })
      .finally(() => {
        if (active) setLoadingPwStatus(false);
      });
    return () => {
      active = false;
    };
  }, [account, activeTab, showPasswordPanel, showPinPanel]);

  const handleAccountPinComplete = async (entered: string) => {
    if (pinSubmitting) return;
    setPinError('');
    setPinSuccess('');
    if (pinStep === 'current') {
      setCurrentPinDraft(entered);
      setPinValue('');
      setPinStep('new');
      return;
    }
    if (pinStep === 'new') {
      setNewPinDraft(entered);
      setPinValue('');
      setPinStep('confirm');
      return;
    }
    if (entered !== newPinDraft) {
      playErrorSound();
      setPinShakeKey((k) => k + 1);
      setPinValue('');
      setPinError('Confirm PIN နှင့် မတူညီပါ။ ဂဏန်း ၆ လုံး ထပ်နှိပ်ပါ။');
      return;
    }
    setPinSubmitting(true);
    try {
      await setPurchasePin({
        pin: newPinDraft,
        confirmPin: entered,
        ...(hasPurchasePin && currentPinDraft ? { currentPin: currentPinDraft } : {}),
      });
      playTopUpSuccessSound();
      setHasPurchasePin(true);
      setPinSuccess('6-Digit Purchase PIN ကို လုံခြုံစွာ သိမ်းဆည်းပြီးပါပြီ။');
      setPinValue('');
      setCurrentPinDraft('');
      setNewPinDraft('');
      setPinStep('current');
    } catch (err) {
      playErrorSound();
      setPinShakeKey((k) => k + 1);
      setPinValue('');
      setPinError(err instanceof Error ? err.message : 'Purchase PIN ပြောင်းလဲ၍ မရပါ။');
      if (err instanceof Error && err.message.includes('လက်ရှိ Purchase PIN')) {
        setPinStep('current');
        setCurrentPinDraft('');
        setNewPinDraft('');
      }
    } finally {
      setPinSubmitting(false);
    }
  };

  if (loadingUserData && !account) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-4" aria-busy="true">
        <div className="h-44 rounded-[24px] apple-glass-surface border border-white/[0.12] p-5 space-y-4">
          <div className="h-4 w-32 rounded-lg bg-white/10" />
          <div className="h-8 w-44 rounded-lg bg-white/10" />
          <div className="h-3 w-56 rounded-lg bg-white/10" />
        </div>
        <div className="grid grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 rounded-2xl apple-glass-surface border border-white/[0.08]" />
          ))}
        </div>
        <div className="h-36 rounded-[22px] apple-glass-surface border border-white/[0.1]" />
      </div>
    );
  }

  if (!account) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 pb-24">
        <div className="p-6 rounded-[24px] apple-glass-surface border border-white/[0.14] text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl apple-glass-yellow text-[#06070A] flex items-center justify-center">
            <UserPlus className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-[#F8FAFC]">
              Account ဖွင့်လှစ်ရန် လိုအပ်ပါသည်
            </h1>
            <p className="text-xs sm:text-sm text-[#94A3B8] mt-1.5 leading-relaxed">
              HJN GAME SHOP ၏ Wallet နှင့် Member Card ဝန်ဆောင်မှုများကို အသုံးပြုရန်
              ပထမဦးဆုံး Account Register ပြုလုပ်ပေးပါ။
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenRegister}
            className="px-6 py-3 rounded-full apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer"
          >
            Account ဖွင့်မည် (Register)
          </button>
        </div>
      </div>
    );
  }

  const handleCopyContact = async (handle: string, id: string) => {
    try {
      await navigator.clipboard.writeText(handle);
      setCopiedId(id);
      onCopySuccess?.(`${handle} ကို Copy ယူပြီးပါပြီ`);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleVerifiedPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (!currentPassword) {
      playErrorSound();
      setPwError('အရင် Password ကို ထည့်သွင်းပေးပါ။');
      return;
    }
    if (newPassword.length < 6) {
      playErrorSound();
      setPwError('Password အသစ်သည် အနည်းဆုံး ၆ လုံး ရှိရပါမည်။');
      return;
    }
    if (newPassword !== confirmPassword) {
      playErrorSound();
      setPwError('Password အသစ်နှင့် Confirm Password တူညီမှု မရှိပါ။');
      return;
    }

    setPwSubmitting(true);
    try {
      await changePasswordWithOldPassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      playTopUpSuccessSound();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess('Password အသစ်ကို လုံခြုံစွာ ပြောင်းလဲသိမ်းဆည်းပြီးပါပြီ။');
      onCopySuccess?.('Password ပြောင်းလဲမှု အောင်မြင်ပါသည်');
    } catch (err) {
      playErrorSound();
      const errorWithCode = err as Error & { code?: string };
      if (errorWithCode.code === 'NO_PASSWORD_SET') {
        setHasPassword(false);
      }
      setPwError(
        err instanceof Error ? err.message : 'Password ပြောင်းလဲရာတွင် အမှားရှိနေပါသည်။'
      );
    } finally {
      setPwSubmitting(false);
    }
  };

  const renderContactIcon = (iconType: SupportChannelIconType | string) => {
    if (iconType === 'phone') return <Phone className="w-4 h-4 text-[#FACC15]" />;
    if (iconType === 'viber' || iconType === 'messenger') {
      return <MessageCircle className="w-4 h-4 text-[#FACC15]" />;
    }
    if (iconType === 'channel' || iconType === 'website') {
      return <Globe className="w-4 h-4 text-[#FACC15]" />;
    }
    if (iconType === 'facebook') return <Share2 className="w-4 h-4 text-[#FACC15]" />;
    return <Send className="w-4 h-4 text-[#FACC15]" />;
  };

  const effectiveTotalSpent = Math.max(0, Number(totalSpentMmk ?? account.totalSpentMmk ?? 0));
  const vip = getVipTierInfo(effectiveTotalSpent);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-5">
      {/* Apple Yellow Glass MEMBER CARD */}
      <div className="relative overflow-hidden rounded-[24px] p-5 apple-glass-yellow text-[#06070A]">
        <div
          aria-hidden="true"
          className="absolute -right-10 -top-10 w-36 h-36 rounded-full border-[14px] border-black/[0.08] pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -right-4 -bottom-12 w-32 h-32 rounded-full border-[12px] border-black/[0.07] pointer-events-none"
        />

        <div className="relative flex items-center justify-between gap-3 mb-4">
          <span className="text-[11px] font-mono font-bold tracking-wider uppercase text-[#06070A]/80">
            MEMBER CARD · {effectiveTotalSpent.toLocaleString()} Ks Spent
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/15 text-[10px] font-extrabold text-[#06070A] tabular-nums">
            <Crown className="w-3 h-3 fill-current" />
            <span>{vip.current.labelMm}</span>
            <span className="opacity-75">· {vip.current.pointsMultiplier}x</span>
          </span>
        </div>

        <div className="relative mb-5">
          <div className="text-xs font-medium text-[#06070A]/75">လက်ကျန်ငွေ</div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold text-[#06070A] tabular-nums">
            {walletBalance.toLocaleString()} <span className="text-sm font-bold">ကျပ်</span>
          </div>

          <div className="mt-3 max-w-sm">
            <div className="h-2 w-full rounded-full bg-black/15 overflow-hidden">
              <div
                className="h-full bg-[#06070A] rounded-full transition-all duration-300"
                style={{ width: `${Math.max(6, vip.progressPct)}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#06070A]/85 mt-1 tabular-nums">
              {vip.next ? (
                <>
                  <span>
                    {vip.next.labelMm} ထိ {vip.remainingToNextMmk.toLocaleString()} Ks လိုပါသည်
                  </span>
                  <span>{vip.progressPct}%</span>
                </>
              ) : (
                <span>Diamond VIP Max Tier Unlocked · 2x Points Cashback</span>
              )}
            </div>
          </div>
        </div>

        <div className="relative flex items-end justify-between gap-3">
          <div>
            <div className="font-display text-sm font-extrabold text-[#06070A]">
              {account.name}
            </div>
            <div className="font-mono text-[11px] text-[#06070A]/80 mt-0.5">
              ID {account.accountId} · {account.phoneOrHandle}
            </div>
          </div>
          <div className="w-8 h-6 rounded-md bg-black/25 border border-black/20 shrink-0" />
        </div>
      </div>

      {/* 4 Circular Apple Glass Quick Actions */}
      <div className="grid grid-cols-4 gap-3 text-center">
        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          className="flex flex-col items-center gap-1.5 group cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full apple-glass-yellow text-[#06070A] flex items-center justify-center group-hover:brightness-110 transition-all">
            <Plus className="w-5 h-5 stroke-[2.5]" />
          </span>
          <span className="text-xs font-medium text-[#CBD5E1]">ငွေဖြည့်</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="flex flex-col items-center gap-1.5 group cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full apple-glass-surface border border-white/[0.14] text-[#FACC15] flex items-center justify-center group-hover:border-[#FACC15] transition-colors">
            <ShoppingBag className="w-4 h-4" />
          </span>
          <span className="text-xs font-medium text-[#CBD5E1]">အော်ဒါ</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="flex flex-col items-center gap-1.5 group cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full apple-glass-surface border border-white/[0.14] text-[#FACC15] flex items-center justify-center group-hover:border-[#FACC15] transition-colors">
            <Clock className="w-4 h-4" />
          </span>
          <span className="text-xs font-medium text-[#CBD5E1]">မှတ်တမ်း</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('guide')}
          className="flex flex-col items-center gap-1.5 group cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full apple-glass-surface border border-white/[0.14] text-[#FACC15] flex items-center justify-center group-hover:border-[#FACC15] transition-colors">
            <BookOpen className="w-4 h-4" />
          </span>
          <span className="text-xs font-medium text-[#CBD5E1]">Guide</span>
        </button>
      </div>

      {/* Apple 3-Tab Segmented Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-full apple-glass-surface border border-white/[0.14]">
        {(
          [
            { id: 'info', label: 'အချက်အလက်' },
            { id: 'security', label: 'လုံခြုံရေး' },
            { id: 'contact', label: 'ဆက်သွယ်ရန်' },
          ] as const
        ).map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`py-2 px-2 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'apple-glass-yellow text-[#06070A] font-bold'
                  : 'text-[#94A3B8] hover:text-[#FACC15]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'info' && (
        <div className="space-y-3">
          <div className="p-4 rounded-[22px] apple-glass-surface border border-white/[0.12] space-y-3">
            <div className="grid grid-cols-3 text-center divide-x divide-white/[0.1]">
              <div>
                <div className="font-mono text-base font-bold text-[#F8FAFC] tabular-nums">
                  {account.points.toLocaleString()}
                </div>
                <div className="text-[11px] text-[#94A3B8] mt-0.5">Loyalty pts</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold text-[#F8FAFC] tabular-nums">
                  {ordersCount}
                </div>
                <div className="text-[11px] text-[#94A3B8] mt-0.5">Orders</div>
              </div>
              <div>
                <div className="font-mono text-xs sm:text-sm font-bold text-[#FACC15] tabular-nums">
                  {vip.current.labelMm}
                </div>
                <div className="text-[10px] text-[#94A3B8] mt-0.5">{vip.current.perkText}</div>
              </div>
            </div>
          </div>

          {/* My Vouchers Card */}
          <div className="p-4 rounded-[22px] apple-glass-surface border border-yellow-400/25 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
                <Gift className="w-4 h-4 shrink-0" />
                <span>My Vouchers (လျှော့ဈေးကူပွန်များ)</span>
              </div>
              <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
                {
                  vouchers.filter(
                    (v) => v.status === 'Active' && new Date(v.expiresAt).getTime() > Date.now()
                  ).length
                }{' '}
                active
              </span>
            </div>

            {vouchers.length === 0 ? (
              <div className="flex items-center justify-between gap-3 text-xs text-[#94A3B8]">
                <span>Active Voucher မရှိသေးပါ — Lucky Arcade မှ ကံစမ်းရယူနိုင်ပါသည်။</span>
                <button
                  type="button"
                  onClick={() => onNavigate('lucky-spin')}
                  className="min-h-[40px] px-3 rounded-xl apple-glass-panel border border-yellow-400/35 text-[11px] font-semibold text-[#FACC15] hover:border-[#FACC15] shrink-0 cursor-pointer whitespace-nowrap"
                >
                  Spin
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {vouchers.slice(0, 6).map((v) => {
                  const isExpired =
                    v.status === 'Active' && new Date(v.expiresAt).getTime() <= Date.now();
                  const statusLabel =
                    v.status === 'Used' ? 'Used' : isExpired ? 'Expired' : 'Active';
                  const expLabel = v.expiresAt
                    ? new Date(v.expiresAt).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                      })
                    : '-';
                  return (
                    <div
                      key={v.id}
                      className="p-3 rounded-2xl bg-black/40 border border-white/[0.08] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-[#FACC15] truncate">
                            {v.code}
                          </span>
                          <span className="text-white/25">·</span>
                          <span
                            className={`font-semibold ${
                              statusLabel === 'Active'
                                ? 'text-emerald-400'
                                : statusLabel === 'Used'
                                ? 'text-[#94A3B8]'
                                : 'text-amber-300'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8] tabular-nums">
                          -{v.discountMmk.toLocaleString()} Ks · Min {v.minOrderMmk.toLocaleString()} Ks · Exp {expLabel}
                        </div>
                      </div>
                      {statusLabel === 'Active' && (
                        <button
                          type="button"
                          onClick={() => onNavigate('all-games')}
                          className="min-h-[40px] px-3 rounded-xl apple-glass-yellow text-[11px] font-extrabold text-[#06070A] cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          Use in Shop
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-4 rounded-[22px] apple-glass-surface border border-white/[0.12] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
              <Clock className="w-4 h-4 shrink-0" />
              <span>၂၄ နာရီ Self-Service စနစ်</span>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Wallet ထဲ ငွေဖြည့်သွင်းမှုများကို ပုံမှန် ၁၅ မိနစ်အတွင်း ဆောင်ရွက်ပေးပြီး Game Item
              များကို ၂၄ နာရီ အချိန်မရွေး ကိုယ်တိုင်ဝယ်ယူနိုင်ပါသည်။
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="w-full p-4 rounded-2xl apple-glass-surface border border-white/[0.12] hover:border-[#FACC15] flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#F8FAFC]">
                <Bell className="w-4 h-4 text-[#FACC15]" />
                <span>Messages &amp; Update</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
            </button>

            <button
              type="button"
              onClick={onOpenServiceNotif}
              className="w-full p-4 rounded-2xl apple-glass-surface border border-white/[0.12] hover:border-[#FACC15] flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#F8FAFC]">
                <Star className="w-4 h-4 text-[#FACC15]" />
                <span>HJN Services ဝန်ဆောင်မှု</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="w-full p-4 rounded-2xl apple-glass-surface border border-white/[0.12] hover:border-[#FACC15] flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#F8FAFC]">
                <Trophy className="w-4 h-4 text-[#FACC15]" />
                <span>Leaderboard Rankings</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('invite')}
              className="w-full p-4 rounded-2xl apple-glass-surface border border-white/[0.12] hover:border-[#FACC15] flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#F8FAFC]">
                <Gift className="w-4 h-4 text-[#FACC15]" />
                <span>Invite &amp; Earn Rewards</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="w-full p-4 rounded-2xl apple-glass-panel border border-yellow-400/25 hover:border-[#FACC15] flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#FACC15]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Admin Panel (Wallet, Game Items &amp; Updates)</span>
            </div>
            <ChevronRight className="w-4 h-4 text-[#FACC15]" />
          </button>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-[11px] text-[#94A3B8]">
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="inline-flex items-center gap-1 hover:text-[#FACC15] cursor-pointer"
            >
              <FileText className="w-3 h-3" />
              <span>Privacy Policy</span>
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="hover:text-[#FACC15] cursor-pointer"
            >
              Terms &amp; Conditions
            </button>
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="space-y-3">
          <div className="rounded-[24px] apple-glass-surface border border-white/[0.14] divide-y divide-white/[0.08] overflow-hidden">
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#FACC15] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F8FAFC]">Email</div>
                  <div className="text-xs text-[#94A3B8] truncate">{account.email}</div>
                </div>
              </div>
              <span className="text-xs font-semibold text-emerald-400 shrink-0">✓ Verified</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowPasswordPanel((prev) => !prev);
                setPwError('');
                setPwSuccess('');
              }}
              className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <KeyRound className="w-4 h-4 text-[#FACC15] shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#F8FAFC]">Password စီမံရန်</div>
                  <div className="text-[11px] text-[#94A3B8]">
                    အရင် Password ထည့်သွင်းအတည်ပြုပြီးမှသာ ပြောင်းလဲနိုင်ပါသည်
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#94A3B8] transition-transform shrink-0 ${
                  showPasswordPanel ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showPasswordPanel && (
              <div className="p-5 space-y-4 apple-glass-panel">
                {loadingPwStatus ? (
                  <div className="flex items-center gap-2 text-xs text-[#FACC15] py-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Password အခြေအနေ စစ်ဆေးနေပါသည်...</span>
                  </div>
                ) : hasPassword === false ? (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-yellow-400/30 space-y-1.5">
                      <div className="text-xs font-bold text-[#FACC15]">
                        Password မသတ်မှတ်ရသေးပါ
                      </div>
                      <p className="text-[11px] text-[#CBD5E1] leading-relaxed">
                        လုံခြုံရေးအရ Password တိုက်ရိုက်ပြောင်းလဲခွင့် မပြုပါ။ Email OTP
                        Verification Code ဖြင့် အတည်ပြုပြီးမှသာ Password အသစ် သတ်မှတ်နိုင်ပါမည်။
                      </p>
                    </div>
                    {onOpenForgotPassword && (
                      <button
                        type="button"
                        onClick={onOpenForgotPassword}
                        className="w-full py-2.5 px-4 rounded-2xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer"
                      >
                        Forget Password? (Email OTP ဖြင့် Password သတ်မှတ်မည်)
                      </button>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleVerifiedPasswordChange} className="space-y-3">
                    <div>
                      <label
                        htmlFor="acc-current-pw"
                        className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                      >
                        အရင် Password (Current Password)
                      </label>
                      <div className="relative">
                        <input
                          id="acc-current-pw"
                          type={showCurrentPw ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="အရင် Password ကို ထည့်သွင်းပါ"
                          className="w-full pl-3.5 pr-10 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.12] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPw((v) => !v)}
                          aria-label={showCurrentPw ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#CBD5E1] cursor-pointer"
                        >
                          {showCurrentPw ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="acc-new-pw"
                        className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                      >
                        Password အသစ် (New Password)
                      </label>
                      <div className="relative">
                        <input
                          id="acc-new-pw"
                          type={showNewPw ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Password အသစ် (အနည်းဆုံး ၆ လုံး)"
                          className="w-full pl-3.5 pr-10 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.12] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPw((v) => !v)}
                          aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#CBD5E1] cursor-pointer"
                        >
                          {showNewPw ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="acc-confirm-pw"
                        className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                      >
                        Confirm Password
                      </label>
                      <div className="relative">
                        <input
                          id="acc-confirm-pw"
                          type={showConfirmPw ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Password အသစ် ထပ်မံထည့်ပါ"
                          className="w-full pl-3.5 pr-10 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.12] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPw((v) => !v)}
                          aria-label={
                            showConfirmPw ? 'Hide confirm password' : 'Show confirm password'
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#CBD5E1] cursor-pointer"
                        >
                          {showConfirmPw ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {pwError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 p-3 rounded-2xl bg-red-500/12 border border-red-500/30 text-xs text-red-300"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                        <span>{pwError}</span>
                      </div>
                    )}

                    {pwSuccess && (
                      <div className="flex items-start gap-2 p-3 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-xs text-emerald-300">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                        <span>{pwSuccess}</span>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={pwSubmitting}
                        className="flex-1 py-2.5 px-4 rounded-2xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                      >
                        {pwSubmitting ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>စစ်ဆေးနေသည်...</span>
                          </>
                        ) : (
                          <span>Confirm Change</span>
                        )}
                      </button>

                      {onOpenForgotPassword && (
                        <button
                          type="button"
                          onClick={onOpenForgotPassword}
                          className="py-2.5 px-4 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-semibold text-[#FACC15] cursor-pointer whitespace-nowrap"
                        >
                          Forget Password? (Email OTP)
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const nextOpen = !showPinPanel;
                setShowPinPanel(nextOpen);
                setPinError('');
                setPinSuccess('');
                setPinValue('');
                setCurrentPinDraft('');
                setNewPinDraft('');
                setPinStep(hasPurchasePin ? 'current' : 'new');
              }}
              className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-4 h-4 text-[#FACC15] shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#F8FAFC]">
                    6-Digit Purchase PIN {hasPurchasePin ? '· Active' : '· Not Set'}
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    ပစ္စည်းဝယ်ယူတိုင်း နှိပ်ရမည့် ဂဏန်း ၆ လုံး လုံခြုံရေး PIN
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#94A3B8] transition-transform shrink-0 ${
                  showPinPanel ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showPinPanel && (
              <div className="p-5 space-y-3.5 apple-glass-panel">
                <p className="text-[11px] text-[#CBD5E1] text-center leading-relaxed">
                  <strong>Purchase PIN</strong> သည် ပစ္စည်းဝယ်တိုင်း နှိပ်ရမည့် ဂဏန်း ၆ လုံး ဖြစ်ပြီး{' '}
                  <strong>Account Password နှင့် မတူပါ</strong>။
                  <br />
                  {pinStep === 'current'
                    ? 'လက်ရှိ ဂဏန်း ၆ လုံး Purchase PIN ကို နှိပ်ပါ။'
                    : pinStep === 'new'
                    ? 'Purchase PIN အသစ် ဂဏန်း ၆ လုံး သတ်မှတ်ပါ။'
                    : 'အတည်ပြုရန် တူညီသော ဂဏန်း ၆ လုံး ထပ်မံနှိပ်ပါ။'}
                </p>

                <PinPad
                  compact
                  length={6}
                  value={pinValue}
                  onChange={(val) => {
                    setPinValue(val);
                    if (pinError) setPinError('');
                  }}
                  autoSubmit
                  onComplete={(val) => void handleAccountPinComplete(val)}
                  loading={pinSubmitting}
                  error={pinError}
                  shakeKey={pinShakeKey}
                  showDigits={pinStep === 'new'}
                />

                {pinSuccess && (
                  <div className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-xs text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{pinSuccess}</span>
                  </div>
                )}

                {pinStep !== (hasPurchasePin ? 'current' : 'new') && (
                  <button
                    type="button"
                    onClick={() => {
                      setPinStep(hasPurchasePin ? 'current' : 'new');
                      setPinValue('');
                      setCurrentPinDraft('');
                      setNewPinDraft('');
                      setPinError('');
                    }}
                    className="w-full text-[11px] text-[#94A3B8] hover:text-white underline cursor-pointer"
                  >
                    အစမှ ပြန်စမည်
                  </button>
                )}
              </div>
            )}

            {onOpenForgotPassword && (
              <button
                type="button"
                onClick={onOpenForgotPassword}
                className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <KeyRound className="w-4 h-4 text-[#FACC15] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#FACC15]">
                      Forget Password? (Instant Reset Code)
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      အရင် Password မမှတ်မိပါက Interface Verification Code ဖြင့် ပြောင်းလဲရန်
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#FACC15] shrink-0" />
              </button>
            )}
          </div>

          <div className="p-4 rounded-[22px] apple-glass-surface border border-white/[0.12] space-y-3">
            <div className="text-xs font-semibold text-[#94A3B8]">Device များ (1)</div>
            <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Monitor className="w-4 h-4 text-[#FACC15] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F8FAFC] truncate">
                    Current Browser Session
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">Active now</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full apple-glass-yellow text-[11px] font-bold text-[#06070A] cursor-pointer shrink-0"
              >
                <LogOut className="w-3 h-3" />
                <span>Logout</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('account-deletion')}
            className="w-full p-4 rounded-[22px] bg-red-500/10 border border-red-400/30 hover:border-red-400/60 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <Trash2 className="w-4 h-4 text-red-400 shrink-0" />
              <div>
                <div className="text-xs font-bold text-red-300">Delete My Account</div>
                <div className="text-[11px] text-[#94A3B8]">
                  Profile နှင့် ကိုယ်ရေးအချက်အလက်များကို အပြီးတိုင်ဖျက်သိမ်းရန်
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-red-400 shrink-0" />
          </button>
        </div>
      )}

      {activeTab === 'contact' && (
        <div className="space-y-2.5">
          {(supportChannels && supportChannels.length > 0
            ? supportChannels
            : getDefaultSupportChannels()
          )
            .filter((ch) => ch.visible !== false && ch.id !== 'telegram-bot')
            .map((ch) => (
            <div
              key={ch.id}
              className="p-4 rounded-[22px] apple-glass-surface border border-white/[0.12] hover:border-[#FACC15]/60 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl apple-glass-yellow-tint border border-yellow-400/30 flex items-center justify-center shrink-0">
                  {renderContactIcon(ch.iconType || ch.id)}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#F8FAFC] truncate">{ch.name}</div>
                  <div className="font-mono text-[11px] text-[#FACC15] truncate mt-0.5">
                    {ch.handle}
                  </div>
                  <div className="text-[10px] text-[#94A3B8] truncate mt-0.5">
                    {ch.availability}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {ch.url && (
                  <a
                    href={ch.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${ch.name}`}
                    className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] flex items-center justify-center text-[#FACC15] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyContact(ch.handle, ch.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full apple-glass-yellow text-[11px] font-extrabold text-[#06070A] cursor-pointer"
                >
                  {copiedId === ch.id ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>{ch.actionText || 'Copy'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

