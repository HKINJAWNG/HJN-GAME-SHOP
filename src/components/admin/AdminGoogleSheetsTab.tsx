import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  extractSpreadsheetId,
  type SheetSyncConfig,
  type SheetSyncResult,
} from '../../services/googleSheetsService';
import {
  generateBridgeSecretKey,
  generateHjnAppsScriptCode,
  type SheetsBridgeStatus,
} from '../../services/googleSheetsBridgeService';
import type { DailyRecordSnapshot, GameProfitSummaryRow } from '../../utils/dailyRecords';
import { ToastVariant } from '../DynamicToast';
import { playErrorSound, playNotificationSound } from '../../utils/soundEffects';

export interface AdminGoogleSheetsTabProps {
  config: SheetSyncConfig | null;
  loadingConfig: boolean;
  connectedEmail: string | null;
  hasToken: boolean;
  connecting: boolean;
  creating: boolean;
  syncing: boolean;
  savingLink: boolean;
  lastError: string | null;
  lastResult: SheetSyncResult | null;
  firestoreDailyCount: number;
  dailySaving: boolean;
  liveDailyRecords: DailyRecordSnapshot[];
  gameSummaries: GameProfitSummaryRow[];
  transactionsCount: number;
  ordersCount: number;
  usersCount: number;
  bridgeStatus: SheetsBridgeStatus;
  bridgeSaving: boolean;
  onSaveBridge: (webhookUrl: string, secret: string) => Promise<boolean>;
  onRemoveBridge: () => Promise<void>;
  onConnectGoogle: () => Promise<void>;
  onDisconnectGoogle: () => void;
  onCreateSpreadsheet: (title: string) => Promise<void>;
  onLinkExistingSheet: (spreadsheetId: string) => Promise<void>;
  onToggleAutoSync: (enable: boolean) => Promise<void>;
  onSyncNow: () => Promise<void>;
  onToast: (variant: ToastVariant, title: string, description?: string) => void;
}

