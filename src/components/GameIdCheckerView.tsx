import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Calculator,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Trophy,
  UserCheck,
  Wand2,
  Star,
  ArrowRight,
} from 'lucide-react';
import { GameProduct, SavedGameId } from '../types/shop';
import { GameArtwork } from './GameArtwork';
import { lookupPlayerProfileAsync, PlayerLookupResult } from '../utils/playerLookup';
import { playErrorSound, playNotificationSound } from '../utils/soundEffects';

interface GameIdCheckerViewProps {
  gamesCatalog: GameProduct[];
  savedGameIds: SavedGameId[];
  onBack: () => void;
  onSelectGameToShop?: (game: GameProduct) => void;
  onSaveGameId?: (
    gameId: string,
    playerId: string,
    zoneId?: string,
    playerName?: string
  ) => void;
}

type CheckerToolTab = 'id-check' | 'win-rate' | 'magic-wheel' | 'zodiac';

const FEATURED_CHECKER_IDS = [
  'mlbb',
  'pubg',
  'hok',
  'freefire',
  'roblox',
  'mcgg',
  'mla',
  'pubg_new_state',
  'htp',
];

export const GameIdCheckerView: React.FC<GameIdCheckerViewProps> = ({
  gamesCatalog,
  savedGameIds,
  onBack,
  onSelectGameToShop,
  onSaveGameId,
}) => {
  const [activeTab, setActiveTab] = useState<CheckerToolTab>('id-check');

  // 1. Game ID & Server Checker State
  const [selectedGameId, setSelectedGameId] = useState<string>('mlbb');
  const [playerId, setPlayerId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [selectedServer, setSelectedServer] = useState('Global');
  const [checkingId, setCheckingId] = useState(false);
  const [lookupResult, setLookupResult] = useState<PlayerLookupResult | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  // 2. Win Rate Calculator State
  const [totalMatches, setTotalMatches] = useState<string>('500');
  const [currentWr, setCurrentWr] = useState<string>('54');
  const [targetWr, setTargetWr] = useState<string>('60');

  // 3. Magic Wheel Calculator State
  const [magicPoints, setMagicPoints] = useState<number>(120);

  // 4. Zodiac Wheel Calculator State
  const [zodiacPower, setZodiacPower] = useState<number>(45);

  const selectedGame = useMemo(
    () => gamesCatalog.find((g) => g.id === selectedGameId) ?? gamesCatalog[0],
    [gamesCatalog, selectedGameId]
  );

  const featuredGames = useMemo(
    () =>
      FEATURED_CHECKER_IDS.map((id) => gamesCatalog.find((g) => g.id === id)).filter(
        (g): g is GameProduct => Boolean(g)
      ),
    [gamesCatalog]
  );

  const gameSavedIds = useMemo(
    () => savedGameIds.filter((s) => s.gameId === selectedGame?.id),
    [savedGameIds, selectedGame?.id]
  );

  const lookupSeqRef = useRef(0);
  const autoCheckTimerRef = useRef<number | null>(null);
  const lastAutoCheckedKeyRef = useRef<string>('');

  const handleSelectCheckerGame = (nextGame: GameProduct) => {
    lookupSeqRef.current += 1;
    if (autoCheckTimerRef.current) {
      window.clearTimeout(autoCheckTimerRef.current);
      autoCheckTimerRef.current = null;
    }
    lastAutoCheckedKeyRef.current = '';
    setSelectedGameId(nextGame.id);
    setSelectedServer(nextGame.serverOptions?.[0]?.name ?? 'Global');
    setLookupResult(null);
    setLookupError('');
    setCheckingId(false);
    setSavedNotice('');
    const saved = savedGameIds.find((s) => s.gameId === nextGame.id);
    if (saved) {
      setPlayerId(saved.playerId);
      setZoneId(saved.zoneId ?? '');
    } else {
      setPlayerId('');
      setZoneId(nextGame.zonePlaceholder === 'Asia' ? 'Asia' : '');
    }
  };

  const runPlayerLookup = useCallback(
    async (
      targetGame: GameProduct,
      rawId: string,
      rawZone: string,
      region: string,
      playFeedback: boolean
    ) => {
      const seq = ++lookupSeqRef.current;
      const cleanId = rawId.trim();
      const cleanZone = rawZone.trim();
      setLookupError('');
      setLookupResult(null);
      setCheckingId(true);
      try {
        const res = await lookupPlayerProfileAsync(
          targetGame.id,
          cleanId,
          cleanZone,
          targetGame.requiresZoneId,
          region
        );
        if (seq !== lookupSeqRef.current) return;
        setLookupResult(res);
        if (!res.found) {
          if (playFeedback) playErrorSound();
          setLookupError(res.error || 'Player ID အချက်အလက် မမှန်ကန်ပါ။');
        } else if (playFeedback) {
          playNotificationSound();
        }
      } finally {
        if (seq === lookupSeqRef.current) {
          setCheckingId(false);
        }
      }
    },
    []
  );

  // Real-time debounced auto-lookup when user finishes typing a valid Player ID (and Zone ID if required)
  useEffect(() => {
    if (activeTab !== 'id-check' || !selectedGame) return;
    if (autoCheckTimerRef.current) {
      window.clearTimeout(autoCheckTimerRef.current);
      autoCheckTimerRef.current = null;
    }

    const cleanId = playerId.trim();
    const cleanZone = zoneId.trim();
    const isNumericStrict = ['mlbb', 'pubg', 'freefire', 'hok'].includes(selectedGame.id);
    const idReady = isNumericStrict
      ? /^\d{5,20}$/.test(cleanId)
      : cleanId.length >= 4;
    const zoneReady = !selectedGame.requiresZoneId
      ? true
      : selectedGame.id === 'mlbb'
        ? /^\d{2,10}$/.test(cleanZone)
        : cleanZone.length >= 2;

    if (!idReady || !zoneReady) {
      lastAutoCheckedKeyRef.current = '';
      return;
    }

    const key = `${selectedGame.id}|${cleanId}|${cleanZone}|${selectedServer}`;
    if (lastAutoCheckedKeyRef.current === key) return;

    autoCheckTimerRef.current = window.setTimeout(() => {
      lastAutoCheckedKeyRef.current = key;
      void runPlayerLookup(selectedGame, cleanId, cleanZone, selectedServer, false);
    }, 700);

    return () => {
      if (autoCheckTimerRef.current) {
        window.clearTimeout(autoCheckTimerRef.current);
        autoCheckTimerRef.current = null;
      }
    };
  }, [activeTab, playerId, runPlayerLookup, selectedGame, selectedServer, zoneId]);

  const handleCheckPlayerId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGame) return;
    if (autoCheckTimerRef.current) {
      window.clearTimeout(autoCheckTimerRef.current);
      autoCheckTimerRef.current = null;
    }
    const cleanId = playerId.trim();
    const cleanZone = zoneId.trim();
    lastAutoCheckedKeyRef.current = `${selectedGame.id}|${cleanId}|${cleanZone}|${selectedServer}`;
    await runPlayerLookup(selectedGame, cleanId, cleanZone, selectedServer, true);
  };

  const handleSaveCheckedId = () => {
    if (!selectedGame || !onSaveGameId || playerId.trim().length < 4) return;
    onSaveGameId(
      selectedGame.id,
      playerId.trim(),
      selectedGame.requiresZoneId ? zoneId.trim() : undefined,
      lookupResult?.playerName
    );
    playNotificationSound();
    setSavedNotice('Player ID ကို Saved List ထဲသို့ သိမ်းဆည်းပြီးပါပြီ');
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  // Win Rate Calculator Math
  const winRateSummary = useMemo(() => {
    const total = Math.max(0, Math.round(Number(totalMatches) || 0));
    const current = Math.max(0, Math.min(100, Number(currentWr) || 0));
    const target = Math.max(0, Math.min(100, Number(targetWr) || 0));

    if (total <= 0) {
      return { status: 'invalid' as const, currentWins: 0, neededWins: 0, projectedTotal: 0 };
    }
    const currentWins = Math.round((total * current) / 100);
    if (target <= current) {
      return { status: 'reached' as const, currentWins, neededWins: 0, projectedTotal: total };
    }
    if (target >= 100) {
      return {
        status: 'impossible' as const,
        currentWins,
        neededWins: 0,
        projectedTotal: total,
      };
    }

    const exact = (target * total - current * total) / (100 - target);
    const neededWins = Math.max(1, Math.ceil(exact));
    return {
      status: 'ok' as const,
      currentWins,
      neededWins,
      projectedTotal: total + neededWins,
    };
  }, [totalMatches, currentWr, targetWr]);

  // Magic Wheel Calculator Math (200 Magic Core; 5x = 270 COA/Dia, 1x = 60 COA/Dia)
  const magicWheelSummary = useMemo(() => {
    const pts = Math.max(0, Math.min(200, Math.round(magicPoints)));
    const remaining = Math.max(0, 200 - pts);
    const fivePacks = Math.floor(remaining / 5);
    const singleDraws = remaining % 5;
    const normalDiamonds = fivePacks * 270 + singleDraws * 60;
    const discountDiamonds = Math.round(normalDiamonds * 0.8);
    return {
      pts,
      remaining,
      normalDiamonds,
      discountDiamonds,
      pct: Math.round((pts / 200) * 100),
    };
  }, [magicPoints]);

  // Zodiac Wheel Calculator Math (100 Star Power; 1x = 20 Dia, 30% discount = 14 Dia)
  const zodiacSummary = useMemo(() => {
    const power = Math.max(0, Math.min(100, Math.round(zodiacPower)));
    const remaining = Math.max(0, 100 - power);
    const maxNormalDiamonds = remaining * 20;
    const maxDiscountDiamonds = remaining * 14;
    const avgSpins = Math.ceil(remaining / 1.4);
    const avgNormalDiamonds = avgSpins * 20;
    const avgDiscountDiamonds = avgSpins * 14;
    return {
      power,
      remaining,
      maxNormalDiamonds,
      maxDiscountDiamonds,
      avgNormalDiamonds,
      avgDiscountDiamonds,
      pct: Math.round((power / 100) * 100),
    };
  }, [zodiacPower]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
      {/* Header */}
      <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="နောက်သို့"
            className="w-9 h-9 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#06070A]" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-extrabold truncate">
              Game ID စစ်မည် &amp; Calculators
            </h1>
            <p className="text-[11px] font-medium text-[#06070A]/80 truncate">
              Player ID &amp; Server စစ်ဆေးခြင်း၊ Win Rate နှင့် Magic/Zodiac Wheel တွက်ချက်ခြင်း
            </p>
          </div>
        </div>
        <Calculator className="w-5 h-5 shrink-0" />
      </div>

      {/* Feature Box Grid Navigation */}
      <div className="rounded-[22px] apple-glass-surface border border-white/[0.12] p-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            { id: 'id-check', label: 'ID & Server စစ်မည်', icon: UserCheck },
            { id: 'win-rate', label: 'Win Rate တွက်မည်', icon: Trophy },
            { id: 'magic-wheel', label: 'Magic Wheel', icon: Wand2 },
            { id: 'zodiac', label: 'Zodiac Wheel', icon: Star },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[64px] p-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition-colors ${
                active
                  ? 'apple-glass-yellow text-[#06070A] border-[#FACC15] font-extrabold shadow-md'
                  : 'bg-white/[0.06] text-[#E2E8F0] border-white/[0.12] hover:border-[#FACC15]/55 hover:text-[#FACC15]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-semibold leading-snug">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tool 1: Game ID & Server Checker */}
      {activeTab === 'id-check' && selectedGame && (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                Game ရွေးချယ်၍ ID စစ်ဆေးပါ
              </h2>
              <select
                value={selectedGame.id}
                onChange={(e) => {
                  const found = gamesCatalog.find((g) => g.id === e.target.value);
                  if (found) handleSelectCheckerGame(found);
                }}
                aria-label="Select game to check ID"
                className="px-3 py-1.5 rounded-xl bg-[#0D0F15] border border-white/[0.14] text-xs font-semibold text-[#F8FAFC] focus:border-[#FACC15] focus:outline-none max-w-[220px]"
              >
                {gamesCatalog.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {featuredGames.map((g) => {
                const active = g.id === selectedGame.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleSelectCheckerGame(g)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                        : 'bg-white/[0.06] text-[#E2E8F0] border-white/[0.12] hover:border-[#FACC15]/55'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-md overflow-hidden shrink-0">
                      <GameArtwork title={g.title} imageUrl={g.imageUrl} svgMotif={g.svgMotif} />
                    </span>
                    <span>{g.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {gameSavedIds.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-[#94A3B8] inline-flex items-center gap-1 mr-1">
                <Bookmark className="w-3 h-3 text-[#FACC15]" />
                <span>Saved IDs:</span>
              </span>
              {gameSavedIds.map((saved) => (
                <button
                  key={saved.id}
                  type="button"
                  onClick={() => {
                    const nextId = saved.playerId;
                    const nextZone = saved.zoneId ?? '';
                    lastAutoCheckedKeyRef.current = '';
                    setPlayerId(nextId);
                    setZoneId(nextZone);
                    setLookupResult(null);
                    setLookupError('');
                    if (selectedGame) {
                      lastAutoCheckedKeyRef.current = `${selectedGame.id}|${nextId.trim()}|${nextZone.trim()}|${selectedServer}`;
                      void runPlayerLookup(selectedGame, nextId, nextZone, selectedServer, true);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-yellow-400/15 border border-white/[0.12] text-[11px] font-mono text-[#FACC15] cursor-pointer"
                >
                  {saved.playerId}
                  {saved.zoneId ? ` (${saved.zoneId})` : ''}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={(e) => void handleCheckPlayerId(e)} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className={selectedGame.requiresZoneId ? 'sm:col-span-5' : 'sm:col-span-8'}>
                <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
                  {selectedGame.idLabel}
                </label>
                <input
                  type="text"
                  value={playerId}
                  onChange={(e) => {
                    setPlayerId(e.target.value);
                    setLookupResult(null);
                    setLookupError('');
                  }}
                  placeholder={selectedGame.idPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono text-[#F8FAFC] focus:outline-none"
                />
              </div>

              {selectedGame.requiresZoneId && (
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
                    {selectedGame.zoneLabel ?? 'Server / Zone ID'}
                  </label>
                  <input
                    type="text"
                    value={zoneId}
                    onChange={(e) => {
                      setZoneId(e.target.value);
                      setLookupResult(null);
                      setLookupError('');
                    }}
                    placeholder={selectedGame.zonePlaceholder ?? 'Server'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono text-center text-[#F8FAFC] focus:outline-none"
                  />
                </div>
              )}

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
                  Server / Region
                </label>
                <select
                  value={selectedServer}
                  onChange={(e) => setSelectedServer(e.target.value)}
                  className="w-full min-h-[46px] px-3 py-2.5 rounded-xl bg-[#0D0F15] border border-white/[0.14] focus:border-[#FACC15] text-sm text-[#F8FAFC] focus:outline-none"
                >
                  {(selectedGame.serverOptions ?? [{ name: 'Global', flag: '🌐' }]).map((srv) => (
                    <option key={srv.name} value={srv.name}>
                      {srv.flag ? `${srv.flag} ` : ''}
                      {srv.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={checkingId}
                className="relative z-10 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#FACC15] hover:bg-[#FDE047] active:scale-[0.98] text-xs font-extrabold text-[#06070A] shadow-[0_8px_22px_-8px_rgba(250,204,21,0.45)] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {checkingId ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#06070A]" />
                ) : (
                  <UserCheck className="w-4 h-4 text-[#06070A]" />
                )}
                <span>{checkingId ? 'စစ်ဆေးနေသည်...' : 'Game ID စစ်ဆေးမည်'}</span>
              </button>

              {onSaveGameId && playerId.trim().length >= 4 && (
                <button
                  type="button"
                  onClick={handleSaveCheckedId}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.16] text-xs font-bold text-[#FACC15] hover:border-[#FACC15] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Save ID</span>
                </button>
              )}

              {onSelectGameToShop && (
                <button
                  type="button"
                  onClick={() => onSelectGameToShop(selectedGame)}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-yellow-400/35 text-xs font-bold text-[#F8FAFC] hover:text-[#FACC15] inline-flex items-center gap-1.5 cursor-pointer ml-auto transition-colors"
                >
                  <span>{selectedGame.title} ဝယ်ယူရန်</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          {savedNotice && (
            <div className="text-xs font-semibold text-emerald-400">✓ {savedNotice}</div>
          )}

          {lookupError && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-red-500/12 border border-red-500/30 flex items-start gap-2 text-xs text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
              <span>{lookupError}</span>
            </div>
          )}

          {lookupResult?.found && (
            <div
              className={`p-4 rounded-2xl border space-y-3 ${
                lookupResult.playerName
                  ? 'bg-emerald-500/10 border-emerald-400/35'
                  : 'bg-amber-500/10 border-amber-400/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 ${
                      lookupResult.playerName ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-xs sm:text-sm font-bold truncate ${
                        lookupResult.playerName ? 'text-emerald-200' : 'text-amber-200'
                      }`}
                    >
                      {lookupResult.playerName
                        ? lookupResult.playerName
                        : `${selectedGame.title} ID Format Verified`}
                    </div>
                    <div className="text-[11px] font-mono text-[#CBD5E1] mt-0.5">
                      ID: {playerId.trim()}
                      {zoneId.trim() ? ` (${zoneId.trim()})` : ''} ·{' '}
                      {lookupResult.regionLabel || selectedServer}
                    </div>
                  </div>
                </div>

                {lookupResult.playerName ? (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-300 shrink-0">
                    ✓ Live Verified IGN
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-[10px] font-semibold text-amber-200 shrink-0">
                    ID Format Verified Only
                  </span>
                )}
              </div>

              {lookupResult.formatOnly && !lookupResult.playerName && lookupResult.notice && (
                <div className="text-[11px] text-amber-100/90 leading-relaxed pt-1 border-t border-white/[0.08]">
                  {lookupResult.notice}
                </div>
              )}

              {selectedGame.id === 'mlbb' && lookupResult.weeklyPassAvailable !== undefined && (
                <div className="pt-2 border-t border-white/[0.1] flex items-center justify-between text-xs">
                  <span className="text-[#CBD5E1]">Weekly Diamond Pass</span>
                  <span
                    className={`font-bold ${
                      lookupResult.weeklyPassAvailable ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {lookupResult.weeklyPassLimitNote ||
                      (lookupResult.weeklyPassAvailable ? '✓ ဝယ်ယူနိုင်ပါသည်' : '✕ Limit ပြည့်နေပါသည်')}
                  </span>
                </div>
              )}

              {selectedGame.id === 'mlbb' &&
                lookupResult.doubleDiamonds &&
                lookupResult.doubleDiamonds.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-white/[0.1]">
                    <div className="text-[11px] font-bold text-[#FACC15]">
                      2x Double Diamond Eligibility
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {lookupResult.doubleDiamonds.map((offer) => (
                        <div
                          key={offer.label}
                          className={`p-2 rounded-xl border text-center ${
                            offer.available
                              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                              : 'bg-black/35 border-white/[0.1] text-[#94A3B8]'
                          }`}
                        >
                          <div className="font-mono text-xs font-bold">{offer.label}</div>
                          <div className="text-[10px] mt-0.5">
                            {offer.available ? '✓ 2x Available' : 'Used / Standard'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          )}
        </div>
      )}

      {/* Tool 2: Win Rate Calculator */}
      {activeTab === 'win-rate' && (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#FACC15]" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                Win Rate Calculator
              </h2>
              <p className="text-[11px] text-[#94A3B8]">
                လိုချင်သော Win Rate (%) ရောက်ရန် ဆက်တိုက်အနိုင်ရရမည့် ပွဲအရေအတွက် တွက်ချက်ပေးသည်
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
                Total Matches (စုစုပေါင်းပွဲ)
              </label>
              <input
                type="number"
                min={1}
                value={totalMatches}
                onChange={(e) => setTotalMatches(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono font-bold text-[#F8FAFC] tabular-nums focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
                Current Win Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={currentWr}
                onChange={(e) => setCurrentWr(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono font-bold text-[#F8FAFC] tabular-nums focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
                Target Win Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={targetWr}
                onChange={(e) => setTargetWr(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-yellow-400/40 focus:border-[#FACC15] text-sm font-mono font-bold text-[#FACC15] tabular-nums focus:outline-none"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl apple-glass-panel border border-yellow-400/25 space-y-2">
            {winRateSummary.status === 'ok' && (
              <>
                <div className="text-xs text-[#CBD5E1]">
                  သင်၏ Target Win Rate ({targetWr}%) သို့ ရောက်ရှိရန် လိုအပ်သော ဆက်တိုက်အနိုင်ပွဲ
                </div>
                <div className="font-mono text-2xl sm:text-3xl font-extrabold text-[#FACC15] tabular-nums">
                  +{winRateSummary.neededWins.toLocaleString()} Wins
                </div>
                <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
                  Current Wins: ~{winRateSummary.currentWins.toLocaleString()} · Projected Total
                  Matches: {winRateSummary.projectedTotal.toLocaleString()}
                </div>
              </>
            )}
            {winRateSummary.status === 'reached' && (
              <div className="text-sm font-bold text-emerald-400">
                ✓ သင်၏ လက်ရှိ Win Rate ({currentWr}%) သည် Target ({targetWr}%) ထက် ပြည့်မီပြီး ဖြစ်ပါသည်။
              </div>
            )}
            {winRateSummary.status === 'impossible' && (
              <div className="text-xs font-semibold text-amber-300">
                ရှုံးပွဲရှိပြီးသား Account အတွက် 100% Win Rate သို့ ပြန်ရောက်ရန် မဖြစ်နိုင်ပါ (99.9% ထိ ထည့်တွက်နိုင်ပါသည်)။
              </div>
            )}
            {winRateSummary.status === 'invalid' && (
              <div className="text-xs text-[#94A3B8]">Total Matches ကို 1 နှင့်အထက် ထည့်သွင်းပါ။</div>
            )}
          </div>
        </div>
      )}

      {/* Tool 3: Magic Wheel Calculator */}
      {activeTab === 'magic-wheel' && (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-[#FACC15]" />
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                  Magic Wheel Calculator (Legend Skin)
                </h2>
                <p className="text-[11px] text-[#94A3B8]">
                  Magic Core 200 ပြည့်ရန် လိုအပ်သော COA / Diamond ပမာဏ တွက်ချက်ပေးသည်
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-[#FACC15] tabular-nums">
              {magicWheelSummary.pts} / 200 ({magicWheelSummary.pct}%)
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-semibold text-[#CBD5E1]">
                လက်ရှိ Magic Core / Points (0 - 200)
              </label>
              <input
                type="number"
                min={0}
                max={200}
                value={magicPoints}
                onChange={(e) =>
                  setMagicPoints(Math.max(0, Math.min(200, Number(e.target.value) || 0)))
                }
                className="w-24 px-3 py-1.5 rounded-xl bg-black/50 border border-yellow-400/35 text-sm font-mono font-bold text-center text-[#FACC15] tabular-nums focus:outline-none"
              />
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={magicPoints}
              onChange={(e) => setMagicPoints(Number(e.target.value))}
              aria-label="Magic Wheel Points"
              className="w-full accent-[#FACC15] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.12]">
              <div className="text-[11px] text-[#94A3B8]">လိုအပ်သော Magic Core</div>
              <div className="font-mono text-xl font-extrabold text-[#F8FAFC] mt-1 tabular-nums">
                {magicWheelSummary.remaining} pts
              </div>
            </div>

            <div className="p-3.5 rounded-2xl apple-glass-panel border border-yellow-400/30">
              <div className="text-[11px] text-[#94A3B8]">Normal Price (5x = 270)</div>
              <div className="font-price text-xl font-extrabold text-[#FACC15] mt-1 tabular-nums">
                {magicWheelSummary.normalDiamonds.toLocaleString()} Dia
              </div>
            </div>

            <div className="p-3.5 rounded-2xl apple-glass-panel border border-emerald-400/35">
              <div className="text-[11px] text-emerald-300">20% Event Discount</div>
              <div className="font-price text-xl font-extrabold text-emerald-400 mt-1 tabular-nums">
                {magicWheelSummary.discountDiamonds.toLocaleString()} Dia
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tool 4: Zodiac Wheel Calculator */}
      {activeTab === 'zodiac' && (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Star className="w-5 h-5 text-[#FACC15]" />
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                  Zodiac Wheel Calculator (Zodiac Skin)
                </h2>
                <p className="text-[11px] text-[#94A3B8]">
                  Star Power 100 ပြည့်ရန် လိုအပ်သော COA / Diamond ခန့်မှန်းပမာဏ
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-[#FACC15] tabular-nums">
              {zodiacSummary.power} / 100 ({zodiacSummary.pct}%)
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-semibold text-[#CBD5E1]">
                လက်ရှိ Star Power (0 - 100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={zodiacPower}
                onChange={(e) =>
                  setZodiacPower(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                }
                className="w-24 px-3 py-1.5 rounded-xl bg-black/50 border border-yellow-400/35 text-sm font-mono font-bold text-center text-[#FACC15] tabular-nums focus:outline-none"
              />
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={zodiacPower}
              onChange={(e) => setZodiacPower(Number(e.target.value))}
              aria-label="Zodiac Star Power"
              className="w-full accent-[#FACC15] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.12]">
              <div className="text-[11px] text-[#94A3B8]">လိုအပ်သော Star Power</div>
              <div className="font-mono text-xl font-extrabold text-[#F8FAFC] mt-1 tabular-nums">
                {zodiacSummary.remaining} pts
              </div>
            </div>

            <div className="p-3.5 rounded-2xl apple-glass-panel border border-yellow-400/30">
              <div className="text-[11px] text-[#94A3B8]">Normal Estimate (Max {zodiacSummary.maxNormalDiamonds})</div>
              <div className="font-price text-xl font-extrabold text-[#FACC15] mt-1 tabular-nums">
                ~{zodiacSummary.avgNormalDiamonds.toLocaleString()} Dia
              </div>
            </div>

            <div className="p-3.5 rounded-2xl apple-glass-panel border border-emerald-400/35">
              <div className="text-[11px] text-emerald-300">
                30% First-Week Discount (Max {zodiacSummary.maxDiscountDiamonds})
              </div>
              <div className="font-price text-xl font-extrabold text-emerald-400 mt-1 tabular-nums">
                ~{zodiacSummary.avgDiscountDiamonds.toLocaleString()} Dia
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-black/40 border border-white/[0.08] flex items-center gap-2 text-[11px] text-[#94A3B8]">
            <Sparkles className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
            <span>
              Zodiac 1x draw သည် 20 COA/Dia (30% Discount = 14) ကျသင့်ပြီး Star Power +1 မှ +5 ထိ ရရှိနိုင်ပါသည်။
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
