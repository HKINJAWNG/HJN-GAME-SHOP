import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Bell,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Headphones,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Send,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deleteSupportChannelInFirestore,
  getDefaultAndroidApkConfig,
  getDefaultSupportChannels,
  saveAndroidApkConfigInFirestore,
  saveSupportChannelInFirestore,
  seedDefaultSupportChannelsInFirestore,
  uploadApkFile,
} from '../../services/firestoreShopService';
import {
  AdminTelegramStatus,
  TelegramBotKey,
  fetchAdminTelegramStatus,
  sendAdminTelegramTestAlert,
  sendAdminTelegramTestSupportAlert,
  sendAdminTelegramTestTopUpAlert,
  setupAdminTelegramWebhook,
} from '../../services/authResetService';
import {
  AndroidApkConfig,
  SupportChannelConfig,
  SupportChannelIconType,
} from '../../types/shop';
import { ToastVariant } from '../DynamicToast';
import { playErrorSound, playNotificationSound, playTopUpSuccessSound } from '../../utils/soundEffects';

interface AdminContactsAndApkTabProps {
  adminUid?: string;
  apkConfig?: AndroidApkConfig;
  supportChannels?: SupportChannelConfig[];
  onToast: (variant: ToastVariant, title: string, description?: string) => void;
}

const ICON_OPTIONS: { value: SupportChannelIconType; label: string }[] = [
  { value: 'telegram', label: 'Telegram Chat' },
  { value: 'channel', label: 'Telegram Channel' },
  { value: 'viber', label: 'Viber' },
  { value: 'phone', label: 'Phone Call' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'messenger', label: 'Messenger' },
  { value: 'website', label: 'Website / Link' },
];

export function renderSupportChannelIcon(iconType: SupportChannelIconType | string) {
  switch (iconType) {
    case 'phone':
      return <Phone className="w-4 h-4 text-[#FACC15]" />;
    case 'viber':
    case 'messenger':
      return <MessageCircle className="w-4 h-4 text-[#FACC15]" />;
    case 'channel':
    case 'website':
      return <Globe className="w-4 h-4 text-[#FACC15]" />;
    case 'facebook':
      return <Share2 className="w-4 h-4 text-[#FACC15]" />;
    default:
      return <Send className="w-4 h-4 text-[#FACC15]" />;
  }
}