export const AdminGoogleSheetsTab: React.FC<AdminGoogleSheetsTabProps> = ({
  config,
  loadingConfig,
  connectedEmail,
  hasToken,
  connecting,
  creating,
  syncing,
  savingLink,
  lastError,
  lastResult,
  firestoreDailyCount,
  dailySaving,
  liveDailyRecords,
  gameSummaries,
  transactionsCount,
  ordersCount,
  usersCount,
  bridgeStatus,
  bridgeSaving,
  onSaveBridge,
  onRemoveBridge,
  onConnectGoogle,
  onDisconnectGoogle,
  onCreateSpreadsheet,
  onLinkExistingSheet,
  onToggleAutoSync,
  onSyncNow,
  onToast,
}) => {
  const [existingSheetInput, setExistingSheetInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState('HJN GAME SHOP - Daily Records');
  const [confirmAction, setConfirmAction] = useState<'sync' | 'enable_auto' | 'remove_bridge' | null>(null);

  // Permanent Always-On Apps Script Bridge Setup State
  const [bridgeUrlInput, setBridgeUrlInput] = useState('');
  const [bridgeSecretInput, setBridgeSecretInput] = useState(() => generateBridgeSecretKey());
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const todayRow = liveDailyRecords[0];
  const isAlwaysOn = bridgeStatus.configured;
  const canSyncNow = isAlwaysOn || hasToken;

  const copyTextSafe = async (text: string, label: string, onDone: () => void) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      onDone();
      playNotificationSound();
      onToast('success', `${label} Copy ယူပြီးပါပြီ`);
    } catch {
      playErrorSound();
      onToast('error', `${label} Copy ယူ၍မရပါ`);
    }
  };

  const handleSaveBridgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSaveBridge(bridgeUrlInput.trim(), bridgeSecretInput.trim());
    if (ok) {
      setBridgeUrlInput('');
    }
  };

  const handleSaveExistingSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(existingSheetInput);
    if (!/^[a-zA-Z0-9_-]{10,128}$/.test(id)) {
      playErrorSound();
      onToast('error', 'မှန်ကန်သော Google Sheet URL သို့မဟုတ် Spreadsheet ID ထည့်ပေးပါ။');
      return;
    }
    await onLinkExistingSheet(id);
    setExistingSheetInput('');
  };

  const handleToggle = async (enable: boolean) => {
    if (!config) return;
    if (enable) {
      setConfirmAction('enable_auto');
      return;
    }
    await onToggleAutoSync(false);
  };

  const handleConfirmAction = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === 'sync') {
      await onSyncNow();
    } else if (action === 'enable_auto') {
      await onToggleAutoSync(true);
    } else if (action === 'remove_bridge') {
      await onRemoveBridge();
    }
  };

  return (
    <div className="space-y-5">
      {/* PRIMARY CARD: 24/7 Always-On Auto-Sync (NO "Continue with Google" Popup Forever!) */}
      <div className="rounded-[24px] apple-glass-surface border border-yellow-400/35 p-4 sm:p-5 space-y-4 shadow-[0_12px_40px_rgba(250,204,21,0.08)]">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-2xl apple-glass-yellow text-[#06070A] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#F8FAFC]">
                  Always-On Auto-Sync (Google Login မလိုဘဲ 24/7 အမြဲတမ်း ချိတ်ထားမည်)
                </h2>
                {isAlwaysOn ? (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {syncing ? 'Syncing Live...' : 'Connected 24/7'}
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-[#FACC15]">1-Time Setup Recommended</span>
                )}
              </div>
              <p className="text-[11px] text-[#CBD5E1] mt-0.5 leading-relaxed">
                တစ်ခါသာ ချိတ်ထားလိုက်ရုံနဲ့ <strong>&ldquo;Continue with Google&rdquo;</strong> ထပ်နှိပ်စရာ လုံးဝမလိုတော့ပါဘူး။ Admin Browser ပိတ်ထားရင်တောင် Customer Order / Wallet Top-Up ဝင်တိုင်း Google Sheet ထဲကို Real-Time Auto သိမ်းပေးပါမည်။
              </p>
            </div>
          </div>

          {isAlwaysOn && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={syncing}
                onClick={() => void onSyncNow()}
                className="min-h-[40px] px-4 rounded-xl bg-[#FACC15] text-[#050609] text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#FFF500] cursor-pointer disabled:opacity-50"
              >
                {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>Sync All 5 Tabs</span>
              </button>
              {bridgeStatus.source === 'saved' && (
                <button
                  type="button"
                  onClick={() => setConfirmAction('remove_bridge')}
                  className="min-h-[40px] px-3 rounded-xl apple-glass-panel border border-red-400/35 text-xs font-semibold text-red-300 hover:bg-red-500/15 inline-flex items-center gap-1 cursor-pointer"
                  title="Disconnect Permanent Bridge"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Live KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: 'Payment Orders', value: transactionsCount.toLocaleString() },
            { label: 'Game / Social Orders', value: ordersCount.toLocaleString() },
            { label: 'Users', value: usersCount.toLocaleString() },
            {
              label: 'Firebase Daily Docs',
              value: `${firestoreDailyCount}${dailySaving ? ' •' : ''}`,
            },
            { label: 'Last Synced', value: config?.lastSyncedDateKey || '—' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-3 rounded-2xl apple-glass-panel border border-white/[0.08]"
            >
              <div className="text-[10px] font-semibold text-[#94A3B8]">{stat.label}</div>
              <div className="font-price text-sm font-extrabold text-[#FACC15] mt-0.5 tabular-nums truncate">
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {isAlwaysOn ? (
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 space-y-1.5 text-[11px] text-emerald-200">
            <div className="flex items-center gap-2 font-bold text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                24/7 Permanent Bridge Active ({bridgeStatus.source === 'env' ? 'Locked in Secrets' : 'Server Saved'})
              </span>
            </div>
            <div className="font-mono text-[10px] text-emerald-200/85 break-all">
              {bridgeStatus.maskedUrl}
            </div>
            {bridgeStatus.lastSyncedAt && (
              <div className="text-[10px] text-emerald-300/90">
                နောက်ဆုံး Live Sync: {new Date(bridgeStatus.lastSyncedAt).toLocaleString('en-GB')}
              </div>
            )}
            {bridgeStatus.lastError && (
              <div className="text-[10px] text-amber-300 pt-1">
                Last Warning: {bridgeStatus.lastError}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Simple 3-Step Visual Setup */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
              <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.08] space-y-1">
                <div className="font-bold text-[#FACC15]">Step 1 · Script Copy ယူပါ</div>
                <p className="text-[#CBD5E1] leading-relaxed">
                  အောက်ပါ <strong>Copy Apps Script</strong> ခလုတ်ကို နှိပ်ပြီး ကိုယ့် Google Sheet ရဲ့ <strong>Extensions → Apps Script</strong> ထဲ Paste + Save လုပ်ပါ။
                </p>
              </div>
              <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.08] space-y-1">
                <div className="font-bold text-[#FACC15]">Step 2 · Deploy Web App</div>
                <p className="text-[#CBD5E1] leading-relaxed">
                  <strong>Deploy → New deployment → Web app</strong> ရွေးပြီး <em>Execute as: Me</em>, <em>Who has access: Anyone</em> ထားကာ Deploy နှိပ်ပါ။
                </p>
              </div>
              <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.08] space-y-1">
                <div className="font-bold text-[#FACC15]">Step 3 · URL ထည့်ချိတ်ပါ</div>
                <p className="text-[#CBD5E1] leading-relaxed">
                  ရလာတဲ့ <span className="font-mono">https://script.google.com/.../exec</span> URL ကို အောက်မှာ Paste လုပ်ပြီး Save နှိပ်လိုက်ရုံပါပဲ!
                </p>
              </div>
            </div>

            {/* Secret Key + Copy Script Actions */}
            <div className="p-3.5 rounded-2xl bg-black/35 border border-white/[0.1] space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#F8FAFC]">
                  <KeyRound className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Private Secret Key (Script ထဲ အလိုအလျောက် ထည့်ပေးထားပါသည်)</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBridgeSecretInput(generateBridgeSecretKey());
                    setCopiedSecret(false);
                    setCopiedScript(false);
                  }}
                  className="text-[11px] font-semibold text-[#FACC15] hover:underline cursor-pointer"
                >
                  Generate New Key
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bridgeSecretInput}
                  onChange={(e) => setBridgeSecretInput(e.target.value)}
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-black/50 border border-white/[0.12] font-mono text-[11px] text-[#FACC15] focus:border-[#FACC15] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    void copyTextSafe(bridgeSecretInput, 'Secret Key', () => {
                      setCopiedSecret(true);
                      window.setTimeout(() => setCopiedSecret(false), 2000);
                    })
                  }
                  className="min-h-[40px] px-3 rounded-xl apple-glass-panel border border-white/[0.14] text-xs font-bold text-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">Copy</span>
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    void copyTextSafe(
                      generateHjnAppsScriptCode(bridgeSecretInput),
                      'Apps Script Code',
                      () => {
                        setCopiedScript(true);
                        window.setTimeout(() => setCopiedScript(false), 2500);
                      }
                    )
                  }
                  className="min-h-[42px] px-4 rounded-xl apple-glass-yellow text-[#06070A] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  {copiedScript ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedScript ? 'Copied! Paste into Apps Script' : 'Copy Ready-Made Apps Script'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowScriptCode((p) => !p)}
                  className="min-h-[42px] px-3.5 rounded-xl apple-glass-panel border border-white/[0.12] text-xs font-semibold text-[#CBD5E1] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>{showScriptCode ? 'Hide Code' : 'Preview Code'}</span>
                </button>
              </div>

              {showScriptCode && (
                <pre className="p-3 rounded-xl bg-black/70 border border-white/[0.1] text-[10px] font-mono text-[#CBD5E1] overflow-x-auto max-h-60 leading-relaxed">
                  {generateHjnAppsScriptCode(bridgeSecretInput)}
                </pre>
              )}
            </div>

            {/* Save Deployed Web App URL Form */}
            <form onSubmit={(e) => void handleSaveBridgeSubmit(e)} className="space-y-2">
              <label className="block text-xs font-bold text-[#F8FAFC]">
                Apps Script Web App URL ထည့်သွင်းပါ
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  required
                  value={bridgeUrlInput}
                  onChange={(e) => setBridgeUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-black/50 border border-white/[0.14] focus:border-[#FACC15] text-xs font-mono text-[#F8FAFC] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={bridgeSaving || !bridgeUrlInput.trim() || bridgeSecretInput.trim().length < 12}
                  className="min-h-[44px] px-5 rounded-xl bg-emerald-500 text-[#050609] text-xs font-extrabold hover:bg-emerald-400 transition-colors cursor-pointer disabled:opacity-45 shrink-0 inline-flex items-center justify-center gap-1.5"
                >
                  {bridgeSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Save &amp; Connect 24/7</span>
                </button>
              </div>
              <p className="text-[10px] text-[#94A3B8]">
                💡 Cloud deployment မှာ အမြဲတမ်း မပျောက်အောင် Settings → Secrets ထဲမှာလည်း{' '}
                <span className="font-mono text-[#CBD5E1]">GOOGLE_SHEETS_WEBHOOK_URL</span> နဲ့{' '}
                <span className="font-mono text-[#CBD5E1]">GOOGLE_SHEETS_WEBHOOK_SECRET</span> အဖြစ် ထည့်သိမ်းထားနိုင်ပါတယ်။
              </p>
            </form>
          </div>
        )}

        {lastError && (
          <div className="p-3 rounded-2xl bg-red-500/12 border border-red-400/35 flex items-start justify-between gap-3 text-[11px] text-red-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{lastError}</span>
            </div>
            {canSyncNow && (
              <button
                type="button"
                onClick={() => void onSyncNow()}
                className="px-2.5 py-1 rounded-lg bg-red-500/20 border border-red-400/40 text-[10px] font-bold text-red-200 shrink-0 cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {/* Firebase Permanent Backup Guarantee Notice */}
        <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.09] flex items-start gap-2.5 text-[11px] text-[#CBD5E1] leading-relaxed">
          <Database className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
          <span>
            <strong>Firebase `dailyRecords`</strong> ထဲမှာလည်း Wallet Top-Up၊ Game/Social Orders၊ အရင်း/အမြတ်/ရောင်းအား စာရင်းတွေကို Real-Time အမြဲတမ်း Auto သိမ်းဆည်းနေပါသည်။
          </span>
        </div>
      </div>

      {/* Live Daily Business Ledger Preview (Synced to Firebase dailyRecords) */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
              Live Daily Records (Firebase `dailyRecords`)
            </h3>
            <p className="text-[11px] text-[#94A3B8]">
              {todayRow
                ? `ယနေ့ (${todayRow.dateKey}) — ရောင်းအား ${todayRow.salesRevenueMmk.toLocaleString()} Ks · အမြတ် ${todayRow.netProfitMmk.toLocaleString()} Ks`
                : 'Real-time နေ့စဉ်စာရင်းများ'}
            </p>
          </div>
          <span className="text-[10px] font-mono text-[#FACC15]">
            {liveDailyRecords.length} day(s) · {gameSummaries.length} game(s)
          </span>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full text-left text-[11px] min-w-[680px]">
            <thead>
              <tr className="border-b border-white/[0.1] text-[#94A3B8]">
                <th className="py-2 pr-3 font-semibold">Date (MMT)</th>
                <th className="py-2 pr-3 font-semibold">Top-Up Req</th>
                <th className="py-2 pr-3 font-semibold">Top-Up OK</th>
                <th className="py-2 pr-3 font-semibold">Game / Social</th>
                <th className="py-2 pr-3 font-semibold">Sales (MMK)</th>
                <th className="py-2 pr-3 font-semibold">Cost (MMK)</th>
                <th className="py-2 pr-3 font-semibold">Profit (MMK)</th>
                <th className="py-2 font-semibold">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] font-price tabular-nums">
              {liveDailyRecords.slice(0, 10).map((row) => (
                <tr key={row.dateKey} className="hover:bg-white/[0.03]">
                  <td className="py-2.5 pr-3 font-mono font-bold text-[#F8FAFC]">{row.dateKey}</td>
                  <td className="py-2.5 pr-3 text-[#CBD5E1]">{row.paymentOrdersCount}</td>
                  <td className="py-2.5 pr-3 text-sky-300 font-semibold">
                    {row.topUpApprovedMmk.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3 text-[#CBD5E1]">
                    {row.gameOrdersCount} / {row.socialOrdersCount}
                  </td>
                  <td className="py-2.5 pr-3 text-[#FACC15] font-bold">
                    {row.salesRevenueMmk.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3 text-[#94A3B8]">
                    {row.supplierCostMmk.toLocaleString()}
                  </td>
                  <td
                    className={`py-2.5 pr-3 font-bold ${
                      row.netProfitMmk >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {row.netProfitMmk.toLocaleString()}
                  </td>
                  <td className="py-2.5 text-[#CBD5E1]">{row.profitMarginPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Optional Sheet Link + Manual 1-Click Sheet Creator (Existing OAuth Preserved) */}
      {loadingConfig ? (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.1] p-6 flex items-center justify-center gap-2 text-xs text-[#94A3B8]">
          <Loader2 className="w-4 h-4 animate-spin text-[#FACC15]" />
          <span>Google Sheets settings ဖတ်နေပါသည်...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Active Spreadsheet Link */}
          <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F8FAFC]">
                <Table2 className="w-4 h-4 text-[#FACC15]" />
                <span>Master Spreadsheet Link (5 Tabs)</span>
              </div>
              {config?.spreadsheetId && (
                <a
                  href={
                    config.spreadsheetUrl ||
                    `https://docs.google.com/spreadsheets/d/${config.spreadsheetId}/edit`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-bold text-[#FACC15] hover:underline inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Open Sheet</span>
                </a>
              )}
            </div>

            {config?.spreadsheetId ? (
              <div className="p-3.5 rounded-2xl apple-glass-panel border border-yellow-400/20 space-y-1.5">
                <div className="text-xs font-bold text-[#F8FAFC] truncate">
                  {config.spreadsheetTitle}
                </div>
                <div className="text-[11px] font-mono text-[#94A3B8] truncate">
                  ID: {config.spreadsheetId}
                </div>
                {lastResult && (
                  <div className="text-[10px] text-[#CBD5E1] font-mono">
                    Last Run: Pay +{lastResult.paymentOrdersAdded}/~{lastResult.paymentOrdersUpdated} · Ord +{lastResult.gameOrdersAdded}/~{lastResult.gameOrdersUpdated} · Profit {lastResult.gameProfitRows} games · Daily {lastResult.dailyRows} days
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.08] text-xs text-[#94A3B8]">
                Sheet URL မသိမ်းရသေးပါ။ အောက်တွင် Link လုပ်ထားပါက တိုက်ရိုက် Open Sheet နှိပ်ဖွင့်နိုင်ပါမည်။
              </div>
            )}

            <form onSubmit={(e) => void handleSaveExistingSheet(e)} className="flex gap-2">
              <input
                type="text"
                value={existingSheetInput}
                onChange={(e) => setExistingSheetInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingLink || !existingSheetInput.trim()}
                className="min-h-[42px] px-4 rounded-xl apple-glass-panel border border-yellow-400/40 text-xs font-bold text-[#FACC15] hover:bg-yellow-400/10 transition-colors cursor-pointer disabled:opacity-45"
              >
                {savingLink ? '...' : 'Link'}
              </button>
            </form>

            {config?.spreadsheetId && (
              <div className="p-3 rounded-2xl apple-glass-panel border border-white/[0.08] flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#F8FAFC]">Auto-Record Toggle</div>
                  <div className="text-[10px] text-[#94A3B8]">
                    Order / Payment / အရင်းအမြတ် ပြောင်းတိုင်း Auto Sync
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggle(!config.autoSyncEnabled)}
                  className={`min-w-[60px] min-h-[34px] px-3 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                    config.autoSyncEnabled
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                      : 'bg-white/[0.05] border-white/[0.14] text-[#94A3B8]'
                  }`}
                >
                  {config.autoSyncEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            )}
          </div>

          {/* Optional Direct Google Sign-In Fallback */}
          <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F8FAFC]">
                <Plus className="w-4 h-4 text-[#FACC15]" />
                <span>Optional: Direct Google Sign-In (Sheet အသစ်ဖန်တီးရန်)</span>
              </div>
              {hasToken ? (
                <button
                  type="button"
                  onClick={onDisconnectGoogle}
                  className="text-[11px] font-semibold text-red-300 hover:underline cursor-pointer"
                >
                  Disconnect
                </button>
              ) : null}
            </div>

            {!hasToken ? (
              <button
                type="button"
                disabled={connecting}
                onClick={() => void onConnectGoogle()}
                className="min-h-[42px] w-full px-4 rounded-xl bg-white text-[#1F1F1F] text-xs font-bold inline-flex items-center justify-center gap-2.5 shadow-md hover:bg-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-60"
              >
                {connecting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#1F1F1F]" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                )}
                <span>Sign in with Google (Optional)</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 text-[11px] text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{connectedEmail}</span>
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                placeholder="HJN GAME SHOP - Daily Records"
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
              />
              <button
                type="button"
                disabled={!hasToken || creating}
                onClick={() =>
                  void onCreateSpreadsheet(newSheetTitle.trim() || 'HJN GAME SHOP - Daily Records')
                }
                className="min-h-[40px] px-3.5 rounded-xl apple-glass-panel border border-yellow-400/40 text-xs font-bold text-[#FACC15] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
              >
                {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
                <span>Create</span>
              </button>
            </div>
            <p className="text-[10px] text-[#94A3B8] leading-relaxed">
              အထက်က <strong>Always-On Bridge</strong> ကို ချိတ်ထားပြီးရင် ဒီ Optional Google Sign-In ခလုတ်ကို လုံးဝ ထပ်နှိပ်စရာ မလိုတော့ပါဘူး။
            </p>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[24px] apple-glass-surface border border-white/[0.16] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
                {confirmAction === 'remove_bridge'
                  ? 'Always-On Bridge ဖြုတ်မလား?'
                  : confirmAction === 'sync'
                  ? 'Google Sheets သို့ မှတ်တမ်းတင်မလား?'
                  : 'Real-Time Auto-Record ဖွင့်မလား?'}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              {confirmAction === 'remove_bridge'
                ? 'သိမ်းဆည်းထားသော Apps Script Web App ချိတ်ဆက်မှုကို ဖြုတ်ပစ်ပါမည်။ Google Sheet ထဲမှ ရှိပြီးသား ဒေတာများ မပျက်ပါ။'
                : 'Tab ၅ ခုစလုံး (Daily Summary, Payment Orders, Game & Social Orders, Cost & Profit, Users) ကို Update / Append ပြုလုပ်ပါမည် (ID တူများ မပွားပါ)။'}
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-[40px] px-4 rounded-xl apple-glass-panel border border-white/[0.12] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmAction()}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-extrabold cursor-pointer ${
                  confirmAction === 'remove_bridge'
                    ? 'bg-red-500 text-white hover:bg-red-400'
                    : 'bg-[#FACC15] text-[#050609] hover:bg-[#FFF500]'
                }`}
              >
                Confirm &amp; Proceed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
