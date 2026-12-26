import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Gift,
  Copy,
  Check,
  Share2,
  Users,
  Award,
  HelpCircle,
  Search,
  ChevronRight,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  deriveUserInviteCode,
  ensureUserInviteCodeInFirestore,
  fetchInvitedFriendsFromFirestore,
} from '../services/firestoreShopService';
import { InvitedFriendRecord, UserAccount } from '../types/shop';

interface InviteEarnViewProps {
  firebaseUser: User | null;
  account: UserAccount | null;
  onBack: () => void;
  onOpenRegister: () => void;
  onOpenLuckySpin?: () => void;
  onToast: (variant: 'info' | 'success' | 'error', title: string, desc?: string) => void;
}

type InviteSubView = 'main' | 'friends' | 'rules' | 'how_it_works';
type FriendFilter = 'All' | 'Qualified' | 'In Progress' | 'Registered';

const PURCHASE_MILESTONES = [
  { label: 'New User Sign Up', threshold: 'Account Register', reward: '+3 Spin Tickets' },
  { label: 'First Purchase', threshold: 'Any First Order', reward: '+3 Spin Tickets' },
  { label: 'Tier 1 Milestone', threshold: '100,000 Ks', reward: '+2 Spin Tickets · 1,000 ကျပ်' },
  { label: 'Tier 2 Milestone', threshold: '500,000 Ks', reward: '+4 Spin Tickets · 3,500 ကျပ်' },
  { label: 'Tier 3 Milestone', threshold: '1,000,000 Ks', reward: '+6 Spin Tickets · 8,000 ကျပ်' },
  { label: 'Tier 4 Milestone', threshold: '2,000,000 Ks', reward: '+10 Spin Tickets · 18,000 ကျပ်' },
];

