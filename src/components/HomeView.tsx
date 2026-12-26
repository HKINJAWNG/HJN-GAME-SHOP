import React, { useMemo, useState } from 'react';
import {
  Download,
  Gamepad2,
  ChevronLeft,
  ChevronRight,
  Gem,
  Receipt,
  BookOpen,
  Headphones,
  Megaphone,
  Trophy,
  Gift,
  UserCheck,
  Zap,
  Clock,
  Sparkles,
  RotateCw,
  Sun,
  Moon,
} from 'lucide-react';
import {
  BRAND_LOGO_PATH,
  GAME_PRODUCTS,
  HERO_IMAGE_PATH,
} from '../data/shopData';
import { getDefaultHeroBanners } from '../services/firestoreShopService';
import {
  AndroidApkConfig,
  FlashSaleRecord,
  GameProduct,
  HeroBannerConfig,
  OrderRecord,
  SavedGameId,
  UpdateAnnouncement,
  UserAccount,
} from '../types/shop';
import { GameArtwork } from './GameArtwork';
import { SocialAppArtwork } from './SocialAppArtwork';
import { SmartImage } from './SmartImage';
import { AppView } from './TopBar';

function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface HomeViewProps {
  gamesCatalog?: GameProduct[];
  socialCatalog?: GameProduct[];
  banners?: HeroBannerConfig[];
  apkConfig?: AndroidApkConfig;
  account?: UserAccount | null;
  flashSales?: FlashSaleRecord[];
  recentOrders?: OrderRecord[];
  savedGameIds?: SavedGameId[];
  latestAnnouncement?: UpdateAnnouncement;
  onSelectGame: (game: GameProduct) => void;
  onSelectFlashDeal?: (sale: FlashSaleRecord) => void;
  onQuickReorder?: (order: OrderRecord) => void;
  onNavigate: (view: AppView) => void;
  onOpenInstallModal: () => void;
  onInstallClick?: () => void;
  theme?: 'dark' | 'light';
  onChangeTheme?: (next: 'dark' | 'light') => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  gamesCatalog = GAME_PRODUCTS,
  socialCatalog = [],
  banners,
  apkConfig,
  flashSales = [],
  recentOrders = [],
  latestAnnouncement,
  onSelectGame,
  onSelectFlashDeal,
  onQuickReorder,
  onNavigate,
  onOpenInstallModal,
  onInstallClick,
  theme = 'dark',
  onChangeTheme,
}) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  React.useEffect(() => {
    if (flashSales.length === 0) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [flashSales.length]);

  const liveFlashDeals = useMemo(() => {
    return flashSales.filter((s) => {
      if (!s.active) return false;
      if (s.claimedCount >= s.totalStock) return false;
      const startMs = new Date(s.startsAt).getTime();
      const endMs = new Date(s.endsAt).getTime();
      if (Number.isFinite(startMs) && startMs > nowMs) return false;
      if (Number.isFinite(endMs) && endMs <= nowMs) return false;
      return true;
    });
  }, [flashSales, nowMs]);

  const bannersList = useMemo(
    () => (banners && banners.length > 0 ? banners : getDefaultHeroBanners()),
    [banners]
  );

  const safeSlideIndex = activeSlide >= bannersList.length ? 0 : activeSlide;
  const currentBanner = bannersList[safeSlideIndex] ?? bannersList[0];

  const touchStartXRef = React.useRef<number | null>(null);
  const touchEndXRef = React.useRef<number | null>(null);
  const didSwipeRef = React.useRef(false);
  const isPausedRef = React.useRef(false);

  const goToSlide = React.useCallback(
    (nextIndex: number) => {
      if (bannersList.length === 0) return;
      const wrapped = ((nextIndex % bannersList.length) + bannersList.length) % bannersList.length;
      setActiveSlide(wrapped);
    },
    [bannersList.length]
  );

  const handlePrevSlide = () => goToSlide(safeSlideIndex - 1);
  const handleNextSlide = () => goToSlide(safeSlideIndex + 1);

  React.useEffect(() => {
    if (bannersList.length <= 1) return;
    const id = window.setInterval(() => {
      if (!isPausedRef.current) {
        setActiveSlide((prev) => (prev + 1) % bannersList.length);
      }
    }, 4500);
    return () => window.clearInterval(id);
  }, [bannersList.length]);

  const handleBannerTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    touchEndXRef.current = null;
    didSwipeRef.current = false;
    isPausedRef.current = true;
  };

  const handleBannerTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    touchEndXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleBannerTouchEnd = () => {
    isPausedRef.current = false;
    if (touchStartXRef.current !== null && touchEndXRef.current !== null) {
      const diff = touchStartXRef.current - touchEndXRef.current;
      if (Math.abs(diff) > 36 && bannersList.length > 1) {
        didSwipeRef.current = true;
        if (diff > 0) handleNextSlide();
        else handlePrevSlide();
      }
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  const handleBannerAction = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    if (!currentBanner) return;
    if (currentBanner.targetView === 'wallet') onNavigate('wallet');
    else if (currentBanner.targetView === 'platforms') onOpenInstallModal();
    else onNavigate('all-games');
  };

  const gamePreviewItems = useMemo(() => gamesCatalog.slice(0, 4), [gamesCatalog]);
  const socialPreviewItems = useMemo(() => socialCatalog.slice(0, 4), [socialCatalog]);

  const quickActions = [
    {
      id: 'orders' as AppView,
      label: 'Orders',
      sub: 'Track',
      icon: Receipt,
      accent: true,
    },
    {
      id: 'wallet' as AppView,
      label: 'Recharge',
      sub: 'Top Up',
      icon: Gem,
      accent: false,
    },
    {
      id: 'lucky-spin' as AppView,
      label: 'Lucky Spin',
      sub: 'Win Prizes',
      icon: RotateCw,
      accent: false,
    },
    {
      id: 'support' as AppView,
      label: 'Support',
      sub: '24/7 Help',
      icon: Headphones,
      accent: false,
    },
  ];

  const utilityLinks = [
    {
      id: 'id-checker' as AppView,
      label: 'ID Checker',
      sub: 'Verify & Calculators',
      icon: UserCheck,
    },
    {
      id: 'leaderboard' as AppView,
      label: 'Leaderboard',
      sub: 'Weekly & Monthly Top',
      icon: Trophy,
    },
    {
      id: 'invite' as AppView,
      label: 'Invite & Earn',
      sub: 'Spin Tickets & MMK',
      icon: Gift,
    },
    {
      id: 'guide' as AppView,
      label: 'Guide',
      sub: 'How to Top Up',
      icon: BookOpen,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 sm:pt-5 pb-32 lg:pb-16 space-y-5 sm:space-y-6">
      {/* 1. Flagship Hero Showcase — Pure, crystal-clear swipeable Banner carousel */}
      <section aria-label="Featured Highlights" className="space-y-2">
        <div
          onClick={handleBannerAction}
          onTouchStart={handleBannerTouchStart}
          onTouchMove={handleBannerTouchMove}
          onTouchEnd={handleBannerTouchEnd}
          onMouseEnter={() => {
            isPausedRef.current = true;
          }}
          onMouseLeave={() => {
            isPausedRef.current = false;
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              handleNextSlide();
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              handlePrevSlide();
            } else if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleBannerAction();
            }
          }}
          aria-label={currentBanner?.title || 'HJN GAME SHOP Banner'}
          className="relative w-full aspect-[16/9] sm:aspect-[21/9] lg:max-h-[420px] rounded-[24px] sm:rounded-[28px] overflow-hidden border border-white/[0.12] bg-[#0B0D12] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.8)] cursor-pointer touch-pan-y select-none"
        >
          <div
            className="flex w-full h-full transition-transform duration-500 ease-out"
            style={{ transform: `translateX(-${safeSlideIndex * 100}%)` }}
          >
            {bannersList.map((banner, idx) => (
              <div key={banner.id || idx} className="w-full h-full shrink-0">
                <SmartImage
                  src={banner.imageUrl || HERO_IMAGE_PATH}
                  fallbackSrc={HERO_IMAGE_PATH}
                  alt={banner.title || `HJN GAME SHOP Banner ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center pointer-events-none"
                />
              </div>
            ))}
          </div>
        </div>

        {bannersList.length > 1 && (
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handlePrevSlide}
              aria-label="Previous Banner"
              className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-slate-200/80 text-slate-700 hover:bg-slate-300'
                  : 'bg-white/[0.08] text-white/80 hover:bg-white/[0.16]'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div
              className="flex items-center gap-1.5"
              role="tablist"
              aria-label="Banner Slides"
            >
              {bannersList.map((banner, idx) => (
                <button
                  key={banner.id || idx}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeSlideIndex}
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => goToSlide(idx)}
                  className="py-2 px-0.5 cursor-pointer flex items-center"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-300 ${
                      idx === safeSlideIndex
                        ? theme === 'light'
                          ? 'w-6 bg-amber-500'
                          : 'w-6 bg-[#FACC15]'
                        : theme === 'light'
                          ? 'w-2 bg-slate-400/55 hover:bg-slate-500'
                          : 'w-2 bg-white/30 hover:bg-white/60'
                    }`}
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleNextSlide}
              aria-label="Next Banner"
              className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-slate-200/80 text-slate-700 hover:bg-slate-300'
                  : 'bg-white/[0.08] text-white/80 hover:bg-white/[0.16]'
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* Self Top-Up & Reseller Wholesale Identity Strip */}
      <button
        type="button"
        onClick={() => onNavigate('guide')}
        className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
          theme === 'light'
            ? 'bg-white/80 backdrop-blur-md border-amber-500/25 hover:border-amber-500/50 text-slate-800 shadow-sm'
            : 'apple-glass-panel border-white/[0.1] hover:border-[#FACC15]/45 text-[#E2E8F0]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Sparkles
            className={`w-4 h-4 shrink-0 ${theme === 'light' ? 'text-amber-600' : 'text-[#FACC15]'}`}
          />
          <div className="min-w-0">
            <div className="text-xs font-bold leading-snug truncate">
              <span className={theme === 'light' ? 'text-amber-700' : 'text-[#FACC15]'}>
                Self Top-Up
              </span>
              <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
              <span>Reseller ဈေးနှုန်း</span>
            </div>
            <div
              className={`text-[11px] leading-snug truncate ${
                theme === 'light' ? 'text-slate-600' : 'text-[#94A3B8]'
              }`}
            >
              ကိုယ်တိုင်ဝယ်ယူရန်နှင့် ပြန်လည်ရောင်းချမည့် Reseller များအတွက်ပါ ၂၄ နာရီ ဝယ်ယူနိုင်ပါသည်။
            </div>
          </div>
        </div>
        <ChevronRight
          className={`w-4 h-4 shrink-0 ${theme === 'light' ? 'text-slate-400' : 'text-[#64748B]'}`}
        />
      </button>

      {/* Recent Order · Buy Again Quick Card (only when user has >= 1 real order) */}
      {recentOrders.length > 0 && onQuickReorder && (
        <section className="p-3.5 sm:p-4 rounded-2xl apple-glass-surface border border-yellow-400/25 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FACC15]">
              <RotateCw className="w-3 h-3 shrink-0" />
              <span>Recent Order · Buy Again</span>
            </div>
            <div className="text-xs sm:text-sm font-bold text-[#F8FAFC] truncate">
              {recentOrders[0].gameTitle} · {recentOrders[0].packageLabel}
            </div>
            <div className="text-[11px] font-mono text-[#94A3B8] truncate tabular-nums">
              ID: {recentOrders[0].playerId}
              {recentOrders[0].zoneId ? ` (${recentOrders[0].zoneId})` : ''} ·{' '}
              {recentOrders[0].priceMmk.toLocaleString()} Ks
            </div>
          </div>
          <button
            type="button"
            onClick={() => onQuickReorder(recentOrders[0])}
            className="min-h-[44px] px-4 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer shrink-0 whitespace-nowrap"
          >
            Buy Again
          </button>
        </section>
      )}

      {/* Quiet Single-Line Announcement (only when live) */}
      {latestAnnouncement && (
        <button
          type="button"
          onClick={() => onNavigate('notifications')}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl apple-glass-panel border border-white/[0.08] hover:border-[#FACC15]/45 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Megaphone className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
            <div className="min-w-0 truncate text-xs text-[#CBD5E1]">
              <span className="font-semibold text-[#FACC15]">
                {latestAnnouncement.typeLabel}
              </span>
              <span className="mx-1.5 text-white/25" aria-hidden="true">·</span>
              <span>{latestAnnouncement.title}</span>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
        </button>
      )}

      {/* Live Flash Deals (only when active) */}
      {liveFlashDeals.length > 0 && (
        <section aria-label="Flash Deals" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-[#FACC15] fill-[#FACC15]" />
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                Flash Deals
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[#FACC15] tabular-nums">
              {liveFlashDeals.length} Live
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {liveFlashDeals.slice(0, 4).map((sale) => {
              const gameObj =
                gamesCatalog.find((g) => g.id === sale.gameId) ??
                socialCatalog.find((s) => s.id === sale.gameId);
              const remaining = Math.max(0, sale.totalStock - sale.claimedCount);
              const endMs = new Date(sale.endsAt).getTime();
              const countdown = Number.isFinite(endMs)
                ? formatCountdownMs(endMs - nowMs)
                : '24:00:00';
              const savePct =
                sale.originalPriceMmk > 0
                  ? Math.round(
                      ((sale.originalPriceMmk - sale.salePriceMmk) / sale.originalPriceMmk) * 100
                    )
                  : 0;

              return (
                <button
                  key={sale.id}
                  type="button"
                  onClick={() => {
                    if (onSelectFlashDeal) onSelectFlashDeal(sale);
                    else if (gameObj) onSelectGame(gameObj);
                  }}
                  className="p-3.5 rounded-[22px] apple-glass-surface border border-yellow-400/25 hover:border-[#FACC15]/80 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-black/60 border border-white/[0.1] shrink-0">
                      {gameObj ? (
                        gameObj.kind === 'social' || gameObj.id.startsWith('social-') ? (
                          <SocialAppArtwork
                            id={gameObj.id}
                            title={gameObj.title}
                            imageUrl={gameObj.imageUrl}
                          />
                        ) : (
                          <GameArtwork
                            title={gameObj.title}
                            imageUrl={gameObj.imageUrl}
                            svgMotif={gameObj.svgMotif}
                          />
                        )
                      ) : null}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold text-[#F8FAFC] truncate">
                        {gameObj?.title ?? sale.gameId.toUpperCase()} · {sale.packageLabel}
                        {savePct > 0 ? ` (-${savePct}%)` : ''}
                      </div>
                      <div className="flex items-center gap-2 text-xs tabular-nums">
                        <span className="font-price font-extrabold text-[#FACC15]">
                          {sale.salePriceMmk.toLocaleString()} Ks
                        </span>
                        <span className="font-price text-[11px] text-[#64748B] line-through">
                          {sale.originalPriceMmk.toLocaleString()} Ks
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#94A3B8] tabular-nums">
                        <Clock className="w-2.5 h-2.5 text-[#FACC15]" />
                        <span>{countdown}</span>
                        <span aria-hidden="true">·</span>
                        <span>{remaining} left</span>
                      </div>
                    </div>
                  </div>

                  <span className="min-h-[38px] px-3 py-1.5 rounded-xl apple-glass-yellow text-[11px] font-extrabold text-[#06070A] whitespace-nowrap shrink-0 flex items-center">
                    Buy Deal
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Core Two-Box Gateway (Apple SaaS Showcase × Gamer Vibe) */}
      <section aria-label="Choose Service Category" className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC] tracking-tight">
            Store
          </h2>
          <span className="text-[11px] text-[#64748B] font-mono tabular-nums">
            {gamesCatalog.length} Games · {socialCatalog.length} Services
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-5 items-stretch">
          {/* Box 1: Game Box */}
          <button
            type="button"
            onClick={() => onNavigate('all-games')}
            className="group relative overflow-hidden p-3 sm:p-5 lg:p-6 rounded-[22px] sm:rounded-[26px] apple-glass-surface border border-white/[0.1] hover:border-[#FACC15]/70 flex flex-col justify-between gap-2.5 sm:gap-4 text-left transition-all duration-200 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] shadow-[0_18px_45px_-24px_rgba(0,0,0,0.85)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-yellow-400/40 to-transparent opacity-60 group-hover:opacity-100 transition-opacity"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-16 w-36 h-36 rounded-full bg-yellow-400/[0.06] blur-2xl group-hover:bg-yellow-400/[0.12] transition-colors"
            />

            <div className="relative space-y-2.5 sm:space-y-3.5 w-full">
              <div className="grid grid-cols-2 gap-1 sm:gap-2">
                {gamePreviewItems.map((game) => (
                  <div
                    key={game.id}
                    className="aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-black/70 border border-white/[0.08]"
                  >
                    <GameArtwork
                      title={game.title}
                      imageUrl={game.imageUrl}
                      svgMotif={game.svgMotif}
                      className="group-hover:scale-[1.05] transition-transform duration-300"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-0.5 sm:space-y-1">
                <div className="flex items-center gap-1 sm:gap-1.5 text-[#FACC15]/90 text-[10px] sm:text-[11px] font-mono tabular-nums whitespace-nowrap">
                  <Gamepad2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span className="truncate">{gamesCatalog.length} Games · Instant</span>
                </div>
                <h3 className="font-display text-sm sm:text-xl font-bold text-[#F8FAFC] leading-tight tracking-tight truncate">
                  Game Box
                </h3>
                <p className="text-[10px] sm:text-xs text-[#94A3B8] leading-snug line-clamp-2">
                  MLBB, PUBG, HOK, Free Fire နှင့် အခြား Game များ
                </p>
              </div>
            </div>

            <div className="relative w-full min-h-[38px] sm:min-h-[44px] px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl apple-glass-yellow text-[#06070A] font-display text-[11px] sm:text-sm font-extrabold flex items-center justify-center gap-1 sm:gap-1.5 group-hover:brightness-110 transition-all whitespace-nowrap">
              <span className="sm:hidden">Explore</span>
              <span className="hidden sm:inline">Explore Games</span>
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* Box 2: Social & App Services Box */}
          <button
            type="button"
            onClick={() => onNavigate('social')}
            className="group relative overflow-hidden p-3 sm:p-5 lg:p-6 rounded-[22px] sm:rounded-[26px] apple-glass-surface border border-white/[0.1] hover:border-[#FACC15]/70 flex flex-col justify-between gap-2.5 sm:gap-4 text-left transition-all duration-200 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] shadow-[0_18px_45px_-24px_rgba(0,0,0,0.85)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-yellow-400/40 to-transparent opacity-60 group-hover:opacity-100 transition-opacity"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-16 w-36 h-36 rounded-full bg-yellow-400/[0.06] blur-2xl group-hover:bg-yellow-400/[0.12] transition-colors"
            />

            <div className="relative space-y-2.5 sm:space-y-3.5 w-full">
              <div className="grid grid-cols-2 gap-1 sm:gap-2">
                {socialPreviewItems.map((service) => (
                  <div
                    key={service.id}
                    className="aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-black/70 border border-white/[0.08]"
                  >
                    <SocialAppArtwork
                      id={service.id}
                      title={service.title}
                      imageUrl={service.imageUrl}
                      className="group-hover:scale-[1.05] transition-transform duration-300"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-0.5 sm:space-y-1">
                <div className="flex items-center gap-1 sm:gap-1.5 text-[#FACC15]/90 text-[10px] sm:text-[11px] font-mono tabular-nums whitespace-nowrap">
                  <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span className="truncate">{socialCatalog.length} Apps · Digital</span>
                </div>
                <h3 className="font-display text-sm sm:text-xl font-bold text-[#F8FAFC] leading-tight tracking-tight truncate">
                  <span className="sm:hidden">Social &amp; App</span>
                  <span className="hidden sm:inline">Social &amp; App Services Box</span>
                </h3>
                <p className="text-[10px] sm:text-xs text-[#94A3B8] leading-snug line-clamp-2">
                  Facebook, TikTok, Telegram, VPN &amp; Apps
                </p>
              </div>
            </div>

            <div className="relative w-full min-h-[38px] sm:min-h-[44px] px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl apple-glass-yellow text-[#06070A] font-display text-[11px] sm:text-sm font-extrabold flex items-center justify-center gap-1 sm:gap-1.5 group-hover:brightness-110 transition-all whitespace-nowrap">
              <span className="sm:hidden">Open App</span>
              <span className="hidden sm:inline">Open Social</span>
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </div>
      </section>

      {/* 3. Minimalist Quick Actions (Orders Prominent) */}
      <section aria-label="Quick Actions" className="grid grid-cols-4 gap-2 sm:gap-3">
        {quickActions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`group min-h-[76px] p-3 rounded-[20px] apple-glass-surface border flex flex-col items-center justify-center gap-1.5 text-center transition-all active:scale-[0.97] cursor-pointer ${
                item.accent
                  ? 'border-yellow-400/35 hover:border-[#FACC15]'
                  : 'border-white/[0.08] hover:border-[#FACC15]/50'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-colors ${
                  item.accent
                    ? 'apple-glass-yellow text-[#06070A]'
                    : 'bg-white/[0.05] text-[#FACC15] border border-white/[0.08] group-hover:bg-yellow-400/15'
                }`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-[#F8FAFC] leading-snug whitespace-nowrap">
                {item.label}
              </span>
              <span className="hidden sm:block text-[10px] text-[#94A3B8] leading-snug">
                {item.sub}
              </span>
            </button>
          );
        })}
      </section>

      {/* 4. Unified Apple-Style Tools & Community Grid */}
      <section aria-label="Tools and Community" className="space-y-2.5">
        <div className="px-0.5">
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
            Tools &amp; Rewards
          </h2>
        </div>

        <div className="rounded-[24px] apple-glass-surface border border-white/[0.09] overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 divide-white/[0.06]">
          {utilityLinks.map((item, idx) => {
            const Icon = item.icon;
            const borderResponsive =
              idx === 0
                ? 'sm:border-b sm:border-r lg:border-b-0 sm:border-white/[0.06]'
                : idx === 1
                ? 'sm:border-b lg:border-b-0 lg:border-r sm:border-white/[0.06]'
                : idx === 2
                ? 'sm:border-r sm:border-white/[0.06]'
                : '';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`min-h-[64px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer ${borderResponsive}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#FACC15]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">{item.sub}</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#475569] shrink-0" />
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Compact App Install Strip */}
      <div className="px-4 py-3.5 rounded-[22px] apple-glass-panel border border-white/[0.09] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl overflow-hidden border border-yellow-400/35 bg-black/70 shrink-0">
            <img
              src={BRAND_LOGO_PATH}
              alt="HJN GAME SHOP"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="font-display text-xs sm:text-sm font-bold text-[#F8FAFC] truncate">
              HJN GAME SHOP App
            </div>
            <div className="text-[11px] text-[#64748B] truncate">
              {apkConfig?.apkUrl
                ? `Android APK v${apkConfig.versionName || '1.0.0'} · iOS Ready`
                : 'Android APK · iOS & Browser'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onInstallClick || onOpenInstallModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] text-xs font-extrabold text-[#06070A] apple-glass-yellow hover:brightness-110 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Install</span>
          <Download className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>

      {/* 5.5 Theme Switcher (HJN Theme ↔ White Theme) */}
      {onChangeTheme && (
        <div className="flex justify-center pt-1">
          <div
            role="group"
            aria-label="Theme Switcher"
            className="inline-flex items-center gap-1 p-1 rounded-full apple-glass-panel border border-white/[0.12] shadow-lg"
          >
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                theme === 'dark'
                  ? 'apple-glass-yellow text-[#06070A]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Moon className="w-3.5 h-3.5 shrink-0" />
              <span>HJN Theme</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              aria-pressed={theme === 'light'}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                theme === 'light'
                  ? 'bg-white text-[#0F172A] shadow-sm border border-black/10'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" />
              <span>White Theme</span>
            </button>
          </div>
        </div>
      )}

      {/* 6. Minimal Legal Footer */}
      <footer className="pt-1 pb-2 text-center space-y-1.5">
        <div className="flex items-center justify-center gap-4 flex-wrap text-[11px] text-[#64748B]">
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            Privacy Policy
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate('terms')}
            className="hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            Terms &amp; Conditions
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate('account-deletion')}
            className="hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            Account Deletion
          </button>
        </div>
        <div className="text-[10px] text-[#475569]">
          © {new Date().getFullYear()} HJN GAME SHOP · www.hjngameshop.ai.studio
        </div>
      </footer>
    </div>
  );
};
