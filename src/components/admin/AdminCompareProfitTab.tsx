import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  CompetitorPriceItem,
  SupplierSource,
  fetchSupplierConfig,
  fetchSupplierPrices,
  saveSupplierConfig,
  syncGameWithSupplier,
} from '../../services/authResetService';
import {
  type FirestoreAdminDashboard,
  saveCatalogOverrideInFirestore,
} from '../../services/firestoreShopService';
import { GameProduct, ItemArtType, ItemPackage } from '../../types/shop';
import { ToastVariant } from '../DynamicToast';
import {
  playErrorSound,
  playNotificationSound,
  playTopUpSuccessSound,
} from '../../utils/soundEffects';
import {
  MMK_MARKUP_TIERS,
  calculateHjnPriceFromMmk,
  getMmkShopUrlForGame,
  resolveMmkSlug,
} from '../../utils/mmkPricing';

interface AdminCompareProfitTabProps {
  gamesCatalog: GameProduct[];
  stats?: FirestoreAdminDashboard['stats'];
  onToast: (variant: ToastVariant, title: string, description?: string) => void;
}

const FEATURED_COMPETITOR_GAMES = [
  { gameId: 'mlbb', label: 'Mobile Legends' },
  { gameId: 'pubg', label: 'PUBG Mobile' },
  { gameId: 'hok', label: 'Honor of Kings' },
  { gameId: 'freefire', label: 'Free Fire' },
  { gameId: 'roblox', label: 'Roblox' },
  { gameId: 'mcgg', label: 'Magic Chess Go Go' },
  { gameId: 'mla', label: 'ML: Adventure' },
  { gameId: 'pubg_new_state', label: 'PUBG New State' },
  { gameId: 'htp', label: 'Heartopia' },
];

