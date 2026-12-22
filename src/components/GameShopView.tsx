import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Home,
  Search,
  Zap,
  Bookmark,
  X,
  Check,
  CheckCircle2,
  AlertCircle,
  Copy,
  LifeBuoy,
  Server,
  UserCheck,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  ArrowUpDown,
  Calculator,
  Tag,
  Crown,
} from 'lucide-react';
import {
  FlashSaleRecord,
  GameProduct,
  ItemPackage,
  OrderRecord,
  SavedGameId,
  UserAccount,
  VoucherRecord,
} from '../types/shop';
import { GameArtwork } from './GameArtwork';
import { SocialAppArtwork } from './SocialAppArtwork';
import { ItemArt } from './ItemArt';
import { lookupPlayerProfileAsync, PlayerLookupResult } from '../utils/playerLookup';
import { playErrorSound } from '../utils/soundEffects';
import { ToastVariant } from './DynamicToast';
import {
  fetchPurchasePinStatus,
  setPurchasePin,
  validatePromoCodeWithServer,
  verifyPurchasePin,
} from '../services/authResetService';
import { fetchPromoCodeForCheckout } from '../services/firestoreShopService';
import { PinPad } from './PinPad';

export interface ReorderPrefillContext {
  packageId?: string;
  packageLabel?: string;
  playerId?: string;
  zoneId?: string;
  serverRegion?: string;
  playerName?: string;
  nonce: number;
}

interface GameShopViewProps {
  game: GameProduct;
  account: UserAccount | null;
  walletBalance: number;
  savedGameIds: SavedGameId[];
  prefillContext?: ReorderPrefillContext | null;
  activeFlashSales?: FlashSaleRecord[];
  vouchers?: VoucherRecord[];
  vipPointsMultiplier?: number;
  onBack: () => void;
  onSaveGameId: (
    gameId: string,
    playerId: string,
    zoneId?: string,
    playerName?: string
  ) => void;
  onCompletePurchase: (
    game: GameProduct,
    pkg: ItemPackage,
    quantity: number,
    playerId: string,
    zoneId?: string,
    serverRegion?: string,
    playerName?: string,
    promo?: {
      promoCode?: string;
      voucherId?: string;
      voucherCode?: string;
      expectedDiscountMmk?: number;
      flashSaleId?: string;
      expectedFlashSalePriceMmk?: number;
      vipPointsMultiplier?: number;
    }
  ) => Promise<OrderRecord | null> | OrderRecord | null;
  onNeedRegister: () => void;
  onNeedTopUp: (shortfallMmk: number) => void;
  onReportOrderIssue: (orderId: string) => void;
  onOpenIdChecker?: () => void;
  onToast?: (variant: ToastVariant, title: string, description?: string) => void;
}

function getEffectivePrice(pkg: ItemPackage, serverName: string): number {
  if (pkg.serverPrices && typeof pkg.serverPrices[serverName] === 'number') {
    return pkg.serverPrices[serverName];
  }
  return pkg.priceMmk;
}

