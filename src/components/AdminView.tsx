import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  LogOut,
  CheckCircle2,
  XCircle,
  Wallet,
  Receipt,
  Users,
  Megaphone,
  Headphones,
  Trash2,
  Plus,
  X,
  Eye,
  AlertCircle,
  Loader2,
  Sparkles,
  Gamepad2,
  Upload,
  RotateCcw,
  Save,
  Search,
  Percent,
  Undo2,
  Image as ImageIcon,
  CreditCard,
  LayoutTemplate,
  TrendingUp,
  GripVertical,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  Ban,
  Mail,
  Lock,
  Copy,
  ExternalLink,
  Smartphone,
  ShieldAlert,
  KeyRound,
  Send,
  EyeOff,
  Phone,
  User as UserIcon,
  Hash,
  Crown,
  Zap,
  Download,
  BarChart3,
  MessageSquareReply,
  FileSpreadsheet,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  auth,
  signInWithEmailAndPassword,
  signInWithGoogle,
  signOutFirebase,
} from '../firebase';
import {
  approveTopUpInFirestore,
  cancelApprovedTopUpInFirestore,
  cancelOrderAndRefundInFirestore,
  checkIsAdminUser,
  deleteAnnouncementInFirestore,
  deleteCatalogOverrideInFirestore,
  deleteUserAccountInFirestore,
  fetchAdminDashboardFromFirestore,
  fetchAdminVoucherStats,
  fetchUserPrivateInfoForAdmin,
  getMmtDayKey,
  grantSpinTicketsByAdmin,
  type AdminUserPrivateInfo,
  type FirestoreAdminDashboard,
  publishAnnouncementInFirestore,
  purgeRecordsByAdmin,
  rejectTopUpInFirestore,
  replyToSupportTicketInFirestore,
  rotateUserPasswordResetCodeAsAdmin,
  saveCatalogOverrideInFirestore,
  markTopUpProcessingInFirestore,
  seedDefaultAnnouncementsInFirestore,
  subscribeAdminDashboard,
  updateOrderStatusInFirestore,
  uploadCatalogIconToStorage,
} from '../services/firestoreShopService';
import {
  ackPendingTelegramAction,
  confirmAdminPasscodeReset,
  fetchAdminSessionStatus,
  fetchCapturedChallenge,
  fetchPendingTelegramActions,
  logoutAdminSession,
  requestAdminPasscodeReset,
  syncGameWithMmkShop,
  syncGameWithSupplier,
  verifyAdminGoogleSession,
  verifyAdminPasscode,
  verifyAdminPasscodeGate,
  verifyCapturedChallenge,
  type CapturedChallengeResult,
} from '../services/authResetService';
import { GAME_PRODUCTS } from '../data/shopData';
import { getMmkShopUrlForGame, resolveMmkSlug } from '../utils/mmkPricing';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import { PinPad } from './PinPad';
import {
  AndroidApkConfig,
  CatalogGameOverride,
  GameProduct,
  HeroBannerConfig,
  ItemArtType,
  ItemPackage,
  OrderRecord,
  PaymentProviderConfig,
  SupportChannelConfig,
  SupportTicket,
  UpdateAnnouncement,
  UserAccount,
  WalletTransaction,
} from '../types/shop';
import { GameArtwork } from './GameArtwork';
import { ItemArt } from './ItemArt';
import { ToastVariant } from './DynamicToast';
import { playErrorSound, playNotificationSound, playTopUpSuccessSound } from '../utils/soundEffects';
import { AdminBannersTab, AdminPaymentsTab } from './admin/AdminPaymentsAndBanners';
import { AdminCompareProfitTab } from './admin/AdminCompareProfitTab';
import { AdminContactsAndApkTab } from './admin/AdminContactsAndApkTab';
import { AdminPromoAndVipTab } from './admin/AdminPromoAndVipTab';
import { AdminFlashSalesTab } from './admin/AdminFlashSalesTab';
import { AdminAnalyticsPanel, type AdminVoucherStats } from './admin/AdminAnalyticsPanel';
import { AdminTopUpsTab } from './admin/AdminTopUpsTab';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminGoogleSheetsTab } from './admin/AdminGoogleSheetsTab';

const ITEM_ART_OPTIONS: { value: ItemArtType; label: string }[] = [
  { value: 'diamond-small', label: 'Diamond Single' },
  { value: 'diamond-bag', label: 'Diamond Pack' },
  { value: 'diamond-chest', label: 'Diamond Chest' },
  { value: 'weekly-pass', label: 'Weekly Pass' },
  { value: 'twilight-pass', label: 'Twilight Pass' },
  { value: 'uc-card', label: 'UC Single' },
  { value: 'uc-stack', label: 'UC Stack' },
  { value: 'uc-crate', label: 'UC Crate' },
  { value: 'royale-pass', label: 'Royale Pass' },
  { value: 'ff-diamond', label: 'Free Fire Diamond' },
  { value: 'ff-membership', label: 'FF Membership' },
  { value: 'crystal', label: 'Genshin Crystal' },
  { value: 'welkin', label: 'Welkin Moon' },
  { value: 'vp-pack', label: 'Valorant Points' },
  { value: 'cp-pack', label: 'CODM CP' },
  { value: 'token-pack', label: 'HOK Token' },
  { value: 'wildcore-pack', label: 'Wild Core' },
  { value: 'coin-pack', label: 'WoW Gold / Coin' },
  { value: 'robux-pack', label: 'Robux' },
  { value: 'bond-pack', label: 'Delta Bond' },
];

const PERCENT_PRESETS = [-10, -5, -3, 3, 5, 10] as const;

type AdminTabId =
  | 'topups'
  | 'orders'
  | 'catalog'
  | 'flash'
  | 'promo'
  | 'payments'
  | 'banners'
  | 'contacts'
  | 'sheets'
  | 'compare'
  | 'users'
  | 'updates'
  | 'tickets';

type AdminGateStage = 'captured' | 'passcode' | 'google';

interface AdminViewProps {
  firebaseUser: User | null;
  entryNonce?: number;
  gamesCatalog?: GameProduct[];
  catalogOverrides?: Record<string, CatalogGameOverride>;
  paymentProviders?: PaymentProviderConfig[];
  heroBanners?: HeroBannerConfig[];
  supportChannels?: SupportChannelConfig[];
  apkConfig?: AndroidApkConfig;
  onBack: () => void;
  onToast: (variant: ToastVariant, title: string, description?: string) => void;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function computeAdjustedPrice(
  basePrice: number,
  percent: number,
  roundingStep: 1 | 10 | 100
): number {
  const raw = basePrice * (1 + percent / 100);
  const rounded =
    roundingStep === 1 ? Math.round(raw) : Math.round(raw / roundingStep) * roundingStep;
  return Math.max(100, Math.min(50_000_000, rounded));
}

function isWithin24Hours(iso?: string): boolean {
  if (!iso) return false;
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return false;
  return Date.now() - ms <= 24 * 60 * 60 * 1000;
}

export const AdminView: React.FC<AdminViewProps> = ({
  firebaseUser,
  entryNonce = 0,
  gamesCatalog = GAME_PRODUCTS,
  catalogOverrides = {},
  paymentProviders,
  heroBanners,
  supportChannels,
  apkConfig,
  onBack,
  onToast,
}) => {
  const [checkingAdmin, setCheckingAdmin] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [passcodeUnlocked, setPasscodeUnlocked] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPasscodeChars, setShowPasscodeChars] = useState(false);
  const [gatePasscodeShakeKey, setGatePasscodeShakeKey] = useState(0);
  const [passcodeShakeKey, setPasscodeShakeKey] = useState(0);
  const [useTextGatePasscode, setUseTextGatePasscode] = useState(false);
  const [useTextPasscode, setUseTextPasscode] = useState(false);
  const [rotatingResetCode, setRotatingResetCode] = useState(false);
  const [passcodeLoading, setPasscodeLoading] = useState(false);
  const [passcodeError, setPasscodeError] = useState('');

  const [showPasscodeReset, setShowPasscodeReset] = useState(false);
  const [passcodeResetNotice, setPasscodeResetNotice] = useState('');
  const [passcodeResetSending, setPasscodeResetSending] = useState(false);
  const [passcodeResetCode, setPasscodeResetCode] = useState('');
  const [newPasscodeInput, setNewPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [passcodeResetSaving, setPasscodeResetSaving] = useState(false);

  const [gateStage, setGateStage] = useState<AdminGateStage>('captured');
  const [capturedChallenge, setCapturedChallenge] = useState<CapturedChallengeResult | null>(null);
  const [loadingChallenge, setLoadingChallenge] = useState(false);
  const [sliderPct, setSliderPct] = useState<number>(10);
  const [pointerEventsCount, setPointerEventsCount] = useState<number>(0);
  const [honeypotWebsite, setHoneypotWebsite] = useState<string>('');
  const [capturedToken, setCapturedToken] = useState<string>('');
  const [gatePasscodeInput, setGatePasscodeInput] = useState<string>('');
  const [showGatePasscodeChars, setShowGatePasscodeChars] = useState<boolean>(false);
  const [passcodeGateToken, setPasscodeGateToken] = useState<string>('');
  const [showWebViewFallback, setShowWebViewFallback] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');

  const [dashboard, setDashboard] = useState<FirestoreAdminDashboard | null>(null);
  const [voucherStats, setVoucherStats] = useState<AdminVoucherStats>({
    issuedCount: 0,
    usedCount: 0,
    totalDiscountMmk: 0,
  });
  const [loadingDash, setLoadingDash] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTabId>('topups');

  // Top-up Queue State
  const [txFilter, setTxFilter] = useState<
    'Pending' | 'Processing' | 'all' | 'Completed' | 'Rejected' | 'Cancelled'
  >('Pending');
  const [approveAmounts, setApproveAmounts] = useState<Record<string, string>>({});
  const [actionTxId, setActionTxId] = useState<string | null>(null);
  const [rejectingTx, setRejectingTx] = useState<(WalletTransaction & { uid: string }) | null>(
    null
  );
  const [rejectReason, setRejectReason] = useState('ငွေလွှဲပြေစာ အချက်အလက် မကိုက်ညီပါ');
  const [cancellingTx, setCancellingTx] = useState<(WalletTransaction & { uid: string }) | null>(
    null
  );
  const [cancelTxReason, setCancelTxReason] = useState(
    'Admin မှ ၂၄ နာရီအတွင်း ပြန်လည်ပယ်ဖျက်လိုက်သည်'
  );
  const [previewReceipt, setPreviewReceipt] = useState<{ url: string; title: string } | null>(null);

  // Orders Management State
  const [orderSearch, setOrderSearch] = useState('');
  const [actionOrderId, setActionOrderId] = useState<string | null>(null);
  const [purgeModalScope, setPurgeModalScope] = useState<'orders' | 'payments' | 'all' | null>(null);
  const [purgeConfirmText, setPurgeConfirmText] = useState('');
  const [purgingRecords, setPurgingRecords] = useState(false);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<
    (OrderRecord & { uid: string; accountId?: string; userName?: string }) | null
  >(null);
  const [cancellingOrder, setCancellingOrder] = useState<
    (OrderRecord & { uid: string; accountId?: string; userName?: string }) | null
  >(null);
  const [cancelOrderReason, setCancelOrderReason] = useState(
    'Order ထပ်နေခြင်း သို့မဟုတ် ပြဿနာရှိ၍ ပယ်ဖျက်ငွေပြန်အမ်းသည်'
  );

  // Users Search, Detail & Remove State
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserDetail, setSelectedUserDetail] = useState<
    (UserAccount & { uid: string; walletBalance: number }) | null
  >(null);
  const [selectedUserPii, setSelectedUserPii] = useState<AdminUserPrivateInfo | null>(null);
  const [loadingUserPii, setLoadingUserPii] = useState(false);
  const [userPiiError, setUserPiiError] = useState('');
  const [removingUser, setRemovingUser] = useState<{
    uid: string;
    name: string;
    accountId: string;
  } | null>(null);
  const [deletingUserUid, setDeletingUserUid] = useState<string | null>(null);

