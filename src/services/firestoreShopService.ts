import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytesResumable, uploadString } from 'firebase/storage';
import { deleteUser, type User } from 'firebase/auth';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from '../firebase';
import { sanitizeAndOrganizePackages } from '../utils/catalogOrganizer';
import type { AdminRole } from '../types/adminRbac';
import {
  AndroidApkConfig,
  AppNotificationMessage,
  CatalogGameOverride,
  LUCKY_SPIN_PRIZES,
  LuckySpinFeedItem,
  LuckySpinPrize,
  LuckySpinRecord,
  FlashSaleRecord,
  GameCategory,
  GameProduct,
  VoucherRecord,
  HeroBannerConfig,
  InvitedFriendRecord,
  ItemArtType,
  ItemPackage,
  LeaderboardEntry,
  OrderRecord,
  PaymentProviderConfig,
  PromoCodeRecord,
  SupportChannelConfig,
  SupportChannelIconType,
  SupportTicket,
  UpdateAnnouncement,
  UserAccount,
  WalletTransaction,
} from '../types/shop';
import {
  HERO_BANNERS,
  HERO_IMAGE_PATH,
  PAYMENT_PROVIDERS,
  SECONDARY_HERO_IMAGE_PATH,
  SUPPORT_CHANNELS,
  UPDATE_ANNOUNCEMENTS,
} from '../data/shopData';
import {
  checkDuplicateTopUpRefOnServer,
  deleteFlashSaleFromServer,
  deletePromoCodeFromServer,
  fetchServerMmtTime,
  registerPersonalResetCode,
  resetCatalogOverrideOnServer,
  saveCatalogOverrideToServer,
  sendAdminTelegramAlert,
  syncFlashSaleToServer,
  syncPromoCodeToServer,
  uploadApkToServer,
  uploadCatalogIconToServer,
  uploadReceiptToServerStorage,
  verifyAdminIdentityOnServer,
  verifyOrderPriceWithServer,
} from './authResetService';
import { compressDataUrlForFirestore } from '../utils/imageCompress';
import { MEDIA_ASSET_PREFIX, primeMediaAssetCache } from '../utils/mediaResolver';

const syncedResetCodeUids = new Set<string>();

function generateUniquePasswordResetCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let p1 = '';
  let p2 = '';
  for (let i = 0; i < 4; i++) {
    p1 += alphabet[bytes[i] % alphabet.length];
    p2 += alphabet[bytes[i + 4] % alphabet.length];
  }
  return `HJN-${p1}-${p2}`;
}

function syncResetCodeOnceWithServer(uid: string, code: string): void {
  const clean = code.trim();
  if (!clean || syncedResetCodeUids.has(`${uid}:${clean}`)) return;
  syncedResetCodeUids.add(`${uid}:${clean}`);
  void registerPersonalResetCode(clean);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim().length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function makeCleanId(prefix: string, digits = 6): string {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits) - 1;
  const num = Math.floor(min + Math.random() * (max - min));
  return `${prefix}-${num}`;
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (snap.exists()) return true;
  } catch {
    // Check server identity fallback below
  }
  try {
    const token = await user.getIdToken();
    const res = await verifyAdminIdentityOnServer(token);
    return res.isAdmin;
  } catch {
    return false;
  }
}

