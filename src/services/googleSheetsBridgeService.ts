import { auth } from '../firebase';
import type { DailyRecordSnapshot, GameProfitSummaryRow } from '../utils/dailyRecords';
import type { OrderRecord, WalletTransaction } from '../types/shop';
import type { SheetUserRecord } from './googleSheetsService';

export interface SheetsBridgeStatus {
  configured: boolean;
  source: 'env' | 'saved' | 'none';
  maskedUrl: string;
  hasSecret: boolean;
  lastSyncedAt?: string;
  lastError?: string;
}

export interface SheetsBridgeSyncPayload {
  dailyRecords: DailyRecordSnapshot[];
  transactions: Array<WalletTransaction & { uid: string }>;
  orders: Array<OrderRecord & { uid: string; accountId?: string; userName?: string }>;
  gameSummaries: GameProfitSummaryRow[];
  users: SheetUserRecord[];
  syncedLabelMmt: string;
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // Cookie session may still authenticate
    }
  }
  return headers;
}

export async function fetchSheetsBridgeStatus(): Promise<SheetsBridgeStatus> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/admin/sheets-bridge/status', {
    method: 'GET',
    credentials: 'include',
    headers,
  });
  if (!resp.ok) {
    return { configured: false, source: 'none', maskedUrl: '', hasSecret: false };
  }
  return (await resp.json()) as SheetsBridgeStatus;
}

export async function saveSheetsBridgeConfig(params: {
  webhookUrl: string;
  secret: string;
}): Promise<SheetsBridgeStatus> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/admin/sheets-bridge/config', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    error?: string;
    status?: SheetsBridgeStatus;
  };
  if (!resp.ok || !data.status) {
    throw new Error(data.error || 'Sheets Bridge ချိတ်ဆက်သိမ်းဆည်း၍မရပါ။');
  }
  return data.status;
}

export async function removeSheetsBridgeConfig(): Promise<SheetsBridgeStatus> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/admin/sheets-bridge/config', {
    method: 'DELETE',
    credentials: 'include',
    headers,
  });
  const data = (await resp.json().catch(() => ({}))) as {
    error?: string;
    status?: SheetsBridgeStatus;
  };
  if (!resp.ok || !data.status) {
    throw new Error(data.error || 'Sheets Bridge ဖြုတ်၍မရပါ။');
  }
  return data.status;
}

export async function syncViaSheetsBridge(payload: SheetsBridgeSyncPayload): Promise<{
  ok: boolean;
  syncedAt: string;
  counts?: { daily: number; payments: number; orders: number; profit: number; users: number };
}> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/admin/sheets-bridge/sync', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    syncedAt?: string;
    counts?: { daily: number; payments: number; orders: number; profit: number; users: number };
  };
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'Google Sheets Always-On Sync မအောင်မြင်ပါ။');
  }
  return {
    ok: true,
    syncedAt: data.syncedAt || new Date().toISOString(),
    counts: data.counts,
  };
}

