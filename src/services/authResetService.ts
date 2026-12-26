import { auth } from '../firebase';

export interface RequestResetCodeResult {
  ok: boolean;
  deliveryChannel: 'smtp' | 'resend' | 'firebase_reset';
  maskedEmail: string;
  expiresInSeconds: number;
  resendAfterSeconds?: number;
}

export interface VerifyResetCodeResult {
  ok: boolean;
  resetToken: string;
}

export interface SignupEmailOtpResult {
  ok: boolean;
  maskedEmail: string;
  expiresInSeconds: number;
  resendAfterSeconds?: number;
}

export interface VerifySignupEmailOtpResult {
  ok: boolean;
  email: string;
  emailVerifiedToken: string;
}

export interface PurchasePinStatusResult {
  hasPin: boolean;
  maskedEmail?: string;
  cooldownRemainingSeconds?: number;
}

export interface PriceVerificationResult {
  verified: boolean;
  gameId: string;
  packageId: string;
  packageLabel: string;
  quantity: number;
  unitPriceMmk: number;
  unitCostMmk?: number;
  originalTotalMmk?: number;
  discountMmk?: number;
  totalCostMmk: number;
  promoCode?: string;
  flashSaleId?: string;
  quoteSignature: string;
  verifiedAt: string;
}

export interface PromoValidationResult {
  valid: boolean;
  code: string;
  discountType: 'fixed_mmk' | 'percent';
  discountValue: number;
  minOrderMmk: number;
  discountMmk: number;
  finalTotalMmk: number;
  promoSignature: string;
}

export interface PlayerLookupApiResult {
  found: boolean;
  playerName?: string;
  regionLabel?: string;
  error?: string;
  source?: string;
  formatOnly?: boolean;
  liveLookupAvailable?: boolean;
  notice?: string;
  isFirstRecharge?: boolean;
  doubleDiamonds?: Array<{ label: string; available: boolean }>;
  weeklyPassAvailable?: boolean;
  weeklyPassLimitNote?: string;
}

export interface CompetitorPriceItem {
  title: string;
  priceMmk: number;
  priceText: string;
  suggestedHjnPrice?: number;
  iconUrl?: string;
}

export type SupplierSource = 'mmk' | 'sogameshop';

export interface CompetitorMmkResult {
  ok: boolean;
  source?: SupplierSource;
  slug: string;
  sourceUrl: string;
  fetchedAt: string;
  cached?: boolean;
  items: CompetitorPriceItem[];
}

export interface SupplierConfigResult {
  ok: boolean;
  soGameShopUrl: string;
  defaultSoGameShopUrl: string;
  updatedAt?: string;
}

export interface MmkSyncGameResult {
  ok: boolean;
  source?: SupplierSource;
  gameId: string;
  slug: string;
  syncedAt: string;
  matchedCount: number;
  serverUpdatesCount?: number;
  syncedServers?: string[];
  totalScraped: number;
  changes: Array<{
    gameId: string;
    gameTitle: string;
    packageLabel: string;
    oldMmkCost: number;
    newMmkCost: number;
    oldHjnPrice: number;
    newHjnPrice: number;
    changedAt: string;
  }>;
  override: ServerCatalogOverridePayload;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function requestSignupEmailOtp(email: string): Promise<SignupEmailOtpResult> {
  const res = await fetch('/api/auth/signup/request-email-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });
  return parseJsonResponse<SignupEmailOtpResult>(res);
}

export async function verifySignupEmailOtp(
  email: string,
  code: string
): Promise<VerifySignupEmailOtpResult> {
  const res = await fetch('/api/auth/signup/verify-email-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim().toLowerCase(), code: code.replace(/\D/g, '') }),
  });
  return parseJsonResponse<VerifySignupEmailOtpResult>(res);
}

export async function recordSignupPasswordHash(params: {
  emailVerifiedToken: string;
  password: string;
}): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return;
  await fetch('/api/auth/signup/record-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  }).catch(() => undefined);
}

export async function requestPasswordResetCode(email: string): Promise<RequestResetCodeResult> {
  const res = await fetch('/api/auth/request-reset-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim() }),
  });
  return parseJsonResponse<RequestResetCodeResult>(res);
}

