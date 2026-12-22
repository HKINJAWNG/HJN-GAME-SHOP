import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { OrderRecord, UserAccount, WalletTransaction } from '../types/shop';

export type SheetUserRecord = UserAccount & {
  uid: string;
  walletBalance: number;
  updatedAt?: string;
};

export const GOOGLE_SHEETS_SCOPES = ['https://www.googleapis.com/auth/spreadsheets'] as const;

export interface SheetSyncConfig {
  id: string;
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl?: string;
  autoSyncEnabled: boolean;
  lastSyncedAt?: string;
  lastSyncedDateKey?: string;
  lastOrdersCount?: number;
  lastTopUpsCount?: number;
  lastUsersCount?: number;
}

export interface SheetSyncResult {
  spreadsheetId: string;
  spreadsheetTitle: string;
  dailyRows: number;
  paymentOrdersAdded: number;
  paymentOrdersUpdated: number;
  gameOrdersAdded: number;
  gameOrdersUpdated: number;
  usersAdded: number;
  usersUpdated: number;
  syncedAt: string;
  syncedDateKey: string;
}

// Strict in-memory token cache (NEVER persisted to localStorage or sessionStorage)
let cachedSheetsAccessToken: string | null = null;
let cachedSheetsEmail: string | null = null;

// Automatically clear in-memory token on Firebase sign-out
onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedSheetsAccessToken = null;
    cachedSheetsEmail = null;
  }
});

export function getCachedSheetsToken(): string | null {
  return cachedSheetsAccessToken;
}

export function getCachedSheetsEmail(): string | null {
  return cachedSheetsEmail;
}

export function clearSheetsToken(): void {
  cachedSheetsAccessToken = null;
  cachedSheetsEmail = null;
}

export async function connectGoogleSheetsAccount(): Promise<{
  email: string;
  accessToken: string;
}> {
  const provider = new GoogleAuthProvider();
  for (const scope of GOOGLE_SHEETS_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: 'select_account' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Google Sheets ချိတ်ဆက်ခွင့် Token မရရှိပါ။ ထပ်မံကြိုးစားကြည့်ပါ။');
  }
  cachedSheetsAccessToken = credential.accessToken;
  cachedSheetsEmail = result.user.email || auth.currentUser?.email || 'Connected Google Account';
  return {
    email: cachedSheetsEmail,
    accessToken: cachedSheetsAccessToken,
  };
}

const SHEET_CONFIG_DOC_ID = 'main';

export async function loadSheetSyncConfig(): Promise<SheetSyncConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'sheetSyncConfig', SHEET_CONFIG_DOC_ID));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: String(d.id || SHEET_CONFIG_DOC_ID),
      spreadsheetId: String(d.spreadsheetId || ''),
      spreadsheetTitle: String(d.spreadsheetTitle || 'HJN GAME SHOP - Daily Records'),
      ...(d.spreadsheetUrl ? { spreadsheetUrl: String(d.spreadsheetUrl) } : {}),
      autoSyncEnabled: Boolean(d.autoSyncEnabled),
      ...(d.lastSyncedAt ? { lastSyncedAt: String(d.lastSyncedAt) } : {}),
      ...(d.lastSyncedDateKey ? { lastSyncedDateKey: String(d.lastSyncedDateKey) } : {}),
      ...(typeof d.lastOrdersCount === 'number' ? { lastOrdersCount: d.lastOrdersCount } : {}),
      ...(typeof d.lastTopUpsCount === 'number' ? { lastTopUpsCount: d.lastTopUpsCount } : {}),
      ...(typeof d.lastUsersCount === 'number' ? { lastUsersCount: d.lastUsersCount } : {}),
    };
  } catch {
    return null;
  }
}