export async function fetchUserProfileFromFirestore(uid: string): Promise<{
  account: UserAccount;
  walletBalance: number;
} | null> {
  const publicPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  let publicSnap;
  try {
    publicSnap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, publicPath);
  }

  if (!publicSnap.exists()) return null;

  let email = '';
  let phoneOrHandle = '-';
  let passwordResetCode = '';
  try {
    const privateRef = doc(db, 'users', uid, 'private', 'info');
    const privateSnap = await getDoc(privateRef);
    if (privateSnap.exists()) {
      const pData = privateSnap.data();
      email = typeof pData.email === 'string' ? pData.email : '';
      phoneOrHandle = typeof pData.phoneOrHandle === 'string' ? pData.phoneOrHandle : '-';
      passwordResetCode =
        typeof pData.passwordResetCode === 'string' ? pData.passwordResetCode.trim() : '';
      if (
        !passwordResetCode &&
        auth.currentUser?.uid === uid &&
        auth.currentUser?.emailVerified
      ) {
        passwordResetCode = generateUniquePasswordResetCode();
        await setDoc(
          privateRef,
          { passwordResetCode, updatedAt: serverTimestamp() },
          { merge: true }
        ).catch(() => undefined);
      }
      if (passwordResetCode) {
        syncResetCodeOnceWithServer(uid, passwordResetCode);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }

  const data = publicSnap.data();
  return {
    account: {
      accountId: String(data.accountId || uid.slice(0, 8)),
      name: String(data.name || 'Gamer'),
      phoneOrHandle,
      email,
      points: typeof data.points === 'number' ? data.points : 0,
      totalSpentMmk: typeof data.totalSpentMmk === 'number' ? data.totalSpentMmk : 0,
      checkInStreak: typeof data.checkInStreak === 'number' ? data.checkInStreak : 0,
      lastCheckInDayKey: typeof data.lastCheckInDayKey === 'string' ? data.lastCheckInDayKey : undefined,
      spinTickets: typeof data.spinTickets === 'number' ? Math.max(0, Math.floor(data.spinTickets)) : 0,
      lastLuckySpinDayKey: typeof data.lastLuckySpinDayKey === 'string' ? data.lastLuckySpinDayKey : undefined,
      ...(passwordResetCode ? { passwordResetCode } : {}),
      createdAt: toIsoString(data.createdAt),
    },
    walletBalance: typeof data.walletBalance === 'number' ? data.walletBalance : 0,
  };
}

export async function registerOrUpdateUserProfileInFirestore(
  user: User,
  name: string,
  phoneOrHandle: string
): Promise<{ account: UserAccount; walletBalance: number }> {
  const cleanName = name.trim().slice(0, 80);
  const cleanPhone = phoneOrHandle.trim().slice(0, 80);
  const cleanEmail = (user.email || 'user@hjn.shop').trim().slice(0, 120);

  const publicRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  // Ensure the newly minted Auth ID token (e.g. sign_in_provider: "password") is attached
  await user.getIdToken(true).catch(() => undefined);

  let existingSnap;
  try {
    existingSnap = await getDoc(publicRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }

  const batch = writeBatch(db);
  if (!existingSnap.exists()) {
    const accountId = String(Math.floor(100000 + Math.random() * 899999));
    const resetCode = generateUniquePasswordResetCode();
    batch.set(publicRef, {
      uid: user.uid,
      accountId,
      name: cleanName,
      walletBalance: 0,
      points: 0,
      totalSpentMmk: 0,
      spinTickets: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(privateRef, {
      uid: user.uid,
      email: cleanEmail,
      phoneOrHandle: cleanPhone,
      passwordResetCode: resetCode,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      syncResetCodeOnceWithServer(user.uid, resetCode);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
    return {
      account: {
        accountId,
        name: cleanName,
        phoneOrHandle: cleanPhone,
        email: cleanEmail,
        points: 0,
        totalSpentMmk: 0,
        spinTickets: 0,
        passwordResetCode: resetCode,
        createdAt: new Date().toISOString(),
      },
      walletBalance: 0,
    };
  }

  const existingData = existingSnap.data();
  let existingResetCode = '';
  try {
    const existingPrivateSnap = await getDoc(privateRef);
    if (existingPrivateSnap.exists()) {
      const rawCode = existingPrivateSnap.data()?.passwordResetCode;
      if (typeof rawCode === 'string' && rawCode.trim().length >= 6) {
        existingResetCode = rawCode.trim();
      }
    }
  } catch {
    // Fallback below
  }
  const finalResetCode = existingResetCode || generateUniquePasswordResetCode();

  batch.update(publicRef, {
    name: cleanName,
    updatedAt: serverTimestamp(),
  });
  batch.set(
    privateRef,
    {
      uid: user.uid,
      email: cleanEmail,
      phoneOrHandle: cleanPhone,
      passwordResetCode: finalResetCode,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  try {
    await batch.commit();
    syncResetCodeOnceWithServer(user.uid, finalResetCode);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
  }

  return {
    account: {
      accountId: String(existingData.accountId || user.uid.slice(0, 8)),
      name: cleanName,
      phoneOrHandle: cleanPhone,
      email: cleanEmail,
      points: typeof existingData.points === 'number' ? existingData.points : 0,
      totalSpentMmk:
        typeof existingData.totalSpentMmk === 'number' ? existingData.totalSpentMmk : 0,
      spinTickets:
        typeof existingData.spinTickets === 'number'
          ? Math.max(0, Math.floor(existingData.spinTickets))
          : 0,
      passwordResetCode: finalResetCode,
      createdAt: toIsoString(existingData.createdAt),
    },
    walletBalance: typeof existingData.walletBalance === 'number' ? existingData.walletBalance : 0,
  };
}

export function subscribePublicAnnouncements(
  onUpdate: (items: UpdateAnnouncement[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'announcements'),
    orderBy('createdAt', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate(UPDATE_ANNOUNCEMENTS);
        return;
      }
      const items: UpdateAnnouncement[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          type: (data.type as UpdateAnnouncement['type']) || 'news',
          typeLabel: String(data.typeLabel || 'Game သတင်း'),
          title: String(data.title || ''),
          body: String(data.body || ''),
          dateLabel: String(data.dateLabel || 'Today'),
        };
      });
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'announcements');
    }
  );
}

export function subscribeUserShopData(
  uid: string,
  callbacks: {
    onUserDoc: (data: {
      accountId: string;
      name: string;
      walletBalance: number;
      points: number;
      totalSpentMmk: number;
      checkInStreak: number;
      lastCheckInDayKey?: string;
      spinTickets: number;
      lastLuckySpinDayKey?: string;
      createdAt: string;
    } | null) => void;
    onPrivateInfo: (
      info: { email: string; phoneOrHandle: string; passwordResetCode?: string } | null
    ) => void;
    onTopUps: (items: WalletTransaction[]) => void;
    onOrders: (items: OrderRecord[]) => void;
    onNotifications: (items: AppNotificationMessage[]) => void;
    onTickets: (items: SupportTicket[]) => void;
  }
): () => void {
  const unsubUser = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        callbacks.onUserDoc(null);
        return;
      }
      const d = snap.data();
      callbacks.onUserDoc({
        accountId: String(d.accountId || uid.slice(0, 8)),
        name: String(d.name || 'Gamer'),
        walletBalance: typeof d.walletBalance === 'number' ? d.walletBalance : 0,
        points: typeof d.points === 'number' ? d.points : 0,
        totalSpentMmk: typeof d.totalSpentMmk === 'number' ? d.totalSpentMmk : 0,
        checkInStreak: typeof d.checkInStreak === 'number' ? d.checkInStreak : 0,
        lastCheckInDayKey: typeof d.lastCheckInDayKey === 'string' ? d.lastCheckInDayKey : undefined,
        spinTickets: typeof d.spinTickets === 'number' ? Math.max(0, Math.floor(d.spinTickets)) : 0,
        lastLuckySpinDayKey: typeof d.lastLuckySpinDayKey === 'string' ? d.lastLuckySpinDayKey : undefined,
        createdAt: toIsoString(d.createdAt),
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
  );

  const privateRef = doc(db, 'users', uid, 'private', 'info');
  const unsubPrivate = onSnapshot(
    privateRef,
    (snap) => {
      if (!snap.exists()) {
        callbacks.onPrivateInfo(null);
        return;
      }
      const d = snap.data();
      let resetCode =
        typeof d.passwordResetCode === 'string' ? d.passwordResetCode.trim() : '';
      if (!resetCode && auth.currentUser?.uid === uid && auth.currentUser?.emailVerified) {
        resetCode = generateUniquePasswordResetCode();
        void setDoc(
          privateRef,
          { passwordResetCode: resetCode, updatedAt: serverTimestamp() },
          { merge: true }
        ).catch(() => undefined);
      }
      if (resetCode) {
        syncResetCodeOnceWithServer(uid, resetCode);
      }
      callbacks.onPrivateInfo({
        email: String(d.email || ''),
        phoneOrHandle: String(d.phoneOrHandle || '-'),
        ...(resetCode ? { passwordResetCode: resetCode } : {}),
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}/private/info`)
  );

  const topUpsQ = query(collection(db, 'topups'), where('uid', '==', uid), limit(50));
  const unsubTopUps = onSnapshot(
    topUpsQ,
    (snap) => {
      const items: WalletTransaction[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            accountId: String(data.accountId || ''),
            userName: String(data.userName || ''),
            type: 'topup' as const,
            method: String(data.method || ''),
            amountMmk: Number(data.amountMmk) || 0,
            referenceCode: String(data.referenceCode || ''),
            receiptName: typeof data.receiptName === 'string' ? data.receiptName : undefined,
            receiptPreviewUrl:
              typeof data.receiptPreviewUrl === 'string' ? data.receiptPreviewUrl : undefined,
            status: (data.status as WalletTransaction['status']) || 'Pending',
            originalAmountMmk:
              typeof data.originalAmountMmk === 'number' ? data.originalAmountMmk : undefined,
            rejectReason: typeof data.rejectReason === 'string' ? data.rejectReason : undefined,
            reviewedAt: data.reviewedAt ? toIsoString(data.reviewedAt) : undefined,
            createdAt: toIsoString(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callbacks.onTopUps(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'topups')
  );

  const ordersQ = query(collection(db, 'orders'), where('uid', '==', uid), limit(50));
  const unsubOrders = onSnapshot(
    ordersQ,
    (snap) => {
      const items: OrderRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            gameId: String(data.gameId || ''),
            gameTitle: String(data.gameTitle || ''),
            packageLabel: String(data.packageLabel || ''),
            quantity: Number(data.quantity) || 1,
            priceMmk: Number(data.priceMmk) || 0,
            originalPriceMmk:
              typeof data.originalPriceMmk === 'number' ? data.originalPriceMmk : undefined,
            discountMmk: typeof data.discountMmk === 'number' ? data.discountMmk : undefined,
            promoCode: typeof data.promoCode === 'string' ? data.promoCode : undefined,
            voucherId: typeof data.voucherId === 'string' ? data.voucherId : undefined,
            voucherCode: typeof data.voucherCode === 'string' ? data.voucherCode : undefined,
            flashSaleId: typeof data.flashSaleId === 'string' ? data.flashSaleId : undefined,
            costMmk: typeof data.costMmk === 'number' ? data.costMmk : undefined,
            playerId: String(data.playerId || ''),
            zoneId: typeof data.zoneId === 'string' ? data.zoneId : undefined,
            playerName: typeof data.playerName === 'string' ? data.playerName : undefined,
            serverRegion: typeof data.serverRegion === 'string' ? data.serverRegion : undefined,
            status: (data.status as OrderRecord['status']) || 'Delivered',
            cancelReason: typeof data.cancelReason === 'string' ? data.cancelReason : undefined,
            createdAt: toIsoString(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callbacks.onOrders(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
  );

  const notifsQ = query(collection(db, 'notifications'), where('uid', '==', uid), limit(60));
  const unsubNotifs = onSnapshot(
    notifsQ,
    (snap) => {
      const items: AppNotificationMessage[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            kind:
              (data.kind as AppNotificationMessage['kind']) || 'wallet_pending',
            text: String(data.text || ''),
            metaText: typeof data.metaText === 'string' ? data.metaText : undefined,
            relatedTxId: typeof data.relatedTxId === 'string' ? data.relatedTxId : undefined,
            createdAt: toIsoString(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callbacks.onNotifications(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
  );

  const ticketsQ = query(collection(db, 'tickets'), where('uid', '==', uid), limit(30));
  const unsubTickets = onSnapshot(
    ticketsQ,
    (snap) => {
      const items: SupportTicket[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            uid: typeof data.uid === 'string' ? data.uid : uid,
            orderId: String(data.orderId || ''),
            category: String(data.category || ''),
            contactInfo: String(data.contactInfo || ''),
            message: String(data.message || ''),
            status: (data.status as SupportTicket['status']) || 'Open',
            adminReply: typeof data.adminReply === 'string' ? data.adminReply : undefined,
            repliedByEmail: typeof data.repliedByEmail === 'string' ? data.repliedByEmail : undefined,
            repliedAt: data.repliedAt ? toIsoString(data.repliedAt) : undefined,
            createdAt: toIsoString(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callbacks.onTickets(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'tickets')
  );

  return () => {
    unsubUser();
    unsubPrivate();
    unsubTopUps();
    unsubOrders();
    unsubNotifs();
    unsubTickets();
  };
}

export async function uploadReceiptImageToStorage(
  uid: string,
  dataUrl: string,
  fileName?: string
): Promise<string> {
  if (!dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }

  // 1. Try Firebase Cloud Storage first (3.5s fast timeout in case Storage CORS/bucket is not yet initialized)
  try {
    const cleanFile = (fileName || 'receipt.jpg').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
    const fileRef = storageRef(storage, `receipts/${uid}/${Date.now()}-${cleanFile}`);
    const uploadPromise = uploadString(fileRef, dataUrl, 'data_url').then(() =>
      getDownloadURL(fileRef)
    );
    const timeoutPromise = new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error('Storage timeout')), 3500)
    );
    const downloadUrl = await Promise.race([uploadPromise, timeoutPromise]);
    if (downloadUrl) {
      return downloadUrl;
    }
  } catch {
    // Fall back cleanly to dedicated Express Media Storage endpoint so receipt is never stored as raw Base64
  }

  // 2. Fallback to dedicated server media storage (/api/uploads/receipt)
  return uploadReceiptToServerStorage(dataUrl, fileName);
}

export async function uploadMediaImageToStorage(
  folder: 'catalog-icons' | 'banners' | 'payment-logos',
  entityId: string,
  dataUrl: string,
  fileName?: string
): Promise<{ url: string; provider: 'cloud' | 'server' }> {
  if (!dataUrl.startsWith('data:image/')) {
    return { url: dataUrl, provider: 'cloud' };
  }

  const safeFolder =
    folder === 'banners' || folder === 'payment-logos' ? folder : 'catalog-icons';
  const safeEntityId = entityId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'item';
  const assetId = `${safeFolder === 'banners' ? 'bnr' : safeFolder === 'payment-logos' ? 'pay' : 'ico'}_${safeEntityId}_${Date.now().toString(36)}`.slice(
    0,
    80
  );

  // 1. Primary: Compress & persist in Firestore mediaAssets so EVERY browser/device loads it in real time
  try {
    const compressed = await compressDataUrlForFirestore(dataUrl, 420_000);
    if (compressed.dataUrl.length <= 450_000) {
      await setDoc(doc(db, 'mediaAssets', assetId), {
        id: assetId,
        folder: safeFolder,
        dataUrl: compressed.dataUrl,
        mimeType: compressed.mimeType,
        updatedAt: serverTimestamp(),
      });
      const refUrl = `${MEDIA_ASSET_PREFIX}${assetId}`;
      primeMediaAssetCache(assetId, compressed.dataUrl);
      return { url: refUrl, provider: 'cloud' };
    }
  } catch {
    // Fall back to Firebase Storage / Express server if Firestore write fails
  }

  // 2. Fallback: Firebase Storage
  const cleanFile = (fileName || 'image.webp').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 48);
  try {
    const fileRef = storageRef(storage, `${safeFolder}/${safeEntityId}/${Date.now()}-${cleanFile}`);
    const uploadPromise = uploadString(fileRef, dataUrl, 'data_url').then(() =>
      getDownloadURL(fileRef)
    );
    const timeoutPromise = new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error('Cloud Storage timeout')), 5000)
    );
    const downloadUrl = await Promise.race([uploadPromise, timeoutPromise]);
    if (downloadUrl) {
      return { url: downloadUrl, provider: 'cloud' };
    }
  } catch {
    // Fall back to Express endpoint
  }

  // 3. Final fallback: Express media endpoint
  const serverUrl = await uploadCatalogIconToServer(dataUrl);
  return { url: serverUrl, provider: 'server' };
}

export async function uploadCatalogIconToStorage(
  gameId: string,
  dataUrl: string,
  fileName?: string
): Promise<{ url: string; provider: 'cloud' | 'server' }> {
  return uploadMediaImageToStorage('catalog-icons', gameId, dataUrl, fileName);
}

export function normalizeTopUpRefKey(method: string, referenceCode: string): string {
  const m = method.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 20) || 'PAY';
  const r = referenceCode.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 50);
  if (r.length >= 2) {
    return `${m}_${r}`.slice(0, 80);
  }
  let hash = 2166136261;
  const raw = `${method}:${referenceCode}`;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${m}_${Math.abs(hash).toString(36).toUpperCase()}`.slice(0, 80);
}

export async function submitWalletTopUpToFirestore(params: {
  uid: string;
  account: UserAccount;
  amountMmk: number;
  providerName: string;
  refCode: string;
  receiptName?: string;
  receiptPreviewUrl?: string;
}): Promise<string> {
  const cleanAmount = Math.round(Number(params.amountMmk));
  if (!Number.isFinite(cleanAmount) || cleanAmount < 100 || cleanAmount > 50_000_000) {
    throw new Error('ငွေဖြည့်ပမာဏသည် အနည်းဆုံး ၁၀၀ ကျပ် မှ ၅၀,၀၀၀,၀၀၀ ကျပ် အတွင်း ဖြစ်ရပါမည်။');
  }

  const cleanRef = params.refCode.trim().slice(0, 60);
  if (cleanRef.length < 2) {
    throw new Error('ငွေလွှဲ Reference / Transaction ID ကို မှန်ကန်စွာ ထည့်သွင်းပါ။');
  }

  // Strict single active Pending top-up check per user
  const pendingSnap = await getDocs(
    query(
      collection(db, 'topups'),
      where('uid', '==', params.uid),
      where('status', '==', 'Pending'),
      limit(1)
    )
  ).catch((error) => {
    handleFirestoreError(error, OperationType.LIST, 'topups');
  });

  if (pendingSnap && !pendingSnap.empty) {
    throw new Error(
      'စစ်ဆေးနေဆဲ ငွေဖြည့်အော်ဒါ (၁) ခု ရှိနေပါသေးသည်။ Admin လက်ခံအတည်ပြုပြီးမှသာ နောက်ထပ်အသစ် တင်နိုင်ပါမည်။'
    );
  }

  // Server-side fast duplicate ref check
  const serverDupCheck = await checkDuplicateTopUpRefOnServer({
    method: params.providerName.slice(0, 40),
    referenceCode: cleanRef,
    action: 'check',
  });
  if (serverDupCheck.duplicate) {
    throw new Error(
      serverDupCheck.message ||
        'ဤ Reference / Transaction ID ဖြင့် ငွေဖြည့်တောင်းဆိုမှု ရှိပြီးသား ဖြစ်နေပါသည်။'
    );
  }

  const txId = makeCleanId('TX', 6);
  const notifId = `NTF-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;
  const refKey = normalizeTopUpRefKey(params.providerName, cleanRef);

  let storedReceiptUrl = params.receiptPreviewUrl;
  if (storedReceiptUrl && storedReceiptUrl.startsWith('data:image/')) {
    try {
      storedReceiptUrl = await uploadReceiptImageToStorage(
        params.uid,
        storedReceiptUrl,
        params.receiptName
      );
    } catch {
      // Keep compressed thumbnail fallback only if all storage endpoints fail
    }
  }

  const payload: Record<string, unknown> = {
    id: txId,
    uid: params.uid,
    accountId: params.account.accountId.slice(0, 32),
    userName: params.account.name.slice(0, 80),
    type: 'topup',
    method: params.providerName.slice(0, 40),
    amountMmk: cleanAmount,
    referenceCode: cleanRef,
    status: 'Pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.receiptName) {
    payload.receiptName = params.receiptName.slice(0, 120);
  }
  if (
    storedReceiptUrl &&
    (storedReceiptUrl.startsWith('https://') ||
      storedReceiptUrl.startsWith('/api/receipts/') ||
      (storedReceiptUrl.startsWith('data:image/') && storedReceiptUrl.length <= 345000))
  ) {
    payload.receiptPreviewUrl = storedReceiptUrl;
  }

  try {
    await runTransaction(db, async (transaction) => {
      const refLockDoc = doc(db, 'topup_refs', refKey);
      const refLockSnap = await transaction.get(refLockDoc);
      if (refLockSnap.exists() && refLockSnap.data()?.status === 'Active') {
        throw new Error(
          'ဤ Reference / Transaction ID ကို အသုံးပြုပြီးသား ဖြစ်နေပါသည်။ ထပ်မံတင်၍မရပါ။'
        );
      }

      const refLockPayload = {
        refKey,
        method: params.providerName.slice(0, 40),
        referenceCode: cleanRef,
        txId,
        uid: params.uid,
        status: 'Active',
        createdAt: refLockSnap.exists() && refLockSnap.data()?.createdAt ? refLockSnap.data().createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (refLockSnap.exists()) {
        transaction.update(refLockDoc, {
          status: 'Active',
          txId,
          uid: params.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        transaction.set(refLockDoc, refLockPayload);
      }

      transaction.set(doc(db, 'topups', txId), payload);
      transaction.set(doc(db, 'notifications', notifId), {
        id: notifId,
        uid: params.uid,
        kind: 'wallet_pending',
        text: 'ငွေဖြည့်သွင်းအော်ဒါတင်ခြင်း အောင်မြင်ပါတယ် မနက် ၉ နာရီ မှ ည ၉ နာရီအတွင်းဝယ်ယူပါက ၁၅ မိနစ်အတွင်းအကောင့်ထဲ ရောက်လာမှာ ဖြစ်ပါတယ်',
        metaText: `${params.providerName.slice(0, 40)} · ${cleanAmount.toLocaleString()} Ks · Ref ${cleanRef.slice(0, 40)}`,
        relatedTxId: txId,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Reference / Transaction ID')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `topups/${txId}`);
  }

  void checkDuplicateTopUpRefOnServer({
    method: params.providerName.slice(0, 40),
    referenceCode: cleanRef,
    action: 'register',
  });

  void sendAdminTelegramAlert({
    kind: 'topup',
    id: txId,
    accountId: params.account.accountId,
    userName: params.account.name,
    status: 'Pending',
    createdAt: new Date().toISOString(),
    amountMmk: cleanAmount,
    titleOrBank: params.providerName,
    packageOrRef: cleanRef,
    ...(params.receiptName ? { receiptName: params.receiptName } : {}),
    ...(storedReceiptUrl ? { receiptPreviewUrl: storedReceiptUrl } : {}),
  });

  return txId;
}

export async function createOrderInFirestore(params: {
  uid: string;
  account: UserAccount;
  currentWalletBalance: number;
  currentPoints: number;
  game: GameProduct;
  pkg: ItemPackage;
  quantity: number;
  playerId: string;
  zoneId?: string;
  serverRegion?: string;
  playerName?: string;
  promoCode?: string;
  voucherId?: string;
  voucherCode?: string;
  expectedDiscountMmk?: number;
  flashSaleId?: string;
  expectedFlashSalePriceMmk?: number;
  vipPointsMultiplier?: number;
}): Promise<OrderRecord> {
  const safeQty = Math.max(1, Math.min(20, Math.round(params.quantity)));
  const cleanPromoCode = params.promoCode
    ? params.promoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32)
    : undefined;
  const cleanVoucherId =
    !cleanPromoCode && params.voucherId
      ? params.voucherId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
      : undefined;
  const cleanFlashSaleId = params.flashSaleId
    ? params.flashSaleId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    : undefined;
  const effectiveUnitClient =
    cleanFlashSaleId &&
    typeof params.expectedFlashSalePriceMmk === 'number' &&
    params.expectedFlashSalePriceMmk >= 100
      ? Math.round(params.expectedFlashSalePriceMmk)
      : params.pkg.priceMmk;
  const subtotalClient = effectiveUnitClient * safeQty;
  const clientDiscount = cleanPromoCode
    ? Math.max(0, Math.min(subtotalClient, Math.round(Number(params.expectedDiscountMmk) || 0)))
    : cleanVoucherId
    ? Math.min(subtotalClient, 500)
    : 0;
  const clientTotal = Math.max(0, subtotalClient - clientDiscount);

  // Authoritative Server-Side Price Verification against catalog & selected server
  const priceCheck = await verifyOrderPriceWithServer({
    gameId: params.game.id,
    packageId: params.pkg.id,
    packageLabel: params.pkg.label,
    quantity: safeQty,
    clientTotalMmk: clientTotal,
    serverRegion: params.serverRegion,
    ...(cleanPromoCode ? { promoCode: cleanPromoCode } : {}),
    ...(cleanVoucherId ? { voucherId: cleanVoucherId } : {}),
    ...(cleanFlashSaleId
      ? { flashSaleId: cleanFlashSaleId, clientFlashUnitMmk: effectiveUnitClient }
      : {}),
  });

  const subtotalCost = priceCheck.originalTotalMmk ?? priceCheck.unitPriceMmk * safeQty;
  const verifiedDiscount =
    cleanPromoCode || cleanVoucherId ? Math.max(0, priceCheck.discountMmk ?? clientDiscount) : 0;
  const totalCost = priceCheck.totalCostMmk;
  const totalBuyCost = Math.max(0, Math.round((priceCheck.unitCostMmk ?? 0) * safeQty));
  if (params.currentWalletBalance < totalCost) {
    throw new Error('Wallet လက်ကျန်ငွေ မလုံလောက်ပါ။');
  }

  const multiplier = Math.max(1, Math.min(2, Number(params.vipPointsMultiplier) || 1));
  const basePoints = Math.max(10, Math.min(50_000, Math.round(totalCost / 1000) * 5));
  const earnedPoints = Math.min(100_000, Math.round(basePoints * multiplier));
  const numericOrderId = String(Math.floor(1000000 + Math.random() * 8999999));
  const orderId = `HJN-${numericOrderId}`;
  const notifProcId = `NTF-${Date.now()}-1`;
  const notifDoneId = `NTF-${Date.now()}-2`;

  const userRef = doc(db, 'users', params.uid);
  const orderRef = doc(db, 'orders', orderId);
  const notifProcRef = doc(db, 'notifications', notifProcId);
  const notifDoneRef = doc(db, 'notifications', notifDoneId);
  const promoRef = cleanPromoCode ? doc(db, 'promo_codes', cleanPromoCode) : null;
  const voucherRef = cleanVoucherId ? doc(db, 'vouchers', cleanVoucherId) : null;
  const flashRef = cleanFlashSaleId ? doc(db, 'flash_sales', cleanFlashSaleId) : null;

  let finalAccountId = params.account.accountId.trim().slice(0, 32);
  let finalUserName = params.account.name.trim().slice(0, 80);
  let appliedPromoCode: string | undefined;
  let appliedVoucherId: string | undefined;
  let appliedVoucherCode: string | undefined;
  let appliedFlashSaleId: string | undefined;
  let finalDiscountMmk = 0;
  let finalPaidMmk = totalCost;
  let finalSubtotalMmk = subtotalCost;
  let finalWalletBalanceAfter: number | undefined;

  try {
    await runTransaction(db, async (transaction) => {
      const userSnap = await transaction.get(userRef);
      const promoSnap = promoRef ? await transaction.get(promoRef) : null;
      const voucherSnap = voucherRef ? await transaction.get(voucherRef) : null;
      const flashSnap = flashRef ? await transaction.get(flashRef) : null;

      if (!userSnap.exists()) {
        throw new Error('Account အချက်အလက် မတွေ့ရှိပါ။ Account ပြန်လည် ဝင်ရောက်ပေးပါ။');
      }

      const uData = userSnap.data();
      const liveBal = Math.round(Number(uData?.walletBalance) || 0);
      const livePts = Math.round(Number(uData?.points) || 0);
      const liveSpent =
        typeof uData?.totalSpentMmk === 'number' && Number.isFinite(uData.totalSpentMmk)
          ? Math.max(0, Math.round(uData.totalSpentMmk))
          : 0;

      if (flashRef) {
        if (!flashSnap || !flashSnap.exists()) {
          throw new Error('Flash Deal ရှာမတွေ့တော့ပါ — ပုံမှန်ဈေးဖြင့် ထပ်မံဝယ်ယူကြည့်ပါ။');
        }
        const fData = flashSnap.data();
        const fClaimed = Math.round(Number(fData.claimedCount) || 0);
        const fStock = Math.round(Number(fData.totalStock) || 0);
        const fSaleUnit = Math.round(Number(fData.salePriceMmk) || 0);
        const now = Date.now();
        const startMs = fData.startsAt ? new Date(String(fData.startsAt)).getTime() : 0;
        const endMs = fData.endsAt ? new Date(String(fData.endsAt)).getTime() : 0;

        if (fData.active !== true) {
          throw new Error('ဤ Flash Deal ကို ပိတ်ထားပါပြီ။');
        }
        if (Number.isFinite(startMs) && startMs > now) {
          throw new Error('ဤ Flash Deal စတင်ချိန် မရောက်သေးပါ။');
        }
        if (Number.isFinite(endMs) && endMs <= now) {
          throw new Error('ဤ Flash Deal သက်တမ်းကုန်ဆုံးသွားပါပြီ။');
        }
        if (fClaimed + safeQty > fStock) {
          throw new Error('Flash Deal Stock မလုံလောက်တော့ပါ (ကုန်ဆုံးသွားပါပြီ)။');
        }

        finalSubtotalMmk = fSaleUnit * safeQty;
        finalPaidMmk = finalSubtotalMmk;
        appliedFlashSaleId = flashSnap.id;

        transaction.update(flashRef, {
          claimedCount: fClaimed + safeQty,
          updatedAt: serverTimestamp(),
        });
      }

      if (promoRef) {
        if (!promoSnap || !promoSnap.exists()) {
          throw new Error('Promo Code ရှာမတွေ့ပါ — ဖယ်ရှားပြီး ထပ်မံဝယ်ယူကြည့်ပါ။');
        }
        const pData = promoSnap.data();
        const usedCount = Math.round(Number(pData.usedCount) || 0);
        const maxUses = Math.round(Number(pData.maxUses) || 0);
        const minOrder = Math.round(Number(pData.minOrderMmk) || 0);
        if (pData.active !== true) {
          throw new Error('ဤ Promo Code ကို ယာယီပိတ်ထားပါသည်။');
        }
        if (usedCount >= maxUses) {
          throw new Error('ဤ Promo Code အသုံးပြုခွင့် အရေအတွက် ပြည့်သွားပါပြီ။');
        }
        if (pData.expiresAt) {
          const expMs = new Date(String(pData.expiresAt)).getTime();
          if (Number.isFinite(expMs) && expMs < Date.now()) {
            throw new Error('ဤ Promo Code သက်တမ်းကုန်ဆုံးသွားပါပြီ။');
          }
        }
        if (finalSubtotalMmk < minOrder) {
          throw new Error(`အနည်းဆုံး ${minOrder.toLocaleString()} Ks ဖိုးဝယ်ယူမှသာ Promo Code သုံးနိုင်ပါမည်။`);
        }
        const dType = pData.discountType === 'percent' ? 'percent' : 'fixed_mmk';
        const dVal = Math.round(Number(pData.discountValue) || 0);
        const computedDiscount =
          dType === 'percent'
            ? Math.min(finalSubtotalMmk, Math.floor((finalSubtotalMmk * Math.min(95, Math.max(1, dVal))) / 100))
            : Math.min(finalSubtotalMmk, Math.max(0, dVal));
        finalDiscountMmk = computedDiscount;
        finalPaidMmk = Math.max(0, finalSubtotalMmk - computedDiscount);
        appliedPromoCode = promoSnap.id;

        transaction.update(promoRef, {
          usedCount: usedCount + 1,
          updatedAt: serverTimestamp(),
        });
      } else if (voucherRef) {
        if (!voucherSnap || !voucherSnap.exists()) {
          throw new Error('Voucher ရှာမတွေ့ပါ — ဖယ်ရှားပြီး ထပ်မံဝယ်ယူကြည့်ပါ။');
        }
        const vData = voucherSnap.data();
        if (String(vData.uid || '') !== params.uid) {
          throw new Error('ဤ Voucher သည် သင့်အကောင့်ပိုင် မဟုတ်ပါ။');
        }
        if (vData.status !== 'Active') {
          throw new Error('ဤ Voucher ကို အသုံးပြုပြီးပါပြီ။');
        }
        const vExpMs = vData.expiresAt ? new Date(String(vData.expiresAt)).getTime() : 0;
        if (Number.isFinite(vExpMs) && vExpMs > 0 && vExpMs <= Date.now()) {
          throw new Error('ဤ Voucher သက်တမ်းကုန်ဆုံးသွားပါပြီ။');
        }
        const vMinOrder = Math.round(Number(vData.minOrderMmk) || 0);
        const vDiscount = Math.round(Number(vData.discountMmk) || 0);
        if (finalSubtotalMmk < vMinOrder) {
          throw new Error(`အနည်းဆုံး ${vMinOrder.toLocaleString()} Ks ဖိုးဝယ်ယူမှသာ Voucher သုံးနိုင်ပါမည်။`);
        }
        finalDiscountMmk = Math.min(finalSubtotalMmk, Math.max(0, vDiscount));
        finalPaidMmk = Math.max(0, finalSubtotalMmk - finalDiscountMmk);
        appliedVoucherId = voucherSnap.id;
        appliedVoucherCode = String(vData.code || params.voucherCode || voucherSnap.id).slice(0, 32);

        transaction.update(voucherRef, {
          status: 'Used',
          usedOrderId: orderId,
          updatedAt: serverTimestamp(),
        });
      } else if (!appliedFlashSaleId) {
        finalDiscountMmk = verifiedDiscount;
        finalPaidMmk = totalCost;
      }

      if (liveBal < finalPaidMmk) {
        throw new Error('Wallet လက်ကျန်ငွေ မလုံလောက်ပါ။');
      }

      const rawAccId = String(uData?.accountId || params.account.accountId || '').trim();
      finalAccountId = /^[a-zA-Z0-9_-]{4,32}$/.test(rawAccId)
        ? rawAccId
        : params.uid.slice(0, 12);
      finalUserName = String(uData?.name || params.account.name || 'Gamer').trim().slice(0, 80) || 'Gamer';

      const orderPayload: Record<string, unknown> = {
        id: orderId,
        uid: params.uid,
        accountId: finalAccountId,
        userName: finalUserName,
        gameId: params.game.id.slice(0, 60),
        gameTitle: params.game.title.slice(0, 80),
        packageLabel: priceCheck.packageLabel.slice(0, 80),
        quantity: safeQty,
        priceMmk: finalPaidMmk,
        costMmk: totalBuyCost,
        playerId: params.playerId.trim().slice(0, 60),
        status: 'Delivered',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (appliedPromoCode) {
        orderPayload.promoCode = appliedPromoCode;
        orderPayload.originalPriceMmk = finalSubtotalMmk;
        orderPayload.discountMmk = finalDiscountMmk;
      }
      if (appliedVoucherId) {
        orderPayload.voucherId = appliedVoucherId;
        orderPayload.voucherCode = appliedVoucherCode || appliedVoucherId;
        orderPayload.originalPriceMmk = finalSubtotalMmk;
        orderPayload.discountMmk = finalDiscountMmk;
      }
      if (appliedFlashSaleId) {
        orderPayload.flashSaleId = appliedFlashSaleId;
      }

      if (params.zoneId?.trim()) {
        orderPayload.zoneId = params.zoneId.trim().slice(0, 40);
      }
      if (params.playerName?.trim()) {
        orderPayload.playerName = params.playerName.trim().slice(0, 80);
      }
      if (params.serverRegion?.trim()) {
        orderPayload.serverRegion = params.serverRegion.trim().slice(0, 40);
      }

      const itemLabelWithQty =
        safeQty > 1 ? `${priceCheck.packageLabel} ${safeQty} ကြိမ်` : priceCheck.packageLabel;
      const targetIdText = params.zoneId ? `${params.playerId} (${params.zoneId})` : params.playerId;
      const targetWithName = params.playerName ? `${params.playerName} · ${targetIdText}` : targetIdText;

      finalWalletBalanceAfter = liveBal - finalPaidMmk;
      transaction.update(userRef, {
        walletBalance: finalWalletBalanceAfter,
        points: Math.min(10_000_000, livePts + earnedPoints),
        totalSpentMmk: Math.min(1_000_000_000, liveSpent + finalPaidMmk),
        lastOrderId: orderId,
        updatedAt: serverTimestamp(),
      });
      transaction.set(orderRef, orderPayload);
      transaction.set(notifProcRef, {
        id: notifProcId,
        uid: params.uid,
        kind: 'order_processing',
        text: `Order ${numericOrderId} အားစတင်လုပ်ဆောင်နေပါပြီ`,
        createdAt: serverTimestamp(),
      });
      transaction.set(notifDoneRef, {
        id: notifDoneId,
        uid: params.uid,
        kind: 'order_completed',
        text: `မင်္ဂလာပါ "${finalUserName}" သင်ဝယ်ယူထားသော "${itemLabelWithQty}" အား (${targetWithName}) သို့ ဖြည့်သွင်းပေးပြီးပါပြီ.. ဝယ်ယူအားပေးမှုအတွက်အထူး ကျေးဇူးတင်ရှိပါတယ်..`.slice(
          0,
          500
        ),
        metaText: `Order ID=${numericOrderId} · Type=${params.game.id}`.slice(0, 180),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Wallet လက်ကျန်ငွေ') ||
        error.message.includes('Account အချက်အလက်') ||
        error.message.includes('Promo Code') ||
        error.message.includes('Voucher') ||
        error.message.includes('Flash Deal') ||
        error.message.includes('သက်တမ်းကုန်ဆုံး'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }

  // Non-blocking best-effort sync to leaderboard, referral milestone, & Admin Telegram Alert
  void syncLeaderboardAndReferralOnOrder(params.uid, finalUserName, finalPaidMmk);
  const isSocialOrder = params.game.kind === 'social' || params.game.id.startsWith('social-');
  void sendAdminTelegramAlert({
    kind: 'order',
    orderChannel: isSocialOrder ? 'social' : 'game',
    id: orderId,
    accountId: finalAccountId,
    userName: finalUserName,
    status: 'Delivered',
    createdAt: new Date().toISOString(),
    amountMmk: finalPaidMmk,
    titleOrBank: params.game.title,
    packageOrRef: priceCheck.packageLabel,
    quantity: safeQty,
    playerId: params.playerId.trim(),
    ...(params.zoneId?.trim() ? { zoneId: params.zoneId.trim() } : {}),
    ...(params.serverRegion?.trim() ? { serverRegion: params.serverRegion.trim() } : {}),
    zoneOrServer: [params.zoneId?.trim(), params.serverRegion?.trim()].filter(Boolean).join(' · '),
    ...(params.playerName?.trim() ? { playerName: params.playerName.trim() } : {}),
    ...(appliedPromoCode || appliedVoucherCode
      ? { originalPriceMmk: finalSubtotalMmk, discountMmk: finalDiscountMmk }
      : {}),
    costMmk: totalBuyCost,
    ...(typeof finalWalletBalanceAfter === 'number'
      ? { walletBalanceAfter: finalWalletBalanceAfter }
      : {}),
    ...(appliedPromoCode ? { promoCode: appliedPromoCode } : {}),
    ...(appliedVoucherCode ? { voucherCode: appliedVoucherCode } : {}),
    ...(appliedFlashSaleId ? { flashSaleId: appliedFlashSaleId } : {}),
  });

  return {
    id: orderId,
    gameId: params.game.id,
    gameTitle: params.game.title,
    packageLabel: priceCheck.packageLabel,
    quantity: safeQty,
    priceMmk: finalPaidMmk,
    ...(appliedPromoCode
      ? {
          originalPriceMmk: finalSubtotalMmk,
          discountMmk: finalDiscountMmk,
          promoCode: appliedPromoCode,
        }
      : {}),
    ...(appliedVoucherId
      ? {
          originalPriceMmk: finalSubtotalMmk,
          discountMmk: finalDiscountMmk,
          voucherId: appliedVoucherId,
          voucherCode: appliedVoucherCode,
        }
      : {}),
    ...(appliedFlashSaleId ? { flashSaleId: appliedFlashSaleId } : {}),
    costMmk: totalBuyCost,
    playerId: params.playerId.trim(),
    zoneId: params.zoneId?.trim(),
    playerName: params.playerName?.trim(),
    serverRegion: params.serverRegion?.trim(),
    status: 'Delivered',
    createdAt: new Date().toISOString(),
  };
}

async function syncLeaderboardAndReferralOnOrder(
  uid: string,
  displayName: string,
  orderAmountMmk: number
): Promise<void> {
  try {
    const lbRef = doc(db, 'leaderboard', uid);
    const lbSnap = await getDoc(lbRef);
    const cleanName = displayName.trim().slice(0, 80) || 'Gamer';
    if (!lbSnap.exists()) {
      await setDoc(lbRef, {
        uid,
        displayName: cleanName,
        weeklySpendMmk: orderAmountMmk,
        monthlySpendMmk: orderAmountMmk,
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = lbSnap.data();
      await setDoc(
        lbRef,
        {
          uid,
          displayName: cleanName,
          weeklySpendMmk: (Number(existing.weeklySpendMmk) || 0) + orderAmountMmk,
          monthlySpendMmk: (Number(existing.monthlySpendMmk) || 0) + orderAmountMmk,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    const refQ = query(collection(db, 'referrals'), where('friendUid', '==', uid), limit(5));
    const refSnap = await getDocs(refQ);
    for (const d of refSnap.docs) {
      const data = d.data();
      const nextTotal = (Number(data.totalPurchaseMmk) || 0) + orderAmountMmk;
      const nextStatus: InvitedFriendRecord['status'] =
        nextTotal >= 10000 ? 'Qualified' : 'In Progress';
      const batch = writeBatch(db);
      batch.update(d.ref, {
        totalPurchaseMmk: nextTotal,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch {
    // Non-critical leaderboard/referral update failure must never break a completed purchase
  }
}

export async function submitTicketToFirestore(params: {
  uid: string;
  accountId?: string;
  orderId: string;
  category: string;
  contactInfo: string;
  message: string;
}): Promise<SupportTicket> {
  const ticketId = makeCleanId('SUP', 5);
  const payload: Record<string, unknown> = {
    id: ticketId,
    uid: params.uid,
    orderId: (params.orderId || 'General Inquiry').slice(0, 40),
    category: (params.category || 'Support').slice(0, 80),
    contactInfo: params.contactInfo.slice(0, 100),
    message: params.message.slice(0, 1000),
    status: 'Open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.accountId) {
    payload.accountId = params.accountId.slice(0, 32);
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'tickets', ticketId), payload);
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tickets/${ticketId}`);
  }

  void sendAdminTelegramAlert({
    kind: 'support',
    id: ticketId,
    accountId: params.accountId,
    userName: auth.currentUser?.displayName || 'Customer',
    status: 'Open',
    createdAt: new Date().toISOString(),
    amountMmk: 0,
    titleOrBank: String(payload.category),
    packageOrRef: String(payload.orderId),
    contactInfo: String(payload.contactInfo),
    message: String(payload.message),
  });

  return {
    id: ticketId,
    orderId: String(payload.orderId),
    category: String(payload.category),
    contactInfo: String(payload.contactInfo),
    message: String(payload.message),
    createdAt: new Date().toISOString(),
  };
}

// --- ADMIN FIRESTORE OPERATIONS ---

export interface AdminUserPrivateInfo {
  email: string;
  phoneOrHandle: string;
  passwordResetCode: string;
}

export async function fetchUserPrivateInfoForAdmin(
  uid: string
): Promise<AdminUserPrivateInfo> {
  const privatePath = `users/${uid}/private/info`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (!snap.exists()) {
      return { email: '', phoneOrHandle: '-', passwordResetCode: '' };
    }
    const d = snap.data();
    return {
      email: typeof d.email === 'string' ? d.email : '',
      phoneOrHandle: typeof d.phoneOrHandle === 'string' ? d.phoneOrHandle : '-',
      passwordResetCode:
        typeof d.passwordResetCode === 'string' ? d.passwordResetCode : '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }
}

export async function rotateUserPasswordResetCodeAsAdmin(
  uid: string,
  email?: string
): Promise<string> {
  const newCode = generateUniquePasswordResetCode();
  const privatePath = `users/${uid}/private/info`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
      passwordResetCode: newCode,
      updatedAt: serverTimestamp(),
    });
    if (email && email.includes('@')) {
      const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
      if (idToken) {
        await fetch('/api/admin/register-user-reset-code', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ uid, email: email.trim().toLowerCase(), code: newCode }),
        }).catch(() => undefined);
      }
    }
    return newCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, privatePath);
  }
}