export function generateBridgeSecretKey(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return 'hjn_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateHjnAppsScriptCode(secret: string): string {
  const safeSecret = (secret.trim() || 'REPLACE_WITH_YOUR_SECRET_KEY').replace(/'/g, '');
  return `// =========================================================================
// HJN GAME SHOP — Always-On 5-Tab Google Sheets Auto-Sync Script
// Setup (1-Time Only):
// 1. Open your Google Sheet -> Extensions -> Apps Script
// 2. Replace all code with this script -> Save (Ctrl+S)
// 3. Deploy -> New deployment -> Web app
//    - Execute as: Me
//    - Who has access: Anyone
// 4. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
// 5. Paste it + your Secret Key into Admin Panel -> Google Sheets
// =========================================================================

const HJN_BRIDGE_SECRET = '${safeSecret}';

const TAB_NAMES = {
  daily: 'Daily Summary',
  payments: 'Payment Orders',
  orders: 'Game & Social Orders',
  profit: 'Cost & Profit',
  users: 'Users'
};

const HEADERS = {
  daily: ['Date (MMT)', 'Payment Orders', 'Top-Up Pending (MMK)', 'Top-Up Approved (MMK)', 'Top-Up Rejected/Cancel (MMK)', 'Game Orders', 'Social Orders', 'Delivered Orders', 'Processing Orders', 'Cancelled Orders', 'Sales Revenue (MMK)', 'Supplier Cost (MMK)', 'Net Profit (MMK)', 'Profit Margin (%)', 'New Users', 'Last Synced (MMT)'],
  payments: ['Tx ID', 'Date (MMT)', 'Time (MMT)', 'Status', 'User Name', 'Account ID', 'Method', 'Amount (MMK)', 'Payment Ref', 'Receipt File', 'Reject / Cancel Reason'],
  orders: ['Order ID', 'Date (MMT)', 'Time (MMT)', 'Status', 'Buyer Name', 'Account ID', 'Game / Product', 'Category', 'Package', 'Qty', 'Player ID', 'Server / Zone', 'Region', 'Player Name', 'Subtotal (MMK)', 'Discount (MMK)', 'Promo / Voucher', 'Paid (MMK)', 'Supplier Cost (MMK)', 'Net Profit (MMK)', 'Margin (%)'],
  profit: ['Game ID', 'Game / Product', 'Category', 'Active Orders', 'Sales Revenue (MMK)', 'Supplier Cost (MMK)', 'Net Profit (MMK)', 'Profit Margin (%)', 'Last Synced (MMT)'],
  users: ['UID', 'Account ID', 'Name', 'Email', 'Wallet Balance (MMK)', 'Total Spent (MMK)', 'Loyalty Points', 'Spin Tickets', 'Created (MMT)', 'Last Updated (MMT)']
};

function safeCell(v) {
  if (typeof v === 'number') return v;
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  return /^[=+\\-@\\t\\r]/.test(s) ? "'" + s : s;
}

function getOrCreateTab(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
  }
  const hRange = sh.getRange(1, 1, 1, headers.length);
  hRange.setValues([headers]);
  hRange.setBackground('#0A0D14').setFontColor('#FACC15').setFontWeight('bold');
  sh.setFrozenRows(1);
  return sh;
}

function upsertRowsByKey(sh, rows, colCount) {
  if (!rows || rows.length === 0) return;
  const lastRow = sh.getLastRow();
  const existingMap = {};
  if (lastRow >= 2) {
    const keys = sh.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      const k = String(keys[i][0] || '').trim();
      if (k) existingMap[k] = i + 2;
    }
  }
  const appends = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i].map(safeCell);
    while (r.length < colCount) r.push('');
    const key = String(rows[i][0] || '').trim();
    if (key && existingMap[key]) {
      sh.getRange(existingMap[key], 1, 1, colCount).setValues([r]);
    } else {
      appends.push(r);
    }
  }
  if (appends.length > 0) {
    const start = Math.max(2, sh.getLastRow() + 1);
    sh.getRange(start, 1, appends.length, colCount).setValues(appends);
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!body.secret || body.secret !== HJN_BRIDGE_SECRET) {
      return jsonResponse({ ok: false, error: 'Unauthorized secret' });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const dailySh = getOrCreateTab(ss, TAB_NAMES.daily, HEADERS.daily);
    const paySh = getOrCreateTab(ss, TAB_NAMES.payments, HEADERS.payments);
    const ordSh = getOrCreateTab(ss, TAB_NAMES.orders, HEADERS.orders);
    const profitSh = getOrCreateTab(ss, TAB_NAMES.profit, HEADERS.profit);
    const userSh = getOrCreateTab(ss, TAB_NAMES.users, HEADERS.users);

    if (body.mode === 'event') {
      if (body.paymentRow) upsertRowsByKey(paySh, [body.paymentRow], HEADERS.payments.length);
      if (body.orderRow) upsertRowsByKey(ordSh, [body.orderRow], HEADERS.orders.length);
      return jsonResponse({ ok: true, mode: 'event' });
    }

    if (body.dailyRows) upsertRowsByKey(dailySh, body.dailyRows, HEADERS.daily.length);
    if (body.paymentRows) upsertRowsByKey(paySh, body.paymentRows, HEADERS.payments.length);
    if (body.orderRows) upsertRowsByKey(ordSh, body.orderRows, HEADERS.orders.length);
    if (body.profitRows) upsertRowsByKey(profitSh, body.profitRows, HEADERS.profit.length);
    if (body.userRows) upsertRowsByKey(userSh, body.userRows, HEADERS.users.length);

    return jsonResponse({
      ok: true,
      mode: 'full',
      counts: {
        daily: (body.dailyRows || []).length,
        payments: (body.paymentRows || []).length,
        orders: (body.orderRows || []).length,
        profit: (body.profitRows || []).length,
        users: (body.userRows || []).length
      }
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function doGet() {
  return jsonResponse({ ok: true, service: 'HJN GAME SHOP Sheets Bridge Ready' });
}
`;
}
