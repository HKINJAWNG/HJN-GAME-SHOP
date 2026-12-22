import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Flame,
  Gamepad2,
  Search,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { BRAND_LOGO_PATH } from '../data/shopData';
import { FlashSaleRecord, GameProduct, SocialAppGroup } from '../types/shop';
import { SocialAppArtwork } from './SocialAppArtwork';
import { AppView } from './TopBar';

interface SocialAppsViewProps {
  socialCatalog: GameProduct[];
  gamesCount: number;
  activeFlashSales?: FlashSaleRecord[];
  onSelectService: (service: GameProduct) => void;
  onNavigate: (view: AppView) => void;
  onBack: () => void;
}

type SocialFilter = 'all' | SocialAppGroup;

const SOCIAL_FILTERS: { id: SocialFilter; label: string }[] = [
  { id: 'all', label: 'All Apps (9)' },
  { id: 'social', label: 'Social Media' },
  { id: 'live', label: 'Live & Coins' },
  { id: 'vpn-app', label: 'VPN & Editing' },
];

const POPULAR_SOCIAL_IDS = new Set([
  'social-tiktok',
  'social-telegram',
  'social-facebook',
  'social-capcut',
]);

function getMinServicePrice(service: GameProduct): number {
  const prices = service.packages.map((p) => p.priceMmk).filter((n) => n > 0);
  return prices.length > 0 ? Math.min(...prices) : 0;
}

