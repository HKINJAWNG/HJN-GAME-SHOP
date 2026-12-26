import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Coins, Gift, Loader2, Target, Ticket } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  fetchLuckySpinFeed,
  fetchLuckySpinHistoryFromFirestore,
  getMmtDayKey,
  performLuckySpinInFirestore,
} from '../services/firestoreShopService';
import { fetchServerMmtTime } from '../services/authResetService';
import {
  LUCKY_SPIN_PRIZES,
  LuckySpinFeedItem,
  LuckySpinPrize,
  LuckySpinRecord,
  UserAccount,
  VoucherRecord,
} from '../types/shop';
import {
  playClickSound,
  playErrorSound,
  playTopUpSuccessSound,
} from '../utils/soundEffects';

interface LuckySpinViewProps {
  firebaseUser: User | null;
  account: UserAccount | null;
  vouchers?: VoucherRecord[];
  onBack: () => void;
  onOpenRegister: () => void;
  onOpenInvite: () => void;
  onGoToShop?: () => void;
  onToast: (
    variant: 'info' | 'success' | 'error' | 'wallet',
    title: string,
    desc?: string
  ) => void;
}

const SEGMENT_COUNT = LUCKY_SPIN_PRIZES.length;
const SEGMENT_DEG = 360 / SEGMENT_COUNT;

const PRIZE_DISPLAY_ORDER = [
  'mmk_1000',
  'mmk_500',
  'mmk_300',
  'mmk_100',
  'mmk_50',
  'mmk_10',
  'ticket_3',
] as const;