export interface FirestoreAdminDashboard {
  stats: {
    pendingCount: number;
    totalApprovedTopUpMmk: number;
    totalOrdersCount: number;
    totalOrdersRevenueMmk: number;
    totalOrdersCostMmk: number;
    totalNetProfitMmk: number;
    totalUsersCount: number;
    ticketsCount: number;
  };
  transactions: (WalletTransaction & { uid: string })[];
  orders: (OrderRecord & { uid: string; accountId?: string; userName?: string })[];
  users: (UserAccount & { uid: string; walletBalance: number })[];
  tickets: (SupportTicket & { accountId?: string; status?: string })[];
  announcements: UpdateAnnouncement[];
}

function mapAdminTopUpDocs(
  docs: Array<{ id: string; data: () => Record<string, unknown> }>
): (WalletTransaction & { uid: string })[] {
  return docs
    .map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        uid: String(data.uid || ''),
        accountId: String(data.accountId || ''),
        userName: String(data.userName || 'Gamer'),
        type: 'topup' as const,
        method: String(data.method || ''),
        amountMmk: Number(data.amountMmk) || 0,
        originalAmountMmk:
          typeof data.originalAmountMmk === 'number' ? data.originalAmountMmk : undefined,
        referenceCode: String(data.referenceCode || ''),
        receiptName: typeof data.receiptName === 'string' ? data.receiptName : undefined,
        receiptPreviewUrl:
          typeof data.receiptPreviewUrl === 'string' ? data.receiptPreviewUrl : undefined,
        status: (data.status as WalletTransaction['status']) || 'Pending',
        rejectReason: typeof data.rejectReason === 'string' ? data.rejectReason : undefined,
        reviewedAt: data.reviewedAt ? toIsoString(data.reviewedAt) : undefined,
        createdAt: toIsoString(data.createdAt),
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function mapAdminOrderDocs(
  docs: Array<{ id: string; data: () => Record<string, unknown> }>
): (OrderRecord & { uid: string; accountId?: string; userName?: string })[] {
  return docs
    .map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        uid: String(data.uid || ''),
        accountId: String(data.accountId || ''),
        userName: String(data.userName || 'Gamer'),
        gameId: String(data.gameId || ''),
        gameTitle: String(data.gameTitle || ''),
        packageLabel: String(data.packageLabel || ''),
        quantity: Number(data.quantity) || 1,
        priceMmk: Number(data.priceMmk) || 0,
        originalPriceMmk:
          typeof data.originalPriceMmk === 'number' ? data.originalPriceMmk : undefined,
        discountMmk: typeof data.discountMmk === 'number' ? data.discountMmk : undefined,
        promoCode: typeof data.promoCode === 'string' ? data.promoCode : undefined,
        voucherId: typeof data.voucherId === 'string' ? data.voucherId : undefined,
        voucherCode: typeof data.voucherCode === 'string' ? data.voucherCode : undefined,
        costMmk: typeof data.costMmk === 'number' ? data.costMmk : undefined,
        playerId: String(data.playerId || ''),
        zoneId: typeof data.zoneId === 'string' ? data.zoneId : undefined,
        playerName: typeof data.playerName === 'string' ? data.playerName : undefined,
        serverRegion: typeof data.serverRegion === 'string' ? data.serverRegion : undefined,
        status: (data.status as OrderRecord['status']) || 'Delivered',
        cancelReason: typeof data.cancelReason === 'string' ? data.cancelReason : undefined,
        createdAt: toIsoString(data.createdAt),
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function mapAdminUserDocs(
  docs: Array<{ id: string; data: () => Record<string, unknown> }>
): (UserAccount & { uid: string; walletBalance: number })[] {
  return docs
    .map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        accountId: String(data.accountId || d.id.slice(0, 8)),
        name: String(data.name || 'Gamer'),
        phoneOrHandle: 'နှိပ်၍ကြည့်ရန်',
        email: 'နှိပ်၍ကြည့်ရန်',
        walletBalance: Number(data.walletBalance) || 0,
        points: Number(data.points) || 0,
        totalSpentMmk: typeof data.totalSpentMmk === 'number' ? data.totalSpentMmk : 0,
        spinTickets:
          typeof data.spinTickets === 'number' ? Math.max(0, Math.floor(data.spinTickets)) : 0,
        createdAt: toIsoString(data.createdAt),
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function mapAdminTicketDocs(
  docs: Array<{ id: string; data: () => Record<string, unknown> }>
): (SupportTicket & { uid?: string; accountId?: string; status?: 'Open' | 'Replied' | 'Resolved' })[] {
  return docs
    .map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        uid: typeof data.uid === 'string' ? data.uid : undefined,
        accountId: typeof data.accountId === 'string' ? data.accountId : undefined,
        orderId: String(data.orderId || ''),
        category: String(data.category || ''),
        contactInfo: String(data.contactInfo || ''),
        message: String(data.message || ''),
        status: (data.status as 'Open' | 'Replied' | 'Resolved') || 'Open',
        adminReply: typeof data.adminReply === 'string' ? data.adminReply : undefined,
        repliedByEmail: typeof data.repliedByEmail === 'string' ? data.repliedByEmail : undefined,
        repliedAt: data.repliedAt ? toIsoString(data.repliedAt) : undefined,
        createdAt: toIsoString(data.createdAt),
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function mapAdminAnnouncementDocs(
  docs: Array<{ id: string; data: () => Record<string, unknown> }>
): UpdateAnnouncement[] {
  return docs.map((d) => {
    const data = d.data();
    return {
      id: String(data.id || d.id),
      type: (data.type as UpdateAnnouncement['type']) || 'news',
      typeLabel: String(data.typeLabel || 'Game သတင်း'),
      title: String(data.title || ''),
      body: String(data.body || ''),
      dateLabel: String(data.dateLabel || 'Today'),
    };
  });
}

function buildAdminDashboard(params: {
  transactions: (WalletTransaction & { uid: string })[];
  orders: (OrderRecord & { uid: string; accountId?: string; userName?: string })[];
  users: (UserAccount & { uid: string; walletBalance: number })[];
  tickets: (SupportTicket & { accountId?: string; status?: string })[];
  announcements: UpdateAnnouncement[];
}): FirestoreAdminDashboard {
  const { transactions, orders, users, tickets, announcements } = params;
  const pendingCount = transactions.filter((t) => t.status === 'Pending').length;
  const totalApprovedTopUpMmk = transactions
    .filter((t) => t.status === 'Completed')
    .reduce((acc, t) => acc + t.amountMmk, 0);
  const activeOrders = orders.filter((o) => o.status !== 'Cancelled');
  const totalOrdersRevenueMmk = activeOrders.reduce((acc, o) => acc + o.priceMmk, 0);
  const totalOrdersCostMmk = activeOrders.reduce((acc, o) => acc + (o.costMmk ?? 0), 0);
  const totalNetProfitMmk = totalOrdersRevenueMmk - totalOrdersCostMmk;

  return {
    stats: {
      pendingCount,
      totalApprovedTopUpMmk,
      totalOrdersCount: activeOrders.length,
      totalOrdersRevenueMmk,
      totalOrdersCostMmk,
      totalNetProfitMmk,
      totalUsersCount: users.length,
      ticketsCount: tickets.length,
    },
    transactions,
    orders,
    users,
    tickets,
    announcements,
  };
}

export async function fetchAdminDashboardFromFirestore(
  role: AdminRole = 'owner'
): Promise<FirestoreAdminDashboard> {
  const fetchCollectionOrdered = async (
    collectionName: string,
    maxRows: number
  ) => {
    try {
      return await getDocs(
        query(collection(db, collectionName), orderBy('createdAt', 'desc'), limit(maxRows))
      );
    } catch {
      return getDocs(query(collection(db, collectionName), limit(maxRows))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, collectionName)
      );
    }
  };

  const isFullAdmin = role === 'super_admin' || role === 'owner';
  const allowTx = isFullAdmin || role === 'wallet_admin';
  const allowOrders = isFullAdmin || role === 'order_staff';
  const allowUsers = isFullAdmin;
  const allowTickets = isFullAdmin || role === 'wallet_admin' || role === 'order_staff';
  const allowAnnouncements = isFullAdmin || role === 'price_manager';

  const [txSnap, ordSnap, usrSnap, tktSnap, annSnap] = await Promise.all([
    allowTx ? fetchCollectionOrdered('topups', 150) : Promise.resolve(null),
    allowOrders ? fetchCollectionOrdered('orders', 150) : Promise.resolve(null),
    allowUsers ? fetchCollectionOrdered('users', 200) : Promise.resolve(null),
    allowTickets ? fetchCollectionOrdered('tickets', 100) : Promise.resolve(null),
    allowAnnouncements
      ? getDocs(query(collection(db, 'announcements'), limit(40))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'announcements')
        )
      : Promise.resolve(null),
  ]);

  return buildAdminDashboard({
    transactions: txSnap ? mapAdminTopUpDocs(txSnap.docs) : [],
    orders: ordSnap ? mapAdminOrderDocs(ordSnap.docs) : [],
    users: usrSnap ? mapAdminUserDocs(usrSnap.docs) : [],
    tickets: tktSnap ? mapAdminTicketDocs(tktSnap.docs) : [],
    announcements: annSnap ? mapAdminAnnouncementDocs(annSnap.docs) : [],
  });
}

export function subscribeAdminDashboard(
  onUpdate: (dashboard: FirestoreAdminDashboard) => void,
  onError?: (err: unknown) => void,
  role: AdminRole = 'owner'
): Unsubscribe {
  const state: {
    transactions: (WalletTransaction & { uid: string })[];
    orders: (OrderRecord & { uid: string; accountId?: string; userName?: string })[];
    users: (UserAccount & { uid: string; walletBalance: number })[];
    tickets: (SupportTicket & { accountId?: string; status?: string })[];
    announcements: UpdateAnnouncement[];
  } = {
    transactions: [],
    orders: [],
    users: [],
    tickets: [],
    announcements: [],
  };

  const emit = () => onUpdate(buildAdminDashboard(state));
  const unsubs: Unsubscribe[] = [];

  const isFullAdmin = role === 'super_admin' || role === 'owner';
  const allowTx = isFullAdmin || role === 'wallet_admin';
  const allowOrders = isFullAdmin || role === 'order_staff';
  const allowUsers = isFullAdmin;
  const allowTickets = isFullAdmin || role === 'wallet_admin' || role === 'order_staff';
  const allowAnnouncements = isFullAdmin || role === 'price_manager';

  if (allowTx) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'topups'), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => {
          state.transactions = mapAdminTopUpDocs(snap.docs);
          emit();
        },
        (err) => onError?.(err)
      )
    );
  }

  if (allowOrders) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => {
          state.orders = mapAdminOrderDocs(snap.docs);
          emit();
        },
        (err) => onError?.(err)
      )
    );
  }

  if (allowUsers) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => {
          state.users = mapAdminUserDocs(snap.docs);
          emit();
        },
        (err) => onError?.(err)
      )
    );
  }

  if (allowTickets) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'tickets'), orderBy('createdAt', 'desc'), limit(100)),
        (snap) => {
          state.tickets = mapAdminTicketDocs(snap.docs);
          emit();
        },
        (err) => onError?.(err)
      )
    );
  }

  if (allowAnnouncements) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'announcements'), limit(40)),
        (snap) => {
          state.announcements = mapAdminAnnouncementDocs(snap.docs);
          emit();
        },
        (err) => onError?.(err)
      )
    );
  }

  // Emit an initial snapshot immediately so roles with empty subsets still settle loading state
  emit();

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export async function markTopUpProcessingInFirestore(txId: string): Promise<void> {
  try {
    await runTransaction(db, async (transaction) => {
      const txRef = doc(db, 'topups', txId);
      const snap = await transaction.get(txRef);
      if (!snap.exists()) {
        throw new Error('ငွေဖြည့်မှတ်တမ်း မတွေ့ရှိပါ။');
      }
      const curStatus = String(snap.data()?.status || '');
      if (curStatus === 'Completed' || curStatus === 'Cancelled') {
        throw new Error(`ဤငွေဖြည့်မှတ်တမ်းသည် ${curStatus} ဖြစ်နေပြီးသားပါ။`);
      }
      transaction.update(txRef, {
        status: 'Processing',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('မတွေ့ရှိပါ') || error.message.includes('ဖြစ်နေပြီးသားပါ'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `topups/${txId}`);
  }
}

export async function approveTopUpInFirestore(
  tx: WalletTransaction & { uid: string },
  customAmountMmk?: number
): Promise<number> {
  const finalAmount =
    customAmountMmk !== undefined && Number.isFinite(Number(customAmountMmk))
      ? Math.max(100, Math.min(50_000_000, Math.round(Number(customAmountMmk))))
      : tx.amountMmk;

  const notifId = `NTF-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;

  try {
    await runTransaction(db, async (transaction) => {
      const txRef = doc(db, 'topups', tx.id);
      const userRef = doc(db, 'users', tx.uid);
      const txSnap = await transaction.get(txRef);
      if (!txSnap.exists()) {
        throw new Error('ငွေဖြည့်မှတ်တမ်း မတွေ့ရှိပါ။');
      }
      const curStatus = String(txSnap.data()?.status || '');
      if (curStatus === 'Completed') {
        throw new Error('ဤငွေဖြည့်မှတ်တမ်းကို Approve လုပ်ပြီးသား ဖြစ်ပါသည်။');
      }
      if (curStatus !== 'Pending' && curStatus !== 'Processing' && curStatus !== 'Rejected') {
        throw new Error(`ဤငွေဖြည့်မှတ်တမ်းသည် ${curStatus} ဖြစ်နေပါသည်။`);
      }

      const txUpdate: Record<string, unknown> = {
        status: 'Completed',
        amountMmk: finalAmount,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (finalAmount !== tx.amountMmk) {
        txUpdate.originalAmountMmk = tx.amountMmk;
      }

      transaction.update(txRef, txUpdate);
      transaction.update(userRef, {
        walletBalance: increment(finalAmount),
        updatedAt: serverTimestamp(),
      });
      transaction.set(doc(db, 'notifications', notifId), {
        id: notifId,
        uid: tx.uid,
        kind: 'wallet_approved',
        text: `မင်္ဂလာပါ "${tx.userName || 'Gamer'}" သင်ဝယ်ယူထားသော ငွေဖြည့်ပမာဏ "${finalAmount.toLocaleString()} ကျပ်" အား ဖြည့်သွင်းပေးပြီးပါပြီ.`.slice(
          0,
          500
        ),
        metaText: `${tx.method} · Ref ${tx.referenceCode}`.slice(0, 180),
        relatedTxId: tx.id,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('မတွေ့ရှိပါ') ||
        error.message.includes('Approve လုပ်ပြီးသား') ||
        error.message.includes('ဖြစ်နေပါသည်။'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `topups/${tx.id}`);
  }
  return finalAmount;
}

export async function cancelApprovedTopUpInFirestore(
  tx: WalletTransaction & { uid: string },
  reason?: string
): Promise<void> {
  const refTimeMs = new Date(tx.reviewedAt || tx.createdAt).getTime();
  if (Date.now() - refTimeMs > 24 * 60 * 60 * 1000) {
    throw new Error('၂၄ နာရီ ကျော်လွန်သွားပြီဖြစ်၍ ဤငွေဖြည့်အော်ဒါကို ပယ်ဖျက်၍မရပါ။');
  }

  const cleanReason = (reason?.trim() || 'Admin မှ ၂၄ နာရီအတွင်း ပြန်လည်ပယ်ဖျက်လိုက်သည်').slice(0, 200);
  const notifId = `NTF-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;
  const refKey = normalizeTopUpRefKey(tx.method, tx.referenceCode);
  const refLockDoc = doc(db, 'topup_refs', refKey);

  try {
    await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', tx.uid);
      const [userSnap, refLockSnap] = await Promise.all([
        transaction.get(userRef),
        transaction.get(refLockDoc),
      ]);
      const currentBal = userSnap.exists() ? Number(userSnap.data()?.walletBalance) || 0 : 0;
      const nextBal = Math.max(0, currentBal - tx.amountMmk);

      transaction.update(doc(db, 'topups', tx.id), {
        status: 'Cancelled',
        rejectReason: cleanReason,
        updatedAt: serverTimestamp(),
      });

      if (refLockSnap.exists()) {
        transaction.update(refLockDoc, {
          status: 'Released',
          updatedAt: serverTimestamp(),
        });
      }

      if (userSnap.exists()) {
        transaction.update(userRef, {
          walletBalance: nextBal,
          updatedAt: serverTimestamp(),
        });
      }

      transaction.set(doc(db, 'notifications', notifId), {
        id: notifId,
        uid: tx.uid,
        kind: 'wallet_pending',
        text: `မင်္ဂလာပါ "${tx.userName || 'Gamer'}" ငွေဖြည့်မှတ်တမ်း ${tx.id} (${tx.amountMmk.toLocaleString()} Ks) အား "${cleanReason}" ကြောင့် ပြန်လည်ပယ်ဖျက်ထားပါသည်။`.slice(
          0,
          500
        ),
        metaText: `${tx.method} · Ref ${tx.referenceCode}`.slice(0, 180),
        relatedTxId: tx.id,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `topups/${tx.id}`);
  }

  void checkDuplicateTopUpRefOnServer({
    method: tx.method,
    referenceCode: tx.referenceCode,
    action: 'release',
  });
}

export async function rejectTopUpInFirestore(
  tx: WalletTransaction & { uid: string },
  reason: string
): Promise<void> {
  const cleanReason = (reason.trim() || 'ငွေလွှဲပြေစာ အချက်အလက် မကိုက်ညီပါ').slice(0, 200);
  const notifId = `NTF-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;
  const refKey = normalizeTopUpRefKey(tx.method, tx.referenceCode);
  const refLockDoc = doc(db, 'topup_refs', refKey);

  let refLockExists = false;
  try {
    const lockSnap = await getDoc(refLockDoc);
    refLockExists = lockSnap.exists();
  } catch {
    refLockExists = false;
  }

  const batch = writeBatch(db);

  batch.update(doc(db, 'topups', tx.id), {
    status: 'Rejected',
    rejectReason: cleanReason,
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (refLockExists) {
    batch.update(refLockDoc, {
      status: 'Released',
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    uid: tx.uid,
    kind: 'wallet_pending',
    text: `မင်္ဂလာပါ "${tx.userName || 'Gamer'}" သင်တင်ထားသော ${tx.method} (${tx.amountMmk.toLocaleString()} ကျပ်) အား စစ်ဆေးရာတွင် "${cleanReason}" ကြောင့် ငြင်းပယ်ထားပါသည်. Support သို့ ဆက်သွယ်ပေးပါ.`.slice(
      0,
      500
    ),
    metaText: `${tx.method} · Ref ${tx.referenceCode}`.slice(0, 180),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `topups/${tx.id}`);
  }

  void checkDuplicateTopUpRefOnServer({
    method: tx.method,
    referenceCode: tx.referenceCode,
    action: 'release',
  });
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  status: 'Delivered' | 'Processing'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function cancelOrderAndRefundInFirestore(
  order: OrderRecord & { uid: string; userName?: string },
  reason?: string
): Promise<void> {
  if (!order.uid) {
    throw new Error('User UID မတွေ့ရှိပါ');
  }
  const cleanReason = (reason?.trim() || 'Order ထပ်နေခြင်း သို့မဟုတ် ပြဿနာရှိ၍ Admin မှ ပယ်ဖျက်ငွေပြန်အမ်းသည်').slice(0, 200);
  const notifId = `NTF-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;

  try {
    await runTransaction(db, async (transaction) => {
      const orderRef = doc(db, 'orders', order.id);
      const userRef = doc(db, 'users', order.uid);
      const [orderSnap, userSnap] = await Promise.all([
        transaction.get(orderRef),
        transaction.get(userRef),
      ]);

      if (!orderSnap.exists()) {
        throw new Error('Order မှတ်တမ်း မတွေ့ရှိပါ။');
      }
      if (orderSnap.data()?.status === 'Cancelled') {
        throw new Error('ဤ Order ကို Cancel ပြုလုပ်ပြီးသား ဖြစ်ပါသည်။');
      }

      const refundMmk = Math.round(Number(orderSnap.data()?.priceMmk) || order.priceMmk);

      transaction.update(orderRef, {
        status: 'Cancelled',
        cancelReason: cleanReason,
        updatedAt: serverTimestamp(),
      });

      if (userSnap.exists()) {
        const currentBal = Math.round(Number(userSnap.data()?.walletBalance) || 0);
        const nextBal = Math.min(1_000_000_000, currentBal + refundMmk);
        transaction.update(userRef, {
          walletBalance: nextBal,
          updatedAt: serverTimestamp(),
        });
      }

      transaction.set(doc(db, 'notifications', notifId), {
        id: notifId,
        uid: order.uid,
        kind: 'wallet_approved',
        text: `Order ${order.id} (${order.packageLabel}) အား "${cleanReason}" ကြောင့် Cancel ပြုလုပ်ပြီး ${refundMmk.toLocaleString()} Ks ကို Wallet ထဲသို့ ပြန်လည်ထည့်သွင်းပေးပြီးပါပြီ။`.slice(
          0,
          500
        ),
        metaText: `Order ID=${order.id} · Refund=${refundMmk.toLocaleString()} Ks`.slice(0, 180),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Order မှတ်တမ်း') || error.message.includes('Cancel ပြုလုပ်ပြီးသား'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}`);
  }
}

export async function publishAnnouncementInFirestore(
  type: UpdateAnnouncement['type'],
  title: string,
  body: string
): Promise<void> {
  const typeLabels: Record<UpdateAnnouncement['type'], string> = {
    news: 'Game သတင်း',
    price_up: 'ဈေးတက်ခြင်း',
    price_down: 'ဈေးလျှော့ခြင်း',
    promotion: 'Promotion',
  };
  const annId = `UPD-${Date.now()}`;
  const batch = writeBatch(db);
  batch.set(doc(db, 'announcements', annId), {
    id: annId,
    type,
    typeLabel: typeLabels[type],
    title: title.trim().slice(0, 140),
    body: body.trim().slice(0, 600),
    dateLabel: 'Today',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${annId}`);
  }
}

export async function deleteAnnouncementInFirestore(annId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', annId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${annId}`);
  }
}

export async function seedDefaultAnnouncementsInFirestore(): Promise<void> {
  const batch = writeBatch(db);
  for (const item of UPDATE_ANNOUNCEMENTS) {
    const cleanId = item.id.replace(/[^a-zA-Z0-9_-]/g, '-');
    batch.set(doc(db, 'announcements', cleanId), {
      id: cleanId,
      type: item.type,
      typeLabel: item.typeLabel.slice(0, 40),
      title: item.title.slice(0, 140),
      body: item.body.slice(0, 600),
      dateLabel: item.dateLabel.slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'announcements');
  }
}

export async function deleteUserAccountInFirestore(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'private', 'info'));
    batch.delete(doc(db, 'users', uid));
    batch.delete(doc(db, 'leaderboard', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export async function deleteOwnAccountInFirestore(user: User): Promise<void> {
  const uid = user.uid;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'private', 'info'));
    batch.delete(doc(db, 'users', uid));
    batch.delete(doc(db, 'leaderboard', uid));

    const refQ = query(collection(db, 'referrals'), where('friendUid', '==', uid), limit(10));
    const refSnap = await getDocs(refQ);
    for (const r of refSnap.docs) {
      batch.delete(r.ref);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }

  await deleteUser(user);
}

export async function fetchLeaderboardFromFirestore(): Promise<LeaderboardEntry[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'leaderboard'), orderBy('monthlySpendMmk', 'desc'), limit(20))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Gamer'),
        weeklySpendMmk: Number(data.weeklySpendMmk) || 0,
        monthlySpendMmk: Number(data.monthlySpendMmk) || 0,
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

export function deriveUserInviteCode(accountId: string): string {
  const clean = accountId.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 12);
  return `HJN-${clean || 'SHOP'}`;
}

export async function ensureUserInviteCodeInFirestore(
  uid: string,
  accountId: string,
  displayName: string
): Promise<string> {
  const code = deriveUserInviteCode(accountId);
  try {
    const codeRef = doc(db, 'inviteCodes', code);
    const snap = await getDoc(codeRef);
    if (!snap.exists()) {
      await setDoc(codeRef, {
        code,
        uid,
        displayName: displayName.trim().slice(0, 80) || 'Gamer',
        createdAt: serverTimestamp(),
      });
    }
  } catch {
    // Ignore duplicate race or offline write
  }
  return code;
}

export async function linkReferralCodeInFirestore(
  friendUid: string,
  friendName: string,
  rawInviteCode: string
): Promise<boolean> {
  const cleanCode = rawInviteCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 4 || cleanCode.length > 32) return false;

  try {
    const codeSnap = await getDoc(doc(db, 'inviteCodes', cleanCode));
    if (!codeSnap.exists()) return false;
    const codeData = codeSnap.data();
    const referrerUid = String(codeData.uid || '');
    if (!referrerUid || referrerUid === friendUid) return false;

    const existingQ = query(
      collection(db, 'referrals'),
      where('friendUid', '==', friendUid),
      limit(1)
    );
    const existingSnap = await getDocs(existingQ);
    if (!existingSnap.empty) return false;

    const refId = `REF-${friendUid.slice(0, 12)}-${Date.now().toString(36)}`;
    const batch = writeBatch(db);
    batch.set(doc(db, 'referrals', refId), {
      id: refId,
      referrerCode: cleanCode,
      referrerUid,
      friendUid,
      friendName: friendName.trim().slice(0, 80) || 'Gamer',
      status: 'Registered',
      totalPurchaseMmk: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch {
    return false;
  }
}

export async function fetchInvitedFriendsFromFirestore(
  uid: string
): Promise<InvitedFriendRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(100))
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          referrerUid: String(data.referrerUid || uid),
          friendUid: String(data.friendUid || ''),
          friendName: String(data.friendName || 'Gamer'),
          status: (data.status as InvitedFriendRecord['status']) || 'Registered',
          totalPurchaseMmk: Number(data.totalPurchaseMmk) || 0,
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'referrals');
  }
}

export function subscribeCatalogOverrides(
  onUpdate: (overrides: Record<string, CatalogGameOverride>) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'catalogOverrides'),
    (snapshot) => {
      const map: Record<string, CatalogGameOverride> = {};
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const gameId = String(data.gameId || d.id);
        const rawPkgs = Array.isArray(data.packages) ? data.packages : [];
        const packages: ItemPackage[] = rawPkgs.map((p: Record<string, unknown>, idx: number) => {
          const cleanServerPrices: Record<string, number> = {};
          if (p.serverPrices && typeof p.serverPrices === 'object' && !Array.isArray(p.serverPrices)) {
            for (const [k, v] of Object.entries(p.serverPrices as Record<string, unknown>)) {
              const numVal = Math.round(Number(v));
              if (k && Number.isFinite(numVal) && numVal >= 100) {
                cleanServerPrices[k] = numVal;
              }
            }
          }
          return {
            id: String(p.id || `${gameId}-pkg-${idx + 1}`),
            section: String(p.section || 'Packages'),
            label: String(p.label || ''),
            subLabel: String(p.subLabel || ''),
            priceMmk: Number(p.priceMmk) || 0,
            ...(typeof p.costMmk === 'number' && Number.isFinite(p.costMmk)
              ? { costMmk: p.costMmk }
              : {}),
            ...(Object.keys(cleanServerPrices).length > 0
              ? { serverPrices: cleanServerPrices }
              : {}),
            artType: (p.artType as ItemArtType) || 'diamond-small',
            ...(typeof p.iconUrl === 'string' && p.iconUrl ? { iconUrl: p.iconUrl } : {}),
            ...(typeof p.tag === 'string' && p.tag ? { tag: p.tag } : {}),
          };
        });
        map[gameId] = {
          gameId,
          title: String(data.title || ''),
          ...(typeof data.bannerSubtitle === 'string' && data.bannerSubtitle
            ? { bannerSubtitle: data.bannerSubtitle }
            : {}),
          ...(typeof data.categoryLabel === 'string' && data.categoryLabel
            ? { categoryLabel: data.categoryLabel }
            : {}),
          ...(typeof data.category === 'string' && data.category
            ? { category: data.category as Exclude<GameCategory, 'all'> }
            : {}),
          ...(typeof data.imageUrl === 'string' && data.imageUrl
            ? { imageUrl: data.imageUrl }
            : {}),
          ...(typeof data.mmkSlug === 'string' && data.mmkSlug
            ? { mmkSlug: data.mmkSlug }
            : {}),
          ...(typeof data.autoSyncMmk === 'boolean' ? { autoSyncMmk: data.autoSyncMmk } : {}),
          packages: sanitizeAndOrganizePackages(gameId, packages, {
            preserveOrder: true,
            preserveLabels: true,
          }).packages,
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      onUpdate(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'catalogOverrides');
    }
  );
}

export async function saveCatalogOverrideInFirestore(
  override: CatalogGameOverride
): Promise<void> {
  const ref = doc(db, 'catalogOverrides', override.gameId);
  let createdAtVal: unknown = serverTimestamp();
  try {
    const existing = await getDoc(ref);
    if (existing.exists() && existing.data()?.createdAt) {
      createdAtVal = existing.data().createdAt;
    }
  } catch {
    // Default to serverTimestamp
  }

  const sanitizedPkgs = sanitizeAndOrganizePackages(
    override.gameId,
    override.packages.slice(0, 150).map((p, idx) => {
      const cleanServerPrices: Record<string, number> = {};
      if (p.serverPrices && typeof p.serverPrices === 'object') {
        for (const [k, v] of Object.entries(p.serverPrices)) {
          const cleanKey = k.trim().slice(0, 40);
          const numVal = Math.round(Number(v));
          if (cleanKey && Number.isFinite(numVal) && numVal >= 100 && numVal <= 50_000_000) {
            cleanServerPrices[cleanKey] = numVal;
          }
        }
      }
      const costVal = p.costMmk !== undefined ? Math.round(Number(p.costMmk)) : undefined;
      return {
        id: (p.id || `${override.gameId}-pkg-${idx + 1}`).trim().slice(0, 60),
        section: (p.section || 'Packages').trim().slice(0, 50),
        label: p.label.trim().slice(0, 80),
        subLabel: (p.subLabel || '24/7 Self-Service Top-Up').trim().slice(0, 80),
        priceMmk: Math.max(100, Math.min(50_000_000, Math.round(Number(p.priceMmk) || 1000))),
        ...(costVal !== undefined && Number.isFinite(costVal) && costVal >= 0 && costVal <= 50_000_000
          ? { costMmk: costVal }
          : {}),
        ...(Object.keys(cleanServerPrices).length > 0 ? { serverPrices: cleanServerPrices } : {}),
        artType: p.artType || 'diamond-small',
        ...(p.iconUrl?.trim() ? { iconUrl: p.iconUrl.trim().slice(0, 400) } : {}),
        ...(p.tag?.trim() ? { tag: p.tag.trim().slice(0, 24) } : {}),
      };
    }),
    { preserveOrder: true, preserveLabels: true }
  ).packages;

  const payload: Record<string, unknown> = {
    gameId: override.gameId.trim().slice(0, 60),
    title: override.title.trim().slice(0, 80),
    packages: sanitizedPkgs,
    createdAt: createdAtVal,
    updatedAt: serverTimestamp(),
  };
  if (override.bannerSubtitle?.trim()) {
    payload.bannerSubtitle = override.bannerSubtitle.trim().slice(0, 100);
  }
  if (override.categoryLabel?.trim()) {
    payload.categoryLabel = override.categoryLabel.trim().slice(0, 80);
  }
  if (override.category?.trim()) {
    payload.category = override.category.trim().slice(0, 40);
  }
  if (override.imageUrl?.trim()) {
    payload.imageUrl = override.imageUrl.trim().slice(0, 400);
  }
  if (override.mmkSlug?.trim()) {
    payload.mmkSlug = override.mmkSlug.trim().slice(0, 80);
  }
  if (typeof override.autoSyncMmk === 'boolean') {
    payload.autoSyncMmk = override.autoSyncMmk;
  }

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `catalogOverrides/${override.gameId}`);
  }

  await saveCatalogOverrideToServer({
    gameId: override.gameId,
    title: override.title,
    bannerSubtitle: override.bannerSubtitle,
    categoryLabel: override.categoryLabel,
    category: override.category,
    imageUrl: override.imageUrl,
    mmkSlug: override.mmkSlug,
    autoSyncMmk: override.autoSyncMmk,
    packages: sanitizedPkgs,
  });
}

export async function deleteCatalogOverrideInFirestore(gameId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'catalogOverrides', gameId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `catalogOverrides/${gameId}`);
  }
  await resetCatalogOverrideOnServer(gameId).catch(() => undefined);
}