export const SocialAppsView: React.FC<SocialAppsViewProps> = ({
  socialCatalog,
  gamesCount,
  activeFlashSales = [],
  onSelectService,
  onNavigate,
  onBack,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<SocialFilter>('all');
  const [quickFilter, setQuickFilter] = useState<'all' | 'popular' | 'flash'>('all');
  const [priceSort, setPriceSort] = useState<'default' | 'asc' | 'desc'>('default');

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

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = socialCatalog.filter((item) => {
      const matchCat = activeFilter === 'all' || item.socialGroup === activeFilter;
      const matchQuick =
        quickFilter === 'all' ||
        (quickFilter === 'popular' && POPULAR_SOCIAL_IDS.has(item.id)) ||
        (quickFilter === 'flash' && flashGameIds.has(item.id));
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.currencyName.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q);
      return matchCat && matchQuick && matchSearch;
    });
    if (priceSort === 'asc') {
      return [...list].sort((a, b) => getMinServicePrice(a) - getMinServicePrice(b));
    }
    if (priceSort === 'desc') {
      return [...list].sort((a, b) => getMinServicePrice(b) - getMinServicePrice(a));
    }
    return list;
  }, [socialCatalog, activeFilter, quickFilter, flashGameIds, searchQuery, priceSort]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-4">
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
            onClick={() => onNavigate('all-games')}
            className="min-h-[40px] rounded-xl text-[#CBD5E1] hover:text-[#FACC15] hover:bg-white/[0.04] font-display text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4 shrink-0" />
            <span>Games ({gamesCount})</span>
          </button>
          <button
            type="button"
            className="min-h-[40px] rounded-xl apple-glass-yellow text-[#06070A] font-display text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Social ({socialCatalog.length})</span>
          </button>
        </div>
      </div>

      {/* Header Intro Card */}
      <div className="p-4 sm:p-5 rounded-[24px] apple-glass-surface border border-yellow-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#FACC15] uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Social &amp; App Services</span>
          </div>
          <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#F8FAFC] tracking-tight">
            SOCIAL MEDIA, LIVE &amp; VPN STORE
          </h1>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Facebook, TikTok, Telegram, YouTube, Instagram, Bigo Live, Outline, Jump Jump နှင့် CapCut Pro ဝန်ဆောင်မှုများကို ၂၄ နာရီ မှာယူနိုင်ပါသည်။
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl apple-glass-panel border border-emerald-400/30 text-[11px] text-emerald-300 font-semibold shrink-0 self-start sm:self-center">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>No Password / OTP</span>
        </div>
      </div>

      {/* Full-Width Glass Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#FACC15] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search Facebook, TikTok, Telegram, VPN..."
          aria-label="Search social and app services"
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

      {/* Quick Filters & Price Sort */}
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
            aria-label="Sort services by price"
            className="bg-transparent text-[11px] font-semibold text-[#F8FAFC] focus:outline-none cursor-pointer"
          >
            <option value="default" className="bg-[#0B0C10]">Sort: Default</option>
            <option value="asc" className="bg-[#0B0C10]">Price: Low to High</option>
            <option value="desc" className="bg-[#0B0C10]">Price: High to Low</option>
          </select>
        </label>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {SOCIAL_FILTERS.map((cat) => {
          const active = activeFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveFilter(cat.id)}
              className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                active
                  ? 'bg-white/[0.14] text-[#FACC15] border-[#FACC15]/60'
                  : 'apple-glass-panel text-[#94A3B8] border-white/[0.08] hover:border-[#FACC15]/45 hover:text-[#FACC15]'
              }`}
            >
              {cat.id === 'all' ? `All Apps (${socialCatalog.length})` : cat.label}
            </button>
          );
        })}
      </div>

      {/* 3x3 Social & App Services Grid */}
      {filteredServices.length === 0 ? (
        <div className="p-8 rounded-[24px] apple-glass-surface border border-white/[0.12] text-center space-y-3">
          <p className="text-sm text-[#CBD5E1]">ရှာဖွေထားသော App Service မတွေ့ရှိပါ။</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveFilter('all');
              setQuickFilter('all');
              setPriceSort('default');
            }}
            className="min-h-[44px] px-5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
          >
            All Apps ပြန်ကြည့်မည်
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-3 gap-2.5 sm:gap-3.5">
          {filteredServices.map((service) => (
            <article
              key={service.id}
              className="group p-2 sm:p-2.5 rounded-[20px] apple-glass-surface border border-white/[0.12] hover:border-[#FACC15]/75 transition-all flex flex-col justify-between"
            >
              <div>
                <div
                  onClick={() => onSelectService(service)}
                  className="relative aspect-square w-full rounded-[14px] overflow-hidden border border-white/[0.12] cursor-pointer"
                >
                  <SocialAppArtwork
                    id={service.id}
                    title={service.title}
                    imageUrl={service.imageUrl}
                    className="group-hover:scale-[1.04] transition-transform duration-300"
                  />
                  <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-md overflow-hidden border border-yellow-400/55 bg-black/80 z-20">
                    <img
                      src={BRAND_LOGO_PATH}
                      alt="HJN"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="mt-2 mb-2 text-center px-0.5">
                  <h2 className="font-display text-[12px] sm:text-sm font-bold text-[#F8FAFC] truncate">
                    {service.title}
                  </h2>
                  <p className="font-mono text-[10px] text-[#94A3B8] tabular-nums truncate mt-0.5">
                    From {getMinServicePrice(service).toLocaleString()} Ks
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectService(service)}
                className="w-full min-h-[40px] sm:min-h-[42px] py-2 text-[12px] sm:text-xs font-extrabold text-[#06070A] apple-glass-yellow hover:brightness-110 active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap"
              >
                Top Up
              </button>
            </article>
          ))}
        </div>
      )}

      {/* Honest Starter Pricing Notice */}
      <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.09] text-[11px] text-[#94A3B8] leading-relaxed">
        သတိပြုရန် — Social Media &amp; App Service များအတွက် Password သို့မဟုတ် OTP ပေးပို့ရန် မလိုအပ်ပါ။ ပြသထားသော Package ဈေးနှုန်းများသည် Admin Panel Catalog Manager မှ အချိန်မရွေး ပြင်ဆင်နိုင်သော Starter ဈေးနှုန်းများ ဖြစ်ပါသည်။
      </div>
    </div>
  );
};