export async function verifyPasswordResetCode(
  email: string,
  code: string
): Promise<VerifyResetCodeResult> {
  const res = await fetch('/api/auth/verify-reset-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), code: code.trim() }),
  });
  return parseJsonResponse<VerifyResetCodeResult>(res);
}

export async function confirmPasswordReset(params: {
  email: string;
  resetToken: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok: boolean }> {
  const res = await fetch('/api/auth/confirm-password-reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ ok: boolean }>(res);
}

export async function registerPersonalResetCode(code: string): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken || !code.trim()) return;
  await fetch('/api/auth/register-reset-code', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ code: code.trim() }),
  }).catch(() => undefined);
}

export async function verifyPersonalPasswordResetCode(
  email: string,
  code: string
): Promise<VerifyResetCodeResult> {
  const res = await fetch('/api/auth/verify-personal-reset-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), code: code.trim() }),
  });
  return parseJsonResponse<VerifyResetCodeResult>(res);
}

export async function fetchPurchasePinStatus(): Promise<PurchasePinStatusResult> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return { hasPin: false };
  const res = await fetch('/api/pin/status', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!res.ok) return { hasPin: false };
  return parseJsonResponse<PurchasePinStatusResult>(res);
}

export async function requestPurchasePinChangeOtp(): Promise<SignupEmailOtpResult> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Account ဝင်ရောက်ထားရန် လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/pin/request-change-otp', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  return parseJsonResponse<SignupEmailOtpResult>(res);
}

export async function verifyPurchasePinChangeOtp(
  code: string
): Promise<{ ok: boolean; pinChangeToken: string }> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Account ဝင်ရောက်ထားရန် လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/pin/verify-change-otp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ code: code.replace(/\D/g, '') }),
  });
  return parseJsonResponse<{ ok: boolean; pinChangeToken: string }>(res);
}

export async function setPurchasePin(params: {
  pin: string;
  confirmPin: string;
  pinChangeToken?: string;
}): Promise<{ ok: boolean; hasPin: boolean; cooldownRemainingSeconds?: number }> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Purchase PIN သတ်မှတ်ရန် Account ဝင်ရောက်ထားရန် လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/pin/set', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ ok: boolean; hasPin: boolean; cooldownRemainingSeconds?: number }>(res);
}

export async function verifyPurchasePin(
  pin: string
): Promise<{ ok: boolean; pinAuthToken: string }> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Account ဝင်ရောက်ထားရန် လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/pin/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ pin }),
  });
  const data = await res.json().catch(() => ({} as { error?: string; code?: string }));
  if (!res.ok) {
    const err = new Error(data.error || `PIN verification failed (${res.status})`) as Error & {
      code?: string;
    };
    err.code = data.code;
    throw err;
  }
  return data as { ok: boolean; pinAuthToken: string };
}

export async function validatePromoCodeWithServer(params: {
  code: string;
  subtotalMmk: number;
}): Promise<PromoValidationResult> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  const res = await fetch('/api/orders/validate-promo', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  return parseJsonResponse<PromoValidationResult>(res);
}

export async function syncPromoCodeToServer(promo: {
  code: string;
  discountType: 'fixed_mmk' | 'percent';
  discountValue: number;
  minOrderMmk: number;
  maxUses: number;
  usedCount: number;
  expiresAt?: string;
  active: boolean;
}): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return;
  await fetch('/api/admin/promo-codes', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(promo),
  }).catch(() => undefined);
}

export async function syncAllPromoCodesToServer(
  promoCodes: Array<{
    code: string;
    discountType: 'fixed_mmk' | 'percent';
    discountValue: number;
    minOrderMmk: number;
    maxUses: number;
    usedCount: number;
    expiresAt?: string;
    active: boolean;
  }>
): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return;
  await fetch('/api/admin/promo-codes/sync-all', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ promoCodes }),
  }).catch(() => undefined);
}

