import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, consumeGoogleRedirectResult, signOutFirebase } from './firebase';
import {
  createOrderInFirestore,
  getDefaultAndroidApkConfig,
  getDefaultHeroBanners,
  getDefaultPaymentProviders,
  getDefaultSupportChannels,
  mergeGamesCatalog,
  submitTicketToFirestore,
  submitWalletTopUpToFirestore,
  subscribeActiveFlashSales,
  subscribeAndroidApkConfig,
  subscribeCatalogOverrides,
  subscribeHeroBanners,
  subscribePaymentMethods,
  subscribePublicAnnouncements,
  subscribeSupportChannels,
  subscribeUserShopData,
  subscribeUserVouchers,
} from './services/firestoreShopService';
import { getVipTierInfo } from './utils/vipTier';
import { usePWAInstall } from './hooks/usePWAInstall';
import { TopBar, AppView } from './components/TopBar';
import { HomeView } from './components/HomeView';
import { AllGamesView } from './components/AllGamesView';
import { SocialAppsView } from './components/SocialAppsView';
import { GameShopView, ReorderPrefillContext } from './components/GameShopView';
import { WalletView } from './components/WalletView';
import { OrdersView } from './components/OrdersView';
import { AccountView } from './components/AccountView';
import { GuideView } from './components/GuideView';
import { SupportView } from './components/SupportView';
import { AdminChatView } from './components/AdminChatView';
import { NotificationsView } from './components/NotificationsView';
import { LeaderboardView } from './components/LeaderboardView';
import { LuckySpinView } from './components/LuckySpinView';
import { InviteEarnView } from './components/InviteEarnView';
import { ForgotPasswordModal } from './components/ForgotPasswordModal';
import { GameIdCheckerView } from './components/GameIdCheckerView';
import { PrivacyPolicyView, TermsView, AccountDeletionView } from './components/LegalViews';
import { BottomNav } from './components/BottomNav';
import { PlatformModal } from './components/PlatformModal';
import { SideMenuDrawer } from './components/SideMenuDrawer';
import { NotificationModal, NotificationMode } from './components/NotificationModal';
import { RegisterModal } from './components/RegisterModal';
import { IntroVideoOverlay } from './components/IntroVideoOverlay';
import { DynamicToast, ToastPayload, ToastVariant } from './components/DynamicToast';
import { MessageCircle, WifiOff } from 'lucide-react';
import { ADMIN_CHAT_AVATAR_PATH, GAME_PRODUCTS, UPDATE_ANNOUNCEMENTS } from './data/shopData';
import {
  fetchServerGuideConfig,
  getDefaultUserGuideConfig,
  subscribeAdminChatPresence,
  subscribeUserChatThread,
  subscribeUserGuideConfig,
} from './services/guideAndChatService';
import {
  isSoundEnabled,
  playClickSound,
  playErrorSound,
  playNotificationSound,
  playOrderSuccessSound,
  playTopUpSuccessSound,
  setSoundEnabled,
} from './utils/soundEffects';
import {
  AdminChatPresence,
  AndroidApkConfig,
  AppNotificationMessage,
  CatalogGameOverride,
  FlashSaleRecord,
  GameProduct,
  HeroBannerConfig,
  ItemPackage,
  OrderRecord,
  PaymentProviderConfig,
  SavedGameId,
  SupportChannelConfig,
  SupportTicket,
  UpdateAnnouncement,
  UserAccount,
  UserGuideConfig,
  VoucherRecord,
  WalletTransaction,
} from './types/shop';

const SAVED_IDS_STORAGE_KEY = 'hjn_saved_game_ids_v1';
const UI_FLAGS_STORAGE_KEY = 'hjn_ui_flags_v1';
const HIDE_NOTIF_DATE_KEY = 'hjn_hide_notif_date';

function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function isHiddenToday(storageKey: string): boolean {
  try {
    return localStorage.getItem(storageKey) === getTodayDateKey();
  } catch {
    return false;
  }
}

function markHiddenToday(storageKey: string): void {
  try {
    localStorage.setItem(storageKey, getTodayDateKey());
  } catch {
    // Ignore storage quota error
  }
}

interface UiFlags {
  lastSeenNotifCount: number;
  hasSeenRegisterGuide: boolean;
  hasSeenPostRegisterGuide: boolean;
}

function loadUiFlags(): UiFlags {
  try {
    const raw = localStorage.getItem(UI_FLAGS_STORAGE_KEY);
    if (!raw) {
      return {
        lastSeenNotifCount: 0,
        hasSeenRegisterGuide: false,
        hasSeenPostRegisterGuide: false,
      };
    }
    const parsed = JSON.parse(raw) as Partial<UiFlags>;
    return {
      lastSeenNotifCount:
        typeof parsed.lastSeenNotifCount === 'number' ? parsed.lastSeenNotifCount : 0,
      hasSeenRegisterGuide: Boolean(parsed.hasSeenRegisterGuide),
      hasSeenPostRegisterGuide: Boolean(parsed.hasSeenPostRegisterGuide),
    };
  } catch {
    return {
      lastSeenNotifCount: 0,
      hasSeenRegisterGuide: false,
      hasSeenPostRegisterGuide: false,
    };
  }
}

