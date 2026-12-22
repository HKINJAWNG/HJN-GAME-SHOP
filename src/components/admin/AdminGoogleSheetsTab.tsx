import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Table2,
  X,
} from 'lucide-react';
import {
  clearSheetsToken,
  connectGoogleSheetsAccount,
  createMasterShopSpreadsheet,
  extractSpreadsheetId,
  getCachedSheetsEmail,
  getCachedSheetsToken,
  loadSheetSyncConfig,
  saveSheetSyncConfig,
  SheetSyncConfig,
  SheetUserRecord,
  syncAllShopRecordsToSheet,
} from '../../services/googleSheetsService';
import { OrderRecord, WalletTransaction } from '../../types/shop';
import { ToastVariant } from '../DynamicToast';
import { playErrorSound, playNotificationSound, playTopUpSuccessSound } from '../../utils/soundEffects';

interface AdminGoogleSheetsTabProps {
  adminUid?: string;
  transactions: Array<WalletTransaction & { uid: string }>;
  orders: Array<OrderRecord & { uid: string; accountId?: string; userName?: string }>;
  users: SheetUserRecord[];
  onToast: (variant: ToastVariant, title: string, description?: string) => void;
}

export const AdminGoogleSheetsTab: React.FC<AdminGoogleSheetsTabProps> = ({
  adminUid,
  transactions,
  orders,
  users,
  onToast,
}) => {
  const [config, setConfig] = useState<SheetSyncConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [connectedEmail, setConnectedEmail] = useState<string | null>(() => getCachedSheetsEmail());
  const [hasToken, setHasToken] = useState<boolean>(() => Boolean(getCachedSheetsToken()));
  const [connecting, setConnecting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [savingLink, setSavingLink] = useState(false);
  const [existingSheetInput, setExistingSheetInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState('HJN GAME SHOP - Daily Records');
  const [confirmAction, setConfirmAction] = useState<'sync' | 'enable_auto' | null>(null);

  const lastSignatureRef = useRef<string>('');

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const saved = await loadSheetSyncConfig();
        if (active && saved) {
          setConfig(saved);
        }
      } finally {
        if (active) setLoadingConfig(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const executeSync = async (silent = false) => {
    const token = getCachedSheetsToken();
    if (!token || !config?.spreadsheetId) return;
    setSyncing(true);
    try {
      const result = await syncAllShopRecordsToSheet({
        accessToken: token,
        spreadsheetId: config.spreadsheetId,
        transactions,
        orders,
        users,
      });
      const updated = await saveSheetSyncConfig(
        {
          spreadsheetId: result.spreadsheetId,
          spreadsheetTitle: result.spreadsheetTitle,
          autoSyncEnabled: config.autoSyncEnabled,
          lastSyncedAt: result.syncedAt,
          lastSyncedDateKey: result.syncedDateKey,
          lastOrdersCount: orders.length,
          lastTopUpsCount: transactions.length,
          lastUsersCount: users.length,
        },
        adminUid
      );
      setConfig(updated);
      if (!silent) {
        playTopUpSuccessSound();
        onToast(
          'success',
          'Google Sheets မှတ်တမ်းတင်ပြီးပါပြီ',
          `Payments +${result.paymentOrdersAdded}/~${result.paymentOrdersUpdated} · Orders +${result.gameOrdersAdded}/~${result.gameOrdersUpdated} · Users +${result.usersAdded}/~${result.usersUpdated}`
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'SHEETS_TOKEN_EXPIRED') {
        setHasToken(false);
        setConnectedEmail(null);
        if (!silent) {
          playErrorSound();
          onToast('error', 'Google Sheets ချိတ်ဆက်မှု သက်တမ်းကုန်ဆုံးပါပြီ — ပြန်လည် ချိတ်ဆက်ပေးပါ။');
        }
      } else if (!silent) {
        playErrorSound();
        onToast(
          'error',
          'Google Sheets Sync မအောင်မြင်ပါ',
          err instanceof Error ? err.message : 'ထပ်မံကြိုးစားကြည့်ပါ။'
        );
      }
    } finally {
      setSyncing(false);
    }
  };

  // Automatic daily & record-change sync when enabled + Google account connected in memory
  useEffect(() => {
    if (!hasToken || !config?.autoSyncEnabled || !config?.spreadsheetId || syncing) return;
    const signature = [
      config.spreadsheetId,
      transactions.map((t) => `${t.id}:${t.status}:${t.amountMmk}`).join(','),
      orders.map((o) => `${o.id}:${o.status}:${o.priceMmk}`).join(','),
      users.map((u) => `${u.uid}:${u.walletBalance}:${u.totalSpentMmk}`).join(','),
    ].join('|');

    if (signature === lastSignatureRef.current) return;
    const timer = window.setTimeout(() => {
      lastSignatureRef.current = signature;
      void executeSync(true);
    }, 8000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasToken, config?.autoSyncEnabled, config?.spreadsheetId, transactions, orders, users]);

  const handleConnectGoogle = async () => {
    setConnecting(true);
    try {
      const res = await connectGoogleSheetsAccount();
      setConnectedEmail(res.email);
      setHasToken(true);
      playTopUpSuccessSound();
      onToast('success', 'Google Sheets ချိတ်ဆက်မှု အောင်မြင်ပါသည်', res.email);
    } catch (err) {
      playErrorSound();
      onToast(
        'error',
        'Google Sheets ချိတ်ဆက်၍မရပါ',
        err instanceof Error ? err.message : 'Pop-up ခွင့်ပြုပြီး ထပ်မံကြိုးစားကြည့်ပါ။'
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnectGoogle = () => {
    clearSheetsToken();
    setHasToken(false);
    setConnectedEmail(null);
    playNotificationSound();
    onToast('info', 'Google Sheets session ကို ယာယီဖြုတ်လိုက်ပါပြီ');
  };

  const handleCreateSpreadsheet = async () => {
    const token = getCachedSheetsToken();
    if (!token) {
      onToast('error', 'ပထမဆုံး Sign in with Google နှိပ်ပြီး ချိတ်ဆက်ပေးပါ။');
      return;
    }
    setCreating(true);
    try {
      const created = await createMasterShopSpreadsheet(
        token,
        newSheetTitle.trim() || 'HJN GAME SHOP - Daily Records'
      );
      const saved = await saveSheetSyncConfig(
        {
          spreadsheetId: created.spreadsheetId,
          spreadsheetTitle: created.spreadsheetTitle,
          autoSyncEnabled: false,
        },
        adminUid
      );
      setConfig(saved);
      playTopUpSuccessSound();
      onToast(
        'success',
        'Google Sheet ဖိုင်အသစ် ဖန်တီးပြီးပါပြီ',
        'Sync Now နှိပ်၍ ယခုရှိနေသော မှတ်တမ်းအားလုံးကို တင်နိုင်ပါသည်။'
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'SHEETS_TOKEN_EXPIRED') {
        setHasToken(false);
        setConnectedEmail(null);
      }
      playErrorSound();
      onToast(
        'error',
        'Spreadsheet အသစ် ဖန်တီး၍မရပါ',
        err instanceof Error ? err.message : 'ထပ်မံကြိုးစားကြည့်ပါ။'
      );
    } finally {
      setCreating(false);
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
    setSavingLink(true);
    try {
      const saved = await saveSheetSyncConfig(
        {
          spreadsheetId: id,
          spreadsheetTitle: config?.spreadsheetTitle || 'HJN GAME SHOP - Daily Records',
          autoSyncEnabled: config?.autoSyncEnabled ?? false,
        },
        adminUid
      );
      setConfig(saved);
      setExistingSheetInput('');
      playTopUpSuccessSound();
      onToast('success', 'Google Sheet ချိတ်ဆက်သိမ်းဆည်းပြီးပါပြီ');
    } catch (err) {
      playErrorSound();
      onToast('error', err instanceof Error ? err.message : 'သိမ်းဆည်း၍မရပါ');
    } finally {
      setSavingLink(false);
    }
  };

  const handleToggleAutoSync = async (enable: boolean) => {
    if (!config) return;
    if (enable) {
      setConfirmAction('enable_auto');
      return;
    }
    try {
      const saved = await saveSheetSyncConfig({ ...config, autoSyncEnabled: false }, adminUid);
      setConfig(saved);
      playNotificationSound();
      onToast('info', 'Auto-Record ကို ပိတ်ထားလိုက်ပါပြီ');
    } catch {
      onToast('error', 'Setting ပြောင်းလဲ၍မရပါ');
    }
  };

  const handleConfirmAction = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === 'sync') {
      await executeSync(false);
    } else if (action === 'enable_auto' && config) {
      try {
        const saved = await saveSheetSyncConfig({ ...config, autoSyncEnabled: true }, adminUid);
        setConfig(saved);
        playTopUpSuccessSound();
        onToast('success', 'Daily Auto-Record ကို ဖွင့်လိုက်ပါပြီ');
        if (hasToken) {
          void executeSync(false);
        }
      } catch {
        onToast('error', 'Auto-Record ဖွင့်၍မရပါ');
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Main Header & Google Sheets Connection Card */}
      <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-2xl apple-glass-yellow text-[#06070A] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-sm sm:text-base font-bold text-[#F8FAFC]">
                  Google Sheets Daily Auto-Record
                </h2>
                {hasToken ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-amber-300">Not Connected</span>
                )}
              </div>
              <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-relaxed">
                Payment Orders၊ Game &amp; Social App Orders၊ User Details နှင့် နေ့စဉ် အကျဉ်းချုပ်စာရင်းများကို Google Sheets တွင် Tab ၄ ခုခွဲပြီး အလိုအလျောက် မှတ်တမ်းတင်ပေးပါသည်။
              </p>
            </div>
          </div>

          {hasToken ? (
            <button
              type="button"
              onClick={handleDisconnectGoogle}
              className="min-h-[40px] px-3.5 rounded-xl apple-glass-panel border border-white/[0.12] text-xs font-semibold text-[#CBD5E1] hover:border-red-400/40 hover:text-red-300 transition-colors cursor-pointer"
            >
              Disconnect Session
            </button>
          ) : (
            <button
              type="button"
              disabled={connecting}
              onClick={() => void handleConnectGoogle()}
              className="min-h-[42px] px-4 rounded-xl bg-white text-[#1F1F1F] text-xs font-bold inline-flex items-center gap-2.5 shadow-md hover:bg-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-60"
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
              <span>Sign in with Google</span>
            </button>
          )}
        </div>

        {/* Live Counts Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Payment Orders', value: transactions.length },
            { label: 'Game / Social Orders', value: orders.length },
            { label: 'Users', value: users.length },
            { label: 'Last Synced', value: config?.lastSyncedDateKey || '—' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-3 rounded-2xl apple-glass-panel border border-white/[0.08]"
            >
              <div className="text-[10px] font-semibold text-[#94A3B8]">{stat.label}</div>
              <div className="font-mono text-sm font-extrabold text-[#FACC15] mt-0.5 tabular-nums">
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {hasToken && connectedEmail && (
          <div className="flex items-center gap-2 text-[11px] text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              {connectedEmail} · Session Token ကို RAM ထဲတွင်သာ ယာယီသိမ်းထားပြီး Database/Storage ထဲ လုံးဝမသိမ်းပါ။
            </span>
          </div>
        )}
      </div>

      {/* Active Sheet Controls */}
      {loadingConfig ? (
        <div className="rounded-[24px] apple-glass-surface border border-white/[0.1] p-8 flex items-center justify-center gap-2 text-xs text-[#94A3B8]">
          <Loader2 className="w-4 h-4 animate-spin text-[#FACC15]" />
          <span>Google Sheets settings ဖတ်နေပါသည်...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Active Spreadsheet + Sync Now */}
          <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#F8FAFC]">
              <Table2 className="w-4 h-4 text-[#FACC15]" />
              <span>ချိတ်ဆက်ထားသော Master Spreadsheet</span>
            </div>

            {config?.spreadsheetId ? (
              <div className="p-3.5 rounded-2xl apple-glass-panel border border-yellow-400/20 space-y-2">
                <div className="text-xs font-bold text-[#F8FAFC] truncate">
                  {config.spreadsheetTitle}
                </div>
                <div className="text-[11px] font-mono text-[#94A3B8] truncate">
                  ID: {config.spreadsheetId}
                </div>
                {config.lastSyncedAt && (
                  <div className="text-[10px] text-emerald-300">
                    နောက်ဆုံး Sync: {new Date(config.lastSyncedAt).toLocaleString('en-GB')}
                  </div>
                )}
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  <button
                    type="button"
                    disabled={!hasToken || syncing}
                    onClick={() => setConfirmAction('sync')}
                    className="min-h-[40px] px-4 rounded-xl bg-[#FACC15] text-[#050609] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#FFF500] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {syncing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>Sync Now</span>
                  </button>
                  <a
                    href={
                      config.spreadsheetUrl ||
                      `https://docs.google.com/spreadsheets/d/${config.spreadsheetId}/edit`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3.5 rounded-xl apple-glass-panel border border-white/[0.14] text-xs font-semibold text-[#F8FAFC] inline-flex items-center gap-1.5 hover:border-[#FACC15]/50 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>Open Sheet</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl apple-glass-panel border border-white/[0.08] text-xs text-[#94A3B8] leading-relaxed">
                Google Sheet မချိတ်ဆက်ရသေးပါ။ ညာဘက်ကွက်မှ ဖိုင်အသစ်ဖန်တီးပါ သို့မဟုတ် ရှိပြီးသား Google Sheet URL ထည့်သွင်းပါ။
              </div>
            )}

            {config?.spreadsheetId && (
              <div className="p-3.5 rounded-2xl apple-glass-panel border border-white/[0.08] flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#F8FAFC]">
                    Daily Auto-Record (Admin ဖွင့်ထားစဉ်)
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5">
                    Order / Payment / User အသစ်ဝင်တိုင်း အလိုအလျောက် Sync လုပ်ပေးမည်
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleAutoSync(!config.autoSyncEnabled)}
                  className={`min-w-[64px] min-h-[36px] px-3 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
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

          {/* Create New or Link Existing Sheet */}
          <div className="rounded-[24px] apple-glass-surface border border-white/[0.12] p-4 sm:p-5 space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F8FAFC]">
                <Plus className="w-4 h-4 text-[#FACC15]" />
                <span>Master Sheet အသစ် ဖန်တီးရန်</span>
              </div>
              <input
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                placeholder="HJN GAME SHOP - Daily Records"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/45 border border-white/[0.12] focus:border-[#FACC15] text-xs text-[#F8FAFC] focus:outline-none"
              />
              <button
                type="button"
                disabled={!hasToken || creating}
                onClick={() => void handleCreateSpreadsheet()}
                className="min-h-[42px] w-full rounded-xl apple-glass-yellow text-[#06070A] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {creating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-4 h-4" />
                )}
                <span>Create 4-Tab Master Sheet</span>
              </button>
            </div>

            <div className="border-t border-white/[0.08] pt-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F8FAFC]">
                <Link2 className="w-4 h-4 text-[#FACC15]" />
                <span>ရှိပြီးသား Google Sheet ချိတ်ရန်</span>
              </div>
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
            </div>

            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.07] text-[11px] text-[#94A3B8] space-y-1">
              <div className="font-semibold text-[#E2E8F0]">အလိုအလျောက် တည်ဆောက်ပေးမည့် Tab ၄ ခု</div>
              <p>• <strong>Daily Summary</strong> — နေ့စဉ် အရောင်း၊ Top-Up၊ Profit နှင့် User အသစ်အရေအတွက်</p>
              <p>• <strong>Payment Orders</strong> — Wallet ငွေဖြည့်မှတ်တမ်းအပြည့်အစုံ</p>
              <p>• <strong>Game &amp; Social Orders</strong> — Game &amp; App Top-Up Order မှတ်တမ်း</p>
              <p>• <strong>Users</strong> — အကောင့်အသုံးပြုသူ Detail နှင့် လက်ကျန်ငွေ</p>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal before mutating Google Sheet */}
      {confirmAction && config && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[24px] apple-glass-surface border border-white/[0.16] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
                {confirmAction === 'sync'
                  ? 'Google Sheets သို့ မှတ်တမ်းတင်မလား?'
                  : 'Daily Auto-Record ဖွင့်မလား?'}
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
              <strong>{config.spreadsheetTitle}</strong> ထဲသို့ အောက်ပါ စာရင်းများကို Update / Append ပြုလုပ်ပါမည် (ID တူများကို ထပ်မံမပွားဘဲ Update သာ လုပ်ပါမည်) —
            </p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/[0.08]">
                <div className="font-mono text-sm font-bold text-[#FACC15]">{transactions.length}</div>
                <div className="text-[10px] text-[#94A3B8]">Payments</div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/[0.08]">
                <div className="font-mono text-sm font-bold text-[#FACC15]">{orders.length}</div>
                <div className="text-[10px] text-[#94A3B8]">Orders</div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/[0.08]">
                <div className="font-mono text-sm font-bold text-[#FACC15]">{users.length}</div>
                <div className="text-[10px] text-[#94A3B8]">Users</div>
              </div>
            </div>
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
                className="min-h-[40px] px-4 rounded-xl bg-[#FACC15] text-[#050609] text-xs font-extrabold hover:bg-[#FFF500] cursor-pointer"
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
