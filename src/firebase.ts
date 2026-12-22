import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId || 'hjngameshop';

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        experimentalLongPollingOptions: {
          timeoutSeconds: 15,
        },
      },
      firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
void setPersistence(auth, browserLocalPersistence).catch(() => undefined);

export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export {
  createUserWithEmailAndPassword,
  deleteUser,
  getRedirectResult,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithRedirect,
  updatePassword,
  updateProfile,
};

export function isEmbeddedWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /\b(median|gonative)\b/i.test(ua) || /;\s*wv\)/i.test(ua);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isOfflineOrUnavailableError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  const code = (err as { code?: string }).code || '';
  return (
    msg.includes('the client is offline') ||
    msg.includes('backend didn\'t respond') ||
    code === 'unavailable'
  );
}

async function isFirestoreRestReachable(): Promise<boolean> {
  if (typeof fetch === 'undefined') return false;
  const projectId = firebaseConfig.projectId;
  const apiKey = firebaseConfig.apiKey;
  if (!projectId || !apiKey) return false;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/test/connection?key=${encodeURIComponent(apiKey)}`,
      { method: 'GET', signal: controller.signal }
    );
    // 200 (doc exists) or 404 (doc missing, rules allowed get) both confirm healthy backend & config.
    return res.status === 200 || res.status === 404;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

let connectionCheckInFlight = false;
let onlineRetryListenerAttached = false;

export async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (typeof window !== 'undefined' && !onlineRetryListenerAttached) {
      onlineRetryListenerAttached = true;
      window.addEventListener(
        'online',
        () => {
          onlineRetryListenerAttached = false;
          void testConnection();
        },
        { once: true }
      );
    }
    return;
  }
  if (connectionCheckInFlight) return;
  connectionCheckInFlight = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (firstError) {
    if (isOfflineOrUnavailableError(firstError)) {
      const restOk = await isFirestoreRestReachable();
      if (restOk) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 3000));
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        return;
      } catch (retryError) {
        if (
          isOfflineOrUnavailableError(retryError) &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          const restOkAfterRetry = await isFirestoreRestReachable();
          if (!restOkAfterRetry) {
            console.error('Please check your Firebase configuration.');
          }
        }
      }
    }
  } finally {
    connectionCheckInFlight = false;
  }
}

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    void testConnection();
  }, 1200);
} else {
  void testConnection();
}

export async function consumeGoogleRedirectResult(): Promise<User | null> {
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<User> {
  if (isEmbeddedWebView()) {
    await signInWithRedirect(auth, googleProvider);
    throw new Error('REDIRECTING_TO_GOOGLE');
  }
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/missing-initial-state'
    ) {
      await signInWithRedirect(auth, googleProvider);
      throw new Error('REDIRECTING_TO_GOOGLE');
    }
    throw err;
  }
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}