function loadSavedGameIds(): SavedGameId[] {
  try {
    const raw = localStorage.getItem(SAVED_IDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedGameId[]) : [];
  } catch {
    return [];
  }
}

function getInitialAppView(): AppView {
  try {
    const params = new URLSearchParams(window.location.search);
    const page = (params.get('page') || '').toLowerCase();
    const path = window.location.pathname.toLowerCase();
    if (page === 'privacy' || path === '/privacy' || path === '/privacy-policy') return 'privacy';
    if (page === 'terms' || path === '/terms') return 'terms';
    if (page === 'delete-account' || path === '/account-deletion' || path === '/delete-account') {
      return 'account-deletion';
    }
    if (page === 'leaderboard' || path === '/leaderboard') return 'leaderboard';
    if (page === 'lucky-spin' || path === '/lucky-spin') return 'lucky-spin';
    if (page === 'invite' || path === '/invite') return 'invite';
    if (page === 'id-checker' || path === '/id-checker') return 'id-checker';
    if (page === 'games' || page === 'all-games' || path === '/games' || path === '/all-games') {
      return 'all-games';
    }
    if (page === 'social' || path === '/social') return 'social';
  } catch {
    // Ignore URL parse error
  }
  return 'home';
}

function getInitialInviteCode(): string {
  try {
    const ref = new URLSearchParams(window.location.search).get('ref') || '';
    return ref.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  } catch {
    return '';
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);

  const [account, setAccount] = useState<UserAccount | null>(null);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [notifications, setNotifications] = useState<AppNotificationMessage[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [vouchers, setVouchers] = useState<VoucherRecord[]>([]);

  const [savedGameIds, setSavedGameIds] = useState<SavedGameId[]>(() => loadSavedGameIds());
  const [uiFlags, setUiFlags] = useState<UiFlags>(() => loadUiFlags());

  const [activeView, setActiveView] = useState<AppView>(() => getInitialAppView());
  const [selectedGame, setSelectedGame] = useState<GameProduct | null>(null);
  const [reorderPrefill, setReorderPrefill] = useState<ReorderPrefillContext | null>(null);
  const [suggestedTopUp, setSuggestedTopUp] = useState<number | undefined>(undefined);
  const [supportOrderIdPrefill, setSupportOrderIdPrefill] = useState<string | undefined>(undefined);
  const [platformModalId, setPlatformModalId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const [pendingInviteCode] = useState<string>(() => getInitialInviteCode());
  const [showIntroVideo, setShowIntroVideo] = useState<boolean>(true);
  const [soundEnabledState, setSoundEnabledState] = useState<boolean>(() => isSoundEnabled());
  const [announcements, setAnnouncements] = useState<UpdateAnnouncement[]>(UPDATE_ANNOUNCEMENTS);
  const [catalogOverrides, setCatalogOverrides] = useState<Record<string, CatalogGameOverride>>(
    {}
  );
  const [paymentProviders, setPaymentProviders] = useState<PaymentProviderConfig[]>(() =>
    getDefaultPaymentProviders()
  );
  const [heroBanners, setHeroBanners] = useState<HeroBannerConfig[]>(() =>
    getDefaultHeroBanners()
  );
  const [supportChannels, setSupportChannels] = useState<SupportChannelConfig[]>(() =>
    getDefaultSupportChannels()
  );
  const [apkConfig, setApkConfig] = useState<AndroidApkConfig>(() =>
    getDefaultAndroidApkConfig()
  );
  const [flashSales, setFlashSales] = useState<FlashSaleRecord[]>([]);
  const [guideConfig, setGuideConfig] = useState<UserGuideConfig>(() =>
    getDefaultUserGuideConfig()
  );
  const [adminChatPresence, setAdminChatPresence] = useState<AdminChatPresence>({
    online: false,
  });
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [userDocLoaded, setUserDocLoaded] = useState(false);
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const [notifMode, setNotifMode] = useState<NotificationMode>(null);
  const [uiTheme, setUiTheme] = useState<'dark' | 'light'>(() => {
    try {
      return window.localStorage.getItem('hjn_ui_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = uiTheme;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', uiTheme === 'light' ? '#FFFDF5' : '#050608');
    }
    try {
      window.localStorage.setItem('hjn_ui_theme', uiTheme);
    } catch {
      // Ignore storage errors in private browsing modes
    }
  }, [uiTheme]);

  const pwa = usePWAInstall();

  const gamesCatalog = useMemo(
    () => mergeGamesCatalog(GAME_PRODUCTS, catalogOverrides),
    [catalogOverrides]
  );

  const gamesOnlyCatalog = useMemo(
    () => gamesCatalog.filter((item) => item.kind !== 'social' && !item.id.startsWith('social-')),
    [gamesCatalog]
  );

  const socialCatalog = useMemo(
    () => gamesCatalog.filter((item) => item.kind === 'social' || item.id.startsWith('social-')),
    [gamesCatalog]
  );

  const activeGame = useMemo(() => {
    if (!selectedGame) return null;
    return gamesCatalog.find((g) => g.id === selectedGame.id) ?? selectedGame;
  }, [gamesCatalog, selectedGame]);

  const toastTimerRef = useRef<number | null>(null);
  const hasSyncedWalletRef = useRef(false);
  const lastKnownBalanceRef = useRef<number>(0);
  const privateInfoRef = useRef<{ email: string; phoneOrHandle: string } | null>(null);
  const hasInitializedNotifRef = useRef(false);

  const showToast = useCallback(
    (variant: ToastVariant, title: string, description?: string) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: `toast-${Date.now()}`,
        variant,
        title,
        description,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3400);
    },
    []
  );

  const handleIntroComplete = useCallback(() => {
    setShowIntroVideo(false);
  }, []);

  // Global UI click sound effect
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-intro-overlay="true"]')) return;
      if (target.closest('button, [role="button"], a, input[type="checkbox"]')) {
        playClickSound();
      }
    };
    document.addEventListener('click', handleGlobalClick, true);
    return () => document.removeEventListener('click', handleGlobalClick, true);
  }, []);

  // Persist local non-authoritative preferences (Saved Game IDs & Notice flags)
  useEffect(() => {
    try {
      localStorage.setItem(SAVED_IDS_STORAGE_KEY, JSON.stringify(savedGameIds));
    } catch {
      // Ignore storage quota error
    }
  }, [savedGameIds]);

  useEffect(() => {
    try {
      localStorage.setItem(UI_FLAGS_STORAGE_KEY, JSON.stringify(uiFlags));
    } catch {
      // Ignore storage quota error
    }
  }, [uiFlags]);

  // Listen to Firebase Auth state & consume Android WebView redirect result
  useEffect(() => {
    void consumeGoogleRedirectResult().then((redirectUser) => {
      if (redirectUser) {
        setFirebaseUser(redirectUser);
        setAuthReady(true);
      }
    });
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe to public store announcements
  useEffect(() => {
    const unsub = subscribePublicAnnouncements((items) => {
      setAnnouncements(items);
    });
    return () => unsub();
  }, []);

  // Subscribe to Welcome Image & User Guide Config (Firestore + Server fallback)
  useEffect(() => {
    let fromFirestore = false;
    const unsub = subscribeUserGuideConfig((cfg) => {
      fromFirestore = true;
      setGuideConfig(cfg);
    });
    void fetchServerGuideConfig().then((srvCfg) => {
      if (srvCfg && !fromFirestore) {
        setGuideConfig(srvCfg);
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to live Admin Chat Online/Offline presence
  useEffect(() => {
    const unsub = subscribeAdminChatPresence(setAdminChatPresence);
    return () => unsub();
  }, []);

  // Subscribe to customer unread Admin Chat count
  useEffect(() => {
    if (!firebaseUser?.uid) {
      setUnreadChatCount(0);
      return;
    }
    const unsub = subscribeUserChatThread(firebaseUser.uid, (thread) => {
      setUnreadChatCount(thread?.unreadForUser ?? 0);
    });
    return () => unsub();
  }, [firebaseUser?.uid]);

  // Subscribe to live Admin Game & Item Catalog overrides
  useEffect(() => {
    const unsub = subscribeCatalogOverrides((overrides) => {
      setCatalogOverrides(overrides);
    });
    return () => unsub();
  }, []);

  // Subscribe to live Payment Methods, Hero Banners, Support Contacts, and Android APK Config
  useEffect(() => {
    const unsubPayments = subscribePaymentMethods((items) => {
      setPaymentProviders(items);
    });
    const unsubBanners = subscribeHeroBanners((items) => {
      setHeroBanners(items);
    });
    const unsubContacts = subscribeSupportChannels((items) => {
      setSupportChannels(items);
    });
    const unsubApk = subscribeAndroidApkConfig((cfg) => {
      setApkConfig(cfg);
    });
    const unsubFlash = subscribeActiveFlashSales((items) => {
      setFlashSales(items);
    });
    return () => {
      unsubPayments();
      unsubBanners();
      unsubContacts();
      unsubApk();
      unsubFlash();
    };
  }, []);

  // Subscribe to authenticated user's Firestore data ONLY after authReady + firebaseUser
  useEffect(() => {
    if (!authReady) return;

    if (!firebaseUser) {
      setUserDocLoaded(true);
      hasSyncedWalletRef.current = false;
      lastKnownBalanceRef.current = 0;
      privateInfoRef.current = null;
      setAccount(null);
      setWalletBalance(0);
      setOrders([]);
      setTransactions([]);
      setNotifications([]);
      setTickets([]);
      setVouchers([]);

      if (!hasInitializedNotifRef.current) {
        hasInitializedNotifRef.current = true;
        if (!uiFlags.hasSeenRegisterGuide) {
          setNotifMode('register-guide');
        }
      }
      return;
    }

    setUserDocLoaded(false);

    const unsubscribe = subscribeUserShopData(firebaseUser.uid, {
      onUserDoc: (userDoc) => {
        setUserDocLoaded(true);
        if (!userDoc) {
          setAccount(null);
          setWalletBalance(0);
          hasSyncedWalletRef.current = false;
          lastKnownBalanceRef.current = 0;
          if (!hasInitializedNotifRef.current) {
            hasInitializedNotifRef.current = true;
            if (!uiFlags.hasSeenRegisterGuide) {
              setNotifMode('register-guide');
            }
          }
          return;
        }

        if (
          hasSyncedWalletRef.current &&
          userDoc.walletBalance > lastKnownBalanceRef.current
        ) {
          const added = userDoc.walletBalance - lastKnownBalanceRef.current;
          playNotificationSound();
          showToast(
            'wallet',
            'Wallet ထဲသို့ ငွေဝင်ရောက်ပြီးပါပြီ',
            `+${added.toLocaleString()} Ks ထည့်သွင်းပြီးပါပြီ`
          );
        }

        lastKnownBalanceRef.current = userDoc.walletBalance;
        hasSyncedWalletRef.current = true;
        setWalletBalance(userDoc.walletBalance);

        const pInfo = privateInfoRef.current;
        setAccount({
          accountId: userDoc.accountId,
          name: userDoc.name,
          phoneOrHandle: pInfo?.phoneOrHandle || '-',
          email: pInfo?.email || firebaseUser.email || '',
          points: userDoc.points,
          totalSpentMmk: userDoc.totalSpentMmk,
          checkInStreak: userDoc.checkInStreak,
          lastCheckInDayKey: userDoc.lastCheckInDayKey,
          spinTickets: userDoc.spinTickets,
          lastLuckySpinDayKey: userDoc.lastLuckySpinDayKey,
          createdAt: userDoc.createdAt,
        });

        if (!hasInitializedNotifRef.current) {
          hasInitializedNotifRef.current = true;
          if (!uiFlags.hasSeenPostRegisterGuide) {
            setNotifMode('post-register-guide');
          } else if (!isHiddenToday(HIDE_NOTIF_DATE_KEY)) {
            setNotifMode('returning-services');
          }
        }
      },
      onPrivateInfo: (info) => {
        privateInfoRef.current = info;
        if (info) {
          setAccount((prev) =>
            prev
              ? {
                  ...prev,
                  email: info.email || firebaseUser.email || prev.email,
                  phoneOrHandle: info.phoneOrHandle || prev.phoneOrHandle,
                }
              : prev
          );
        }
      },
      onTopUps: setTransactions,
      onOrders: setOrders,
      onNotifications: setNotifications,
      onTickets: setTickets,
    });
    const unsubVouchers = subscribeUserVouchers(firebaseUser.uid, setVouchers);

    return () => {
      unsubscribe();
      unsubVouchers();
    };
  }, [authReady, firebaseUser?.uid, showToast]);

  const navigateTo = (view: AppView) => {
    if (view === 'wallet' && (!firebaseUser || !account)) {
      setMenuOpen(false);
      setRegisterModalOpen(true);
      return;
    }
    if (view === 'notifications') {
      setUiFlags((prev) => ({
        ...prev,
        lastSeenNotifCount: notifications.length,
      }));
    }
    setSelectedGame(null);
    setReorderPrefill(null);
    setActiveView(view);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRegisterSuccess = (newAccount: UserAccount, nextBalance: number) => {
    const shouldShowPostGuide = !uiFlags.hasSeenPostRegisterGuide;
    setAccount(newAccount);
    setWalletBalance(nextBalance);
    lastKnownBalanceRef.current = nextBalance;
    hasSyncedWalletRef.current = true;
    setUiFlags((prev) => ({ ...prev, hasSeenRegisterGuide: true }));
    setRegisterModalOpen(false);

    showToast('success', 'Account Register အောင်မြင်ပါသည်', `ID: ${newAccount.accountId}`);

    if (shouldShowPostGuide) {
      setNotifMode('post-register-guide');
    }
  };

  const handleNotificationSkip = () => {
    if (notifMode === 'register-guide') {
      setUiFlags((prev) => ({ ...prev, hasSeenRegisterGuide: true }));
    } else if (notifMode === 'post-register-guide') {
      setUiFlags((prev) => ({ ...prev, hasSeenPostRegisterGuide: true }));
    }
    setNotifMode(null);
  };

  const handleHideNotifToday = () => {
    markHiddenToday(HIDE_NOTIF_DATE_KEY);
    setNotifMode(null);
    showToast('info', 'ဒီနေ့အတွက် Startup Notice ပိတ်ထားပါပြီ');
  };

  const handleTopUpWallet = async (
    amountMmk: number,
    providerName: string,
    refCode: string,
    receiptName?: string,
    receiptPreviewUrl?: string
  ): Promise<string> => {
    if (!firebaseUser || !account) {
      setRegisterModalOpen(true);
      return '';
    }

    try {
      const txId = await submitWalletTopUpToFirestore({
        uid: firebaseUser.uid,
        account,
        amountMmk,
        providerName,
        refCode,
        receiptName,
        receiptPreviewUrl,
      });

      playTopUpSuccessSound();
      showToast(
        'wallet',
        'ငွေဖြည့်အော်ဒါ တင်ပြီးပါပြီ',
        `${providerName} · ${amountMmk.toLocaleString()} Ks (Admin စစ်ဆေးနေဆဲ)`
      );
      window.setTimeout(() => {
        playNotificationSound();
      }, 420);

      return txId;
    } catch (error) {
      playErrorSound();
      const message =
        error instanceof Error ? error.message : 'ငွေဖြည့်အော်ဒါ တင်ရာတွင် အမှားရှိနေပါသည်';
      showToast('error', 'ငွေဖြည့်အော်ဒါ မအောင်မြင်ပါ', message);
      return '';
    }
  };

  const handleSaveGameId = (
    gameId: string,
    playerId: string,
    zoneId?: string,
    playerName?: string
  ) => {
    setSavedGameIds((prev) => {
      const existingIndex = prev.findIndex(
        (s) => s.gameId === gameId && s.playerId === playerId && s.zoneId === zoneId
      );
      if (existingIndex >= 0) {
        if (!playerName || prev[existingIndex].playerName === playerName) {
          return prev;
        }
        const updated = [...prev];
        updated[existingIndex] = { ...updated[existingIndex], playerName };
        return updated;
      }

      const newEntry: SavedGameId = {
        id: `SID-${Date.now()}`,
        gameId,
        playerId,
        zoneId,
        playerName,
        label: zoneId ? `${playerId} (${zoneId})` : playerId,
      };
      return [newEntry, ...prev];
    });
  };

  const handleCompletePurchase = async (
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
  ): Promise<OrderRecord | null> => {
    if (!firebaseUser || !account) {
      setRegisterModalOpen(true);
      return null;
    }

    const effectiveUnit =
      promo?.flashSaleId && typeof promo.expectedFlashSalePriceMmk === 'number'
        ? promo.expectedFlashSalePriceMmk
        : pkg.priceMmk;
    const subtotalCost = effectiveUnit * Math.max(1, quantity);
    const expectedDiscount = promo?.promoCode
      ? Math.max(0, Math.min(subtotalCost, Math.round(promo.expectedDiscountMmk || 0)))
      : promo?.voucherId
      ? Math.min(subtotalCost, Math.round(promo.expectedDiscountMmk || 500))
      : 0;
    const expectedPaid = Math.max(0, subtotalCost - expectedDiscount);
    if (walletBalance < expectedPaid) return null;

    const prevKnownBalance = lastKnownBalanceRef.current;
    lastKnownBalanceRef.current = Math.max(0, walletBalance - expectedPaid);

    try {
      const order = await createOrderInFirestore({
        uid: firebaseUser.uid,
        account,
        currentWalletBalance: walletBalance,
        currentPoints: account.points,
        game,
        pkg,
        quantity,
        playerId,
        zoneId,
        serverRegion,
        playerName,
        promoCode: promo?.promoCode,
        voucherId: promo?.voucherId,
        voucherCode: promo?.voucherCode,
        expectedDiscountMmk: expectedDiscount,
        flashSaleId: promo?.flashSaleId,
        expectedFlashSalePriceMmk: promo?.expectedFlashSalePriceMmk,
        vipPointsMultiplier: promo?.vipPointsMultiplier,
      });

      playOrderSuccessSound();
      showToast(
        'order',
        'Order အောင်မြင်ပါသည်',
        `${game.title} · ${pkg.label} ဖြည့်သွင်းပေးပြီးပါပြီ`
      );
      window.setTimeout(() => {
        playNotificationSound();
      }, 460);

      return order;
    } catch (error) {
      lastKnownBalanceRef.current = prevKnownBalance;
      playErrorSound();
      const message =
        error instanceof Error ? error.message : 'Order တင်ရာတွင် အမှားရှိနေပါသည်';
      showToast('error', 'ဝယ်ယူမှု မအောင်မြင်ပါ', message);
      return null;
    }
  };

  const handleQuickReorder = (order: OrderRecord) => {
    const game = gamesCatalog.find((g) => g.id === order.gameId);
    if (!game) {
      showToast('error', 'Game Package ရှာမတွေ့ပါ');
      return;
    }
    setReorderPrefill({
      packageLabel: order.packageLabel,
      playerId: order.playerId,
      zoneId: order.zoneId,
      serverRegion: order.serverRegion,
      playerName: order.playerName,
      nonce: Date.now(),
    });
    setSelectedGame(game);
    showToast('info', `Quick Re-Order · ${order.packageLabel}`, `Player ID: ${order.playerId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectFlashDeal = (sale: FlashSaleRecord) => {
    const game = gamesCatalog.find((g) => g.id === sale.gameId);
    if (!game) {
      showToast('error', 'Flash Deal Game ရှာမတွေ့ပါ');
      return;
    }
    setReorderPrefill({
      packageId: sale.packageId,
      packageLabel: sale.packageLabel,
      nonce: Date.now(),
    });
    setSelectedGame(game);
    showToast(
      'info',
      `FLASH DEAL · ${sale.packageLabel}`,
      `${sale.salePriceMmk.toLocaleString()} Ks ဖြင့် ဝယ်ယူနိုင်ပါပြီ`
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReportOrderIssue = (orderId: string) => {
    setSupportOrderIdPrefill(orderId);
    setSelectedGame(null);
    navigateTo('support');
  };

  const handleSubmitTicket = async (
    orderId: string,
    category: string,
    contactInfo: string,
    message: string
  ): Promise<SupportTicket | null> => {
    if (!firebaseUser) {
      setRegisterModalOpen(true);
      showToast('info', 'Support Ticket ပေးပို့ရန် Google Account ဝင်ပေးပါ');
      return null;
    }

    try {
      const ticket = await submitTicketToFirestore({
        uid: firebaseUser.uid,
        accountId: account?.accountId,
        orderId,
        category,
        contactInfo,
        message,
      });
      showToast('success', 'Support Ticket ပေးပို့ပြီးပါပြီ', ticket.id);
      return ticket;
    } catch (error) {
      playErrorSound();
      const errMsg =
        error instanceof Error ? error.message : 'Support Ticket ပေးပို့ရာတွင် အမှားရှိနေပါသည်';
      showToast('error', 'ပေးပို့မှု မအောင်မြင်ပါ', errMsg);
      return null;
    }
  };

  const handleLogout = async () => {
    try {
      await signOutFirebase();
    } catch {
      // Ignore signout error
    }
    setAccount(null);
    setWalletBalance(0);
    setOrders([]);
    setTransactions([]);
    setNotifications([]);
    setTickets([]);
    lastKnownBalanceRef.current = 0;
    hasSyncedWalletRef.current = false;
    privateInfoRef.current = null;
    showToast('info', 'Account မှ ထွက်လိုက်ပါပြီ');
    navigateTo('home');
  };

  const triggerDirectApkDownload = useCallback(() => {
    const url = apkConfig.apkUrl?.trim();
    if (!url) {
      setPlatformModalId('android');
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = apkConfig.fileName || 'HJN-GAME-SHOP.apk';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    showToast(
      'success',
      'HJN GAME SHOP APK ကို Download လုပ်နေပါသည်',
      'Download ပြီးပါက ဖုန်းထဲတွင် Install နှိပ်၍ အသုံးပြုနိုင်ပါသည်'
    );
  }, [apkConfig.apkUrl, apkConfig.fileName, showToast]);

  const handleHomeInstallClick = useCallback(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIosDevice = /iPad|iPhone|iPod/i.test(ua);
    if (isIosDevice) {
      setPlatformModalId('ios-web');
      return;
    }
    if (apkConfig.apkUrl?.trim()) {
      triggerDirectApkDownload();
      return;
    }
    setPlatformModalId('android');
  }, [apkConfig.apkUrl, triggerDirectApkDownload]);

  const effectiveTotalSpentMmk = useMemo(() => {
    const ordersSpend = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + o.priceMmk, 0);
    return Math.max(account?.totalSpentMmk ?? 0, ordersSpend);
  }, [account?.totalSpentMmk, orders]);

  const vipInfo = useMemo(() => getVipTierInfo(effectiveTotalSpentMmk), [effectiveTotalSpentMmk]);

  const pendingTopUps = transactions.filter(
    (t) => t.type === 'topup' && t.status === 'Pending'
  );
  const pendingTxIds = pendingTopUps.map((t) => t.id);
  const hasUnreadNotice =
    pendingTopUps.length > 0 || notifications.length > uiFlags.lastSeenNotifCount;

  return (
    <div className="min-h-screen flex flex-col text-[#F8FAFC] relative isolate overflow-x-clip">
      {/* Vibrant Blurred Electric Yellow Gradient Backdrop */}
      <div aria-hidden="true" className="hjn-grid-backdrop">
        <div className="hjn-grid-ambient" />
        <div className="hjn-grid-base" />
        <div className="hjn-grid-glow" />
        <div className="hjn-grid-spotlight" />
        <div className="hjn-grid-vignette" />
      </div>

      <DynamicToast toast={toast} onDismiss={() => setToast(null)} />

      <TopBar
        walletBalance={walletBalance}
        activeView={activeView}
        isRegistered={Boolean(account)}
        hasUnreadNotice={hasUnreadNotice}
        onNavigate={navigateTo}
        onOpenMenu={() => setMenuOpen(true)}
        onOpenNotifications={() => navigateTo('notifications')}
      />

      {!pwa.isOnline && (
        <div
          role="status"
          className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-2"
        >
          <div className="px-3.5 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-semibold">
              <WifiOff className="w-4 h-4 text-[#FACC15] shrink-0" />
              <span>Offline Mode — အင်တာနက် ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်</span>
            </span>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeGame ? (
          <GameShopView
            game={activeGame}
            account={account}
            walletBalance={walletBalance}
            savedGameIds={savedGameIds}
            prefillContext={reorderPrefill}
            activeFlashSales={flashSales}
            vouchers={vouchers}
            vipPointsMultiplier={vipInfo.current.pointsMultiplier}
            onBack={() => {
              const wasSocial =
                activeGame.kind === 'social' || activeGame.id.startsWith('social-');
              setSelectedGame(null);
              setReorderPrefill(null);
              if (wasSocial) setActiveView('social');
            }}
            onSaveGameId={handleSaveGameId}
            onCompletePurchase={handleCompletePurchase}
            onNeedRegister={() => setRegisterModalOpen(true)}
            onNeedTopUp={(shortfall) => {
              setSelectedGame(null);
              setReorderPrefill(null);
              setSuggestedTopUp(shortfall);
              navigateTo('wallet');
            }}
            onReportOrderIssue={handleReportOrderIssue}
            onOpenIdChecker={() => {
              setSelectedGame(null);
              setReorderPrefill(null);
              navigateTo('id-checker');
            }}
            onToast={showToast}
          />
        ) : (
          <>
            {activeView === 'home' && (
              <HomeView
                gamesCatalog={gamesOnlyCatalog}
                socialCatalog={socialCatalog}
                banners={heroBanners}
                apkConfig={apkConfig}
                account={account}
                flashSales={flashSales}
                recentOrders={orders}
                savedGameIds={savedGameIds}
                latestAnnouncement={announcements[0]}
                onSelectGame={(game) => {
                  setReorderPrefill(null);
                  setSelectedGame(game);
                }}
                onSelectFlashDeal={handleSelectFlashDeal}
                onQuickReorder={handleQuickReorder}
                onNavigate={navigateTo}
                onOpenInstallModal={() => setPlatformModalId('android')}
                onInstallClick={handleHomeInstallClick}
                theme={uiTheme}
                onChangeTheme={setUiTheme}
              />
            )}

            {activeView === 'all-games' && (
              <AllGamesView
                gamesCatalog={gamesOnlyCatalog}
                socialCount={socialCatalog.length}
                activeFlashSales={flashSales}
                onSelectGame={(game) => {
                  setReorderPrefill(null);
                  setSelectedGame(game);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNavigate={navigateTo}
                onBack={() => navigateTo('home')}
              />
            )}

            {activeView === 'social' && (
              <SocialAppsView
                socialCatalog={socialCatalog}
                gamesCount={gamesOnlyCatalog.length}
                activeFlashSales={flashSales}
                onSelectService={(service) => {
                  setReorderPrefill(null);
                  setSelectedGame(service);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNavigate={navigateTo}
                onBack={() => navigateTo('home')}
              />
            )}

            {activeView === 'wallet' && (
              <WalletView
                walletBalance={walletBalance}
                suggestedAmount={suggestedTopUp}
                pendingTopUps={pendingTopUps}
                transactions={transactions}
                paymentProviders={paymentProviders}
                onBack={() => navigateTo('home')}
                onOpenNotifications={() => navigateTo('notifications')}
                onCopySuccess={(msg) => showToast('info', msg)}
                onTopUpWallet={handleTopUpWallet}
              />
            )}

            {activeView === 'notifications' && (
              <NotificationsView
                messages={notifications}
                pendingTxIds={pendingTxIds}
                announcements={announcements}
                onBack={() => navigateTo('home')}
              />
            )}

            {activeView === 'orders' && (
              <OrdersView
                orders={orders}
                transactions={transactions}
                loadingUserData={!authReady || (Boolean(firebaseUser) && !userDocLoaded)}
                onBack={() => navigateTo('home')}
                onGoToShop={() => navigateTo('home')}
                onGoToWallet={() => navigateTo('wallet')}
                onReportOrderIssue={handleReportOrderIssue}
                onQuickReorder={handleQuickReorder}
              />
            )}

            {activeView === 'account' && (
              <AccountView
                account={account}
                walletBalance={walletBalance}
                ordersCount={orders.length}
                totalSpentMmk={effectiveTotalSpentMmk}
                vouchers={vouchers}
                supportChannels={supportChannels}
                loadingUserData={!authReady || (Boolean(firebaseUser) && !userDocLoaded)}
                onNavigate={navigateTo}
                onOpenRegister={() => setRegisterModalOpen(true)}
                onOpenServiceNotif={() => setNotifMode('returning-services')}
                onOpenForgotPassword={() => setForgotPasswordOpen(true)}
                onCopySuccess={(msg) => showToast('info', msg)}
                onLogout={() => void handleLogout()}
              />
            )}

            {activeView === 'leaderboard' && (
              <LeaderboardView
                currentUid={firebaseUser?.uid}
                currentName={account?.name}
                onBack={() => navigateTo('home')}
                onBuyMore={() => navigateTo('all-games')}
              />
            )}

            {activeView === 'lucky-spin' && (
              <LuckySpinView
                firebaseUser={firebaseUser}
                account={account}
                vouchers={vouchers}
                onBack={() => navigateTo('home')}
                onOpenRegister={() => setRegisterModalOpen(true)}
                onOpenInvite={() => navigateTo('invite')}
                onGoToShop={() => navigateTo('all-games')}
                onToast={showToast}
              />
            )}

            {activeView === 'invite' && (
              <InviteEarnView
                firebaseUser={firebaseUser}
                account={account}
                onBack={() => navigateTo('home')}
                onOpenRegister={() => setRegisterModalOpen(true)}
                onOpenLuckySpin={() => navigateTo('lucky-spin')}
                onToast={showToast}
              />
            )}

            {activeView === 'privacy' && (
              <PrivacyPolicyView onBack={() => navigateTo('home')} />
            )}

            {activeView === 'terms' && (
              <TermsView onBack={() => navigateTo('home')} />
            )}

            {activeView === 'account-deletion' && (
              <AccountDeletionView
                firebaseUser={firebaseUser}
                account={account}
                onBack={() => navigateTo('home')}
                onOpenRegister={() => setRegisterModalOpen(true)}
                onDeleted={() => {
                  setAccount(null);
                  setWalletBalance(0);
                  setOrders([]);
                  setTransactions([]);
                  setNotifications([]);
                  setTickets([]);
                  showToast('info', 'Account ကို ဖျက်သိမ်းပြီးပါပြီ');
                }}
              />
            )}

            {activeView === 'guide' && (
              <GuideView
                guideConfig={guideConfig}
                onBack={() => navigateTo('home')}
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'support' && (
              <SupportView
                prefillOrderId={supportOrderIdPrefill}
                tickets={tickets}
                supportChannels={supportChannels}
                onBack={() => navigateTo('home')}
                onCopySuccess={(msg) => showToast('info', msg)}
                onSubmitTicket={handleSubmitTicket}
              />
            )}

            {activeView === 'admin-chat' && (
              <AdminChatView
                uid={firebaseUser?.uid || null}
                account={account}
                presence={adminChatPresence}
                onBack={() => navigateTo('home')}
                onNavigate={navigateTo}
              />
            )}

            {activeView === 'id-checker' && (
              <GameIdCheckerView
                gamesCatalog={gamesOnlyCatalog}
                savedGameIds={savedGameIds}
                onBack={() => navigateTo('home')}
                onSelectGameToShop={(game) => {
                  setReorderPrefill(null);
                  setSelectedGame(game);
                }}
                onSaveGameId={handleSaveGameId}
              />
            )}
          </>
        )}
      </main>

      <BottomNav
        activeView={activeView}
        onNavigate={navigateTo}
        onQuickAction={() => {
          if (!firebaseUser || !account) {
            setRegisterModalOpen(true);
            return;
          }
          navigateTo('wallet');
        }}
      />

      <SideMenuDrawer
        isOpen={menuOpen}
        activeView={activeView}
        gamesCount={gamesOnlyCatalog.length}
        socialCount={socialCatalog.length}
        hasUnreadNotice={hasUnreadNotice}
        unreadChatCount={unreadChatCount}
        soundEnabled={soundEnabledState}
        onClose={() => setMenuOpen(false)}
        onNavigate={navigateTo}
        onOpenPlatforms={() => setPlatformModalId('android')}
        onReplayIntro={() => {
          setMenuOpen(false);
          setShowIntroVideo(true);
        }}
        onToggleSound={() => {
          const next = !soundEnabledState;
          setSoundEnabled(next);
          setSoundEnabledState(next);
          showToast('info', next ? 'UI Sound Effects ဖွင့်ပြီးပါပြီ' : 'UI Sound Effects ပိတ်ထားပါပြီ');
        }}
      />

      {/* Floating Rounded Admin Chat Button (Visible on every customer screen) */}
      {!showIntroVideo && activeView !== 'admin-chat' && (
        <button
          type="button"
          onClick={() => navigateTo('admin-chat')}
          aria-label="Admin Chat ဖွင့်မည်"
          className="apple-press fixed bottom-[88px] right-3.5 lg:bottom-6 lg:right-6 z-30 inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full apple-glass-surface border border-[#FACC15]/55 hover:border-[#FACC15] shadow-[0_10px_28px_rgba(0,0,0,0.55)] cursor-pointer"
        >
          <span className="relative w-7 h-7 rounded-full overflow-hidden border border-yellow-400/50 bg-black shrink-0">
            <img
              src={ADMIN_CHAT_AVATAR_PATH}
              alt="HJN Admin"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <span
              className={`absolute bottom-0 right-0 w-2 h-2 rounded-full ring-1 ring-black ${
                adminChatPresence.online ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </span>
          <MessageCircle className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
          <span className="text-xs font-bold text-[#F8FAFC] whitespace-nowrap">
            Admin Chat
          </span>
          {unreadChatCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full apple-glass-yellow text-[#06070A] font-mono text-[10px] font-bold">
              {unreadChatCount > 99 ? '99+' : unreadChatCount}
            </span>
          )}
        </button>
      )}

      {!showIntroVideo && (
        <NotificationModal
          mode={notifMode}
          accountName={account?.name}
          welcomeImageUrl={guideConfig.welcomeImageUrl}
          onSkip={handleNotificationSkip}
          onHideToday={handleHideNotifToday}
          onStartRegister={() => {
            setUiFlags((prev) => ({ ...prev, hasSeenRegisterGuide: true }));
            setNotifMode(null);
            setRegisterModalOpen(true);
          }}
          onGoToWallet={() => {
            setUiFlags((prev) => ({ ...prev, hasSeenPostRegisterGuide: true }));
            setNotifMode(null);
            navigateTo('wallet');
          }}
        />
      )}

      {showIntroVideo && (
        <IntroVideoOverlay onComplete={handleIntroComplete} />
      )}

      <RegisterModal
        isOpen={registerModalOpen}
        firebaseUser={firebaseUser}
        initialInviteCode={pendingInviteCode}
        onClose={() => setRegisterModalOpen(false)}
        onOpenForgotPassword={() => {
          setRegisterModalOpen(false);
          setForgotPasswordOpen(true);
        }}
        onRegisterSuccess={handleRegisterSuccess}
      />

      <ForgotPasswordModal
        isOpen={forgotPasswordOpen}
        initialEmail={account?.email || firebaseUser?.email || ''}
        onClose={() => setForgotPasswordOpen(false)}
        onSuccess={() =>
          showToast('success', 'Password ပြောင်းလဲမှု အောင်မြင်ပါသည်', 'Password အသစ်ဖြင့် အသုံးပြုနိုင်ပါပြီ')
        }
      />

      <PlatformModal
        initialPlatformId={platformModalId}
        apkConfig={apkConfig}
        pwaInstallable={pwa.isInstallable}
        pwaInstalled={pwa.isInstalled}
        onPromptPwaInstall={() => void pwa.promptInstall()}
        onDirectApkDownload={triggerDirectApkDownload}
        onClose={() => setPlatformModalId(null)}
      />
    </div>
  );
}
