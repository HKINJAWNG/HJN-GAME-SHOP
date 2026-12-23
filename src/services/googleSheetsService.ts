import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { GameProduct, OrderRecord, UserAccount, WalletTransaction } from '../types/shop';
import {
  buildCatalogCostLookup,
  buildDailyAndGameSummaries,
  type DailyRecordSnapshot,
  getMmtDateParts,
  resolveOrderFinancials,
} from '../utils/dailyRecords';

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
  gameProfitRows: number;
  usersAdded: number;
  usersUpdated: number;
  syncedAt: string;
  syncedDateKey: string;
  syncedLabelMmt: string;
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

function mapSheetSyncConfig(d: Record<string, unknown>): SheetSyncConfig {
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
}

export async function loadSheetSyncConfig(): Promise<SheetSyncConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'sheetSyncConfig', SHEET_CONFIG_DOC_ID));
    if (!snap.exists()) return null;
    return mapSheetSyncConfig(snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export function subscribeSheetSyncConfig(
  onUpdate: (config: SheetSyncConfig | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'sheetSyncConfig', SHEET_CONFIG_DOC_ID),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapSheetSyncConfig(snap.data() as Record<string, unknown>));
    },
    (err) => {
      onError?.(err);
    }
  );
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

// --- Real-Time Persistent Firestore Daily Records (/dailyRecords/{YYYY-MM-DD}) ---

export async function saveDailyRecordsToFirestore(
  records: DailyRecordSnapshot[],
  adminUid?: string
): Promise<number> {
  if (records.length === 0) return 0;
  const safeAdminUid =
    adminUid && /^[a-zA-Z0-9_-]{2,128}$/.test(adminUid) ? adminUid : undefined;

  // Batch writes in chunks of 400 (Firestore limit is 500)
  const chunkSize = 400;
  let written = 0;
  for (let i = 0; i < records.length; i += chunkSize) {
    const chunk = records.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const r of chunk) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.dateKey)) continue;
      const clampCount = (n: number) => Math.max(0, Math.min(1_000_000, Math.round(n || 0)));
      const clampMmk = (n: number) => Math.max(0, Math.min(100_000_000_000, Math.round(n || 0)));
      const clampProfit = (n: number) =>
        Math.max(-100_000_000_000, Math.min(100_000_000_000, Math.round(n || 0)));
      const clampMargin = (n: number) =>
        Math.max(-1000, Math.min(1000, Math.round((Number(n) || 0) * 10) / 10));

      const payload: Record<string, unknown> = {
        dateKey: r.dateKey,
        paymentOrdersCount: clampCount(r.paymentOrdersCount),
        topUpPendingMmk: clampMmk(r.topUpPendingMmk),
        topUpApprovedMmk: clampMmk(r.topUpApprovedMmk),
        topUpRejectedMmk: clampMmk(r.topUpRejectedMmk),
        gameOrdersCount: clampCount(r.gameOrdersCount),
        socialOrdersCount: clampCount(r.socialOrdersCount),
        deliveredOrdersCount: clampCount(r.deliveredOrdersCount),
        processingOrdersCount: clampCount(r.processingOrdersCount),
        cancelledOrdersCount: clampCount(r.cancelledOrdersCount),
        salesRevenueMmk: clampMmk(r.salesRevenueMmk),
        supplierCostMmk: clampMmk(r.supplierCostMmk),
        netProfitMmk: clampProfit(r.netProfitMmk),
        profitMarginPct: clampMargin(r.profitMarginPct),
        newUsersCount: clampCount(r.newUsersCount),
        syncedLabelMmt: String(r.syncedLabelMmt || '').slice(0, 40),
        updatedAt: serverTimestamp(),
      };
      if (safeAdminUid) payload.updatedByUid = safeAdminUid;
      batch.set(doc(db, 'dailyRecords', r.dateKey), payload);
      written += 1;
    }
    await batch.commit();
  }
  return written;
}

export function subscribeDailyRecords(
  onUpdate: (records: DailyRecordSnapshot[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'dailyRecords'), orderBy('dateKey', 'desc'), limit(90)),
    (snap) => {
      const items: DailyRecordSnapshot[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          dateKey: String(d.dateKey || docSnap.id),
          paymentOrdersCount: Number(d.paymentOrdersCount) || 0,
          topUpPendingMmk: Number(d.topUpPendingMmk) || 0,
          topUpApprovedMmk: Number(d.topUpApprovedMmk) || 0,
          topUpRejectedMmk: Number(d.topUpRejectedMmk) || 0,
          gameOrdersCount: Number(d.gameOrdersCount) || 0,
          socialOrdersCount: Number(d.socialOrdersCount) || 0,
          deliveredOrdersCount: Number(d.deliveredOrdersCount) || 0,
          processingOrdersCount: Number(d.processingOrdersCount) || 0,
          cancelledOrdersCount: Number(d.cancelledOrdersCount) || 0,
          salesRevenueMmk: Number(d.salesRevenueMmk) || 0,
          supplierCostMmk: Number(d.supplierCostMmk) || 0,
          netProfitMmk: Number(d.netProfitMmk) || 0,
          profitMarginPct: Number(d.profitMarginPct) || 0,
          newUsersCount: Number(d.newUsersCount) || 0,
          syncedLabelMmt: String(d.syncedLabelMmt || ''),
        };
      });
      onUpdate(items);
    },
    (err) => onError?.(err)
  );
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,128})/);
  if (urlMatch) return urlMatch[1];
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '');
}