export function mergeGamesCatalog(
  baseGames: GameProduct[],
  overrides: Record<string, CatalogGameOverride>
): GameProduct[] {
  return baseGames.map((game) => {
    const ov = overrides[game.id];
    if (!ov) return game;
    return {
      ...game,
      title: ov.title || game.title,
      bannerSubtitle: ov.bannerSubtitle || (ov.title ? `${ov.title} Top-Up` : game.bannerSubtitle),
      categoryLabel: ov.categoryLabel || game.categoryLabel,
      category: ov.category || game.category,
      kind: ov.kind || game.kind,
      socialGroup: game.socialGroup,
      imageUrl: ov.imageUrl || game.imageUrl,
      mmkSlug: ov.mmkSlug || game.mmkSlug,
      autoSyncMmk: ov.autoSyncMmk !== undefined ? ov.autoSyncMmk : game.autoSyncMmk,
      packages:
        ov.packages && ov.packages.length > 0
          ? sanitizeAndOrganizePackages(game.id, ov.packages, {
              preserveOrder: true,
              preserveLabels: true,
            }).packages
          : game.packages,
    };
  });
}

// --- PAYMENT METHODS MANAGEMENT (Firestore + Fallback) ---

export function getDefaultPaymentProviders(): PaymentProviderConfig[] {
  return PAYMENT_PROVIDERS.map((p, idx) => ({
    id: p.id,
    name: p.name,
    shortCode: p.shortCode,
    logoUrl: p.logoUrl,
    accountName: p.accountName,
    accountNumber: p.accountNumber,
    etaText: p.etaText,
    available: true,
    sortOrder: idx,
  }));
}