export const InviteEarnView: React.FC<InviteEarnViewProps> = ({
  firebaseUser,
  account,
  onBack,
  onOpenRegister,
  onOpenLuckySpin,
  onToast,
}) => {
  const [subView, setSubView] = useState<InviteSubView>('main');
  const [inviteCode, setInviteCode] = useState<string>('HJN-GUEST');
  const [friends, setFriends] = useState<InvitedFriendRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);

  const [friendFilter, setFriendFilter] = useState<FriendFilter>('All');
  const [friendSearch, setFriendSearch] = useState('');

  useEffect(() => {
    if (!firebaseUser || !account) {
      setInviteCode('HJN-GUEST');
      setFriends([]);
      return;
    }

    let active = true;
    const init = async () => {
      setLoading(true);
      try {
        const derived = deriveUserInviteCode(account.accountId);
        setInviteCode(derived);
        const code = await ensureUserInviteCodeInFirestore(
          firebaseUser.uid,
          account.accountId,
          account.name
        );
        const list = await fetchInvitedFriendsFromFirestore(firebaseUser.uid);
        if (active) {
          setInviteCode(code);
          setFriends(list);
        }
      } catch {
        if (active) setFriends([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [firebaseUser, account]);

  const inviteLink = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://hjngameshop.com';
    return `${origin}/?ref=${inviteCode}`;
  }, [inviteCode]);

  const qualifiedCount = friends.filter((f) => f.status === 'Qualified').length;
  const totalRewardsTickets = friends.length * 3 + qualifiedCount * 3;
  const totalRewardValueMmk = qualifiedCount * 1000 + Math.floor(qualifiedCount / 5) * 200;

  const filteredFriends = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    return friends.filter((f) => {
      const matchTab = friendFilter === 'All' || f.status === friendFilter;
      const matchSearch = !q || f.friendName.toLowerCase().includes(q);
      return matchTab && matchSearch;
    });
  }, [friends, friendFilter, friendSearch]);

  const handleCopy = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(type);
      onToast(
        'info',
        type === 'code' ? 'Invite Code Copy ယူပြီးပါပြီ' : 'Invite Link Copy ယူပြီးပါပြီ'
      );
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onToast('error', 'Copy ယူ၍မရပါ');
    }
  };

  const handleShare = async () => {
    if (!firebaseUser || !account) {
      onOpenRegister();
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'HJN GAME SHOP · Invite & Earn',
          text: `HJN GAME SHOP တွင် 24/7 Game Item ဝယ်ယူရန် ကျွန်ုပ်၏ Invite Code (${inviteCode}) ဖြင့် ဝင်ရောက်ပါ!`,
          url: inviteLink,
        });
        return;
      } catch {
        // User cancelled or unsupported; copy fallback below
      }
    }
    await handleCopy(inviteLink, 'link');
  };

  // --- SUB-VIEW 1: INVITED FRIENDS ---
  if (subView === 'friends') {
    const counts: Record<FriendFilter, number> = {
      All: friends.length,
      Qualified: friends.filter((f) => f.status === 'Qualified').length,
      'In Progress': friends.filter((f) => f.status === 'In Progress').length,
      Registered: friends.filter((f) => f.status === 'Registered').length,
    };

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
        <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSubView('main')}
              aria-label="Back"
              className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#06070A]" />
            </button>
            <div>
              <h1 className="font-display text-lg font-extrabold text-[#06070A]">
                Invited Friends
              </h1>
              <p className="text-[11px] text-[#06070A]/80">
                Total {friends.length} friends linked
              </p>
            </div>
          </div>
          <Users className="w-5 h-5 shrink-0" />
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-full apple-glass-surface border border-white/[0.12] overflow-x-auto">
          {(['All', 'Qualified', 'In Progress', 'Registered'] as const).map((tab) => {
            const active = friendFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFriendFilter(tab)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? 'apple-glass-yellow text-[#06070A] font-bold'
                    : 'text-[#94A3B8] hover:text-[#FACC15]'
                }`}
              >
                {tab} ({counts[tab]})
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={friendSearch}
            onChange={(e) => setFriendSearch(e.target.value)}
            placeholder="Search friends..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl apple-glass-surface border border-white/[0.12] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
          />
        </div>

        {filteredFriends.length === 0 ? (
          <div className="p-8 rounded-[24px] apple-glass-surface border border-white/[0.12] text-center space-y-2">
            <Users className="w-7 h-7 text-[#94A3B8] mx-auto" />
            <div className="text-xs font-semibold text-[#CBD5E1]">No friends match this view.</div>
          </div>
        ) : (
          <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] divide-y divide-white/[0.08] overflow-hidden">
            {filteredFriends.map((f) => (
              <div key={f.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#F8FAFC] truncate">
                    {f.friendName}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] font-mono mt-0.5 tabular-nums">
                    Purchased: {f.totalPurchaseMmk.toLocaleString()} Ks
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                    f.status === 'Qualified'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : f.status === 'In Progress'
                      ? 'bg-yellow-400/15 text-[#FACC15]'
                      : 'bg-white/10 text-[#CBD5E1]'
                  }`}
                >
                  {f.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // --- SUB-VIEW 2: REWARD RULES ---
  if (subView === 'rules') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
        <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSubView('main')}
              aria-label="Back"
              className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#06070A]" />
            </button>
            <div>
              <h1 className="font-display text-lg font-extrabold text-[#06070A]">Reward Rules</h1>
              <p className="text-[11px] text-[#06070A]/80">
                Purchase Milestones &amp; Invite Bonuses
              </p>
            </div>
          </div>
          <Award className="w-5 h-5 shrink-0" />
        </div>

        <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 space-y-3">
          <h2 className="font-display text-sm font-bold text-[#FACC15]">Purchase Milestones</h2>
          <div className="space-y-2">
            {PURCHASE_MILESTONES.map((m) => (
              <div
                key={m.label}
                className="p-3 rounded-2xl apple-glass-panel border border-white/[0.08] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#F8FAFC]">{m.label}</div>
                  <div className="text-[11px] text-[#94A3B8] font-mono">{m.threshold}</div>
                </div>
                <div className="text-xs font-bold text-emerald-400 text-right shrink-0">
                  {m.reward}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[24px] apple-glass-surface border border-yellow-400/30 p-4 space-y-2.5">
          <h2 className="font-display text-sm font-bold text-[#FACC15]">Invite Count Bonus</h2>
          <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1] flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#F8FAFC]">5 Qualified Friends</div>
              <div className="text-[11px] text-[#94A3B8]">Every 5 friends completing ≥ 10,000 Ks</div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-extrabold text-[#FACC15]">+1 Spin Ticket</div>
              <div className="text-[11px] font-bold text-emerald-400">+200 ကျပ် Bonus</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- SUB-VIEW 3: HOW IT WORKS ---
  if (subView === 'how_it_works') {
    const steps = [
      {
        num: '01',
        title: 'Share your code',
        desc: 'Copy your unique HJN Invite Code or Invite Link and send it to friends on Telegram, Messenger, or Facebook.',
      },
      {
        num: '02',
        title: 'Friend registers',
        desc: 'Your friend signs in with Google on HJN GAME SHOP and enters your Invite Code during registration.',
      },
      {
        num: '03',
        title: 'Friend purchases',
        desc: 'When your friend tops up wallet and buys any game packages, their milestone progress updates automatically.',
      },
      {
        num: '04',
        title: 'Rewards arrive',
        desc: 'Spin Tickets and MMK rewards unlock automatically once each milestone or 5-friend bonus is reached.',
      },
    ];

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
        <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSubView('main')}
              aria-label="Back"
              className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#06070A]" />
            </button>
            <div>
              <h1 className="font-display text-lg font-extrabold text-[#06070A]">How It Works</h1>
              <p className="text-[11px] text-[#06070A]/80">4 Simple Steps to Earn Rewards</p>
            </div>
          </div>
          <HelpCircle className="w-5 h-5 shrink-0" />
        </div>

        <div className="space-y-3">
          {steps.map((s) => (
            <div
              key={s.num}
              className="p-4 rounded-[22px] apple-glass-surface border border-white/[0.12] flex items-start gap-3"
            >
              <span className="w-8 h-8 rounded-xl apple-glass-yellow text-[#06070A] font-mono text-xs font-extrabold flex items-center justify-center shrink-0">
                {s.num}
              </span>
              <div>
                <h2 className="font-display text-sm font-bold text-[#F8FAFC]">{s.title}</h2>
                <p className="text-xs text-[#CBD5E1] leading-relaxed mt-1">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSubView('main')}
          className="w-full py-3 rounded-2xl apple-glass-yellow text-xs sm:text-sm font-extrabold text-[#06070A] cursor-pointer"
        >
          Back to Invite &amp; Earn
        </button>
      </div>
    );
  }

  // --- MAIN VIEW: INVITE & EARN ---
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
      <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="နောက်သို့"
            className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#06070A]" />
          </button>
          <div>
            <h1 className="font-display text-lg font-extrabold text-[#06070A]">
              Invite &amp; Earn
            </h1>
            <p className="text-[11px] text-[#06070A]/80">
              သူငယ်ချင်းများကို ဖိတ်ခေါ်ပြီး Spin Tickets &amp; MMK ရယူပါ
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSubView('how_it_works')}
          aria-label="How It Works"
          className="w-8 h-8 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
        >
          <HelpCircle className="w-4 h-4 text-[#06070A]" />
        </button>
      </div>

      {!firebaseUser || !account ? (
        <div className="p-6 rounded-[24px] apple-glass-surface border border-white/[0.14] text-center space-y-3">
          <Gift className="w-8 h-8 text-[#FACC15] mx-auto" />
          <div className="text-sm font-bold text-[#F8FAFC]">
            ကိုယ်ပိုင် Invite Code ရယူရန် Account ဝင်ပါ
          </div>
          <p className="text-xs text-[#94A3B8]">
            Google Account ဖြင့် Register ပြုလုပ်ပြီးသည်နှင့် ကိုယ်ပိုင် Invite Code နှင့် Link ရရှိပါမည်။
          </p>
          <button
            type="button"
            onClick={onOpenRegister}
            className="px-5 py-2.5 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      ) : (
        <>
          {/* Invite Code & Link Card */}
          <div className="p-4 rounded-[24px] apple-glass-surface border border-white/[0.14] space-y-3">
            <div className="p-3 rounded-2xl apple-glass-panel border border-yellow-400/25 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] text-[#94A3B8]">YOUR INVITE CODE</div>
                <div className="font-mono text-base font-extrabold text-[#FACC15] tracking-wider">
                  {inviteCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(inviteCode, 'code')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full apple-glass-yellow text-xs font-bold text-[#06070A] cursor-pointer shrink-0"
              >
                {copiedKey === 'code' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'code' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.1] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] text-[#94A3B8]">INVITE LINK</div>
                <div className="font-mono text-[11px] text-[#E2E8F0] truncate">{inviteLink}</div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(inviteLink, 'link')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-[#FACC15] cursor-pointer shrink-0"
              >
                {copiedKey === 'link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copy</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="w-full py-3 rounded-2xl apple-glass-yellow text-xs sm:text-sm font-extrabold text-[#06070A] hover:brightness-110 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Invite Link</span>
            </button>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3.5 rounded-2xl apple-glass-surface border border-white/[0.12]">
              <div className="text-[11px] text-[#94A3B8]">Total Invited</div>
              <div className="font-mono text-xl font-extrabold text-[#F8FAFC] mt-1 tabular-nums">
                {loading ? '—' : friends.length}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl apple-glass-surface border border-white/[0.12]">
              <div className="text-[11px] text-[#94A3B8]">Qualified Friends</div>
              <div className="font-mono text-xl font-extrabold text-emerald-400 mt-1 tabular-nums">
                {loading ? '—' : qualifiedCount}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl apple-glass-surface border border-white/[0.12]">
              <div className="text-[11px] text-[#94A3B8]">Total Rewards</div>
              <div className="font-mono text-xl font-extrabold text-[#FACC15] mt-1 tabular-nums">
                {loading ? '—' : `${totalRewardsTickets} Tickets`}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl apple-glass-surface border border-white/[0.12]">
              <div className="text-[11px] text-[#94A3B8]">Total Value (Ks)</div>
              <div className="font-mono text-xl font-extrabold text-[#F8FAFC] mt-1 tabular-nums">
                {loading ? '—' : `${totalRewardValueMmk.toLocaleString()} Ks`}
              </div>
            </div>
          </div>

          {onOpenLuckySpin && (
            <button
              type="button"
              onClick={onOpenLuckySpin}
              className="w-full min-h-[56px] p-3.5 rounded-2xl apple-glass-surface border border-yellow-400/35 hover:border-[#FACC15] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F8FAFC] truncate">
                  Your Spin Tickets: <span className="font-mono text-[#FACC15] tabular-nums">{account?.spinTickets ?? 0}</span>
                </div>
                <div className="text-[11px] text-[#94A3B8] truncate">
                  Open Lucky Spin to use your Free Daily Spin or Tickets
                </div>
              </div>
              <span className="px-3.5 py-2 rounded-xl apple-glass-yellow text-[11px] font-extrabold text-[#06070A] whitespace-nowrap shrink-0">
                Spin Now
              </span>
            </button>
          )}
        </>
      )}

      {/* Action Navigation Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setSubView('rules')}
          className="p-3.5 rounded-2xl apple-glass-surface border border-white/[0.12] hover:border-[#FACC15] flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Award className="w-4 h-4 text-[#FACC15] shrink-0" />
            <span className="text-xs font-bold text-[#F8FAFC] truncate">Reward Rules</span>
          </div>
          <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setSubView('friends')}
          className="p-3.5 rounded-2xl apple-glass-surface border border-white/[0.12] hover:border-[#FACC15] flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-[#FACC15] shrink-0" />
            <span className="text-xs font-bold text-[#F8FAFC] truncate">
              Invited Friends ({friends.length})
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
        </button>
      </div>

      {/* Reward Preview */}
      <div className="p-4 rounded-[24px] apple-glass-surface border border-white/[0.12] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#FACC15]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Reward Preview</span>
          </div>
          <button
            type="button"
            onClick={() => setSubView('rules')}
            className="text-[11px] font-semibold text-[#CBD5E1] hover:text-[#FACC15] cursor-pointer"
          >
            View all →
          </button>
        </div>
        <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.08] flex items-center justify-between gap-3 text-xs">
          <span className="text-[#CBD5E1]">New Friend Sign Up &amp; First Order</span>
          <span className="font-bold text-emerald-400">+3 Spin Tickets</span>
        </div>
        {loading && (
          <div className="flex items-center gap-2 text-[11px] text-[#94A3B8]">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>Syncing referral data...</span>
          </div>
        )}
      </div>
    </div>
  );
};
