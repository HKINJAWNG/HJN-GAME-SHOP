import type { GameProduct, OrderRecord, WalletTransaction } from '../types/shop';

export interface ResolvedOrderFinancials {
  paidMmk: number;
  costMmk: number;
  profitMmk: number;
  marginPct: number;
  isEstimatedCost: boolean;
  isSocial: boolean;
}

export interface DailyRecordSnapshot {
  dateKey: string; // YYYY-MM-DD (MMT)
  paymentOrdersCount: number;
  topUpPendingMmk: number;
  topUpApprovedMmk: number;
  topUpRejectedMmk: number;
  gameOrdersCount: number;
  socialOrdersCount: number;
  deliveredOrdersCount: number;
  processingOrdersCount: number;
  cancelledOrdersCount: number;
  salesRevenueMmk: number;
  supplierCostMmk: number;
  netProfitMmk: number;
  profitMarginPct: number;
  newUsersCount: number;
  syncedLabelMmt: string;
}

export interface GameProfitSummaryRow {
  gameId: string;
  gameTitle: string;
  category: 'Game' | 'Social/App';
  ordersCount: number;
  salesRevenueMmk: number;
  supplierCostMmk: number;
  netProfitMmk: number;
  profitMarginPct: number;
}

export function getMmtDateParts(iso?: string): { dateKey: string; timeLabel: string; fullLabel: string } {
  const ms = iso ? Date.parse(iso) : Date.now();
  const safeMs = Number.isFinite(ms) ? ms : Date.now();
  const mmt = new Date(safeMs + 390 * 60 * 1000); // UTC+06:30 Myanmar Time
  const y = mmt.getUTCFullYear();
  const m = String(mmt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(mmt.getUTCDate()).padStart(2, '0');
  const rawHour = mmt.getUTCHours();
  const ampm = rawHour >= 12 ? 'PM' : 'AM';
  const hh = String(rawHour % 12 || 12).padStart(2, '0');
  const min = String(mmt.getUTCMinutes()).padStart(2, '0');
  const dateKey = `${y}-${m}-${d}`;
  const timeLabel = `${hh}:${min} ${ampm}`;
  return {
    dateKey,
    timeLabel,
    fullLabel: `${dateKey} ${timeLabel}`,
  };
}

export function buildCatalogCostLookup(gamesCatalog: GameProduct[] = []): Map<string, number> {
  const lookup = new Map<string, number>();
  for (const game of gamesCatalog) {
    for (const pkg of game.packages || []) {
      const unitCost =
        typeof pkg.costMmk === 'number' && Number.isFinite(pkg.costMmk) && pkg.costMmk > 0
          ? Math.round(pkg.costMmk)
          : 0;
      if (unitCost > 0) {
        const keyByLabel = `${game.id}::${pkg.label.trim().toLowerCase()}`;
        lookup.set(keyByLabel, unitCost);
      }
    }
  }
  return lookup;
}

export function resolveOrderFinancials(
  ord: OrderRecord,
  costLookup?: Map<string, number>
): ResolvedOrderFinancials {
  const paidMmk = Math.max(0, Math.round(Number(ord.priceMmk) || 0));
  const qty = Math.max(1, Math.round(Number(ord.quantity) || 1));
  const isSocial =
    ord.gameId.startsWith('social-') ||
    ord.gameTitle.toLowerCase().includes('tiktok') ||
    ord.gameTitle.toLowerCase().includes('telegram') ||
    ord.gameTitle.toLowerCase().includes('facebook') ||
    ord.gameTitle.toLowerCase().includes('youtube') ||
    ord.gameTitle.toLowerCase().includes('instagram') ||
    ord.gameTitle.toLowerCase().includes('capcut') ||
    ord.gameTitle.toLowerCase().includes('canva') ||
    ord.gameTitle.toLowerCase().includes('spotify') ||
    ord.gameTitle.toLowerCase().includes('netflix');

  let costMmk =
    typeof ord.costMmk === 'number' && Number.isFinite(ord.costMmk) && ord.costMmk > 0
      ? Math.round(ord.costMmk)
      : 0;
  let isEstimatedCost = false;

  if (costMmk === 0 && costLookup) {
    const key = `${ord.gameId}::${String(ord.packageLabel || '').trim().toLowerCase()}`;
    const unitCost = costLookup.get(key) ?? 0;
    if (unitCost > 0) {
      costMmk = unitCost * qty;
      isEstimatedCost = true;
    }
  }

  const profitMmk = ord.status === 'Cancelled' ? 0 : costMmk > 0 ? paidMmk - costMmk : 0;
  const marginPct =
    ord.status !== 'Cancelled' && paidMmk > 0 && costMmk > 0
      ? Math.round(((paidMmk - costMmk) / paidMmk) * 1000) / 10
      : 0;

  return {
    paidMmk,
    costMmk: ord.status === 'Cancelled' ? 0 : costMmk,
    profitMmk,
    marginPct,
    isEstimatedCost,
    isSocial,
  };
}

export function buildDailyAndGameSummaries(params: {
  transactions: Array<WalletTransaction & { uid: string }>;
  orders: Array<OrderRecord & { uid: string; accountId?: string; userName?: string }>;
  users: Array<{ uid: string; createdAt?: string; walletBalance?: number; totalSpentMmk?: number }>;
  gamesCatalog?: GameProduct[];
  nowIso?: string;
}): {
  dailyRecords: DailyRecordSnapshot[];
  gameSummaries: GameProfitSummaryRow[];
  syncedLabelMmt: string;
  todayKey: string;
} {
  const { transactions, orders, users, gamesCatalog = [], nowIso } = params;
  const nowParts = getMmtDateParts(nowIso || new Date().toISOString());
  const costLookup = buildCatalogCostLookup(gamesCatalog);

  const dailyMap = new Map<string, DailyRecordSnapshot>();
  const ensureDay = (dateKey: string): DailyRecordSnapshot => {
    let existing = dailyMap.get(dateKey);
    if (!existing) {
      existing = {
        dateKey,
        paymentOrdersCount: 0,
        topUpPendingMmk: 0,
        topUpApprovedMmk: 0,
        topUpRejectedMmk: 0,
        gameOrdersCount: 0,
        socialOrdersCount: 0,
        deliveredOrdersCount: 0,
        processingOrdersCount: 0,
        cancelledOrdersCount: 0,
        salesRevenueMmk: 0,
        supplierCostMmk: 0,
        netProfitMmk: 0,
        profitMarginPct: 0,
        newUsersCount: 0,
        syncedLabelMmt: nowParts.fullLabel,
      };
      dailyMap.set(dateKey, existing);
    }
    return existing;
  };

  // Always include today (MMT) so live dashboards & Sheets always show today's row
  ensureDay(nowParts.dateKey);

  // 1. Wallet Payment Orders
  for (const tx of transactions) {
    const dt = getMmtDateParts(tx.createdAt);
    const day = ensureDay(dt.dateKey);
    const amt = Math.max(0, Math.round(Number(tx.amountMmk) || 0));
    day.paymentOrdersCount += 1;
    if (tx.status === 'Completed') {
      day.topUpApprovedMmk += amt;
    } else if (tx.status === 'Pending' || tx.status === 'Processing') {
      day.topUpPendingMmk += amt;
    } else {
      day.topUpRejectedMmk += amt;
    }
  }

  // 2. Game & Social Orders + Per-Game Cost & Profit
  const gameMap = new Map<string, GameProfitSummaryRow>();
  for (const ord of orders) {
    const dt = getMmtDateParts(ord.createdAt);
    const day = ensureDay(dt.dateKey);
    const fin = resolveOrderFinancials(ord, costLookup);

    if (ord.status === 'Cancelled') {
      day.cancelledOrdersCount += 1;
      continue;
    }

    if (fin.isSocial) {
      day.socialOrdersCount += 1;
    } else {
      day.gameOrdersCount += 1;
    }

    if (ord.status === 'Delivered') {
      day.deliveredOrdersCount += 1;
    } else {
      day.processingOrdersCount += 1;
    }

    day.salesRevenueMmk += fin.paidMmk;
    day.supplierCostMmk += fin.costMmk;
    day.netProfitMmk += fin.profitMmk;

    const gKey = ord.gameId || ord.gameTitle || 'other';
    let gRow = gameMap.get(gKey);
    if (!gRow) {
      gRow = {
        gameId: gKey,
        gameTitle: ord.gameTitle || gKey,
        category: fin.isSocial ? 'Social/App' : 'Game',
        ordersCount: 0,
        salesRevenueMmk: 0,
        supplierCostMmk: 0,
        netProfitMmk: 0,
        profitMarginPct: 0,
      };
      gameMap.set(gKey, gRow);
    }
    gRow.ordersCount += 1;
    gRow.salesRevenueMmk += fin.paidMmk;
    gRow.supplierCostMmk += fin.costMmk;
    gRow.netProfitMmk += fin.profitMmk;
  }

  // 3. New Users
  for (const u of users) {
    const dt = getMmtDateParts(u.createdAt);
    ensureDay(dt.dateKey).newUsersCount += 1;
  }

  // Finalize margin percentages
  const dailyRecords = Array.from(dailyMap.values())
    .map((d) => ({
      ...d,
      profitMarginPct:
        d.salesRevenueMmk > 0 && d.supplierCostMmk > 0
          ? Math.round((d.netProfitMmk / d.salesRevenueMmk) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  const gameSummaries = Array.from(gameMap.values())
    .map((g) => ({
      ...g,
      profitMarginPct:
        g.salesRevenueMmk > 0 && g.supplierCostMmk > 0
          ? Math.round((g.netProfitMmk / g.salesRevenueMmk) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.salesRevenueMmk - a.salesRevenueMmk);

  return {
    dailyRecords,
    gameSummaries,
    syncedLabelMmt: nowParts.fullLabel,
    todayKey: nowParts.dateKey,
  };
}

export function buildDailyRecordContentHash(record: DailyRecordSnapshot): string {
  return [
    record.paymentOrdersCount,
    record.topUpPendingMmk,
    record.topUpApprovedMmk,
    record.topUpRejectedMmk,
    record.gameOrdersCount,
    record.socialOrdersCount,
    record.deliveredOrdersCount,
    record.processingOrdersCount,
    record.cancelledOrdersCount,
    record.salesRevenueMmk,
    record.supplierCostMmk,
    record.netProfitMmk,
    record.profitMarginPct,
    record.newUsersCount,
  ].join('|');
}

export function buildLiveSyncSignature(params: {
  spreadsheetId?: string;
  transactions: Array<WalletTransaction & { uid: string }>;
  orders: Array<OrderRecord & { uid: string; accountId?: string; userName?: string }>;
  users: Array<{ uid: string; walletBalance?: number; totalSpentMmk?: number; points?: number }>;
  gamesCatalog?: GameProduct[];
}): string {
  const { spreadsheetId = '', transactions, orders, users, gamesCatalog = [] } = params;
  const txSig = transactions
    .map((t) => `${t.id}:${t.status}:${Math.round(Number(t.amountMmk) || 0)}:${t.rejectReason || ''}`)
    .join(',');
  const ordSig = orders
    .map(
      (o) =>
        `${o.id}:${o.status}:${Math.round(Number(o.priceMmk) || 0)}:${Math.round(
          Number(o.costMmk) || 0
        )}:${o.playerName || ''}`
    )
    .join(',');
  const userSig = users
    .map(
      (u) =>
        `${u.uid}:${Math.round(Number(u.walletBalance) || 0)}:${Math.round(
          Number(u.totalSpentMmk) || 0
        )}:${Math.round(Number(u.points) || 0)}`
    )
    .join(',');
  const catalogCostSig = gamesCatalog
    .map((g) => `${g.id}:${(g.packages || []).map((p) => p.costMmk ?? 0).join('.')}`)
    .join(',');

  return [spreadsheetId, txSig, ordSig, userSig, catalogCostSig].join('#');
}