function getMmtCountdownToMidnight(nowMs: number): string {
  const mmtMs = nowMs + 390 * 60 * 1000;
  const msInDay = 24 * 60 * 60 * 1000;
  const remaining = Math.max(0, msInDay - (mmtMs % msInDay));
  const hrs = Math.floor(remaining / 3600000);
  const mins = Math.floor((remaining % 3600000) / 60000);
  const secs = Math.floor((remaining % 60000) / 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildWedgePath(index: number, radius: number): string {
  const startAngle = ((index * SEGMENT_DEG - 90) * Math.PI) / 180;
  const endAngle = (((index + 1) * SEGMENT_DEG - 90) * Math.PI) / 180;
  const x1 = 160 + radius * Math.cos(startAngle);
  const y1 = 160 + radius * Math.sin(startAngle);
  const x2 = 160 + radius * Math.cos(endAngle);
  const y2 = 160 + radius * Math.sin(endAngle);
  return `M 160 160 L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

export const LuckySpinView: React.FC<LuckySpinViewProps> = ({
  firebaseUser,
  account,
  vouchers = [],
  onBack,
  onOpenRegister,
  onOpenInvite,
  onGoToShop,
  onToast,
}) => {
  const [serverDayKey, setServerDayKey] = useState<string>(() => getMmtDayKey());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [history, setHistory] = useState<LuckySpinRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [liveFeed, setLiveFeed] = useState<LuckySpinFeedItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);

  const [spinning, setSpinning] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [lastWonPrize, setLastWonPrize] = useState<LuckySpinPrize | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const wheelTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    void fetchServerMmtTime()
      .then((res) => {
        if (!active) return;
        if (res.mmtDayKey) setServerDayKey(res.mmtDayKey);
        if (res.nowMs) setNowMs(res.nowMs);
      })
      .catch(() => undefined);

    void fetchLuckySpinFeed()
      .then((items) => {
        if (active) setLiveFeed(items);
      })
      .finally(() => {
        if (active) setFeedLoading(false);
      });

    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      active = false;
      window.clearInterval(interval);
      if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!firebaseUser) {
      setHistory([]);
      return;
    }
    let active = true;
    setHistoryLoading(true);
    void fetchLuckySpinHistoryFromFirestore(firebaseUser.uid)
      .then((items) => {
        if (active) setHistory(items);
      })
      .catch(() => {
        if (active) setHistory([]);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const spinTickets = Math.max(0, Math.floor(account?.spinTickets ?? 0));
  const lastSpinDayKey = account?.lastLuckySpinDayKey ?? '';
  const hasFreeDailySpin = Boolean(!lastSpinDayKey || lastSpinDayKey < serverDayKey);
  const spinsAvailableNow = firebaseUser && account ? (hasFreeDailySpin ? 1 : 0) + spinTickets : 0;
  const canSpinNow = hasFreeDailySpin || spinTickets >= 1;
  const countdown = useMemo(() => getMmtCountdownToMidnight(nowMs), [nowMs]);

  const orderedPrizes = useMemo(
    () =>
      PRIZE_DISPLAY_ORDER.map((id) => LUCKY_SPIN_PRIZES.find((p) => p.id === id)).filter(
        (p): p is LuckySpinPrize => Boolean(p)
      ),
    []
  );

  const bezelTicks = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);

  const handleSpin = async () => {
    if (spinning) return;
    if (!firebaseUser || !account) {
      onOpenRegister();
      return;
    }
    if (!canSpinNow) {
      playErrorSound();
      onToast(
        'info',
        'ကံစမ်းလက်မှတ် မကျန်တော့ပါ',
        'မနက်ဖြန် Free Daily Spin ပြန်ရမည် (သို့) Invite & Earn မှ Spin Ticket ရယူပါ။'
      );
      return;
    }

    setErrorMsg(null);
    setLastWonPrize(null);
    setSpinning(true);
    playClickSound();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try {
      const result = await performLuckySpinInFirestore(firebaseUser.uid);
      const centerAngle = result.segmentIndex * SEGMENT_DEG + SEGMENT_DEG / 2;
      const targetMod = (360 - centerAngle) % 360;

      setRotationDeg((prev) => {
        const currentMod = ((prev % 360) + 360) % 360;
        const delta = (targetMod - currentMod + 360) % 360;
        const extraTurns = prefersReducedMotion ? 0 : 6 * 360;
        return prev + extraTurns + delta;
      });

      const delayMs = prefersReducedMotion ? 120 : 4200;
      wheelTimerRef.current = window.setTimeout(() => {
        setSpinning(false);
        setLastWonPrize(result.prize);
        playTopUpSuccessSound();

        const modeLabel = result.mode === 'daily' ? 'Free Daily' : 'Spin Ticket';
        const winText =
          result.prize.prizeType === 'voucher'
            ? '500 Ks OFF Voucher (Min 2,000 Ks · 7 ရက်)'
            : result.prize.label;

        onToast(
          result.prize.prizeType === 'wallet_mmk' ? 'wallet' : 'success',
          `ဂုဏ်ယူပါသည် · ${winText}`,
          `${modeLabel} ဖြင့် ဆုရရှိပြီး Account ထဲ ထည့်သွင်းပြီးပါပြီ`
        );

        setHistory((prev) =>
          [
            {
              uid: firebaseUser.uid,
              spinId: result.spinId,
              dayKey: result.dayKey,
              mode: result.mode,
              prizeId: result.prize.id,
              prizeLabel: result.prize.label,
              prizeType: result.prize.prizeType,
              prizeAmount: result.prize.amount,
              spunAt: new Date().toISOString(),
            },
            ...prev,
          ].slice(0, 20)
        );
      }, delayMs);
    } catch (err) {
      setSpinning(false);
      playErrorSound();
      const rawMsg =
        err instanceof Error
          ? err.message
          : 'Lucky Arcade လုပ်ဆောင်၍ မရပါ။ ပြန်လည် ကြိုးစားပေးပါ။';
      const isJsonError = rawMsg.trim().startsWith('{') && rawMsg.includes('"operationType"');
      const displayMsg = isJsonError
        ? 'ကံစမ်းမှု လုပ်ဆောင်ရာတွင် ခွင့်ပြုချက် အမှားရှိနေပါသည်။ Page ကို Refresh လုပ်ပြီး ပြန်လည် ကြိုးစားပေးပါ။'
        : rawMsg;
      setErrorMsg(displayMsg);
      onToast('error', 'Lucky Arcade မအောင်မြင်ပါ', displayMsg);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
      {/* Compact Back Row */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl apple-glass-panel border border-white/[0.12] hover:border-[#FACC15] text-xs font-semibold text-[#F8FAFC] cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={onOpenInvite}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl apple-glass-panel border border-yellow-400/30 hover:border-[#FACC15] text-xs font-semibold text-[#FACC15] cursor-pointer transition-colors whitespace-nowrap"
        >
          <Gift className="w-3.5 h-3.5 shrink-0" />
          <span>Get Tickets</span>
        </button>
      </div>

      {/* Main LUCKY ARCADE Frame */}
      <section className="rounded-[26px] overflow-hidden apple-glass-surface border border-yellow-400/40 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        {/* Slim Anonymized Live Winners Ticker */}
        <div className="px-4 py-2 bg-gradient-to-r from-[#EAB308] via-[#FACC15] to-[#EAB308] text-[#06070A] overflow-hidden">
          {feedLoading ? (
            <div className="text-center text-[11px] font-bold tracking-tight">
              Top Prize: 1,000 Ks · Free Daily Spin (MMT) · Rare 500 / 1,000 Ks
            </div>
          ) : liveFeed.length === 0 ? (
            <div className="text-center text-[11px] font-bold tracking-tight">
              No recent wins yet — Spin now to claim the first win!
            </div>
          ) : (
            <div className="flex items-center gap-4 overflow-x-auto no-scrollbar whitespace-nowrap text-[11px] font-bold tracking-tight">
              {liveFeed.map((item) => (
                <span key={`feed-${item.spinId}`} className="inline-flex items-center gap-1.5 shrink-0">
                  <span>{item.maskedName}</span>
                  <span className="opacity-70">won</span>
                  <span className="underline decoration-black/40">{item.prizeLabel}</span>
                  <span aria-hidden="true" className="opacity-45">·</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 pt-5 pb-6 flex flex-col items-center">
          {/* Heading */}
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[0.06em] text-[#F8FAFC] text-center">
            LUCKY ARCADE
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8] tabular-nums">
            Top prize: <span className="text-[#FACC15] font-semibold">1,000 Ks</span> · Rare Random Drop
          </p>

          {/* 7-Segment HJN Brand Identity Wheel */}
          <div className="relative mt-5 w-[280px] h-[280px] sm:w-[312px] sm:h-[312px] flex items-center justify-center">
            {/* Ambient Gold Halo behind Wheel */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full bg-[#FFF500]/[0.08] blur-2xl"
            />

            {/* Top Pointer Chevron */}
            <div
              aria-hidden="true"
              className="absolute -top-2 left-1/2 -translate-x-1/2 z-30 drop-shadow-[0_6px_12px_rgba(0,0,0,0.8)]"
            >
              <svg width="28" height="24" viewBox="0 0 28 24" fill="none">
                <path
                  d="M14 22L2.5 3.5C2 2.7 2.6 1.5 3.6 1.5H24.4C25.4 1.5 26 2.7 25.5 3.5L14 22Z"
                  fill="#FFF500"
                  stroke="#050609"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Outer Brushed Gold & Obsidian Precision Bezel */}
            <svg
              viewBox="0 0 320 320"
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
              aria-hidden="true"
            >
              <circle
                cx="160"
                cy="160"
                r="156"
                fill="none"
                stroke="#FACC15"
                strokeOpacity="0.45"
                strokeWidth="2"
              />
              {bezelTicks.map((idx) => {
                const a1 = ((idx * 15 - 90) * Math.PI) / 180;
                const a2 = (((idx + 1) * 15 - 90) * Math.PI) / 180;
                const rOuter = 154;
                const rInner = 141;
                const x1 = 160 + rOuter * Math.cos(a1);
                const y1 = 160 + rOuter * Math.sin(a1);
                const x2 = 160 + rOuter * Math.cos(a2);
                const y2 = 160 + rOuter * Math.sin(a2);
                const x3 = 160 + rInner * Math.cos(a2);
                const y3 = 160 + rInner * Math.sin(a2);
                const x4 = 160 + rInner * Math.cos(a1);
                const y4 = 160 + rInner * Math.sin(a1);
                const isGold = idx % 2 === 0;
                const mid = ((idx * 15 + 7.5 - 90) * Math.PI) / 180;
                const dotX = 160 + 147.5 * Math.cos(mid);
                const dotY = 160 + 147.5 * Math.sin(mid);
                return (
                  <g key={idx}>
                    <path
                      d={`M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOuter} ${rOuter} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rInner} ${rInner} 0 0 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`}
                      fill={isGold ? '#202020' : '#0A0B0F'}
                      stroke="#050609"
                      strokeWidth="0.75"
                    />
                    {isGold && (
                      <circle
                        cx={dotX.toFixed(1)}
                        cy={dotY.toFixed(1)}
                        r="2.4"
                        fill="#FFF500"
                      />
                    )}
                  </g>
                );
              })}
              <circle
                cx="160"
                cy="160"
                r="141"
                fill="none"
                stroke="#FACC15"
                strokeOpacity="0.65"
                strokeWidth="1.75"
              />
            </svg>

            {/* Rotating 7-Wedge Brand SVG Wheel */}
            <div
              className="w-[88.5%] h-[88.5%] rounded-full overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.85)]"
              style={{
                transform: `rotate(${rotationDeg}deg)`,
                transition: spinning
                  ? 'transform 4.2s cubic-bezier(0.16, 1, 0.3, 1)'
                  : 'transform 0.2s ease-out',
              }}
            >
              <svg
                viewBox="0 0 320 320"
                className="w-full h-full"
                role="img"
                aria-label="HJN GAME SHOP Lucky Arcade 7-prize wheel"
              >
                <defs>
                  <radialGradient id="hjnTopPrizeGrad" cx="50%" cy="50%" r="70%">
                    <stop offset="0%" stopColor="#FFF970" />
                    <stop offset="65%" stopColor="#FFF500" />
                    <stop offset="100%" stopColor="#CA8A04" />
                  </radialGradient>
                  <radialGradient id="hjnGoldGrad" cx="50%" cy="50%" r="75%">
                    <stop offset="0%" stopColor="#FDE047" />
                    <stop offset="70%" stopColor="#FACC15" />
                    <stop offset="100%" stopColor="#B48811" />
                  </radialGradient>
                  <radialGradient id="hjnChampagneGrad" cx="50%" cy="50%" r="75%">
                    <stop offset="0%" stopColor="#EAB308" />
                    <stop offset="100%" stopColor="#9A7209" />
                  </radialGradient>
                  <radialGradient id="hjnCharcoalGrad" cx="50%" cy="50%" r="75%">
                    <stop offset="0%" stopColor="#262626" />
                    <stop offset="100%" stopColor="#0E0E10" />
                  </radialGradient>
                  <radialGradient id="hjnDarkGrad" cx="50%" cy="50%" r="75%">
                    <stop offset="0%" stopColor="#17171B" />
                    <stop offset="100%" stopColor="#050609" />
                  </radialGradient>
                </defs>

                <circle cx="160" cy="160" r="158" fill="#050609" />
                {LUCKY_SPIN_PRIZES.map((prize, idx) => {
                  const midAngle = idx * SEGMENT_DEG + SEGMENT_DEG / 2;
                  const isLightWedge =
                    prize.id === 'mmk_50' ||
                    prize.id === 'mmk_300' ||
                    prize.id === 'mmk_1000';
                  const wedgeFill =
                    prize.id === 'mmk_1000'
                      ? 'url(#hjnTopPrizeGrad)'
                      : prize.id === 'mmk_50'
                      ? 'url(#hjnGoldGrad)'
                      : prize.id === 'mmk_300'
                      ? 'url(#hjnChampagneGrad)'
                      : prize.id === 'mmk_100' || prize.id === 'ticket_3'
                      ? 'url(#hjnCharcoalGrad)'
                      : 'url(#hjnDarkGrad)';
                  const badgeFill = isLightWedge ? '#050609' : '#FFF500';
                  const badgeInner = isLightWedge ? '#FFF500' : '#050609';

                  return (
                    <g key={prize.id}>
                      <path
                        d={buildWedgePath(idx, 158)}
                        fill={wedgeFill}
                        stroke="#050609"
                        strokeWidth="3"
                      />
                      <g transform={`rotate(${midAngle} 160 160)`}>
                        {prize.isTopPrize && (
                          <text
                            x="160"
                            y="34"
                            textAnchor="middle"
                            fill="#000000"
                            fontSize="8.5"
                            fontWeight="800"
                            letterSpacing="1"
                            fontFamily="Oxanium, sans-serif"
                          >
                            TOP
                          </text>
                        )}
                        {prize.id === 'mmk_500' && (
                          <text
                            x="160"
                            y="34"
                            textAnchor="middle"
                            fill="#FACC15"
                            fontSize="8"
                            fontWeight="800"
                            letterSpacing="0.8"
                            fontFamily="Oxanium, sans-serif"
                          >
                            RARE
                          </text>
                        )}
                        {prize.prizeType === 'wallet_mmk' && (
                          <g transform="translate(160, 56)">
                            <circle r="7.5" fill={badgeFill} stroke={isLightWedge ? '#FACC15' : '#050609'} strokeWidth="1" />
                            <text
                              y="2.8"
                              textAnchor="middle"
                              fill={badgeInner}
                              fontSize="8"
                              fontWeight="800"
                              fontFamily="Oxanium, sans-serif"
                            >
                              K
                            </text>
                          </g>
                        )}
                        {prize.prizeType === 'ticket' && (
                          <g transform="translate(160, 56)">
                            <circle r="7.5" fill={badgeFill} stroke="#050609" strokeWidth="1" />
                            <circle r="3" fill={badgeInner} />
                          </g>
                        )}
                        <text
                          x="160"
                          y="91"
                          textAnchor="middle"
                          fill={prize.textColor}
                          fontSize={prize.id === 'mmk_1000' ? '18' : prize.id === 'ticket_3' ? '19' : '21'}
                          fontWeight="800"
                          fontFamily="Oxanium, Plus Jakarta Sans, Noto Sans Myanmar, sans-serif"
                        >
                          {prize.shortLabel}
                        </text>
                        {prize.id === 'ticket_3' && (
                          <text
                            x="160"
                            y="108"
                            textAnchor="middle"
                            fill="#FDE047"
                            fontSize="8.5"
                            fontWeight="700"
                            letterSpacing="0.8"
                            fontFamily="Oxanium, sans-serif"
                          >
                            SPINS
                          </text>
                        )}
                      </g>
                    </g>
                  );
                })}
                <circle
                  cx="160"
                  cy="160"
                  r="43"
                  fill="#050609"
                  stroke="#FFF500"
                  strokeWidth="3"
                />
                <circle
                  cx="160"
                  cy="160"
                  r="36"
                  fill="none"
                  stroke="rgba(250,204,21,0.3)"
                  strokeWidth="1"
                />
              </svg>
            </div>

            {/* Center HJN WIN Hub */}
            <div
              aria-hidden="true"
              className="absolute z-20 w-[72px] h-[72px] rounded-full bg-gradient-to-b from-[#1A1A1F] to-[#050609] border-2 border-[#FFF500] shadow-[0_0_26px_rgba(255,245,0,0.32),inset_0_1px_1px_rgba(255,255,255,0.2)] flex flex-col items-center justify-center pointer-events-none"
            >
              <span className="font-mono text-[8px] font-bold tracking-[0.26em] text-[#FFFFFF]/75 leading-none">
                HJN
              </span>
              <span className="font-display text-[15px] font-extrabold tracking-[0.12em] text-[#FFF500] leading-tight mt-0.5">
                WIN
              </span>
            </div>
          </div>

          {/* 3-Column Stat Boxes (TICKETS | SPINS NOW | WINS LATELY) */}
          <div className="mt-6 w-full grid grid-cols-3 gap-2.5">
            <div className="py-3 px-2 rounded-2xl apple-glass-panel border border-white/[0.12] text-center space-y-0.5">
              <div className="font-display text-lg sm:text-xl font-extrabold text-[#FACC15] tabular-nums">
                {spinTickets}
              </div>
              <div className="text-[10px] font-mono tracking-wider text-[#94A3B8]">
                TICKETS
              </div>
            </div>

            <div className="py-3 px-2 rounded-2xl apple-glass-panel border border-white/[0.12] text-center space-y-0.5">
              <div className="font-display text-lg sm:text-xl font-extrabold text-[#FACC15] tabular-nums">
                {firebaseUser && account ? spinsAvailableNow : '1'}
              </div>
              <div className="text-[10px] font-mono tracking-wider text-[#94A3B8]">
                SPINS NOW
              </div>
            </div>

            <div className="py-3 px-2 rounded-2xl apple-glass-panel border border-white/[0.12] text-center space-y-0.5">
              <div className="font-display text-lg sm:text-xl font-extrabold text-[#F8FAFC] tabular-nums">
                {history.length}
              </div>
              <div className="text-[10px] font-mono tracking-wider text-[#94A3B8]">
                WINS LATELY
              </div>
            </div>
          </div>

          {/* Big Round Tactile Arcade SPIN Button */}
          <div className="mt-6 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => void handleSpin()}
              disabled={spinning || (Boolean(firebaseUser && account) && !canSpinNow)}
              aria-label="Spin Lucky Arcade Wheel"
              className={`w-28 h-28 rounded-full font-display text-lg font-extrabold tracking-widest flex items-center justify-center border-2 transition-all active:scale-95 ${
                spinning
                  ? 'bg-[#FACC15]/80 text-[#06070A] border-white/60 shadow-[0_0_32px_rgba(250,204,21,0.45)] cursor-wait'
                  : !firebaseUser || !account || canSpinNow
                  ? 'bg-gradient-to-b from-[#FDE047] via-[#FACC15] to-[#CA8A04] text-[#06070A] border-white/50 shadow-[0_14px_34px_rgba(250,204,21,0.32),inset_0_2px_6px_rgba(255,255,255,0.45)] hover:brightness-110 cursor-pointer'
                  : 'bg-gradient-to-b from-[#2A2417] to-[#13110D] text-[#94A3B8] border-yellow-400/25 opacity-80 cursor-not-allowed'
              }`}
            >
              {spinning ? <Loader2 className="w-7 h-7 animate-spin" /> : 'SPIN'}
            </button>

            <div className="text-center space-y-1">
              {!firebaseUser || !account ? (
                <p className="text-xs font-medium text-[#CBD5E1]">
                  Sign In လုပ်ပြီး နေ့စဉ် အခမဲ့ Spin နိုင်ပါသည်
                </p>
              ) : hasFreeDailySpin ? (
                <p className="text-xs font-medium text-[#FACC15]">
                  ယနေ့အတွက် Free Daily Spin ၁ ကြိမ် ရရှိနိုင်ပါပြီ
                </p>
              ) : spinTickets >= 1 ? (
                <p className="text-xs font-medium text-[#FACC15] tabular-nums">
                  Spin Ticket ၁ စောင်ဖြင့် ကံစမ်းနိုင်ပါသည် ({spinTickets} ကျန်)
                </p>
              ) : (
                <>
                  <p className="text-xs font-semibold text-[#CBD5E1]">
                    ကံစမ်းလက်မှတ် မကျန်တော့ပါ
                  </p>
                  <p className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
                    Next Free Spin: {countdown} (MMT)
                  </p>
                </>
              )}
            </div>
          </div>

          {lastWonPrize && !spinning && (
            <div className="mt-4 w-full p-3.5 rounded-2xl bg-yellow-400/12 border border-[#FACC15]/50 text-center space-y-0.5">
              <div className="text-[11px] font-semibold text-[#FACC15]">You Won!</div>
              <div className="font-display text-lg font-extrabold text-[#F8FAFC]">
                {lastWonPrize.prizeType === 'voucher'
                  ? '500 Ks OFF Voucher (Min 2,000 Ks · 7d)'
                  : lastWonPrize.label}
              </div>
            </div>
          )}

          {errorMsg && !spinning && (
            <div className="mt-4 w-full p-3 rounded-2xl bg-rose-500/10 border border-rose-400/35 text-xs text-rose-200 text-center">
              {errorMsg}
            </div>
          )}
        </div>
      </section>

      {/* Prizes 2x3 Grid Card */}
      <section className="p-4 sm:p-5 rounded-[24px] apple-glass-surface border border-yellow-400/30 space-y-3">
        <h2 className="font-display text-sm font-bold text-[#F8FAFC]">Prizes</h2>

        <div className="grid grid-cols-2 gap-2.5">
          {orderedPrizes.map((prize) => (
            <div
              key={`prize-${prize.id}`}
              className={`p-3.5 rounded-2xl apple-glass-panel border flex flex-col justify-between gap-2 ${
                prize.isTopPrize ? 'border-[#FACC15]/60' : 'border-white/[0.1]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-sm sm:text-base font-extrabold text-[#F8FAFC] leading-tight">
                    {prize.label}
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-[11px] text-[#94A3B8] tabular-nums">
                    {prize.prizeType === 'wallet_mmk' ? (
                      <>
                        <span>{prize.amount.toLocaleString()}</span>
                        <Coins className="w-3 h-3 text-[#FACC15] shrink-0" />
                      </>
                    ) : prize.prizeType === 'ticket' ? (
                      <>
                        <span>{prize.amount}</span>
                        <Target className="w-3 h-3 text-[#FACC15] shrink-0" />
                      </>
                    ) : (
                      <span className="truncate">500 Ks OFF · Min 2k · 7d</span>
                    )}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-sm shrink-0 mt-1 border border-white/25"
                  style={{ backgroundColor: prize.dotColor }}
                />
              </div>

              {prize.isTopPrize ? (
                <div className="inline-flex self-start px-2 py-0.5 rounded-md bg-[#FACC15] text-[#06070A] font-display text-[9px] font-extrabold tracking-wider">
                  TOP PRIZE
                </div>
              ) : prize.isRare ? (
                <div className="inline-flex self-start px-2 py-0.5 rounded-md bg-white/[0.08] border border-yellow-400/35 text-[#FACC15] font-display text-[9px] font-extrabold tracking-wider">
                  RARE DROP
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {/* This Visit / Win History Card */}
      <section className="p-4 sm:p-5 rounded-[24px] apple-glass-surface border border-white/[0.12] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-[#F8FAFC]">This visit</h2>
          <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
            {history.length} wins
          </span>
        </div>

        {!firebaseUser ? (
          <div className="py-5 text-center text-xs text-[#94A3B8]">
            Sign in and press SPIN — your wins line up here.
          </div>
        ) : historyLoading ? (
          <div className="py-5 flex items-center justify-center gap-2 text-xs text-[#94A3B8]">
            <Loader2 className="w-4 h-4 animate-spin text-[#FACC15]" />
            <span>Loading wins...</span>
          </div>
        ) : history.length === 0 ? (
          <div className="py-5 text-center text-xs text-[#94A3B8]">
            Press SPIN — your wins line up here.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {history.map((item) => (
              <div
                key={item.spinId}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.prizeType === 'ticket' ? (
                    <Ticket className="w-4 h-4 text-[#FDE047] shrink-0" />
                  ) : item.prizeType === 'wallet_mmk' ? (
                    <Coins className="w-4 h-4 text-[#FACC15] shrink-0" />
                  ) : (
                    <Gift className="w-4 h-4 text-[#FACC15] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                      {item.prizeId === 'discount_500' ? '500 Ks OFF Voucher' : item.prizeLabel}
                    </div>
                    <div className="text-[10px] font-mono text-[#94A3B8] tabular-nums">
                      {item.dayKey} · {item.mode === 'daily' ? 'Free Daily' : 'Ticket'}
                    </div>
                  </div>
                </div>
                <span className="font-price text-xs font-bold text-[#FACC15] tabular-nums shrink-0">
                  {item.prizeType === 'wallet_mmk'
                    ? `+${item.prizeAmount.toLocaleString()} Ks`
                    : item.prizeType === 'ticket'
                    ? `+${item.prizeAmount} Spins`
                    : item.prizeType === 'voucher'
                    ? '500 OFF'
                    : `+${item.prizeAmount} Pts`}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Owned Discount Vouchers */}
      {firebaseUser && (
        <section className="p-4 sm:p-5 rounded-[24px] apple-glass-surface border border-yellow-400/25 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#F8FAFC]">My Vouchers</h2>
            <span className="text-[11px] font-mono text-[#FACC15] tabular-nums">
              {
                vouchers.filter(
                  (v) => v.status === 'Active' && new Date(v.expiresAt).getTime() > nowMs
                ).length
              }{' '}
              active
            </span>
          </div>

          {vouchers.length === 0 ? (
            <div className="py-4 text-center text-xs text-[#94A3B8]">
              Voucher မရှိသေးပါ — Wheel လှည့်ပြီး 500 Ks OFF Voucher ကံစမ်းရယူနိုင်ပါသည်။
            </div>
          ) : (
            <div className="space-y-2">
              {vouchers.slice(0, 6).map((v) => {
                const isExpired =
                  v.status === 'Active' && new Date(v.expiresAt).getTime() <= nowMs;
                const statusLabel =
                  v.status === 'Used' ? 'Used' : isExpired ? 'Expired' : 'Active';
                const statusClass =
                  statusLabel === 'Active'
                    ? 'text-emerald-400'
                    : statusLabel === 'Used'
                    ? 'text-[#94A3B8]'
                    : 'text-amber-300';
                return (
                  <div
                    key={v.id}
                    className="p-3 rounded-2xl apple-glass-panel border border-white/[0.1] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#FACC15] truncate">
                          {v.code}
                        </span>
                        <span className="text-white/25">·</span>
                        <span className={`font-semibold ${statusClass}`}>{statusLabel}</span>
                      </div>
                      <div className="text-[11px] text-[#94A3B8] tabular-nums">
                        {v.discountMmk.toLocaleString()} Ks OFF · Min {v.minOrderMmk.toLocaleString()} Ks
                      </div>
                    </div>
                    {statusLabel === 'Active' && onGoToShop && (
                      <button
                        type="button"
                        onClick={onGoToShop}
                        className="min-h-[40px] px-3 rounded-xl apple-glass-yellow text-[11px] font-extrabold text-[#06070A] cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        Use
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
