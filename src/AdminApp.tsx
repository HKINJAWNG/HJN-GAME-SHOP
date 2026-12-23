import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ExternalLink, Moon, Shield, Sun } from 'lucide-react';
import { auth, consumeGoogleRedirectResult } from './firebase';
import { AdminView } from './components/AdminView';
import { DynamicToast, ToastPayload, ToastVariant } from './components/DynamicToast';
import { IntroVideoOverlay } from './components/IntroVideoOverlay';
import { BRAND_LOGO_PATH, GAME_PRODUCTS } from './data/shopData';
import {
  getDefaultAndroidApkConfig,
  getDefaultHeroBanners,
  getDefaultPaymentProviders,
  getDefaultSupportChannels,
  mergeGamesCatalog,
  subscribeAndroidApkConfig,
  subscribeCatalogOverrides,
  subscribeHeroBanners,
  subscribePaymentMethods,
  subscribeSupportChannels,
} from './services/firestoreShopService';
import type {
  AndroidApkConfig,
  CatalogGameOverride,
  HeroBannerConfig,
  PaymentProviderConfig,
  SupportChannelConfig,
} from './types/shop';

const ADMIN_THEME_KEY = 'hjn_admin_theme';

export function AdminApp() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showIntroVideo, setShowIntroVideo] = useState(true);
  const [entryNonce] = useState<number>(1);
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
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [uiTheme, setUiTheme] = useState<'dark' | 'light'>(() => {
    try {
      return window.localStorage.getItem(ADMIN_THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = uiTheme;
    try {
      window.localStorage.setItem(ADMIN_THEME_KEY, uiTheme);
    } catch {
      // Ignore storage errors
    }
  }, [uiTheme]);

  const showToast = useCallback(
    (variant: ToastVariant, title: string, description?: string) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: `admin-toast-${Date.now()}`,
        variant,
        title,
        description,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3600);
    },
    []
  );

  // Listen to Firebase Auth state & handle redirect result for Android WebView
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

  // Real-time Firestore subscriptions connected directly to the `hjngameshop` database
  useEffect(() => {
    const unsubCatalog = subscribeCatalogOverrides((overrides) => {
      setCatalogOverrides(overrides);
    });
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
    return () => {
      unsubCatalog();
      unsubPayments();
      unsubBanners();
      unsubContacts();
      unsubApk();
    };
  }, []);

  const gamesCatalog = useMemo(
    () => mergeGamesCatalog(GAME_PRODUCTS, catalogOverrides),
    [catalogOverrides]
  );

  const handleOpenStorefront = useCallback(() => {
    window.location.href = '/';
  }, []);

  const handleIntroComplete = useCallback(() => {
    setShowIntroVideo(false);
  }, []);

  return (
    <div className="min-h-screen flex flex-col text-[#F8FAFC] relative isolate overflow-x-clip">
      {showIntroVideo && <IntroVideoOverlay onComplete={handleIntroComplete} />}
      {/* Signature HJN Vibrant Blurred Yellow Gradient Backdrop */}
      <div aria-hidden="true" className="hjn-grid-backdrop">
        <div className="hjn-grid-ambient" />
        <div className="hjn-grid-base" />
        <div className="hjn-grid-glow" />
        <div className="hjn-grid-spotlight" />
        <div className="hjn-grid-vignette" />
      </div>

      <DynamicToast toast={toast} onDismiss={() => setToast(null)} />

      {!showIntroVideo && (
        <>
          {/* Standalone Admin Console Top Bar */}
          <header className="sticky top-0 z-30 border-b border-white/[0.11] bg-[#07080C]/78 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl overflow-hidden border border-yellow-400/40 bg-black/60 shrink-0 shadow-sm">
                  <img
                    src={BRAND_LOGO_PATH}
                    alt="HJN Admin Console"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="font-brand text-xs sm:text-sm font-extrabold tracking-tight text-[#F8FAFC] truncate">
                      HJN GAME SHOP
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-yellow-400/15 border border-yellow-400/35 text-[9px] font-bold tracking-wider uppercase text-[#FACC15]">
                      <Shield className="w-2.5 h-2.5" />
                      Admin
                    </span>
                  </div>
                  <p className="text-[10px] text-[#94A3B8] truncate hidden sm:block">
                    Standalone Operations Console · Real-time Sync
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="/"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl apple-glass-panel border border-white/[0.12] hover:border-[#FACC15]/60 text-[11px] font-semibold text-[#CBD5E1] hover:text-[#FACC15] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Storefront</span>
                </a>
                <button
                  type="button"
                  onClick={() => setUiTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                  aria-label={uiTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="w-9 h-9 rounded-xl apple-glass-panel border border-white/[0.12] hover:border-[#FACC15]/60 flex items-center justify-center text-[#FACC15] cursor-pointer transition-colors"
                >
                  {uiTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 w-full pb-12">
            {!authReady ? (
              <div className="max-w-md mx-auto px-4 py-20 text-center">
                <div className="p-6 rounded-3xl apple-glass-surface border border-white/[0.12] space-y-2">
                  <p className="text-sm font-bold text-[#FACC15]">Admin Console ချိတ်ဆက်နေသည်...</p>
                  <p className="text-xs text-[#94A3B8]">
                    Secure session နှင့် live Firestore database စစ်ဆေးနေပါသည်။
                  </p>
                </div>
              </div>
            ) : (
              <AdminView
                firebaseUser={firebaseUser}
                entryNonce={entryNonce}
                standaloneMode
                gamesCatalog={gamesCatalog}
                catalogOverrides={catalogOverrides}
                paymentProviders={paymentProviders}
                heroBanners={heroBanners}
                supportChannels={supportChannels}
                apkConfig={apkConfig}
                onBack={handleOpenStorefront}
                onToast={showToast}
              />
            )}
          </main>
        </>
      )}
    </div>
  );
}

export default AdminApp;