export async function deletePromoCodeFromServer(code: string): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return;
  await fetch(`/api/admin/promo-codes/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  }).catch(() => undefined);
}

export type TelegramBotKey = 'wallet' | 'game' | 'social' | 'support';

export interface TelegramBotStatusInfo {
  key: TelegramBotKey;
  label: string;
  description: string;
  tokenEnvName: string;
  chatIdEnvName: string;
  configured: boolean;
  botTokenSet: boolean;
  chatIdSet: boolean;
  tokenValid?: boolean;
  username?: string;
  tokenError?: string;
}

export async function sendAdminTelegramAlert(params: {
  kind: 'topup' | 'order' | 'support';
  orderChannel?: 'game' | 'social';
  id: string;
  userName: string;
  accountId?: string;
  status?: string;
  createdAt?: string;
  amountMmk: number;
  titleOrBank: string;
  packageOrRef: string;
  quantity?: number;
  playerId?: string;
  zoneId?: string;
  serverRegion?: string;
  zoneOrServer?: string;
  playerName?: string;
  originalPriceMmk?: number;
  discountMmk?: number;
  costMmk?: number;
  walletBalanceAfter?: number;
  promoCode?: string;
  voucherCode?: string;
  flashSaleId?: string;
  receiptName?: string;
  receiptPreviewUrl?: string;
  contactInfo?: string;
  message?: string;
}): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return;
  await fetch('/api/notifications/admin-alert', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  }).catch(() => undefined);
}

export interface AdminTelegramStatus {
  configured: boolean;
  botTokenSet: boolean;
  chatIdSet: boolean;
  pendingActionsCount?: number;
  bots?: Record<TelegramBotKey, TelegramBotStatusInfo>;
}

export interface PendingTelegramActionItem {
  actionId: string;
  botKey?: TelegramBotKey;
  kind: 'order' | 'topup' | 'support';
  refId: string;
  targetStatus:
    | 'Processing'
    | 'Delivered'
    | 'Cancelled'
    | 'Completed'
    | 'Rejected'
    | 'Checking'
    | 'Resolved';
  requestedBy: string;
  createdAt: string;
}

export async function fetchAdminTelegramStatus(): Promise<AdminTelegramStatus> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return { configured: false, botTokenSet: false, chatIdSet: false };
  try {
    const res = await fetch('/api/admin/telegram/status', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) return { configured: false, botTokenSet: false, chatIdSet: false };
    return await parseJsonResponse<AdminTelegramStatus>(res);
  } catch {
    return { configured: false, botTokenSet: false, chatIdSet: false };
  }
}

export async function fetchPendingTelegramActions(): Promise<PendingTelegramActionItem[]> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return [];
  try {
    const res = await fetch('/api/admin/telegram/pending-actions', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) return [];
    const data = await parseJsonResponse<{ ok?: boolean; actions?: PendingTelegramActionItem[] }>(
      res
    );
    return Array.isArray(data.actions) ? data.actions : [];
  } catch {
    return [];
  }
}

export async function ackPendingTelegramAction(
  actionId: string,
  success: boolean,
  note?: string
): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return;
  await fetch('/api/admin/telegram/pending-actions/ack', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ actionId, success, note }),
  }).catch(() => undefined);
}

export async function setupAdminTelegramWebhook(
  botKey: TelegramBotKey = 'wallet'
): Promise<{ ok: boolean; webhookUrl: string; botKey?: TelegramBotKey }> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/telegram/setup-webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ botKey }),
  });
  return parseJsonResponse<{ ok: boolean; webhookUrl: string; botKey?: TelegramBotKey }>(res);
}

export async function sendAdminTelegramTestAlert(
  botKey: TelegramBotKey = 'game'
): Promise<{ ok: boolean; delivered: boolean; botKey?: TelegramBotKey }> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/telegram/test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ botKey }),
  });
  return parseJsonResponse<{ ok: boolean; delivered: boolean; botKey?: TelegramBotKey }>(res);
}

export async function sendAdminTelegramTestTopUpAlert(
  botKey: TelegramBotKey = 'wallet'
): Promise<{ ok: boolean; delivered: boolean; botKey?: TelegramBotKey }> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/telegram/test-topup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ botKey }),
  });
  return parseJsonResponse<{ ok: boolean; delivered: boolean; botKey?: TelegramBotKey }>(res);
}

export async function sendAdminTelegramTestSupportAlert(): Promise<{
  ok: boolean;
  delivered: boolean;
  botKey?: TelegramBotKey;
}> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/telegram/test-support', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
  });
  return parseJsonResponse<{ ok: boolean; delivered: boolean; botKey?: TelegramBotKey }>(res);
}

export async function fetchServerMmtTime(): Promise<{ nowMs: number; mmtDayKey: string }> {
  try {
    const res = await fetch('/api/server-time');
    if (res.ok) {
      return (await res.json()) as { nowMs: number; mmtDayKey: string };
    }
  } catch {
    // Fallback to client UTC+6:30 calculation
  }
  const nowMs = Date.now();
  const mmt = new Date(nowMs + 390 * 60 * 1000);
  const y = mmt.getUTCFullYear();
  const m = String(mmt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(mmt.getUTCDate()).padStart(2, '0');
  return { nowMs, mmtDayKey: `${y}-${m}-${d}` };
}

export async function syncFlashSaleToServer(sale: {
  id: string;
  gameId: string;
  packageId: string;
  packageLabel: string;
  originalPriceMmk: number;
  salePriceMmk: number;
  totalStock: number;
  claimedCount: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
}): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return;
  await fetch('/api/admin/flash-sales', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(sale),
  }).catch(() => undefined);
}

export async function syncAllFlashSalesToServer(
  flashSales: Array<{
    id: string;
    gameId: string;
    packageId: string;
    packageLabel: string;
    originalPriceMmk: number;
    salePriceMmk: number;
    totalStock: number;
    claimedCount: number;
    startsAt: string;
    endsAt: string;
    active: boolean;
  }>
): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return;
  await fetch('/api/admin/flash-sales/sync-all', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ flashSales }),
  }).catch(() => undefined);
}

export async function deleteFlashSaleFromServer(id: string): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return;
  await fetch(`/api/admin/flash-sales/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  }).catch(() => undefined);
}