export function subscribePaymentMethods(
  onUpdate: (items: PaymentProviderConfig[]) => void
): Unsubscribe {
  const q = query(collection(db, 'paymentMethods'), orderBy('sortOrder', 'asc'), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate(getDefaultPaymentProviders());
        return;
      }
      const items: PaymentProviderConfig[] = snapshot.docs.map((d, idx) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          name: String(data.name || 'Payment'),
          shortCode: String(data.shortCode || 'PAY'),
          logoUrl: String(data.logoUrl || ''),
          accountName: String(data.accountName || ''),
          accountNumber: String(data.accountNumber || ''),
          etaText: String(data.etaText || ''),
          available: data.available !== false,
          sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : idx,
        };
      });
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'paymentMethods');
    }
  );
}

export async function savePaymentMethodInFirestore(
  item: PaymentProviderConfig
): Promise<void> {
  const cleanId = item.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || `pay-${Date.now()}`;
  const ref = doc(db, 'paymentMethods', cleanId);
  let createdAtVal: unknown = serverTimestamp();
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.createdAt) {
      createdAtVal = snap.data().createdAt;
    }
  } catch {
    // Use serverTimestamp
  }

  const payload = {
    id: cleanId,
    name: item.name.trim().slice(0, 40),
    shortCode: (item.shortCode || item.name.slice(0, 4).toUpperCase()).trim().slice(0, 16),
    logoUrl: (item.logoUrl || '').trim().slice(0, 500),
    accountName: item.accountName.trim().slice(0, 80),
    accountNumber: item.accountNumber.trim().slice(0, 40),
    etaText: (item.etaText || 'မနက် ၉ နာရီ မှ ည ၉ နာရီအတွင်း ၁၅ မိနစ်အတွင်း ရောက်ရှိမည်')
      .trim()
      .slice(0, 200),
    available: Boolean(item.available),
    sortOrder: Math.max(0, Math.min(500, Math.round(Number(item.sortOrder) || 0))),
    createdAt: createdAtVal,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `paymentMethods/${cleanId}`);
  }
}

