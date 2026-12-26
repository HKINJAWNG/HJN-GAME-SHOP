import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Crown, Trophy, Medal, ShoppingBag, Loader2 } from 'lucide-react';
import { fetchLeaderboardFromFirestore } from '../services/firestoreShopService';
import { LeaderboardEntry } from '../types/shop';

interface LeaderboardViewProps {
  currentUid?: string;
  currentName?: string;
  onBack: () => void;
  onBuyMore: () => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  currentUid,
  currentName,
  onBack,
  onBuyMore,
}) => {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const list = await fetchLeaderboardFromFirestore();
        if (active) setEntries(list);
      } catch {
        if (active) setEntries([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const rankedList = useMemo(() => {
    const sorted = [...entries].sort((a, b) => {
      const valA = period === 'weekly' ? a.weeklySpendMmk : a.monthlySpendMmk;
      const valB = period === 'weekly' ? b.weeklySpendMmk : b.monthlySpendMmk;
      return valB - valA;
    });
    return sorted.slice(0, 10);
  }, [entries, period]);

  const top1 = rankedList[0];
  const top2 = rankedList[1];
  const top3 = rankedList[2];
  const restRanks = rankedList.slice(3, 10);

  const myIndex = useMemo(() => {
    if (!currentUid) return -1;
    return entries
      .slice()
      .sort((a, b) =>
        period === 'weekly'
          ? b.weeklySpendMmk - a.weeklySpendMmk
          : b.monthlySpendMmk - a.monthlySpendMmk
      )
      .findIndex((e) => e.uid === currentUid);
  }, [entries, currentUid, period]);

  const myEntry = myIndex >= 0 ? entries.find((e) => e.uid === currentUid) : undefined;
  const mySpend = myEntry
    ? period === 'weekly'
      ? myEntry.weeklySpendMmk
      : myEntry.monthlySpendMmk
    : 0;

  const getSpend = (entry?: LeaderboardEntry) =>
    entry ? (period === 'weekly' ? entry.weeklySpendMmk : entry.monthlySpendMmk) : 0;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-44 lg:pb-28 space-y-5">
      {/* Header */}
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
            <h1 className="font-display text-lg font-extrabold text-[#06070A]">Leaderboard</h1>
            <p className="text-[11px] text-[#06070A]/80">
              Top Spender Rankings · HJN GAME SHOP
            </p>
          </div>
        </div>
        <Trophy className="w-5 h-5 shrink-0" />
      </div>

      {/* Weekly / Monthly Apple Segmented Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full apple-glass-surface border border-white/[0.12]">
        <button
          type="button"
          onClick={() => setPeriod('weekly')}
          className={`py-2.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
            period === 'weekly'
              ? 'apple-glass-yellow text-[#06070A] font-bold'
              : 'text-[#94A3B8] hover:text-[#FACC15]'
          }`}
        >
          Weekly Top
        </button>
        <button
          type="button"
          onClick={() => setPeriod('monthly')}
          className={`py-2.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
            period === 'monthly'
              ? 'apple-glass-yellow text-[#06070A] font-bold'
              : 'text-[#94A3B8] hover:text-[#FACC15]'
          }`}
        >
          Monthly Top
        </button>
      </div>

      {loading ? (
        <div className="p-8 rounded-[24px] apple-glass-surface border border-white/[0.12] flex items-center justify-center gap-2.5 text-xs text-[#FACC15]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Leaderboard စာရင်း ရယူနေပါသည်...</span>
        </div>
      ) : rankedList.length === 0 ? (
        <div className="p-8 rounded-[24px] apple-glass-surface border border-white/[0.12] text-center space-y-3">
          <Trophy className="w-8 h-8 text-[#FACC15] mx-auto" />
          <div className="text-sm font-bold text-[#F8FAFC]">No Rankings Yet</div>
          <p className="text-xs text-[#94A3B8]">
            Game Item ဝယ်ယူမှု ပြုလုပ်ပြီးသည်နှင့် Top Spender Leaderboard တွင် စာရင်းဝင်ပါမည်။
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium */}
          <div className="grid grid-cols-3 gap-2.5 items-end pt-3">
            {/* #2 Silver */}
            <div className="p-3 rounded-[22px] apple-glass-surface border border-slate-300/30 text-center space-y-2">
              <div className="w-8 h-8 mx-auto rounded-full bg-slate-300/20 border border-slate-300/50 flex items-center justify-center text-slate-200 font-mono text-xs font-extrabold">
                2
              </div>
              <div className="text-xs font-bold text-[#F8FAFC] truncate">
                {top2 ? top2.displayName : '—'}
              </div>
              <div className="font-price text-xs font-extrabold text-slate-200 tabular-nums">
                {top2 ? `${getSpend(top2).toLocaleString()} Ks` : '—'}
              </div>
            </div>

            {/* #1 Satin Gold */}
            <div className="p-3.5 rounded-[24px] apple-glass-yellow text-[#06070A] text-center space-y-2 shadow-[0_14px_40px_rgba(250,204,21,0.28)] -mt-3">
              <div className="w-9 h-9 mx-auto rounded-full bg-black/15 flex items-center justify-center">
                <Crown className="w-4 h-4 text-[#06070A]" />
              </div>
              <div className="font-mono text-[10px] font-extrabold uppercase tracking-wider">
                #1 Champion
              </div>
              <div className="text-xs sm:text-sm font-extrabold truncate">
                {top1 ? top1.displayName : '—'}
              </div>
              <div className="font-price text-xs sm:text-sm font-extrabold tabular-nums">
                {top1 ? `${getSpend(top1).toLocaleString()} Ks` : '—'}
              </div>
            </div>

            {/* #3 Bronze */}
            <div className="p-3 rounded-[22px] apple-glass-surface border border-amber-500/35 text-center space-y-2">
              <div className="w-8 h-8 mx-auto rounded-full bg-amber-500/20 border border-amber-500/45 flex items-center justify-center text-amber-300 font-mono text-xs font-extrabold">
                <Medal className="w-4 h-4" />
              </div>
              <div className="text-xs font-bold text-[#F8FAFC] truncate">
                {top3 ? top3.displayName : '—'}
              </div>
              <div className="font-price text-xs font-extrabold text-amber-300 tabular-nums">
                {top3 ? `${getSpend(top3).toLocaleString()} Ks` : '—'}
              </div>
            </div>
          </div>

          {/* Ranks 04 - 10 */}
          {restRanks.length > 0 && (
            <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] divide-y divide-white/[0.08] overflow-hidden">
              {restRanks.map((entry, idx) => {
                const rankNumber = idx + 4;
                const isMe = currentUid && entry.uid === currentUid;
                return (
                  <div
                    key={entry.uid}
                    className={`px-4 py-3 flex items-center justify-between gap-3 ${
                      isMe ? 'bg-[#FACC15]/10' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-xl apple-glass-panel border border-white/[0.1] font-mono text-xs font-bold text-[#94A3B8] flex items-center justify-center shrink-0 tabular-nums">
                        {String(rankNumber).padStart(2, '0')}
                      </span>
                      <span className="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                        {entry.displayName}
                        {isMe ? ' (You)' : ''}
                      </span>
                    </div>
                    <span className="font-price text-xs sm:text-sm font-extrabold text-[#FACC15] tabular-nums shrink-0">
                      {getSpend(entry).toLocaleString()} Ks
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Sticky Bottom Your Rank + Buy More Bar */}
      <div className="fixed bottom-[82px] lg:bottom-5 left-3 right-3 z-30 max-w-4xl mx-auto p-3 sm:p-3.5 rounded-2xl apple-glass-surface border border-yellow-400/35 shadow-2xl flex items-center justify-between gap-3 mb-[env(safe-area-inset-bottom)]">
        <div className="min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">
            Your Rank ({period === 'weekly' ? 'Weekly' : 'Monthly'})
          </div>
          <div className="text-xs sm:text-sm font-bold text-[#F8FAFC] truncate tabular-nums">
            {myIndex >= 0 ? `#${myIndex + 1}` : 'Unranked'} · {currentName || 'Guest'} ·{' '}
            <span className="text-[#FACC15] font-price font-extrabold tabular-nums">{mySpend.toLocaleString()} Ks</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onBuyMore}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 shrink-0 cursor-pointer"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Buy More</span>
        </button>
      </div>
    </div>
  );
};