export async function checkDuplicateTopUpRefOnServer(params: {
  method: string;
  referenceCode: string;
  action?: 'check' | 'register' | 'release';
}): Promise<{ ok: boolean; refKey?: string; duplicate?: boolean; message?: string }> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  if (!idToken) return { ok: true, duplicate: false };
  const res = await fetch('/api/topups/check-duplicate', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  });
  if (!res.ok) return { ok: true, duplicate: false };
  return (await res.json().catch(() => ({ ok: true, duplicate: false }))) as {
    ok: boolean;
    refKey?: string;
    duplicate?: boolean;
    message?: string;
  };
}

export async function verifyOrderPriceWithServer(params: {
  gameId: string;
  packageId: string;
  packageLabel: string;
  quantity: number;
  clientTotalMmk: number;
  serverRegion?: string;
  promoCode?: string;
  voucherId?: string;
  flashSaleId?: string;
  clientFlashUnitMmk?: number;
}): Promise<PriceVerificationResult> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  const res = await fetch('/api/orders/verify-price', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  return parseJsonResponse<PriceVerificationResult>(res);
}

export async function lookupPlayerProfileFromServer(params: {
  gameId: string;
  playerId: string;
  zoneId?: string;
  serverRegion?: string;
}): Promise<PlayerLookupApiResult> {
  const res = await fetch('/api/player-lookup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<PlayerLookupApiResult>(res);
}

export async function fetchCompetitorMmkPrices(
  slug: string,
  force = false
): Promise<CompetitorMmkResult> {
  return fetchSupplierPrices('mmk', slug, force);
}

export async function fetchSupplierPrices(
  source: SupplierSource,
  slug: string,
  force = false
): Promise<CompetitorMmkResult> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const endpoint =
    source === 'sogameshop'
      ? `/api/admin/supplier/competitor?source=sogameshop&slug=${encodeURIComponent(slug)}${force ? '&force=1' : ''}`
      : `/api/admin/competitor-mmk?slug=${encodeURIComponent(slug)}${force ? '&force=1' : ''}`;
  const res = await fetch(endpoint, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  return parseJsonResponse<CompetitorMmkResult>(res);
}

export async function syncGameWithMmkShop(params: {
  gameId: string;
  slug?: string;
  force?: boolean;
  priceOnly?: boolean;
}): Promise<MmkSyncGameResult> {
  return syncGameWithSupplier({ ...params, source: 'mmk', priceOnly: params.priceOnly !== false });
}

export async function syncGameWithSupplier(params: {
  source: SupplierSource;
  gameId: string;
  slug?: string;
  force?: boolean;
  priceOnly?: boolean;
}): Promise<MmkSyncGameResult> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const endpoint =
    params.source === 'sogameshop'
      ? '/api/admin/supplier/sync-game'
      : '/api/admin/mmk/sync-game';
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ ...params, priceOnly: params.priceOnly !== false }),
  });
  return parseJsonResponse<MmkSyncGameResult>(res);
}