export async function deletePaymentMethodInFirestore(methodId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'paymentMethods', methodId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `paymentMethods/${methodId}`);
  }
}

export async function seedDefaultPaymentMethodsInFirestore(): Promise<void> {
  const batch = writeBatch(db);
  for (const item of getDefaultPaymentProviders()) {
    batch.set(doc(db, 'paymentMethods', item.id), {
      ...item,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'paymentMethods');
  }
}

// --- HERO BANNERS MANAGEMENT (Firestore + Fallback) ---

export function getDefaultHeroBanners(): HeroBannerConfig[] {
  return HERO_BANNERS.map((b, idx) => ({
    id: b.id,
    kicker: b.kicker,
    title: b.title,
    subtitle: b.subtitle,
    ctaLabel: b.ctaLabel,
    imageUrl: idx === 0 ? HERO_IMAGE_PATH : SECONDARY_HERO_IMAGE_PATH,
    targetView:
      b.id === 'fast-wallet' ? 'wallet' : b.id === 'multi-platform' ? 'platforms' : 'games',
    sortOrder: idx,
  }));
}

export function subscribeHeroBanners(
  onUpdate: (items: HeroBannerConfig[]) => void
): Unsubscribe {
  const q = query(collection(db, 'banners'), orderBy('sortOrder', 'asc'), limit(20));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate(getDefaultHeroBanners());
        return;
      }
      const items: HeroBannerConfig[] = snapshot.docs.map((d, idx) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          kicker: String(data.kicker || ''),
          title: String(data.title || ''),
          subtitle: String(data.subtitle || ''),
          ctaLabel: String(data.ctaLabel || 'Top Up'),
          imageUrl: String(data.imageUrl || HERO_IMAGE_PATH),
          targetView: (data.targetView as HeroBannerConfig['targetView']) || 'games',
          sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : idx,
        };
      });
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'banners');
    }
  );
}

export async function saveHeroBannerInFirestore(banner: HeroBannerConfig): Promise<void> {
  const cleanId =
    banner.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || `banner-${Date.now()}`;
  const ref = doc(db, 'banners', cleanId);
  let createdAtVal: unknown = serverTimestamp();
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.createdAt) {
      createdAtVal = snap.data().createdAt;
    }
  } catch {
    // Use serverTimestamp
  }

  const payload: Record<string, unknown> = {
    id: cleanId,
    kicker: banner.kicker.trim().slice(0, 60),
    title: banner.title.trim().slice(0, 140),
    subtitle: banner.subtitle.trim().slice(0, 300),
    ctaLabel: (banner.ctaLabel.trim() || 'Top Up').slice(0, 40),
    imageUrl: banner.imageUrl.trim().slice(0, 500),
    targetView: banner.targetView || 'games',
    sortOrder: Math.max(0, Math.min(500, Math.round(Number(banner.sortOrder) || 0))),
    createdAt: createdAtVal,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `banners/${cleanId}`);
  }
}

export async function deleteHeroBannerInFirestore(bannerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'banners', bannerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `banners/${bannerId}`);
  }
}

export async function seedDefaultHeroBannersInFirestore(): Promise<void> {
  const batch = writeBatch(db);
  for (const item of getDefaultHeroBanners()) {
    batch.set(doc(db, 'banners', item.id), {
      ...item,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'banners');
  }
}

// --- CUSTOMER SUPPORT CONTACTS MANAGEMENT (Firestore + Fallback) ---

function inferSupportIconType(id: string): SupportChannelIconType {
  if (id === 'phone') return 'phone';
  if (id === 'viber') return 'viber';
  if (id === 'telegram-channel' || id === 'channel') return 'channel';
  if (id === 'facebook') return 'facebook';
  if (id === 'messenger') return 'messenger';
  if (id === 'website') return 'website';
  return 'telegram';
}

export function getDefaultSupportChannels(): SupportChannelConfig[] {
  return SUPPORT_CHANNELS.filter((c) => String(c.id) !== 'telegram-bot').map((c, idx) => ({
    id: c.id,
    name: c.name,
    handle: c.handle,
    url: c.url,
    availability: c.availability,
    iconType: inferSupportIconType(c.id),
    actionText: c.actionText || 'Copy',
    visible: true,
    sortOrder: idx,
  }));
}

export function subscribeSupportChannels(
  onUpdate: (items: SupportChannelConfig[]) => void
): Unsubscribe {
  const q = query(collection(db, 'supportChannels'), orderBy('sortOrder', 'asc'), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onUpdate(getDefaultSupportChannels());
        return;
      }
      const items: SupportChannelConfig[] = snapshot.docs
        .map((d, idx) => {
          const data = d.data();
          const id = String(data.id || d.id);
          return {
            id,
            name: String(data.name || ''),
            handle: String(data.handle || ''),
            url: String(data.url || ''),
            availability: String(data.availability || ''),
            iconType: (data.iconType as SupportChannelIconType) || inferSupportIconType(id),
            actionText: String(data.actionText || 'Copy'),
            visible: data.visible !== false,
            sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : idx,
          };
        })
        .filter((item) => item.id !== 'telegram-bot');
      onUpdate(items.length > 0 ? items : getDefaultSupportChannels());
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'supportChannels');
    }
  );
}

export async function saveSupportChannelInFirestore(
  channel: SupportChannelConfig
): Promise<void> {
  const cleanId =
    channel.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || `contact-${Date.now()}`;
  const ref = doc(db, 'supportChannels', cleanId);
  let createdAtVal: unknown = serverTimestamp();
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.createdAt) {
      createdAtVal = snap.data().createdAt;
    }
  } catch {
    // Use serverTimestamp
  }

  const payload = {
    id: cleanId,
    name: channel.name.trim().slice(0, 60),
    handle: channel.handle.trim().slice(0, 200),
    url: (channel.url || '').trim().slice(0, 500),
    availability: (channel.availability || '24/7 Support').trim().slice(0, 140),
    iconType: channel.iconType || 'telegram',
    actionText: (channel.actionText || 'Copy').trim().slice(0, 32),
    visible: Boolean(channel.visible),
    sortOrder: Math.max(0, Math.min(500, Math.round(Number(channel.sortOrder) || 0))),
    createdAt: createdAtVal,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `supportChannels/${cleanId}`);
  }
}

