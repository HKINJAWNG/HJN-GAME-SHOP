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
  Search,
  CreditCard,
  LayoutTemplate,
  TrendingUp,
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
  History,
  UserCog,
  BookOpen,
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
import { ToastVariant } from './DynamicToast';
import { playErrorSound, playNotificationSound, playTopUpSuccessSound } from '../utils/soundEffects';
import { AdminBannersTab, AdminPaymentsTab } from './admin/AdminPaymentsAndBanners';
import { AdminCatalogTab } from './admin/AdminCatalogTab';
import { AdminCompareProfitTab } from './admin/AdminCompareProfitTab';
import { AdminContactsAndApkTab } from './admin/AdminContactsAndApkTab';
import { AdminPromoAndVipTab } from './admin/AdminPromoAndVipTab';
import { AdminFlashSalesTab } from './admin/AdminFlashSalesTab';
import { AdminAnalyticsPanel, type AdminVoucherStats } from './admin/AdminAnalyticsPanel';
import { AdminTopUpsTab } from './admin/AdminTopUpsTab';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminGoogleSheetsTab } from './admin/AdminGoogleSheetsTab';
import { AdminTeamTab } from './admin/AdminTeamTab';
import { AdminAuditLogTab } from './admin/AdminAuditLogTab';
import { AdminGuideTab } from './admin/AdminGuideTab';
import { AdminChatDrawer } from './admin/AdminChatDrawer';
import {
  ADMIN_ROLE_META,
  canRoleAccessTab,
  canRoleHandleTelegramKind,
  isOwnerOrSuperAdmin,
  type ActiveAdminProfile,
  type AdminAllowlistEntry,
  type AdminAuditLogEntry,
  type AdminTabId,
} from '../types/adminRbac';
import {
  resolveAndActivateAdminProfile,
  subscribeActiveAdminsRoster,
  subscribeAdminAllowlist,
  subscribeAdminAuditLogs,
  writeAdminAuditLog,
} from '../services/adminRbacService';
import {
  clearSheetsToken,
  connectGoogleSheetsAccount,
  createMasterShopSpreadsheet,
  getCachedSheetsEmail,
  getCachedSheetsToken,
  saveDailyRecordsToFirestore,
  saveSheetSyncConfig,
  type SheetSyncConfig,
  type SheetSyncResult,
  subscribeDailyRecords,
  subscribeSheetSyncConfig,
  syncAllShopRecordsToSheet,
} from '../services/googleSheetsService';
import {
  buildCatalogCostLookup,
  buildDailyAndGameSummaries,
  buildDailyRecordContentHash,
  buildLiveSyncSignature,
  type DailyRecordSnapshot,
  resolveOrderFinancials,
} from '../utils/dailyRecords';
import {
  fetchSheetsBridgeStatus,
  removeSheetsBridgeConfig,
  saveSheetsBridgeConfig,
  type SheetsBridgeStatus,
  syncViaSheetsBridge,
} from '../services/googleSheetsBridgeService';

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

type AdminGateStage = 'captured' | 'passcode' | 'google';

interface AdminViewProps {
  firebaseUser: User | null;
  entryNonce?: number;
  standaloneMode?: boolean;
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
  standaloneMode = false,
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
  const [adminProfile, setAdminProfile] = useState<ActiveAdminProfile | null>(null);
  const [allowlist, setAllowlist] = useState<AdminAllowlistEntry[]>([]);
  const [activeAdmins, setActiveAdmins] = useState<ActiveAdminProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>([]);
  const [passcodeUnlocked, setPasscodeUnlocked] = useState(false);

