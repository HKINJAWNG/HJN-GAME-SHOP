import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Globe,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Loader2,
  Percent,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  CatalogGameOverride,
  GameProduct,
  ItemArtType,
  ItemPackage,
} from '../../types/shop';
import { GameArtwork } from '../GameArtwork';
import { ItemArt } from '../ItemArt';

export interface AdminCatalogTabProps {
  gamesCatalog: GameProduct[];
  catalogOverrides: Record<string, CatalogGameOverride>;
  editGameId: string;
  editTitle: string;
  editBannerSubtitle: string;
  editCategoryLabel: string;
  editImageUrl: string;
  editPackages: ItemPackage[];
  activeCatalogGame?: GameProduct;
  baseDefaultPackagesById: Map<string, number>;
  catalogSections: string[];
  catalogSectionFilter: string;
  productSearch: string;
  catalogGameSearch: string;
  savingCatalog: boolean;
  syncingMmkCatalog: boolean;
  syncingSoCatalog: boolean;
  bulkApplyingAll: boolean;
  uploadingIconKey: string | null;
  hasUnsavedCatalog: boolean;
  percentValue: string;
  roundingStep: 1 | 10 | 100;
  isValidPercent: boolean;
  samplePreviewPrice: number;
  hasUndoBackup: boolean;
  percentPresets: number[];
  itemArtOptions: { value: ItemArtType; label: string }[];
  onSelectGame: (gameId: string) => void;
  onChangeGameSearch: (val: string) => void;
  onChangeTitle: (val: string) => void;
  onChangeBannerSubtitle: (val: string) => void;
  onChangeCategoryLabel: (val: string) => void;
  onChangeImageUrl: (val: string) => void;
  onChangeSectionFilter: (sec: string) => void;
  onChangeProductSearch: (val: string) => void;
  onChangePercentValue: (val: string) => void;
  onChangeRoundingStep: (step: 1 | 10 | 100) => void;
  onPackageFieldChange: <K extends keyof ItemPackage>(
    idx: number,
    key: K,
    value: ItemPackage[K]
  ) => void;
  onServerPriceChange: (pkgIdx: number, serverName: string, rawVal: string) => void;
  onMovePackage: (fromIdx: number, toIdx: number) => void;
  onAddPackage: () => void;
  onRemovePackage: (idx: number) => void;
  onUploadIcon: (
    file: File | undefined,
    targetKey: string,
    onUrlReady: (url: string) => void
  ) => Promise<void>;
  onApplyPercentSelected: () => void;
  onUndoPercent: () => void;
  onBulkApplyPercentAll: () => Promise<void>;
  onSyncMmk: () => Promise<void>;
  onSyncSo: () => Promise<void>;
  onSaveCatalog: (e?: React.FormEvent) => Promise<void>;
  onResetOverride: () => Promise<void>;
}

type GameKindFilter = 'all' | 'games' | 'social';
type EditorSubTab = 'products' | 'servers' | 'settings';