export async function deleteSupportChannelInFirestore(channelId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'supportChannels', channelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `supportChannels/${channelId}`);
  }
}

export async function seedDefaultSupportChannelsInFirestore(): Promise<void> {
  const batch = writeBatch(db);
  for (const item of getDefaultSupportChannels()) {
    batch.set(doc(db, 'supportChannels', item.id), {
      ...item,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'supportChannels');
  }
}

// --- ANDROID APK DIRECT DISTRIBUTION CONFIG (Firestore + Storage/Express) ---

export function getDefaultAndroidApkConfig(): AndroidApkConfig {
  return {
    id: 'android_apk',
    apkUrl: '',
    versionName: '1.0.0',
    releaseNote: 'HJN GAME SHOP Android App (.apk) — Browser မှ တိုက်ရိုက် Download လုပ်၍ Install ပြုလုပ်နိုင်ပါသည်',
    fileName: '',
    fileSizeMb: undefined,
    iosDomain: 'www.hjngameshop.ai.studio',
  };
}

export function subscribeAndroidApkConfig(
  onUpdate: (config: AndroidApkConfig) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'appConfig', 'android_apk'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(getDefaultAndroidApkConfig());
        return;
      }
      const data = snap.data();
      onUpdate({
        id: 'android_apk',
        apkUrl: String(data.apkUrl || ''),
        versionName: String(data.versionName || '1.0.0'),
        releaseNote: String(data.releaseNote || ''),
        fileName: typeof data.fileName === 'string' ? data.fileName : '',
        fileSizeMb: typeof data.fileSizeMb === 'number' ? data.fileSizeMb : undefined,
        iosDomain: String(data.iosDomain || 'www.hjngameshop.ai.studio'),
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        updatedByUid: typeof data.updatedByUid === 'string' ? data.updatedByUid : undefined,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'appConfig/android_apk');
    }
  );
}

export async function saveAndroidApkConfigInFirestore(
  config: AndroidApkConfig,
  updatedByUid?: string
): Promise<void> {
  const ref = doc(db, 'appConfig', 'android_apk');
  let createdAtVal: unknown = serverTimestamp();
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.createdAt) {
      createdAtVal = snap.data().createdAt;
    }
  } catch {
    // Use serverTimestamp
  }

  const payload: Record<string, unknown> = {
    id: 'android_apk',
    apkUrl: (config.apkUrl || '').trim().slice(0, 600),
    versionName: (config.versionName || '1.0.0').trim().slice(0, 32),
    releaseNote: (config.releaseNote || '').trim().slice(0, 300),
    fileName: (config.fileName || 'HJN-GAME-SHOP.apk').trim().slice(0, 120),
    iosDomain: (config.iosDomain || 'www.hjngameshop.ai.studio').trim().slice(0, 120),
    createdAt: createdAtVal,
    updatedAt: serverTimestamp(),
  };

  if (typeof config.fileSizeMb === 'number' && Number.isFinite(config.fileSizeMb)) {
    payload.fileSizeMb = Math.max(0, Math.min(500, Math.round(config.fileSizeMb * 100) / 100));
  }
  if (updatedByUid?.trim()) {
    payload.updatedByUid = updatedByUid.trim().slice(0, 128);
  }

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'appConfig/android_apk');
  }
}

export async function uploadApkFile(
  file: File,
  versionName?: string,
  onProgress?: (pct: number) => void
): Promise<{
  downloadUrl: string;
  fileName: string;
  fileSizeMb: number;
  provider: 'cloud' | 'server';
}> {
  const cleanName = (file.name || 'HJN-GAME-SHOP.apk')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 60);
  const fileSizeMb = Math.max(0.1, Math.round((file.size / (1024 * 1024)) * 100) / 100);

  // 1. Try Firebase Cloud Storage first (fast 8s inactivity guard in case Storage bucket/CORS isn't ready)
  try {
    const fileRef = storageRef(storage, `apks/${Date.now()}-${cleanName}`);
    const cloudUrl = await new Promise<string>((resolve, reject) => {
      const task = uploadBytesResumable(fileRef, file, {
        contentType: 'application/vnd.android.package-archive',
        contentDisposition: 'attachment; filename="HJN-GAME-SHOP.apk"',
      });
      let lastActivity = Date.now();
      const stallWatch = window.setInterval(() => {
        if (Date.now() - lastActivity > 8000) {
          window.clearInterval(stallWatch);
          task.cancel();
          reject(new Error('Cloud Storage timeout'));
        }
      }, 2000);

      task.on(
        'state_changed',
        (snap) => {
          lastActivity = Date.now();
          if (snap.totalBytes > 0 && onProgress) {
            onProgress(Math.min(99, Math.round((snap.bytesTransferred / snap.totalBytes) * 100)));
          }
        },
        (err) => {
          window.clearInterval(stallWatch);
          reject(err);
        },
        () => {
          window.clearInterval(stallWatch);
          getDownloadURL(task.snapshot.ref)
            .then((url) => {
              onProgress?.(100);
              resolve(url);
            })
            .catch(reject);
        }
      );
    });

    if (cloudUrl) {
      return {
        downloadUrl: cloudUrl,
        fileName: cleanName,
        fileSizeMb,
        provider: 'cloud',
      };
    }
  } catch {
    // Fall back seamlessly to Express /api/uploads/apk endpoint
  }

  // 2. Express Server APK Delivery Route (/api/uploads/apk -> /api/apk/download/:fileName)
  onProgress?.(0);
  const res = await uploadApkToServer(file, versionName, onProgress);
  return {
    downloadUrl: res.downloadUrl,
    fileName: res.fileName || cleanName,
    fileSizeMb: Math.max(0.1, Math.round((res.fileSizeBytes / (1024 * 1024)) * 100) / 100),
    provider: 'server',
  };
}

// --- PROMO CODES & LOYALTY POINTS REDEMPTION ---

export function subscribePromoCodesForAdmin(
  onUpdate: (items: PromoCodeRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'promo_codes'), orderBy('updatedAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PromoCodeRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          code: String(data.code || d.id),
          discountType: data.discountType === 'percent' ? 'percent' : 'fixed_mmk',
          discountValue: Number(data.discountValue) || 0,
          minOrderMmk: Number(data.minOrderMmk) || 0,
          maxUses: Number(data.maxUses) || 1,
          usedCount: Number(data.usedCount) || 0,
          expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : undefined,
          active: data.active !== false,
          createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
          updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
        };
      });
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, 'promo_codes');
    }
  );
}

export async function fetchPromoCodeForCheckout(
  rawCode: string
): Promise<PromoCodeRecord | null> {
  const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  if (cleanCode.length < 3) return null;
  try {
    const snap = await getDoc(doc(db, 'promo_codes', cleanCode));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      code: String(data.code || snap.id),
      discountType: data.discountType === 'percent' ? 'percent' : 'fixed_mmk',
      discountValue: Number(data.discountValue) || 0,
      minOrderMmk: Number(data.minOrderMmk) || 0,
      maxUses: Number(data.maxUses) || 1,
      usedCount: Number(data.usedCount) || 0,
      expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : undefined,
      active: data.active !== false,
    };
  } catch {
    return null;
  }
}

export async function savePromoCodeInFirestore(promo: {
  code: string;
  discountType: 'fixed_mmk' | 'percent';
  discountValue: number;
  minOrderMmk: number;
  maxUses: number;
  usedCount?: number;
  expiresAt?: string;
  active: boolean;
}): Promise<PromoCodeRecord> {
  const cleanCode = promo.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  if (cleanCode.length < 3) {
    throw new Error('Promo Code သည် အနည်းဆုံး ၃ လုံး (A-Z, 0-9) ရှိရပါမည်။');
  }
  const ref = doc(db, 'promo_codes', cleanCode);
  let createdAtVal: unknown = serverTimestamp();
  let existingUsedCount = Math.max(0, Math.round(Number(promo.usedCount) || 0));

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data();
      if (existing?.createdAt) createdAtVal = existing.createdAt;
      if (promo.usedCount === undefined && typeof existing?.usedCount === 'number') {
        existingUsedCount = Math.max(0, Math.round(existing.usedCount));
      }
    }
  } catch {
    // Default to serverTimestamp
  }

  const discountType = promo.discountType === 'percent' ? 'percent' : 'fixed_mmk';
  const rawVal = Math.round(Number(promo.discountValue) || 0);
  const discountValue =
    discountType === 'percent'
      ? Math.max(1, Math.min(95, rawVal))
      : Math.max(1, Math.min(5_000_000, rawVal));
  const minOrderMmk = Math.max(0, Math.min(50_000_000, Math.round(Number(promo.minOrderMmk) || 0)));
  const maxUses = Math.max(1, Math.min(1_000_000, Math.round(Number(promo.maxUses) || 1)));
  const usedCount = Math.max(0, Math.min(maxUses, existingUsedCount));
  const cleanExpires = promo.expiresAt?.trim().slice(0, 40) || '';
  const active = promo.active !== false;

  const payload: Record<string, unknown> = {
    code: cleanCode,
    discountType,
    discountValue,
    minOrderMmk,
    maxUses,
    usedCount,
    active,
    createdAt: createdAtVal,
    updatedAt: serverTimestamp(),
  };
  if (cleanExpires) {
    payload.expiresAt = cleanExpires;
  }

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `promo_codes/${cleanCode}`);
  }

  await syncPromoCodeToServer({
    code: cleanCode,
    discountType,
    discountValue,
    minOrderMmk,
    maxUses,
    usedCount,
    ...(cleanExpires ? { expiresAt: cleanExpires } : {}),
    active,
  });

  return {
    code: cleanCode,
    discountType,
    discountValue,
    minOrderMmk,
    maxUses,
    usedCount,
    ...(cleanExpires ? { expiresAt: cleanExpires } : {}),
    active,
    updatedAt: new Date().toISOString(),
  };
}

export async function togglePromoCodeActiveInFirestore(promo: PromoCodeRecord): Promise<void> {
  const nextActive = !promo.active;
  try {
    await updateDoc(doc(db, 'promo_codes', promo.code), {
      active: nextActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `promo_codes/${promo.code}`);
  }

  await syncPromoCodeToServer({
    code: promo.code,
    discountType: promo.discountType,
    discountValue: promo.discountValue,
    minOrderMmk: promo.minOrderMmk,
    maxUses: promo.maxUses,
    usedCount: promo.usedCount,
    ...(promo.expiresAt ? { expiresAt: promo.expiresAt } : {}),
    active: nextActive,
  });
}

export async function deletePromoCodeInFirestore(code: string): Promise<void> {
  const cleanCode = code.trim().toUpperCase();
  try {
    await deleteDoc(doc(db, 'promo_codes', cleanCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `promo_codes/${cleanCode}`);
  }
  await deletePromoCodeFromServer(cleanCode);
}

// --- DAILY CHECK-IN STREAK (RETENTION SYSTEM) ---

export function getMmtDayKey(ms = Date.now()): string {
  const mmt = new Date(ms + 390 * 60 * 1000);
  const y = mmt.getUTCFullYear();
  const m = String(mmt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(mmt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// --- FLASH SALES & LIMITED-TIME DEALS ---

function mapFlashSaleDoc(id: string, data: Record<string, unknown>): FlashSaleRecord {
  return {
    id: String(data.id || id),
    gameId: String(data.gameId || ''),
    packageId: String(data.packageId || ''),
    packageLabel: String(data.packageLabel || ''),
    originalPriceMmk: Number(data.originalPriceMmk) || 0,
    salePriceMmk: Number(data.salePriceMmk) || 0,
    totalStock: Number(data.totalStock) || 1,
    claimedCount: Number(data.claimedCount) || 0,
    startsAt: String(data.startsAt || ''),
    endsAt: String(data.endsAt || ''),
    active: data.active !== false,
    createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
  };
}

export function subscribeActiveFlashSales(
  onUpdate: (items: FlashSaleRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'flash_sales'), limit(40));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapFlashSaleDoc(d.id, d.data() as Record<string, unknown>))
        .filter((s) => s.active)
        .sort((a, b) => new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime());
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'flash_sales');
    }
  );
}

export function subscribeAllFlashSalesForAdmin(
  onUpdate: (items: FlashSaleRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'flash_sales'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapFlashSaleDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.updatedAt || b.endsAt).getTime() - new Date(a.updatedAt || a.endsAt).getTime());
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, 'flash_sales');
    }
  );
}

export async function saveFlashSaleInFirestore(sale: {
  id?: string;
  gameId: string;
  packageId: string;
  packageLabel: string;
  originalPriceMmk: number;
  salePriceMmk: number;
  totalStock: number;
  claimedCount?: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
}): Promise<FlashSaleRecord> {
  const cleanId =
    (sale.id?.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) ||
      `FLS-${Date.now().toString(36).toUpperCase()}`);
  const ref = doc(db, 'flash_sales', cleanId);

  let createdAtVal: unknown = serverTimestamp();
  let existingClaimed = Math.max(0, Math.round(Number(sale.claimedCount) || 0));
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data();
      if (existing?.createdAt) createdAtVal = existing.createdAt;
      if (sale.claimedCount === undefined && typeof existing?.claimedCount === 'number') {
        existingClaimed = Math.max(0, Math.round(existing.claimedCount));
      }
    }
  } catch {
    // Use defaults
  }

  const originalPriceMmk = Math.max(100, Math.min(50_000_000, Math.round(Number(sale.originalPriceMmk) || 0)));
  const salePriceMmk = Math.max(100, Math.min(originalPriceMmk - 1, Math.round(Number(sale.salePriceMmk) || 0)));
  if (salePriceMmk >= originalPriceMmk) {
    throw new Error('Flash Sale ဈေးနှုန်းသည် မူရင်းဈေးထက် နည်းရပါမည်။');
  }
  const totalStock = Math.max(1, Math.min(100_000, Math.round(Number(sale.totalStock) || 1)));
  const claimedCount = Math.max(0, Math.min(totalStock, existingClaimed));
  const startsAt = (sale.startsAt || new Date().toISOString()).trim().slice(0, 40);
  const endsAt = (sale.endsAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()).trim().slice(0, 40);
  const active = sale.active !== false;

  const payload = {
    id: cleanId,
    gameId: sale.gameId.trim().slice(0, 60),
    packageId: sale.packageId.trim().slice(0, 60),
    packageLabel: sale.packageLabel.trim().slice(0, 80),
    originalPriceMmk,
    salePriceMmk,
    totalStock,
    claimedCount,
    startsAt,
    endsAt,
    active,
    createdAt: createdAtVal,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `flash_sales/${cleanId}`);
  }

  await syncFlashSaleToServer({
    id: cleanId,
    gameId: payload.gameId,
    packageId: payload.packageId,
    packageLabel: payload.packageLabel,
    originalPriceMmk,
    salePriceMmk,
    totalStock,
    claimedCount,
    startsAt,
    endsAt,
    active,
  });

  return {
    id: cleanId,
    gameId: payload.gameId,
    packageId: payload.packageId,
    packageLabel: payload.packageLabel,
    originalPriceMmk,
    salePriceMmk,
    totalStock,
    claimedCount,
    startsAt,
    endsAt,
    active,
    updatedAt: new Date().toISOString(),
  };
}