export async function saveSheetSyncConfig(
  config: Omit<SheetSyncConfig, 'id'>,
  adminUid?: string
): Promise<SheetSyncConfig> {
  const safeId = config.spreadsheetId.trim();
  if (!/^[a-zA-Z0-9_-]{10,128}$/.test(safeId)) {
    throw new Error('Google Spreadsheet ID ပုံစံ မမှန်ကန်ပါ။');
  }
  const safeTitle = (config.spreadsheetTitle.trim() || 'HJN GAME SHOP - Daily Records').slice(0, 120);
  const safeUrl = `https://docs.google.com/spreadsheets/d/${safeId}/edit`;

  const payload: Record<string, unknown> = {
    id: SHEET_CONFIG_DOC_ID,
    spreadsheetId: safeId,
    spreadsheetTitle: safeTitle,
    spreadsheetUrl: safeUrl,
    autoSyncEnabled: Boolean(config.autoSyncEnabled),
    updatedAt: serverTimestamp(),
  };

  if (config.lastSyncedAt) payload.lastSyncedAt = String(config.lastSyncedAt).slice(0, 40);
  if (config.lastSyncedDateKey && /^\d{4}-\d{2}-\d{2}$/.test(config.lastSyncedDateKey)) {
    payload.lastSyncedDateKey = config.lastSyncedDateKey;
  }
  if (typeof config.lastOrdersCount === 'number') {
    payload.lastOrdersCount = Math.max(0, Math.min(1_000_000, Math.round(config.lastOrdersCount)));
  }
  if (typeof config.lastTopUpsCount === 'number') {
    payload.lastTopUpsCount = Math.max(0, Math.min(1_000_000, Math.round(config.lastTopUpsCount)));
  }
  if (typeof config.lastUsersCount === 'number') {
    payload.lastUsersCount = Math.max(0, Math.min(1_000_000, Math.round(config.lastUsersCount)));
  }
  if (adminUid && /^[a-zA-Z0-9_-]{2,128}$/.test(adminUid)) {
    payload.updatedByUid = adminUid;
  }

  await setDoc(doc(db, 'sheetSyncConfig', SHEET_CONFIG_DOC_ID), payload);
  return {
    id: SHEET_CONFIG_DOC_ID,
    spreadsheetId: safeId,
    spreadsheetTitle: safeTitle,
    spreadsheetUrl: safeUrl,
    autoSyncEnabled: Boolean(config.autoSyncEnabled),
    ...(config.lastSyncedAt ? { lastSyncedAt: config.lastSyncedAt } : {}),
    ...(config.lastSyncedDateKey ? { lastSyncedDateKey: config.lastSyncedDateKey } : {}),
    ...(typeof config.lastOrdersCount === 'number' ? { lastOrdersCount: config.lastOrdersCount } : {}),
    ...(typeof config.lastTopUpsCount === 'number' ? { lastTopUpsCount: config.lastTopUpsCount } : {}),
    ...(typeof config.lastUsersCount === 'number' ? { lastUsersCount: config.lastUsersCount } : {}),
  };
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,128})/);
  if (urlMatch) return urlMatch[1];
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '');
}

const TABS = {
  daily: 'Daily Summary',
  payments: 'Payment Orders',
  orders: 'Game & Social Orders',
  users: 'Users',
} as const;

const HEADERS = {
  daily: [
    'Date (MMT)',
    'Payment Orders Count',
    'Top-Up Approved (MMK)',
    'Game & Social Orders Count',
    'Sales Revenue (MMK)',
    'Supplier Cost (MMK)',
    'Net Profit (MMK)',
    'New Users Count',
    'Last Synced (MMT)',
  ],
  payments: [
    'Tx ID',
    'Date (MMT)',
    'Time (MMT)',
    'Status',
    'User Name',
    'Account ID',
    'Method',
    'Amount (MMK)',
    'Payment Ref',
    'Receipt File',
    'Reject / Cancel Reason',
  ],
  orders: [
    'Order ID',
    'Date (MMT)',
    'Time (MMT)',
    'Status',
    'Buyer Name',
    'Account ID',
    'Game / Product',
    'Package',
    'Qty',
    'Player ID',
    'Server / Zone',
    'Region',
    'Player Name',
    'Subtotal (MMK)',
    'Discount (MMK)',
    'Promo / Voucher',
    'Paid (MMK)',
    'Supplier Cost (MMK)',
    'Net Profit (MMK)',
  ],
  users: [
    'UID',
    'Account ID',
    'Name',
    'Email',
    'Wallet Balance (MMK)',
    'Total Spent (MMK)',
    'Loyalty Points',
    'Spin Tickets',
    'Created (MMT)',
    'Last Updated (MMT)',
  ],
} as const;