export const AdminCatalogTab: React.FC<AdminCatalogTabProps> = ({
  gamesCatalog,
  catalogOverrides,
  editGameId,
  editTitle,
  editBannerSubtitle,
  editCategoryLabel,
  editImageUrl,
  editPackages,
  activeCatalogGame,
  baseDefaultPackagesById,
  catalogSections,
  catalogSectionFilter,
  productSearch,
  catalogGameSearch,
  savingCatalog,
  syncingMmkCatalog,
  syncingSoCatalog,
  bulkApplyingAll,
  uploadingIconKey,
  hasUnsavedCatalog,
  percentValue,
  roundingStep,
  isValidPercent,
  samplePreviewPrice,
  hasUndoBackup,
  percentPresets,
  itemArtOptions,
  onSelectGame,
  onChangeGameSearch,
  onChangeTitle,
  onChangeBannerSubtitle,
  onChangeCategoryLabel,
  onChangeImageUrl,
  onChangeSectionFilter,
  onChangeProductSearch,
  onChangePercentValue,
  onChangeRoundingStep,
  onPackageFieldChange,
  onServerPriceChange,
  onMovePackage,
  onAddPackage,
  onRemovePackage,
  onUploadIcon,
  onApplyPercentSelected,
  onUndoPercent,
  onBulkApplyPercentAll,
  onSyncMmk,
  onSyncSo,
  onSaveCatalog,
  onResetOverride,
}) => {
  const [step, setStep] = useState<'games' | 'editor'>('games');
  const [kindFilter, setKindFilter] = useState<GameKindFilter>('all');
  const [subTab, setSubTab] = useState<EditorSubTab>('products');
  const [activeServerFilter, setActiveServerFilter] = useState<string>('DEFAULT');
  const [matrixServer, setMatrixServer] = useState<string>('');
  const [editingPkgIdx, setEditingPkgIdx] = useState<number | null>(null);
  const [draggedPkgIdx, setDraggedPkgIdx] = useState<number | null>(null);
  const [dropTargetIdx, setDropTargetIdx] = useState<number | null>(null);

  const serverOpts = activeCatalogGame?.serverOptions ?? [];
  const hasServers = serverOpts.length > 0;
  const resolvedMatrixServer =
    matrixServer && serverOpts.some((s) => s.name === matrixServer)
      ? matrixServer
      : serverOpts[0]?.name || '';

  const isBusy =
    savingCatalog || bulkApplyingAll || syncingMmkCatalog || syncingSoCatalog;

  const gameCounts = useMemo(() => {
    let social = 0;
    for (const g of gamesCatalog) {
      if (g.kind === 'social' || g.id.startsWith('social-')) social += 1;
    }
    return {
      all: gamesCatalog.length,
      games: gamesCatalog.length - social,
      social,
    };
  }, [gamesCatalog]);

  const filteredGames = useMemo(() => {
    const q = catalogGameSearch.trim().toLowerCase();
    return gamesCatalog.filter((g) => {
      const isSocial = g.kind === 'social' || g.id.startsWith('social-');
      if (kindFilter === 'games' && isSocial) return false;
      if (kindFilter === 'social' && !isSocial) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.id.toLowerCase().includes(q) ||
        g.currencyName.toLowerCase().includes(q) ||
        g.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [gamesCatalog, kindFilter, catalogGameSearch]);

  const isReorderEnabled =
    catalogSectionFilter === 'ALL' && productSearch.trim() === '';

  const sectionCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of editPackages) {
      const sec = p.section || 'Packages';
      map.set(sec, (map.get(sec) ?? 0) + 1);
    }
    return map;
  }, [editPackages]);

  const filteredProductRows = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return editPackages
      .map((pkg, idx) => ({ pkg, idx }))
      .filter(({ pkg }) => {
        if (catalogSectionFilter !== 'ALL' && pkg.section !== catalogSectionFilter) {
          return false;
        }
        if (!q) return true;
        return (
          pkg.label.toLowerCase().includes(q) ||
          pkg.section.toLowerCase().includes(q) ||
          pkg.subLabel.toLowerCase().includes(q) ||
          pkg.id.toLowerCase().includes(q)
        );
      });
  }, [editPackages, productSearch, catalogSectionFilter]);

  const editingPkg =
    editingPkgIdx !== null && editingPkgIdx >= 0 && editingPkgIdx < editPackages.length
      ? editPackages[editingPkgIdx]
      : null;

  const openGameEditor = (gameId: string) => {
    if (gameId !== editGameId) {
      onSelectGame(gameId);
      setActiveServerFilter('DEFAULT');
      setMatrixServer('');
      setEditingPkgIdx(null);
    }
    setSubTab('products');
    setStep('editor');
  };

  const handleCopyDefaultToMatrixServer = () => {
    if (!resolvedMatrixServer) return;
    editPackages.forEach((pkg, idx) => {
      onServerPriceChange(idx, resolvedMatrixServer, String(pkg.priceMmk));
    });
  };

  const handleClearMatrixServer = () => {
    if (!resolvedMatrixServer) return;
    editPackages.forEach((_, idx) => {
      onServerPriceChange(idx, resolvedMatrixServer, '');
    });
  };

  const getProfitMeta = (sell: number, cost?: number) => {
    if (cost === undefined || cost <= 0) return null;
    const profit = sell - cost;
    const margin = sell > 0 ? Math.round((profit / sell) * 100) : 0;
    return { profit, margin };
  };

  // --- STEP 1: CLEAN GAME & APP SELECTOR BOX GRID ---
  if (step === 'games') {
    return (
      <div className="space-y-3.5">
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#F8FAFC]">
                Games &amp; Item Manager
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                ပြင်ဆင်လိုသော Game သို့မဟုတ် App ကို နှိပ်၍ Product, Pass နှင့် Server ဈေးနှုန်းများကို Box တစ်ခုစီ စီမံပါ
              </p>
            </div>
            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={catalogGameSearch}
                onChange={(e) => onChangeGameSearch(e.target.value)}
                placeholder="Search game name..."
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-2xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-black/35 border border-white/[0.08] w-full sm:w-fit">
            {(
              [
                { id: 'all', label: `All (${gameCounts.all})` },
                { id: 'games', label: `Games (${gameCounts.games})` },
                { id: 'social', label: `Social Apps (${gameCounts.social})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKindFilter(opt.id)}
                className={`flex-1 sm:flex-initial min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  kindFilter === opt.id
                    ? 'apple-glass-yellow text-[#06070A] font-bold'
                    : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filteredGames.length === 0 ? (
          <div className="rounded-[24px] apple-glass-surface border border-white/[0.1] p-8 text-center space-y-2.5">
            <p className="text-sm text-[#CBD5E1]">ကိုက်ညီသော Game သို့မဟုတ် App မတွေ့ပါ။</p>
            <button
              type="button"
              onClick={() => {
                onChangeGameSearch('');
                setKindFilter('all');
              }}
              className="min-h-[44px] px-5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-bold text-[#FACC15] cursor-pointer"
            >
              Show All Games
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {filteredGames.map((g) => {
              const customized = Boolean(catalogOverrides[g.id]);
              const isCurrent = g.id === editGameId;
              const serverCount = g.serverOptions?.length ?? 0;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => openGameEditor(g.id)}
                  className={`group rounded-[20px] p-3 border text-left transition-all cursor-pointer flex flex-col gap-2.5 apple-press min-w-0 ${
                    isCurrent
                      ? 'apple-glass-surface border-[#FACC15]/70 ring-1 ring-[#FACC15]/30'
                      : 'apple-glass-surface border-white/[0.1] hover:border-[#FACC15]/50'
                  }`}
                >
                  <div className="relative aspect-square w-full rounded-[14px] overflow-hidden bg-black/60 border border-white/[0.1]">
                    <GameArtwork
                      title={g.title}
                      imageUrl={g.imageUrl}
                      svgMotif={g.svgMotif}
                    />
                    {customized && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-black/75 border border-[#FACC15]/50 text-[10px] font-bold text-[#FACC15] backdrop-blur-md">
                        Edited
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 space-y-0.5 px-0.5">
                    <div className="font-display text-xs sm:text-sm font-bold text-[#F8FAFC] truncate group-hover:text-[#FACC15] transition-colors">
                      {g.title}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#94A3B8] tabular-nums truncate">
                      <span>{g.packages.length} items</span>
                      {serverCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{serverCount} srv</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // --- STEP 2: DEDICATED SELECTED-GAME BOX WORKSPACE ---
  return (
    <form onSubmit={(e) => void onSaveCatalog(e)} className="space-y-3.5">
      {/* Compact Header & Sticky Save Bar */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setStep('games')}
              aria-label="Back to Games"
              className="w-11 h-11 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] flex items-center justify-center text-[#F8FAFC] cursor-pointer shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-12 h-12 rounded-2xl overflow-hidden bg-black/60 border border-yellow-400/40 shrink-0">
              <GameArtwork
                title={editTitle || editGameId}
                imageUrl={editImageUrl || undefined}
                svgMotif={activeCatalogGame?.svgMotif}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#F8FAFC] truncate">
                  {editTitle || editGameId}
                </h2>
                {hasUnsavedCatalog && (
                  <span className="text-[11px] font-bold text-[#FACC15] whitespace-nowrap shrink-0">
                    · Unsaved
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#94A3B8] tabular-nums truncate">
                <span>{editPackages.length} products</span>
                <span aria-hidden="true">·</span>
                <span>{catalogSections.length} sections</span>
                {hasServers && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{serverOpts.length} servers</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {catalogOverrides[editGameId] && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onResetOverride()}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-semibold text-[#CBD5E1] cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onSyncMmk()}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-bold text-sky-300 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {syncingMmkCatalog ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>{syncingMmkCatalog ? 'Syncing...' : 'Sync MMK'}</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onSyncSo()}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-300 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {syncingSoCatalog ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>{syncingSoCatalog ? 'Syncing...' : 'Sync So'}</span>
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className={`min-h-[42px] inline-flex items-center justify-center gap-2 px-4 sm:px-5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap flex-1 sm:flex-initial ${
                hasUnsavedCatalog ? 'ring-2 ring-[#FACC15]/60' : ''
              }`}
            >
              {savingCatalog ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{savingCatalog ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>

        {/* Dedicated Box Sub-Interface Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-black/35 border border-white/[0.08] overflow-x-auto">
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`min-h-[40px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all ${
              subTab === 'products'
                ? 'apple-glass-yellow text-[#06070A]'
                : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>Products &amp; Pass</span>
          </button>

          {hasServers && (
            <button
              type="button"
              onClick={() => setSubTab('servers')}
              className={`min-h-[40px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all ${
                subTab === 'servers'
                  ? 'apple-glass-yellow text-[#06070A]'
                  : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
              }`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>Server Prices ({serverOpts.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSubTab('settings')}
            className={`min-h-[40px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all ${
              subTab === 'settings'
                ? 'apple-glass-yellow text-[#06070A]'
                : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>Cover &amp; % Pricing</span>
          </button>
        </div>
      </div>

      {/* --- SUB-TAB 1: PRODUCT & PASS BOX CARDS --- */}
      {subTab === 'products' && (
        <div className="space-y-3.5">
          {/* Clean Filter & Action Toolbar */}
          <div className="rounded-[22px] apple-glass-surface border border-white/[0.1] p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => onChangeProductSearch(e.target.value)}
                  placeholder="Search product or pass..."
                  className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  onAddPackage();
                  setEditingPkgIdx(0);
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>

            {/* Section / Pass Filter Boxes */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => onChangeSectionFilter('ALL')}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  catalogSectionFilter === 'ALL'
                    ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                    : 'bg-white/[0.04] text-[#CBD5E1] border-white/[0.1] hover:border-[#FACC15]/50'
                }`}
              >
                All ({editPackages.length})
              </button>
              {catalogSections.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onChangeSectionFilter(sec)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    catalogSectionFilter === sec
                      ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                      : 'bg-white/[0.04] text-[#CBD5E1] border-white/[0.1] hover:border-[#FACC15]/50'
                  }`}
                >
                  {sec} ({sectionCounts.get(sec) ?? 0})
                </button>
              ))}
            </div>

            {/* Quick Server Price Preview / Edit Switcher */}
            {hasServers && (
              <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-white/[0.07]">
                <span className="text-[11px] font-semibold text-[#94A3B8] pr-1 whitespace-nowrap shrink-0">
                  Server:
                </span>
                <button
                  type="button"
                  onClick={() => setActiveServerFilter('DEFAULT')}
                  className={`min-h-[34px] px-3 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                    activeServerFilter === 'DEFAULT'
                      ? 'bg-[#FACC15]/18 border-[#FACC15]/60 text-[#FACC15]'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  Default Price
                </button>
                {serverOpts.map((srv) => (
                  <button
                    key={srv.name}
                    type="button"
                    onClick={() => setActiveServerFilter(srv.name)}
                    className={`min-h-[34px] px-3 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                      activeServerFilter === srv.name
                        ? 'bg-[#FACC15]/18 border-[#FACC15]/60 text-[#FACC15]'
                        : 'bg-white/[0.03] border-white/[0.1] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {srv.flag ? `${srv.flag} ` : ''}
                    {srv.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
              <span>
                {isReorderEnabled
                  ? 'Drag သို့မဟုတ် Up/Down ဖြင့် နံပါတ်စဉ်ပြောင်းပြီး Save Changes နှိပ်ပါ'
                  : 'နံပါတ်စဉ်ရွှေ့ရန် All filter နှင့် Search ရှင်းထားပါ'}
              </span>
              {hasUnsavedCatalog && (
                <span className="font-bold text-[#FACC15] whitespace-nowrap">
                  ● Save နှိပ်ရန် ကျန်သေးသည်
                </span>
              )}
            </div>
          </div>

          {/* Product Boxes Grid */}
          {filteredProductRows.length === 0 ? (
            <div className="rounded-[22px] apple-glass-surface border border-white/[0.1] p-8 text-center space-y-2.5">
              <p className="text-xs sm:text-sm text-[#CBD5E1]">ကိုက်ညီသော Product မတွေ့ပါ။</p>
              <button
                type="button"
                onClick={() => {
                  onChangeProductSearch('');
                  onChangeSectionFilter('ALL');
                }}
                className="min-h-[42px] px-4 rounded-xl bg-white/[0.08] text-xs font-bold text-[#FACC15] cursor-pointer"
              >
                Show All Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredProductRows.map(({ pkg, idx }) => {
                const isServerMode = activeServerFilter !== 'DEFAULT' && hasServers;
                const activeSellPrice = isServerMode
                  ? pkg.serverPrices?.[activeServerFilter] ?? pkg.priceMmk
                  : pkg.priceMmk;
                const profitMeta = getProfitMeta(activeSellPrice, pkg.costMmk);
                const defaultPrice = baseDefaultPackagesById.get(pkg.id);
                const priceDeltaPct =
                  !isServerMode &&
                  defaultPrice &&
                  defaultPrice > 0 &&
                  pkg.priceMmk !== defaultPrice
                    ? Math.round(((pkg.priceMmk - defaultPrice) / defaultPrice) * 100)
                    : null;
                const hasCustomSrvOverride =
                  isServerMode && pkg.serverPrices?.[activeServerFilter] !== undefined;
                const serverOverrideCount = Object.keys(pkg.serverPrices ?? {}).length;

                return (
                  <div
                    key={pkg.id || idx}
                    draggable={isReorderEnabled}
                    onDragStart={() => {
                      if (isReorderEnabled) setDraggedPkgIdx(idx);
                    }}
                    onDragOver={(e) => {
                      if (isReorderEnabled) {
                        e.preventDefault();
                        if (dropTargetIdx !== idx) setDropTargetIdx(idx);
                      }
                    }}
                    onDragLeave={() => {
                      if (dropTargetIdx === idx) setDropTargetIdx(null);
                    }}
                    onDrop={() => {
                      if (
                        isReorderEnabled &&
                        draggedPkgIdx !== null &&
                        draggedPkgIdx !== idx
                      ) {
                        onMovePackage(draggedPkgIdx, idx);
                      }
                      setDraggedPkgIdx(null);
                      setDropTargetIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedPkgIdx(null);
                      setDropTargetIdx(null);
                    }}
                    className={`rounded-[20px] apple-glass-surface border p-3.5 flex flex-col gap-3 transition-all ${
                      draggedPkgIdx === idx
                        ? 'opacity-45 border-[#FACC15]'
                        : dropTargetIdx === idx
                        ? 'border-[#FACC15] ring-2 ring-[#FACC15]/35'
                        : 'border-white/[0.11] hover:border-[#FACC15]/45'
                    }`}
                  >
                    {/* Top Row: Thumbnail + Title + Order Index */}
                    <div className="flex items-start gap-3">
                      <label
                        title="Tap to upload product image"
                        className="relative w-14 h-14 rounded-2xl bg-black/60 border border-white/[0.14] flex items-center justify-center shrink-0 overflow-hidden cursor-pointer group"
                      >
                        <ItemArt
                          artType={pkg.artType}
                          iconUrl={pkg.iconUrl}
                          sizeClass="w-11 h-11"
                        />
                        <span className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          {uploadingIconKey === `pkg-${idx}` ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[#FACC15]" />
                          ) : (
                            <Upload className="w-4 h-4 text-[#FACC15]" />
                          )}
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void onUploadIcon(f, `pkg-${idx}`, (url) =>
                              onPackageFieldChange(idx, 'iconUrl', url)
                            );
                          }}
                        />
                      </label>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#FACC15] tabular-nums">
                            #{idx + 1}
                          </span>
                          {pkg.tag && (
                            <span className="text-[10px] font-mono font-bold text-amber-300 truncate max-w-[90px]">
                              {pkg.tag}
                            </span>
                          )}
                        </div>
                        <div className="font-display text-sm font-bold text-[#F8FAFC] leading-snug truncate">
                          {pkg.label || 'Untitled Product'}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] truncate">
                          {pkg.section}
                          {serverOverrideCount > 0 && !isServerMode
                            ? ` · ${serverOverrideCount} srv custom`
                            : ''}
                          {hasCustomSrvOverride ? ' · custom srv' : ''}
                        </div>
                      </div>
                    </div>

                    {/* Inline Quick Price Inputs */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-medium text-[#94A3B8] mb-1 truncate">
                          {isServerMode ? `${activeServerFilter} (MMK)` : 'Sell Price (MMK)'}
                        </label>
                        {isServerMode ? (
                          <input
                            type="number"
                            min={100}
                            max={50000000}
                            value={pkg.serverPrices?.[activeServerFilter] ?? ''}
                            placeholder={String(pkg.priceMmk)}
                            onChange={(e) =>
                              onServerPriceChange(idx, activeServerFilter, e.target.value)
                            }
                            className="w-full min-h-[38px] px-2.5 rounded-xl bg-black/50 border border-yellow-400/35 focus:border-[#FACC15] font-price text-xs font-bold text-[#FACC15] tabular-nums focus:outline-none"
                          />
                        ) : (
                          <input
                            type="number"
                            min={100}
                            max={50000000}
                            value={pkg.priceMmk}
                            onChange={(e) =>
                              onPackageFieldChange(
                                idx,
                                'priceMmk',
                                Math.max(0, Number(e.target.value) || 0)
                              )
                            }
                            className="w-full min-h-[38px] px-2.5 rounded-xl bg-black/50 border border-yellow-400/35 focus:border-[#FACC15] font-price text-xs font-bold text-[#FACC15] tabular-nums focus:outline-none"
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-[10px] font-medium text-[#94A3B8] mb-1 truncate">
                          Buy Cost (MMK)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={50000000}
                          value={pkg.costMmk ?? 0}
                          onChange={(e) =>
                            onPackageFieldChange(
                              idx,
                              'costMmk',
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          className="w-full min-h-[38px] px-2.5 rounded-xl bg-black/50 border border-white/[0.12] focus:border-emerald-400 font-price text-xs font-bold text-emerald-300 tabular-nums focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Profit Margin Summary Line */}
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      {profitMeta ? (
                        <span
                          className={
                            profitMeta.profit <= 0
                              ? 'text-red-400 font-bold'
                              : profitMeta.margin < 5
                              ? 'text-amber-300 font-semibold'
                              : 'text-emerald-400 font-semibold'
                          }
                        >
                          Profit {profitMeta.profit > 0 ? '+' : ''}
                          {profitMeta.profit.toLocaleString()} Ks ({profitMeta.margin}%)
                        </span>
                      ) : (
                        <span className="text-[#64748B]">Cost not set</span>
                      )}
                      {priceDeltaPct !== null && (
                        <span
                          className={
                            priceDeltaPct > 0 ? 'text-emerald-400' : 'text-amber-300'
                          }
                        >
                          {priceDeltaPct > 0 ? `+${priceDeltaPct}%` : `${priceDeltaPct}%`}
                        </span>
                      )}
                    </div>

                    {/* Clean Box Footer: Reorder + Edit Modal */}
                    <div className="flex items-center justify-between gap-1.5 pt-2.5 border-t border-white/[0.08]">
                      <div className="flex items-center gap-1">
                        {isReorderEnabled && (
                          <>
                            <span
                              title="Drag to reorder"
                              className="w-8 h-8 rounded-lg bg-white/[0.04] text-[#94A3B8] hover:text-[#FACC15] flex items-center justify-center cursor-grab active:cursor-grabbing shrink-0"
                            >
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => onMovePackage(idx, idx - 1)}
                              aria-label="Move product up"
                              className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#CBD5E1] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === editPackages.length - 1}
                              onClick={() => onMovePackage(idx, idx + 1)}
                              aria-label="Move product down"
                              className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#CBD5E1] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingPkgIdx(idx)}
                          className="min-h-[34px] px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.12] text-[11px] font-bold text-[#FACC15] cursor-pointer whitespace-nowrap"
                        >
                          Edit Box
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemovePackage(idx)}
                          aria-label={`Delete ${pkg.label}`}
                          className="w-8 h-8 rounded-lg bg-red-500/12 border border-red-500/25 text-red-400 hover:bg-red-500/25 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* --- SUB-TAB 2: DEDICATED PER-SERVER PRICING MATRIX --- */}
      {subTab === 'servers' && hasServers && (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                Server Pricing Matrix
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Server တစ်ခုချင်းစီအတွက် Product/Pass ဈေးနှုန်းများကို သီးသန့်ပြင်ဆင်ပါ (ကွက်လပ် = Default Sell Price သုံးမည်)
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleCopyDefaultToMatrixServer}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.12] text-xs font-semibold text-[#FACC15] cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Fill Defaults</span>
              </button>
              <button
                type="button"
                onClick={handleClearMatrixServer}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.05] hover:bg-red-500/15 border border-white/[0.12] text-xs font-semibold text-[#CBD5E1] hover:text-red-300 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Server</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {serverOpts.map((srv) => (
              <button
                key={srv.name}
                type="button"
                onClick={() => setMatrixServer(srv.name)}
                className={`min-h-[38px] px-4 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                  resolvedMatrixServer === srv.name
                    ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                    : 'bg-white/[0.04] text-[#CBD5E1] border-white/[0.1]'
                }`}
              >
                {srv.flag ? `${srv.flag} ` : ''}
                {srv.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {editPackages.map((pkg, idx) => {
              const srvVal = pkg.serverPrices?.[resolvedMatrixServer];
              const effective = srvVal ?? pkg.priceMmk;
              const profitMeta = getProfitMeta(effective, pkg.costMmk);
              return (
                <div
                  key={pkg.id || idx}
                  className="p-3 rounded-2xl bg-black/35 border border-white/[0.1] flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-black/60 border border-white/[0.12] flex items-center justify-center shrink-0 overflow-hidden">
                    <ItemArt
                      artType={pkg.artType}
                      iconUrl={pkg.iconUrl}
                      sizeClass="w-8 h-8"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs font-bold text-[#F8FAFC] truncate">
                      {pkg.label}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={100}
                        max={50000000}
                        value={srvVal ?? ''}
                        placeholder={`Default ${pkg.priceMmk}`}
                        onChange={(e) =>
                          onServerPriceChange(idx, resolvedMatrixServer, e.target.value)
                        }
                        className="flex-1 min-w-0 min-h-[34px] px-2.5 rounded-lg bg-black/55 border border-yellow-400/30 focus:border-[#FACC15] font-price text-xs font-bold text-[#FACC15] tabular-nums focus:outline-none"
                      />
                    </div>
                    {profitMeta && (
                      <div
                        className={`text-[10px] font-mono tabular-nums ${
                          profitMeta.profit <= 0 ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        {profitMeta.profit > 0 ? '+' : ''}
                        {profitMeta.profit.toLocaleString()} Ks ({profitMeta.margin}%)
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* --- SUB-TAB 3: GAME COVER & PERCENTAGE PRICING BOXES --- */}
      {subTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {/* Box 1: Cover Icon & Identity */}
          <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#FACC15]">
                Game Cover &amp; Details
              </h3>
              <span className="font-mono text-[11px] text-[#94A3B8]">
                ID: {editGameId}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl overflow-hidden border border-yellow-400/40 bg-black/70 shrink-0">
                <GameArtwork
                  title={editTitle || editGameId}
                  imageUrl={editImageUrl || undefined}
                  svgMotif={activeCatalogGame?.svgMotif}
                />
              </div>
              <div className="flex-1 space-y-2 min-w-0">
                <label className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.14] text-xs font-bold text-[#FACC15] cursor-pointer">
                  {uploadingIconKey === 'game-cover' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>Upload Cover Icon</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void onUploadIcon(f, 'game-cover', (url) => onChangeImageUrl(url));
                    }}
                  />
                </label>
                {editImageUrl && (
                  <button
                    type="button"
                    onClick={() => onChangeImageUrl('')}
                    className="text-xs font-medium text-[#94A3B8] hover:text-red-300 cursor-pointer"
                  >
                    Clear Custom Icon
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                  Game Name (Card Title)
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => onChangeTitle(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                  Banner Subtitle
                </label>
                <input
                  type="text"
                  value={editBannerSubtitle}
                  onChange={(e) => onChangeBannerSubtitle(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                  Category Subtitle
                </label>
                <input
                  type="text"
                  value={editCategoryLabel}
                  onChange={(e) => onChangeCategoryLabel(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] focus:outline-none"
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-[11px] font-medium text-[#CBD5E1] mb-1">
                  <ImageIcon className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Cover Image URL</span>
                </label>
                <input
                  type="text"
                  value={editImageUrl}
                  onChange={(e) => onChangeImageUrl(e.target.value)}
                  placeholder="https://... or /assets/..."
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Box 2: Percentage Price Adjuster */}
          <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Percent className="w-4 h-4 text-[#FACC15]" />
                  <h3 className="font-display text-sm font-bold text-[#FACC15]">
                    Bulk Percentage Adjuster
                  </h3>
                </div>
                {hasUndoBackup && (
                  <button
                    type="button"
                    onClick={onUndoPercent}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-xs font-semibold text-[#E2E8F0] cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Undo</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <span className="block text-[11px] text-[#94A3B8]">Quick % Presets</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {percentPresets.map((pct) => {
                    const active = Number(percentValue) === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => onChangePercentValue(String(pct))}
                        className={`min-h-[38px] px-3 rounded-xl font-mono text-xs font-bold border cursor-pointer tabular-nums ${
                          active
                            ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                            : pct < 0
                            ? 'bg-red-500/10 border-red-500/25 text-red-300 hover:bg-red-500/20'
                            : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20'
                        }`}
                      >
                        {pct > 0 ? `+${pct}%` : `${pct}%`}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Custom (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={-90}
                    max={500}
                    value={percentValue}
                    onChange={(e) => onChangePercentValue(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-yellow-400/30 focus:border-[#FACC15] text-xs font-mono font-bold text-[#FACC15] tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#94A3B8] mb-1">
                    Round Nearest
                  </label>
                  <select
                    value={roundingStep}
                    onChange={(e) =>
                      onChangeRoundingStep(Number(e.target.value) as 1 | 10 | 100)
                    }
                    className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#0D0F15] border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                  >
                    <option value={10}>10 Ks</option>
                    <option value={100}>100 Ks</option>
                    <option value={1}>1 Ks (Exact)</option>
                  </select>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-black/35 border border-white/[0.08] text-xs text-[#94A3B8]">
                Preview:{' '}
                <strong className="font-mono text-[#F8FAFC] tabular-nums">
                  10,000 Ks → {samplePreviewPrice.toLocaleString()} Ks
                </strong>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={!isValidPercent || bulkApplyingAll}
                onClick={onApplyPercentSelected}
                className="w-full min-h-[44px] px-4 rounded-xl bg-white/[0.1] hover:bg-white/[0.16] border border-yellow-400/40 text-xs font-bold text-[#FACC15] cursor-pointer disabled:opacity-45 transition-colors"
              >
                Apply to {editTitle || editGameId}
              </button>
              <button
                type="button"
                disabled={!isValidPercent || bulkApplyingAll || savingCatalog}
                onClick={() => void onBulkApplyPercentAll()}
                className="w-full min-h-[44px] px-4 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer disabled:opacity-45 transition-all"
              >
                {bulkApplyingAll ? 'Updating All Games...' : 'Apply & Save All Games'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- SINGLE-PRODUCT DETAIL EDITOR MODAL --- */}
      {editingPkg && editingPkgIdx !== null && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingPkg.label}`}
          onClick={() => setEditingPkgIdx(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-[26px] sm:rounded-[26px] apple-glass-surface border border-white/[0.16] p-4 sm:p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono font-bold text-[#FACC15] tabular-nums">
                  Product #{editingPkgIdx + 1} · {editTitle || editGameId}
                </div>
                <h3 className="font-display text-base font-bold text-[#F8FAFC] truncate">
                  {editingPkg.label || 'Edit Product'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPkgIdx(null)}
                aria-label="Close editor"
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] flex items-center justify-center text-[#F8FAFC] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Image Upload & Icon Style */}
            <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-black/35 border border-white/[0.08]">
              <div className="w-16 h-16 rounded-2xl bg-black/60 border border-white/[0.14] flex items-center justify-center shrink-0 overflow-hidden">
                <ItemArt
                  artType={editingPkg.artType}
                  iconUrl={editingPkg.iconUrl}
                  sizeClass="w-13 h-13"
                />
              </div>
              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <label className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer whitespace-nowrap">
                    {uploadingIconKey === `pkg-${editingPkgIdx}` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        void onUploadIcon(f, `pkg-${editingPkgIdx}`, (url) =>
                          onPackageFieldChange(editingPkgIdx, 'iconUrl', url)
                        );
                      }}
                    />
                  </label>
                  {editingPkg.iconUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onPackageFieldChange(editingPkgIdx, 'iconUrl', undefined)
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-white/[0.06] text-xs font-semibold text-[#94A3B8] hover:text-red-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <select
                  value={editingPkg.artType}
                  onChange={(e) =>
                    onPackageFieldChange(
                      editingPkgIdx,
                      'artType',
                      e.target.value as ItemArtType
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#0D0F15] border border-white/[0.12] text-xs text-[#F8FAFC] focus:outline-none"
                >
                  {itemArtOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                  Product / Pass Name
                </label>
                <input
                  type="text"
                  value={editingPkg.label}
                  onChange={(e) =>
                    onPackageFieldChange(editingPkgIdx, 'label', e.target.value)
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-sm text-[#F8FAFC] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                  Section / Group
                </label>
                <input
                  type="text"
                  value={editingPkg.section}
                  onChange={(e) =>
                    onPackageFieldChange(editingPkgIdx, 'section', e.target.value)
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                  Tag (Optional)
                </label>
                <input
                  type="text"
                  value={editingPkg.tag ?? ''}
                  placeholder="HOT / 2X"
                  onChange={(e) =>
                    onPackageFieldChange(editingPkgIdx, 'tag', e.target.value)
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                  Sell Price (MMK)
                </label>
                <input
                  type="number"
                  min={100}
                  max={50000000}
                  value={editingPkg.priceMmk}
                  onChange={(e) =>
                    onPackageFieldChange(
                      editingPkgIdx,
                      'priceMmk',
                      Math.max(0, Number(e.target.value) || 0)
                    )
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-yellow-400/35 focus:border-[#FACC15] font-price text-sm font-bold text-[#FACC15] tabular-nums focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                  Buy Cost (MMK)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50000000}
                  value={editingPkg.costMmk ?? 0}
                  onChange={(e) =>
                    onPackageFieldChange(
                      editingPkgIdx,
                      'costMmk',
                      Math.max(0, Number(e.target.value) || 0)
                    )
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-emerald-400 font-price text-sm font-bold text-emerald-300 tabular-nums focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                  Sub-label
                </label>
                <input
                  type="text"
                  value={editingPkg.subLabel}
                  onChange={(e) =>
                    onPackageFieldChange(editingPkgIdx, 'subLabel', e.target.value)
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                  Custom Image URL
                </label>
                <input
                  type="text"
                  value={editingPkg.iconUrl ?? ''}
                  placeholder="https://... or /assets/..."
                  onChange={(e) =>
                    onPackageFieldChange(
                      editingPkgIdx,
                      'iconUrl',
                      e.target.value ? e.target.value : undefined
                    )
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
                />
              </div>
            </div>

            {/* Position Reorder inside Modal */}
            {isReorderEnabled && (
              <div className="p-3 rounded-2xl bg-black/30 border border-white/[0.08] flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#CBD5E1]">
                  Display Order Position
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={editingPkgIdx === 0}
                    onClick={() => {
                      onMovePackage(editingPkgIdx, editingPkgIdx - 1);
                      setEditingPkgIdx(editingPkgIdx - 1);
                    }}
                    className="w-9 h-9 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] flex items-center justify-center text-[#F8FAFC] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <select
                    value={editingPkgIdx}
                    onChange={(e) => {
                      const nextIdx = Number(e.target.value);
                      onMovePackage(editingPkgIdx, nextIdx);
                      setEditingPkgIdx(nextIdx);
                    }}
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#0D0F15] border border-white/[0.14] font-mono text-xs font-bold text-[#FACC15] tabular-nums"
                  >
                    {editPackages.map((_, pos) => (
                      <option key={pos} value={pos}>
                        #{pos + 1}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={editingPkgIdx === editPackages.length - 1}
                    onClick={() => {
                      onMovePackage(editingPkgIdx, editingPkgIdx + 1);
                      setEditingPkgIdx(editingPkgIdx + 1);
                    }}
                    className="w-9 h-9 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] flex items-center justify-center text-[#F8FAFC] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Per-Server Prices Box */}
            {hasServers && (
              <div className="p-3.5 rounded-2xl bg-black/35 border border-yellow-400/25 space-y-2.5">
                <div className="text-xs font-bold text-[#FACC15]">
                  Per-Server Prices
                </div>
                <p className="text-[11px] text-[#94A3B8]">
                  ကွက်လပ်ထားပါက Default {editingPkg.priceMmk.toLocaleString()} Ks ကိုသုံးမည်
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {serverOpts.map((srv) => (
                    <div key={srv.name}>
                      <label className="block text-[11px] text-[#CBD5E1] mb-1">
                        {srv.flag ? `${srv.flag} ` : ''}
                        {srv.name}
                      </label>
                      <input
                        type="number"
                        min={100}
                        max={50000000}
                        value={editingPkg.serverPrices?.[srv.name] ?? ''}
                        placeholder={String(editingPkg.priceMmk)}
                        onChange={(e) =>
                          onServerPriceChange(editingPkgIdx, srv.name, e.target.value)
                        }
                        className="w-full min-h-[38px] px-2.5 rounded-xl bg-black/55 border border-white/[0.14] focus:border-[#FACC15] font-price text-xs font-bold text-[#F8FAFC] tabular-nums focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  onRemovePackage(editingPkgIdx);
                  setEditingPkgIdx(null);
                }}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs font-bold text-red-400 hover:bg-red-500/25 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingPkgIdx(null)}
                className="min-h-[42px] px-5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
};
