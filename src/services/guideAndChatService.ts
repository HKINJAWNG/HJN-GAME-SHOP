import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_WELCOME_IMAGE_PATH } from '../data/shopData';
import type {
  AdminChatPresence,
  ChatMessageRecord,
  ChatSenderRole,
  ChatThreadRecord,
  GuideCategoryKey,
  GuideStepItem,
  UserGuideConfig,
} from '../types/shop';

const GUIDE_CONFIG_DOC_ID = 'main';
const CHAT_PRESENCE_DOC_ID = 'admin';

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  if (value && typeof value === 'object' && 'seconds' in value) {
    const secs = Number((value as { seconds?: unknown }).seconds);
    if (Number.isFinite(secs)) return new Date(secs * 1000).toISOString();
  }
  return new Date().toISOString();
}

export function getDefaultUserGuideConfig(): UserGuideConfig {
  return {
    id: 'main',
    welcomeImageUrl: DEFAULT_WELCOME_IMAGE_PATH,
    welcomeTitle: 'HJN GAME SHOP မှ ကြိုဆိုပါတယ်',
    welcomeSubtitle: 'Self Top-Up & Reseller ဈေးနှုန်းများဖြင့် ၂၄ နာရီ ဝယ်ယူနိုင်ပါသည်',
    guides: {
      account: [],
      wallet: [],
      purchase: [],
    },
  };
}

function normalizeGuideStepList(raw: unknown): GuideStepItem[] {
  if (!Array.isArray(raw)) return [];
  const out: GuideStepItem[] = [];
  for (let i = 0; i < Math.min(raw.length, 30); i += 1) {
    const row = raw[i] as Record<string, unknown> | null;
    if (!row || typeof row !== 'object') continue;
    const imageUrl = typeof row.imageUrl === 'string' ? row.imageUrl.trim() : '';
    if (!imageUrl) continue;
    out.push({
      id: typeof row.id === 'string' && row.id.trim() ? row.id.trim() : `step-${i + 1}`,
      title: typeof row.title === 'string' ? row.title.trim() : '',
      caption: typeof row.caption === 'string' ? row.caption.trim() : '',
      imageUrl,
      sortOrder: Number.isFinite(Number(row.sortOrder)) ? Number(row.sortOrder) : i,
    });
  }
  return out.sort((a, b) => a.sortOrder - b.sortOrder);
}

function normalizeGuideConfig(raw: Record<string, unknown> | null | undefined): UserGuideConfig {
  if (!raw) return getDefaultUserGuideConfig();
  const guidesRaw = (raw.guides ?? {}) as Record<string, unknown>;
  const welcomeUrl =
    typeof raw.welcomeImageUrl === 'string' && raw.welcomeImageUrl.trim()
      ? raw.welcomeImageUrl.trim()
      : DEFAULT_WELCOME_IMAGE_PATH;
  return {
    id: 'main',
    welcomeImageUrl: welcomeUrl,
    welcomeTitle:
      typeof raw.welcomeTitle === 'string' && raw.welcomeTitle.trim()
        ? raw.welcomeTitle.trim()
        : 'HJN GAME SHOP မှ ကြိုဆိုပါတယ်',
    welcomeSubtitle:
      typeof raw.welcomeSubtitle === 'string' && raw.welcomeSubtitle.trim()
        ? raw.welcomeSubtitle.trim()
        : 'Self Top-Up & Reseller ဈေးနှုန်းများဖြင့် ၂၄ နာရီ ဝယ်ယူနိုင်ပါသည်',
    guides: {
      account: normalizeGuideStepList(guidesRaw.account),
      wallet: normalizeGuideStepList(guidesRaw.wallet),
      purchase: normalizeGuideStepList(guidesRaw.purchase),
    },
    updatedAt: raw.updatedAt ? toIsoString(raw.updatedAt) : undefined,
    updatedByUid: typeof raw.updatedByUid === 'string' ? raw.updatedByUid : undefined,
  };
}