  // Root-level Real-Time Firebase dailyRecords & Google Sheets 5-Tab Auto-Sync State (Owner Only)
  const [sheetConfig, setSheetConfig] = useState<SheetSyncConfig | null>(null);
  const [loadingSheetConfig, setLoadingSheetConfig] = useState(false);
  const [sheetConnectedEmail, setSheetConnectedEmail] = useState<string | null>(() =>
    getCachedSheetsEmail()
  );
  const [sheetHasToken, setSheetHasToken] = useState<boolean>(() => Boolean(getCachedSheetsToken()));
  const [sheetConnecting, setSheetConnecting] = useState(false);
  const [sheetCreating, setSheetCreating] = useState(false);
  const [sheetSyncing, setSheetSyncing] = useState(false);
  const [sheetSavingLink, setSheetSavingLink] = useState(false);
  const [sheetLastError, setSheetLastError] = useState<string | null>(null);
  const [sheetLastResult, setSheetLastResult] = useState<SheetSyncResult | null>(null);
  const [firestoreDailyRecords, setFirestoreDailyRecords] = useState<DailyRecordSnapshot[]>([]);
  const [dailySaving, setDailySaving] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<SheetsBridgeStatus>({
    configured: false,
    source: 'none',
    maskedUrl: '',
    hasSecret: false,
  });
  const [bridgeSaving, setBridgeSaving] = useState(false);
  const sheetInFlightRef = useRef(false);
  const sheetPendingResyncRef = useRef(false);
  const sheetSyncedSigRef = useRef('');
  const sheetRetryTimerRef = useRef<number | null>(null);
  const dailyHashesRef = useRef<Map<string, string>>(new Map());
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
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [syncingMmkCatalog, setSyncingMmkCatalog] = useState(false);
  const [syncingSoCatalog, setSyncingSoCatalog] = useState(false);
  const [bulkApplyingAll, setBulkApplyingAll] = useState(false);
  const [uploadingIconKey, setUploadingIconKey] = useState<string | null>(null);
  const [hasUnsavedCatalog, setHasUnsavedCatalog] = useState(false);
  const lastLoadedGameIdRef = useRef<string | null>(null);
  const hasUnsavedCatalogRef = useRef(false);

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
    hasUnsavedCatalogRef.current = hasUnsavedCatalog;
  }, [hasUnsavedCatalog]);

  useEffect(() => {
    if (!activeCatalogGame) return;
    const isSameGame = lastLoadedGameIdRef.current === activeCatalogGame.id;
    // Never overwrite in-progress unsaved edits on live Firestore snapshot updates
    if (isSameGame && hasUnsavedCatalogRef.current) return;

    lastLoadedGameIdRef.current = activeCatalogGame.id;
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
    if (!isSameGame) {
      setUndoPackagesBackup(null);
      setHasUnsavedCatalog(false);
      hasUnsavedCatalogRef.current = false;
      setProductSearch('');
      setCatalogSectionFilter('ALL');
    }
  }, [activeCatalogGame]);

  const activeRole = adminProfile?.role ?? 'order_staff';

  const loadDashboard = useCallback(async () => {
    setLoadingDash(true);
    try {
      const [data, vStats] = await Promise.all([
        fetchAdminDashboardFromFirestore(activeRole),
        isOwnerOrSuperAdmin(activeRole)
          ? fetchAdminVoucherStats()
          : Promise.resolve({ issuedCount: 0, usedCount: 0, totalDiscountMmk: 0 }),
      ]);
      setDashboard(data);
      setVoucherStats(vStats);
    } catch {
      onToast('error', 'Firestore Admin Data ဖတ်ယူ၍မရပါ');
    } finally {
      setLoadingDash(false);
    }
  }, [activeRole, onToast]);

  // Keep activeTab always valid for the signed-in role
  useEffect(() => {
    if (!adminProfile) return;
    if (!canRoleAccessTab(adminProfile.role, activeTab)) {
      setActiveTab(ADMIN_ROLE_META[adminProfile.role].defaultTab);
    }
  }, [adminProfile, activeTab]);

  // Real-time Firestore listener scoped by RBAC role so incoming customer orders & wallet top-ups stream instantly
  useEffect(() => {
    if (!isAdmin || !passcodeUnlocked || !adminProfile) return;
    setLoadingDash(true);
    if (isOwnerOrSuperAdmin(adminProfile.role)) {
      void fetchAdminVoucherStats().then(setVoucherStats);
    } else {
      setVoucherStats({ issuedCount: 0, usedCount: 0, totalDiscountMmk: 0 });
    }
    const unsub = subscribeAdminDashboard(
      (data) => {
        setDashboard(data);
        setLoadingDash(false);
      },
      () => {
        setLoadingDash(false);
      },
      adminProfile.role
    );
    return () => unsub();
  }, [isAdmin, passcodeUnlocked, adminProfile]);

  // Live Audit Log & Owner-only Team Allowlist listeners
  useEffect(() => {
    if (!isAdmin || !passcodeUnlocked || !adminProfile) {
      setAuditLogs([]);
      setAllowlist([]);
      setActiveAdmins([]);
      return;
    }
    const unsubAudit = subscribeAdminAuditLogs(adminProfile, setAuditLogs);
    let unsubAllow = () => {};
    let unsubRoster = () => {};
    let unsubSheetCfg = () => {};
    let unsubDaily = () => {};
    if (isOwnerOrSuperAdmin(adminProfile.role)) {
      unsubAllow = subscribeAdminAllowlist(setAllowlist);
      unsubRoster = subscribeActiveAdminsRoster(setActiveAdmins);
      setLoadingSheetConfig(true);
      void fetchSheetsBridgeStatus().then(setBridgeStatus).catch(() => undefined);
      unsubSheetCfg = subscribeSheetSyncConfig(
        (cfg) => {
          setSheetConfig(cfg);
          setLoadingSheetConfig(false);
        },
        () => {
          setLoadingSheetConfig(false);
        }
      );
      unsubDaily = subscribeDailyRecords((rows) => {
        setFirestoreDailyRecords(rows);
        // Seed known hashes from persisted Firestore records so page reload avoids redundant writes
        const nextMap = new Map(dailyHashesRef.current);
        for (const r of rows) {
          if (!nextMap.has(r.dateKey)) {
            nextMap.set(r.dateKey, buildDailyRecordContentHash(r));
          }
        }
        dailyHashesRef.current = nextMap;
      });
    } else {
      setSheetConfig(null);
      setFirestoreDailyRecords([]);
      setLoadingSheetConfig(false);
    }
    return () => {
      unsubAudit();
      unsubAllow();
      unsubRoster();
      unsubSheetCfg();
      unsubDaily();
    };
  }, [isAdmin, passcodeUnlocked, adminProfile]);

  const dashboardRef = useRef<FirestoreAdminDashboard | null>(null);
  dashboardRef.current = dashboard;

  // Derived real-time daily business ledger & per-game profit summaries
  const liveLedger = useMemo(
    () =>
      buildDailyAndGameSummaries({
        transactions: dashboard?.transactions ?? [],
        orders: dashboard?.orders ?? [],
        users: dashboard?.users ?? [],
        gamesCatalog,
      }),
    [dashboard?.transactions, dashboard?.orders, dashboard?.users, gamesCatalog]
  );

  // Automatic Real-Time Firebase `/dailyRecords/{dateKey}` Persistence (Dirty-day diffing only)
  useEffect(() => {
    if (!isAdmin || !passcodeUnlocked || !isOwnerOrSuperAdmin(adminProfile?.role) || !dashboard) return;
    const dirtyDays = liveLedger.dailyRecords.filter(
      (r) => dailyHashesRef.current.get(r.dateKey) !== buildDailyRecordContentHash(r)
    );
    if (dirtyDays.length === 0) return;

    const timer = window.setTimeout(() => {
      setDailySaving(true);
      void saveDailyRecordsToFirestore(dirtyDays, firebaseUser?.uid)
        .then(() => {
          for (const d of dirtyDays) {
            dailyHashesRef.current.set(d.dateKey, buildDailyRecordContentHash(d));
          }
        })
        .catch(() => {
          // Will retry naturally on next state update
        })
        .finally(() => {
          setDailySaving(false);
        });
    }, 2200);

    return () => window.clearTimeout(timer);
  }, [isAdmin, passcodeUnlocked, adminProfile?.role, dashboard, liveLedger.dailyRecords, firebaseUser?.uid]);

  const sheetConfigRef = useRef<SheetSyncConfig | null>(null);
  sheetConfigRef.current = sheetConfig;
  const bridgeStatusRef = useRef<SheetsBridgeStatus>(bridgeStatus);
  bridgeStatusRef.current = bridgeStatus;
  const gamesCatalogRef = useRef<GameProduct[]>(gamesCatalog);
  gamesCatalogRef.current = gamesCatalog;

  const executeLiveSheetSync = useCallback(
    async (opts?: { silent?: boolean; force?: boolean }) => {
      const silent = opts?.silent ?? false;
      const force = opts?.force ?? false;
      const bridgeCfg = bridgeStatusRef.current;
      const useBridge = bridgeCfg.configured;
      const token = getCachedSheetsToken();
      const cfg = sheetConfigRef.current;
      const snap = dashboardRef.current;
      if (!snap) return;
      if (!useBridge && (!token || !cfg?.spreadsheetId)) return;

      if (sheetInFlightRef.current) {
        sheetPendingResyncRef.current = true;
        return;
      }

      const currentSig = buildLiveSyncSignature({
        spreadsheetId: useBridge ? 'bridge' : cfg?.spreadsheetId || '',
        transactions: snap.transactions,
        orders: snap.orders,
        users: snap.users,
        gamesCatalog: gamesCatalogRef.current,
      });

      if (!force && currentSig === sheetSyncedSigRef.current) return;

      sheetInFlightRef.current = true;
      sheetPendingResyncRef.current = false;
      setSheetSyncing(true);
      setSheetLastError(null);
      if (sheetRetryTimerRef.current) {
        window.clearTimeout(sheetRetryTimerRef.current);
        sheetRetryTimerRef.current = null;
      }

      try {
        if (useBridge) {
          const ledger = buildDailyAndGameSummaries({
            transactions: snap.transactions,
            orders: snap.orders,
            users: snap.users,
            gamesCatalog: gamesCatalogRef.current,
          });
          const costLookup = buildCatalogCostLookup(gamesCatalogRef.current);
          const resolvedOrders = snap.orders.map((o) => {
            const fin = resolveOrderFinancials(o, costLookup);
            return { ...o, costMmk: fin.costMmk };
          });
          const res = await syncViaSheetsBridge({
            dailyRecords: ledger.dailyRecords,
            transactions: snap.transactions,
            orders: resolvedOrders,
            gameSummaries: ledger.gameSummaries,
            users: snap.users,
            syncedLabelMmt: ledger.syncedLabelMmt,
          });
          sheetSyncedSigRef.current = currentSig;
          setBridgeStatus((prev) => ({
            ...prev,
            lastSyncedAt: res.syncedAt,
            lastError: undefined,
          }));
          setSheetLastResult({
            spreadsheetId: cfg?.spreadsheetId || 'bridge',
            spreadsheetTitle: cfg?.spreadsheetTitle || 'HJN GAME SHOP - Daily Records',
            dailyRows: res.counts?.daily ?? ledger.dailyRecords.length,
            paymentOrdersAdded: res.counts?.payments ?? snap.transactions.length,
            paymentOrdersUpdated: 0,
            gameOrdersAdded: res.counts?.orders ?? snap.orders.length,
            gameOrdersUpdated: 0,
            gameProfitRows: res.counts?.profit ?? ledger.gameSummaries.length,
            usersAdded: res.counts?.users ?? snap.users.length,
            usersUpdated: 0,
            syncedAt: res.syncedAt,
            syncedDateKey: ledger.todayKey,
            syncedLabelMmt: ledger.syncedLabelMmt,
          });
          if (cfg?.spreadsheetId) {
            const updatedCfg = await saveSheetSyncConfig(
              {
                spreadsheetId: cfg.spreadsheetId,
                spreadsheetTitle: cfg.spreadsheetTitle,
                autoSyncEnabled: true,
                lastSyncedAt: res.syncedAt,
                lastSyncedDateKey: ledger.todayKey,
                lastOrdersCount: snap.orders.length,
                lastTopUpsCount: snap.transactions.length,
                lastUsersCount: snap.users.length,
              },
              firebaseUser?.uid
            ).catch(() => null);
            if (updatedCfg) setSheetConfig(updatedCfg);
          }
          if (!silent) {
            playTopUpSuccessSound();
            onToast(
              'success',
              '24/7 Always-On Sheets Sync ပြီးစီးပါပြီ',
              `Payments ${snap.transactions.length} · Orders ${snap.orders.length} · Daily ${ledger.dailyRecords.length} days`
            );
          }
        } else if (token && cfg?.spreadsheetId) {
          const result = await syncAllShopRecordsToSheet({
            accessToken: token,
            spreadsheetId: cfg.spreadsheetId,
            transactions: snap.transactions,
            orders: snap.orders,
            users: snap.users,
            gamesCatalog: gamesCatalogRef.current,
          });
          sheetSyncedSigRef.current = currentSig;
          setSheetLastResult(result);

          const updatedCfg = await saveSheetSyncConfig(
            {
              spreadsheetId: result.spreadsheetId,
              spreadsheetTitle: result.spreadsheetTitle,
              autoSyncEnabled: cfg.autoSyncEnabled,
              lastSyncedAt: result.syncedAt,
              lastSyncedDateKey: result.syncedDateKey,
              lastOrdersCount: snap.orders.length,
              lastTopUpsCount: snap.transactions.length,
              lastUsersCount: snap.users.length,
            },
            firebaseUser?.uid
          );
          setSheetConfig(updatedCfg);

          if (!silent) {
            if (adminProfile) {
              void writeAdminAuditLog({
                actor: adminProfile,
                action: 'sync_google_sheets',
                targetType: 'system',
                targetId: result.spreadsheetId.slice(0, 64),
                summary: `Google Sheets 5-Tab Sync (Pay +${result.paymentOrdersAdded}/~${result.paymentOrdersUpdated}, Ord +${result.gameOrdersAdded}/~${result.gameOrdersUpdated}, Profit ${result.gameProfitRows} games)`,
                source: 'dashboard',
              });
            }
            playTopUpSuccessSound();
            onToast(
              'success',
              'Google Sheets Live Sync ပြီးစီးပါပြီ',
              `Payments +${result.paymentOrdersAdded}/~${result.paymentOrdersUpdated} · Orders +${result.gameOrdersAdded}/~${result.gameOrdersUpdated} · Daily ${result.dailyRows} days`
            );
          }
        }
      } catch (err) {
        if (!useBridge && err instanceof Error && err.message === 'SHEETS_TOKEN_EXPIRED') {
          setSheetHasToken(false);
          setSheetConnectedEmail(null);
          setSheetLastError('Google Sheets session သက်တမ်းကုန်ဆုံးပါပြီ — Always-On Bridge ချိတ်ထားပါက ပြန်ဝင်စရာမလိုပါ။');
          if (!silent) {
            playErrorSound();
            onToast(
              'error',
              'Google Sheets ချိတ်ဆက်မှု သက်တမ်းကုန်ဆုံးပါပြီ — ပြန်လည် ချိတ်ဆက်ပေးပါ။'
            );
          }
        } else {
          const msg = err instanceof Error ? err.message : 'Google Sheets Sync မအောင်မြင်ပါ';
          setSheetLastError(msg);
          if (!silent) {
            playErrorSound();
            onToast('error', 'Google Sheets Sync မအောင်မြင်ပါ', msg);
          }
          if ((useBridge || cfg?.autoSyncEnabled) && (useBridge || getCachedSheetsToken())) {
            sheetRetryTimerRef.current = window.setTimeout(() => {
              void executeLiveSheetSync({ silent: true, force: true });
            }, 15000);
          }
        }
      } finally {
        sheetInFlightRef.current = false;
        setSheetSyncing(false);
        if (sheetPendingResyncRef.current && (bridgeStatusRef.current.configured || getCachedSheetsToken())) {
          sheetPendingResyncRef.current = false;
          window.setTimeout(() => {
            void executeLiveSheetSync({ silent: true });
          }, 1500);
        }
      }
    },
    [adminProfile, firebaseUser?.uid, onToast]
  );

  // Persistent Real-Time Google Sheets Auto-Sync mounted at Admin Console root (works across ALL tabs!)
  const liveSyncSignature = useMemo(
    () =>
      buildLiveSyncSignature({
        spreadsheetId: bridgeStatus.configured ? 'bridge' : sheetConfig?.spreadsheetId,
        transactions: dashboard?.transactions ?? [],
        orders: dashboard?.orders ?? [],
        users: dashboard?.users ?? [],
        gamesCatalog,
      }),
    [
      bridgeStatus.configured,
      sheetConfig?.spreadsheetId,
      dashboard?.transactions,
      dashboard?.orders,
      dashboard?.users,
      gamesCatalog,
    ]
  );

  useEffect(() => {
    const canAutoViaBridge = bridgeStatus.configured;
    const canAutoViaOAuth =
      sheetHasToken && Boolean(sheetConfig?.autoSyncEnabled) && Boolean(sheetConfig?.spreadsheetId);

    if (
      !isAdmin ||
      !passcodeUnlocked ||
      !isOwnerOrSuperAdmin(adminProfile?.role) ||
      !dashboard ||
      (!canAutoViaBridge && !canAutoViaOAuth)
    ) {
      return;
    }
    if (liveSyncSignature === sheetSyncedSigRef.current) return;

    const timer = window.setTimeout(() => {
      void executeLiveSheetSync({ silent: true });
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [
    isAdmin,
    passcodeUnlocked,
    adminProfile?.role,
    bridgeStatus.configured,
    sheetHasToken,
    sheetConfig?.autoSyncEnabled,
    sheetConfig?.spreadsheetId,
    dashboard,
    liveSyncSignature,
    executeLiveSheetSync,
  ]);

  const handleSaveSheetsBridge = async (webhookUrl: string, secret: string): Promise<boolean> => {
    setBridgeSaving(true);
    setSheetLastError(null);
    try {
      const next = await saveSheetsBridgeConfig({ webhookUrl, secret });
      setBridgeStatus(next);
      bridgeStatusRef.current = next;
      sheetSyncedSigRef.current = '';
      playTopUpSuccessSound();
      onToast(
        'success',
        '24/7 Always-On Sheets Bridge ချိတ်ဆက်ပြီးပါပြီ!',
        'ယခုမှစ၍ Google Sign-In ထပ်နှိပ်စရာ မလိုတော့ပါ။'
      );
      window.setTimeout(() => {
        void executeLiveSheetSync({ silent: false, force: true });
      }, 400);
      return true;
    } catch (err) {
      playErrorSound();
      const msg = err instanceof Error ? err.message : 'Sheets Bridge ချိတ်ဆက်၍မရပါ။';
      setSheetLastError(msg);
      onToast('error', msg);
      return false;
    } finally {
      setBridgeSaving(false);
    }
  };

  const handleRemoveSheetsBridge = async () => {
    try {
      const next = await removeSheetsBridgeConfig();
      setBridgeStatus(next);
      bridgeStatusRef.current = next;
      playNotificationSound();
      onToast('info', 'Always-On Sheets Bridge ကို ဖြုတ်လိုက်ပါပြီ');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'ဖြုတ်၍မရပါ');
    }
  };

  useEffect(() => {
    return () => {
      if (sheetRetryTimerRef.current) {
        window.clearTimeout(sheetRetryTimerRef.current);
      }
    };
  }, []);

  const handleConnectGoogleSheets = async () => {
    setSheetConnecting(true);
    setSheetLastError(null);
    try {
      const res = await connectGoogleSheetsAccount();
      setSheetConnectedEmail(res.email);
      setSheetHasToken(true);
      sheetSyncedSigRef.current = ''; // Force immediate catch-up sync if Auto-Sync is ON
      playTopUpSuccessSound();
      onToast('success', 'Google Sheets ချိတ်ဆက်မှု အောင်မြင်ပါသည်', res.email);
      if (sheetConfigRef.current?.autoSyncEnabled && sheetConfigRef.current?.spreadsheetId) {
        window.setTimeout(() => {
          void executeLiveSheetSync({ silent: false, force: true });
        }, 600);
      }
    } catch (err) {
      playErrorSound();
      onToast(
        'error',
        'Google Sheets ချိတ်ဆက်၍မရပါ',
        err instanceof Error ? err.message : 'Pop-up ခွင့်ပြုပြီး ထပ်မံကြိုးစားကြည့်ပါ။'
      );
    } finally {
      setSheetConnecting(false);
    }
  };

  const handleDisconnectGoogleSheets = () => {
    clearSheetsToken();
    setSheetHasToken(false);
    setSheetConnectedEmail(null);
    playNotificationSound();
    onToast('info', 'Google Sheets session ကို ယာယီဖြုတ်လိုက်ပါပြီ');
  };

  const handleCreateMasterSheet = async (title: string) => {
    const token = getCachedSheetsToken();
    if (!token) {
      onToast('error', 'ပထမဆုံး Sign in with Google နှိပ်ပြီး ချိတ်ဆက်ပေးပါ။');
      return;
    }
    setSheetCreating(true);
    try {
      const created = await createMasterShopSpreadsheet(token, title);
      const saved = await saveSheetSyncConfig(
        {
          spreadsheetId: created.spreadsheetId,
          spreadsheetTitle: created.spreadsheetTitle,
          autoSyncEnabled: true,
        },
        firebaseUser?.uid
      );
      setSheetConfig(saved);
      sheetSyncedSigRef.current = '';
      playTopUpSuccessSound();
      onToast(
        'success',
        '5-Tab Google Sheet ဖိုင်အသစ် ဖန်တီးပြီး Live Auto-Sync ဖွင့်ပြီးပါပြီ',
        created.spreadsheetTitle
      );
      window.setTimeout(() => {
        void executeLiveSheetSync({ silent: true, force: true });
      }, 500);
    } catch (err) {
      if (err instanceof Error && err.message === 'SHEETS_TOKEN_EXPIRED') {
        setSheetHasToken(false);
        setSheetConnectedEmail(null);
      }
      playErrorSound();
      onToast(
        'error',
        'Spreadsheet အသစ် ဖန်တီး၍မရပါ',
        err instanceof Error ? err.message : 'ထပ်မံကြိုးစားကြည့်ပါ။'
      );
    } finally {
      setSheetCreating(false);
    }
  };

  const handleLinkExistingSheet = async (spreadsheetId: string) => {
    setSheetSavingLink(true);
    try {
      const saved = await saveSheetSyncConfig(
        {
          spreadsheetId,
          spreadsheetTitle: sheetConfig?.spreadsheetTitle || 'HJN GAME SHOP - Daily Records',
          autoSyncEnabled: sheetConfig?.autoSyncEnabled ?? false,
        },
        firebaseUser?.uid
      );
      setSheetConfig(saved);
      sheetSyncedSigRef.current = '';
      playTopUpSuccessSound();
      onToast('success', 'Google Sheet ချိတ်ဆက်သိမ်းဆည်းပြီးပါပြီ');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'သိမ်းဆည်း၍မရပါ');
    } finally {
      setSheetSavingLink(false);
    }
  };

  const handleToggleSheetAutoSync = async (enable: boolean) => {
    if (!sheetConfig) return;
    try {
      const saved = await saveSheetSyncConfig(
        { ...sheetConfig, autoSyncEnabled: enable },
        firebaseUser?.uid
      );
      setSheetConfig(saved);
      if (enable) {
        sheetSyncedSigRef.current = '';
        playTopUpSuccessSound();
        onToast('success', 'Real-Time Live Auto-Record ကို ဖွင့်လိုက်ပါပြီ');
        if (sheetHasToken) {
          void executeLiveSheetSync({ silent: false, force: true });
        }
      } else {
        playNotificationSound();
        onToast('info', 'Auto-Record ကို ပိတ်ထားလိုက်ပါပြီ');
      }
    } catch {
      onToast('error', 'Setting ပြောင်းလဲ၍မရပါ');
    }
  };

  // Automatically execute Telegram Bot inline button actions strictly scoped to the signed-in Admin's role
  useEffect(() => {
    if (!isAdmin || !passcodeUnlocked || !adminProfile) return;
    if (ADMIN_ROLE_META[adminProfile.role].allowedTelegramKinds.length === 0) return;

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
          if (!canRoleHandleTelegramKind(adminProfile.role, act.kind)) continue;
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
              void writeAdminAuditLog({
                actor: adminProfile,
                action: `telegram_topup_${act.targetStatus.toLowerCase()}`,
                targetType: 'topup',
                targetId: tx.id,
                summary: `Telegram Bot မှ Top-Up ${tx.id} (${tx.amountMmk.toLocaleString()} Ks) → ${act.targetStatus}`,
                source: 'telegram',
              });
              playTopUpSuccessSound();
              onToast(
                'success',
                `Telegram Sync: ${tx.id}`,
                `Wallet Top-Up အခြေအနေကို ${act.targetStatus} သို့ ပြောင်းပြီးပါပြီ။`
              );
            } else if (act.kind === 'support') {
              await ackPendingTelegramAction(act.actionId, true);
              void writeAdminAuditLog({
                actor: adminProfile,
                action: `telegram_support_${act.targetStatus.toLowerCase()}`,
                targetType: 'ticket',
                targetId: act.refId,
                summary: `Telegram Bot မှ Support Ticket ${act.refId} → ${act.targetStatus}`,
                source: 'telegram',
              });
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
              void writeAdminAuditLog({
                actor: adminProfile,
                action: `telegram_order_${act.targetStatus.toLowerCase()}`,
                targetType: 'order',
                targetId: ord.id,
                summary: `Telegram Bot မှ Order ${ord.id} (${ord.gameTitle}) → ${act.targetStatus}`,
                source: 'telegram',
              });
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
  }, [isAdmin, passcodeUnlocked, adminProfile, onToast]);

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
        const [profile, isFallbackAdmin, sessionStatus] = await Promise.all([
          resolveAndActivateAdminProfile(firebaseUser),
          checkIsAdminUser(firebaseUser),
          firebaseUser ? fetchAdminSessionStatus() : Promise.resolve({ authenticated: false }),
        ]);
        if (!active) return;
        const resolvedAdmin = Boolean(profile) || isFallbackAdmin;
        const unlockedSession = resolvedAdmin && sessionStatus.authenticated;
        setAdminProfile(profile);
        setIsAdmin(unlockedSession);
        if (profile && !canRoleAccessTab(profile.role, 'topups')) {
          setActiveTab(ADMIN_ROLE_META[profile.role].defaultTab);
        }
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
        setAdminProfile(null);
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
      const profile = await resolveAndActivateAdminProfile(user);
      if (profile) {
        setAdminProfile(profile);
        setActiveTab(ADMIN_ROLE_META[profile.role].defaultTab);
      }
      setIsAdmin(true);
      setPasscodeUnlocked(true);
      setPasscodeInput('');
      setPasscodeError('');
      setPasscodeGateToken('');
      setCapturedToken('');
      playTopUpSuccessSound();
      onToast(
        'success',
        'Admin Panel ဝင်ရောက်မှု အောင်မြင်ပါတယ်',
        profile ? `Role: ${ADMIN_ROLE_META[profile.role].label}` : undefined
      );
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
      const profile = await resolveAndActivateAdminProfile(cred.user);
      if (profile) {
        setAdminProfile(profile);
        setActiveTab(ADMIN_ROLE_META[profile.role].defaultTab);
      }
      setIsAdmin(true);
      setPasscodeUnlocked(true);
      setPasscodeInput('');
      setPasscodeError('');
      setPasscodeGateToken('');
      setCapturedToken('');
      playTopUpSuccessSound();
      onToast(
        'success',
        'Admin Panel ဝင်ရောက်မှု အောင်မြင်ပါတယ်',
        profile ? `Role: ${ADMIN_ROLE_META[profile.role].label}` : undefined
      );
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
      if (adminProfile) {
        void writeAdminAuditLog({
          actor: adminProfile,
          action: 'approve_topup',
          targetType: 'topup',
          targetId: tx.id,
          summary: `Top-Up ${tx.id} အတည်ပြု (${credited.toLocaleString()} Ks · ${tx.userName || tx.accountId || ''})`,
          source: 'dashboard',
        });
      }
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
      if (adminProfile) {
        void writeAdminAuditLog({
          actor: adminProfile,
          action: 'reject_topup',
          targetType: 'topup',
          targetId: rejectingTx.id,
          summary: `Top-Up ${rejectingTx.id} ငြင်းပယ် (${rejectReason.slice(0, 80)})`,
          source: 'dashboard',
        });
      }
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
      if (adminProfile) {
        void writeAdminAuditLog({
          actor: adminProfile,
          action: 'cancel_topup_24h',
          targetType: 'topup',
          targetId: cancellingTx.id,
          summary: `Top-Up ${cancellingTx.id} 24h Cancel (${cancellingTx.amountMmk.toLocaleString()} Ks ပြန်နုတ်)`,
          source: 'dashboard',
        });
      }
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
      if (adminProfile) {
        void writeAdminAuditLog({
          actor: adminProfile,
          action: `order_${nextStatus.toLowerCase()}`,
          targetType: 'order',
          targetId: order.id,
          summary: `Order ${order.id} (${order.gameTitle}) → ${nextStatus}`,
          source: 'dashboard',
        });
      }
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
      if (adminProfile) {
        void writeAdminAuditLog({
          actor: adminProfile,
          action: 'cancel_order_refund',
          targetType: 'order',
          targetId: cancellingOrder.id,
          summary: `Order ${cancellingOrder.id} Cancel & Refund (${cancellingOrder.priceMmk.toLocaleString()} Ks)`,
          source: 'dashboard',
        });
      }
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
        priceOnly: true,
      });
      const priceById = new Map(res.override.packages.map((p) => [p.id, p]));
      const priceByLabel = new Map(
        res.override.packages.map((p) => [p.label.trim().toLowerCase(), p])
      );
      // Price-only merge: keep Admin's exact custom icons, labels, sections, and order untouched
      const mergedPkgs: ItemPackage[] = (
        editPackages.length > 0
          ? editPackages
          : res.override.packages.map((p) => ({
              ...p,
              artType: (p.artType as ItemArtType) || 'diamond-small',
            }))
      ).map((pkg) => {
        const matched =
          priceById.get(pkg.id) ?? priceByLabel.get(pkg.label.trim().toLowerCase());
        if (!matched) return pkg;
        return {
          ...pkg,
          costMmk: matched.costMmk ?? pkg.costMmk,
          priceMmk: matched.priceMmk,
        };
      });
      const preservedImage = editImageUrl.trim() || activeCatalogGame.imageUrl || '';
      setEditPackages(mergedPkgs);
      await saveCatalogOverrideInFirestore({
        gameId: editGameId,
        title: editTitle.trim() || activeCatalogGame.title,
        bannerSubtitle: editBannerSubtitle.trim() || activeCatalogGame.bannerSubtitle,
        categoryLabel: editCategoryLabel.trim() || activeCatalogGame.categoryLabel,
        category: activeCatalogGame.category,
        imageUrl: preservedImage || undefined,
        mmkSlug: res.slug,
        autoSyncMmk: true,
        packages: mergedPkgs,
      });
      setHasUnsavedCatalog(false);
      playTopUpSuccessSound();
      onToast(
        'success',
        `${activeCatalogGame.title} · Price Only Sync ပြီးပါပြီ`,
        `Logo/Image/Layout မပြောင်းပါ · Matched ${res.matchedCount}/${mergedPkgs.length} · Changes: ${res.changes.length}`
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
        priceOnly: true,
      });
      const priceById = new Map(res.override.packages.map((p) => [p.id, p]));
      const priceByLabel = new Map(
        res.override.packages.map((p) => [p.label.trim().toLowerCase(), p])
      );
      // Price-only merge: keep Admin's exact custom icons, labels, sections, and order untouched
      const mergedPkgs: ItemPackage[] = (
        editPackages.length > 0
          ? editPackages
          : res.override.packages.map((p) => ({
              ...p,
              artType: (p.artType as ItemArtType) || 'diamond-small',
            }))
      ).map((pkg) => {
        const matched =
          priceById.get(pkg.id) ?? priceByLabel.get(pkg.label.trim().toLowerCase());
        if (!matched) return pkg;
        return {
          ...pkg,
          costMmk: matched.costMmk ?? pkg.costMmk,
          priceMmk: matched.priceMmk,
        };
      });
      const preservedImage = editImageUrl.trim() || activeCatalogGame.imageUrl || '';
      setEditPackages(mergedPkgs);
      await saveCatalogOverrideInFirestore({
        gameId: editGameId,
        title: editTitle.trim() || activeCatalogGame.title,
        bannerSubtitle: editBannerSubtitle.trim() || activeCatalogGame.bannerSubtitle,
        categoryLabel: editCategoryLabel.trim() || activeCatalogGame.categoryLabel,
        category: activeCatalogGame.category,
        imageUrl: preservedImage || undefined,
        mmkSlug: res.slug,
        autoSyncMmk: true,
        packages: mergedPkgs,
      });
      setHasUnsavedCatalog(false);
      playTopUpSuccessSound();
      onToast(
        'success',
        `${activeCatalogGame.title} · Price Only Sync ပြီးပါပြီ`,
        `Logo/Image/Layout မပြောင်းပါ · Matched ${res.matchedCount}/${mergedPkgs.length} · Changes: ${res.changes.length}`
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
      lastLoadedGameIdRef.current = null;
      hasUnsavedCatalogRef.current = false;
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
                    Super Admin Gmail Account ထဲသို့ ဂဏန်း ၆ လုံး Verification Code ကိုသာ တိုက်ရိုက်
                    ပို့ပေးပါမည်။ Admin Passcode Reset လုပ်ခွင့်ကို Super Admin အကောင့်ဖြင့်သာ အသုံးပြုနိုင်ပါသည်။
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-4">
      {/* Apple SaaS Admin Header */}
      <div className="rounded-[24px] p-4 sm:p-5 apple-glass-yellow text-[#06070A] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {!standaloneMode && (
            <button
              type="button"
              onClick={onBack}
              aria-label="နောက်သို့"
              className="w-9 h-9 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-[#06070A]" />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-base sm:text-lg font-extrabold truncate">
                HJN Admin Control Center
              </h1>
              {adminProfile && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#06070A]/90 text-[#FACC15] text-[10px] font-bold tracking-wide whitespace-nowrap">
                  <ShieldCheck className="w-3 h-3" />
                  {ADMIN_ROLE_META[adminProfile.role].labelMm}
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-[#06070A]/80 truncate">
              {adminProfile?.displayName ? `${adminProfile.displayName} · ` : ''}
              {firebaseUser?.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          {isOwnerOrSuperAdmin(activeRole) && (
            <button
              type="button"
              onClick={() => setActiveTab('sheets')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-black/15 hover:bg-black/25 text-[11px] font-bold text-[#06070A] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              title="Open Google Sheets Live Sync"
            >
              {sheetSyncing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <span
                  className={`w-2 h-2 rounded-full ${
                    bridgeStatus.configured || (sheetHasToken && sheetConfig?.autoSyncEnabled)
                      ? 'bg-emerald-700 animate-pulse'
                      : sheetConfig?.autoSyncEnabled
                      ? 'bg-amber-700'
                      : 'bg-black/40'
                  }`}
                />
              )}
              <span className="hidden md:inline">
                {sheetSyncing
                  ? 'Sheets Syncing'
                  : bridgeStatus.configured
                  ? 'Sheets 24/7'
                  : sheetHasToken && sheetConfig?.autoSyncEnabled
                  ? 'Sheets Live'
                  : sheetConfig?.autoSyncEnabled
                  ? 'Sheets Setup'
                  : 'Sheets'}
              </span>
            </button>
          )}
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
          <div className="font-price text-xl sm:text-2xl font-extrabold text-[#FACC15] tabular-nums truncate">
            {liveKpis.todayRevenueMmk.toLocaleString()} Ks
          </div>
          <div className="text-[11px] font-price font-semibold text-[#CBD5E1] tabular-nums">
            {liveKpis.todayOrdersCount} orders today
          </div>
        </div>

        <div className="p-4 rounded-2xl apple-glass-surface border border-emerald-400/30 space-y-1">
          <div className="text-[11px] font-medium text-emerald-300">Estimated Net Profit</div>
          <div className="font-price text-xl sm:text-2xl font-extrabold text-emerald-400 tabular-nums truncate">
            {liveKpis.estimatedNetProfitMmk.toLocaleString()} Ks
          </div>
          <div className="text-[11px] font-price font-semibold text-[#CBD5E1] tabular-nums">
            Total active orders: {dashboard?.stats.totalOrdersCount ?? 0}
          </div>
        </div>

        <div className="p-4 rounded-2xl apple-glass-surface border border-white/[0.12] space-y-1">
          <div className="text-[11px] font-medium text-[#94A3B8]">Pending Wallet Top-Ups</div>
          <div className="font-price text-xl sm:text-2xl font-extrabold text-[#FACC15] tabular-nums">
            {liveKpis.pendingTopUpsCount}
          </div>
          <div className="text-[11px] font-price font-semibold text-[#CBD5E1] tabular-nums truncate">
            {liveKpis.pendingTopUpsMmk.toLocaleString()} Ks waiting
          </div>
        </div>

        <div className="p-4 rounded-2xl apple-glass-surface border border-white/[0.12] space-y-1">
          <div className="text-[11px] font-medium text-[#94A3B8]">Processing Orders</div>
          <div className="font-price text-xl sm:text-2xl font-extrabold text-sky-300 tabular-nums">
            {liveKpis.processingOrdersCount}
          </div>
          <div className="text-[11px] font-price font-semibold text-[#CBD5E1] tabular-nums truncate">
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
          <span className="text-[11px] font-mono text-[#FACC15]">
            {
              (
                [
                  'topups',
                  'orders',
                  'catalog',
                  'flash',
                  'promo',
                  'payments',
                  'banners',
                  'contacts',
                  'sheets',
                  'compare',
                  'users',
                  'updates',
                  'tickets',
                  'team',
                  'audit',
                ] as AdminTabId[]
              ).filter((id) => canRoleAccessTab(activeRole, id)).length
            }{' '}
            Modules · {ADMIN_ROLE_META[activeRole].label}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {(
            [
              {
                id: 'topups' as AdminTabId,
                label: 'Top-Ups',
                badge: String(dashboard?.stats.pendingCount ?? 0),
                icon: Wallet,
              },
              {
                id: 'orders' as AdminTabId,
                label: 'Orders',
                badge: String(dashboard?.orders.length ?? 0),
                icon: Receipt,
              },
              {
                id: 'catalog' as AdminTabId,
                label: 'Games & Pricing',
                badge: String(gamesCatalog.length),
                icon: Gamepad2,
              },
              {
                id: 'flash' as AdminTabId,
                label: 'Flash Sales',
                icon: Zap,
              },
              {
                id: 'promo' as AdminTabId,
                label: 'Promo & VIP',
                icon: Crown,
              },
              {
                id: 'payments' as AdminTabId,
                label: 'Payment Accounts',
                icon: CreditCard,
              },
              {
                id: 'banners' as AdminTabId,
                label: 'Banners',
                icon: LayoutTemplate,
              },
              {
                id: 'contacts' as AdminTabId,
                label: 'Contacts & APK',
                icon: Smartphone,
              },
              {
                id: 'sheets' as AdminTabId,
                label: 'Google Sheets',
                icon: FileSpreadsheet,
              },
              {
                id: 'compare' as AdminTabId,
                label: 'Compare & Profit',
                icon: TrendingUp,
              },
              {
                id: 'users' as AdminTabId,
                label: 'Users',
                badge: String(dashboard?.users.length ?? 0),
                icon: Users,
              },
              {
                id: 'updates' as AdminTabId,
                label: 'Updates',
                icon: Megaphone,
              },
              {
                id: 'guides' as AdminTabId,
                label: 'User Guide',
                icon: BookOpen,
              },
              {
                id: 'tickets' as AdminTabId,
                label: 'Support',
                badge: String(dashboard?.tickets.length ?? 0),
                icon: Headphones,
              },
              {
                id: 'team' as AdminTabId,
                label: 'Team & RBAC',
                badge: String(allowlist.filter((e) => e.active).length),
                icon: UserCog,
              },
              {
                id: 'audit' as AdminTabId,
                label: 'Audit Log',
                badge: String(auditLogs.length),
                icon: History,
              },
            ]
          )
            .filter((tab) => canRoleAccessTab(activeRole, tab.id))
            .map((tab) => {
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
            if (!isOwnerOrSuperAdmin(activeRole)) {
              playErrorSound();
              onToast('error', 'Owner / Super Admin သာ Delete / Purge ပြုလုပ်နိုင်ပါသည်');
              return;
            }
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
            if (!isOwnerOrSuperAdmin(activeRole)) {
              playErrorSound();
              onToast('error', 'Owner / Super Admin သာ Delete / Purge ပြုလုပ်နိုင်ပါသည်');
              return;
            }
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

      {/* Sub-Page 3: Apple SaaS Box-Card Games, Pass, Server Prices & Pricing Manager */}
      {activeTab === 'catalog' && (
        <AdminCatalogTab
          gamesCatalog={gamesCatalog}
          catalogOverrides={catalogOverrides}
          editGameId={editGameId}
          editTitle={editTitle}
          editBannerSubtitle={editBannerSubtitle}
          editCategoryLabel={editCategoryLabel}
          editImageUrl={editImageUrl}
          editPackages={editPackages}
          activeCatalogGame={activeCatalogGame}
          baseDefaultPackagesById={baseDefaultPackagesById}
          catalogSections={catalogSections}
          catalogSectionFilter={catalogSectionFilter}
          productSearch={productSearch}
          catalogGameSearch={catalogGameSearch}
          savingCatalog={savingCatalog}
          syncingMmkCatalog={syncingMmkCatalog}
          syncingSoCatalog={syncingSoCatalog}
          bulkApplyingAll={bulkApplyingAll}
          uploadingIconKey={uploadingIconKey}
          hasUnsavedCatalog={hasUnsavedCatalog}
          percentValue={percentValue}
          roundingStep={roundingStep}
          isValidPercent={isValidPercent}
          samplePreviewPrice={samplePreviewPrice}
          hasUndoBackup={Boolean(undoPackagesBackup)}
          percentPresets={[...PERCENT_PRESETS]}
          itemArtOptions={ITEM_ART_OPTIONS}
          onSelectGame={(gameId) => {
            if (gameId !== editGameId) {
              hasUnsavedCatalogRef.current = false;
              setHasUnsavedCatalog(false);
              setEditGameId(gameId);
            }
          }}
          onChangeGameSearch={setCatalogGameSearch}
          onChangeTitle={(val) => {
            setEditTitle(val);
            setHasUnsavedCatalog(true);
          }}
          onChangeBannerSubtitle={(val) => {
            setEditBannerSubtitle(val);
            setHasUnsavedCatalog(true);
          }}
          onChangeCategoryLabel={(val) => {
            setEditCategoryLabel(val);
            setHasUnsavedCatalog(true);
          }}
          onChangeImageUrl={(val) => {
            setEditImageUrl(val);
            setHasUnsavedCatalog(true);
          }}
          onChangeSectionFilter={setCatalogSectionFilter}
          onChangeProductSearch={setProductSearch}
          onChangePercentValue={setPercentValue}
          onChangeRoundingStep={setRoundingStep}
          onPackageFieldChange={handlePackageFieldChange}
          onServerPriceChange={handleServerPriceChange}
          onMovePackage={movePackageRow}
          onAddPackage={handleAddPackageRow}
          onRemovePackage={handleRemovePackageRow}
          onUploadIcon={handleUploadIconFile}
          onApplyPercentSelected={handleApplyPercentToSelectedGame}
          onUndoPercent={handleUndoPercentAdjustment}
          onBulkApplyPercentAll={handleBulkApplyPercentAllGames}
          onSyncMmk={handleSyncSingleGameMmk}
          onSyncSo={handleSyncSingleGameSo}
          onSaveCatalog={handleSaveCatalogOverride}
          onResetOverride={handleResetCatalogOverride}
        />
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
                        <div className="font-price text-sm font-extrabold text-emerald-400 tabular-nums">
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

      {/* Sub-Page 8B: Welcome Image & Step-by-Step User Guides */}
      {activeTab === 'guides' && (
        <AdminGuideTab
          adminUid={firebaseUser?.uid || ''}
          onShowToast={(msg) => onToast('success', msg)}
        />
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

      {/* Sub-Page 10B: Google Sheets & Firebase Live Auto-Record */}
      {activeTab === 'sheets' && (
        <AdminGoogleSheetsTab
          config={sheetConfig}
          loadingConfig={loadingSheetConfig}
          connectedEmail={sheetConnectedEmail}
          hasToken={sheetHasToken}
          connecting={sheetConnecting}
          creating={sheetCreating}
          syncing={sheetSyncing}
          savingLink={sheetSavingLink}
          lastError={sheetLastError}
          lastResult={sheetLastResult}
          firestoreDailyCount={firestoreDailyRecords.length}
          dailySaving={dailySaving}
          liveDailyRecords={liveLedger.dailyRecords}
          gameSummaries={liveLedger.gameSummaries}
          transactionsCount={dashboard?.transactions.length ?? 0}
          ordersCount={dashboard?.orders.length ?? 0}
          usersCount={dashboard?.users.length ?? 0}
          bridgeStatus={bridgeStatus}
          bridgeSaving={bridgeSaving}
          onSaveBridge={handleSaveSheetsBridge}
          onRemoveBridge={handleRemoveSheetsBridge}
          onConnectGoogle={handleConnectGoogleSheets}
          onDisconnectGoogle={handleDisconnectGoogleSheets}
          onCreateSpreadsheet={handleCreateMasterSheet}
          onLinkExistingSheet={handleLinkExistingSheet}
          onToggleAutoSync={handleToggleSheetAutoSync}
          onSyncNow={() => executeLiveSheetSync({ silent: false, force: true })}
          onToast={onToast}
        />
      )}

      {/* Sub-Page 11: Promo Codes & VIP Loyalty */}
      {activeTab === 'promo' && <AdminPromoAndVipTab onToast={onToast} />}

      {/* Sub-Page 12: Flash Sales & Limited-Time Deals */}
      {activeTab === 'flash' && (
        <AdminFlashSalesTab gamesCatalog={gamesCatalog} onToast={onToast} />
      )}

      {/* Sub-Page 13: Multi-Admin Team & RBAC Allowlist (Owner / Super Admin) */}
      {activeTab === 'team' && adminProfile && isOwnerOrSuperAdmin(adminProfile.role) && (
        <AdminTeamTab
          currentAdmin={adminProfile}
          allowlist={allowlist}
          activeAdmins={activeAdmins}
          onToast={onToast}
        />
      )}

      {/* Sub-Page 14: Immutable Admin Audit Log */}
      {activeTab === 'audit' && adminProfile && (
        <AdminAuditLogTab currentAdmin={adminProfile} logs={auditLogs} />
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
                  <div className="font-price text-sm font-extrabold text-emerald-400 mt-0.5 tabular-nums">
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

      {/* Floating Rounded Admin Chat Button & Console Overlay (Every Admin Screen) */}
      {passcodeUnlocked &&
        adminProfile &&
        (isOwnerOrSuperAdmin(adminProfile.role) ||
          adminProfile.role === 'wallet_admin' ||
          adminProfile.role === 'order_staff') && (
          <AdminChatDrawer
            adminEmail={adminProfile.email || firebaseUser?.email || ''}
            adminDisplayName={adminProfile.displayName || 'HJN Admin'}
          />
        )}
    </div>
  );
};