export async function fetchSupplierConfig(): Promise<SupplierConfigResult> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/supplier/config', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  return parseJsonResponse<SupplierConfigResult>(res);
}

export async function saveSupplierConfig(params: {
  soGameShopUrl: string;
}): Promise<SupplierConfigResult> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/supplier/config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<SupplierConfigResult>(res);
}

export async function uploadReceiptToServerStorage(
  dataUrl: string,
  fileName?: string
): Promise<string> {
  let idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Authentication required for receipt upload');
  }
  let res = await fetch('/api/uploads/receipt', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ imageDataUrl: dataUrl, fileName }),
  });
  if (res.status === 401 && auth.currentUser) {
    idToken = await auth.currentUser.getIdToken(true);
    res = await fetch('/api/uploads/receipt', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ imageDataUrl: dataUrl, fileName }),
    });
  }
  const data = await parseJsonResponse<{ url: string }>(res);
  return data.url;
}

export async function fetchPasswordStatus(): Promise<{ hasPassword: boolean; email: string }> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    return { hasPassword: false, email: '' };
  }
  const res = await fetch('/api/auth/password-status', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  return parseJsonResponse<{ hasPassword: boolean; email: string }>(res);
}

export async function changePasswordWithOldPassword(params: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok: boolean; email: string }> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Account ဝင်ရောက်ပြီးမှ Password ပြောင်းလဲနိုင်ပါမည်။');
  }
  const res = await fetch('/api/auth/change-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({} as { error?: string; code?: string }));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      code?: string;
    };
    err.code = data.code;
    throw err;
  }
  return data as { ok: boolean; email: string };
}

export interface ServerCatalogPackage {
  id: string;
  section: string;
  label: string;
  subLabel: string;
  priceMmk: number;
  costMmk?: number;
  serverPrices?: Record<string, number>;
  artType: string;
  iconUrl?: string;
  tag?: string;
}

export interface ServerCatalogOverridePayload {
  gameId: string;
  title: string;
  bannerSubtitle?: string;
  categoryLabel?: string;
  category?: string;
  imageUrl?: string;
  mmkSlug?: string;
  autoSyncMmk?: boolean;
  packages: ServerCatalogPackage[];
  updatedAt?: string;
}

export async function fetchServerCatalogOverrides(): Promise<
  Record<string, ServerCatalogOverridePayload>
> {
  const res = await fetch('/api/catalog/overrides');
  const data = await parseJsonResponse<{
    overrides: Record<string, ServerCatalogOverridePayload>;
  }>(res);
  return data.overrides ?? {};
}

export async function uploadCatalogIconToServer(dataUrl: string): Promise<string> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/uploads/catalog-icon', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ imageDataUrl: dataUrl }),
  });
  const data = await parseJsonResponse<{ url: string }>(res);
  return data.url;
}