async function getBearerHeader(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) return {};
  try {
    const token = await currentUser.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export async function fetchServerGuideConfig(): Promise<UserGuideConfig | null> {
  try {
    const resp = await fetch('/api/guide-config', { cache: 'no-store' });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { ok?: boolean; config?: Record<string, unknown> };
    if (!data?.config) return null;
    return normalizeGuideConfig(data.config);
  } catch {
    return null;
  }
}

export async function saveServerGuideConfig(config: UserGuideConfig): Promise<UserGuideConfig> {
  const headers = await getBearerHeader();
  const resp = await fetch('/api/admin/guide-config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({
      welcomeImageUrl: config.welcomeImageUrl,
      welcomeTitle: config.welcomeTitle || '',
      welcomeSubtitle: config.welcomeSubtitle || '',
      guides: config.guides,
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    error?: string;
    config?: Record<string, unknown>;
  };
  if (!resp.ok || !data.config) {
    throw new Error(data.error || 'Server သို့ Guide Config သိမ်းဆည်း၍ မရပါ။');
  }
  return normalizeGuideConfig(data.config);
}

export async function uploadGuideImageToServer(imageDataUrl: string): Promise<string> {
  const headers = await getBearerHeader();
  const resp = await fetch('/api/uploads/guide-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({ imageDataUrl }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    url?: string;
    error?: string;
  };
  if (!resp.ok || !data.url) {
    throw new Error(data.error || 'Guide ပုံ Upload တင်၍ မရပါ။');
  }
  return data.url;
}

export function subscribeUserGuideConfig(onUpdate: (config: UserGuideConfig) => void): Unsubscribe {
  const docRef = doc(db, 'guideConfig', GUIDE_CONFIG_DOC_ID);
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(getDefaultUserGuideConfig());
        return;
      }
      onUpdate(normalizeGuideConfig(snap.data() as Record<string, unknown>));
    },
    () => {
      onUpdate(getDefaultUserGuideConfig());
    }
  );
}

export async function saveUserGuideConfigInFirestore(
  config: UserGuideConfig,
  updatedByUid: string
): Promise<void> {
  const sanitizedGuides: Record<GuideCategoryKey, GuideStepItem[]> = {
    account: config.guides.account.slice(0, 30).map((s, idx) => ({
      id: (s.id || `account-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `account-${idx + 1}`,
      title: (s.title || '').trim().slice(0, 120),
      caption: (s.caption || '').trim().slice(0, 400),
      imageUrl: (s.imageUrl || '').trim(),
      sortOrder: idx,
    })),
    wallet: config.guides.wallet.slice(0, 30).map((s, idx) => ({
      id: (s.id || `wallet-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `wallet-${idx + 1}`,
      title: (s.title || '').trim().slice(0, 120),
      caption: (s.caption || '').trim().slice(0, 400),
      imageUrl: (s.imageUrl || '').trim(),
      sortOrder: idx,
    })),
    purchase: config.guides.purchase.slice(0, 30).map((s, idx) => ({
      id: (s.id || `purchase-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `purchase-${idx + 1}`,
      title: (s.title || '').trim().slice(0, 120),
      caption: (s.caption || '').trim().slice(0, 400),
      imageUrl: (s.imageUrl || '').trim(),
      sortOrder: idx,
    })),
  };

  try {
    await setDoc(doc(db, 'guideConfig', GUIDE_CONFIG_DOC_ID), {
      id: 'main',
      welcomeImageUrl: (config.welcomeImageUrl || DEFAULT_WELCOME_IMAGE_PATH).trim(),
      welcomeTitle: (config.welcomeTitle || 'HJN GAME SHOP မှ ကြိုဆိုပါတယ်').trim().slice(0, 120),
      welcomeSubtitle: (
        config.welcomeSubtitle || 'Self Top-Up & Reseller ဈေးနှုန်းများဖြင့် ၂၄ နာရီ ဝယ်ယူနိုင်ပါသည်'
      )
        .trim()
        .slice(0, 240),
      guides: sanitizedGuides,
      updatedByUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guideConfig/${GUIDE_CONFIG_DOC_ID}`);
  }
}

// --- ADMIN CHAT PRESENCE ---
export function subscribeAdminChatPresence(
  onUpdate: (presence: AdminChatPresence) => void
): Unsubscribe {
  const docRef = doc(db, 'chatPresence', CHAT_PRESENCE_DOC_ID);
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ online: false });
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onUpdate({
        online: Boolean(data.online),
        statusText: typeof data.statusText === 'string' ? data.statusText : undefined,
        updatedByEmail:
          typeof data.updatedByEmail === 'string' ? data.updatedByEmail : undefined,
        updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
      });
    },
    () => {
      onUpdate({ online: false });
    }
  );
}