export const SHEET_TABS = {
  daily: 'Daily Summary',
  payments: 'Payment Orders',
  orders: 'Game & Social Orders',
  profit: 'Cost & Profit',
  users: 'Users',
} as const;

const HEADERS = {
  daily: [
    'Date (MMT)',
    'Payment Orders',
    'Top-Up Pending (MMK)',
    'Top-Up Approved (MMK)',
    'Top-Up Rejected/Cancel (MMK)',
    'Game Orders',
    'Social Orders',
    'Delivered Orders',
    'Processing Orders',
    'Cancelled Orders',
    'Sales Revenue (MMK)',
    'Supplier Cost (MMK)',
    'Net Profit (MMK)',
    'Profit Margin (%)',
    'New Users',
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
    'Category',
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
    'Margin (%)',
  ],
  profit: [
    'Game ID',
    'Game / Product',
    'Category',
    'Active Orders',
    'Sales Revenue (MMK)',
    'Supplier Cost (MMK)',
    'Net Profit (MMK)',
    'Profit Margin (%)',
    'Last Synced (MMT)',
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
      sheets: Object.values(SHEET_TABS).map((tabTitle) => ({
        properties: { title: tabTitle, gridProperties: { frozenRowCount: 1 } },
      })),
    }),
  });

  const spreadsheetId = createResp.spreadsheetId;
  const sheetIds = (createResp.sheets || []).map((s) => s.properties.sheetId);

  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: `'${SHEET_TABS.daily}'!A1`, values: [HEADERS.daily] },
          { range: `'${SHEET_TABS.payments}'!A1`, values: [HEADERS.payments] },
          { range: `'${SHEET_TABS.orders}'!A1`, values: [HEADERS.orders] },
          { range: `'${SHEET_TABS.profit}'!A1`, values: [HEADERS.profit] },
          { range: `'${SHEET_TABS.users}'!A1`, values: [HEADERS.users] },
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
  const missingTabs = Object.values(SHEET_TABS).filter((name) => !existingTitles.has(name));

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

  // Guarantee header rows exist on all 5 tabs
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: `'${SHEET_TABS.daily}'!A1`, values: [HEADERS.daily] },
          { range: `'${SHEET_TABS.payments}'!A1`, values: [HEADERS.payments] },
          { range: `'${SHEET_TABS.orders}'!A1`, values: [HEADERS.orders] },
          { range: `'${SHEET_TABS.profit}'!A1`, values: [HEADERS.profit] },
          { range: `'${SHEET_TABS.users}'!A1`, values: [HEADERS.users] },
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
      map.set(key, i + 2);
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
  gamesCatalog?: GameProduct[];
}): Promise<SheetSyncResult> {
  const { accessToken, spreadsheetId, transactions, orders, users, gamesCatalog = [] } = params;
  const spreadsheetTitle = await ensureTabsExist(accessToken, spreadsheetId);

  const [dailyIdx, payIdx, ordIdx, profitIdx, userIdx] = await Promise.all([
    readColumnAIndex(accessToken, spreadsheetId, SHEET_TABS.daily),
    readColumnAIndex(accessToken, spreadsheetId, SHEET_TABS.payments),
    readColumnAIndex(accessToken, spreadsheetId, SHEET_TABS.orders),
    readColumnAIndex(accessToken, spreadsheetId, SHEET_TABS.profit),
    readColumnAIndex(accessToken, spreadsheetId, SHEET_TABS.users),
  ]);

  const syncedAtIso = new Date().toISOString();
  const { dailyRecords, gameSummaries, syncedLabelMmt, todayKey } = buildDailyAndGameSummaries({
    transactions,
    orders,
    users,
    gamesCatalog,
    nowIso: syncedAtIso,
  });
  const costLookup = buildCatalogCostLookup(gamesCatalog);

  const valueUpdates: Array<{ range: string; values: Array<Array<string | number>> }> = [];
  const paymentAppends: Array<Array<string | number>> = [];
  const orderAppends: Array<Array<string | number>> = [];
  const profitAppends: Array<Array<string | number>> = [];
  const userAppends: Array<Array<string | number>> = [];
  const dailyAppends: Array<Array<string | number>> = [];

  let paymentOrdersUpdated = 0;
  let gameOrdersUpdated = 0;
  let usersUpdated = 0;

  // 1. Payment Orders
  for (const tx of transactions) {
    const dt = getMmtDateParts(tx.createdAt);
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
      valueUpdates.push({ range: `'${SHEET_TABS.payments}'!A${existingRow}`, values: [rowValues] });
      paymentOrdersUpdated += 1;
    } else {
      paymentAppends.push(rowValues);
    }
  }

  // 2. Game & Social Orders (with accurate resolved Cost, Profit, Margin)
  for (const ord of orders) {
    const dt = getMmtDateParts(ord.createdAt);
    const fin = resolveOrderFinancials(ord, costLookup);
    const rowValues: Array<string | number> = [
      safeCellText(ord.id),
      dt.dateKey,
      dt.timeLabel,
      safeCellText(ord.status),
      safeCellText(ord.userName || 'Gamer'),
      safeCellText(ord.accountId || ''),
      safeCellText(ord.gameTitle),
      fin.isSocial ? 'Social/App' : 'Game',
      safeCellText(ord.packageLabel),
      Math.max(1, Math.round(Number(ord.quantity) || 1)),
      safeCellText(ord.playerId),
      safeCellText(ord.zoneId || ''),
      safeCellText(ord.serverRegion || ''),
      safeCellText(ord.playerName || ''),
      Math.round(Number(ord.originalPriceMmk || fin.paidMmk)),
      Math.round(Number(ord.discountMmk) || 0),
      safeCellText(
        ord.promoCode || ord.voucherCode || (ord.flashSaleId ? `FLASH:${ord.flashSaleId}` : '')
      ),
      fin.paidMmk,
      fin.costMmk,
      fin.profitMmk,
      fin.marginPct,
    ];

    const existingRow = ordIdx.get(ord.id);
    if (existingRow) {
      valueUpdates.push({ range: `'${SHEET_TABS.orders}'!A${existingRow}`, values: [rowValues] });
      gameOrdersUpdated += 1;
    } else {
      orderAppends.push(rowValues);
    }
  }

  // 3. Per-Game Cost & Profit Tab
  for (const g of gameSummaries) {
    const rowValues: Array<string | number> = [
      safeCellText(g.gameId),
      safeCellText(g.gameTitle),
      g.category,
      g.ordersCount,
      g.salesRevenueMmk,
      g.supplierCostMmk,
      g.netProfitMmk,
      g.profitMarginPct,
      syncedLabelMmt,
    ];
    const existingRow = profitIdx.get(g.gameId);
    if (existingRow) {
      valueUpdates.push({ range: `'${SHEET_TABS.profit}'!A${existingRow}`, values: [rowValues] });
    } else {
      profitAppends.push(rowValues);
    }
  }

  // 4. Users Directory
  for (const u of users) {
    const created = getMmtDateParts(u.createdAt);
    const updated = getMmtDateParts(u.updatedAt || u.createdAt);

    const rowValues: Array<string | number> = [
      safeCellText(u.uid),
      safeCellText(u.accountId),
      safeCellText(u.name),
      safeCellText(u.email || ''),
      Math.round(Number(u.walletBalance) || 0),
      Math.round(Number(u.totalSpentMmk) || 0),
      Math.round(Number(u.points) || 0),
      Math.round(Number(u.spinTickets) || 0),
      created.fullLabel,
      updated.fullLabel,
    ];

    const existingRow = userIdx.get(u.uid);
    if (existingRow) {
      valueUpdates.push({ range: `'${SHEET_TABS.users}'!A${existingRow}`, values: [rowValues] });
      usersUpdated += 1;
    } else {
      userAppends.push(rowValues);
    }
  }

  // 5. Daily Summary Tab (always includes today MMT + full financial breakdown)
  for (const d of dailyRecords) {
    const rowValues: Array<string | number> = [
      d.dateKey,
      d.paymentOrdersCount,
      d.topUpPendingMmk,
      d.topUpApprovedMmk,
      d.topUpRejectedMmk,
      d.gameOrdersCount,
      d.socialOrdersCount,
      d.deliveredOrdersCount,
      d.processingOrdersCount,
      d.cancelledOrdersCount,
      d.salesRevenueMmk,
      d.supplierCostMmk,
      d.netProfitMmk,
      d.profitMarginPct,
      d.newUsersCount,
      syncedLabelMmt,
    ];
    const existingRow = dailyIdx.get(d.dateKey);
    if (existingRow) {
      valueUpdates.push({ range: `'${SHEET_TABS.daily}'!A${existingRow}`, values: [rowValues] });
    } else {
      dailyAppends.push(rowValues);
    }
  }

  // Execute chunked batch updates for existing rows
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
    { tab: SHEET_TABS.daily, rows: dailyAppends },
    { tab: SHEET_TABS.payments, rows: paymentAppends },
    { tab: SHEET_TABS.orders, rows: orderAppends },
    { tab: SHEET_TABS.profit, rows: profitAppends },
    { tab: SHEET_TABS.users, rows: userAppends },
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
    dailyRows: dailyRecords.length,
    paymentOrdersAdded: paymentAppends.length,
    paymentOrdersUpdated,
    gameOrdersAdded: orderAppends.length,
    gameOrdersUpdated,
    gameProfitRows: gameSummaries.length,
    usersAdded: userAppends.length,
    usersUpdated,
    syncedAt: syncedAtIso,
    syncedDateKey: todayKey,
    syncedLabelMmt,
  };
}
