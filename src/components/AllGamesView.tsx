import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Flame,
  Gamepad2,
  Search,
  Sparkles,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { BRAND_LOGO_PATH } from '../data/shopData';
import { FlashSaleRecord, GameCategory, GameProduct } from '../types/shop';
import { GameArtwork } from './GameArtwork';
import { AppView } from './TopBar';

const FAVORITE_GAMES_STORAGE_KEY = 'hjn_favorite_games_v1';

function loadFavoriteGameIds(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITE_GAMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

interface AllGamesViewProps {
  gamesCatalog: GameProduct[];
  socialCount: number;
  activeFlashSales?: FlashSaleRecord[];
  onSelectGame: (game: GameProduct) => void;
  onNavigate: (view: AppView) => void;
  onBack: () => void;
}

const GAME_FILTERS: { id: GameCategory; label: string }[] = [
  { id: 'all', label: 'All Games' },
  { id: 'moba', label: 'MOBA' },
  { id: 'battle-royale', label: 'Battle Royale' },
  { id: 'rpg', label: 'RPG & Sim' },
];

const POPULAR_GAME_IDS = new Set([
  'mlbb',
  'pubg',
  'freefire',
  'hok',
  'genshin',
  'codm',
  'mcgg',
]);

function getMinPackagePrice(game: GameProduct): number {
  const prices = game.packages.map((p) => p.priceMmk).filter((n) => n > 0);
  return prices.length > 0 ? Math.min(...prices) : 0;
}

export const AllGamesView: React.FC<AllGamesViewProps> = ({
  gamesCatalog,
  socialCount,
  activeFlashSales = [],
  onSelectGame,
  onNavigate,
  onBack,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<GameCategory>('all');
  const [quickFilter, setQuickFilter] = useState<'all' | 'popular' | 'flash'>('all');
  const [priceSort, setPriceSort] = useState<'default' | 'asc' | 'desc'>('default');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteGameIds());

  const flashGameIds = useMemo(() => {
    const now = Date.now();
    const ids = new Set<string>();
    for (const s of activeFlashSales) {
      if (!s.active || s.claimedCount >= s.totalStock) continue;
      const startMs = new Date(s.startsAt).getTime();
      const endMs = new Date(s.endsAt).getTime();
      if (Number.isFinite(startMs) && startMs > now) continue;
      if (Number.isFinite(endMs) && endMs <= now) continue;
      ids.add(s.gameId);
    }
    return ids;
  }, [activeFlashSales]);

  const toggleFavorite = (gameId: string) => {
    setFavoriteIds((prev) => {
      const exists = prev.includes(gameId);
      const next = exists ? prev.filter((id) => id !== gameId) : [gameId, ...prev];
      try {
        localStorage.setItem(FAVORITE_GAMES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = gamesCatalog.filter((game) => {
      const matchCategory = activeCategory === 'all' || game.category === activeCategory;
      const matchQuick =
        quickFilter === 'all' ||
        (quickFilter === 'popular' &&
          (POPULAR_GAME_IDS.has(game.id) || favoriteIds.includes(game.id))) ||
        (quickFilter === 'flash' && flashGameIds.has(game.id));
      const matchSearch =
        !q ||
        game.title.toLowerCase().includes(q) ||
        game.currencyName.toLowerCase().includes(q) ||
        game.categoryLabel.toLowerCase().includes(q);
      return matchCategory && matchQuick && matchSearch;
    });

    if (priceSort === 'asc') {
      return [...list].sort((a, b) => getMinPackagePrice(a) - getMinPackagePrice(b));
    }
    if (priceSort === 'desc') {
      return [...list].sort((a, b) => getMinPackagePrice(b) - getMinPackagePrice(a));
    }
    return list;
  }, [gamesCatalog, activeCategory, quickFilter, flashGameIds, favoriteIds, searchQuery, priceSort]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-36 lg:pb-16 space-y-4">
      {/* Apple SaaS Segmented Interface Switcher: Games vs Social */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Home သို့ ပြန်ရန်"
          className="w-11 h-11 rounded-2xl apple-glass-panel border border-white/[0.12] hover:border-[#FACC15]/70 flex items-center justify-center text-[#FACC15] transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex-1 p-1 rounded-2xl apple-glass-surface border border-white/[0.12] grid grid-cols-2 gap-1">
          <button
            type="button"
            className="min-h-[40px] rounded-xl apple-glass-yellow text-[#06070A] font-display text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4 shrink-0" />
            <span>Games ({gamesCatalog.length})</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('social')}
            className="min-h-[40px] rounded-xl text-[#CBD5E1] hover:text-[#FACC15] hover:bg-white/[0.04] font-display text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Social ({socialCount})</span>
          </button>
        </div>
      </div>

      {/* Full-Width Glass Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#FACC15] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search games, products..."
          aria-label="Search available games"
          className="w-full min-h-[48px] pl-11 pr-10 rounded-2xl apple-glass-surface border border-white/[0.13] focus:border-[#FACC15]/80 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Search ရှင်းမည်"
            className="w-8 h-8 rounded-full hover:bg-white/10 text-[#94A3B8] hover:text-[#F8FAFC] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Section Header + Category Filter Strip */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-[#FACC15] shrink-0" />
            <h1 className="font-display text-base sm:text-lg font-extrabold text-[#F8FAFC]">
              Available Games
            </h1>
          </div>
          <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
            {filteredGames.length} / {gamesCatalog.length}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'popular', label: 'Popular' },
                { id: 'flash', label: 'Flash Deal' },
              ] as const
            ).map((opt) => {
              const active = quickFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setQuickFilter(opt.id)}
                  className={`min-h-[38px] px-3.5 rounded-xl border text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-all cursor-pointer ${
                    active
                      ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                      : 'apple-glass-panel text-[#CBD5E1] border-white/[0.11] hover:border-[#FACC15]/55 hover:text-[#FACC15]'
                  }`}
                >
                  {opt.id === 'popular' && <Flame className="w-3 h-3 shrink-0" />}
                  {opt.id === 'flash' && <Zap className="w-3 h-3 shrink-0" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl apple-glass-panel border border-white/[0.11] text-[11px] text-[#CBD5E1] shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
            <select
              value={priceSort}
              onChange={(e) => setPriceSort(e.target.value as 'default' | 'asc' | 'desc')}
              aria-label="Sort games by price"
              className="bg-transparent text-[11px] font-semibold text-[#F8FAFC] focus:outline-none cursor-pointer"
            >
              <option value="default" className="bg-[#0B0C10]">Sort: Default</option>
              <option value="asc" className="bg-[#0B0C10]">Price: Low to High</option>
              <option value="desc" className="bg-[#0B0C10]">Price: High to Low</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {GAME_FILTERS.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-white/[0.14] text-[#FACC15] border-[#FACC15]/60'
                    : 'apple-glass-panel text-[#94A3B8] border-white/[0.08] hover:border-[#FACC15]/45 hover:text-[#FACC15]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Full-Screen 3-Column Mobile / 4-Column Desktop Square Card Grid */}
      {filteredGames.length === 0 ? (
        <div className="p-8 rounded-[24px] apple-glass-surface border border-white/[0.12] text-center space-y-3">
          <p className="text-sm text-[#CBD5E1]">ရှာဖွေထားသော Game မတွေ့ရှိပါ။</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('all');
              setQuickFilter('all');
              setPriceSort('default');
            }}
            className="min-h-[44px] px-5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
          >
            All Games ပြန်ကြည့်မည်
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {filteredGames.map((game) => {
            const isPinned = favoriteIds.includes(game.id);
            return (
              <article
                key={game.id}
                className="group p-2 sm:p-2.5 rounded-[20px] apple-glass-surface border border-white/[0.12] hover:border-[#FACC15]/75 transition-all flex flex-col justify-between"
              >
                <div>
                  <div
                    onClick={() => onSelectGame(game)}
                    className="relative aspect-square w-full rounded-[14px] overflow-hidden bg-black/60 border border-white/[0.1] cursor-pointer"
                  >
                    <GameArtwork
                      title={game.title}
                      imageUrl={game.imageUrl}
                      svgMotif={game.svgMotif}
                      className="group-hover:scale-[1.04] transition-transform duration-300"
                    />
                    <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-md overflow-hidden border border-yellow-400/55 bg-black/80">
                      <img
                        src={BRAND_LOGO_PATH}
                        alt="HJN"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(game.id);
                      }}
                      aria-label={isPinned ? `Unpin ${game.title}` : `Pin ${game.title}`}
                      className={`absolute top-1 right-1 w-7 h-7 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
                        isPinned
                          ? 'bg-[#FACC15] text-[#06070A] border-[#FACC15]'
                          : 'bg-black/65 text-[#CBD5E1] border-white/20 hover:border-[#FACC15] hover:text-[#FACC15]'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${isPinned ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <h2 className="mt-2 text-center font-display text-[12px] sm:text-[13px] font-bold text-[#F8FAFC] truncate px-0.5">
                    {game.title}
                  </h2>
                  <p className="mb-2 text-center font-mono text-[10px] text-[#94A3B8] tabular-nums truncate">
                    From {getMinPackagePrice(game).toLocaleString()} Ks
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectGame(game)}
                  className="w-full min-h-[40px] sm:min-h-[42px] py-2 text-[12px] sm:text-xs font-extrabold text-[#06070A] apple-glass-yellow hover:brightness-110 active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  Top Up
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Cross-Link Card to Separate Social Apps Interface */}
      <button
        type="button"
        onClick={() => onNavigate('social')}
        className="w-full p-4 rounded-[22px] apple-glass-surface border border-yellow-400/25 hover:border-[#FACC15]/75 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl apple-glass-yellow-tint border border-yellow-400/35 flex items-center justify-center text-[#FACC15] shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-[#F8FAFC] truncate">
              Social &amp; App Services ({socialCount})
            </div>
            <div className="text-[11px] text-[#94A3B8] truncate">
              Facebook · TikTok · Telegram · YouTube · Instagram · Bigo Live · VPN · CapCut
            </div>
          </div>
        </div>
        <span className="min-h-[38px] px-3.5 rounded-xl apple-glass-yellow text-[#06070A] text-xs font-extrabold flex items-center whitespace-nowrap shrink-0">
          Open
        </span>
      </button>
    </div>
  );
};