function normalizeTitle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/\+/g, ' + ')
    .replace(/[^\w\s+.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractNumbers(text: string): number[] {
  const matches = text.match(/\d+/g);
  if (!matches) return [];
  return matches.map((n) => Number(n)).filter((n) => Number.isFinite(n));
}

function hasDoubleKeyword(norm: string): boolean {
  return /\b2x\b|\bdouble\b|\+/.test(norm);
}

function findBestCompetitorMatch(
  pkg: ItemPackage,
  competitorItems: CompetitorPriceItem[]
): CompetitorPriceItem | null {
  if (competitorItems.length === 0) return null;

  const pkgText = normalizeTitle(`${pkg.section} ${pkg.label}`);
  const pkgLabelNorm = normalizeTitle(pkg.label);
  const pkgNums = extractNumbers(pkgLabelNorm);
  const pkgIsDouble = hasDoubleKeyword(pkgText);

  const keywordGroups: Array<{ keys: string[]; weight: number }> = [
    { keys: ['weekly', 'pass'], weight: 45 },
    { keys: ['twilight'], weight: 55 },
    { keys: ['weekly', 'elite'], weight: 55 },
    { keys: ['monthly', 'epic'], weight: 55 },
    { keys: ['weekly', 'membership'], weight: 55 },
    { keys: ['monthly', 'membership'], weight: 55 },
    { keys: ['weekly', 'card'], weight: 55 },
    { keys: ['elite', 'plus'], weight: 55 },
    { keys: ['elite', 'pass'], weight: 45 },
    { keys: ['royale', 'pass'], weight: 45 },
    { keys: ['mythic', 'emblem'], weight: 55 },
    { keys: ['material'], weight: 55 },
    { keys: ['wow'], weight: 40 },
    { keys: ['uc'], weight: 20 },
    { keys: ['token'], weight: 20 },
    { keys: ['diamond'], weight: 15 },
  ];

  let bestItem: CompetitorPriceItem | null = null;
  let bestScore = 0;

  for (const ci of competitorItems) {
    const ciNorm = normalizeTitle(ci.title);
    if (ciNorm === pkgLabelNorm) return ci;

    const ciNums = extractNumbers(ciNorm);
    const ciIsDouble = hasDoubleKeyword(ciNorm);
    let score = 0;

    // Double / 2x Diamond disambiguation
    if (pkgIsDouble !== ciIsDouble) {
      score -= 60;
    } else if (pkgIsDouble && ciIsDouble) {
      score += 35;
    }

    // WOW Coin vs regular UC disambiguation
    const pkgIsWow = pkgText.includes('wow');
    const ciIsWow = ciNorm.includes('wow');
    if (pkgIsWow !== ciIsWow) {
      score -= 65;
    }

    // Numeric value matching (e.g., 86, 172, 60, 325, 50+50)
    if (pkgNums.length > 0 && ciNums.length > 0) {
      if (pkgNums.length === ciNums.length && pkgNums.every((n, i) => ciNums[i] === n)) {
        score += 70;
      } else if (pkgNums[0] === ciNums[0]) {
        score += 45;
      } else if (
        pkgNums.length === 2 &&
        pkgNums[0] === pkgNums[1] &&
        ciNums.includes(pkgNums[0]) &&
        ciIsDouble
      ) {
        score += 65;
      } else {
        score -= 40;
      }
    }

    // Keyword group matching
    for (const grp of keywordGroups) {
      const pkgHasAll = grp.keys.every((k) => pkgText.includes(k));
      const ciHasAll = grp.keys.every((k) => ciNorm.includes(k));
      if (pkgHasAll && ciHasAll) {
        score += grp.weight;
      } else if (pkgHasAll !== ciHasAll && grp.weight >= 45) {
        score -= 25;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = ci;
    }
  }

  return bestScore >= 40 ? bestItem : null;
}

export const AdminCompareProfitTab: React.FC<AdminCompareProfitTabProps> = ({
  gamesCatalog,
  stats,
  onToast,
}) => {
  const [hjnGameId, setHjnGameId] = useState<string>(gamesCatalog[0]?.id ?? 'mlbb');
  const [competitorItems, setCompetitorItems] = useState<CompetitorPriceItem[]>([]);
  const [competitorSourceUrl, setCompetitorSourceUrl] = useState(
    getMmkShopUrlForGame('mlbb', 'mlbb')
  );
  const [loadingComp, setLoadingComp] = useState(false);
  const [compError, setCompError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [manualMatchByPkgId, setManualMatchByPkgId] = useState<Record<string, string>>({});
  const [showUnmatched, setShowUnmatched] = useState(false);
  const [tierPanelMode, setTierPanelMode] = useState<'none' | 'mmk' | 'so'>('none');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const compReqSeqRef = React.useRef(0);

  const selectedHjnGame = useMemo(
    () => gamesCatalog.find((g) => g.id === hjnGameId) ?? gamesCatalog[0],
    [gamesCatalog, hjnGameId]
  );

  const activeMmkSlug = useMemo(
    () =>
      selectedHjnGame
        ? resolveMmkSlug(selectedHjnGame.id, selectedHjnGame.mmkSlug)
        : 'mlbb',
    [selectedHjnGame]
  );

  const [supplierSource, setSupplierSource] = useState<SupplierSource>('mmk');
  const [soSupplierUrl, setSoSupplierUrl] = useState('https://so.miniapp.zone');
  const [soUrlDraft, setSoUrlDraft] = useState('https://so.miniapp.zone');
  const [savingSoUrl, setSavingSoUrl] = useState(false);
  const [showSitePreview, setShowSitePreview] = useState(false);
  const [draftPackages, setDraftPackages] = useState<ItemPackage[]>([]);
  const [savingPrices, setSavingPrices] = useState(false);
  const [syncingMmk, setSyncingMmk] = useState(false);
  const [syncingSo, setSyncingSo] = useState(false);

  useEffect(() => {
    void fetchSupplierConfig()
      .then((cfg) => {
        if (cfg.soGameShopUrl) {
          setSoSupplierUrl(cfg.soGameShopUrl);
          setSoUrlDraft(cfg.soGameShopUrl);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (selectedHjnGame) {
      setDraftPackages(selectedHjnGame.packages.map((p) => ({ ...p })));
      setManualMatchByPkgId({});
      setSelectedSection('all');
    }
  }, [selectedHjnGame]);

  const loadCompetitor = useCallback(
    async (slug: string, force = false, sourceOverride?: SupplierSource) => {
      if (!slug) return;
      const src = sourceOverride ?? supplierSource;
      const seq = ++compReqSeqRef.current;
      setLoadingComp(true);
      setCompError('');
      setCompetitorItems([]);
      try {
        const res = await fetchSupplierPrices(src, slug, force);
        if (seq !== compReqSeqRef.current) return;
        setCompetitorItems(res.items);
        setCompetitorSourceUrl(res.sourceUrl);
      } catch (err) {
        if (seq !== compReqSeqRef.current) return;
        setCompError(
          err instanceof Error ? err.message : 'Reference Store မှ ဈေးနှုန်းများ ဖတ်ယူ၍မရပါ'
        );
        setCompetitorItems([]);
      } finally {
        if (seq === compReqSeqRef.current) {
          setLoadingComp(false);
        }
      }
    },
    [supplierSource]
  );

  useEffect(() => {
    if (selectedHjnGame) {
      setCompetitorItems([]);
      setCompError('');
      setManualMatchByPkgId({});
      if (supplierSource === 'mmk') {
        setCompetitorSourceUrl(getMmkShopUrlForGame(selectedHjnGame.id, selectedHjnGame.mmkSlug));
      } else {
        setCompetitorSourceUrl(soSupplierUrl);
      }
      void loadCompetitor(activeMmkSlug, false, supplierSource);
    }
  }, [selectedHjnGame, activeMmkSlug, supplierSource, soSupplierUrl, loadCompetitor]);

  const handleSaveSoUrl = async () => {
    const clean = soUrlDraft.trim();
    if (!clean.startsWith('https://')) {
      playErrorSound();
      onToast('error', 'HTTPS URL အစစ်ကိုသာ ထည့်သွင်းပါ (ဥပမာ - https://so.miniapp.zone)');
      return;
    }
    setSavingSoUrl(true);
    try {
      const saved = await saveSupplierConfig({ soGameShopUrl: clean });
      setSoSupplierUrl(saved.soGameShopUrl);
      setSoUrlDraft(saved.soGameShopUrl);
      playTopUpSuccessSound();
      onToast('success', 'So Game Shop URL သိမ်းဆည်းပြီးပါပြီ', saved.soGameShopUrl);
      if (supplierSource === 'sogameshop') {
        void loadCompetitor(activeMmkSlug, true, 'sogameshop');
      }
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'URL သိမ်းဆည်း၍မရပါ');
    } finally {
      setSavingSoUrl(false);
    }
  };

  const handleUpdatePackageNumbers = (
    pkgId: string,
    field: 'priceMmk' | 'costMmk',
    value: number
  ) => {
    setDraftPackages((prev) =>
      prev.map((item) =>
        item.id === pkgId
          ? { ...item, [field]: Math.max(0, Math.round(value || 0)) }
          : item
      )
    );
  };

  const handleApplyTierToRow = (pkgId: string, mmkPrice: number) => {
    const suggestedSell = calculateHjnPriceFromMmk(mmkPrice);
    setDraftPackages((prev) =>
      prev.map((item) =>
        item.id === pkgId
          ? { ...item, costMmk: Math.round(mmkPrice), priceMmk: suggestedSell }
          : item
      )
    );
    playNotificationSound();
  };

  const handleAutoSyncWithSource = async (source: SupplierSource) => {
    if (!selectedHjnGame) return;
    if (source === 'sogameshop') setSyncingSo(true);
    else setSyncingMmk(true);
    try {
      const res = await syncGameWithSupplier({
        source,
        gameId: selectedHjnGame.id,
        slug: activeMmkSlug,
        force: true,
      });
      const syncedPkgs: ItemPackage[] = res.override.packages.map((p) => ({
        ...p,
        artType: (p.artType as ItemArtType) || 'diamond-small',
      }));
      setDraftPackages(syncedPkgs);
      await saveCatalogOverrideInFirestore({
        gameId: selectedHjnGame.id,
        title: selectedHjnGame.title,
        bannerSubtitle: selectedHjnGame.bannerSubtitle,
        categoryLabel: selectedHjnGame.categoryLabel,
        category: selectedHjnGame.category,
        imageUrl: selectedHjnGame.imageUrl || res.override.imageUrl,
        mmkSlug: res.slug,
        autoSyncMmk: true,
        packages: syncedPkgs,
      });
      playTopUpSuccessSound();
      const srvLabel =
        res.syncedServers && res.syncedServers.length > 0
          ? ` · Servers: ${res.syncedServers.join(', ')}`
          : '';
      const srvUpdates =
        typeof res.serverUpdatesCount === 'number' && res.serverUpdatesCount > 0
          ? ` (+${res.serverUpdatesCount} server prices)`
          : '';
      onToast(
        'success',
        `${selectedHjnGame.title} · ${source === 'sogameshop' ? 'So Game Shop' : 'MMK GAME SHOP'} Sync ပြီးပါပြီ`,
        `Matched ${res.matchedCount}/${syncedPkgs.length} items · Updated ${res.changes.length} changes${srvUpdates}${srvLabel}`
      );
      setSupplierSource(source);
      void loadCompetitor(res.slug, false, source);
    } catch (err) {
      playErrorSound();
      onToast(
        'error',
        err instanceof Error
          ? err.message
          : `${source === 'sogameshop' ? 'So Game Shop' : 'MMK'} Sync မအောင်မြင်ပါ`
      );
    } finally {
      setSyncingMmk(false);
      setSyncingSo(false);
    }
  };

  const handleSaveQuickPrices = async () => {
    if (!selectedHjnGame) return;
    const invalidPkg = draftPackages.find(
      (pkg) =>
        !pkg.label.trim() ||
        !Number.isFinite(pkg.priceMmk) ||
        pkg.priceMmk < 100 ||
        (pkg.costMmk !== undefined && (!Number.isFinite(pkg.costMmk) || pkg.costMmk < 0))
    );
    if (invalidPkg) {
      playErrorSound();
      onToast(
        'error',
        `Package (${invalidPkg.label || invalidPkg.id}) ၏ အမည်နှင့် ဈေးနှုန်း (အနည်းဆုံး 100 Ks) ကို မှန်ကန်စွာ စစ်ဆေးပါ`
      );
      return;
    }

    setSavingPrices(true);
    try {
      await saveCatalogOverrideInFirestore({
        gameId: selectedHjnGame.id,
        title: selectedHjnGame.title,
        bannerSubtitle: selectedHjnGame.bannerSubtitle,
        categoryLabel: selectedHjnGame.categoryLabel,
        category: selectedHjnGame.category,
        imageUrl: selectedHjnGame.imageUrl,
        mmkSlug: selectedHjnGame.mmkSlug,
        autoSyncMmk: selectedHjnGame.autoSyncMmk,
        packages: draftPackages.map((pkg) => ({
          ...pkg,
          label: pkg.label.trim(),
          priceMmk: Math.round(pkg.priceMmk),
          costMmk:
            pkg.costMmk !== undefined ? Math.max(0, Math.round(pkg.costMmk)) : undefined,
        })),
      });
      playTopUpSuccessSound();
      onToast(
        'success',
        `${selectedHjnGame.title} ဈေးနှုန်းနှင့် Buy Cost သိမ်းဆည်းပြီးပါပြီ`
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'သိမ်းဆည်း၍မရပါ');
    } finally {
      setSavingPrices(false);
    }
  };

  const marginPercent = useMemo(() => {
    const rev = stats?.totalOrdersRevenueMmk ?? 0;
    const profit = stats?.totalNetProfitMmk ?? 0;
    if (rev <= 0) return 0;
    return Math.round((profit / rev) * 1000) / 10;
  }, [stats]);

  const availableSections = useMemo(() => {
    const list: string[] = [];
    for (const pkg of draftPackages) {
      if (pkg.section && !list.includes(pkg.section)) {
        list.push(pkg.section);
      }
    }
    return list;
  }, [draftPackages]);

  const handleApplyAllCurrentTiers = (targetSource: SupplierSource) => {
    let applied = 0;
    setDraftPackages((prev) =>
      prev.map((pkg) => {
        const manualChoice = manualMatchByPkgId[pkg.id];
        let matchedComp: CompetitorPriceItem | null = null;
        if (manualChoice === '__none__') {
          matchedComp = null;
        } else if (manualChoice) {
          matchedComp = competitorItems.find((ci) => ci.title === manualChoice) ?? null;
        } else if (supplierSource === targetSource) {
          matchedComp = findBestCompetitorMatch(pkg, competitorItems);
        }
        const baseCost = matchedComp?.priceMmk ?? pkg.costMmk ?? 0;
        if (baseCost <= 0) return pkg;
        applied += 1;
        return {
          ...pkg,
          costMmk: Math.round(baseCost),
          priceMmk: calculateHjnPriceFromMmk(baseCost),
        };
      })
    );
    if (applied > 0) {
      playTopUpSuccessSound();
      onToast(
        'success',
        `${selectedHjnGame?.title ?? ''} · ${targetSource === 'sogameshop' ? 'So' : 'MMK'} Tiered Prices (${applied} items) တွက်ထည့်ပြီးပါပြီ`,
        'Save Changes နှိပ်ပြီး Database ပေါ် သိမ်းဆည်းနိုင်ပါသည်။'
      );
    } else {
      playNotificationSound();
      onToast(
        'info',
        'Tier တွက်ချက်ရန် Supplier Cost မတွေ့သေးပါ',
        `အရင်ဆုံး Sync with ${targetSource === 'sogameshop' ? 'So Game Shop' : 'MMK'} နှိပ်ပါ သို့မဟုတ် Buy Cost ထည့်ပါ။`
      );
    }
  };

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return draftPackages
      .map((pkg, idx) => {
        const manualChoice = manualMatchByPkgId[pkg.id];
        let matchedComp: CompetitorPriceItem | null = null;
        if (manualChoice === '__none__') {
          matchedComp = null;
        } else if (manualChoice) {
          matchedComp = competitorItems.find((ci) => ci.title === manualChoice) ?? null;
        } else {
          matchedComp = findBestCompetitorMatch(pkg, competitorItems);
        }

        return {
          pkg,
          idx,
          matchedComp,
          manualChoice,
        };
      })
      .filter(({ pkg, matchedComp }) => {
        if (selectedSection !== 'all' && pkg.section !== selectedSection) return false;
        if (!q) return true;
        return (
          pkg.label.toLowerCase().includes(q) ||
          pkg.section.toLowerCase().includes(q) ||
          (matchedComp?.title.toLowerCase().includes(q) ?? false)
        );
      });
  }, [draftPackages, manualMatchByPkgId, competitorItems, searchQuery, selectedSection]);

  const unmatchedCompetitorItems = useMemo(() => {
    const usedTitles = new Set(
      rows.map((r) => r.matchedComp?.title).filter((t): t is string => Boolean(t))
    );
    return competitorItems.filter((ci) => !usedTitles.has(ci.title));
  }, [competitorItems, rows]);

  return (
    <div className="space-y-4">
      {/* Real-Time Profit Analytics KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl apple-glass-surface border border-white/[0.12]">
          <div className="text-[11px] font-medium text-[#94A3B8]">Sold Orders (Active)</div>
          <div className="font-mono text-xl font-extrabold text-[#F8FAFC] mt-1 tabular-nums">
            {stats?.totalOrdersCount ?? 0}
          </div>
        </div>
        <div className="p-4 rounded-2xl apple-glass-surface border border-white/[0.12]">
          <div className="text-[11px] font-medium text-[#94A3B8]">Total Sales Revenue</div>
          <div className="font-price text-lg sm:text-xl font-extrabold text-[#FACC15] mt-1 truncate">
            {(stats?.totalOrdersRevenueMmk ?? 0).toLocaleString()} Ks
          </div>
        </div>
        <div className="p-4 rounded-2xl apple-glass-surface border border-white/[0.12]">
          <div className="text-[11px] font-medium text-[#94A3B8]">Total Supplier Cost</div>
          <div className="font-price text-lg sm:text-xl font-extrabold text-amber-300 mt-1 truncate">
            {(stats?.totalOrdersCostMmk ?? 0).toLocaleString()} Ks
          </div>
        </div>
        <div className="p-4 rounded-2xl apple-glass-surface border border-emerald-400/35">
          <div className="text-[11px] font-medium text-emerald-300 flex items-center justify-between">
            <span>Net Profit</span>
            <span className="font-mono text-[10px]">{marginPercent}%</span>
          </div>
          <div className="font-price text-lg sm:text-xl font-extrabold text-emerald-400 mt-1 truncate">
            {(stats?.totalNetProfitMmk ?? 0).toLocaleString()} Ks
          </div>
        </div>
      </div>

      {/* Unified Per-Product Bar Panel: SUPPLIER COST - HJN GAME SHOP PRICE - PROFIT */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#FACC15] flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4" />
                <span>SUPPLIER COST · HJN PRICE · PROFIT</span>
              </h3>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">
                Game Item Product တစ်ခုချင်းစီအတွက် အရင်းဈေး၊ HJN ရောင်းဈေး နှင့် အမြတ်ကို တစ်တန်းတည်း စီမံနိုင်သည်
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={loadingComp || syncingMmk || syncingSo}
                onClick={() => void loadCompetitor(activeMmkSlug, true, supplierSource)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-[#FACC15] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingComp ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                disabled={syncingMmk || syncingSo || savingPrices}
                onClick={() => void handleAutoSyncWithSource('mmk')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-extrabold text-sky-200 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {syncingMmk ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{syncingMmk ? 'Syncing MMK...' : 'Sync with MMK'}</span>
              </button>

              <button
                type="button"
                disabled={syncingSo || syncingMmk || savingPrices}
                onClick={() => void handleAutoSyncWithSource('sogameshop')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-extrabold text-emerald-200 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {syncingSo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
                <span>{syncingSo ? 'Syncing So...' : 'Sync with So Game Shop'}</span>
              </button>

              <button
                type="button"
                disabled={savingPrices || syncingMmk || syncingSo}
                onClick={() => void handleSaveQuickPrices()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {savingPrices ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Save Changes</span>
              </button>
            </div>
          </div>

          {/* Dual Supplier Reference Switcher + Editable So Game Shop URL & View Site */}
          <div className="p-3 rounded-2xl bg-black/35 border border-white/[0.08] space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/45 border border-white/[0.1] self-start">
                <button
                  type="button"
                  onClick={() => setSupplierSource('mmk')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                    supplierSource === 'mmk'
                      ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  MMK GAME SHOP
                </button>
                <button
                  type="button"
                  onClick={() => setSupplierSource('sogameshop')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                    supplierSource === 'sogameshop'
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  So Game Shop
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowSitePreview((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-glass-panel border border-emerald-400/35 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/10 cursor-pointer"
                >
                  {showSitePreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showSitePreview ? 'Hide Site' : 'View Site'}</span>
                </button>
                <a
                  href={supplierSource === 'sogameshop' ? soSupplierUrl : competitorSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-[11px] font-semibold text-[#E2E8F0]"
                >
                  <span>Open New Tab</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {supplierSource === 'sogameshop' && (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={soUrlDraft}
                  onChange={(e) => setSoUrlDraft(e.target.value)}
                  placeholder="https://so.miniapp.zone"
                  aria-label="So Game Shop URL"
                  className="flex-1 px-3 py-2 rounded-xl bg-black/50 border border-white/[0.14] focus:border-emerald-400 text-xs font-mono text-[#F8FAFC] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={savingSoUrl}
                  onClick={() => void handleSaveSoUrl()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-bold text-emerald-200 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {savingSoUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Save URL</span>
                </button>
              </div>
            )}

            {showSitePreview && (() => {
              const previewUrl =
                supplierSource === 'sogameshop' ? soSupplierUrl : competitorSourceUrl;
              return (
                <div className="rounded-2xl overflow-hidden border border-white/[0.14] bg-black/60 space-y-2">
                  <div className="px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-[#CBD5E1] border-b border-white/[0.08]">
                    <span className="truncate font-mono">{previewUrl}</span>
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-300 font-semibold hover:underline shrink-0"
                    >
                      <span>Open New Tab</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <iframe
                    key={previewUrl}
                    src={previewUrl}
                    title={supplierSource === 'sogameshop' ? 'So Game Shop Preview' : 'MMK Game Shop Preview'}
                    sandbox="allow-scripts allow-same-origin allow-forms"
                    referrerPolicy="no-referrer"
                    className="w-full h-[420px] bg-white"
                  />
                </div>
              );
            })()}
          </div>

          {/* Game Switcher Pills + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {FEATURED_COMPETITOR_GAMES.filter((c) =>
                gamesCatalog.some((g) => g.id === c.gameId)
              ).map((item) => (
                <button
                  key={item.gameId}
                  type="button"
                  onClick={() => setHjnGameId(item.gameId)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                    hjnGameId === item.gameId
                      ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                      : 'bg-white/[0.04] text-[#CBD5E1] border-white/[0.1] hover:border-[#FACC15]/50'
                  }`}
                >
                  {item.label}
                </button>
              ))}

              <select
                value={hjnGameId}
                onChange={(e) => setHjnGameId(e.target.value)}
                aria-label="Select Game"
                className="px-3 py-1.5 rounded-xl bg-[#0D0F15] border border-white/[0.14] text-[11px] font-semibold text-[#F8FAFC] focus:outline-none shrink-0"
              >
                {gamesCatalog.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title} ({g.packages.length})
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full sm:w-56 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Product ရှာရန်..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
              />
            </div>
          </div>

          {/* Section Filter Tabs inside Selected Game (e.g. UC, WOW Coin, Pass) */}
          {availableSections.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedSection('all')}
                className={`px-3 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  selectedSection === 'all'
                    ? 'bg-white/15 text-[#F8FAFC] border-white/25'
                    : 'bg-white/[0.03] text-[#94A3B8] border-white/[0.08] hover:text-white'
                }`}
              >
                All ({draftPackages.length})
              </button>
              {availableSections.map((sec) => {
                const count = draftPackages.filter((p) => p.section === sec).length;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setSelectedSection(sec)}
                    className={`px-3 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                      selectedSection === sec
                        ? 'bg-yellow-400/20 text-[#FACC15] border-yellow-400/40'
                        : 'bg-white/[0.03] text-[#94A3B8] border-white/[0.08] hover:text-white'
                    }`}
                  >
                    {sec} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {/* Dual Tiered Auto-Pricing Schedules: MMK & So Game Shop */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTierPanelMode((m) => (m === 'mmk' ? 'none' : 'mmk'))}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-all ${
                  tierPanelMode === 'mmk'
                    ? 'bg-sky-500/18 border-sky-400/45 text-sky-200'
                    : 'bg-black/25 border-white/[0.1] text-[#FACC15] hover:border-sky-400/35'
                }`}
              >
                <span className="truncate">MMK Tiered Auto-Pricing Schedule (+250 – +25,000 Ks)</span>
                {tierPanelMode === 'mmk' ? (
                  <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setTierPanelMode((m) => (m === 'so' ? 'none' : 'so'))}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-all ${
                  tierPanelMode === 'so'
                    ? 'bg-emerald-500/18 border-emerald-400/45 text-emerald-200'
                    : 'bg-black/25 border-white/[0.1] text-emerald-300 hover:border-emerald-400/35'
                }`}
              >
                <span className="truncate">So Tiered Auto-Pricing Schedule (+250 – +25,000 Ks)</span>
                {tierPanelMode === 'so' ? (
                  <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
            </div>

            {tierPanelMode !== 'none' && (
              <div className="rounded-2xl apple-glass-panel border border-white/[0.14] p-3.5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div
                      className={`text-xs font-extrabold ${
                        tierPanelMode === 'so' ? 'text-emerald-300' : 'text-sky-300'
                      }`}
                    >
                      {tierPanelMode === 'so'
                        ? 'So Tiered Auto-Pricing Schedule'
                        : 'MMK Tiered Auto-Pricing Schedule'}{' '}
                      · {selectedHjnGame?.title}
                    </div>
                    <p className="text-[10.5px] text-[#94A3B8]">
                      Game ခလုတ်နှိပ်ပြီး သက်ဆိုင်ရာ Package ဈေးနှုန်းများကို တစ်မျိုးချင်း သီးသန့်ကြည့်ရှု/Sync လုပ်နိုင်ပါသည်။
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        handleApplyAllCurrentTiers(tierPanelMode === 'so' ? 'sogameshop' : 'mmk')
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer border transition-colors ${
                        tierPanelMode === 'so'
                          ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/45 text-emerald-200'
                          : 'bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/45 text-sky-200'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {tierPanelMode === 'so'
                          ? 'Sync So Tiered Prices'
                          : 'Sync MMK Tiered Prices'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={syncingMmk || syncingSo || savingPrices}
                      onClick={() =>
                        void handleAutoSyncWithSource(tierPanelMode === 'so' ? 'sogameshop' : 'mmk')
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-glass-yellow text-[11px] font-extrabold text-[#06070A] cursor-pointer disabled:opacity-50"
                    >
                      {(tierPanelMode === 'so' ? syncingSo : syncingMmk) ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {tierPanelMode === 'so' ? 'Live Sync So' : 'Live Sync MMK'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Game-by-Game Switcher Tabs inside Tiered Schedule (no long scroll) */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {FEATURED_COMPETITOR_GAMES.filter((c) =>
                    gamesCatalog.some((g) => g.id === c.gameId)
                  ).map((item) => (
                    <button
                      key={`tier-${item.gameId}`}
                      type="button"
                      onClick={() => setHjnGameId(item.gameId)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                        hjnGameId === item.gameId
                          ? tierPanelMode === 'so'
                            ? 'bg-emerald-400 text-[#050609] border-emerald-300'
                            : 'bg-sky-400 text-[#050609] border-sky-300'
                          : 'bg-white/[0.04] text-[#CBD5E1] border-white/[0.1] hover:border-white/30'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Selected Game Only Tiered Price Table */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto pr-0.5">
                  {draftPackages.map((pkg) => {
                    const cost = pkg.costMmk ?? 0;
                    const tierPrice = cost > 0 ? calculateHjnPriceFromMmk(cost) : pkg.priceMmk;
                    return (
                      <div
                        key={`tier-row-${pkg.id}`}
                        className="px-2.5 py-2 rounded-xl bg-black/30 border border-white/[0.08] flex items-center justify-between gap-2 text-[10.5px]"
                      >
                        <div className="min-w-0">
                          <div className="text-[#F8FAFC] font-semibold truncate">{pkg.label}</div>
                          <div className="font-mono text-[9.5px] text-[#94A3B8] truncate">
                            {cost > 0 ? `Cost ${cost.toLocaleString()} Ks` : 'No cost yet'}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className={`font-price font-extrabold ${
                              tierPanelMode === 'so' ? 'text-emerald-300' : 'text-sky-300'
                            }`}
                          >
                            {tierPrice.toLocaleString()} Ks
                          </div>
                          {cost > 0 && (
                            <div className="font-mono text-[9.5px] text-[#FACC15]">
                              +{(tierPrice - cost).toLocaleString()}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Compact Markup Tier Legend */}
                <div className="pt-2 border-t border-white/[0.08] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1 text-[9.5px] font-mono text-[#94A3B8]">
                  {MMK_MARKUP_TIERS.map((tier) => (
                    <div
                      key={tier.label}
                      className="px-2 py-1 rounded-lg bg-white/[0.03] border border-white/[0.06] truncate"
                    >
                      {tier.label}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {compError && (
            <div className="p-2.5 rounded-xl bg-red-500/12 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{compError}</span>
            </div>
          )}
        </div>

        {/* Column Header Strip (Desktop) */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-3 px-4 py-2.5 bg-black/35 border-b border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
          <div className="col-span-3">Game Item Product</div>
          <div className="col-span-3 text-sky-300">SUPPLIER COST</div>
          <div className="col-span-4 text-[#FACC15]">HJN GAME SHOP PRICE (Sell / Cost)</div>
          <div className="col-span-2 text-right text-emerald-400">PROFIT</div>
        </div>

        {/* Sequential Per-Product Bars */}
        <div className="p-3 sm:p-4 space-y-2.5">
          {rows.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#94A3B8]">
              ကိုက်ညီသော Game Item မတွေ့ရှိပါ
            </div>
          ) : (
            rows.map(({ pkg, matchedComp, manualChoice }) => {
              const cost = pkg.costMmk ?? 0;
              const profit = pkg.priceMmk - cost;
              const pct = cost > 0 ? Math.round((profit / cost) * 1000) / 10 : null;
              const mmkDiff = matchedComp ? pkg.priceMmk - matchedComp.priceMmk : null;

              return (
                <div
                  key={pkg.id}
                  className="rounded-2xl bg-black/35 border border-white/[0.1] hover:border-yellow-400/35 p-3 sm:p-3.5 transition-colors"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                    {/* 1. Product Name & Section */}
                    <div className="lg:col-span-3 min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8] truncate">
                        {pkg.section}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-[#F8FAFC] truncate mt-0.5">
                        {pkg.label}
                      </div>
                    </div>

                    {/* 2. SUPPLIER REFERENCE PRICE */}
                    <div className="lg:col-span-3 p-2.5 rounded-xl bg-sky-500/[0.07] border border-sky-400/20 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold tracking-wide text-sky-300 uppercase">
                          SUPPLIER COST
                        </span>
                        {loadingComp ? (
                          <Loader2 className="w-3 h-3 animate-spin text-sky-300" />
                        ) : matchedComp ? (
                          <span className="font-price text-sm font-extrabold text-sky-200">
                            {matchedComp.priceMmk.toLocaleString()} Ks
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-[#64748B]">—</span>
                        )}
                      </div>

                      {matchedComp && (
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-mono text-emerald-300 truncate">
                            Tier: {calculateHjnPriceFromMmk(matchedComp.priceMmk).toLocaleString()} Ks
                          </span>
                          <button
                            type="button"
                            onClick={() => handleApplyTierToRow(pkg.id, matchedComp.priceMmk)}
                            className="px-2 py-0.5 rounded-md bg-sky-400/20 hover:bg-sky-400/35 border border-sky-400/35 text-sky-200 font-bold cursor-pointer shrink-0"
                          >
                            Apply Tier
                          </button>
                        </div>
                      )}

                      {competitorItems.length > 0 && (
                        <select
                          value={
                            manualChoice !== undefined
                              ? manualChoice
                              : matchedComp?.title ?? '__none__'
                          }
                          onChange={(e) =>
                            setManualMatchByPkgId((prev) => ({
                              ...prev,
                              [pkg.id]: e.target.value,
                            }))
                          }
                          aria-label={`Match supplier item for ${pkg.label}`}
                          className="w-full px-2 py-1 rounded-lg bg-black/55 border border-white/[0.1] text-[10px] text-[#CBD5E1] focus:border-sky-400 focus:outline-none truncate"
                        >
                          <option value="__none__">— မချိတ်ဆက်ပါ —</option>
                          {competitorItems.map((ci, idx) => (
                            <option key={`${ci.title}-${idx}`} value={ci.title}>
                              {ci.title} ({ci.priceMmk.toLocaleString()} Ks)
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* 3. HJN GAME SHOP PRICE (Sell Price + Buy Cost) */}
                    <div className="lg:col-span-4 p-2.5 rounded-xl bg-yellow-400/[0.06] border border-yellow-400/25 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold tracking-wide text-[#FACC15] uppercase">
                          HJN GAME SHOP PRICE
                        </span>
                        {mmkDiff !== null && (
                          <span
                            className={`font-price text-[10px] font-bold ${
                              mmkDiff <= 0 ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {mmkDiff === 0
                              ? `${supplierSource === 'sogameshop' ? 'So' : 'MMK'} နှင့် ဈေးတူ`
                              : mmkDiff < 0
                              ? `${supplierSource === 'sogameshop' ? 'So' : 'MMK'} ထက် ${Math.abs(mmkDiff).toLocaleString()} Ks သက်သာ`
                              : `${supplierSource === 'sogameshop' ? 'So' : 'MMK'} ထက် +${mmkDiff.toLocaleString()} Ks`}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[9px] text-[#94A3B8] mb-0.5">
                            HJN Sell (Ks)
                          </label>
                          <input
                            type="number"
                            min={100}
                            value={pkg.priceMmk}
                            onChange={(e) =>
                              handleUpdatePackageNumbers(
                                pkg.id,
                                'priceMmk',
                                Number(e.target.value)
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black/55 border border-yellow-400/35 focus:border-[#FACC15] text-xs font-price font-bold text-[#FACC15] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] text-[#94A3B8] mb-0.5">
                            Buy Cost (Ks)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={pkg.costMmk ?? 0}
                            onChange={(e) =>
                              handleUpdatePackageNumbers(
                                pkg.id,
                                'costMmk',
                                Number(e.target.value)
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black/55 border border-white/[0.15] focus:border-emerald-400 text-xs font-price font-bold text-emerald-300 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* 4. PROFIT */}
                    <div
                      className={`lg:col-span-2 p-2.5 rounded-xl border flex lg:flex-col items-center lg:items-end justify-between gap-1 ${
                        cost <= 0
                          ? 'bg-white/[0.03] border-white/[0.08]'
                          : profit > 0
                          ? 'bg-emerald-500/[0.08] border-emerald-400/30'
                          : profit < 0
                          ? 'bg-red-500/[0.08] border-red-400/30'
                          : 'bg-white/[0.03] border-white/[0.1]'
                      }`}
                    >
                      <span className="text-[10px] font-bold tracking-wide text-[#94A3B8] uppercase">
                        PROFIT
                      </span>
                      {cost > 0 ? (
                        <div className="text-right">
                          <div
                            className={`font-price text-sm font-extrabold ${
                              profit > 0
                                ? 'text-emerald-400'
                                : profit < 0
                                ? 'text-red-400'
                                : 'text-[#CBD5E1]'
                            }`}
                          >
                            {profit >= 0 ? '+' : ''}
                            {profit.toLocaleString()} Ks
                          </div>
                          {pct !== null && (
                            <div className="font-mono text-[10px] text-[#CBD5E1]">
                              Margin {pct}%
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] font-medium text-[#94A3B8]">
                          Buy Cost ထည့်ပါ
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Optional Drawer for any extra partner store items not in HJN catalog */}
        {unmatchedCompetitorItems.length > 0 && (
          <div className="border-t border-white/[0.08] px-4 py-3 bg-black/25">
            <button
              type="button"
              onClick={() => setShowUnmatched((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#94A3B8] hover:text-[#FACC15] cursor-pointer"
            >
              <span>
                Reference Store တွင်သာ ရှိသေးသော အခြား Item များ ({unmatchedCompetitorItems.length})
              </span>
              {showUnmatched ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showUnmatched && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {unmatchedCompetitorItems.map((ci, i) => (
                  <div
                    key={`${ci.title}-${i}`}
                    className="px-3 py-2 rounded-xl bg-black/40 border border-white/[0.08] flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#CBD5E1] truncate">{ci.title}</span>
                    <span className="font-price font-bold text-sky-300 shrink-0">
                      {ci.priceMmk.toLocaleString()} Ks
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
