import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Trash2,
  UserPlus,
  Wallet,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { DEFAULT_WELCOME_IMAGE_PATH } from '../../data/shopData';
import type { GuideCategoryKey, GuideStepItem, UserGuideConfig } from '../../types/shop';
import {
  fetchServerGuideConfig,
  getDefaultUserGuideConfig,
  saveServerGuideConfig,
  saveUserGuideConfigInFirestore,
  subscribeUserGuideConfig,
  uploadGuideImageToServer,
} from '../../services/guideAndChatService';
import { compressImageFileToDataUrl } from '../../utils/imageCompress';

interface AdminGuideTabProps {
  adminUid: string;
  onShowToast?: (msg: string) => void;
}

const CATEGORY_TABS: Array<{
  key: GuideCategoryKey;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { key: 'account', label: 'Account ဖွင့်နည်း', icon: UserPlus },
  { key: 'wallet', label: 'Wallet ငွေဖြည့်နည်း', icon: Wallet },
  { key: 'purchase', label: 'Game Item ဝယ်ယူနည်း', icon: ShoppingBag },
];

export const AdminGuideTab: React.FC<AdminGuideTabProps> = ({ adminUid, onShowToast }) => {
  const [config, setConfig] = useState<UserGuideConfig>(getDefaultUserGuideConfig());
  const [activeCat, setActiveCat] = useState<GuideCategoryKey>('account');
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newCaption, setNewCaption] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');

  useEffect(() => {
    let hydrated = false;
    const unsub = subscribeUserGuideConfig((cfg) => {
      hydrated = true;
      setConfig(cfg);
    });
    void fetchServerGuideConfig().then((srvCfg) => {
      if (srvCfg && !hydrated) {
        setConfig(srvCfg);
      }
    });
    return () => unsub();
  }, []);

  const uploadAndReturnUrl = async (file: File, key: string): Promise<string> => {
    if (!file.type.startsWith('image/')) {
      throw new Error('PNG / JPG / WEBP ပုံဖိုင်ကိုသာ ရွေးချယ်ပေးပါ။');
    }
    setUploadingKey(key);
    setErrorMsg(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 1280,
        maxHeight: 1280,
        quality: 0.85,
      });
      return await uploadGuideImageToServer(compressed);
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSaveAll = async (nextConfig: UserGuideConfig = config) => {
    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(false);
    try {
      const normalized: UserGuideConfig = {
        ...nextConfig,
        id: 'main',
        welcomeImageUrl: nextConfig.welcomeImageUrl.trim() || DEFAULT_WELCOME_IMAGE_PATH,
        guides: {
          account: nextConfig.guides.account.map((s, i) => ({ ...s, sortOrder: i })),
          wallet: nextConfig.guides.wallet.map((s, i) => ({ ...s, sortOrder: i })),
          purchase: nextConfig.guides.purchase.map((s, i) => ({ ...s, sortOrder: i })),
        },
      };

      const [serverResult] = await Promise.allSettled([
        saveServerGuideConfig(normalized),
        saveUserGuideConfigInFirestore(normalized, adminUid),
      ]);

      if (serverResult.status === 'fulfilled') {
        setConfig(serverResult.value);
      } else {
        setConfig(normalized);
      }

      setSavedNotice(true);
      onShowToast?.('Welcome & User Guide ပုံများကို Server နှင့် Firestore တွင် သိမ်းဆည်းပြီးပါပြီ။');
      window.setTimeout(() => setSavedNotice(false), 2600);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'သိမ်းဆည်း၍ မရပါ။');
    } finally {
      setSaving(false);
    }
  };

  const handleWelcomeFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const url = await uploadAndReturnUrl(file, 'welcome');
      setConfig((prev) => ({ ...prev, welcomeImageUrl: url }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Welcome ပုံတင်၍ မရပါ။');
    }
  };

  const handleNewStepFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const url = await uploadAndReturnUrl(file, 'new-step');
      setNewImageUrl(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Guide ပုံတင်၍ မရပါ။');
    }
  };

  const handleReplaceStepFile = async (stepId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const url = await uploadAndReturnUrl(file, `replace-${stepId}`);
      setConfig((prev) => ({
        ...prev,
        guides: {
          ...prev.guides,
          [activeCat]: prev.guides[activeCat].map((s) =>
            s.id === stepId ? { ...s, imageUrl: url } : s
          ),
        },
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ပုံလဲ၍ မရပါ။');
    }
  };

  const handleAddStep = () => {
    if (!newImageUrl.trim()) {
      setErrorMsg('Guide ပုံကို Upload တင်ပါ သို့မဟုတ် HTTPS URL ထည့်ပါ။');
      return;
    }
    const item: GuideStepItem = {
      id: `${activeCat}-${Date.now()}`,
      title: newTitle.trim() || `အဆင့် ${config.guides[activeCat].length + 1}`,
      caption: newCaption.trim(),
      imageUrl: newImageUrl.trim(),
      sortOrder: config.guides[activeCat].length,
    };
    setConfig((prev) => ({
      ...prev,
      guides: {
        ...prev.guides,
        [activeCat]: [...prev.guides[activeCat], item],
      },
    }));
    setNewTitle('');
    setNewCaption('');
    setNewImageUrl('');
    setErrorMsg(null);
  };

  const handleMoveStep = (index: number, delta: -1 | 1) => {
    setConfig((prev) => {
      const list = [...prev.guides[activeCat]];
      const target = index + delta;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return {
        ...prev,
        guides: {
          ...prev.guides,
          [activeCat]: list.map((s, idx) => ({ ...s, sortOrder: idx })),
        },
      };
    });
  };

  const handleDeleteStep = (stepId: string) => {
    setConfig((prev) => ({
      ...prev,
      guides: {
        ...prev.guides,
        [activeCat]: prev.guides[activeCat]
          .filter((s) => s.id !== stepId)
          .map((s, idx) => ({ ...s, sortOrder: idx })),
      },
    }));
  };

  const activeSteps = config.guides[activeCat] || [];

  return (
    <div className="space-y-6">
      {/* Top Save Bar */}
      <div className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-white/[0.12] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl apple-glass-yellow-tint border border-yellow-400/35 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[#FACC15]" />
          </span>
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#F8FAFC]">
              Welcome Image &amp; User Guide Manager
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Server နှင့် Firestore နှစ်ခုလုံးတွင် Real-Time သိမ်းဆည်းပေးပါသည်
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSaveAll()}
          className="apple-press px-5 py-2.5 rounded-full apple-glass-yellow text-xs sm:text-sm font-extrabold text-[#06070A] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : savedNotice ? (
            <Check className="w-4 h-4" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{savedNotice ? 'သိမ်းဆည်းပြီးပါပြီ' : 'Save All Changes'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* 1:1 Welcome Image Card */}
      <section className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-white/[0.12] space-y-4">
        <h3 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
          1. Welcome Image (1:1 Ratio Square)
        </h3>

        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <div className="w-40 h-40 aspect-square rounded-2xl overflow-hidden border border-yellow-400/40 bg-black shrink-0">
            <img
              src={config.welcomeImageUrl || DEFAULT_WELCOME_IMAGE_PATH}
              alt="Welcome Preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 w-full space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#94A3B8] mb-1">
                Welcome Image URL (သို့မဟုတ် အောက်မှ Upload တင်ပါ)
              </label>
              <input
                type="text"
                value={config.welcomeImageUrl}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, welcomeImageUrl: e.target.value }))
                }
                placeholder="https://... သို့မဟုတ် /assets/..."
                className="w-full h-10 px-3 rounded-xl bg-white/[0.05] border border-white/[0.12] focus:border-[#FACC15] focus:outline-none text-xs text-[#F8FAFC]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={config.welcomeTitle || ''}
                onChange={(e) => setConfig((prev) => ({ ...prev, welcomeTitle: e.target.value }))}
                placeholder="Welcome Title"
                className="h-10 px-3 rounded-xl bg-white/[0.05] border border-white/[0.12] focus:border-[#FACC15] focus:outline-none text-xs text-[#F8FAFC]"
              />
              <input
                type="text"
                value={config.welcomeSubtitle || ''}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, welcomeSubtitle: e.target.value }))
                }
                placeholder="Welcome Subtitle"
                className="h-10 px-3 rounded-xl bg-white/[0.05] border border-white/[0.12] focus:border-[#FACC15] focus:outline-none text-xs text-[#F8FAFC]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="apple-press inline-flex items-center gap-1.5 px-4 py-2 rounded-full apple-glass-panel border border-yellow-400/40 text-xs font-semibold text-[#FACC15] cursor-pointer">
                {uploadingKey === 'welcome' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                <span>1:1 ပုံ Upload တင်မည်</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleWelcomeFilePick}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({ ...prev, welcomeImageUrl: DEFAULT_WELCOME_IMAGE_PATH }))
                }
                className="px-3.5 py-2 rounded-full apple-glass-panel border border-white/[0.14] text-xs text-[#CBD5E1] hover:text-[#FACC15] cursor-pointer"
              >
                မူလပုံ ပြန်ထားမည်
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Step-by-Step User Guides Section */}
      <section className="p-4 sm:p-5 rounded-3xl apple-glass-surface border border-white/[0.12] space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
            2. Step-by-Step User Guide Images
          </h3>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = tab.key === activeCat;
              const count = config.guides[tab.key]?.length || 0;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveCat(tab.key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                    active
                      ? 'apple-glass-yellow text-[#06070A] border-[#FACC15]'
                      : 'apple-glass-panel text-[#CBD5E1] border-white/[0.12] hover:border-yellow-400/50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] opacity-80">({count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Add New Step Card */}
        <div className="p-4 rounded-2xl apple-glass-panel border border-yellow-400/25 space-y-3">
          <div className="text-xs font-bold text-[#FACC15]">အဆင့်အသစ် ထည့်မည်</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="ခေါင်းစဉ် (ဥပမာ - အဆင့် ၁: Register ခလုတ်နှိပ်ပါ)"
              className="h-10 px-3 rounded-xl bg-white/[0.05] border border-white/[0.12] focus:border-[#FACC15] focus:outline-none text-xs text-[#F8FAFC]"
            />
            <input
              type="text"
              value={newImageUrl}
              onChange={(e) => setNewImageUrl(e.target.value)}
              placeholder="ပုံ URL သို့မဟုတ် ဘေးမှ Upload တင်ပါ"
              className="h-10 px-3 rounded-xl bg-white/[0.05] border border-white/[0.12] focus:border-[#FACC15] focus:outline-none text-xs text-[#F8FAFC]"
            />
          </div>
          <textarea
            rows={2}
            value={newCaption}
            onChange={(e) => setNewCaption(e.target.value)}
            placeholder="ရှင်းလင်းချက် စာသား (Caption)"
            className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/[0.12] focus:border-[#FACC15] focus:outline-none text-xs text-[#F8FAFC]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full apple-glass-panel border border-white/[0.16] text-xs font-semibold text-[#FACC15] cursor-pointer">
              {uploadingKey === 'new-step' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5" />
              )}
              <span>Guide ပုံ Upload တင်မည်</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleNewStepFilePick}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={handleAddStep}
              className="apple-press inline-flex items-center gap-1.5 px-4 py-2 rounded-full apple-glass-yellow text-xs font-extrabold text-[#06070A] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>စာရင်းထဲ ထည့်မည်</span>
            </button>
          </div>
        </div>

        {/* Existing Steps List */}
        {activeSteps.length === 0 ? (
          <div className="p-6 text-center rounded-2xl apple-glass-panel border border-white/[0.08] text-xs text-[#94A3B8]">
            ဤကဏ္ဍအတွက် Guide ပုံ မထည့်ရသေးပါ။ အပေါ်မှ ထည့်ပြီး Save All Changes နှိပ်ပါ။
          </div>
        ) : (
          <div className="space-y-3">
            {activeSteps.map((step, idx) => (
              <div
                key={step.id}
                className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.12] flex flex-col sm:flex-row gap-3.5 items-start"
              >
                <div className="w-full sm:w-32 aspect-[4/3] rounded-xl overflow-hidden border border-white/[0.1] bg-black shrink-0">
                  <img
                    src={step.imageUrl}
                    alt={step.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 w-full space-y-2">
                  <input
                    type="text"
                    value={step.title}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        guides: {
                          ...prev.guides,
                          [activeCat]: prev.guides[activeCat].map((s) =>
                            s.id === step.id ? { ...s, title: e.target.value } : s
                          ),
                        },
                      }))
                    }
                    className="w-full h-9 px-3 rounded-xl bg-white/[0.05] border border-white/[0.12] text-xs font-semibold text-[#F8FAFC]"
                  />
                  <textarea
                    rows={2}
                    value={step.caption}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        guides: {
                          ...prev.guides,
                          [activeCat]: prev.guides[activeCat].map((s) =>
                            s.id === step.id ? { ...s, caption: e.target.value } : s
                          ),
                        },
                      }))
                    }
                    placeholder="Caption..."
                    className="w-full p-2.5 rounded-xl bg-white/[0.05] border border-white/[0.12] text-xs text-[#CBD5E1]"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.12] text-[11px] font-medium text-[#FACC15] cursor-pointer">
                      {uploadingKey === `replace-${step.id}` ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <ImagePlus className="w-3 h-3" />
                      )}
                      <span>ပုံလဲမည်</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => void handleReplaceStepFile(step.id, e)}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveStep(idx, -1)}
                      className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/[0.12] flex items-center justify-center text-[#CBD5E1] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeSteps.length - 1}
                      onClick={() => handleMoveStep(idx, 1)}
                      className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/[0.12] flex items-center justify-center text-[#CBD5E1] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteStep(step.id)}
                      className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/30 text-[11px] font-semibold text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>ဖျက်မည်</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