export async function saveCatalogOverrideToServer(
  payload: ServerCatalogOverridePayload
): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/catalog-overrides', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function resetCatalogOverrideOnServer(gameId: string): Promise<void> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch(`/api/admin/catalog-overrides/${encodeURIComponent(gameId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

// --- 3-STAGE ADMIN SECURITY GATE (CAPTURED -> ADMIN PASSCODE -> GOOGLE LOGIN) & APK UPLOAD APIs ---

export interface CapturedChallengeResult {
  challengeId: string;
  challengeToken: string;
  targetPct: number;
  tolerancePct: number;
  expiresInSeconds: number;
}

export interface CapturedVerifyResult {
  ok: boolean;
  capturedToken: string;
  message: string;
}

export interface AdminPasscodeResetRequestResult {
  ok: boolean;
  deliveryMode: 'otp';
  maskedEmail: string;
  expiresInSeconds: number;
  notice: string;
}

export async function fetchCapturedChallenge(): Promise<CapturedChallengeResult> {
  const res = await fetch('/api/admin/captured-challenge', {
    method: 'GET',
    credentials: 'include',
  });
  return parseJsonResponse<CapturedChallengeResult>(res);
}

export async function verifyCapturedChallenge(params: {
  challengeToken: string;
  sliderPct: number;
  pointerEventsCount: number;
  website?: string;
}): Promise<CapturedVerifyResult> {
  const res = await fetch('/api/admin/captured-verify', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<CapturedVerifyResult>(res);
}

export async function verifyAdminPasscodeGate(params: {
  capturedToken: string;
  passcode: string;
}): Promise<{ ok: boolean; passcodeGateToken: string; message: string }> {
  const res = await fetch('/api/admin/passcode/verify-gate', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ ok: boolean; passcodeGateToken: string; message: string }>(res);
}

export async function verifyAdminGoogleSession(params: {
  passcodeGateToken: string;
  idToken?: string;
}): Promise<{ ok: boolean; isAdmin: boolean; role?: string; message: string }> {
  const token = params.idToken || (await auth.currentUser?.getIdToken());
  if (!token) {
    throw new Error('Google Account ဝင်ရောက်ရန် လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/verify-google', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      passcodeGateToken: params.passcodeGateToken,
    }),
  });
  return parseJsonResponse<{ ok: boolean; isAdmin: boolean; role?: string; message: string }>(res);
}

export async function syncAdminAllowlistToServer(
  entries: Array<{ email: string; displayName: string; role: string; active: boolean }>
): Promise<{ ok: boolean; count: number }> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Owner Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/team/sync-allowlist', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ entries }),
  });
  return parseJsonResponse<{ ok: boolean; count: number }>(res);
}

export async function verifyAdminPasscode(
  passcode: string,
  idToken?: string
): Promise<{ ok: boolean; message: string }> {
  const token = idToken || (await auth.currentUser?.getIdToken());
  if (!token) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/passcode/verify', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ passcode }),
  });
  return parseJsonResponse<{ ok: boolean; message: string }>(res);
}

export async function requestAdminPasscodeReset(
  idToken?: string
): Promise<AdminPasscodeResetRequestResult> {
  const token = idToken || (await auth.currentUser?.getIdToken());
  if (!token) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/passcode/request-reset', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  return parseJsonResponse<AdminPasscodeResetRequestResult>(res);
}

export async function confirmAdminPasscodeReset(
  params: {
    code: string;
    newPasscode: string;
    confirmPasscode: string;
  },
  idToken?: string
): Promise<{ ok: boolean; message: string }> {
  const token = idToken || (await auth.currentUser?.getIdToken());
  if (!token) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/passcode/confirm-reset', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ ok: boolean; message: string }>(res);
}

export async function changeAdminPasscode(
  params: {
    currentPasscode: string;
    newPasscode: string;
    confirmPasscode: string;
  },
  idToken?: string
): Promise<{ ok: boolean; message: string }> {
  const token = idToken || (await auth.currentUser?.getIdToken());
  if (!token) {
    throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  }
  const res = await fetch('/api/admin/passcode/change', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ ok: boolean; message: string }>(res);
}