function mmtParts(iso?: string): { dateKey: string; timeLabel: string } {
  const ms = iso ? Date.parse(iso) : Date.now();
  const safeMs = Number.isFinite(ms) ? ms : Date.now();
  const mmt = new Date(safeMs + 390 * 60 * 1000);
  const y = mmt.getUTCFullYear();
  const m = String(mmt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(mmt.getUTCDate()).padStart(2, '0');
  const rawHour = mmt.getUTCHours();
  const ampm = rawHour >= 12 ? 'PM' : 'AM';
  const hh = String(rawHour % 12 || 12).padStart(2, '0');
  const min = String(mmt.getUTCMinutes()).padStart(2, '0');
  return {
    dateKey: `${y}-${m}-${d}`,
    timeLabel: `${hh}:${min} ${ampm}`,
  };
}

// Neutralize spreadsheet formula triggers on untrusted text strings
function safeCellText(val: unknown): string {
  const s = String(val ?? '').trim();
  if (!s) return '';
  if (/^[=+\-@\t\r]/.test(s)) return `'${s}`;
  return s;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  options?: RequestInit
): Promise<T> {
  const resp = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });
  if (resp.status === 401) {
    clearSheetsToken();
    throw new Error('SHEETS_TOKEN_EXPIRED');
  }
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Google Sheets API Error (${resp.status})${errText ? `: ${errText.slice(0, 140)}` : ''}`);
  }
  return (await resp.json()) as T;
}

function buildHeaderStyleRequests(sheetIds: number[]) {
  return sheetIds.map((sheetId) => ({
    repeatCell: {
      range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.04, green: 0.05, blue: 0.08 },
          textFormat: {
            foregroundColor: { red: 0.98, green: 0.8, blue: 0.08 },
            bold: true,
            fontSize: 10,
          },
          horizontalAlignment: 'LEFT',
        },
      },
      fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)',
    },
  }));
}

export async function createMasterShopSpreadsheet(
  accessToken: string,
  title = 'HJN GAME SHOP - Daily Records'
): Promise<{ spreadsheetId: string; spreadsheetTitle: string; spreadsheetUrl: string }> {
  const createResp = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: title.slice(0, 120),
        locale: 'en_US',
        timeZone: 'Asia/Yangon',
      },
      sheets: [
        { properties: { title: TABS.daily, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: TABS.payments, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: TABS.orders, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: TABS.users, gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });

  const spreadsheetId = createResp.spreadsheetId;
  const sheetIds = (createResp.sheets || []).map((s) => s.properties.sheetId);

  // Seed headers & sleek dark-gold formatting
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: `'${TABS.daily}'!A1`, values: [HEADERS.daily] },
          { range: `'${TABS.payments}'!A1`, values: [HEADERS.payments] },
          { range: `'${TABS.orders}'!A1`, values: [HEADERS.orders] },
          { range: `'${TABS.users}'!A1`, values: [HEADERS.users] },
        ],
      }),
    }
  );

  if (sheetIds.length > 0) {
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: buildHeaderStyleRequests(sheetIds),
        }),
      }
    ).catch(() => undefined);
  }

  return {
    spreadsheetId,
    spreadsheetTitle: createResp.properties?.title || title,
    spreadsheetUrl:
      createResp.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

async function ensureTabsExist(
  accessToken: string,
  spreadsheetId: string
): Promise<string> {
  const meta = await sheetsFetch<{
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );

  const existingTitles = new Set((meta.sheets || []).map((s) => s.properties.title));
  const missingTabs = Object.values(TABS).filter((name) => !existingTitles.has(name));

  if (missingTabs.length > 0) {
    const addResp = await sheetsFetch<{
      replies: Array<{ addSheet?: { properties: { sheetId: number; title: string } } }>;
    }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: {
              properties: { title, gridProperties: { frozenRowCount: 1 } },
            },
          })),
        }),
      }
    );

    const newIds = (addResp.replies || [])
      .map((r) => r.addSheet?.properties?.sheetId)
      .filter((id): id is number => typeof id === 'number');

    if (newIds.length > 0) {
      await sheetsFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({ requests: buildHeaderStyleRequests(newIds) }),
        }
      ).catch(() => undefined);
    }
  }

  // Guarantee header rows exist on all 4 tabs
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: `'${TABS.daily}'!A1`, values: [HEADERS.daily] },
          { range: `'${TABS.payments}'!A1`, values: [HEADERS.payments] },
          { range: `'${TABS.orders}'!A1`, values: [HEADERS.orders] },
          { range: `'${TABS.users}'!A1`, values: [HEADERS.users] },
        ],
      }),
    }
  );

  return meta.properties?.title || 'HJN GAME SHOP - Daily Records';
}

async function readColumnAIndex(
  accessToken: string,
  spreadsheetId: string,
  tabName: string
): Promise<Map<string, number>> {
  const resp = await sheetsFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${tabName}'!A2:A`)}`,
    accessToken
  );
  const map = new Map<string, number>();
  (resp.values || []).forEach((row, i) => {
    const key = String(row?.[0] || '').trim();
    if (key) {
      map.set(key, i + 2); // 1-indexed sheet row
    }
  });
  return map;
}

export async function syncAllShopRecordsToSheet(params: {
  accessToken: string;
  spreadsheetId: string;
  transactions: Array<WalletTransaction & { uid: string }>;
  orders: Array<OrderRecord & { uid: string; accountId?: string; userName?: string }>;
  users: SheetUserRecord[];
}): Promise<SheetSyncResult> {
  const { accessToken, spreadsheetId, transactions, orders, users } = params;
  const spreadsheetTitle = await ensureTabsExist(accessToken, spreadsheetId);

  const [dailyIdx, payIdx, ordIdx, userIdx] = await Promise.all([
    readColumnAIndex(accessToken, spreadsheetId, TABS.daily),
    readColumnAIndex(accessToken, spreadsheetId, TABS.payments),
    readColumnAIndex(accessToken, spreadsheetId, TABS.orders),
    readColumnAIndex(accessToken, spreadsheetId, TABS.users),
  ]);

  const nowParts = mmtParts(new Date().toISOString());
  const syncedAtIso = new Date().toISOString();
  const syncedLabel = `${nowParts.dateKey} ${nowParts.timeLabel}`;

  const valueUpdates: Array<{ range: string; values: Array<Array<string | number>> }> = [];
  const paymentAppends: Array<Array<string | number>> = [];
  const orderAppends: Array<Array<string | number>> = [];
  const userAppends: Array<Array<string | number>> = [];
  const dailyAppends: Array<Array<string | number>> = [];

  let paymentOrdersUpdated = 0;
  let gameOrdersUpdated = 0;
  let usersUpdated = 0;

  // Aggregation map keyed by MMT Date YYYY-MM-DD
  const dailyAgg = new Map<
    string,
    {
      payCount: number;
      topUpApproved: number;
      orderCount: number;
      salesMmk: number;
      costMmk: number;
      newUsers: number;
    }
  >();

  const ensureDay = (dayKey: string) => {
    let entry = dailyAgg.get(dayKey);
    if (!entry) {
      entry = {
        payCount: 0,
        topUpApproved: 0,
        orderCount: 0,
        salesMmk: 0,
        costMmk: 0,
        newUsers: 0,
      };
      dailyAgg.set(dayKey, entry);
    }
    return entry;
  };

  // 1. Payment Orders
  for (const tx of transactions) {
    const dt = mmtParts(tx.createdAt);
    const day = ensureDay(dt.dateKey);
    day.payCount += 1;
    if (tx.status === 'Completed') {
      day.topUpApproved += Math.round(Number(tx.amountMmk) || 0);
    }

    const rowValues: Array<string | number> = [
      safeCellText(tx.id),
      dt.dateKey,
      dt.timeLabel,
      safeCellText(tx.status),
      safeCellText(tx.userName || 'Gamer'),
      safeCellText(tx.accountId || ''),
      safeCellText(tx.method),
      Math.round(Number(tx.amountMmk) || 0),
      safeCellText(tx.referenceCode),
      safeCellText(tx.receiptName || ''),
      safeCellText(tx.rejectReason || ''),
    ];

    const existingRow = payIdx.get(tx.id);
    if (existingRow) {
      valueUpdates.push({ range: `'${TABS.payments}'!A${existingRow}`, values: [rowValues] });
      paymentOrdersUpdated += 1;
    } else {
      paymentAppends.push(rowValues);
    }
  }

  // 2. Game & Social Orders
  for (const ord of orders) {
    const dt = mmtParts(ord.createdAt);
    const day = ensureDay(dt.dateKey);
    const paidMmk = Math.round(Number(ord.priceMmk) || 0);
    const costMmk = Math.round(Number(ord.costMmk) || 0);
    const profitMmk = costMmk > 0 ? paidMmk - costMmk : 0;

    if (ord.status !== 'Cancelled') {
      day.orderCount += 1;
      day.salesMmk += paidMmk;
      day.costMmk += costMmk;
    }

    const rowValues: Array<string | number> = [
      safeCellText(ord.id),
      dt.dateKey,
      dt.timeLabel,
      safeCellText(ord.status),
      safeCellText(ord.userName || 'Gamer'),
      safeCellText(ord.accountId || ''),
      safeCellText(ord.gameTitle),
      safeCellText(ord.packageLabel),
      Math.max(1, Math.round(Number(ord.quantity) || 1)),
      safeCellText(ord.playerId),
      safeCellText(ord.zoneId || ''),
      safeCellText(ord.serverRegion || ''),
      safeCellText(ord.playerName || ''),
      Math.round(Number(ord.originalPriceMmk || paidMmk)),
      Math.round(Number(ord.discountMmk) || 0),
      safeCellText(ord.promoCode || ord.voucherCode || (ord.flashSaleId ? `FLASH:${ord.flashSaleId}` : '')),
      paidMmk,
      costMmk,
      profitMmk,
    ];

    const existingRow = ordIdx.get(ord.id);
    if (existingRow) {
      valueUpdates.push({ range: `'${TABS.orders}'!A${existingRow}`, values: [rowValues] });
      gameOrdersUpdated += 1;
    } else {
      orderAppends.push(rowValues);
    }
  }

  // 3. Users Directory
  for (const u of users) {
    const created = mmtParts(u.createdAt);
    const updated = mmtParts(u.updatedAt || u.createdAt);
    ensureDay(created.dateKey).newUsers += 1;

    const rowValues: Array<string | number> = [
      safeCellText(u.uid),
      safeCellText(u.accountId),
      safeCellText(u.name),
      safeCellText(u.email || ''),
      Math.round(Number(u.walletBalance) || 0),
      Math.round(Number(u.totalSpentMmk) || 0),
      Math.round(Number(u.points) || 0),
      Math.round(Number(u.spinTickets) || 0),
      `${created.dateKey} ${created.timeLabel}`,
      `${updated.dateKey} ${updated.timeLabel}`,
    ];

    const existingRow = userIdx.get(u.uid);
    if (existingRow) {
      valueUpdates.push({ range: `'${TABS.users}'!A${existingRow}`, values: [rowValues] });
      usersUpdated += 1;
    } else {
      userAppends.push(rowValues);
    }
  }

  // 4. Daily Summary (always includes today MMT)
  ensureDay(nowParts.dateKey);
  const sortedDays = Array.from(dailyAgg.keys()).sort((a, b) => b.localeCompare(a));
  for (const dayKey of sortedDays) {
    const d = dailyAgg.get(dayKey)!;
    const profit = d.costMmk > 0 ? d.salesMmk - d.costMmk : 0;
    const rowValues: Array<string | number> = [
      dayKey,
      d.payCount,
      d.topUpApproved,
      d.orderCount,
      d.salesMmk,
      d.costMmk,
      profit,
      d.newUsers,
      syncedLabel,
    ];
    const existingRow = dailyIdx.get(dayKey);
    if (existingRow) {
      valueUpdates.push({ range: `'${TABS.daily}'!A${existingRow}`, values: [rowValues] });
    } else {
      dailyAppends.push(rowValues);
    }
  }

  // Execute batch updates for existing rows
  if (valueUpdates.length > 0) {
    const chunkSize = 150;
    for (let i = 0; i < valueUpdates.length; i += chunkSize) {
      await sheetsFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({
            valueInputOption: 'RAW',
            data: valueUpdates.slice(i, i + chunkSize),
          }),
        }
      );
    }
  }

  // Append new rows per tab
  const appendGroups: Array<{ tab: string; rows: Array<Array<string | number>> }> = [
    { tab: TABS.daily, rows: dailyAppends },
    { tab: TABS.payments, rows: paymentAppends },
    { tab: TABS.orders, rows: orderAppends },
    { tab: TABS.users, rows: userAppends },
  ];

  for (const group of appendGroups) {
    if (group.rows.length === 0) continue;
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${group.tab}'!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ values: group.rows }),
      }
    );
  }

  return {
    spreadsheetId,
    spreadsheetTitle,
    dailyRows: sortedDays.length,
    paymentOrdersAdded: paymentAppends.length,
    paymentOrdersUpdated,
    gameOrdersAdded: orderAppends.length,
    gameOrdersUpdated,
    usersAdded: userAppends.length,
    usersUpdated,
    syncedAt: syncedAtIso,
    syncedDateKey: nowParts.dateKey,
  };
}