export const AdminContactsAndApkTab: React.FC<AdminContactsAndApkTabProps> = ({
  adminUid,
  apkConfig,
  supportChannels,
  onToast,
}) => {
  // --- 4 Dedicated Telegram Alert Bots Status & Actions ---
  const [tgStatus, setTgStatus] = useState<AdminTelegramStatus | null>(null);
  const [loadingTgStatus, setLoadingTgStatus] = useState(false);
  const [busyBotTest, setBusyBotTest] = useState<TelegramBotKey | null>(null);
  const [busyBotWebhook, setBusyBotWebhook] = useState<TelegramBotKey | null>(null);

  const loadTgStatus = async () => {
    setLoadingTgStatus(true);
    try {
      const status = await fetchAdminTelegramStatus();
      setTgStatus(status);
    } catch {
      setTgStatus({ configured: false, botTokenSet: false, chatIdSet: false });
    } finally {
      setLoadingTgStatus(false);
    }
  };

  useEffect(() => {
    void loadTgStatus();
  }, []);

  const handleTestBot = async (botKey: TelegramBotKey) => {
    setBusyBotTest(botKey);
    try {
      const res =
        botKey === 'wallet'
          ? await sendAdminTelegramTestTopUpAlert('wallet')
          : botKey === 'support'
          ? await sendAdminTelegramTestSupportAlert()
          : await sendAdminTelegramTestAlert(botKey);
      playTopUpSuccessSound();
      onToast(
        'success',
        res.delivered ? `${botKey.toUpperCase()} Bot Test Alert ပို့ပြီးပါပြီ` : 'Request ပို့ပြီးပါပြီ',
        'Telegram ထဲတွင် Copy ခလုတ်များနှင့် အမြဲအသုံးပြုနိုင်သော (Live) Status ခလုတ်များကို စမ်းနှိပ်ကြည့်နိုင်ပါသည်။'
      );
      void loadTgStatus();
    } catch (err) {
      playErrorSound();
      onToast(
        'error',
        'Telegram Test Alert မပို့နိုင်ပါ',
        err instanceof Error ? err.message : 'Secrets ချိတ်ဆက်မှုကို ပြန်စစ်ဆေးပေးပါ။'
      );
    } finally {
      setBusyBotTest(null);
    }
  };

  const handleSetupWebhookForBot = async (botKey: TelegramBotKey) => {
    setBusyBotWebhook(botKey);
    try {
      const res = await setupAdminTelegramWebhook(botKey);
      playTopUpSuccessSound();
      onToast('success', `${botKey.toUpperCase()} Webhook သတ်မှတ်ပြီးပါပြီ`, res.webhookUrl);
    } catch (err) {
      playErrorSound();
      onToast(
        'error',
        'Webhook သတ်မှတ်၍မရပါ',
        err instanceof Error ? err.message : 'Polling Mode ဖြင့်သာ ဆက်လက်အသုံးပြုနိုင်ပါသည်။'
      );
    } finally {
      setBusyBotWebhook(null);
    }
  };

  const botList: Array<{
    key: TelegramBotKey;
    label: string;
    description: string;
    tokenEnvName: string;
    chatIdEnvName: string;
  }> = [
    {
      key: 'wallet',
      label: 'HJN Wallet ငွေဖြည့်',
      description: 'Wallet Top-Up ပြေစာပုံများနှင့် Processing / Success / Reject ခလုတ်များ',
      tokenEnvName: 'TELEGRAM_BOT_TOKEN',
      chatIdEnvName: 'TELEGRAM_ADMIN_CHAT_ID',
    },
    {
      key: 'game',
      label: 'HJN Order - Game',
      description: 'Game Top-Up Order များနှင့် Player ID / Server ID Copy + Live ခလုတ်များ',
      tokenEnvName: 'TELEGRAM_GAME_BOT_TOKEN',
      chatIdEnvName: 'TELEGRAM_GAME_CHAT_ID',
    },
    {
      key: 'social',
      label: 'HJN Order - Social',
      description: 'Social & App Services Order များနှင့် Live Status ခလုတ်များ',
      tokenEnvName: 'TELEGRAM_SOCIAL_BOT_TOKEN',
      chatIdEnvName: 'TELEGRAM_SOCIAL_CHAT_ID',
    },
    {
      key: 'support',
      label: 'HJN Customer Support',
      description: 'Customer Support Ticket အသစ်များနှင့် Checking / Resolved ခလုတ်များ',
      tokenEnvName: 'TELEGRAM_SUPPORT_BOT_TOKEN',
      chatIdEnvName: 'TELEGRAM_SUPPORT_CHAT_ID',
    },
  ];

  // --- APK Distribution State ---
  const [apkDraft, setApkDraft] = useState<AndroidApkConfig>(() =>
    apkConfig ? { ...apkConfig } : getDefaultAndroidApkConfig()
  );
  const [uploadingApk, setUploadingApk] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [savingApk, setSavingApk] = useState(false);

  useEffect(() => {
    if (apkConfig) {
      setApkDraft({ ...apkConfig });
    }
  }, [apkConfig]);

  const handleApkFileSelect = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.apk')) {
      playErrorSound();
      onToast('error', '.apk ဖိုင်အမျိုးအစားကိုသာ ရွေးချယ်တင်ပေးပါ');
      return;
    }
    if (file.size > 150 * 1024 * 1024) {
      playErrorSound();
      onToast('error', 'APK ဖိုင်အရွယ်အစား 150MB ထက် မကျော်ရပါ');
      return;
    }

    setUploadingApk(true);
    setUploadProgress(2);
    try {
      const uploaded = await uploadApkFile(file, apkDraft.versionName, (pct) => {
        setUploadProgress(pct);
      });
      const updatedConfig: AndroidApkConfig = {
        ...apkDraft,
        apkUrl: uploaded.downloadUrl,
        fileName: uploaded.fileName,
        fileSizeMb: uploaded.fileSizeMb,
      };
      setApkDraft(updatedConfig);
      await saveAndroidApkConfigInFirestore(updatedConfig, adminUid);
      playTopUpSuccessSound();
      onToast(
        'success',
        'Android APK Upload & Publish အောင်မြင်ပါသည်',
        `${uploaded.fileName} (${uploaded.fileSizeMb} MB) · Browser Install ခလုတ်နှင့် ချိတ်ဆက်ပြီးပါပြီ`
      );
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'APK Upload မအောင်မြင်ပါ');
    } finally {
      setUploadingApk(false);
    }
  };

  const handleSaveApkConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingApk(true);
    try {
      await saveAndroidApkConfigInFirestore(apkDraft, adminUid);
      playTopUpSuccessSound();
      onToast('success', 'APK & iOS Domain Settings သိမ်းဆည်းပြီးပါပြီ');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'APK Settings သိမ်းဆည်း၍မရပါ');
    } finally {
      setSavingApk(false);
    }
  };

  // --- Customer Contacts State ---
  const [contacts, setContacts] = useState<SupportChannelConfig[]>(() =>
    supportChannels && supportChannels.length > 0
      ? supportChannels.filter((c) => c.id !== 'telegram-bot')
      : getDefaultSupportChannels()
  );
  const [savingContactId, setSavingContactId] = useState<string | null>(null);
  const [deletingContactId, setDeletingContactId] = useState<string | null>(null);
  const [seedingContacts, setSeedingContacts] = useState(false);

  useEffect(() => {
    if (supportChannels && supportChannels.length > 0) {
      setContacts(
        supportChannels
          .filter((c) => c.id !== 'telegram-bot')
          .map((c) => ({ ...c }))
      );
    }
  }, [supportChannels]);

  const handleContactFieldChange = <K extends keyof SupportChannelConfig>(
    idx: number,
    key: K,
    value: SupportChannelConfig[K]
  ) => {
    setContacts((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [key]: value };
      return next;
    });
  };

  const handleAddContact = () => {
    const newId = `contact-${Date.now().toString(36)}`;
    setContacts((prev) => [
      ...prev,
      {
        id: newId,
        name: 'NEW CONTACT',
        handle: '@hjngameshop',
        url: 'https://t.me/hjngameshop',
        availability: '24/7 Customer Support',
        iconType: 'telegram',
        actionText: 'Copy',
        visible: true,
        sortOrder: prev.length,
      },
    ]);
  };

  const handleSaveContact = async (item: SupportChannelConfig, idx: number) => {
    if (!item.name.trim() || !item.handle.trim()) {
      playErrorSound();
      onToast('error', 'Contact အမည်နှင့် Handle / ဖုန်းနံပါတ် ထည့်သွင်းပါ');
      return;
    }
    setSavingContactId(item.id);
    try {
      await saveSupportChannelInFirestore({ ...item, sortOrder: idx });
      playTopUpSuccessSound();
      onToast('success', `${item.name} သိမ်းဆည်းပြီးပါပြီ`);
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'Contact သိမ်းဆည်း၍မရပါ');
    } finally {
      setSavingContactId(null);
    }
  };

  const handleMoveContact = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= contacts.length) return;
    const next = [...contacts];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    const reindexed = next.map((c, i) => ({ ...c, sortOrder: i }));
    setContacts(reindexed);

    try {
      await Promise.all(
        reindexed.map((channel) => saveSupportChannelInFirestore(channel))
      );
      playNotificationSound();
      onToast('success', 'Support Contact အစဉ်လိုက် ပြောင်းလဲသိမ်းဆည်းပြီးပါပြီ');
    } catch {
      onToast('error', 'အစဉ်လိုက် ပြောင်းလဲသိမ်းဆည်း၍မရပါ');
    }
  };

  const handleDeleteContact = async (item: SupportChannelConfig) => {
    setDeletingContactId(item.id);
    try {
      await deleteSupportChannelInFirestore(item.id);
      setContacts((prev) => prev.filter((c) => c.id !== item.id));
      playNotificationSound();
      onToast('info', `${item.name} ကို ဖျက်သိမ်းပြီးပါပြီ`);
    } catch {
      playErrorSound();
      onToast('error', 'Contact ဖျက်သိမ်း၍မရပါ');
    } finally {
      setDeletingContactId(null);
    }
  };

  const handleSeedContacts = async () => {
    setSeedingContacts(true);
    try {
      await seedDefaultSupportChannelsInFirestore();
      playTopUpSuccessSound();
      onToast('success', 'Default Customer Contacts များ Sync လုပ်ပြီးပါပြီ');
    } catch {
      playErrorSound();
      onToast('error', 'Default Contacts Sync လုပ်၍မရပါ');
    } finally {
      setSeedingContacts(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* SECTION 0: 4 DEDICATED TELEGRAM ALERT BOTS (READ-ONLY STATUS & LIVE TESTS) */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-2xl apple-glass-yellow text-[#06070A] flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                  Telegram Alerts — 4 Dedicated Live Bots
                </h2>
                <span className="font-mono text-[10px] font-bold text-[#FACC15]">
                  Queue: {tgStatus?.pendingActionsCount ?? 0}
                </span>
              </div>
              <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-relaxed">
                Wallet ငွေဖြည့်၊ Game Order၊ Social Order နှင့် Customer Support တို့ကို သီးခြား Bot ၄ ခုခွဲထားပါသည်။ Inline Status ခလုတ်များသည် နှိပ်ပြီးနောက် မပျောက်ဘဲ အမြဲပြန်သုံးနိုင် (Live) ပါသည်။
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadTgStatus()}
            disabled={loadingTgStatus}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl apple-glass-panel border border-white/[0.12] text-xs font-semibold text-[#E2E8F0] hover:border-white/30 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingTgStatus ? 'animate-spin' : ''}`} />
            <span>Refresh All</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {botList.map((meta) => {
            const info = tgStatus?.bots?.[meta.key];
            const configured = Boolean(info?.configured);
            const tokenSet = Boolean(info?.botTokenSet);
            const chatSet = Boolean(info?.chatIdSet);
            const tokenInvalid = tokenSet && info?.tokenValid === false;
            const botUsername = info?.username;
            const isTesting = busyBotTest === meta.key;
            const isSettingWh = busyBotWebhook === meta.key;

            return (
              <div
                key={meta.key}
                className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.1] space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-sans text-xs sm:text-sm font-bold text-[#F8FAFC] truncate">
                      {meta.label}
                    </div>
                    {botUsername ? (
                      <div className="font-mono text-[10.5px] text-[#FACC15] truncate">
                        {botUsername}
                      </div>
                    ) : null}
                    <p className="text-[10.5px] text-[#94A3B8] mt-0.5 leading-snug">
                      {meta.description}
                    </p>
                  </div>
                  {configured && !tokenInvalid ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                    </span>
                  ) : tokenInvalid ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-400 shrink-0">
                      <AlertCircle className="w-3.5 h-3.5" /> Token Invalid
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 shrink-0">
                      <AlertCircle className="w-3.5 h-3.5" /> Setup Needed
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 text-[10.5px] font-mono">
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/[0.06]">
                    <span className="text-[#CBD5E1] truncate">{meta.tokenEnvName}</span>
                    <span
                      className={
                        tokenInvalid
                          ? 'text-rose-400 font-bold shrink-0'
                          : tokenSet
                          ? 'text-emerald-400 font-bold shrink-0'
                          : 'text-amber-300 font-bold shrink-0'
                      }
                    >
                      {tokenInvalid ? 'Invalid' : tokenSet ? 'Set' : 'Missing'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/[0.06]">
                    <span className="text-[#CBD5E1] truncate">{meta.chatIdEnvName}</span>
                    <span className={chatSet ? 'text-emerald-400 font-bold shrink-0' : 'text-amber-300 font-bold shrink-0'}>
                      {chatSet ? 'Set' : 'Missing'}
                    </span>
                  </div>
                </div>

                {tokenInvalid && info?.tokenError && (
                  <p className="text-[10.5px] text-rose-300 leading-snug">
                    {info.tokenError} — @BotFather မှ Token ကို ပြန်စစ်ထည့်ပေးပါ။
                  </p>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isTesting || !configured || tokenInvalid}
                    onClick={() => void handleTestBot(meta.key)}
                    className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-[#FACC15] text-[#050609] text-[11px] font-extrabold hover:bg-[#FFF500] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Test Alert</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSettingWh || !configured || tokenInvalid}
                    onClick={() => void handleSetupWebhookForBot(meta.key)}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl apple-glass-panel border border-white/[0.12] text-[11px] font-semibold text-[#CBD5E1] hover:border-emerald-400/40 hover:text-emerald-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isSettingWh ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>Set Webhook</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3 rounded-2xl bg-amber-500/[0.07] border border-amber-400/20 text-[11px] text-[#E2E8F0] leading-relaxed">
          Bot တစ်ခုချင်းစီအတွက် <span className="font-mono text-[#FACC15]">@BotFather</span> မှ Token ယူပြီး Bot ဆီ <span className="font-mono text-[#FACC15]">/start</span> နှိပ်ထားကာ၊ AI Studio <strong>Secrets</strong> ထဲတွင် အထက်ပါ Key နာမည်များအတိုင်း ထည့်ပေးရုံဖြင့် အလိုအလျောက် ချိတ်ဆက်သွားပါမည်။ (လုံခြုံရေးအတွက် Token များကို Website UI တွင် မထည့်သွင်းရပါ။)
        </div>
      </div>

      {/* SECTION 1: ANDROID APK UPLOAD & iOS WEB APP CONFIG */}
      <form
        onSubmit={handleSaveApkConfig}
        className="rounded-[24px] apple-glass-surface border border-yellow-400/25 p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-2xl apple-glass-yellow text-[#06070A] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                Android APK Upload &amp; Direct Browser Install
              </h2>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">
                Play Store မသုံးတော့ဘဲ Browser Home Screen မှ Install ခလုတ်နှိပ်ရုံဖြင့် Android APK
                တိုက်ရိုက် Download &amp; Install လုပ်နိုင်ရန် စီမံပါ
              </p>
            </div>
          </div>

          {apkDraft.apkUrl && (
            <a
              href={apkDraft.apkUrl}
              download={apkDraft.fileName || 'HJN-GAME-SHOP.apk'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl apple-glass-panel border border-emerald-400/35 text-xs font-bold text-emerald-300 hover:border-emerald-400 transition-colors shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Test APK Download</span>
            </a>
          )}
        </div>

        {/* Upload Drop Strip */}
        <div className="p-4 rounded-2xl apple-glass-panel border border-white/[0.1] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-bold text-[#F8FAFC] flex items-center gap-2">
                <span>Upload Android .APK File</span>
                {apkDraft.apkUrl ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Live Ready
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-amber-300">Not Uploaded Yet</span>
                )}
              </div>
              <div className="text-[11px] text-[#94A3B8] font-mono truncate">
                {apkDraft.fileName
                  ? `${apkDraft.fileName}${apkDraft.fileSizeMb ? ` (${apkDraft.fileSizeMb} MB)` : ''}`
                  : 'Max 150MB · .apk file'}
              </div>
            </div>

            <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer shrink-0 transition-all">
              {uploadingApk ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading {uploadProgress}%</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>APK ဖိုင် ရွေးချယ်တင်မည်</span>
                </>
              )}
              <input
                type="file"
                accept=".apk,application/vnd.android.package-archive"
                disabled={uploadingApk}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleApkFileSelect(file);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>

          {uploadingApk && (
            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-[#FACC15] rounded-full transition-all duration-200"
                  style={{ width: `${Math.max(4, uploadProgress)}%` }}
                />
              </div>
              <div className="text-[10px] font-mono text-[#FACC15] text-right tabular-nums">
                {uploadProgress}% Uploaded
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              APK Version Name
            </label>
            <input
              type="text"
              value={apkDraft.versionName}
              onChange={(e) => setApkDraft((prev) => ({ ...prev, versionName: e.target.value }))}
              placeholder="1.0.0"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              iOS &amp; Web Domain (Add to Home Screen)
            </label>
            <input
              type="text"
              value={apkDraft.iosDomain}
              onChange={(e) => setApkDraft((prev) => ({ ...prev, iosDomain: e.target.value }))}
              placeholder="www.hjngameshop.ai.studio"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              Direct APK Download URL (Auto-filled on Upload or Custom Mirror URL)
            </label>
            <input
              type="text"
              value={apkDraft.apkUrl}
              onChange={(e) => setApkDraft((prev) => ({ ...prev, apkUrl: e.target.value }))}
              placeholder="/api/apk/download/HJN-GAME-SHOP-...apk or https://..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
              Release Note / Install Note
            </label>
            <input
              type="text"
              value={apkDraft.releaseNote}
              onChange={(e) => setApkDraft((prev) => ({ ...prev, releaseNote: e.target.value }))}
              placeholder="Android ဖုန်းများအတွက် Browser မှ တိုက်ရိုက် Download & Install လုပ်နိုင်ပါသည်"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingApk || uploadingApk}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer disabled:opacity-60"
          >
            {savingApk ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{savingApk ? 'သိမ်းဆည်းနေသည်...' : 'APK Settings သိမ်းဆည်းမည်'}</span>
          </button>
        </div>
      </form>

      {/* SECTION 2: CUSTOMER CONTACTS MANAGER */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-2xl apple-glass-yellow-tint border border-yellow-400/35 text-[#FACC15] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                Customer Contacts စီမံခန့်ခွဲရန် ({contacts.length})
              </h2>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">
                Support &amp; Account စာမျက်နှာရှိ Customer Contact များကို ထပ်ထည့်ခြင်း၊ Edit
                ပြင်ဆင်ခြင်း၊ ဖျောက်/ဖော်ခြင်းနှင့် ဖျက်သိမ်းခြင်း ပြုလုပ်နိုင်သည်
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={seedingContacts}
              onClick={() => void handleSeedContacts()}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl apple-glass-panel border border-yellow-400/30 text-[11px] font-semibold text-[#FACC15] hover:border-[#FACC15] cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{seedingContacts ? 'Syncing...' : 'Sync Default Contacts'}</span>
            </button>
            <button
              type="button"
              onClick={handleAddContact}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl apple-glass-yellow text-xs font-extrabold text-[#06070A] hover:brightness-110 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Contact အသစ်ထည့်မည်</span>
            </button>
          </div>
        </div>

        {contacts.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#94A3B8] rounded-2xl apple-glass-panel border border-white/[0.08]">
            Customer Contact မရှိသေးပါ။ Contact အသစ်ထည့်ပါ သို့မဟုတ် Default Sync လုပ်ပါ။
          </div>
        ) : (
          <div className="space-y-3">
            {contacts.map((item, idx) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl apple-glass-panel border border-white/[0.1] space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl apple-glass-yellow-tint border border-yellow-400/30 flex items-center justify-center shrink-0">
                      {renderSupportChannelIcon(item.iconType)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#F8FAFC] truncate">{item.name}</div>
                      <div className="text-[10px] font-mono text-[#94A3B8]">
                        Order #{idx + 1} · ID: {item.id}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMoveContact(idx, -1)}
                      aria-label="Move up"
                      className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-[#CBD5E1] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === contacts.length - 1}
                      onClick={() => void handleMoveContact(idx, 1)}
                      aria-label="Move down"
                      className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-[#CBD5E1] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleContactFieldChange(idx, 'visible', !item.visible)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        item.visible
                          ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                          : 'bg-white/[0.05] border-white/[0.15] text-[#94A3B8]'
                      }`}
                    >
                      {item.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      <span>{item.visible ? 'Visible' : 'Hidden'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={savingContactId === item.id}
                      onClick={() => void handleSaveContact(item, idx)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg apple-glass-yellow text-[11px] font-extrabold text-[#06070A] cursor-pointer disabled:opacity-50"
                    >
                      {savingContactId === item.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Save className="w-3 h-3" />
                      )}
                      <span>Save</span>
                    </button>

                    <button
                      type="button"
                      disabled={deletingContactId === item.id}
                      onClick={() => void handleDeleteContact(item)}
                      aria-label={`Delete ${item.name}`}
                      className="w-8 h-8 rounded-lg bg-red-500/15 border border-red-500/35 text-red-300 hover:bg-red-500/25 flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-[#94A3B8] mb-1">Contact Title</label>
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => handleContactFieldChange(idx, 'name', e.target.value)}
                      placeholder="TELEGRAM CONTACT"
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      Handle / Phone / Display Text
                    </label>
                    <input
                      type="text"
                      value={item.handle}
                      onChange={(e) => handleContactFieldChange(idx, 'handle', e.target.value)}
                      placeholder="09 766 854 791 or https://t.me/..."
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#FACC15] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#94A3B8] mb-1">Icon Type</label>
                    <select
                      value={item.iconType}
                      onChange={(e) =>
                        handleContactFieldChange(
                          idx,
                          'iconType',
                          e.target.value as SupportChannelIconType
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0F15] border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
                    >
                      {ICON_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      Link URL (External Open Link)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={item.url}
                        onChange={(e) => handleContactFieldChange(idx, 'url', e.target.value)}
                        placeholder="https://t.me/hjngameshop or tel:+959..."
                        className="w-full pl-3 pr-8 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs font-mono text-[#CBD5E1] focus:outline-none"
                      />
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Test link"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#FACC15]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#94A3B8] mb-1">
                      Subtitle / Hours
                    </label>
                    <input
                      type="text"
                      value={item.availability}
                      onChange={(e) =>
                        handleContactFieldChange(idx, 'availability', e.target.value)
                      }
                      placeholder="24/7 Direct Admin Chat"
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#CBD5E1] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