export async function verifyAdminIdentityOnServer(
  idToken?: string
): Promise<{ isAdmin: boolean; role?: string; hasActiveSession: boolean }> {
  const token = idToken || (await auth.currentUser?.getIdToken().catch(() => undefined));
  if (!token) {
    return { isAdmin: false, hasActiveSession: false };
  }
  const res = await fetch('/api/admin/verify-identity', {
    method: 'POST',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    return { isAdmin: false, hasActiveSession: false };
  }
  return parseJsonResponse<{ isAdmin: boolean; role?: string; hasActiveSession: boolean }>(res);
}

export async function fetchAdminSessionStatus(
  idToken?: string
): Promise<{ authenticated: boolean; role?: string }> {
  const token = idToken || (await auth.currentUser?.getIdToken().catch(() => undefined));
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch('/api/admin/session-status', {
    method: 'GET',
    credentials: 'include',
    headers,
  });
  if (!res.ok) {
    return { authenticated: false };
  }
  return parseJsonResponse<{ authenticated: boolean }>(res);
}

export async function logoutAdminSession(idToken?: string): Promise<void> {
  const token = idToken || (await auth.currentUser?.getIdToken().catch(() => undefined));
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  await fetch('/api/admin/logout', {
    method: 'POST',
    credentials: 'include',
    headers,
  }).catch(() => undefined);
}

export async function uploadApkToServer(
  file: File,
  versionName?: string,
  onProgress?: (pct: number) => void
): Promise<{ downloadUrl: string; fileName: string; fileSizeBytes: number }> {
  const idToken = await auth.currentUser?.getIdToken();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/uploads/apk', true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', 'application/vnd.android.package-archive');
    if (idToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    }
    if (versionName?.trim()) {
      xhr.setRequestHeader('X-Apk-Version', versionName.trim().slice(0, 24));
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}') as {
          ok?: boolean;
          downloadUrl?: string;
          fileName?: string;
          fileSizeBytes?: number;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && parsed.downloadUrl) {
          onProgress?.(100);
          resolve({
            downloadUrl: parsed.downloadUrl,
            fileName: parsed.fileName || file.name,
            fileSizeBytes: parsed.fileSizeBytes || file.size,
          });
        } else {
          reject(new Error(parsed.error || `APK upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error(`APK upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error during APK upload'));
    };

    xhr.send(file);
  });
}

export interface GameCheckerAdminConfig {
  configured: boolean;
  source: 'env' | 'db' | 'none';
  keyPreview: string | null;
  host: string;
  updatedAt?: string | null;
  testOk?: boolean;
  testStatus?: number | null;
  testMessage?: string | null;
  enabledGamesCount?: number | null;
}

export async function fetchGameCheckerAdminConfig(
  idToken?: string
): Promise<GameCheckerAdminConfig> {
  const token = idToken || (await auth.currentUser?.getIdToken());
  if (!token) throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  const res = await fetch('/api/admin/game-checker-config', {
    method: 'GET',
    credentials: 'include',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonResponse<GameCheckerAdminConfig>(res);
}

export async function saveGameCheckerAdminConfig(
  params: { apiKey: string; host?: string },
  idToken?: string
): Promise<GameCheckerAdminConfig> {
  const token = idToken || (await auth.currentUser?.getIdToken());
  if (!token) throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  const res = await fetch('/api/admin/game-checker-config', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<GameCheckerAdminConfig>(res);
}

export async function clearGameCheckerAdminConfig(
  idToken?: string
): Promise<GameCheckerAdminConfig> {
  const token = idToken || (await auth.currentUser?.getIdToken());
  if (!token) throw new Error('Admin Authentication လိုအပ်ပါသည်။');
  const res = await fetch('/api/admin/game-checker-config', {
    method: 'DELETE',
    credentials: 'include',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonResponse<GameCheckerAdminConfig>(res);
}