export async function setAdminChatPresence(
  online: boolean,
  updatedByEmail: string
): Promise<void> {
  try {
    await setDoc(doc(db, 'chatPresence', CHAT_PRESENCE_DOC_ID), {
      online,
      statusText: online ? 'Online - Admin' : 'Offline - AI',
      updatedByEmail: (updatedByEmail || '').trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `chatPresence/${CHAT_PRESENCE_DOC_ID}`);
  }
}

// --- REAL-TIME CHAT THREADS & MESSAGES ---
function mapChatThread(id: string, data: Record<string, unknown>): ChatThreadRecord {
  return {
    uid: typeof data.uid === 'string' ? data.uid : id,
    accountId: typeof data.accountId === 'string' ? data.accountId : id.slice(0, 8),
    userName: typeof data.userName === 'string' && data.userName.trim() ? data.userName : 'Customer',
    lastMessageText: typeof data.lastMessageText === 'string' ? data.lastMessageText : '',
    lastMessageType: data.lastMessageType === 'image' ? 'image' : 'text',
    lastSenderRole:
      data.lastSenderRole === 'admin' ||
      data.lastSenderRole === 'ai' ||
      data.lastSenderRole === 'system'
        ? data.lastSenderRole
        : 'user',
    unreadForAdmin: Number.isFinite(Number(data.unreadForAdmin)) ? Number(data.unreadForAdmin) : 0,
    unreadForUser: Number.isFinite(Number(data.unreadForUser)) ? Number(data.unreadForUser) : 0,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapChatMessage(id: string, data: Record<string, unknown>): ChatMessageRecord {
  return {
    id: typeof data.id === 'string' ? data.id : id,
    uid: typeof data.uid === 'string' ? data.uid : '',
    senderRole:
      data.senderRole === 'admin' ||
      data.senderRole === 'ai' ||
      data.senderRole === 'system'
        ? data.senderRole
        : 'user',
    senderName: typeof data.senderName === 'string' ? data.senderName : 'Customer',
    text: typeof data.text === 'string' ? data.text : '',
    imageUrl: typeof data.imageUrl === 'string' && data.imageUrl.trim() ? data.imageUrl : undefined,
    createdAt: toIsoString(data.createdAt),
  };
}

export function subscribeUserChatThread(
  uid: string,
  onUpdate: (thread: ChatThreadRecord | null) => void
): Unsubscribe {
  const docRef = doc(db, 'chatThreads', uid);
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapChatThread(snap.id, snap.data() as Record<string, unknown>));
    },
    () => {
      onUpdate(null);
    }
  );
}

export function subscribeUserChatMessages(
  uid: string,
  onUpdate: (messages: ChatMessageRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'chatThreads', uid, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(120)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => mapChatMessage(d.id, d.data() as Record<string, unknown>)));
    },
    () => {
      onUpdate([]);
    }
  );
}

export function subscribeAllChatThreads(
  onUpdate: (threads: ChatThreadRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'chatThreads'),
    orderBy('updatedAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => mapChatThread(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => {
      console.warn('subscribeAllChatThreads warning:', err);
      onUpdate([]);
    }
  );
}