export const GameShopView: React.FC<GameShopViewProps> = ({
  game,
  account,
  walletBalance,
  savedGameIds,
  prefillContext,
  activeFlashSales = [],
  vouchers = [],
  vipPointsMultiplier = 1,
  onBack,
  onSaveGameId,
  onCompletePurchase,
  onNeedRegister,
  onNeedTopUp,
  onReportOrderIssue,
  onOpenIdChecker,
  onToast,
}) => {
  const isSocial = game.kind === 'social' || game.id.startsWith('social-');
  const minInputLength = isSocial ? 3 : 4;
  const [selectedServer, setSelectedServer] = useState<string>(
    game.serverOptions?.[0]?.name ?? 'Global'
  );
  const [activeSection, setActiveSection] = useState<string>('ALL');
  const [priceSort, setPriceSort] = useState<'default' | 'asc' | 'desc'>('default');
  const [itemSearch, setItemSearch] = useState('');
  const [showItemSearch, setShowItemSearch] = useState(false);
  const [selectedPkg, setSelectedPkg] = useState<ItemPackage | null>(null);

  // Quick Pre-Check ID state + live MLBB Double Diamond / Weekly Pass status
  const [playerId, setPlayerId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [verifiedPlayerName, setVerifiedPlayerName] = useState<string | null>(null);
  const [lookupDetails, setLookupDetails] = useState<PlayerLookupResult | null>(null);
  const [isCheckingId, setIsCheckingId] = useState(false);
  const [idCheckError, setIdCheckError] = useState('');
  const [showQuickIdChecker, setShowQuickIdChecker] = useState(false);

  // 6-Digit Transaction Purchase PIN Modal state
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinMode, setPinMode] = useState<'loading' | 'verify' | 'create' | 'confirm'>('loading');
  const [pinInput, setPinInput] = useState('');
  const [pinDraft, setPinDraft] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinShakeKey, setPinShakeKey] = useState(0);
  const [pinVerifying, setPinVerifying] = useState(false);
  const [pendingFinalPlayerName, setPendingFinalPlayerName] = useState<string | undefined>(undefined);

  // Purchase Modal state
  const [quantity, setQuantity] = useState<number>(1);
  const [confirmedCorrect, setConfirmedCorrect] = useState(false);
  const [showSavedPicker, setShowSavedPicker] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [completedOrder, setCompletedOrder] = useState<OrderRecord | null>(null);
  const [copiedOrder, setCopiedOrder] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Promo Code state
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountType: 'fixed_mmk' | 'percent';
    discountValue: number;
    minOrderMmk: number;
  } | null>(null);
  const [promoError, setPromoError] = useState('');
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [selectedVoucherId, setSelectedVoucherId] = useState<string>('');

  const lookupSeqRef = useRef(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const gameFlashSales = useMemo(
    () => activeFlashSales.filter((s) => s.gameId === game.id),
    [activeFlashSales, game.id]
  );

  useEffect(() => {
    if (gameFlashSales.length === 0) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [gameFlashSales.length]);

  const liveFlashByPkgId = useMemo(() => {
    const map = new Map<string, FlashSaleRecord>();
    for (const s of gameFlashSales) {
      if (!s.active || s.claimedCount >= s.totalStock) continue;
      const startMs = new Date(s.startsAt).getTime();
      const endMs = new Date(s.endsAt).getTime();
      if (Number.isFinite(startMs) && startMs > nowMs) continue;
      if (Number.isFinite(endMs) && endMs <= nowMs) continue;
      if (!map.has(s.packageId)) {
        map.set(s.packageId, s);
      }
    }
    return map;
  }, [gameFlashSales, nowMs]);

  const gameSavedIds = useMemo(
    () => savedGameIds.filter((s) => s.gameId === game.id),
    [savedGameIds, game.id]
  );

  const sections = useMemo(() => {
    const list: string[] = [];
    for (const pkg of game.packages) {
      if (!list.includes(pkg.section)) list.push(pkg.section);
    }
    return list;
  }, [game.packages]);

  useEffect(() => {
    setSelectedServer(
      prefillContext?.serverRegion ?? game.serverOptions?.[0]?.name ?? 'Global'
    );
    setActiveSection('ALL');
    setPriceSort('default');
    setItemSearch('');
    setShowItemSearch(false);
    setCompletedOrder(null);
    setLookupDetails(null);

    if (prefillContext?.playerId) {
      setPlayerId(prefillContext.playerId);
      setZoneId(prefillContext.zoneId ?? '');
      setVerifiedPlayerName(prefillContext.playerName ?? null);
    } else {
      const latestSaved = gameSavedIds[0];
      if (latestSaved) {
        setPlayerId(latestSaved.playerId);
        setZoneId(latestSaved.zoneId ?? '');
        setVerifiedPlayerName(latestSaved.playerName ?? null);
      } else {
        setPlayerId('');
        setZoneId(game.zonePlaceholder === 'Asia' ? 'Asia' : '');
        setVerifiedPlayerName(null);
      }
    }

    if (prefillContext?.packageId || prefillContext?.packageLabel) {
      const matchedPkg =
        (prefillContext.packageId
          ? game.packages.find((p) => p.id === prefillContext.packageId)
          : undefined) ??
        (prefillContext.packageLabel
          ? game.packages.find((p) => p.label === prefillContext.packageLabel)
          : undefined) ??
        null;
      setSelectedPkg(matchedPkg);
      setQuantity(1);
      setConfirmedCorrect(false);
    } else {
      setSelectedPkg(null);
    }

    setIdCheckError('');
    setSavedNotice('');
  }, [game, prefillContext]);

  // Automatic debounced live Player ID & MLBB bonus eligibility lookup
  useEffect(() => {
    const cleanId = playerId.trim();
    const cleanZone = zoneId.trim();

    if (isSocial || cleanId.length < 5 || (game.requiresZoneId && cleanZone.length < 2)) {
      setVerifiedPlayerName(null);
      setLookupDetails(null);
      setIsCheckingId(false);
      return;
    }

    let cancelled = false;
    const seq = ++lookupSeqRef.current;
    setIsCheckingId(true);
    setIdCheckError('');

    const timer = window.setTimeout(() => {
      void lookupPlayerProfileAsync(
        game.id,
        cleanId,
        cleanZone,
        game.requiresZoneId,
        selectedServer,
        gameSavedIds
      ).then((res) => {
        if (cancelled || seq !== lookupSeqRef.current) return;
        setIsCheckingId(false);
        setLookupDetails(res);
        if (res.found) {
          setVerifiedPlayerName(res.playerName ?? null);
          setIdCheckError('');
        } else {
          setVerifiedPlayerName(null);
          if (res.error) setIdCheckError(res.error);
        }
      });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [playerId, zoneId, selectedServer, game.id, game.requiresZoneId, gameSavedIds, isSocial]);

  const handleManualCheckId = async () => {
    setIdCheckError('');
    setErrorMsg('');
    const seq = ++lookupSeqRef.current;
    setIsCheckingId(true);
    const res = await lookupPlayerProfileAsync(
      game.id,
      playerId,
      zoneId,
      game.requiresZoneId,
      selectedServer,
      gameSavedIds
    );
    if (seq !== lookupSeqRef.current) return;
    setIsCheckingId(false);
    setLookupDetails(res);
    if (!res.found) {
      playErrorSound();
      setVerifiedPlayerName(null);
      setIdCheckError(res.error ?? 'Player ID ရှာမတွေ့ပါ။');
      return;
    }
    setVerifiedPlayerName(res.playerName ?? null);
    setIdCheckError('');
  };

  const openItemModal = (pkg: ItemPackage) => {
    setSelectedPkg(pkg);
    setQuantity(1);
    setConfirmedCorrect(false);
    setShowSavedPicker(false);
    setErrorMsg('');
    setIdCheckError('');
    setSavedNotice('');
    setCompletedOrder(null);
    setPromoInput('');
    setAppliedPromo(null);
    setPromoError('');
    if (!playerId && gameSavedIds[0]) {
      setPlayerId(gameSavedIds[0].playerId);
      setZoneId(gameSavedIds[0].zoneId ?? '');
      setVerifiedPlayerName(gameSavedIds[0].playerName ?? null);
    }
  };

  const selectedFlashSale = selectedPkg ? liveFlashByPkgId.get(selectedPkg.id) : undefined;
  const standardUnitPrice = selectedPkg ? getEffectivePrice(selectedPkg, selectedServer) : 0;
  const activeUnitPrice = selectedFlashSale ? selectedFlashSale.salePriceMmk : standardUnitPrice;
  const maxAllowedQty = selectedFlashSale
    ? Math.max(1, Math.min(20, selectedFlashSale.totalStock - selectedFlashSale.claimedCount))
    : 20;
  const effectiveQty = Math.min(maxAllowedQty, Math.max(1, quantity));
  const subtotalCost = activeUnitPrice * effectiveQty;
  const activeVouchers = useMemo(
    () =>
      vouchers.filter(
        (v) => v.status === 'Active' && new Date(v.expiresAt).getTime() > nowMs
      ),
    [vouchers, nowMs]
  );
  const selectedVoucher = useMemo(
    () => activeVouchers.find((v) => v.id === selectedVoucherId) ?? null,
    [activeVouchers, selectedVoucherId]
  );
  const promoEligibilityError =
    appliedPromo && subtotalCost < appliedPromo.minOrderMmk
      ? `အနည်းဆုံး ${appliedPromo.minOrderMmk.toLocaleString()} Ks ဖိုးဝယ်ယူမှသာ ${appliedPromo.code} ကို သုံးနိုင်ပါမည်။`
      : '';
  const voucherEligibilityError =
    selectedVoucher && subtotalCost < selectedVoucher.minOrderMmk
      ? `အနည်းဆုံး ${selectedVoucher.minOrderMmk.toLocaleString()} Ks ဖိုးဝယ်ယူမှသာ ${selectedVoucher.code} ကို သုံးနိုင်ပါမည်။`
      : '';
  const promoDiscountMmk = useMemo(() => {
    if (!appliedPromo || subtotalCost < appliedPromo.minOrderMmk) return 0;
    if (appliedPromo.discountType === 'percent') {
      return Math.min(
        subtotalCost,
        Math.floor((subtotalCost * Math.min(95, Math.max(1, appliedPromo.discountValue))) / 100)
      );
    }
    return Math.min(subtotalCost, Math.max(0, appliedPromo.discountValue));
  }, [appliedPromo, subtotalCost]);
  const voucherDiscountMmk = useMemo(() => {
    if (appliedPromo || !selectedVoucher || subtotalCost < selectedVoucher.minOrderMmk) return 0;
    return Math.min(subtotalCost, Math.max(0, selectedVoucher.discountMmk));
  }, [appliedPromo, selectedVoucher, subtotalCost]);
  const totalDiscountMmk = promoDiscountMmk > 0 ? promoDiscountMmk : voucherDiscountMmk;
  const totalCost = Math.max(0, subtotalCost - totalDiscountMmk);
  const insufficientBalance = totalCost > walletBalance;
  const shortfall = Math.max(0, totalCost - walletBalance);

  const handleApplyPromo = async () => {
    const clean = promoInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    if (clean.length < 3 || isValidatingPromo) {
      setPromoError('Promo Code ကို မှန်ကန်စွာ ထည့်သွင်းပါ။');
      return;
    }
    setPromoError('');
    setIsValidatingPromo(true);
    try {
      const serverRes = await validatePromoCodeWithServer({
        code: clean,
        subtotalMmk: subtotalCost,
      });
      setAppliedPromo({
        code: serverRes.code,
        discountType: serverRes.discountType,
        discountValue: serverRes.discountValue,
        minOrderMmk: serverRes.minOrderMmk,
      });
      setPromoInput(serverRes.code);
      onToast?.(
        'success',
        `Promo ${serverRes.code} အသုံးပြုပြီးပါပြီ`,
        `-${serverRes.discountMmk.toLocaleString()} Ks လျှော့ဈေးရရှိပါသည်`
      );
    } catch (serverErr) {
      // Fallback to direct Firestore promo check in case server was restarted cold before admin opened panel
      const fsPromo = await fetchPromoCodeForCheckout(clean);
      if (fsPromo) {
        if (!fsPromo.active) {
          playErrorSound();
          setAppliedPromo(null);
          setPromoError('ဤ Promo Code ကို ယာယီပိတ်ထားပါသည်။');
        } else if (fsPromo.usedCount >= fsPromo.maxUses) {
          playErrorSound();
          setAppliedPromo(null);
          setPromoError('ဤ Promo Code အသုံးပြုခွင့် အရေအတွက် ပြည့်သွားပါပြီ။');
        } else if (fsPromo.expiresAt && new Date(fsPromo.expiresAt).getTime() < Date.now()) {
          playErrorSound();
          setAppliedPromo(null);
          setPromoError('ဤ Promo Code သက်တမ်းကုန်ဆုံးသွားပါပြီ။');
        } else if (subtotalCost < fsPromo.minOrderMmk) {
          playErrorSound();
          setAppliedPromo(null);
          setPromoError(
            `အနည်းဆုံး ${fsPromo.minOrderMmk.toLocaleString()} Ks ဖိုးဝယ်ယူမှသာ Promo Code သုံးနိုင်ပါမည်။`
          );
        } else {
          setAppliedPromo({
            code: fsPromo.code,
            discountType: fsPromo.discountType,
            discountValue: fsPromo.discountValue,
            minOrderMmk: fsPromo.minOrderMmk,
          });
          setPromoInput(fsPromo.code);
          const estDiscount =
            fsPromo.discountType === 'percent'
              ? Math.min(subtotalCost, Math.floor((subtotalCost * fsPromo.discountValue) / 100))
              : Math.min(subtotalCost, fsPromo.discountValue);
          onToast?.(
            'success',
            `Promo ${fsPromo.code} အသုံးပြုပြီးပါပြီ`,
            `-${estDiscount.toLocaleString()} Ks လျှော့ဈေးရရှိပါသည်`
          );
          setIsValidatingPromo(false);
          return;
        }
      } else {
        playErrorSound();
        setAppliedPromo(null);
        setPromoError(
          serverErr instanceof Error ? serverErr.message : 'Promo Code မှန်ကန်မှု မရှိပါ။'
        );
      }
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handleSaveCurrentId = async () => {
    if (playerId.trim().length < minInputLength) {
      playErrorSound();
      setErrorMsg(`Save လုပ်ရန် ${game.idLabel} ကို အရင်ထည့်သွင်းပါ။`);
      return;
    }
    let resolved = verifiedPlayerName ?? undefined;
    if (!resolved) {
      const res = await lookupPlayerProfileAsync(
        game.id,
        playerId,
        zoneId,
        game.requiresZoneId,
        selectedServer,
        gameSavedIds
      );
      resolved = res.playerName;
      setLookupDetails(res);
    }

    onSaveGameId(
      game.id,
      playerId.trim(),
      game.requiresZoneId ? zoneId.trim() : undefined,
      resolved
    );
    if (resolved) setVerifiedPlayerName(resolved);
    setErrorMsg('');
    setSavedNotice('ID သိမ်းဆည်းပြီးပါပြီ');
    onToast?.('success', 'Player ID သိမ်းဆည်းပြီးပါပြီ', resolved || playerId.trim());
    window.setTimeout(() => setSavedNotice(''), 2000);
  };

  const handleBuySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg || isSubmitting) return;
    setErrorMsg('');

    if (!account) {
      onNeedRegister();
      return;
    }

    if (playerId.trim().length < minInputLength) {
      playErrorSound();
      setErrorMsg(`${game.idLabel} ကို မှန်ကန်စွာ ထည့်သွင်းပေးပါ။`);
      return;
    }

    if (game.requiresZoneId && zoneId.trim().length < 2) {
      playErrorSound();
      setErrorMsg(`${game.zoneLabel ?? 'Server Id'} ကို ထည့်သွင်းပေးပါ။`);
      return;
    }

    if (!confirmedCorrect) {
      playErrorSound();
      setErrorMsg('"အချက်အလက်များမှန်ကန်ပါတယ်" ကို အမှန်ခြစ်ပေးပါ။');
      return;
    }

    if (insufficientBalance) {
      playErrorSound();
      setErrorMsg(
        `Wallet လက်ကျန်ငွေ မလုံလောက်ပါ (${shortfall.toLocaleString()} ကျပ် ထပ်မံဖြည့်သွင်းရန် လိုအပ်ပါသည်)။`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      let finalPlayerName = verifiedPlayerName ?? undefined;
      if (!finalPlayerName) {
        const res = await lookupPlayerProfileAsync(
          game.id,
          playerId,
          zoneId,
          game.requiresZoneId,
          selectedServer,
          gameSavedIds
        );
        if (!res.found) {
          playErrorSound();
          setErrorMsg(res.error || 'Player ID မှန်ကန်မှု မရှိပါ။');
          setIsSubmitting(false);
          return;
        }
        finalPlayerName = res.playerName;
      }

      setPendingFinalPlayerName(finalPlayerName);
      setPinInput('');
      setPinDraft('');
      setPinError('');
      setPinMode('loading');
      setShowPinModal(true);
      setIsSubmitting(false);

      const status = await fetchPurchasePinStatus();
      setPinMode(status.hasPin ? 'verify' : 'create');
    } catch {
      setIsSubmitting(false);
      playErrorSound();
      setErrorMsg('ဝယ်ယူမှု စစ်ဆေးရာတွင် အမှားရှိနေပါသည်။ ထပ်မံကြိုးစားပါ။');
    }
  };

  const executeOrderAfterPin = async (playerNameOverride?: string) => {
    if (!selectedPkg) return;
    setShowPinModal(false);
    setIsSubmitting(true);
    try {
      const effectivePkg: ItemPackage = {
        ...selectedPkg,
        priceMmk: getEffectivePrice(selectedPkg, selectedServer),
      };

      const order = await onCompletePurchase(
        game,
        effectivePkg,
        effectiveQty,
        playerId.trim(),
        game.requiresZoneId ? zoneId.trim() : undefined,
        selectedServer,
        playerNameOverride ?? pendingFinalPlayerName ?? verifiedPlayerName ?? undefined,
        {
          ...(appliedPromo && promoDiscountMmk > 0
            ? { promoCode: appliedPromo.code, expectedDiscountMmk: promoDiscountMmk }
            : selectedVoucher && voucherDiscountMmk > 0
            ? {
                voucherId: selectedVoucher.id,
                voucherCode: selectedVoucher.code,
                expectedDiscountMmk: voucherDiscountMmk,
              }
            : {}),
          ...(selectedFlashSale
            ? {
                flashSaleId: selectedFlashSale.id,
                expectedFlashSalePriceMmk: selectedFlashSale.salePriceMmk,
              }
            : {}),
          vipPointsMultiplier,
        }
      );
      if (order) {
        setSelectedVoucherId('');
        setCompletedOrder(order);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePinComplete = async (enteredPin: string) => {
    if (pinVerifying) return;
    setPinError('');

    if (pinMode === 'create') {
      setPinDraft(enteredPin);
      setPinInput('');
      setPinMode('confirm');
      return;
    }

    if (pinMode === 'confirm') {
      if (enteredPin !== pinDraft) {
        playErrorSound();
        setPinShakeKey((k) => k + 1);
        setPinInput('');
        setPinError('Confirm PIN နှင့် မတူညီပါ။ ဂဏန်း ၆ လုံး ထပ်မံနှိပ်ပါ။');
        return;
      }
      setPinVerifying(true);
      try {
        await setPurchasePin({ pin: pinDraft, confirmPin: enteredPin });
        onToast?.('success', 'Purchase PIN သတ်မှတ်ပြီးပါပြီ', 'ဝယ်ယူမှုကို ဆက်လက်လုပ်ဆောင်နေသည်');
        await executeOrderAfterPin(pendingFinalPlayerName);
      } catch (err) {
        playErrorSound();
        setPinShakeKey((k) => k + 1);
        setPinInput('');
        setPinError(err instanceof Error ? err.message : 'PIN သတ်မှတ်၍ မရပါ။');
      } finally {
        setPinVerifying(false);
      }
      return;
    }

    if (pinMode === 'verify') {
      setPinVerifying(true);
      try {
        await verifyPurchasePin(enteredPin);
        await executeOrderAfterPin(pendingFinalPlayerName);
      } catch (err) {
        const errCode = (err as { code?: string })?.code;
        if (errCode === 'PIN_NOT_SET') {
          setPinMode('create');
          setPinInput('');
          setPinError('Purchase PIN မသတ်မှတ်ရသေးပါ။ ဂဏန်း ၆ လုံး အသစ်သတ်မှတ်ပေးပါ။');
          return;
        }
        playErrorSound();
        setPinShakeKey((k) => k + 1);
        setPinInput('');
        setPinError(err instanceof Error ? err.message : 'Purchase PIN မှားယွင်းနေပါသည်။');
      } finally {
        setPinVerifying(false);
      }
    }
  };

  const handleCopyOrder = async () => {
    if (!completedOrder) return;
    try {
      await navigator.clipboard.writeText(completedOrder.id);
      setCopiedOrder(true);
      onToast?.('info', 'Order ID Copy ယူပြီးပါပြီ', completedOrder.id);
      setTimeout(() => setCopiedOrder(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const renderMlbbEligibilityCard = () => {
    if (game.id !== 'mlbb' || isCheckingId || !lookupDetails?.found) return null;
    const hasDouble = Boolean(lookupDetails.doubleDiamonds && lookupDetails.doubleDiamonds.length > 0);
    const hasWeekly = lookupDetails.weeklyPassAvailable !== undefined;
    if (!hasDouble && !hasWeekly) return null;

    return (
      <div className="p-3 rounded-xl bg-black/45 border border-yellow-400/25 space-y-2.5 text-xs">
        {hasWeekly && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#CBD5E1] font-medium">Weekly Diamond Pass</span>
            <span
              className={`font-semibold ${
                lookupDetails.weeklyPassAvailable ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {lookupDetails.weeklyPassLimitNote ||
                (lookupDetails.weeklyPassAvailable ? '✓ ဖြည့်သွင်းနိုင်ပါသည်' : '✕ Limit ပြည့်နေပါသည်')}
            </span>
          </div>
        )}

        {hasDouble && (
          <div className="space-y-1.5 pt-1 border-t border-white/[0.08]">
            <div className="text-[11px] font-semibold text-[#FACC15]">
              2x Double Diamond Status (First Recharge)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {lookupDetails.doubleDiamonds!.map((offer) => (
                <div
                  key={offer.label}
                  className={`px-2 py-1.5 rounded-lg border text-center ${
                    offer.available
                      ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-300'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#94A3B8]'
                  }`}
                >
                  <div className="font-mono text-[11px] font-bold tabular-nums">{offer.label}</div>
                  <div className="text-[9px] font-semibold mt-0.5">
                    {offer.available ? '✓ Available (2x)' : 'Used / Standard'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const visibleSections =
    activeSection === 'ALL' ? sections : sections.filter((s) => s === activeSection);

  const q = itemSearch.trim().toLowerCase();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-4">
      {/* Top Game / Social Service Banner */}
      <div className="relative h-36 sm:h-44 rounded-[22px] overflow-hidden border border-white/[0.15] apple-glass-surface shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
        {isSocial ? (
          <SocialAppArtwork id={game.id} title={game.title} imageUrl={game.imageUrl} className="opacity-85" />
        ) : (
          <GameArtwork
            title={game.title}
            imageUrl={game.imageUrl}
            svgMotif={game.svgMotif}
            className="opacity-80"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#050608]/95 via-[#050608]/68 to-[#050608]/25" />

        <div className="absolute inset-0 p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full apple-glass-panel border border-white/[0.15] text-xs font-semibold text-[#FACC15] hover:border-[#FACC15]/70 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isSocial ? 'Social Apps' : 'Games'}</span>
            </button>
            <span className="px-2.5 py-1 rounded-full apple-glass-panel border border-yellow-400/30 text-[10px] font-mono font-semibold text-[#FACC15]">
              {game.currencyName}
            </span>
          </div>

          <div className="flex items-end gap-3">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden border border-yellow-400/45 bg-black/70 shrink-0 shadow-lg">
              {isSocial ? (
                <SocialAppArtwork id={game.id} title={game.title} imageUrl={game.imageUrl} />
              ) : (
                <GameArtwork
                  title={game.title}
                  imageUrl={game.imageUrl}
                  svgMotif={game.svgMotif}
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[#FACC15]">{game.categoryLabel}</div>
              <h1 className="font-display text-lg sm:text-2xl font-bold text-[#F8FAFC] tracking-tight truncate">
                {game.bannerSubtitle}
              </h1>
            </div>
          </div>
        </div>
      </div>

      {/* Server & Player ID Quick-Check Card */}
      <div className="p-4 rounded-[22px] apple-glass-surface border border-yellow-400/25 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl apple-glass-yellow-tint border border-yellow-400/35 flex items-center justify-center text-[#FACC15] shrink-0">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#F8FAFC]">
                {isSocial ? 'Plan / Service အမျိုးအစား ရွေးပါ' : 'Server ရွေးပါ'}
              </div>
              <div className="text-[11px] text-[#94A3B8]">
                {isSocial
                  ? game.deliveryNote
                  : 'Server အလိုက် ဈေးနှုန်းနှင့် Player ID ကို စစ်ဆေးပါ'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isSocial && (
              <button
                type="button"
                onClick={() => setShowQuickIdChecker((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                  showQuickIdChecker || verifiedPlayerName
                    ? 'apple-glass-yellow text-[#06070A] border-[#FACC15] font-bold'
                    : 'apple-glass-panel text-[#FACC15] border-white/[0.14] hover:border-[#FACC15]/60'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {verifiedPlayerName ? verifiedPlayerName : 'Check ID'}
                </span>
                <span className="sm:hidden">ID စစ်</span>
              </button>
            )}

            {!isSocial && onOpenIdChecker && (
              <button
                type="button"
                onClick={onOpenIdChecker}
                aria-label="Game ID Checker & Calculators"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full apple-glass-panel border border-white/[0.14] text-xs font-semibold text-[#CBD5E1] hover:text-[#FACC15] hover:border-[#FACC15]/60 cursor-pointer whitespace-nowrap"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Calculators</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowItemSearch((prev) => !prev)}
              aria-label="Item ရှာရန်"
              className="w-8 h-8 rounded-full apple-glass-panel border border-white/[0.14] flex items-center justify-center text-[#CBD5E1] hover:text-[#FACC15] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onBack}
              aria-label="Home သို့ ပြန်ရန်"
              className="w-8 h-8 rounded-full apple-glass-panel border border-white/[0.14] flex items-center justify-center text-[#FACC15] hover:border-[#FACC15]/60 cursor-pointer"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline Player ID Lookup Bar */}
        {showQuickIdChecker && (
          <div className="p-3.5 rounded-2xl apple-glass-panel border border-yellow-400/25 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#E2E8F0]">
              <span>Player ID ဖြင့် Name ရှာဖွေစစ်ဆေးရန်</span>
              {verifiedPlayerName && (
                <span className="text-emerald-400 font-bold">✓ {verifiedPlayerName}</span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 flex items-center gap-2">
                <input
                  type="text"
                  value={playerId}
                  onChange={(e) => setPlayerId(e.target.value)}
                  placeholder={game.idPlaceholder}
                  aria-label={game.idLabel}
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-black/45 border border-white/[0.14] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
                />
                {game.requiresZoneId && (
                  <input
                    type="text"
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    placeholder={game.zonePlaceholder ?? 'Server Id'}
                    aria-label={game.zoneLabel ?? 'Server Id'}
                    className="w-24 sm:w-28 px-3 py-2 rounded-xl bg-black/45 border border-white/[0.14] focus:border-[#FACC15] text-xs font-mono text-center text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
                  />
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleManualCheckId()}
                className="px-4 py-2 rounded-xl apple-glass-yellow text-xs font-bold text-[#06070A] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                စစ်ဆေးမည်
              </button>
            </div>

            {isCheckingId && (
              <div className="flex items-center gap-1.5 text-xs text-[#FACC15]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Player Name စစ်ဆေးနေပါသည်...</span>
              </div>
            )}

            {!isCheckingId && lookupDetails?.found && (
              <div className="space-y-2">
                {verifiedPlayerName && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/12 border border-emerald-400/30 text-xs">
                    <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        Player Name: <strong className="text-[#F8FAFC]">{verifiedPlayerName}</strong>
                      </span>
                    </div>
                    <span className="text-[11px] text-[#94A3B8]">
                      {lookupDetails.regionLabel || selectedServer}
                    </span>
                  </div>
                )}
                {renderMlbbEligibilityCard()}
              </div>
            )}

            {idCheckError && (
              <div className="text-xs text-red-300 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>{idCheckError}</span>
              </div>
            )}
          </div>
        )}

        {showItemSearch && (
          <input
            type="search"
            value={itemSearch}
            onChange={(e) => setItemSearch(e.target.value)}
            placeholder="Item အမည် ရှာရန် (ဥပမာ - Weekly Pass, 60 UC)..."
            className="w-full px-3.5 py-2.5 rounded-xl apple-glass-panel border border-white/[0.14] focus:border-[#FACC15] text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
          />
        )}

        <div className="flex flex-wrap gap-2">
          {(game.serverOptions ?? [{ name: 'Global', flag: '🌐' }]).map((srv) => {
            const active = selectedServer === srv.name;
            return (
              <button
                key={srv.name}
                type="button"
                onClick={() => setSelectedServer(srv.name)}
                className={`esports-chamfer-btn inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'apple-glass-yellow text-[#06070A] font-extrabold shadow-[0_6px_18px_rgba(250,204,21,0.28)]'
                    : 'apple-glass-panel text-[#CBD5E1] hover:text-[#FACC15]'
                }`}
              >
                {srv.flag && <span aria-hidden="true">{srv.flag}</span>}
                <span>{srv.name}</span>
                {active && <span>✓</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Segmented Pills + Price Sort Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveSection('ALL')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'ALL'
                ? 'apple-glass-yellow text-[#06070A] border-[#FACC15] font-bold'
                : 'apple-glass-panel text-[#CBD5E1] border-white/[0.12] hover:border-[#FACC15]'
            }`}
          >
            အားလုံး ({game.packages.length})
          </button>
          {sections.map((sec) => {
            const active = activeSection === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => setActiveSection(sec)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'apple-glass-yellow text-[#06070A] border-[#FACC15] font-bold'
                    : 'apple-glass-panel text-[#CBD5E1] border-white/[0.12] hover:border-[#FACC15]'
                }`}
              >
                {sec}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            setPriceSort((prev) =>
              prev === 'default' ? 'asc' : prev === 'asc' ? 'desc' : 'default'
            )
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer transition-colors ${
            priceSort !== 'default'
              ? 'apple-glass-yellow-tint border-[#FACC15] text-[#FACC15]'
              : 'apple-glass-panel border-white/[0.12] text-[#CBD5E1] hover:border-[#FACC15]'
          }`}
        >
          <ArrowUpDown className="w-3 h-3" />
          <span>
            {priceSort === 'default'
              ? 'ဈေးနှုန်း: မူလ'
              : priceSort === 'asc'
              ? 'ဈေးအနည်း -> များ'
              : 'ဈေးအများ -> နည်း'}
          </span>
        </button>
      </div>

      {/* Esports UI x Apple Glass Chamfered Item Holders */}
      <div className="space-y-6">
        {visibleSections.map((sectionName) => {
          const baseSectionPkgs = game.packages.filter(
            (p) =>
              p.section === sectionName &&
              (!q || p.label.toLowerCase().includes(q) || p.subLabel.toLowerCase().includes(q))
          );

          const sectionPkgs =
            priceSort === 'default'
              ? baseSectionPkgs
              : [...baseSectionPkgs].sort((a, b) => {
                  const pa = getEffectivePrice(a, selectedServer);
                  const pb = getEffectivePrice(b, selectedServer);
                  return priceSort === 'asc' ? pa - pb : pb - pa;
                });

          if (sectionPkgs.length === 0) return null;

          return (
            <div key={sectionName} className="space-y-3">
              <div className="relative overflow-hidden rounded-2xl apple-glass-panel border border-yellow-400/25 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-1.5 h-5 rounded-full bg-[#FACC15] shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-[#F8FAFC]">
                    ဝယ်ယူလိုသည့် {sectionName} ကိုနှိပ်ပါ
                  </span>
                </div>
                <span className="text-[10px] font-mono text-[#FACC15] shrink-0">
                  {selectedServer} Price
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
                {sectionPkgs.map((pkg) => {
                  const liveFlash = liveFlashByPkgId.get(pkg.id);
                  const isFeatured = Boolean(liveFlash) || pkg.tag === 'POPULAR' || pkg.tag === '2X';
                  const stdPrice = getEffectivePrice(pkg, selectedServer);
                  const unitPrice = liveFlash ? liveFlash.salePriceMmk : stdPrice;
                  const flashRemaining = liveFlash
                    ? Math.max(0, liveFlash.totalStock - liveFlash.claimedCount)
                    : 0;
                  return (
                    <div
                      key={pkg.id}
                      className={`group esports-chamfer-frame p-[1.5px] transition-all duration-150 hover:-translate-y-0.5 ${
                        isFeatured
                          ? 'bg-gradient-to-b from-[#FACC15]/85 via-[#FACC15]/30 to-[#FACC15]/80 shadow-[0_0_24px_-6px_rgba(250,204,21,0.45)]'
                          : 'bg-gradient-to-b from-yellow-400/35 via-white/[0.12] to-yellow-400/35 hover:from-[#FACC15]/80 hover:to-[#FACC15]/75'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openItemModal(pkg)}
                        className="relative w-full h-full esports-chamfer-frame apple-glass-surface p-2.5 pb-2 flex flex-col justify-between text-center cursor-pointer overflow-hidden"
                      >
                        <div
                          aria-hidden="true"
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 flex flex-col gap-1 opacity-55 group-hover:opacity-100 transition-opacity pointer-events-none"
                        >
                          <span className="w-1.5 h-0.5 rounded-full bg-[#FACC15]" />
                          <span className="w-1.5 h-0.5 rounded-full bg-[#FACC15]" />
                          <span className="w-1.5 h-0.5 rounded-full bg-[#FACC15]" />
                          <span className="w-1.5 h-0.5 rounded-full bg-[#FACC15]" />
                        </div>

                        <div className="flex items-center justify-between gap-1 mb-1">
                          {liveFlash ? (
                            <span className="px-1.5 py-0.5 rounded-md font-mono text-[9px] font-extrabold tracking-wide apple-glass-yellow text-[#06070A] tabular-nums">
                              FLASH · {flashRemaining}
                            </span>
                          ) : pkg.tag ? (
                            <span
                              className={`px-1.5 py-0.5 rounded-md font-mono text-[9px] font-extrabold tracking-wide ${
                                isFeatured
                                  ? 'apple-glass-yellow text-[#06070A]'
                                  : 'bg-yellow-400/15 border border-yellow-400/35 text-[#FACC15]'
                              }`}
                            >
                              {pkg.tag}
                            </span>
                          ) : (
                            <span />
                          )}
                          <span className="w-5 h-5 rounded-full apple-glass-yellow text-[#06070A] flex items-center justify-center shrink-0 shadow-sm">
                            <Zap className="w-2.5 h-2.5 fill-current" />
                          </span>
                        </div>

                        <div className="py-1.5 relative flex items-center justify-center">
                          <div
                            aria-hidden="true"
                            className="absolute w-12 h-8 rounded-full bg-[#FACC15]/10 blur-md group-hover:bg-[#FACC15]/22 transition-colors pointer-events-none"
                          />
                          <ItemArt artType={pkg.artType} iconUrl={pkg.iconUrl} sizeClass="w-14 h-12" />
                        </div>

                        <div className="text-[11px] sm:text-xs font-bold text-[#F8FAFC] leading-tight mt-1 mb-2 line-clamp-2 min-h-[2rem] flex items-center justify-center px-1">
                          {pkg.label}
                        </div>

                        <div className="w-full py-1.5 px-1 esports-chamfer-btn apple-glass-yellow text-[#06070A] font-price text-[11px] sm:text-[13px] font-extrabold tracking-wide group-hover:brightness-110 transition-all tabular-nums">
                          {liveFlash && stdPrice > unitPrice && (
                            <span className="block text-[9px] font-mono line-through opacity-75 leading-none mb-0.5">
                              {stdPrice.toLocaleString()}
                            </span>
                          )}
                          <span>{unitPrice.toLocaleString()} ကျပ်</span>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Checkout Modal */}
      {selectedPkg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="id-holder-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedPkg(null);
          }}
        >
          <div className="w-full max-w-md rounded-[26px] apple-glass-surface border border-yellow-400/35 overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85)] max-h-[92vh] overflow-y-auto">
            <div className="px-5 py-3.5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 shrink-0" />
                <h2
                  id="id-holder-modal-title"
                  className="font-display text-sm sm:text-base font-extrabold truncate"
                >
                  {isSocial ? `Order Details · ${game.title}` : `ID Input Holder · ${game.title}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPkg(null)}
                aria-label="ပိတ်မည်"
                className="w-7 h-7 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4 text-[#06070A]" />
              </button>
            </div>

            {completedOrder ? (
              <div className="p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0">
                    <Check className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#F8FAFC]">
                      ဝယ်ယူမှု အောင်မြင်ပါသည်
                    </h3>
                    <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
                      မင်္ဂလာပါ &ldquo;{account?.name ?? 'Gamer'}&rdquo; သင်ဝယ်ယူထားသော &ldquo;
                      {completedOrder.packageLabel}&rdquo; အား (
                      {completedOrder.playerName ? `${completedOrder.playerName} · ` : ''}
                      {completedOrder.playerId}
                      {completedOrder.zoneId ? ` / ${completedOrder.zoneId}` : ''}) သို့
                      ဖြည့်သွင်းပေးပြီးပါပြီ.. ဝယ်ယူအားပေးမှုအတွက်အထူး ကျေးဇူးတင်ရှိပါတယ်..
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1] space-y-2 text-xs">
                  {completedOrder.playerName && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#94A3B8]">Player Name</span>
                      <span className="font-semibold text-emerald-400">
                        {completedOrder.playerName}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-[#94A3B8]">Order ID</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-[#FACC15]">
                        {completedOrder.id}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyOrder}
                        className="text-[#94A3B8] hover:text-[#FACC15] cursor-pointer"
                        aria-label="Order ID ကူးယူမည်"
                      >
                        {copiedOrder ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
                    <span className="text-[#94A3B8]">ပေးချေပြီးငွေ</span>
                    <span className="font-price font-bold text-[#FACC15] text-sm tabular-nums">
                      {completedOrder.priceMmk.toLocaleString()} ကျပ်
                    </span>
                  </div>
                  {completedOrder.promoCode && completedOrder.discountMmk ? (
                    <div className="flex items-center justify-between text-[11px] text-emerald-300">
                      <span>Promo ({completedOrder.promoCode})</span>
                      <span className="font-mono font-bold tabular-nums">
                        -{completedOrder.discountMmk.toLocaleString()} ကျပ်
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPkg(null);
                      onReportOrderIssue(completedOrder.id);
                    }}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl border border-yellow-400/35 text-xs font-semibold text-[#FACC15] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LifeBuoy className="w-3.5 h-3.5" />
                    <span>Support မေးရန်</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPkg(null)}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl apple-glass-yellow text-xs font-bold text-[#06070A] cursor-pointer"
                  >
                    ပြီးပါပြီ
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBuySubmit} className="p-4 sm:p-5 space-y-4">
                <div className="p-3 rounded-2xl apple-glass-panel border border-yellow-400/25 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-11 rounded-xl bg-black/50 border border-white/[0.12] flex items-center justify-center shrink-0">
                      <ItemArt artType={selectedPkg.artType} iconUrl={selectedPkg.iconUrl} sizeClass="w-10 h-9" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono text-[#FACC15] truncate">
                        {game.title} · {selectedServer}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-[#F8FAFC] truncate">
                        {selectedPkg.label}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {selectedFlashSale && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md apple-glass-yellow text-[10px] font-extrabold text-[#06070A] tabular-nums">
                            <Zap className="w-2.5 h-2.5 fill-current" />
                            <span>
                              FLASH DEAL ({Math.max(0, selectedFlashSale.totalStock - selectedFlashSale.claimedCount)} left)
                            </span>
                          </span>
                        )}
                        {vipPointsMultiplier > 1 && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-yellow-400/15 border border-yellow-400/30 text-[10px] font-bold text-[#FACC15] tabular-nums">
                            <Crown className="w-2.5 h-2.5" />
                            <span>VIP Member · Priority Perk</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] text-[#94A3B8]">Total</div>
                    {(totalDiscountMmk > 0 || (selectedFlashSale && standardUnitPrice > activeUnitPrice)) && (
                      <div className="font-mono text-[11px] text-[#94A3B8] line-through tabular-nums">
                        {(selectedFlashSale && totalDiscountMmk === 0
                          ? standardUnitPrice * effectiveQty
                          : subtotalCost
                        ).toLocaleString()}{' '}
                        ကျပ်
                      </div>
                    )}
                    <div className="font-price text-base font-extrabold text-[#FACC15] tabular-nums">
                      {totalCost.toLocaleString()} ကျပ်
                    </div>
                  </div>
                </div>

                {/* Player ID Input Holder Box */}
                <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.12] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F8FAFC] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-[#FACC15]" />
                      <span>{game.requiresZoneId ? 'Game ID & Server ID' : game.idLabel}</span>
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (gameSavedIds.length > 0) setShowSavedPicker((prev) => !prev);
                          else void handleSaveCurrentId();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full apple-glass-surface border border-white/[0.14] text-[11px] font-semibold text-[#F8FAFC] hover:border-[#FACC15] cursor-pointer"
                      >
                        <Bookmark className="w-3 h-3 text-[#FACC15]" />
                        <span>Saved ({gameSavedIds.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveCurrentId()}
                        className="px-2.5 py-1 rounded-full apple-glass-yellow-tint border border-yellow-400/35 text-[11px] font-semibold text-[#FACC15] hover:brightness-110 cursor-pointer"
                      >
                        + Save
                      </button>
                    </div>
                  </div>

                  {savedNotice && (
                    <div className="text-[11px] font-semibold text-emerald-400 text-right">
                      ✓ {savedNotice}
                    </div>
                  )}

                  {showSavedPicker && gameSavedIds.length > 0 && (
                    <div className="p-2 rounded-xl bg-black/50 border border-yellow-400/25 space-y-1 max-h-32 overflow-y-auto">
                      {gameSavedIds.map((saved) => (
                        <button
                          key={saved.id}
                          type="button"
                          onClick={() => {
                            setPlayerId(saved.playerId);
                            setZoneId(saved.zoneId ?? '');
                            setVerifiedPlayerName(saved.playerName ?? null);
                            setShowSavedPicker(false);
                          }}
                          className="w-full px-3 py-1.5 rounded-lg text-left text-xs text-[#F8FAFC] hover:bg-yellow-400/15 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="truncate">
                            {saved.playerName && (
                              <strong className="text-[#FACC15] mr-1.5">
                                {saved.playerName} ·
                              </strong>
                            )}
                            <span className="font-mono">
                              {saved.playerId}
                              {saved.zoneId ? ` (${saved.zoneId})` : ''}
                            </span>
                          </span>
                          <span className="text-[10px] text-[#FACC15] shrink-0">ရွေးမည်</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2">
                    <div className="flex items-stretch gap-2">
                      <div className="flex-1 min-w-0">
                        <label
                          htmlFor="checkout-player-id"
                          className="block text-[10px] font-semibold text-[#94A3B8] mb-1"
                        >
                          {game.idLabel}
                        </label>
                        <input
                          id="checkout-player-id"
                          type="text"
                          value={playerId}
                          onChange={(e) => setPlayerId(e.target.value)}
                          placeholder={game.idPlaceholder}
                          className="w-full px-3 py-2.5 rounded-xl bg-black/55 border border-yellow-400/35 focus:border-[#FACC15] text-xs sm:text-sm font-mono text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
                        />
                      </div>

                      {game.requiresZoneId && (
                        <div className="w-24 sm:w-28 shrink-0">
                          <label
                            htmlFor="checkout-zone-id"
                            className="block text-[10px] font-semibold text-[#94A3B8] mb-1"
                          >
                            {game.zoneLabel ?? 'Server Id'}
                          </label>
                          <input
                            id="checkout-zone-id"
                            type="text"
                            value={zoneId}
                            onChange={(e) => setZoneId(e.target.value)}
                            placeholder={game.zonePlaceholder ?? 'Server'}
                            className="w-full px-2.5 py-2.5 rounded-xl bg-black/55 border border-yellow-400/35 focus:border-[#FACC15] text-xs sm:text-sm font-mono text-center text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
                          />
                        </div>
                      )}

                      <div className="flex items-end shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleManualCheckId()}
                          className="px-3.5 py-2.5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                        >
                          စစ်မည်
                        </button>
                      </div>
                    </div>
                  </div>

                  {isCheckingId && (
                    <div className="px-3 py-2 rounded-xl bg-black/45 border border-yellow-400/25 flex items-center gap-2 text-xs text-[#FACC15]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>
                        {isSocial
                          ? 'အချက်အလက် စစ်ဆေးနေပါသည်...'
                          : 'Player Name စစ်ဆေးနေပါသည်...'}
                      </span>
                    </div>
                  )}

                  {!isCheckingId && lookupDetails?.found && (
                    <div className="space-y-2">
                      {verifiedPlayerName && (
                        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-400/35 flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span className="text-emerald-300 font-medium truncate">
                              IGN:{' '}
                              <strong className="text-[#F8FAFC] font-bold">
                                {verifiedPlayerName}
                              </strong>
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                            ✓ {lookupDetails.regionLabel || selectedServer}
                          </span>
                        </div>
                      )}
                      {renderMlbbEligibilityCard()}
                    </div>
                  )}

                  {idCheckError && (
                    <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                      <span>{idCheckError}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="px-3 py-2.5 rounded-2xl apple-glass-panel border border-white/[0.1] flex items-center justify-between gap-2">
                    <label htmlFor="id-modal-qty" className="text-[11px] font-medium text-[#CBD5E1]">
                      အကြိမ်ရေ
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setQuantity((qPrev) => Math.max(1, qPrev - 1))}
                        aria-label="လျှော့မည်"
                        className="w-8 h-8 rounded-full apple-glass-surface border border-white/[0.14] flex items-center justify-center text-[#F8FAFC] hover:border-[#FACC15] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        id="id-modal-qty"
                        type="number"
                        min={1}
                        max={maxAllowedQty}
                        value={effectiveQty}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setQuantity(
                            Number.isFinite(val) ? Math.min(maxAllowedQty, Math.max(1, val)) : 1
                          );
                        }}
                        className="w-8 text-center text-xs font-mono font-bold text-[#F8FAFC] bg-transparent focus:outline-none tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setQuantity((qPrev) => Math.min(maxAllowedQty, qPrev + 1))}
                        aria-label="တိုးမည်"
                        className="w-8 h-8 rounded-full apple-glass-yellow text-[#06070A] flex items-center justify-center hover:brightness-110 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="px-3 py-2.5 rounded-2xl apple-glass-panel border border-white/[0.1] flex flex-col justify-center">
                    <div className="text-[10px] text-[#94A3B8]">Wallet လက်ကျန်</div>
                    <div
                      className={`font-mono text-xs font-bold tabular-nums ${
                        insufficientBalance ? 'text-amber-300' : 'text-emerald-400'
                      }`}
                    >
                      {walletBalance.toLocaleString()} Ks
                    </div>
                  </div>
                </div>

                {/* One-Tap Voucher Selector (mutually exclusive with Promo Code) */}
                {activeVouchers.length > 0 && (
                  <div className="p-3 rounded-2xl apple-glass-panel border border-yellow-400/25 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#FACC15] inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>My Vouchers ({activeVouchers.length})</span>
                      </span>
                      {selectedVoucher && voucherDiscountMmk > 0 && (
                        <span className="font-mono text-[11px] font-bold text-emerald-400 tabular-nums">
                          -{voucherDiscountMmk.toLocaleString()} Ks
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {activeVouchers.map((v) => {
                        const isPicked = selectedVoucherId === v.id;
                        const canUse = subtotalCost >= v.minOrderMmk;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              if (isPicked) {
                                setSelectedVoucherId('');
                                return;
                              }
                              setAppliedPromo(null);
                              setPromoInput('');
                              setPromoError('');
                              setSelectedVoucherId(v.id);
                            }}
                            className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-left shrink-0 cursor-pointer transition-all ${
                              isPicked
                                ? 'apple-glass-yellow text-[#06070A] border-[#FACC15] font-extrabold'
                                : canUse
                                ? 'bg-black/45 border-yellow-400/35 text-[#F8FAFC] hover:border-[#FACC15]'
                                : 'bg-black/30 border-white/[0.08] text-[#94A3B8]'
                            }`}
                          >
                            <div className="font-mono text-[11px] font-bold leading-tight">
                              -{v.discountMmk.toLocaleString()} Ks · {v.code}
                            </div>
                            <div
                              className={`text-[10px] tabular-nums ${
                                isPicked ? 'text-[#06070A]/80' : 'text-[#94A3B8]'
                              }`}
                            >
                              Min {v.minOrderMmk.toLocaleString()} Ks
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {voucherEligibilityError && (
                      <div className="text-[11px] text-amber-300">{voucherEligibilityError}</div>
                    )}
                  </div>
                )}

                {/* Promo Code Input Box */}
                <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.12] space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F8FAFC] inline-flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-[#FACC15]" />
                      <span>Promo Code (ရှိပါက ထည့်သွင်းပါ)</span>
                    </span>
                    {appliedPromo && promoDiscountMmk > 0 && (
                      <span className="font-mono text-[11px] font-bold text-emerald-400 tabular-nums">
                        -{promoDiscountMmk.toLocaleString()} Ks
                      </span>
                    )}
                  </div>

                  <div className="flex items-stretch gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value.toUpperCase());
                        setPromoError('');
                      }}
                      placeholder="ဥပမာ - HJN1000"
                      aria-label="Promo Code"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/55 border border-white/[0.14] focus:border-[#FACC15] font-mono text-xs font-bold uppercase text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
                    />
                    {appliedPromo ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoInput('');
                          setPromoError('');
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-white/[0.15] text-xs font-semibold text-[#CBD5E1] hover:text-red-300 cursor-pointer whitespace-nowrap"
                      >
                        Clear
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isValidatingPromo || promoInput.trim().length < 3}
                        onClick={() => {
                          setSelectedVoucherId('');
                          void handleApplyPromo();
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap inline-flex items-center gap-1.5"
                      >
                        {isValidatingPromo && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Apply</span>
                      </button>
                    )}
                  </div>

                  {(promoError || promoEligibilityError) && (
                    <div className="text-[11px] text-amber-300">
                      {promoError || promoEligibilityError}
                    </div>
                  )}
                </div>

                <label className="p-3 rounded-2xl apple-glass-panel border border-white/[0.1] flex items-center gap-2.5 text-xs text-[#E2E8F0] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={confirmedCorrect}
                    onChange={(e) => setConfirmedCorrect(e.target.checked)}
                    className="w-4 h-4 rounded border-yellow-400/50 bg-black/40 accent-[#FACC15]"
                  />
                  <span className="flex-1">အချက်အလက်များမှန်ကန်ပါတယ်</span>
                  <ShieldCheck className="w-4 h-4 text-[#FACC15] shrink-0" />
                </label>

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-300"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                    <div className="space-y-1.5">
                      <div>{errorMsg}</div>
                      {!account && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPkg(null);
                            onNeedRegister();
                          }}
                          className="underline text-[#FACC15] font-semibold cursor-pointer"
                        >
                          အကောင့်အသစ် Register ပြုလုပ်ရန် နှိပ်ပါ
                        </button>
                      )}
                      {account && insufficientBalance && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPkg(null);
                            onNeedTopUp(shortfall);
                          }}
                          className="underline text-[#FACC15] font-semibold cursor-pointer"
                        >
                          Wallet ထဲ ငွေဖြည့်ရန် သွားမည်
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedPkg(null)}
                    className="min-h-[44px] py-2.5 px-4 rounded-xl apple-glass-panel border border-white/[0.15] text-xs sm:text-sm font-semibold text-[#FACC15] hover:border-[#FACC15]/60 transition-colors cursor-pointer"
                  >
                    မဝယ်သေးပါ
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-[44px] py-2.5 px-4 rounded-xl apple-glass-yellow text-xs sm:text-sm font-extrabold text-[#06070A] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isSubmitting ? 'ဝယ်ယူနေသည်...' : 'ဝယ်မည်'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 6-Digit Transaction Purchase PIN Confirmation Modal */}
      {showPinModal && selectedPkg && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="purchase-pin-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !pinVerifying) setShowPinModal(false);
          }}
        >
          <div className="w-full max-w-[380px] rounded-[28px] apple-glass-surface border border-white/[0.18] shadow-[0_30px_90px_rgba(0,0,0,0.7)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#FACC15]" />
                <h3 id="purchase-pin-title" className="font-display text-sm font-bold text-[#F8FAFC]">
                  {pinMode === 'verify'
                    ? 'Enter Purchase PIN'
                    : pinMode === 'create'
                    ? 'Create 6-Digit Purchase PIN'
                    : pinMode === 'confirm'
                    ? 'Confirm Purchase PIN'
                    : 'Security Check'}
                </h3>
              </div>
              <button
                type="button"
                disabled={pinVerifying}
                onClick={() => setShowPinModal(false)}
                aria-label="Close PIN modal"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-[#94A3B8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3 rounded-2xl bg-black/40 border border-white/[0.08] flex items-center justify-between text-xs">
                <span className="text-[#94A3B8] truncate pr-2">
                  {selectedPkg.label} × {effectiveQty}
                </span>
                <span className="font-price font-extrabold text-[#FACC15] shrink-0">
                  {totalCost.toLocaleString()} Ks
                </span>
              </div>

              {pinMode === 'loading' ? (
                <div className="py-10 flex flex-col items-center gap-2 text-xs text-[#94A3B8]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#FACC15]" />
                  <span>Purchase PIN စစ်ဆေးနေပါသည်...</span>
                </div>
              ) : (
                <>
                  <p className="text-[11px] text-center text-[#CBD5E1] leading-relaxed">
                    {pinMode === 'verify'
                      ? 'ငွေပေးချေမှု အတည်ပြုရန် သင့် 6-Digit Purchase PIN ကို နှိပ်ပါ (Account Password မဟုတ်ပါ)။'
                      : pinMode === 'create'
                      ? 'ပစ္စည်းဝယ်ယူမှု လုံခြုံစေရန် ဂဏန်း ၆ လုံး Purchase PIN အသစ် သတ်မှတ်ပါ (Account Password နှင့် မတူပါ)။'
                      : 'အတည်ပြုရန် တူညီသော ဂဏန်း ၆ လုံး Purchase PIN ကို ထပ်မံနှိပ်ပါ။'}
                  </p>

                  <PinPad
                    length={6}
                    value={pinInput}
                    onChange={(val) => {
                      setPinInput(val);
                      if (pinError) setPinError('');
                    }}
                    autoSubmit
                    onComplete={(val) => void handlePinComplete(val)}
                    loading={pinVerifying}
                    error={pinError}
                    shakeKey={pinShakeKey}
                    showDigits={pinMode === 'create'}
                  />

                  {pinMode === 'confirm' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPinMode('create');
                        setPinDraft('');
                        setPinInput('');
                        setPinError('');
                      }}
                      className="w-full text-[11px] text-[#94A3B8] hover:text-white underline cursor-pointer"
                    >
                      အစမှ ပြန်သတ်မှတ်မည်
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