export async function toggleFlashSaleActiveInFirestore(sale: FlashSaleRecord): Promise<void> {
  const nextActive = !sale.active;
  try {
    await updateDoc(doc(db, 'flash_sales', sale.id), {
      active: nextActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `flash_sales/${sale.id}`);
  }
  await syncFlashSaleToServer({
    id: sale.id,
    gameId: sale.gameId,
    packageId: sale.packageId,
    packageLabel: sale.packageLabel,
    originalPriceMmk: sale.originalPriceMmk,
    salePriceMmk: sale.salePriceMmk,
    totalStock: sale.totalStock,
    claimedCount: sale.claimedCount,
    startsAt: sale.startsAt,
    endsAt: sale.endsAt,
    active: nextActive,
  });
}

export async function deleteFlashSaleInFirestore(saleId: string): Promise<void> {
  const cleanId = saleId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  try {
    await deleteDoc(doc(db, 'flash_sales', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `flash_sales/${cleanId}`);
  }
  await deleteFlashSaleFromServer(cleanId);
}

// --- TWO-WAY SUPPORT TICKET REPLIES ---

export async function replyToSupportTicketInFirestore(params: {
  ticketId: string;
  ticketUid?: string;
  orderId?: string;
  replyText: string;
  status: 'Replied' | 'Resolved';
  adminEmail: string;
}): Promise<void> {
  const cleanReply = params.replyText.trim().slice(0, 1500);
  if (cleanReply.length < 2) {
    throw new Error('ပြန်ကြားချက် စာသား ထည့်သွင်းပါ။');
  }
  const notifId = `NTF-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'tickets', params.ticketId), {
    status: params.status,
    adminReply: cleanReply,
    repliedByEmail: params.adminEmail.trim().slice(0, 120),
    repliedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (params.ticketUid) {
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      uid: params.ticketUid,
      kind: 'ticket_replied',
      text: `Support Ticket (${params.ticketId}) အတွက် Admin မှ ပြန်လည်ဖြေကြားပြီးပါပြီ: "${cleanReply}"`.slice(
        0,
        500
      ),
      metaText: `Ticket ${params.ticketId} · Status: ${params.status}${params.orderId ? ` · Order ${params.orderId}` : ''}`.slice(
        0,
        180
      ),
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tickets/${params.ticketId}`);
  }
}

// --- LUCKY SPIN WHEEL (FREE DAILY MMT + SPIN TICKETS) ---

function pickLocalWeightedPrize(): { prize: LuckySpinPrize; segmentIndex: number } {
  const totalWeight = LUCKY_SPIN_PRIZES.reduce((sum, p) => sum + p.weight, 0);
  let cursor = Math.random() * totalWeight;
  for (let i = 0; i < LUCKY_SPIN_PRIZES.length; i++) {
    cursor -= LUCKY_SPIN_PRIZES[i].weight;
    if (cursor <= 0) return { prize: LUCKY_SPIN_PRIZES[i], segmentIndex: i };
  }
  return { prize: LUCKY_SPIN_PRIZES[0], segmentIndex: 0 };
}

export async function performLuckySpinInFirestore(
  uid: string
): Promise<{
  spinId: string;
  dayKey: string;
  mode: 'daily' | 'ticket';
  prize: LuckySpinPrize;
  segmentIndex: number;
  newPoints: number;
  newWalletBalance: number;
  newSpinTickets: number;
}> {
  // Ask server for authoritative MMT day key & weighted roll
  let dayKey = getMmtDayKey();
  let spinId = `SPN-${Date.now()}-${Math.floor(1000 + Math.random() * 8999)}`;
  let chosen = pickLocalWeightedPrize();

  try {
    const res = await fetch('/api/lucky-spin/roll', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && data?.prize?.id) {
        const idx = LUCKY_SPIN_PRIZES.findIndex((p) => p.id === data.prize.id);
        if (idx >= 0) {
          chosen = { prize: LUCKY_SPIN_PRIZES[idx], segmentIndex: idx };
        }
        if (typeof data.mmtDayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.mmtDayKey)) {
          dayKey = data.mmtDayKey;
        }
        if (typeof data.spinId === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(data.spinId)) {
          spinId = data.spinId;
        }
      }
    }
  } catch {
    // Fallback to client weighted pick + Firestore server-time MMT validation
  }

  const prize = chosen.prize;
  const notifId = `NTF-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;
  const createdVoucherId = `VCH-${Date.now()}-${Math.floor(1000 + Math.random() * 8999)}`;
  const createdVoucherCode = `HJN500-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
  let spinMode: 'daily' | 'ticket' = 'daily';
  let nextPoints = 0;
  let nextWallet = 0;
  let nextTickets = 0;
  let winnerDisplayName = 'Gamer';

  try {
    await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', uid);
      const spinRef = doc(db, 'luckySpins', spinId);
      const userSnap = await transaction.get(userRef);

      if (!userSnap.exists()) {
        throw new Error('Account အချက်အလက် မတွေ့ရှိပါ။ Account ပြန်လည် ဝင်ရောက်ပေးပါ။');
      }

      const uData = userSnap.data() ?? {};
      winnerDisplayName = String(uData.name || 'Gamer').trim();
      const livePoints = typeof uData.points === 'number' ? uData.points : 0;
      const liveWallet = typeof uData.walletBalance === 'number' ? uData.walletBalance : 0;
      const liveTickets = typeof uData.spinTickets === 'number' ? uData.spinTickets : 0;
      const lastSpinDay =
        typeof uData.lastLuckySpinDayKey === 'string' ? uData.lastLuckySpinDayKey : '';

      const canUseDaily = !lastSpinDay || lastSpinDay < dayKey;
      if (canUseDaily) {
        spinMode = 'daily';
      } else if (liveTickets >= 1) {
        spinMode = 'ticket';
      } else {
        throw new Error(
          'ယနေ့အတွက် Free Daily Spin အသုံးပြုပြီးပါပြီ။ မနက်ဖြန် ပြန်လည် Spin နိုင်ပါသည် (သို့) Invite & Earn မှ Spin Ticket ရယူပါ။'
        );
      }

      nextPoints = livePoints;
      nextWallet =
        prize.prizeType === 'wallet_mmk' ? liveWallet + prize.amount : liveWallet;

      const ticketCost = spinMode === 'ticket' ? 1 : 0;
      const ticketReward = prize.prizeType === 'ticket' ? prize.amount : 0;
      nextTickets = liveTickets - ticketCost + ticketReward;

      const userPatch: Record<string, unknown> = {
        lastLuckySpinId: spinId,
        updatedAt: serverTimestamp(),
      };
      if (prize.prizeType === 'wallet_mmk') {
        userPatch.walletBalance = nextWallet;
      }
      if (spinMode === 'daily') {
        userPatch.lastLuckySpinDayKey = dayKey;
        if (ticketReward > 0) {
          userPatch.spinTickets = nextTickets;
        }
      } else {
        userPatch.spinTickets = nextTickets;
      }

      transaction.update(userRef, userPatch);

      transaction.set(spinRef, {
        uid,
        spinId,
        dayKey,
        mode: spinMode,
        prizeId: prize.id,
        prizeLabel: prize.label.slice(0, 80),
        prizeType: prize.prizeType,
        prizeAmount: prize.amount,
        spunAt: serverTimestamp(),
      });

      if (prize.prizeType === 'voucher') {
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
        transaction.set(doc(db, 'vouchers', createdVoucherId), {
          id: createdVoucherId,
          uid,
          code: createdVoucherCode,
          discountMmk: 500,
          minOrderMmk: 2000,
          source: 'lucky_spin',
          spinId,
          status: 'Active',
          expiresAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Free Daily Spin') || error.message.includes('Account'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `luckySpins/${spinId}`);
  }

  // Best-effort inbox notification & anonymized live ticker feed after atomic commit
  const rewardSummary =
    prize.prizeType === 'voucher'
      ? `500 Ks OFF Voucher (${createdVoucherCode} · Min 2,000 Ks · 7 ရက်)`
      : prize.label;
  void setDoc(doc(db, 'notifications', notifId), {
    id: notifId,
    uid,
    kind: 'lucky_spin',
    text: `Lucky Arcade (${spinMode === 'daily' ? 'Free Daily' : 'Spin Ticket'}) ဆုရရှိပါသည်: ${rewardSummary}!`.slice(
      0,
      500
    ),
    metaText: `Spin ${spinId} · ${dayKey}`,
    createdAt: serverTimestamp(),
  }).catch(() => undefined);

  const safeRawName = winnerDisplayName.replace(/\s+/g, '');
  const maskedName =
    safeRawName.length <= 2
      ? `${safeRawName.slice(0, 1) || 'G'}***`
      : `${safeRawName.slice(0, 2)}***`;
  void setDoc(doc(db, 'luckySpinFeed', spinId), {
    spinId,
    maskedName: maskedName.slice(0, 24),
    prizeId: prize.id,
    prizeLabel: prize.label.slice(0, 80),
    prizeType: prize.prizeType,
    prizeAmount: prize.amount,
    createdAt: serverTimestamp(),
  }).catch(() => undefined);

  return {
    spinId,
    dayKey,
    mode: spinMode,
    prize,
    segmentIndex: chosen.segmentIndex,
    newPoints: nextPoints,
    newWalletBalance: nextWallet,
    newSpinTickets: nextTickets,
  };
}

export async function fetchLuckySpinHistoryFromFirestore(uid: string): Promise<LuckySpinRecord[]> {
  try {
    const q = query(
      collection(db, 'luckySpins'),
      where('uid', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          uid: String(d.uid || uid),
          spinId: String(d.spinId || docSnap.id),
          dayKey: String(d.dayKey || ''),
          mode: d.mode === 'ticket' ? 'ticket' : 'daily',
          prizeId: (d.prizeId as LuckySpinRecord['prizeId']) || 'mmk_100',
          prizeLabel: String(d.prizeLabel || '100 Ks'),
          prizeType:
            d.prizeType === 'wallet_mmk' ||
            d.prizeType === 'ticket' ||
            d.prizeType === 'voucher'
              ? d.prizeType
              : 'points',
          prizeAmount: typeof d.prizeAmount === 'number' ? d.prizeAmount : 100,
          spunAt: toIsoString(d.spunAt),
        } satisfies LuckySpinRecord;
      })
      .sort((a, b) => (b.spunAt || '').localeCompare(a.spunAt || ''))
      .slice(0, 20);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `luckySpins`);
  }
  return [];
}

function mapVoucherDoc(id: string, data: Record<string, unknown>): VoucherRecord {
  return {
    id: String(data.id || id),
    uid: String(data.uid || ''),
    code: String(data.code || id),
    discountMmk: typeof data.discountMmk === 'number' ? data.discountMmk : 500,
    minOrderMmk: typeof data.minOrderMmk === 'number' ? data.minOrderMmk : 2000,
    source:
      data.source === 'vip' || data.source === 'admin' ? data.source : 'lucky_spin',
    spinId: typeof data.spinId === 'string' ? data.spinId : undefined,
    status: data.status === 'Used' ? 'Used' : 'Active',
    usedOrderId: typeof data.usedOrderId === 'string' ? data.usedOrderId : undefined,
    expiresAt: String(data.expiresAt || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function subscribeUserVouchers(
  uid: string,
  onUpdate: (vouchers: VoucherRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'vouchers'), where('uid', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((docSnap) => mapVoucherDoc(docSnap.id, docSnap.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onUpdate(items);
    },
    () => {
      onUpdate([]);
    }
  );
}

export async function fetchLuckySpinFeed(): Promise<LuckySpinFeedItem[]> {
  try {
    const q = query(
      collection(db, 'luckySpinFeed'),
      orderBy('createdAt', 'desc'),
      limit(12)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        spinId: String(d.spinId || docSnap.id),
        maskedName: String(d.maskedName || 'G***'),
        prizeId: (d.prizeId as LuckySpinFeedItem['prizeId']) || 'mmk_100',
        prizeLabel: String(d.prizeLabel || '100 Ks'),
        prizeType:
          d.prizeType === 'wallet_mmk' ||
          d.prizeType === 'ticket' ||
          d.prizeType === 'voucher'
            ? d.prizeType
            : 'points',
        prizeAmount: typeof d.prizeAmount === 'number' ? d.prizeAmount : 100,
        createdAt: toIsoString(d.createdAt),
      } satisfies LuckySpinFeedItem;
    });
  } catch {
    return [];
  }
}

export async function fetchAdminVoucherStats(): Promise<{
  issuedCount: number;
  usedCount: number;
  totalDiscountMmk: number;
}> {
  try {
    const snap = await getDocs(query(collection(db, 'vouchers'), limit(500)));
    let usedCount = 0;
    let totalDiscountMmk = 0;
    for (const d of snap.docs) {
      const data = d.data();
      if (data.status === 'Used') {
        usedCount += 1;
        totalDiscountMmk += typeof data.discountMmk === 'number' ? data.discountMmk : 500;
      }
    }
    return {
      issuedCount: snap.size,
      usedCount,
      totalDiscountMmk,
    };
  } catch {
    return { issuedCount: 0, usedCount: 0, totalDiscountMmk: 0 };
  }
}

export async function grantSpinTicketsByAdmin(
  uid: string,
  delta: number
): Promise<number> {
  const cleanDelta = Math.round(delta);
  if (!uid || !Number.isFinite(cleanDelta) || cleanDelta === 0) {
    throw new Error('မှန်ကန်သော Spin Ticket အရေအတွက် ထည့်သွင်းပါ။');
  }
  let nextTickets = 0;
  try {
    await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', uid);
      const snap = await transaction.get(userRef);
      if (!snap.exists()) {
        throw new Error('User မတွေ့ရှိပါ။');
      }
      const current =
        typeof snap.data()?.spinTickets === 'number'
          ? Math.max(0, Math.floor(snap.data().spinTickets))
          : 0;
      nextTickets = Math.max(0, Math.min(10_000, current + cleanDelta));
      transaction.update(userRef, {
        spinTickets: nextTickets,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('User')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
  return nextTickets;
}

async function deleteAllDocsInCollectionInBatches(collectionName: string): Promise<number> {
  let deleted = 0;
  while (true) {
    const snap = await getDocs(query(collection(db, collectionName), limit(400)));
    if (snap.empty) break;
    const batch = writeBatch(db);
    snap.docs.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    await batch.commit();
    deleted += snap.size;
    if (snap.size < 400) break;
  }
  return deleted;
}

export async function purgeRecordsByAdmin(
  scope: 'orders' | 'payments' | 'all'
): Promise<{
  deletedOrders: number;
  deletedTopUps: number;
  deletedTopUpRefs: number;
}> {
  let deletedOrders = 0;
  let deletedTopUps = 0;
  let deletedTopUpRefs = 0;

  if (scope === 'orders' || scope === 'all') {
    try {
      deletedOrders = await deleteAllDocsInCollectionInBatches('orders');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'orders');
    }
  }

  if (scope === 'payments' || scope === 'all') {
    try {
      deletedTopUps = await deleteAllDocsInCollectionInBatches('topups');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'topups');
    }
    try {
      deletedTopUpRefs = await deleteAllDocsInCollectionInBatches('topup_refs');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'topup_refs');
    }
  }

  return {
    deletedOrders,
    deletedTopUps,
    deletedTopUpRefs,
  };
}