export async function sendChatMessage(params: {
  threadUid: string;
  accountId: string;
  userName: string;
  senderRole: ChatSenderRole;
  senderName: string;
  text: string;
  imageUrl?: string;
  threadExists?: boolean;
}): Promise<string> {
  const cleanText = params.text.trim().slice(0, 1200);
  const cleanImageUrl = params.imageUrl?.trim() || '';
  if (!cleanText && !cleanImageUrl) {
    throw new Error('စာသား သို့မဟုတ် ပုံ ထည့်ပေးပါ။');
  }

  const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const threadRef = doc(db, 'chatThreads', params.threadUid);
  const msgRef = doc(db, 'chatThreads', params.threadUid, 'messages', msgId);

  const previewText = cleanText || '[ပုံပို့ထားပါသည်]';
  const lastMessageType: 'text' | 'image' = cleanImageUrl && !cleanText ? 'image' : 'text';

  const messagePayload: Record<string, unknown> = {
    id: msgId,
    uid: params.threadUid,
    senderRole: params.senderRole,
    senderName: (params.senderName || 'Customer').trim().slice(0, 80),
    text: cleanText,
    createdAt: serverTimestamp(),
  };
  if (cleanImageUrl) {
    messagePayload.imageUrl = cleanImageUrl;
  }

  try {
    const batch = writeBatch(db);
    batch.set(msgRef, messagePayload);

    if (params.threadExists) {
      const threadUpdate: Record<string, unknown> = {
        accountId: (params.accountId || params.threadUid.slice(0, 8)).slice(0, 64),
        userName: (params.userName || 'Customer').trim().slice(0, 80),
        lastMessageText: previewText.slice(0, 180),
        lastMessageType,
        lastSenderRole: params.senderRole,
        updatedAt: serverTimestamp(),
      };
      if (params.senderRole === 'user') {
        threadUpdate.unreadForAdmin = increment(1);
      } else if (params.senderRole === 'admin') {
        threadUpdate.unreadForUser = increment(1);
      }
      batch.update(threadRef, threadUpdate);
    } else {
      batch.set(threadRef, {
        uid: params.threadUid,
        accountId: (params.accountId || params.threadUid.slice(0, 8)).slice(0, 64),
        userName: (params.userName || 'Customer').trim().slice(0, 80),
        lastMessageText: previewText.slice(0, 180),
        lastMessageType,
        lastSenderRole: params.senderRole,
        unreadForAdmin: params.senderRole === 'user' ? 1 : 0,
        unreadForUser: params.senderRole === 'admin' ? 1 : 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return msgId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `chatThreads/${params.threadUid}/messages/${msgId}`);
    throw err;
  }
}

export async function markChatThreadRead(
  threadUid: string,
  reader: 'user' | 'admin'
): Promise<void> {
  try {
    const threadRef = doc(db, 'chatThreads', threadUid);
    await updateDoc(threadRef, {
      ...(reader === 'admin' ? { unreadForAdmin: 0 } : { unreadForUser: 0 }),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if thread doc does not exist yet
  }
}

export async function uploadChatImageToServer(imageDataUrl: string): Promise<string> {
  const headers = await getBearerHeader();
  const resp = await fetch('/api/uploads/chat-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({ imageDataUrl }),
  });
  const data = (await resp.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!resp.ok || !data.url) {
    throw new Error(data.error || 'ပုံ Upload တင်၍ မရပါ။');
  }
  return data.url;
}

export async function requestOfflineAiReply(params: {
  message: string;
  userName: string;
  hasImage?: boolean;
  history: Array<{ role: ChatSenderRole; text: string }>;
}): Promise<string> {
  const headers = await getBearerHeader();
  const resp = await fetch('/api/chat/ai-reply', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({
      message: params.message,
      userName: params.userName,
      hasImage: Boolean(params.hasImage),
      history: params.history.slice(-6),
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    replyText?: string;
    error?: string;
  };
  if (!resp.ok || !data.replyText) {
    throw new Error(data.error || 'AI ပြန်စာ ရယူ၍ မရပါ။');
  }
  return data.replyText;
}