  // Updates publisher form
  const [updateType, setUpdateType] = useState<UpdateAnnouncement['type']>('promotion');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateBody, setUpdateBody] = useState('');
  const [publishingUpdate, setPublishingUpdate] = useState(false);

  // Support Tickets Reply State
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [replyingTicketId, setReplyingTicketId] = useState<string | null>(null);

  // Game & Item Product Catalog Manager state
  const [catalogGameSearch, setCatalogGameSearch] = useState('');
  const [editGameId, setEditGameId] = useState<string>(() => gamesCatalog[0]?.id ?? 'mlbb');
  const [editTitle, setEditTitle] = useState('');
  const [editBannerSubtitle, setEditBannerSubtitle] = useState('');
  const [editCategoryLabel, setEditCategoryLabel] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editPackages, setEditPackages] = useState<ItemPackage[]>([]);
  const [catalogSectionFilter, setCatalogSectionFilter] = useState<string>('ALL');
  const [productSearch, setProductSearch] = useState('');
  const [expandedServerIdx, setExpandedServerIdx] = useState<number | null>(null);
  const [draggedPkgIdx, setDraggedPkgIdx] = useState<number | null>(null);
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [syncingMmkCatalog, setSyncingMmkCatalog] = useState(false);
  const [syncingSoCatalog, setSyncingSoCatalog] = useState(false);
  const [bulkApplyingAll, setBulkApplyingAll] = useState(false);
  const [uploadingIconKey, setUploadingIconKey] = useState<string | null>(null);
  const [hasUnsavedCatalog, setHasUnsavedCatalog] = useState(false);

  // Percentage Price Adjuster state
  const [percentValue, setPercentValue] = useState<string>('5');
  const [roundingStep, setRoundingStep] = useState<1 | 10 | 100>(10);
  const [undoPackagesBackup, setUndoPackagesBackup] = useState<ItemPackage[] | null>(null);

  const activeCatalogGame = useMemo(
    () => gamesCatalog.find((g) => g.id === editGameId) ?? gamesCatalog[0],
    [editGameId, gamesCatalog]
  );

  const baseDefaultPackagesById = useMemo(() => {
    const baseGame = GAME_PRODUCTS.find((g) => g.id === editGameId);
    const map = new Map<string, number>();
    baseGame?.packages.forEach((p) => map.set(p.id, p.priceMmk));
    return map;
  }, [editGameId]);

  const catalogSections = useMemo(() => {
    const list: string[] = [];
    for (const p of editPackages) {
      if (p.section && !list.includes(p.section)) {
        list.push(p.section);
      }
    }
    return list;
  }, [editPackages]);

  useEffect(() => {
    if (!activeCatalogGame) return;
    setEditGameId(activeCatalogGame.id);
    setEditTitle(activeCatalogGame.title);
    setEditBannerSubtitle(activeCatalogGame.bannerSubtitle);
    setEditCategoryLabel(activeCatalogGame.categoryLabel);
    setEditImageUrl(activeCatalogGame.imageUrl ?? '');
    setEditPackages(
      activeCatalogGame.packages.map((p) => ({
        ...p,
        serverPrices: p.serverPrices ? { ...p.serverPrices } : undefined,
      }))
    );
    setUndoPackagesBackup(null);
    setHasUnsavedCatalog(false);
    setProductSearch('');
    setCatalogSectionFilter('ALL');
    setExpandedServerIdx(null);
  }, [activeCatalogGame]);

  const loadDashboard = useCallback(async () => {
    setLoadingDash(true);
    try {
      const [data, vStats] = await Promise.all([
        fetchAdminDashboardFromFirestore(),
        fetchAdminVoucherStats(),
      ]);
      setDashboard(data);
      setVoucherStats(vStats);
    } catch {
      onToast('error', 'Firestore Admin Data ဖတ်ယူ၍မရပါ');
    } finally {
      setLoadingDash(false);
    }
  }, [onToast]);

  // Real-time Firestore listener so incoming customer orders & wallet top-ups stream instantly
  useEffect(() => {
    if (!isAdmin || !passcodeUnlocked) return;
    setLoadingDash(true);
    void fetchAdminVoucherStats().then(setVoucherStats);
    const unsub = subscribeAdminDashboard(
      (data) => {
        setDashboard(data);
        setLoadingDash(false);
      },
      () => {
        setLoadingDash(false);
      }
    );
    return () => unsub();
  }, [isAdmin, passcodeUnlocked]);

  const dashboardRef = useRef<FirestoreAdminDashboard | null>(null);
  dashboardRef.current = dashboard;

  // Automatically execute Telegram Bot inline button actions (Processing / Success / Reject / Cancel)
  useEffect(() => {
    if (!isAdmin || !passcodeUnlocked) return;
    let busy = false;
    let active = true;

    const processBotQueue = async () => {
      if (busy || !active) return;
      const snap = dashboardRef.current;
      if (!snap) return;
      busy = true;
      try {
        const actions = await fetchPendingTelegramActions();
        for (const act of actions) {
          if (!active) break;
          try {
            if (act.kind === 'topup') {
              const tx = snap.transactions.find((t) => t.id === act.refId);
              if (!tx) {
                await ackPendingTelegramAction(act.actionId, false, `Top-up ${act.refId} not found`);
                continue;
              }
              if (act.targetStatus === 'Processing') {
                await markTopUpProcessingInFirestore(tx.id);
              } else if (act.targetStatus === 'Completed') {
                await approveTopUpInFirestore(tx);
              } else if (act.targetStatus === 'Rejected') {
                await rejectTopUpInFirestore(tx, 'Telegram Bot မှ ငြင်းပယ်လိုက်သည်');
              }
              await ackPendingTelegramAction(act.actionId, true);
              playTopUpSuccessSound();
              onToast(
                'success',
                `Telegram Sync: ${tx.id}`,
                `Wallet Top-Up အခြေအနေကို ${act.targetStatus} သို့ ပြောင်းပြီးပါပြီ။`
              );
            } else if (act.kind === 'support') {
              await ackPendingTelegramAction(act.actionId, true);
              playNotificationSound();
              onToast(
                'success',
                `Support Ticket: ${act.refId}`,
                `Telegram Bot မှ ${act.targetStatus} အဖြစ် မှတ်သားပြီးပါပြီ။`
              );
            } else {
              const ord = snap.orders.find((o) => o.id === act.refId);
              if (!ord) {
                await ackPendingTelegramAction(act.actionId, false, `Order ${act.refId} not found`);
                continue;
              }
              if (act.targetStatus === 'Processing' || act.targetStatus === 'Delivered') {
                await updateOrderStatusInFirestore(ord.id, act.targetStatus);
              } else if (act.targetStatus === 'Cancelled') {
                await cancelOrderAndRefundInFirestore(
                  ord,
                  'Telegram Bot မှ ပယ်ဖျက်ငွေပြန်အမ်းလိုက်သည်'
                );
              }
              await ackPendingTelegramAction(act.actionId, true);
              playTopUpSuccessSound();
              onToast(
                'success',
                `Telegram Sync: ${ord.id}`,
                `Order အခြေအနေကို ${act.targetStatus} သို့ ပြောင်းပြီးပါပြီ။`
              );
            }
          } catch (err) {
            await ackPendingTelegramAction(
              act.actionId,
              false,
              err instanceof Error ? err.message.slice(0, 120) : 'Update failed'
            );
          }
        }
      } catch {
        // Transient network/restart failure; silently retry on the next poll interval.
      } finally {
        busy = false;
      }
    };

    const timer = window.setInterval(() => {
      void processBotQueue();
    }, 8000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isAdmin, passcodeUnlocked, onToast]);

  const loadFreshCapturedChallenge = useCallback(async () => {
    setLoadingChallenge(true);
    setPointerEventsCount(0);
    setSliderPct(10);
    setHoneypotWebsite('');
    try {
      const challenge = await fetchCapturedChallenge();
      setCapturedChallenge(challenge);
    } catch {
      setCapturedChallenge(null);
    } finally {
      setLoadingChallenge(false);
    }
  }, []);

  // Every time Admin Panel button is clicked (entryNonce increments), force Passcode entry
  useEffect(() => {
    setPasscodeUnlocked(false);
    setPasscodeInput('');
    setPasscodeError('');
    setShowPasscodeReset(false);
    setPasscodeResetNotice('');
    setPasscodeResetCode('');
    setNewPasscodeInput('');
    setConfirmPasscodeInput('');
  }, [entryNonce]);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      setCheckingAdmin(true);
      setAuthError('');
      try {
        const [isAdminIdentity, sessionStatus] = await Promise.all([
          checkIsAdminUser(firebaseUser),
          firebaseUser ? fetchAdminSessionStatus() : Promise.resolve({ authenticated: false }),
        ]);
        if (!active) return;
        const unlockedSession = isAdminIdentity && sessionStatus.authenticated;
        setIsAdmin(unlockedSession);
        setCheckingAdmin(false);
        if (unlockedSession) {
          // Always require Passcode entry before loading dashboard
        } else {
          setPasscodeUnlocked(false);
          setDashboard(null);
          void loadFreshCapturedChallenge();
        }
      } catch {
        if (!active) return;
        setIsAdmin(false);
        setPasscodeUnlocked(false);
        setCheckingAdmin(false);
        setDashboard(null);
        void loadFreshCapturedChallenge();
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [firebaseUser, loadFreshCapturedChallenge]);

  const handleVerifyCaptured = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!capturedChallenge) {
      await loadFreshCapturedChallenge();
      return;
    }
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await verifyCapturedChallenge({
        challengeToken: capturedChallenge.challengeToken,
        sliderPct,
        pointerEventsCount,
        website: honeypotWebsite,
      });
      setCapturedToken(res.capturedToken);
      setGatePasscodeInput('');
      setPasscodeGateToken('');
      setGateStage('passcode');
      playNotificationSound();
      onToast(
        'success',
        'CAPTURED Security စစ်ဆေးမှု အောင်မြင်ပါသည်',
        'Admin Passcode ထည့်သွင်း၍ Google Login သို့ ဆက်သွားပါ'
      );
    } catch (err) {
      playErrorSound();
      setAuthError(
        err instanceof Error
          ? err.message
          : 'CAPTURED Security စစ်ဆေးမှု မအောင်မြင်ပါ။ ထပ်မံဆွဲကြည့်ပါ။'
      );
      await loadFreshCapturedChallenge();
    } finally {
      setAuthLoading(false);
    }
  };

  const submitGatePasscode = async (rawCode: string) => {
    setAuthError('');
    const trimmed = rawCode.trim();
    if (trimmed.length < 4) {
      playErrorSound();
      setGatePasscodeShakeKey((k) => k + 1);
      setAuthError('Admin Passcode အနည်းဆုံး ၄ လုံး ထည့်သွင်းပါ။');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await verifyAdminPasscodeGate({
        capturedToken,
        passcode: trimmed,
      });
      setPasscodeGateToken(res.passcodeGateToken);
      setGatePasscodeInput('');
      setGateStage('google');
      playNotificationSound();
      onToast(
        'success',
        'Admin Passcode မှန်ကန်ပါသည်',
        'Google ဖြင့် ဝင်ရောက်ရန် ခလုတ်ကို နှိပ်ပါ'
      );
    } catch (err) {
      playErrorSound();
      setGatePasscodeShakeKey((k) => k + 1);
      setGatePasscodeInput('');
      setAuthError(
        err instanceof Error ? err.message : 'Admin Passcode မှားယွင်းနေပါသည်။'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyPasscodeGate = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitGatePasscode(gatePasscodeInput);
  };

  const handleGoogleAdminLogin = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const user = await signInWithGoogle();
      const idToken = await user.getIdToken();
      await verifyAdminGoogleSession({
        passcodeGateToken,
        idToken,
      });
      setIsAdmin(true);
      setPasscodeUnlocked(true);
      setPasscodeInput('');
      setPasscodeError('');
      setPasscodeGateToken('');
      setCapturedToken('');
      playTopUpSuccessSound();
      onToast('success', 'Admin Panel ဝင်ရောက်မှု အောင်မြင်ပါတယ်');
      await loadDashboard();
    } catch (err) {
      playErrorSound();
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('missing-initial-state') || msg.includes('popup')) {
        setShowWebViewFallback(true);
        setAuthError(
          'Android App (WebView) တွင် Google Popup ပိတ်နေပါက အောက်ပါ Direct Gmail & Password ဖြင့် ဝင်ရောက်နိုင်ပါသည်။'
        );
      } else {
        setAuthError(
          msg || 'Admin ခွင့်ပြုချက်ရှိသော Google Account မဟုတ်ပါ။'
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanEmail = adminEmailInput.trim().toLowerCase();
    if (!cleanEmail.includes('@') || adminPasswordInput.length < 6) {
      playErrorSound();
      setAuthError('Admin Gmail နှင့် Password (အနည်းဆုံး ၆ လုံး) မှန်ကန်စွာ ထည့်ပါ။');
      return;
    }
    setAuthLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, adminPasswordInput);
      const idToken = await cred.user.getIdToken();
      await verifyAdminGoogleSession({
        passcodeGateToken,
        idToken,
      });
      setIsAdmin(true);
      setPasscodeUnlocked(true);
      setPasscodeInput('');
      setPasscodeError('');
      setPasscodeGateToken('');
      setCapturedToken('');
      playTopUpSuccessSound();
      onToast('success', 'Admin Panel ဝင်ရောက်မှု အောင်မြင်ပါတယ်');
      await loadDashboard();
    } catch (err) {
      playErrorSound();
      setAuthError(
        err instanceof Error ? err.message : 'Admin Gmail သို့မဟုတ် Password မှားယွင်းနေပါသည်။'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const submitUnlockPasscode = async (rawCode: string) => {
    setPasscodeError('');
    const trimmed = rawCode.trim();
    if (trimmed.length < 4) {
      playErrorSound();
      setPasscodeShakeKey((k) => k + 1);
      setPasscodeError('Admin Passcode အနည်းဆုံး ၄ လုံး ထည့်သွင်းပါ။');
      return;
    }
    setPasscodeLoading(true);
    try {
      const idToken = await firebaseUser?.getIdToken();
      await verifyAdminPasscode(trimmed, idToken);
      setPasscodeUnlocked(true);
      setPasscodeInput('');
      playTopUpSuccessSound();
      onToast('success', 'Admin Panel ဝင်ရောက်မှု အောင်မြင်ပါတယ်');
      await loadDashboard();
    } catch (err) {
      playErrorSound();
      setPasscodeShakeKey((k) => k + 1);
      setPasscodeInput('');
      setPasscodeError(
        err instanceof Error ? err.message : 'Admin Passcode မှားယွင်းနေပါသည်။'
      );
    } finally {
      setPasscodeLoading(false);
    }
  };

  const handleUnlockWithPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitUnlockPasscode(passcodeInput);
  };

  const handleRequestPasscodeResetCode = async () => {
    setPasscodeError('');
    setPasscodeResetSending(true);
    try {
      const idToken = await firebaseUser?.getIdToken();
      const res = await requestAdminPasscodeReset(idToken);
      setPasscodeResetNotice(res.notice);
      playNotificationSound();
      onToast(
        'success',
        'Firebase Verification Code ပို့ပြီးပါပြီ',
        `${res.maskedEmail} Inbox ကို စစ်ဆေးပါ`
      );
    } catch (err) {
      playErrorSound();
      setPasscodeError(
        err instanceof Error ? err.message : 'Verification Code ပေးပို့ရာတွင် အမှားရှိနေပါသည်။'
      );
    } finally {
      setPasscodeResetSending(false);
    }
  };

  const handleConfirmPasscodeReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError('');
    const digitsOnly = passcodeResetCode.replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(digitsOnly)) {
      playErrorSound();
      setPasscodeError('Admin Gmail Inbox ထဲသို့ ကျလာသော ဂဏန်း ၆ လုံး Verification Code ထည့်သွင်းပါ။');
      return;
    }
    if (newPasscodeInput.trim().length < 4) {
      playErrorSound();
      setPasscodeError('Passcode အသစ်သည် အနည်းဆုံး ၄ လုံး ရှိရပါမည်။');
      return;
    }
    if (newPasscodeInput.trim() !== confirmPasscodeInput.trim()) {
      playErrorSound();
      setPasscodeError('Passcode အသစ်နှင့် Confirm Passcode တူညီမှု မရှိပါ။');
      return;
    }
    setPasscodeResetSaving(true);
    try {
      const idToken = await firebaseUser?.getIdToken();
      await confirmAdminPasscodeReset(
        {
          code: digitsOnly,
          newPasscode: newPasscodeInput.trim(),
          confirmPasscode: confirmPasscodeInput.trim(),
        },
        idToken
      );
      playTopUpSuccessSound();
      onToast(
        'success',
        'Admin Passcode အသစ် ပြောင်းလဲပြီးပါပြီ',
        'Passcode အသစ်ဖြင့် Admin Panel ကို ဖွင့်လှစ်နိုင်ပါပြီ'
      );
      setShowPasscodeReset(false);
      setPasscodeResetCode('');
      setNewPasscodeInput('');
      setConfirmPasscodeInput('');
      setPasscodeResetNotice('');
      setPasscodeInput('');
    } catch (err) {
      playErrorSound();
      setPasscodeError(
        err instanceof Error ? err.message : 'Passcode ပြောင်းလဲရာတွင် အမှားရှိနေပါသည်။'
      );
    } finally {
      setPasscodeResetSaving(false);
    }
  };

  const handleLogout = async () => {
    await Promise.all([logoutAdminSession(), signOutFirebase()]);
    setIsAdmin(false);
    setPasscodeUnlocked(false);
    setPasscodeInput('');
    setPasscodeError('');
    setShowPasscodeReset(false);
    setDashboard(null);
    setCapturedToken('');
    setPasscodeGateToken('');
    setGatePasscodeInput('');
    setGateStage('captured');
    void loadFreshCapturedChallenge();
    onToast('info', 'Admin Account မှ ထွက်လိုက်ပါပြီ');
  };

  const handleOpenUserDetail = async (
    u: UserAccount & { uid: string; walletBalance: number }
  ) => {
    setSelectedUserDetail(u);
    setSelectedUserPii(null);
    setUserPiiError('');
    setLoadingUserPii(true);
    try {
      const pii = await fetchUserPrivateInfoForAdmin(u.uid);
      setSelectedUserPii(pii);
    } catch (err) {
      setUserPiiError(
        err instanceof Error ? err.message : 'User Private Information ဖတ်ယူ၍မရပါ။'
      );
    } finally {
      setLoadingUserPii(false);
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      playNotificationSound();
      onToast('info', `${label} Copy ယူပြီးပါပြီ`, text);
    } catch {
      onToast('error', 'Clipboard သို့ Copy ယူ၍မရပါ');
    }
  };

  const handleApproveTopUp = async (tx: WalletTransaction & { uid: string }) => {
    if (!tx.uid) {
      onToast('error', 'User UID မတွေ့ရှိပါ');
      return;
    }
    const rawCustom = approveAmounts[tx.id];
    const parsedCustom =
      rawCustom !== undefined && rawCustom.trim() !== '' ? Number(rawCustom) : tx.amountMmk;
    if (!Number.isFinite(parsedCustom) || parsedCustom < 100) {
      playErrorSound();
      onToast('error', 'အတည်ပြုပမာဏသည် အနည်းဆုံး ၁၀၀ ကျပ် ဖြစ်ရပါမည်');
      return;
    }

    setActionTxId(tx.id);
    try {
      const credited = await approveTopUpInFirestore(tx, parsedCustom);
      playTopUpSuccessSound();
      onToast(
        'wallet',
        `${credited.toLocaleString()} Ks အတည်ပြုပြီးပါပြီ`,
        `${tx.userName || tx.accountId || ''} Wallet ထဲသို့ ထည့်သွင်းပေးပြီးပါပြီ`
      );
      await loadDashboard();
    } catch {
      playErrorSound();
      onToast('error', 'Approve လုပ်၍မရပါ');
    } finally {
      setActionTxId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingTx || !rejectingTx.uid) return;
    setActionTxId(rejectingTx.id);
    try {
      await rejectTopUpInFirestore(rejectingTx, rejectReason);
      playNotificationSound();
      onToast('info', `Transaction ${rejectingTx.id} ကို ငြင်းပယ်ပြီးပါပြီ`);
      setRejectingTx(null);
      await loadDashboard();
    } catch {
      playErrorSound();
      onToast('error', 'Reject လုပ်၍မရပါ');
    } finally {
      setActionTxId(null);
    }
  };

  const handleConfirmCancelTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingTx || !cancellingTx.uid) return;
    setActionTxId(cancellingTx.id);
    try {
      await cancelApprovedTopUpInFirestore(cancellingTx, cancelTxReason);
      playNotificationSound();
      onToast(
        'info',
        `Top-Up ${cancellingTx.id} ကို Cancel လုပ်ပြီးပါပြီ`,
        `Wallet မှ ${cancellingTx.amountMmk.toLocaleString()} Ks ပြန်နုတ်ယူပြီးပါပြီ`
      );
      setCancellingTx(null);
      await loadDashboard();
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : '24h Cancel ပြုလုပ်၍မရပါ');
    } finally {
      setActionTxId(null);
    }
  };

  const handleToggleOrderStatus = async (
    order: OrderRecord & { uid: string; userName?: string }
  ) => {
    if (order.status === 'Cancelled') return;
    const nextStatus = order.status === 'Processing' ? 'Delivered' : 'Processing';
    setActionOrderId(order.id);
    try {
      await updateOrderStatusInFirestore(order.id, nextStatus);
      playNotificationSound();
      onToast('info', `Order ${order.id} Status → ${nextStatus}`);
      await loadDashboard();
    } catch {
      playErrorSound();
      onToast('error', 'Order Status ပြောင်း၍မရပါ');
    } finally {
      setActionOrderId(null);
    }
  };

  const handleConfirmCancelOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingOrder) return;
    setActionOrderId(cancellingOrder.id);
    try {
      await cancelOrderAndRefundInFirestore(cancellingOrder, cancelOrderReason);
      playNotificationSound();
      onToast(
        'success',
        `Order ${cancellingOrder.id} ကို Cancel & Refund လုပ်ပြီးပါပြီ`,
        `${cancellingOrder.priceMmk.toLocaleString()} Ks ကို User Wallet သို့ ပြန်အမ်းပြီးပါပြီ`
      );
      setCancellingOrder(null);
      await loadDashboard();
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Order Cancel လုပ်၍မရပါ');
    } finally {
      setActionOrderId(null);
    }
  };

  const handlePublishUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (updateTitle.trim().length < 3 || updateBody.trim().length < 5) {
      playErrorSound();
      onToast('error', 'ခေါင်းစဉ်နှင့် အကြောင်းအရာ ပြည့်စုံစွာ ထည့်သွင်းပါ');
      return;
    }

    setPublishingUpdate(true);
    try {
      await publishAnnouncementInFirestore(updateType, updateTitle, updateBody);
      setUpdateTitle('');
      setUpdateBody('');
      playNotificationSound();
      onToast('success', 'Update သတင်းအသစ် Firestore သို့ တင်ပြီးပါပြီ');
      await loadDashboard();
    } catch {
      playErrorSound();
      onToast('error', 'သတင်းတင်၍မရပါ');
    } finally {
      setPublishingUpdate(false);
    }
  };

  const handleDeleteUpdate = async (id: string) => {
    try {
      await deleteAnnouncementInFirestore(id);
      onToast('info', 'Update သတင်းကို ဖျက်ပြီးပါပြီ');
      await loadDashboard();
    } catch {
      onToast('error', 'ဖျက်၍မရပါ');
    }
  };

  const handleSeedUpdates = async () => {
    try {
      await seedDefaultAnnouncementsInFirestore();
      playNotificationSound();
      onToast('success', 'မူလ Update သတင်း ၄ ခုကို Firestore ထဲသို့ ထည့်သွင်းပြီးပါပြီ');
      await loadDashboard();
    } catch {
      onToast('error', 'Seed ပြုလုပ်၍မရပါ');
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!removingUser) return;
    setDeletingUserUid(removingUser.uid);
    try {
      await deleteUserAccountInFirestore(removingUser.uid);
      playNotificationSound();
      onToast(
        'info',
        `Member ${removingUser.name} ကို ဖယ်ရှားပြီးပါပြီ`,
        `ID #${removingUser.accountId}`
      );
      setRemovingUser(null);
      await loadDashboard();
    } catch {
      playErrorSound();
      onToast('error', 'Member အကောင့် ဖျက်သိမ်း၍မရပါ');
    } finally {
      setDeletingUserUid(null);
    }
  };

  const handleConfirmPurgeRecords = async () => {
    if (!purgeModalScope || purgeConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setPurgingRecords(true);
    try {
      const result = await purgeRecordsByAdmin(purgeModalScope);
      playNotificationSound();
      const summaryParts: string[] = [];
      if (purgeModalScope === 'orders' || purgeModalScope === 'all') {
        summaryParts.push(`Orders ${result.deletedOrders}`);
      }
      if (purgeModalScope === 'payments' || purgeModalScope === 'all') {
        summaryParts.push(`Payments ${result.deletedTopUps} · Ref Locks ${result.deletedTopUpRefs}`);
      }
      onToast(
        'success',
        'ရွေးချယ်ထားသော မှတ်တမ်းများ အကုန်ဖျက်ပြီးပါပြီ',
        summaryParts.join(' | ')
      );
      setPurgeModalScope(null);
      setPurgeConfirmText('');
      await loadDashboard();
    } catch (err) {
      playErrorSound();
      onToast(
        'error',
        'မှတ်တမ်းများ ဖျက်သိမ်း၍မရပါ',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setPurgingRecords(false);
    }
  };

  const handleReplySupportTicket = async (
    ticket: SupportTicket,
    status: 'Replied' | 'Resolved'
  ) => {
    const draft = (ticketReplies[ticket.id] ?? ticket.adminReply ?? '').trim();
    if (draft.length < 2) {
      playErrorSound();
      onToast('error', 'ပြန်ကြားချက် စာသား အနည်းဆုံး ၂ လုံး ထည့်သွင်းပါ');
      return;
    }
    setReplyingTicketId(ticket.id);
    try {
      await replyToSupportTicketInFirestore({
        ticketId: ticket.id,
        ticketUid: ticket.uid,
        orderId: ticket.orderId,
        replyText: draft,
        status,
        adminEmail: firebaseUser?.email || 'hjngameshop@gmail.com',
      });
      playTopUpSuccessSound();
      onToast('success', `Ticket ${ticket.id} (${status}) ပြန်ကြားပြီးပါပြီ`);
      await loadDashboard();
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Ticket ပြန်ကြား၍မရပါ');
    } finally {
      setReplyingTicketId(null);
    }
  };

  const escapeCsvCell = (val: unknown): string => {
    const str = String(val ?? '').replace(/\r?\n/g, ' ');
    if (/[",]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const downloadCsvWithBom = (filename: string, headers: string[], rows: unknown[][]) => {
    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n');
    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportOrdersCsv = () => {
    const list = dashboard?.orders ?? [];
    if (list.length === 0) {
      onToast('info', 'Export လုပ်ရန် Order မှတ်တမ်း မရှိသေးပါ');
      return;
    }
    const headers = [
      'Order ID',
      'Date',
      'User Name',
      'Account ID',
      'Game',
      'Package',
      'Qty',
      'Price MMK',
      'Cost MMK',
      'Profit MMK',
      'Promo Code',
      'Voucher Code',
      'Flash Sale ID',
      'Player ID',
      'Server / Zone',
      'Player Name',
      'Status',
    ];
    const rows = list.map((o) => [
      o.id,
      o.createdAt,
      o.userName || '',
      o.accountId || '',
      o.gameTitle,
      o.packageLabel,
      o.quantity,
      o.priceMmk,
      o.costMmk ?? '',
      typeof o.costMmk === 'number' && o.status !== 'Cancelled' ? o.priceMmk - o.costMmk : 0,
      o.promoCode || '',
      o.voucherCode || '',
      o.flashSaleId || '',
      o.playerId,
      o.zoneId || o.serverRegion || '',
      o.playerName || '',
      o.status,
    ]);
    const dayKey = getMmtDayKey();
    downloadCsvWithBom(`hjn-orders-${dayKey}.csv`, headers, rows);
    playNotificationSound();
    onToast('success', `Orders CSV (${list.length} rows) Download ပြီးပါပြီ`);
  };

  const handleExportTopUpsCsv = () => {
    const list = dashboard?.transactions ?? [];
    if (list.length === 0) {
      onToast('info', 'Export လုပ်ရန် Top-Up မှတ်တမ်း မရှိသေးပါ');
      return;
    }
    const headers = [
      'Tx ID',
      'Date',
      'User Name',
      'Account ID',
      'Method',
      'Amount MMK',
      'Original Amount MMK',
      'Reference Code',
      'Status',
      'Reject Reason',
    ];
    const rows = list.map((t) => [
      t.id,
      t.createdAt,
      t.userName || '',
      t.accountId || '',
      t.method,
      t.amountMmk,
      t.originalAmountMmk ?? '',
      t.referenceCode,
      t.status,
      t.rejectReason || '',
    ]);
    const dayKey = getMmtDayKey();
    downloadCsvWithBom(`hjn-topups-${dayKey}.csv`, headers, rows);
    playNotificationSound();
    onToast('success', `Top-Ups CSV (${list.length} rows) Download ပြီးပါပြီ`);
  };

  const prepareIconDataUrl = async (file: File): Promise<string> => {
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('File read failed'));
      reader.readAsDataURL(file);
    });

    return new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const { width, height } = img;
        if (width <= maxDim && height <= maxDim && file.size <= 450_000) {
          resolve(rawDataUrl);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const outMime = file.type === 'image/png' ? 'image/png' : 'image/webp';
        const optimized = canvas.toDataURL(outMime, 0.9);
        resolve(optimized.length < rawDataUrl.length ? optimized : rawDataUrl);
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
  };

  const handleUploadIconFile = async (
    file: File | undefined,
    targetKey: string,
    onUrlReady: (url: string) => void
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      playErrorSound();
      onToast('error', 'PNG, JPG သို့မဟုတ် WEBP ပုံဖိုင်ကိုသာ ရွေးချယ်ပါ');
      return;
    }
    setUploadingIconKey(targetKey);
    try {
      const dim = targetKey === 'game-cover' ? 1024 : 512;
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: dim,
        maxHeight: dim,
        quality: 0.86,
      });
      const { url, provider } = await uploadCatalogIconToStorage(editGameId, dataUrl, file.name);
      onUrlReady(url);
      setHasUnsavedCatalog(true);
      playNotificationSound();
      onToast(
        'success',
        provider === 'cloud'
          ? 'Cloud Storage သို့ Upload တင်ပြီးပါပြီ'
          : 'Server Storage သို့ Upload တင်ပြီးပါပြီ',
        'အတည်ပြုသိမ်းဆည်းရန် Confirm & Save ကို နှိပ်ပါ'
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Image Upload မအောင်မြင်ပါ');
    } finally {
      setUploadingIconKey(null);
    }
  };

  const handlePackageFieldChange = <K extends keyof ItemPackage>(
    idx: number,
    key: K,
    value: ItemPackage[K]
  ) => {
    setHasUnsavedCatalog(true);
    setEditPackages((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [key]: value };
      return next;
    });
  };

  const handleServerPriceChange = (pkgIdx: number, serverName: string, rawVal: string) => {
    setHasUnsavedCatalog(true);
    setEditPackages((prev) => {
      const next = [...prev];
      const existing = { ...(next[pkgIdx].serverPrices ?? {}) };
      const parsed = Math.round(Number(rawVal));
      if (!rawVal.trim() || !Number.isFinite(parsed) || parsed < 100) {
        delete existing[serverName];
      } else {
        existing[serverName] = Math.min(50_000_000, parsed);
      }
      next[pkgIdx] = {
        ...next[pkgIdx],
        serverPrices: Object.keys(existing).length > 0 ? existing : undefined,
      };
      return next;
    });
  };

  const movePackageRow = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= editPackages.length ||
      toIdx >= editPackages.length
    ) {
      return;
    }
    setHasUnsavedCatalog(true);
    setEditPackages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleAddPackageRow = () => {
    const firstSection =
      catalogSectionFilter !== 'ALL'
        ? catalogSectionFilter
        : editPackages[0]?.section || 'Packages';
    const defaultArt = editPackages[0]?.artType || 'diamond-small';
    setHasUnsavedCatalog(true);
    setProductSearch('');
    setEditPackages((prev) => [
      {
        id: `${editGameId}-item-${Date.now().toString(36)}`,
        section: firstSection,
        label: 'New Item Product',
        subLabel: '24/7 Self-Service Top-Up',
        priceMmk: 5000,
        costMmk: 4500,
        artType: defaultArt,
      },
      ...prev,
    ]);
  };

  const handleRemovePackageRow = (idx: number) => {
    if (editPackages.length <= 1) {
      playErrorSound();
      onToast('error', 'အနည်းဆုံး Item Product (၁) ခု ရှိရပါမည်');
      return;
    }
    setHasUnsavedCatalog(true);
    setEditPackages((prev) => prev.filter((_, i) => i !== idx));
  };

  const parsedPercent = Number(percentValue);
  const isValidPercent =
    Number.isFinite(parsedPercent) &&
    parsedPercent >= -90 &&
    parsedPercent <= 500 &&
    parsedPercent !== 0;

  const handleApplyPercentToSelectedGame = () => {
    if (!isValidPercent) {
      playErrorSound();
      onToast('error', '-90% မှ +500% အတွင်း ရာခိုင်နှုန်း မှန်ကန်စွာ ထည့်ပါ');
      return;
    }
    setUndoPackagesBackup(editPackages.map((p) => ({ ...p })));
    setEditPackages((prev) =>
      prev.map((p) => ({
        ...p,
        priceMmk: computeAdjustedPrice(p.priceMmk, parsedPercent, roundingStep),
      }))
    );
    setHasUnsavedCatalog(true);
    playNotificationSound();
    onToast(
      'info',
      `${editTitle || editGameId} ဈေးနှုန်းများကို ${parsedPercent > 0 ? '+' : ''}${parsedPercent}% ချိန်ညှိပြီးပါပြီ`,
      'အတည်ပြုရန် အပေါ် Bar ရှိ Confirm & Save ကို နှိပ်ပါ'
    );
  };

  const handleUndoPercentAdjustment = () => {
    if (!undoPackagesBackup) return;
    setEditPackages(undoPackagesBackup);
    setUndoPackagesBackup(null);
    onToast('info', 'ရာခိုင်နှုန်း မပြောင်းမီ မူလဈေးနှုန်းများသို့ ပြန်ပြောင်းပြီးပါပြီ');
  };

  const handleBulkApplyPercentAllGames = async () => {
    if (!isValidPercent) {
      playErrorSound();
      onToast('error', '-90% မှ +500% အတွင်း ရာခိုင်နှုန်း မှန်ကန်စွာ ထည့်ပါ');
      return;
    }
    setBulkApplyingAll(true);
    try {
      for (const game of gamesCatalog) {
        const currentPkgs = game.id === editGameId ? editPackages : game.packages;
        const nextPkgs = currentPkgs.map((p) => ({
          ...p,
          priceMmk: computeAdjustedPrice(p.priceMmk, parsedPercent, roundingStep),
        }));
        await saveCatalogOverrideInFirestore({
          gameId: game.id,
          title: game.id === editGameId ? editTitle.trim() || game.title : game.title,
          bannerSubtitle:
            game.id === editGameId
              ? editBannerSubtitle.trim() || game.bannerSubtitle
              : game.bannerSubtitle,
          categoryLabel:
            game.id === editGameId
              ? editCategoryLabel.trim() || game.categoryLabel
              : game.categoryLabel,
          category: game.category,
          imageUrl:
            game.id === editGameId ? editImageUrl.trim() || undefined : game.imageUrl,
          mmkSlug: game.mmkSlug,
          autoSyncMmk: game.autoSyncMmk,
          packages: nextPkgs,
        });
      }
      setHasUnsavedCatalog(false);
      setUndoPackagesBackup(null);
      playTopUpSuccessSound();
      onToast(
        'success',
        `Game ${gamesCatalog.length} ခုလုံး၏ ဈေးနှုန်းများကို ${parsedPercent > 0 ? '+' : ''}${parsedPercent}% ပြောင်းလဲသိမ်းဆည်းပြီးပါပြီ`
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Game အားလုံး % ပြောင်း၍မရပါ');
    } finally {
      setBulkApplyingAll(false);
    }
  };

  const handleSyncSingleGameMmk = async () => {
    if (!activeCatalogGame) return;
    setSyncingMmkCatalog(true);
    try {
      const res = await syncGameWithMmkShop({
        gameId: editGameId,
        slug: resolveMmkSlug(editGameId, activeCatalogGame.mmkSlug),
        force: true,
      });
      const syncedPkgs: ItemPackage[] = res.override.packages.map((p) => ({
        ...p,
        artType: (p.artType as ItemArtType) || 'diamond-small',
      }));
      const nextImage = editImageUrl.trim() || res.override.imageUrl || activeCatalogGame.imageUrl || '';
      setEditPackages(syncedPkgs);
      if (nextImage) setEditImageUrl(nextImage);
      await saveCatalogOverrideInFirestore({
        gameId: editGameId,
        title: editTitle.trim() || activeCatalogGame.title,
        bannerSubtitle: editBannerSubtitle.trim() || activeCatalogGame.bannerSubtitle,
        categoryLabel: editCategoryLabel.trim() || activeCatalogGame.categoryLabel,
        category: activeCatalogGame.category,
        imageUrl: nextImage || undefined,
        mmkSlug: res.slug,
        autoSyncMmk: true,
        packages: syncedPkgs,
      });
      setHasUnsavedCatalog(false);
      playTopUpSuccessSound();
      onToast(
        'success',
        `${activeCatalogGame.title} · MMK Tiered Auto-Sync ပြီးပါပြီ`,
        `Matched ${res.matchedCount}/${syncedPkgs.length} items · Price changes: ${res.changes.length}`
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Partner Tiered Sync မအောင်မြင်ပါ');
    } finally {
      setSyncingMmkCatalog(false);
    }
  };

  const handleSyncSingleGameSo = async () => {
    if (!activeCatalogGame) return;
    setSyncingSoCatalog(true);
    try {
      const res = await syncGameWithSupplier({
        gameId: editGameId,
        source: 'sogameshop',
        slug: resolveMmkSlug(editGameId, activeCatalogGame.mmkSlug),
        force: true,
      });
      const syncedPkgs: ItemPackage[] = res.override.packages.map((p) => ({
        ...p,
        artType: (p.artType as ItemArtType) || 'diamond-small',
      }));
      const nextImage = editImageUrl.trim() || res.override.imageUrl || activeCatalogGame.imageUrl || '';
      setEditPackages(syncedPkgs);
      if (nextImage) setEditImageUrl(nextImage);
      await saveCatalogOverrideInFirestore({
        gameId: editGameId,
        title: editTitle.trim() || activeCatalogGame.title,
        bannerSubtitle: editBannerSubtitle.trim() || activeCatalogGame.bannerSubtitle,
        categoryLabel: editCategoryLabel.trim() || activeCatalogGame.categoryLabel,
        category: activeCatalogGame.category,
        imageUrl: nextImage || undefined,
        mmkSlug: res.slug,
        autoSyncMmk: true,
        packages: syncedPkgs,
      });
      setHasUnsavedCatalog(false);
      playTopUpSuccessSound();
      onToast(
        'success',
        `${activeCatalogGame.title} · So Game Shop Sync ပြီးပါပြီ`,
        `Matched ${res.matchedCount}/${syncedPkgs.length} items · Price changes: ${res.changes.length}`
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'So Game Shop Sync မအောင်မြင်ပါ');
    } finally {
      setSyncingSoCatalog(false);
    }
  };

  const handleSaveCatalogOverride = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editTitle.trim()) {
      playErrorSound();
      onToast('error', 'Game Name ကို ထည့်သွင်းပါ');
      return;
    }
    if (editPackages.length === 0) {
      playErrorSound();
      onToast('error', 'အနည်းဆုံး Item Product (၁) ခု ရှိရပါမည်');
      return;
    }
    for (const p of editPackages) {
      if (!p.label.trim() || !Number.isFinite(Number(p.priceMmk)) || Number(p.priceMmk) < 100) {
        playErrorSound();
        onToast('error', 'Product Name နှင့် Price (အနည်းဆုံး 100 Ks) မှန်ကန်စွာ ထည့်ပါ');
        return;
      }
    }

    setSavingCatalog(true);
    try {
      await saveCatalogOverrideInFirestore({
        gameId: editGameId,
        title: editTitle.trim(),
        bannerSubtitle: editBannerSubtitle.trim() || `${editTitle.trim()} Top-Up`,
        categoryLabel: editCategoryLabel.trim(),
        category: activeCatalogGame?.category,
        imageUrl: editImageUrl.trim(),
        mmkSlug: activeCatalogGame?.mmkSlug,
        autoSyncMmk: activeCatalogGame?.autoSyncMmk,
        packages: editPackages.map((p) => ({
          ...p,
          label: p.label.trim(),
          section: p.section.trim() || 'Packages',
          subLabel: p.subLabel.trim() || '24/7 Self-Service Top-Up',
          priceMmk: Math.round(Number(p.priceMmk)),
          ...(p.costMmk !== undefined ? { costMmk: Math.round(Number(p.costMmk)) } : {}),
        })),
      });
      setHasUnsavedCatalog(false);
      setUndoPackagesBackup(null);
      playTopUpSuccessSound();
      onToast(
        'success',
        `${editTitle.trim()} Catalog သိမ်းဆည်းပြီးပါပြီ`,
        'Product နံပါတ်စဉ်၊ Server ဈေးနှုန်းနှင့် Image များ Update ဖြစ်ပါပြီ'
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Catalog သိမ်းဆည်း၍မရပါ');
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleResetCatalogOverride = async () => {
    setSavingCatalog(true);
    try {
      await deleteCatalogOverrideInFirestore(editGameId);
      setHasUnsavedCatalog(false);
      setUndoPackagesBackup(null);
      playNotificationSound();
      onToast('info', 'မူလ Game Settings & Prices သို့ ပြန်လည်သတ်မှတ်ပြီးပါပြီ');
    } catch {
      playErrorSound();
      onToast('error', 'Reset ပြုလုပ်၍မရပါ');
    } finally {
      setSavingCatalog(false);
    }
  };

  const isReorderEnabled = catalogSectionFilter === 'ALL' && productSearch.trim() === '';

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

  const filteredOrders = useMemo(() => {
    const orders = dashboard?.orders ?? [];
    const q = orderSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.gameTitle.toLowerCase().includes(q) ||
        o.packageLabel.toLowerCase().includes(q) ||
        o.playerId.toLowerCase().includes(q) ||
        (o.userName || '').toLowerCase().includes(q)
    );
  }, [dashboard?.orders, orderSearch]);

  const filteredCatalogGames = useMemo(() => {
    const q = catalogGameSearch.trim().toLowerCase();
    if (!q) return gamesCatalog;
    return gamesCatalog.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.id.toLowerCase().includes(q) ||
        g.currencyName.toLowerCase().includes(q)
    );
  }, [gamesCatalog, catalogGameSearch]);

  const filteredUsers = useMemo(() => {
    const users = dashboard?.users ?? [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.accountId.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [dashboard?.users, userSearch]);

  if (checkingAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-8 pb-16 flex justify-center">
        <div className="p-6 rounded-[24px] apple-glass-surface border border-white/[0.14] flex items-center gap-3 text-sm text-[#FACC15]">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Firebase Admin ခွင့်ပြုချက် စစ်ဆေးနေပါသည်...</span>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    const targetPct = capturedChallenge?.targetPct ?? 55;
    const isNearTarget = Math.abs(sliderPct - targetPct) <= (capturedChallenge?.tolerancePct ?? 7);

    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 pt-8 pb-24">
        <div className="rounded-[30px] apple-glass-surface border border-white/[0.16] overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.65)]">
          <div className="px-6 pt-6 pb-4 flex items-center justify-between gap-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBack}
                aria-label="နောက်သို့"
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-[#F8FAFC]" />
              </button>
              <div>
                <h1 className="font-display text-base font-extrabold tracking-tight text-[#F8FAFC]">
                  HJN Admin Console
                </h1>
                <p className="text-[11px] text-[#94A3B8]">
                  {gateStage === 'captured' && 'Step 1/3 · CAPTURED Security'}
                  {gateStage === 'passcode' && 'Step 2/3 · On-Screen PIN Passcode'}
                  {gateStage === 'google' && 'Step 3/3 · Verified Admin Account'}
                </p>
              </div>
            </div>
            <div className="w-9 h-9 rounded-2xl bg-[#FACC15]/15 border border-[#FACC15]/35 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5 text-[#FACC15]" />
            </div>
          </div>

          {/* 3-Step Apple Segmented Progress Bar */}
          <div className="px-5 pt-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'captured', label: '1. CAPTURED' },
                { id: 'passcode', label: '2. Passcode' },
                { id: 'google', label: '3. Google' },
              ].map((s, idx) => {
                const currentIdx = gateStage === 'captured' ? 0 : gateStage === 'passcode' ? 1 : 2;
                const active = idx === currentIdx;
                const done = idx < currentIdx;
                return (
                  <div
                    key={s.id}
                    className={`py-1.5 px-2 rounded-xl text-center text-[10px] font-bold border ${
                      done
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : active
                        ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                        : 'apple-glass-panel border-white/[0.1] text-[#64748B]'
                    }`}
                  >
                    {done ? `✓ ${s.label}` : s.label}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-5 space-y-4">
            {authError && (
              <div
                role="alert"
                className="p-3 rounded-2xl bg-red-500/12 border border-red-500/30 flex items-start gap-2 text-xs text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            {/* STAGE 1: CAPTURED SECURITY SYSTEM */}
            {gateStage === 'captured' && (
              <form onSubmit={handleVerifyCaptured} className="space-y-4">
                <div className="p-3.5 rounded-2xl apple-glass-panel border border-yellow-400/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>CAPTURED Security System</span>
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    Bot မဟုတ်ကြောင်း စစ်ဆေးရန် အဝါရောင် Shield ခလုတ်ကို Target အကွက်ထဲသို့
                    ကိုယ်တိုင်ဆွဲထည့်၍ ကျော်ဖြတ်ပါ။
                  </p>
                </div>

                {/* Hidden Anti-Bot Honeypot Field */}
                <input
                  type="text"
                  name="website"
                  value={honeypotWebsite}
                  onChange={(e) => setHoneypotWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="sr-only"
                />

                <div className="p-4 rounded-2xl bg-black/50 border border-white/[0.12] space-y-3">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#94A3B8]">
                      Target Zone: <strong className="text-[#FACC15]">{targetPct}%</strong>
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        isNearTarget ? 'text-emerald-400' : 'text-[#CBD5E1]'
                      }`}
                    >
                      Position: {sliderPct}%
                    </span>
                  </div>

                  {/* Interactive Visual Alignment Track */}
                  <div className="relative h-12 rounded-2xl bg-white/[0.04] border border-white/[0.12] overflow-hidden select-none">
                    {/* Server-Signed Target Cutout Slot */}
                    <div
                      aria-hidden="true"
                      className={`absolute top-1.5 bottom-1.5 w-10 -translate-x-1/2 rounded-xl border-2 border-dashed transition-colors ${
                        isNearTarget
                          ? 'bg-emerald-500/20 border-emerald-400'
                          : 'bg-yellow-400/10 border-[#FACC15]/70'
                      }`}
                      style={{ left: `${targetPct}%` }}
                    />

                    {/* Draggable Shield Marker */}
                    <div
                      aria-hidden="true"
                      className={`absolute top-1.5 bottom-1.5 w-10 -translate-x-1/2 rounded-xl flex items-center justify-center shadow-lg transition-colors pointer-events-none ${
                        isNearTarget
                          ? 'bg-emerald-400 text-[#06070A]'
                          : 'apple-glass-yellow text-[#06070A]'
                      }`}
                      style={{ left: `${sliderPct}%` }}
                    >
                      <ShieldCheck className="w-5 h-5" />
                    </div>

                    <input
                      type="range"
                      min={5}
                      max={95}
                      value={sliderPct}
                      disabled={loadingChallenge}
                      aria-label="CAPTURED Security Shield Slider"
                      onPointerDown={() => setPointerEventsCount((c) => c + 1)}
                      onPointerMove={() => setPointerEventsCount((c) => c + 1)}
                      onTouchStart={() => setPointerEventsCount((c) => c + 1)}
                      onTouchMove={() => setPointerEventsCount((c) => c + 1)}
                      onChange={(e) => {
                        setPointerEventsCount((c) => c + 1);
                        setSliderPct(Number(e.target.value));
                      }}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-grab active:cursor-grabbing"
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-[#94A3B8]">
                    <span>
                      {isNearTarget
                        ? '✓ Target နေရာ ကိုက်ညီပါပြီ — Verify နှိပ်ပါ'
                        : 'Shield ကို ဘယ်/ညာ ဆွဲ၍ Dashed Box ထဲ တည့်ပါ'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void loadFreshCapturedChallenge()}
                      className="text-[#FACC15] hover:underline cursor-pointer"
                    >
                      Refresh
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading || loadingChallenge}
                  className="w-full py-3 min-h-[44px] rounded-full apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
                >
                  {authLoading
                    ? 'စစ်ဆေးနေသည်...'
                    : 'CAPTURED Security အတည်ပြုပြီး Admin Passcode သို့သွားမည်'}
                </button>
              </form>
            )}

            {/* STAGE 2: ADMIN PASSCODE VERIFICATION (ON-SCREEN PIN PAD) */}
            {gateStage === 'passcode' && (
              <div className="space-y-4">
                <div className="text-center space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#FACC15]">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>Enter Admin Passcode</span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    Google Login သို့ ဆက်သွားရန် Admin Passcode ကို နှိပ်၍ အတည်ပြုပါ
                  </p>
                </div>

                {!useTextGatePasscode ? (
                  <PinPad
                    allowVariableLength
                    length={6}
                    minLength={4}
                    maxLength={12}
                    value={gatePasscodeInput}
                    onChange={(val) => {
                      setGatePasscodeInput(val);
                      if (authError) setAuthError('');
                    }}
                    onComplete={(val) => void submitGatePasscode(val)}
                    loading={authLoading}
                    error={authError}
                    shakeKey={gatePasscodeShakeKey}
                    submitLabel="Verify Passcode"
                  />
                ) : (
                  <form onSubmit={handleVerifyPasscodeGate} className="space-y-3">
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="admin-gate-passcode-input"
                        type={showGatePasscodeChars ? 'text' : 'password'}
                        autoFocus
                        value={gatePasscodeInput}
                        onChange={(e) => setGatePasscodeInput(e.target.value)}
                        placeholder="Admin Passcode..."
                        className="w-full pl-10 pr-11 py-3 min-h-[46px] rounded-2xl bg-white/[0.04] border border-white/[0.14] focus:border-[#FACC15] text-base font-mono tracking-widest text-[#F8FAFC] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGatePasscodeChars((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#FACC15] cursor-pointer p-1"
                      >
                        {showGatePasscodeChars ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full py-3 min-h-[44px] rounded-2xl apple-glass-yellow text-sm font-extrabold text-[#06070A] cursor-pointer disabled:opacity-60"
                    >
                      {authLoading ? 'စစ်ဆေးနေသည်...' : 'Verify Passcode'}
                    </button>
                  </form>
                )}

                <div className="flex items-center justify-between gap-2 text-[11px] pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUseTextGatePasscode((v) => !v);
                      setGatePasscodeInput('');
                    }}
                    className="text-[#94A3B8] hover:text-[#FACC15] cursor-pointer"
                  >
                    {useTextGatePasscode ? 'Use PIN Pad' : 'Use Keyboard'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError('');
                      setGateStage('captured');
                      void loadFreshCapturedChallenge();
                    }}
                    className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    ← CAPTURED
                  </button>
                </div>
              </div>
            )}

            {/* STAGE 3: GOOGLE LOGIN PAGE */}
            {gateStage === 'google' && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl apple-glass-panel border border-emerald-400/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>CAPTURED &amp; Admin Passcode Verified</span>
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    Admin Panel ဝင်ရောက်ရန် အောက်ပါ &ldquo;Google ဖြင့် ဝင်ရောက်ရန်&rdquo; ခလုတ်ကို
                    နှိပ်၍ Admin Google Account ဖြင့် ဝင်ရောက်ပါ။
                  </p>
                </div>

                {firebaseUser && (
                  <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.1] text-xs text-[#CBD5E1]">
                    လက်ရှိ Browser Session: <strong className="text-[#F8FAFC]">{firebaseUser.email}</strong>
                  </div>
                )}

                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleGoogleAdminLogin()}
                  className="w-full py-3.5 min-h-[46px] rounded-full apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2 shadow-lg"
                >
                  {authLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Admin Account စစ်ဆေးနေသည်...</span>
                    </>
                  ) : (
                    <span>Google ဖြင့် ဝင်ရောက်ရန်</span>
                  )}
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setShowWebViewFallback((prev) => !prev)}
                    className="text-[11px] text-[#94A3B8] hover:text-[#FACC15] cursor-pointer"
                  >
                    {showWebViewFallback
                      ? 'WebView Direct Login ဖျောက်မည်'
                      : 'Android APK (WebView) တွင် Google Popup ပိတ်နေပါက?'}
                  </button>
                </div>

                {showWebViewFallback && (
                  <form
                    onSubmit={handleEmailAdminLogin}
                    className="p-4 rounded-2xl apple-glass-panel border border-white/[0.1] space-y-3"
                  >
                    <div>
                      <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
                        Admin Email
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="email"
                          value={adminEmailInput}
                          onChange={(e) => setAdminEmailInput(e.target.value)}
                          placeholder="admin@gmail.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm text-[#F8FAFC] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="password"
                          value={adminPasswordInput}
                          onChange={(e) => setAdminPasswordInput(e.target.value)}
                          placeholder="Password ထည့်သွင်းပါ"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm text-[#F8FAFC] focus:outline-none"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full py-2.5 min-h-[42px] rounded-full apple-glass-panel border border-[#FACC15]/50 text-xs font-bold text-[#FACC15] hover:bg-yellow-400/10 transition-all cursor-pointer disabled:opacity-60"
                    >
                      {authLoading ? 'စစ်ဆေးနေသည်...' : 'Direct Email ဖြင့် Admin ဝင်မည်'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // STAGE 4: ADMIN PASSCODE LOGIN & FIREBASE FORGOT PASSCODE FLOW (REQUIRED ON EVERY CLICK)
  if (!passcodeUnlocked) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 pt-8 pb-24">
        <div className="rounded-[30px] apple-glass-surface border border-white/[0.16] overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.65)]">
          <div className="px-6 pt-6 pb-4 flex items-center justify-between gap-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onBack}
                aria-label="နောက်သို့"
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-[#F8FAFC]" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-base font-extrabold tracking-tight text-[#F8FAFC] truncate">
                  {showPasscodeReset ? 'Reset Admin Passcode' : 'Admin Unlock'}
                </h1>
                <p className="text-[11px] text-[#94A3B8] truncate">
                  {firebaseUser?.email || 'Verified Admin Session'}
                </p>
              </div>
            </div>
            <div className="w-9 h-9 rounded-2xl bg-[#FACC15]/15 border border-[#FACC15]/35 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-[#FACC15]" />
            </div>
          </div>

          <div className="p-6 space-y-4">
            {passcodeError && (
              <div
                role="alert"
                className="p-3 rounded-2xl bg-red-500/12 border border-red-500/30 flex items-start gap-2 text-xs text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                <span>{passcodeError}</span>
              </div>
            )}

            {!showPasscodeReset ? (
              <div className="space-y-4">
                <p className="text-center text-xs text-[#94A3B8]">
                  Admin Control Center သို့ ဝင်ရောက်ရန် Passcode နှိပ်ပါ
                </p>

                {!useTextPasscode ? (
                  <PinPad
                    allowVariableLength
                    length={6}
                    minLength={4}
                    maxLength={12}
                    value={passcodeInput}
                    onChange={(val) => {
                      setPasscodeInput(val);
                      if (passcodeError) setPasscodeError('');
                    }}
                    onComplete={(val) => void submitUnlockPasscode(val)}
                    loading={passcodeLoading}
                    error={passcodeError}
                    shakeKey={passcodeShakeKey}
                    submitLabel="Unlock Admin Console"
                  />
                ) : (
                  <form onSubmit={handleUnlockWithPasscode} className="space-y-3">
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="admin-passcode-input"
                        type={showPasscodeChars ? 'text' : 'password'}
                        autoFocus
                        value={passcodeInput}
                        onChange={(e) => setPasscodeInput(e.target.value)}
                        placeholder="Passcode..."
                        className="w-full pl-10 pr-11 py-3 min-h-[46px] rounded-2xl bg-white/[0.04] border border-white/[0.14] focus:border-[#FACC15] text-base font-mono tracking-widest text-[#F8FAFC] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscodeChars((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#FACC15] cursor-pointer p-1"
                      >
                        {showPasscodeChars ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={passcodeLoading}
                      className="w-full py-3.5 min-h-[46px] rounded-2xl apple-glass-yellow text-sm font-extrabold text-[#06070A] cursor-pointer disabled:opacity-60"
                    >
                      {passcodeLoading ? 'စစ်ဆေးနေသည်...' : 'Unlock Admin Console'}
                    </button>
                  </form>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setUseTextPasscode((v) => !v);
                      setPasscodeInput('');
                    }}
                    className="text-[#94A3B8] hover:text-[#FACC15] cursor-pointer"
                  >
                    {useTextPasscode ? 'Use PIN Pad' : 'Use Keyboard'}
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPasscodeReset(true);
                        setPasscodeError('');
                      }}
                      className="text-[#FACC15] hover:underline font-semibold cursor-pointer"
                    >
                      Forgot?
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="text-[#94A3B8] hover:text-red-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmPasscodeReset} className="space-y-4">
                <div className="p-3.5 rounded-2xl apple-glass-panel border border-emerald-400/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>6-Digit Email Verification Reset</span>
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    Admin Gmail Account ထဲသို့ ဂဏန်း ၆ လုံး Verification Code ကိုသာ တိုက်ရိုက်
                    ပို့ပေးပါမည်။ Code မှန်ကန်စွာ ထည့်သွင်းပြီးမှ Passcode အသစ် ပြောင်းလဲနိုင်ပါမည်။
                  </p>
                  {passcodeResetNotice && (
                    <p className="text-[11px] text-emerald-300 leading-relaxed border-t border-white/[0.08] pt-2">
                      {passcodeResetNotice}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={passcodeResetSending}
                  onClick={() => void handleRequestPasscodeResetCode()}
                  className="w-full py-2.5 min-h-[42px] rounded-xl apple-glass-panel border border-[#FACC15]/50 text-xs font-extrabold text-[#FACC15] hover:bg-yellow-400/10 transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {passcodeResetSending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>ဂဏန်း ၆ လုံး Code ပို့နေသည်...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Admin Gmail သို့ ဂဏန်း ၆ လုံး Code ပို့မည်</span>
                    </>
                  )}
                </button>

                <div>
                  <label
                    htmlFor="admin-reset-code"
                    className="block text-[11px] font-semibold text-[#CBD5E1] mb-1"
                  >
                    Verification Code (ဂဏန်း ၆ လုံး)
                  </label>
                  <input
                    id="admin-reset-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    value={passcodeResetCode}
                    onChange={(e) =>
                      setPasscodeResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="000000 (ဂဏန်း ၆ လုံး)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-base font-mono tracking-[0.35em] text-center text-[#F8FAFC] placeholder:text-[#64748B] placeholder:tracking-normal placeholder:text-xs focus:outline-none tabular-nums"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="admin-new-passcode"
                      className="block text-[11px] font-semibold text-[#CBD5E1] mb-1"
                    >
                      Passcode အသစ် (၄+ လုံး)
                    </label>
                    <input
                      id="admin-new-passcode"
                      type="password"
                      value={newPasscodeInput}
                      onChange={(e) => setNewPasscodeInput(e.target.value)}
                      placeholder="New Passcode"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono text-[#F8FAFC] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-confirm-passcode"
                      className="block text-[11px] font-semibold text-[#CBD5E1] mb-1"
                    >
                      Confirm Passcode
                    </label>
                    <input
                      id="admin-confirm-passcode"
                      type="password"
                      value={confirmPasscodeInput}
                      onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                      placeholder="Confirm Passcode"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-sm font-mono text-[#F8FAFC] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={passcodeResetSaving || passcodeResetSending}
                  className="w-full py-3 min-h-[44px] rounded-full apple-glass-yellow text-sm font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
                >
                  {passcodeResetSaving
                    ? 'Passcode အသစ် သိမ်းဆည်းနေသည်...'
                    : 'Verification Code စစ်ဆေးပြီး Passcode ပြောင်းမည်'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPasscodeReset(false);
                    setPasscodeError('');
                  }}
                  className="w-full py-2 text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  ← Passcode Login သို့ ပြန်သွားမည်
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const transactions = dashboard?.transactions ?? [];
  const filteredTx = transactions.filter((t) => txFilter === 'all' || t.status === txFilter);
  const samplePreviewPrice = isValidPercent
    ? computeAdjustedPrice(10000, parsedPercent, roundingStep)
    : 10000;

  const liveKpis = (() => {
    const ordersList = dashboard?.orders ?? [];
    const todayStr = new Date().toDateString();
    let todayOrdersCount = 0;
    let todayRevenueMmk = 0;
    let processingOrdersCount = 0;

    for (const ord of ordersList) {
      if (ord.status === 'Processing') processingOrdersCount += 1;
      if (ord.status === 'Cancelled') continue;
      if (new Date(ord.createdAt).toDateString() === todayStr) {
        todayOrdersCount += 1;
        todayRevenueMmk += ord.priceMmk;
      }
    }

    const pendingTopUps = transactions.filter(
      (t) => t.status === 'Pending' || t.status === 'Processing'
    );
    const pendingTopUpsMmk = pendingTopUps.reduce((acc, t) => acc + t.amountMmk, 0);

    return {
      todayOrdersCount,
      todayRevenueMmk,
      processingOrdersCount,
      pendingTopUpsCount: pendingTopUps.length,
      pendingTopUpsMmk,
      estimatedNetProfitMmk: dashboard?.stats.totalNetProfitMmk ?? 0,
    };
  })();

  const analyticsInsights = (() => {
    const ordersList = dashboard?.orders ?? [];
    const days: { dayKey: string; label: string; revenueMmk: number; profitMmk: number; ordersCount: number }[] = [];
    const nowMs = Date.now();
    for (let i = 6; i >= 0; i -= 1) {
      const ms = nowMs - i * 24 * 60 * 60 * 1000;
      const dayKey = getMmtDayKey(ms);
      const shortDate = new Date(ms + 390 * 60 * 1000).toLocaleDateString('en-GB', {
        timeZone: 'UTC',
        day: '2-digit',
        month: 'short',
      });
      days.push({ dayKey, label: shortDate, revenueMmk: 0, profitMmk: 0, ordersCount: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.dayKey, d]));
    const gameTotals = new Map<string, { gameId: string; gameTitle: string; revenueMmk: number; count: number }>();

    for (const ord of ordersList) {
      if (ord.status === 'Cancelled') continue;
      const ordMs = new Date(ord.createdAt).getTime();
      const profit = typeof ord.costMmk === 'number' ? Math.max(0, ord.priceMmk - ord.costMmk) : 0;
      if (Number.isFinite(ordMs)) {
        const dk = getMmtDayKey(ordMs);
        const bucket = dayMap.get(dk);
        if (bucket) {
          bucket.revenueMmk += ord.priceMmk;
          bucket.profitMmk += profit;
          bucket.ordersCount += 1;
        }
      }
      const existing = gameTotals.get(ord.gameId) ?? {
        gameId: ord.gameId,
        gameTitle: ord.gameTitle,
        revenueMmk: 0,
        count: 0,
      };
      existing.revenueMmk += ord.priceMmk;
      existing.count += 1;
      gameTotals.set(ord.gameId, existing);
    }

    const maxRevenue = Math.max(1000, ...days.map((d) => d.revenueMmk));
    const sevenDayRevenue = days.reduce((sum, d) => sum + d.revenueMmk, 0);
    const sevenDayProfit = days.reduce((sum, d) => sum + d.profitMmk, 0);
    const topGames = Array.from(gameTotals.values())
      .sort((a, b) => b.revenueMmk - a.revenueMmk)
      .slice(0, 5);
    const uniqueBuyerUids = new Set(
      ordersList.filter((o) => o.status !== 'Cancelled' && o.uid).map((o) => o.uid)
    );
    const totalUsersCount = dashboard?.stats.totalUsersCount ?? dashboard?.users.length ?? 0;
    const buyersCount = uniqueBuyerUids.size;
    const conversionRatePct =
      totalUsersCount > 0 ? Math.min(100, (buyersCount / totalUsersCount) * 100) : 0;

    return {
      days,
      maxRevenue,
      sevenDayRevenue,
      sevenDayProfit,
      topGames,
      buyersCount,
      totalUsersCount,
      conversionRatePct,
    };
  })();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-4">
      {/* Apple SaaS Admin Header */}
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
              HJN Admin Control Center
            </h1>
            <p className="text-[11px] font-medium text-[#06070A]/80 truncate">
              {firebaseUser?.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={loadingDash}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/15 hover:bg-black/25 text-xs font-bold text-[#06070A] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDash ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#06070A] text-xs font-bold text-[#FACC15] hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0 transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Live Real-Time Admin Analytics KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl apple-glass-surface border border-yellow-400/30 space-y-1">
          <div className="text-[11px] font-medium text-[#94A3B8]">Today&apos;s Orders &amp; Revenue</div>
          <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#FACC15] tabular-nums truncate">
            {liveKpis.todayRevenueMmk.toLocaleString()} Ks
          </div>
          <div className="text-[11px] font-mono text-[#CBD5E1] tabular-nums">
            {liveKpis.todayOrdersCount} orders today
          </div>
        </div>

        <div className="p-4 rounded-2xl apple-glass-surface border border-emerald-400/30 space-y-1">
          <div className="text-[11px] font-medium text-emerald-300">Estimated Net Profit</div>
          <div className="font-mono text-xl sm:text-2xl font-extrabold text-emerald-400 tabular-nums truncate">
            {liveKpis.estimatedNetProfitMmk.toLocaleString()} Ks
          </div>
          <div className="text-[11px] font-mono text-[#CBD5E1] tabular-nums">
            Total active orders: {dashboard?.stats.totalOrdersCount ?? 0}
          </div>
        </div>

        <div className="p-4 rounded-2xl apple-glass-surface border border-white/[0.12] space-y-1">
          <div className="text-[11px] font-medium text-[#94A3B8]">Pending Wallet Top-Ups</div>
          <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#FACC15] tabular-nums">
            {liveKpis.pendingTopUpsCount}
          </div>
          <div className="text-[11px] font-mono text-[#CBD5E1] tabular-nums truncate">
            {liveKpis.pendingTopUpsMmk.toLocaleString()} Ks waiting
          </div>
        </div>

        <div className="p-4 rounded-2xl apple-glass-surface border border-white/[0.12] space-y-1">
          <div className="text-[11px] font-medium text-[#94A3B8]">Processing Orders</div>
          <div className="font-mono text-xl sm:text-2xl font-extrabold text-sky-300 tabular-nums">
            {liveKpis.processingOrdersCount}
          </div>
          <div className="text-[11px] font-mono text-[#CBD5E1] tabular-nums truncate">
            Approved Top-Up: {(dashboard?.stats.totalApprovedTopUpMmk ?? 0).toLocaleString()} Ks
          </div>
        </div>
      </div>

      {/* Modularized Analytics Panel (Conversion Rate, Voucher Redemptions, 7-Day Chart, Top 5 Games) */}
      <AdminAnalyticsPanel
        days={analyticsInsights.days}
        maxRevenue={analyticsInsights.maxRevenue}
        sevenDayRevenue={analyticsInsights.sevenDayRevenue}
        sevenDayProfit={analyticsInsights.sevenDayProfit}
        topGames={analyticsInsights.topGames}
        conversionRatePct={analyticsInsights.conversionRatePct}
        buyersCount={analyticsInsights.buyersCount}
        totalUsersCount={analyticsInsights.totalUsersCount}
        voucherStats={voucherStats}
        onExportOrdersCsv={handleExportOrdersCsv}
        onExportTopUpsCsv={handleExportTopUpsCsv}
      />

      {/* Rectangular Box Grid of Feature Buttons */}
      <section
        aria-label="Admin Features Navigation"
        className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-3.5 sm:p-4 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Admin Tools &amp; Management
          </span>
          <span className="text-[11px] font-mono text-[#FACC15]">12 Modules</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {(
            [
              {
                id: 'topups',
                label: 'Top-Ups',
                badge: String(dashboard?.stats.pendingCount ?? 0),
                icon: Wallet,
              },
              {
                id: 'orders',
                label: 'Orders',
                badge: String(dashboard?.orders.length ?? 0),
                icon: Receipt,
              },
              {
                id: 'catalog',
                label: 'Games & Pricing',
                badge: String(gamesCatalog.length),
                icon: Gamepad2,
              },
              {
                id: 'flash',
                label: 'Flash Sales',
                icon: Zap,
              },
              {
                id: 'promo',
                label: 'Promo & VIP',
                icon: Crown,
              },
              {
                id: 'payments',
                label: 'Payment Accounts',
                icon: CreditCard,
              },
              {
                id: 'banners',
                label: 'Banners',
                icon: LayoutTemplate,
              },
              {
                id: 'contacts',
                label: 'Contacts & APK',
                icon: Smartphone,
              },
              {
                id: 'sheets',
                label: 'Google Sheets',
                icon: FileSpreadsheet,
              },
              {
                id: 'compare',
                label: 'Compare & Profit',
                icon: TrendingUp,
              },
              {
                id: 'users',
                label: 'Users',
                badge: String(dashboard?.users.length ?? 0),
                icon: Users,
              },
              {
                id: 'updates',
                label: 'Updates',
                icon: Megaphone,
              },
              {
                id: 'tickets',
                label: 'Support',
                badge: String(dashboard?.tickets.length ?? 0),
                icon: Headphones,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[76px] p-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition-all ${
                  active
                    ? 'apple-glass-yellow text-[#06070A] border-[#FACC15] font-extrabold shadow-md'
                    : 'apple-glass-panel text-[#CBD5E1] border-white/[0.1] hover:border-[#FACC15]/55 hover:text-[#FACC15]'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {'badge' in tab && tab.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold tabular-nums ${
                        active
                          ? 'bg-black/15 text-[#06070A]'
                          : 'bg-white/[0.08] text-[#FACC15]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold leading-tight line-clamp-1">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Sub-Page 1: Modular Top-Ups Approval Queue */}
      {activeTab === 'topups' && (
        <AdminTopUpsTab
          filteredTx={filteredTx}
          txFilter={txFilter}
          approveAmounts={approveAmounts}
          actionTxId={actionTxId}
          onChangeFilter={setTxFilter}
          onChangeApproveAmount={(txId, value) =>
            setApproveAmounts((prev) => ({
              ...prev,
              [txId]: value,
            }))
          }
          onPreviewReceipt={setPreviewReceipt}
          onApproveTopUp={(tx) => void handleApproveTopUp(tx)}
          onRejectTopUp={setRejectingTx}
          onCancelTopUp={setCancellingTx}
          onRequestPurgeAll={() => {
            setPurgeConfirmText('');
            setPurgeModalScope('all');
          }}
          isWithin24Hours={isWithin24Hours}
          formatDateTime={formatDateTime}
        />
      )}

      {/* Sub-Page 2: Modular Customer Orders Management */}
      {activeTab === 'orders' && (
        <AdminOrdersTab
          filteredOrders={filteredOrders}
          gamesCatalog={gamesCatalog}
          orderSearch={orderSearch}
          actionOrderId={actionOrderId}
          onChangeSearch={setOrderSearch}
          onRequestPurgeAll={() => {
            setPurgeConfirmText('');
            setPurgeModalScope('all');
          }}
          onSelectOrderDetail={setSelectedOrderDetail}
          onToggleOrderStatus={(order) => void handleToggleOrderStatus(order)}
          onCancelOrder={setCancellingOrder}
          getMmkShopUrlForGame={getMmkShopUrlForGame}
          formatDateTime={formatDateTime}
          onCopiedIdNotice={(gameTitle, idStr) => {
            playNotificationSound();
            onToast('info', 'ID Copy ယူပြီး Supplier ဖွင့်နေသည်', `${gameTitle} · ${idStr}`);
          }}
        />
      )}

      {/* Sub-Page 3: Games, Drag-and-Drop Reorder, Sections, Per-Server Pricing & Top-Bar Confirm */}
      {activeTab === 'catalog' && (
        <div className="space-y-4">
          <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                  Games &amp; Item Products Management ({gamesCatalog.length})
                </h2>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  Product Holder များကို ဖိဆွဲ၍ နံပါတ်စဉ်စီခြင်း၊ Image/Icon ပြောင်းခြင်းနှင့် MMK Tiered Auto-Sync ပြုလုပ်ခြင်း
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative w-48 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={catalogGameSearch}
                    onChange={(e) => setCatalogGameSearch(e.target.value)}
                    placeholder="Search 87+ games..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                  />
                </div>
                {catalogOverrides[editGameId] && (
                  <button
                    type="button"
                    disabled={savingCatalog || bulkApplyingAll || syncingMmkCatalog}
                    onClick={() => void handleResetCatalogOverride()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.14] text-xs font-semibold text-[#FACC15] cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Game Default</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 max-h-64 overflow-y-auto pr-1">
              {filteredCatalogGames.map((g) => {
                const selected = g.id === editGameId;
                const customized = Boolean(catalogOverrides[g.id]);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setEditGameId(g.id)}
                    className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 min-w-0 ${
                      selected
                        ? 'apple-glass-yellow text-[#06070A] border-[#FACC15] shadow-md'
                        : 'bg-white/[0.03] hover:bg-white/[0.07] text-[#E2E8F0] border-white/[0.1] hover:border-[#FACC15]/50'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-xl overflow-hidden bg-black/50 border border-white/[0.14] shrink-0">
                      <GameArtwork title={g.title} imageUrl={g.imageUrl} svgMotif={g.svgMotif} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate">{g.title}</div>
                      <div
                        className={`text-[10px] truncate tabular-nums ${
                          selected ? 'text-[#06070A]/75 font-semibold' : 'text-[#94A3B8]'
                        }`}
                      >
                        {g.packages.length} items{customized ? ' · Edited' : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={(e) => void handleSaveCatalogOverride(e)}
            className="rounded-[24px] apple-glass-surface border border-white/[0.12] overflow-hidden"
          >
            {/* TOP CONFIRM BAR */}
            <div className="px-4 sm:px-5 py-3.5 bg-[#0D1017]/95 border-b border-yellow-400/25 flex items-center justify-between gap-3 flex-wrap">
              <div className="text-xs text-[#94A3B8]">
                {hasUnsavedCatalog ? (
                  <span className="text-[#FACC15] font-bold">
                    ● Unsaved Changes · {editTitle || editGameId} ({editPackages.length} products)
                  </span>
                ) : (
                  <span>
                    Configuring <strong className="text-[#F8FAFC]">{editTitle || editGameId}</strong> ·{' '}
                    {editPackages.length} products
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={savingCatalog || bulkApplyingAll || syncingMmkCatalog || syncingSoCatalog}
                  onClick={() => void handleSyncSingleGameMmk()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-bold text-sky-300 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {syncingMmkCatalog ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>{syncingMmkCatalog ? 'Syncing MMK...' : 'Sync with MMK'}</span>
                </button>

                <button
                  type="button"
                  disabled={savingCatalog || bulkApplyingAll || syncingMmkCatalog || syncingSoCatalog}
                  onClick={() => void handleSyncSingleGameSo()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-300 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {syncingSoCatalog ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>{syncingSoCatalog ? 'Syncing So...' : 'Sync with So Game Shop'}</span>
                </button>

                <button
                  type="submit"
                  disabled={savingCatalog || bulkApplyingAll || syncingMmkCatalog || syncingSoCatalog}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {savingCatalog ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>{savingCatalog ? 'Saving...' : 'Confirm & Save Changes'}</span>
                </button>
              </div>
            </div>

            {/* Section A: Game Identity & Cover Icon */}
            <div className="p-4 sm:p-5 space-y-4 border-b border-white/[0.08]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xs sm:text-sm font-bold text-[#FACC15]">
                  01. Game Icon &amp; Nick Name
                </h3>
                <span className="font-mono text-[11px] text-[#94A3B8]">ID: {editGameId}</span>
              </div>

              <div className="flex flex-col sm:flex-row items-start gap-4">
                <div className="flex flex-col items-center gap-2 shrink-0">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden border border-yellow-400/40 bg-black/70 shadow-lg">
                    <GameArtwork
                      title={editTitle || editGameId}
                      imageUrl={editImageUrl || undefined}
                      svgMotif={activeCatalogGame?.svgMotif}
                    />
                  </div>
                  {editImageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditImageUrl('');
                        setHasUnsavedCatalog(true);
                      }}
                      className="text-[10px] font-medium text-[#94A3B8] hover:text-red-300 cursor-pointer"
                    >
                      Clear Icon
                    </button>
                  )}
                </div>

                <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                      Game Name (Card Title)
                    </label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => {
                        setEditTitle(e.target.value);
                        setHasUnsavedCatalog(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                      Game Nick Name / Banner
                    </label>
                    <input
                      type="text"
                      value={editBannerSubtitle}
                      onChange={(e) => {
                        setEditBannerSubtitle(e.target.value);
                        setHasUnsavedCatalog(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                      Category / Subtitle
                    </label>
                    <input
                      type="text"
                      value={editCategoryLabel}
                      onChange={(e) => {
                        setEditCategoryLabel(e.target.value);
                        setHasUnsavedCatalog(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                      Game Icon URL or Upload Image (Cloud Storage)
                    </label>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={editImageUrl}
                        onChange={(e) => {
                          setEditImageUrl(e.target.value);
                          setHasUnsavedCatalog(true);
                        }}
                        placeholder="https://... or /assets/..."
                        className="flex-1 px-3 py-2 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
                      />
                      <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.14] text-xs font-semibold text-[#FACC15] cursor-pointer whitespace-nowrap shrink-0">
                        {uploadingIconKey === 'game-cover' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>Upload Game Icon</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void handleUploadIconFile(f, 'game-cover', (url) =>
                              setEditImageUrl(url)
                            );
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section B: Percentage Price Adjuster */}
            <div className="p-4 sm:p-5 space-y-3.5 border-b border-white/[0.08] bg-white/[0.015]">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Percent className="w-4 h-4 text-[#FACC15]" />
                  <h3 className="font-display text-xs sm:text-sm font-bold text-[#FACC15]">
                    02. Percentage Price Adjuster
                  </h3>
                </div>
                {undoPackagesBackup && (
                  <button
                    type="button"
                    onClick={handleUndoPercentAdjustment}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-[11px] font-semibold text-[#E2E8F0] cursor-pointer whitespace-nowrap"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>Undo %</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-5 space-y-1.5">
                  <span className="block text-[11px] text-[#94A3B8]">Quick % Presets</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {PERCENT_PRESETS.map((pct) => {
                      const active = Number(percentValue) === pct;
                      return (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setPercentValue(String(pct))}
                          className={`px-2.5 py-1.5 rounded-lg font-mono text-xs font-bold border cursor-pointer transition-colors tabular-nums ${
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

                <div className="lg:col-span-2">
                  <label className="block text-[11px] text-[#94A3B8] mb-1">Custom (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={-90}
                    max={500}
                    value={percentValue}
                    onChange={(e) => setPercentValue(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-black/45 border border-yellow-400/30 focus:border-[#FACC15] text-xs font-mono font-bold text-[#FACC15] tabular-nums focus:outline-none"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-[11px] text-[#94A3B8] mb-1">Round Nearest</label>
                  <select
                    value={roundingStep}
                    onChange={(e) => setRoundingStep(Number(e.target.value) as 1 | 10 | 100)}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#0D0F15] border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                  >
                    <option value={10}>10 Ks</option>
                    <option value={100}>100 Ks</option>
                    <option value={1}>1 Ks (Exact)</option>
                  </select>
                </div>

                <div className="lg:col-span-3 flex flex-col sm:flex-row lg:flex-col gap-2">
                  <button
                    type="button"
                    disabled={!isValidPercent || bulkApplyingAll}
                    onClick={handleApplyPercentToSelectedGame}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.1] hover:bg-white/[0.16] border border-yellow-400/40 text-xs font-bold text-[#FACC15] cursor-pointer disabled:opacity-45 whitespace-nowrap transition-colors"
                  >
                    Apply to {editTitle || editGameId}
                  </button>
                  <button
                    type="button"
                    disabled={!isValidPercent || bulkApplyingAll || savingCatalog}
                    onClick={() => void handleBulkApplyPercentAllGames()}
                    className="w-full px-3.5 py-2 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer disabled:opacity-45 whitespace-nowrap transition-all"
                  >
                    {bulkApplyingAll ? 'Updating All...' : 'Apply & Save All Games'}
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-[#94A3B8]">
                Preview Example (10,000 Ks):{' '}
                <strong className="font-mono text-[#F8FAFC] tabular-nums">
                  10,000 Ks → {samplePreviewPrice.toLocaleString()} Ks
                </strong>
              </div>
            </div>

            {/* Section C: Products Manager with Sections, Drag-and-Drop Reorder & Per-Server Prices */}
            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xs sm:text-sm font-bold text-[#FACC15]">
                    03. Game Item Products ({editPackages.length})
                  </h3>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    {isReorderEnabled
                      ? 'Product Holder များကို ဖိဆွဲ၍ (သို့) Up/Down ခလုတ်ဖြင့် နံပါတ်စဉ်ပြောင်းနိုင်ပါသည်'
                      : 'နံပါတ်စဉ်ရွှေ့ရန် Section Filter ကို ALL နှင့် Search ကို ရှင်းထားပေးပါ'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1 sm:w-56">
                    <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search product..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddPackageRow}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Product</span>
                  </button>
                </div>
              </div>

              {/* Section Filter Strip */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCatalogSectionFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                    catalogSectionFilter === 'ALL'
                      ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                      : 'bg-white/[0.04] text-[#CBD5E1] border-white/[0.1]'
                  }`}
                >
                  All Sections ({editPackages.length})
                </button>
                {catalogSections.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setCatalogSectionFilter(sec)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                      catalogSectionFilter === sec
                        ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                        : 'bg-white/[0.04] text-[#CBD5E1] border-white/[0.1]'
                    }`}
                  >
                    {sec}
                  </button>
                ))}
              </div>

              {filteredProductRows.length === 0 ? (
                <div className="p-8 rounded-2xl bg-black/30 border border-white/[0.08] text-center space-y-2">
                  <p className="text-xs text-[#94A3B8]">ကိုက်ညီသော Product မတွေ့ပါ။</p>
                  <button
                    type="button"
                    onClick={() => {
                      setProductSearch('');
                      setCatalogSectionFilter('ALL');
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-white/[0.08] text-xs font-semibold text-[#FACC15] cursor-pointer"
                  >
                    Show All Products
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.08] border border-white/[0.1] rounded-2xl bg-black/25 max-h-[60vh] overflow-y-auto">
                  {filteredProductRows.map(({ pkg, idx }) => {
                    const defaultPrice = baseDefaultPackagesById.get(pkg.id);
                    const priceDeltaPct =
                      defaultPrice && defaultPrice > 0 && pkg.priceMmk !== defaultPrice
                        ? Math.round(((pkg.priceMmk - defaultPrice) / defaultPrice) * 100)
                        : null;
                    const serverOpts = activeCatalogGame?.serverOptions ?? [];
                    const isServerExpanded = expandedServerIdx === idx;

                    return (
                      <div
                        key={pkg.id || idx}
                        draggable={isReorderEnabled}
                        onDragStart={() => {
                          if (isReorderEnabled) setDraggedPkgIdx(idx);
                        }}
                        onDragOver={(e) => {
                          if (isReorderEnabled) e.preventDefault();
                        }}
                        onDrop={() => {
                          if (
                            isReorderEnabled &&
                            draggedPkgIdx !== null &&
                            draggedPkgIdx !== idx
                          ) {
                            movePackageRow(draggedPkgIdx, idx);
                          }
                          setDraggedPkgIdx(null);
                        }}
                        onDragEnd={() => setDraggedPkgIdx(null)}
                        className={`p-3.5 sm:p-4 space-y-3 transition-colors ${
                          draggedPkgIdx === idx ? 'opacity-50 bg-yellow-400/[0.06]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {isReorderEnabled && (
                              <span
                                title="Drag to reorder"
                                className="p-1.5 rounded-lg bg-white/[0.05] text-[#94A3B8] hover:text-[#FACC15] cursor-grab active:cursor-grabbing shrink-0"
                              >
                                <GripVertical className="w-4 h-4" />
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-lg bg-white/[0.08] font-mono text-[11px] font-extrabold text-[#FACC15] tabular-nums shrink-0">
                              #{idx + 1}
                            </span>
                            <div className="w-11 h-10 rounded-xl bg-black/60 border border-white/[0.12] flex items-center justify-center shrink-0 overflow-hidden">
                              <ItemArt
                                artType={pkg.artType}
                                iconUrl={pkg.iconUrl}
                                sizeClass="w-9 h-8"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-[#F8FAFC] truncate">
                                {pkg.label || 'Untitled Product'}
                              </div>
                              <div className="flex items-center gap-2 text-[10px] font-mono text-[#94A3B8] tabular-nums">
                                <span className="truncate">{pkg.section}</span>
                                {priceDeltaPct !== null && (
                                  <>
                                    <span>·</span>
                                    <span
                                      className={
                                        priceDeltaPct > 0
                                          ? 'text-emerald-400 font-semibold'
                                          : 'text-amber-300 font-semibold'
                                      }
                                    >
                                      {priceDeltaPct > 0 ? `+${priceDeltaPct}%` : `${priceDeltaPct}%`}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            {isReorderEnabled && (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => movePackageRow(idx, idx - 1)}
                                  aria-label="Move product up"
                                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === editPackages.length - 1}
                                  onClick={() => movePackageRow(idx, idx + 1)}
                                  aria-label="Move product down"
                                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}

                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.12] text-[11px] font-semibold text-[#E2E8F0] cursor-pointer whitespace-nowrap">
                              {uploadingIconKey === `pkg-${idx}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FACC15]" />
                              ) : (
                                <Upload className="w-3.5 h-3.5 text-[#FACC15]" />
                              )}
                              <span>Image</span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="sr-only"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  void handleUploadIconFile(f, `pkg-${idx}`, (url) =>
                                    handlePackageFieldChange(idx, 'iconUrl', url)
                                  );
                                }}
                              />
                            </label>

                            {serverOpts.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedServerIdx(isServerExpanded ? null : idx)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/[0.12] text-[11px] font-semibold text-[#FACC15] cursor-pointer whitespace-nowrap"
                              >
                                <span>Server Prices</span>
                                <ChevronDown
                                  className={`w-3 h-3 transition-transform ${
                                    isServerExpanded ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleRemovePackageRow(idx)}
                              aria-label={`Remove ${pkg.label}`}
                              className="p-2 rounded-xl bg-red-500/12 border border-red-500/25 text-red-400 hover:bg-red-500/25 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] text-[#94A3B8] mb-1">
                              Product Name
                            </label>
                            <input
                              type="text"
                              value={pkg.label}
                              onChange={(e) =>
                                handlePackageFieldChange(idx, 'label', e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] text-[#94A3B8] mb-1">
                              Sell Price (MMK)
                            </label>
                            <input
                              type="number"
                              min={100}
                              max={50000000}
                              value={pkg.priceMmk}
                              onChange={(e) =>
                                handlePackageFieldChange(
                                  idx,
                                  'priceMmk',
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                              className="w-full px-2.5 py-2 rounded-xl bg-black/50 border border-yellow-400/30 focus:border-[#FACC15] text-xs font-price font-bold text-[#FACC15] focus:outline-none"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] text-[#94A3B8] mb-1">
                              Buy Cost (MMK)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={50000000}
                              value={pkg.costMmk ?? 0}
                              onChange={(e) =>
                                handlePackageFieldChange(
                                  idx,
                                  'costMmk',
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                              className="w-full px-2.5 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-emerald-400 text-xs font-price font-bold text-emerald-300 focus:outline-none"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] text-[#94A3B8] mb-1">
                              Icon Style
                            </label>
                            <select
                              value={pkg.artType}
                              onChange={(e) =>
                                handlePackageFieldChange(
                                  idx,
                                  'artType',
                                  e.target.value as ItemArtType
                                )
                              }
                              className="w-full px-2 py-2 rounded-xl bg-[#0D0F15] border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                            >
                              {ITEM_ART_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] text-[#94A3B8] mb-1">
                              Badge Tag
                            </label>
                            <input
                              type="text"
                              value={pkg.tag ?? ''}
                              placeholder="HOT / 2X"
                              onChange={(e) =>
                                handlePackageFieldChange(idx, 'tag', e.target.value)
                              }
                              className="w-full px-2.5 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] text-[#94A3B8] mb-1">Section</label>
                            <input
                              type="text"
                              value={pkg.section}
                              onChange={(e) =>
                                handlePackageFieldChange(idx, 'section', e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#CBD5E1] focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] text-[#94A3B8] mb-1">
                              Sub-label
                            </label>
                            <input
                              type="text"
                              value={pkg.subLabel}
                              onChange={(e) =>
                                handlePackageFieldChange(idx, 'subLabel', e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#CBD5E1] focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className="flex items-center gap-1 text-[10px] text-[#94A3B8] mb-1">
                              <ImageIcon className="w-3 h-3 text-[#FACC15]" />
                              <span>Custom Product Image URL</span>
                            </label>
                            <input
                              type="text"
                              value={pkg.iconUrl ?? ''}
                              placeholder="https://... or /assets/..."
                              onChange={(e) =>
                                handlePackageFieldChange(
                                  idx,
                                  'iconUrl',
                                  e.target.value ? e.target.value : undefined
                                )
                              }
                              className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#CBD5E1] focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Collapsible Per-Server Price Interface */}
                        {isServerExpanded && serverOpts.length > 0 && (
                          <div className="p-3 rounded-xl bg-black/45 border border-yellow-400/25 space-y-2">
                            <div className="text-[11px] font-semibold text-[#FACC15]">
                              Per-Server Prices (ကွက်လပ်ထားပါက Default Sell Price {pkg.priceMmk.toLocaleString()} Ks ကိုသုံးမည်)
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {serverOpts.map((srv) => (
                                <div key={srv.name}>
                                  <label className="block text-[10px] text-[#94A3B8] mb-1">
                                    {srv.flag ? `${srv.flag} ` : ''}
                                    {srv.name}
                                  </label>
                                  <input
                                    type="number"
                                    min={100}
                                    value={pkg.serverPrices?.[srv.name] ?? ''}
                                    placeholder={String(pkg.priceMmk)}
                                    onChange={(e) =>
                                      handleServerPriceChange(idx, srv.name, e.target.value)
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-black/55 border border-white/[0.14] focus:border-[#FACC15] text-xs font-price text-[#F8FAFC] focus:outline-none"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Sub-Page 4: Payment Accounts & Availability */}
      {activeTab === 'payments' && (
        <AdminPaymentsTab paymentProviders={paymentProviders} onToast={onToast} />
      )}

      {/* Sub-Page 5: Hero Banners Manager */}
      {activeTab === 'banners' && (
        <AdminBannersTab heroBanners={heroBanners} onToast={onToast} />
      )}

      {/* Sub-Page 6: Competitor Compare & Profit Calculator */}
      {activeTab === 'compare' && (
        <AdminCompareProfitTab
          gamesCatalog={gamesCatalog}
          stats={dashboard?.stats}
          onToast={onToast}
        />
      )}

      {/* Sub-Page 7: Users */}
      {activeTab === 'users' && (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-white/[0.08] flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
              Registered Members ({filteredUsers.length})
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search Name or Account ID..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
              />
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#94A3B8]">
              Member Account မတွေ့ရှိပါ။
            </div>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {filteredUsers.map((u) => {
                const isSelf = firebaseUser?.uid === u.uid;
                return (
                  <div
                    key={u.uid}
                    role="button"
                    tabIndex={0}
                    onClick={() => void handleOpenUserDetail(u)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void handleOpenUserDetail(u);
                      }
                    }}
                    className="p-4 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#F8FAFC] truncate">
                        {u.name}{' '}
                        <span className="font-mono text-[11px] text-[#FACC15]">
                          #{u.accountId}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#94A3B8] truncate">
                        နှိပ်၍ Email, Phone နှင့် Password Reset Code ကြည့်ရှုရန်
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <div className="font-mono text-xs sm:text-sm font-extrabold text-emerald-400 tabular-nums">
                          {u.walletBalance.toLocaleString()} Ks
                        </div>
                        <div className="text-[10px] text-[#94A3B8] tabular-nums">
                          {u.points} pts · {u.spinTickets ?? 0} tickets
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void (async () => {
                            try {
                              const next = await grantSpinTicketsByAdmin(u.uid, 1);
                              onToast(
                                'success',
                                `+1 Spin Ticket ပေးပြီးပါပြီ`,
                                `${u.name} · စုစုပေါင်း ${next} Tickets`
                              );
                            } catch (err) {
                              onToast(
                                'error',
                                'Spin Ticket ပေး၍ မရပါ',
                                err instanceof Error ? err.message : undefined
                              );
                            }
                          })();
                        }}
                        aria-label={`Grant 1 spin ticket to ${u.name}`}
                        className="px-2.5 py-2 rounded-xl bg-yellow-400/12 border border-yellow-400/35 text-[10px] font-bold text-[#FACC15] hover:bg-yellow-400/20 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        +1 Ticket
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleOpenUserDetail(u);
                        }}
                        aria-label={`View ${u.name} details`}
                        className="p-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-[#FACC15] hover:bg-white/[0.12] transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {!isSelf && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRemovingUser({
                              uid: u.uid,
                              name: u.name,
                              accountId: u.accountId,
                            });
                          }}
                          aria-label={`Remove ${u.name}`}
                          className="p-2 rounded-xl bg-red-500/12 border border-red-500/30 text-red-400 hover:bg-red-500/25 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Sub-Page 8: Live Updates & Announcements */}
      {activeTab === 'updates' && (
        <div className="space-y-4">
          <form
            onSubmit={handlePublishUpdate}
            className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#FACC15]" />
                <span>Game News / Promotion အသစ်တင်ရန်</span>
              </h2>

              {(dashboard?.announcements.length ?? 0) === 0 && (
                <button
                  type="button"
                  onClick={() => void handleSeedUpdates()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-glass-panel border border-yellow-400/35 text-[11px] font-semibold text-[#FACC15] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Seed Default Updates</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'promotion', label: 'Promotion' },
                  { id: 'news', label: 'Game သတင်း' },
                  { id: 'price_down', label: 'ဈေးလျှော့' },
                  { id: 'price_up', label: 'ဈေးတက်' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setUpdateType(t.id)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                    updateType === t.id
                      ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                      : 'bg-white/[0.03] text-[#CBD5E1] border-white/[0.12] hover:border-[#FACC15]/50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={updateTitle}
              onChange={(e) => setUpdateTitle(e.target.value)}
              placeholder="သတင်းခေါင်းစဉ် (ဥပမာ - MLBB Aspirants Event Promotion)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] focus:outline-none"
            />
            <textarea
              rows={3}
              value={updateBody}
              onChange={(e) => setUpdateBody(e.target.value)}
              placeholder="အသေးစိတ် အကြောင်းအရာ..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs sm:text-sm text-[#F8FAFC] focus:outline-none"
            />

            <button
              type="submit"
              disabled={publishingUpdate}
              className="px-5 py-2.5 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer disabled:opacity-60"
            >
              {publishingUpdate ? 'တင်နေသည်...' : 'သတင်းတင်မည်'}
            </button>
          </form>

          <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08]">
              <h3 className="font-display text-xs sm:text-sm font-bold text-[#FACC15]">
                တင်ထားသော သတင်းများ ({dashboard?.announcements.length ?? 0})
              </h3>
            </div>
            {(dashboard?.announcements.length ?? 0) === 0 ? (
              <div className="p-8 text-center text-xs text-[#94A3B8]">
                Update သတင်း မရှိသေးပါ။
              </div>
            ) : (
              <div className="divide-y divide-white/[0.07]">
                {dashboard?.announcements.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 flex items-start justify-between gap-3 hover:bg-white/[0.02]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="font-bold text-[#FACC15]">{item.typeLabel}</span>
                        <span className="text-white/25">·</span>
                        <span className="text-[#94A3B8]">{item.dateLabel}</span>
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-[#F8FAFC]">
                        {item.title}
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed">{item.body}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteUpdate(item.id)}
                      aria-label="ဖျက်မည်"
                      className="p-2 rounded-xl text-red-400 hover:bg-red-500/15 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Page 9: Support Tickets (Two-Way Admin Reply) */}
      {activeTab === 'tickets' && (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-white/[0.08] flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                Customer Support Tickets ({dashboard?.tickets.length ?? 0})
              </h2>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">
                User များထံ Official Reply ပြန်ကြားပေးနိုင်ပြီး In-App Notification အလိုအလျောက် ပို့ပေးမည်
              </p>
            </div>
          </div>
          {(dashboard?.tickets.length ?? 0) === 0 ? (
            <div className="p-10 text-center text-xs text-[#94A3B8]">
              Support Ticket မရှိသေးပါ။
            </div>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {dashboard?.tickets.map((t) => {
                const status = t.status || (t.adminReply ? 'Replied' : 'Open');
                const draftVal = ticketReplies[t.id] ?? t.adminReply ?? '';
                const isBusy = replyingTicketId === t.id;

                return (
                  <div key={t.id} className="p-4 sm:p-5 space-y-3 hover:bg-white/[0.02]">
                    <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-[#FACC15]">
                          {t.id} · {t.orderId}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            status === 'Resolved'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                              : status === 'Replied'
                              ? 'bg-sky-500/15 text-sky-300 border-sky-400/35'
                              : 'bg-yellow-500/15 text-[#FACC15] border-yellow-400/35'
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#94A3B8] tabular-nums">
                        {formatDateTime(t.createdAt)}
                      </span>
                    </div>

                    <div className="text-xs font-semibold text-[#F8FAFC]">
                      {t.category} · <span className="text-emerald-400">{t.contactInfo}</span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">{t.message}</p>

                    {t.adminReply && (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/25 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[10px] text-emerald-300 font-bold">
                          <span>Official Admin Reply</span>
                          {t.repliedAt && (
                            <span className="font-mono tabular-nums">{formatDateTime(t.repliedAt)}</span>
                          )}
                        </div>
                        <p className="text-xs text-[#F8FAFC] leading-relaxed">{t.adminReply}</p>
                      </div>
                    )}

                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={2}
                        value={draftVal}
                        onChange={(e) =>
                          setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        placeholder="User ထံ Official Reply ရေးသားရန်..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-2 flex-wrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReplySupportTicket(t, 'Replied')}
                          className="min-h-[44px] px-4 py-2 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <MessageSquareReply className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'ပို့နေသည်...' : 'Send Reply (Replied)'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReplySupportTicket(t, 'Resolved')}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark Resolved</span>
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

      {/* Sub-Page 10: Customer Contacts & Android APK Upload */}
      {activeTab === 'contacts' && (
        <AdminContactsAndApkTab
          adminUid={firebaseUser?.uid}
          apkConfig={apkConfig}
          supportChannels={supportChannels}
          onToast={onToast}
        />
      )}

      {/* Sub-Page 10B: Google Sheets Daily Auto-Record */}
      {activeTab === 'sheets' && (
        <AdminGoogleSheetsTab
          adminUid={firebaseUser?.uid}
          transactions={dashboard?.transactions ?? []}
          orders={dashboard?.orders ?? []}
          users={dashboard?.users ?? []}
          onToast={onToast}
        />
      )}

      {/* Sub-Page 11: Promo Codes & VIP Loyalty */}
      {activeTab === 'promo' && <AdminPromoAndVipTab onToast={onToast} />}

      {/* Sub-Page 12: Flash Sales & Limited-Time Deals */}
      {activeTab === 'flash' && (
        <AdminFlashSalesTab gamesCatalog={gamesCatalog} onToast={onToast} />
      )}



      {/* Receipt Image Lightbox Modal */}
      {previewReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewReceipt(null);
          }}
        >
          <div className="w-full max-w-lg rounded-[24px] apple-glass-surface border border-white/[0.18] overflow-hidden shadow-2xl">
            <div className="px-4 py-3 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-extrabold truncate">
                {previewReceipt.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewReceipt(null)}
                className="w-7 h-7 rounded-full bg-black/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-[#06070A]" />
              </button>
            </div>
            <div className="p-4 bg-black/75">
              <img
                src={previewReceipt.url}
                alt="Payment Receipt"
                referrerPolicy="no-referrer"
                className="w-full max-h-[70vh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectingTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRejectingTx(null);
          }}
        >
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-sm rounded-[24px] apple-glass-surface border border-red-400/35 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
                ငွေဖြည့်မှု ငြင်းပယ်ရန် ({rejectingTx.id})
              </h3>
              <button
                type="button"
                onClick={() => setRejectingTx(null)}
                className="w-7 h-7 rounded-full apple-glass-panel flex items-center justify-center text-[#94A3B8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="ငြင်းပယ်ရသည့် အကြောင်းအရင်း..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.15] focus:border-red-400 text-xs text-[#F8FAFC] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRejectingTx(null)}
                className="py-2 rounded-xl apple-glass-panel border border-white/[0.14] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
              >
                မလုပ်တော့ပါ
              </button>
              <button
                type="submit"
                disabled={actionTxId === rejectingTx.id}
                className="py-2 rounded-xl bg-red-500 text-xs font-extrabold text-white cursor-pointer"
              >
                Reject လုပ်မည်
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 24h Top-Up Cancel Reversal Modal */}
      {cancellingTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCancellingTx(null);
          }}
        >
          <form
            onSubmit={handleConfirmCancelTopUp}
            className="w-full max-w-sm rounded-[24px] apple-glass-surface border border-red-400/35 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
                24h ငွေဖြည့်မှု ပယ်ဖျက်ရန် ({cancellingTx.id})
              </h3>
              <button
                type="button"
                onClick={() => setCancellingTx(null)}
                className="w-7 h-7 rounded-full apple-glass-panel flex items-center justify-center text-[#94A3B8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#CBD5E1]">
              User Wallet ထဲမှ{' '}
              <strong className="text-[#FACC15]">
                {cancellingTx.amountMmk.toLocaleString()} Ks
              </strong>{' '}
              ကို ပြန်လည်နုတ်ယူပယ်ဖျက်ပါမည်။
            </p>
            <textarea
              rows={2}
              value={cancelTxReason}
              onChange={(e) => setCancelTxReason(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.15] focus:border-red-400 text-xs text-[#F8FAFC] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCancellingTx(null)}
                className="py-2 rounded-xl apple-glass-panel border border-white/[0.14] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
              >
                မလုပ်တော့ပါ
              </button>
              <button
                type="submit"
                disabled={actionTxId === cancellingTx.id}
                className="py-2 rounded-xl bg-red-500 text-xs font-extrabold text-white cursor-pointer"
              >
                Confirm Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel & Refund Order Modal */}
      {cancellingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCancellingOrder(null);
          }}
        >
          <form
            onSubmit={handleConfirmCancelOrder}
            className="w-full max-w-sm rounded-[24px] apple-glass-surface border border-red-400/35 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
                Order ပယ်ဖျက်ငွေပြန်အမ်းရန် ({cancellingOrder.id})
              </h3>
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                className="w-7 h-7 rounded-full apple-glass-panel flex items-center justify-center text-[#94A3B8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              {cancellingOrder.gameTitle} · {cancellingOrder.packageLabel} အတွက်{' '}
              <strong className="text-[#FACC15]">
                {cancellingOrder.priceMmk.toLocaleString()} Ks
              </strong>{' '}
              ကို {cancellingOrder.userName || 'User'} Wallet ထဲသို့ ပြန်လည်ထည့်သွင်းပေးပါမည်။
            </p>
            <textarea
              rows={2}
              value={cancelOrderReason}
              onChange={(e) => setCancelOrderReason(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-white/[0.15] focus:border-red-400 text-xs text-[#F8FAFC] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                className="py-2 rounded-xl apple-glass-panel border border-white/[0.14] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
              >
                မလုပ်တော့ပါ
              </button>
              <button
                type="submit"
                disabled={actionOrderId === cancellingOrder.id}
                className="py-2 rounded-xl bg-red-500 text-xs font-extrabold text-white cursor-pointer"
              >
                Cancel &amp; Refund
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Order Detail Modal (Copy Info + Auto MMK GAME SHOP Link) */}
      {selectedOrderDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrderDetail(null);
          }}
        >
          {(() => {
            const matchedGame = gamesCatalog.find((g) => g.id === selectedOrderDetail.gameId);
            const mmkProductUrl = getMmkShopUrlForGame(
              selectedOrderDetail.gameId,
              matchedGame?.mmkSlug
            );
            const serverText =
              selectedOrderDetail.zoneId || selectedOrderDetail.serverRegion || '—';
            const playerNameText = selectedOrderDetail.playerName || '—';
            const detailSummary = `${selectedOrderDetail.gameTitle} · ${selectedOrderDetail.packageLabel}${
              selectedOrderDetail.quantity > 1 ? ` x${selectedOrderDetail.quantity}` : ''
            } · ${selectedOrderDetail.priceMmk.toLocaleString()} Ks (${selectedOrderDetail.id})`;
            const copyBundle = [
              `ID: ${selectedOrderDetail.playerId}`,
              `Server ID: ${serverText}`,
              `Player Name: ${playerNameText}`,
              `Details: ${detailSummary}`,
            ].join('\n');

            return (
              <div className="w-full max-w-md rounded-[24px] apple-glass-surface border border-yellow-400/35 overflow-hidden shadow-2xl">
                <div className="px-5 py-3.5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-extrabold truncate">
                      Order Information · {selectedOrderDetail.id}
                    </h3>
                    <p className="text-[11px] font-semibold text-[#06070A]/80 truncate">
                      {selectedOrderDetail.userName || 'Gamer'} (#
                      {selectedOrderDetail.accountId || '-'}) ·{' '}
                      {formatDateTime(selectedOrderDetail.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedOrderDetail(null)}
                    className="w-7 h-7 rounded-full bg-black/15 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4 text-[#06070A]" />
                  </button>
                </div>

                <div className="p-5 space-y-3.5">
                  <div className="space-y-2 text-xs">
                    <div className="p-3 rounded-xl bg-black/45 border border-white/[0.1] flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] text-[#94A3B8]">ID</div>
                        <div className="font-mono text-sm font-bold text-[#FACC15]">
                          {selectedOrderDetail.playerId}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyText(selectedOrderDetail.playerId, 'Player ID')}
                        className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-[#FACC15] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="p-3 rounded-xl bg-black/45 border border-white/[0.1] flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] text-[#94A3B8]">Server ID</div>
                        <div className="font-mono text-sm font-bold text-[#F8FAFC]">
                          {serverText}
                        </div>
                      </div>
                      {serverText !== '—' && (
                        <button
                          type="button"
                          onClick={() => void handleCopyText(serverText, 'Server ID')}
                          className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-[#FACC15] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-black/45 border border-white/[0.1] flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] text-[#94A3B8]">Player Name</div>
                        <div className="text-sm font-bold text-emerald-300">
                          {playerNameText}
                        </div>
                      </div>
                      {playerNameText !== '—' && (
                        <button
                          type="button"
                          onClick={() => void handleCopyText(playerNameText, 'Player Name')}
                          className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-[#FACC15] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-black/45 border border-white/[0.1] space-y-1">
                      <div className="text-[10px] text-[#94A3B8]">Details</div>
                      <div className="text-xs font-semibold text-[#E2E8F0] leading-relaxed">
                        {detailSummary}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyText(copyBundle, 'Order Info')}
                      className="py-2.5 px-3 rounded-xl apple-glass-panel border border-yellow-400/40 text-xs font-bold text-[#FACC15] hover:bg-yellow-400/10 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Info</span>
                    </button>

                    <a
                      href={mmkProductUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        void navigator.clipboard.writeText(copyBundle).catch(() => undefined);
                      }}
                      className="py-2.5 px-3 rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Open Supplier</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* User Full PII & Password Reset Code Modal */}
      {selectedUserDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedUserDetail(null);
          }}
        >
          <div className="w-full max-w-md rounded-[24px] apple-glass-surface border border-yellow-400/35 overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-2">
                <UserIcon className="w-4 h-4 shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-extrabold truncate">
                    {selectedUserDetail.name}
                  </h3>
                  <p className="font-mono text-[11px] font-bold text-[#06070A]/80">
                    Account ID #{selectedUserDetail.accountId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserDetail(null)}
                className="w-7 h-7 rounded-full bg-black/15 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4 text-[#06070A]" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-black/45 border border-white/[0.1]">
                  <div className="text-[10px] text-[#94A3B8]">Name</div>
                  <div className="font-bold text-[#F8FAFC] mt-0.5 truncate">
                    {selectedUserDetail.name}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-black/45 border border-white/[0.1]">
                  <div className="text-[10px] text-[#94A3B8]">Wallet Balance</div>
                  <div className="font-mono font-extrabold text-emerald-400 mt-0.5 tabular-nums">
                    {selectedUserDetail.walletBalance.toLocaleString()} Ks
                  </div>
                </div>
              </div>

              {loadingUserPii ? (
                <div className="p-4 rounded-xl bg-black/40 border border-white/[0.1] flex items-center gap-2 text-[#FACC15]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>User Private Information ဖတ်ယူနေပါသည်...</span>
                </div>
              ) : userPiiError ? (
                <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/30 text-red-300">
                  {userPiiError}
                </div>
              ) : (
                <>
                  <div className="p-3 rounded-xl bg-black/45 border border-white/[0.1] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] text-[#94A3B8] flex items-center gap-1">
                        <Mail className="w-3 h-3 text-[#FACC15]" />
                        <span>Email</span>
                      </div>
                      <div className="font-mono text-xs font-semibold text-[#F8FAFC] mt-0.5 truncate">
                        {selectedUserPii?.email || '—'}
                      </div>
                    </div>
                    {selectedUserPii?.email && (
                      <button
                        type="button"
                        onClick={() => void handleCopyText(selectedUserPii.email, 'Email')}
                        className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-[#FACC15] cursor-pointer shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-black/45 border border-white/[0.1] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] text-[#94A3B8] flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#FACC15]" />
                        <span>Phone / Telegram</span>
                      </div>
                      <div className="font-mono text-xs font-semibold text-[#F8FAFC] mt-0.5 truncate">
                        {selectedUserPii?.phoneOrHandle || '—'}
                      </div>
                    </div>
                    {selectedUserPii?.phoneOrHandle && selectedUserPii.phoneOrHandle !== '-' && (
                      <button
                        type="button"
                        onClick={() => void handleCopyText(selectedUserPii.phoneOrHandle, 'Phone')}
                        className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-[#FACC15] cursor-pointer shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-yellow-400/10 border border-yellow-400/35 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-[#FACC15] flex items-center gap-1">
                          <KeyRound className="w-3 h-3" />
                          <span>Emergency Password Reset Code</span>
                        </div>
                        <div className="font-mono text-sm font-extrabold text-[#F8FAFC] tracking-wider mt-0.5">
                          {selectedUserPii?.passwordResetCode || 'Generate နှိပ်၍ အသစ်ထုတ်ပေးနိုင်သည်'}
                        </div>
                        <div className="text-[10px] text-[#CBD5E1] mt-1">
                          User Password မေ့သွားပါက ဤ Code ကို ပေးပို့၍ Forgot Password မှ ပြန်ပြောင်းခိုင်းနိုင်ပါသည်။
                        </div>
                      </div>
                      {selectedUserPii?.passwordResetCode && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(
                              selectedUserPii.passwordResetCode,
                              'Password Reset Code'
                            )
                          }
                          className="px-3 py-2 rounded-xl apple-glass-yellow text-[11px] font-extrabold text-[#06070A] inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={rotatingResetCode}
                      onClick={async () => {
                        if (!selectedUserDetail) return;
                        setRotatingResetCode(true);
                        try {
                          const newCode = await rotateUserPasswordResetCodeAsAdmin(
                            selectedUserDetail.uid,
                            selectedUserPii?.email
                          );
                          setSelectedUserPii((prev) =>
                            prev
                              ? { ...prev, passwordResetCode: newCode }
                              : { email: '', phoneOrHandle: '-', passwordResetCode: newCode }
                          );
                          playTopUpSuccessSound();
                          onToast('success', 'Emergency Reset Code အသစ် ထုတ်ပြီးပါပြီ', newCode);
                        } catch (err) {
                          playErrorSound();
                          onToast('error', err instanceof Error ? err.message : 'Code အသစ်ထုတ်၍မရပါ');
                        } finally {
                          setRotatingResetCode(false);
                        }
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.14] text-[11px] font-bold text-[#FACC15] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${rotatingResetCode ? 'animate-spin' : ''}`} />
                      <span>{rotatingResetCode ? 'Generating...' : 'Generate New Emergency Code'}</span>
                    </button>
                  </div>

                  <div className="p-2.5 rounded-xl bg-black/35 border border-white/[0.08] flex items-center justify-between gap-2 text-[10px] font-mono text-[#94A3B8]">
                    <span className="flex items-center gap-1 truncate">
                      <Hash className="w-3 h-3 shrink-0" />
                      <span>UID: {selectedUserDetail.uid}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(selectedUserDetail.uid, 'User UID')}
                      className="text-[#FACC15] hover:underline cursor-pointer shrink-0"
                    >
                      Copy UID
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Remove Member Confirmation Modal */}
      {removingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRemovingUser(null);
          }}
        >
          <div className="w-full max-w-sm rounded-[24px] apple-glass-surface border border-red-400/35 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
                Member အကောင့် ဖျက်သိမ်းမည်လား?
              </h3>
              <button
                type="button"
                onClick={() => setRemovingUser(null)}
                className="w-7 h-7 rounded-full apple-glass-panel flex items-center justify-center text-[#94A3B8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              <strong className="text-[#FACC15]">{removingUser.name}</strong> (#
              {removingUser.accountId}) ၏ Profile နှင့် Private အချက်အလက်များကို Firestore မှ
              ဖယ်ရှားပါမည်။
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRemovingUser(null)}
                className="py-2 rounded-xl apple-glass-panel border border-white/[0.14] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
              >
                မလုပ်တော့ပါ
              </button>
              <button
                type="button"
                disabled={deletingUserUid === removingUser.uid}
                onClick={() => void handleConfirmDeleteUser()}
                className="py-2 rounded-xl bg-red-500 text-xs font-extrabold text-white cursor-pointer disabled:opacity-60"
              >
                {deletingUserUid === removingUser.uid ? 'ဖျက်နေသည်...' : 'Remove User'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Purge Orders & Payments Confirmation Modal */}
      {purgeModalScope && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !purgingRecords) {
              setPurgeModalScope(null);
              setPurgeConfirmText('');
            }
          }}
        >
          <div className="w-full max-w-md rounded-[24px] apple-glass-surface border border-red-400/35 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#F8FAFC] inline-flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-red-400" />
                Order &amp; Payment မှတ်တမ်းများ အကုန်ဖျက်မည်လား?
              </h3>
              <button
                type="button"
                disabled={purgingRecords}
                onClick={() => {
                  setPurgeModalScope(null);
                  setPurgeConfirmText('');
                }}
                className="w-7 h-7 rounded-full apple-glass-panel flex items-center justify-center text-[#94A3B8] cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/45 border border-white/[0.1]">
              {(
                [
                  { id: 'all', label: 'All Both' },
                  { id: 'orders', label: 'Orders Only' },
                  { id: 'payments', label: 'Payments Only' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={purgingRecords}
                  onClick={() => setPurgeModalScope(opt.id)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    purgeModalScope === opt.id
                      ? 'bg-red-500 text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="rounded-xl bg-red-500/10 border border-red-400/25 p-3 text-xs text-[#CBD5E1] leading-relaxed space-y-1">
              <p>
                {purgeModalScope === 'all' && (
                  <>
                    User များအားလုံး၏ <strong className="text-white">Orders ({dashboard?.orders.length ?? 0})</strong> နှင့်{' '}
                    <strong className="text-white">Payments / Top-Ups ({dashboard?.transactions.length ?? 0})</strong> + Reference Locks အားလုံးကို အပြီးတိုင် ဖျက်ပါမည်။
                  </>
                )}
                {purgeModalScope === 'orders' && (
                  <>
                    User များအားလုံး၏ <strong className="text-white">Orders ({dashboard?.orders.length ?? 0})</strong> အားလုံးကို အပြီးတိုင် ဖျက်ပါမည်။
                  </>
                )}
                {purgeModalScope === 'payments' && (
                  <>
                    User များအားလုံး၏ <strong className="text-white">Payments / Top-Ups ({dashboard?.transactions.length ?? 0})</strong> နှင့် Reference Locks အားလုံးကို အပြီးတိုင် ဖျက်ပါမည်။
                  </>
                )}
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                ※ User Account, Wallet Balance နှင့် Points များကို မထိခိုက်ဘဲ ဆက်လက်ထိန်းသိမ်းထားပါမည်။
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-[#94A3B8]">
                အတည်ပြုရန် <span className="text-red-300 font-bold">DELETE</span> ဟု ရိုက်ထည့်ပါ
              </label>
              <input
                type="text"
                value={purgeConfirmText}
                onChange={(e) => setPurgeConfirmText(e.target.value)}
                disabled={purgingRecords}
                placeholder="DELETE"
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.15] focus:border-red-400 text-xs text-white font-mono tracking-wider focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={purgingRecords}
                onClick={() => {
                  setPurgeModalScope(null);
                  setPurgeConfirmText('');
                }}
                className="py-2 rounded-xl apple-glass-panel border border-white/[0.14] text-xs font-semibold text-[#CBD5E1] cursor-pointer disabled:opacity-50"
              >
                မလုပ်တော့ပါ
              </button>
              <button
                type="button"
                disabled={purgingRecords || purgeConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={() => void handleConfirmPurgeRecords()}
                className="py-2 rounded-xl bg-red-500 text-xs font-extrabold text-white cursor-pointer disabled:opacity-45 inline-flex items-center justify-center gap-1.5"
              >
                {purgingRecords ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ဖျက်နေသည်...
                  </>
                ) : (
                  'Delete Permanently'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
