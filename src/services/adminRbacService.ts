import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  adminEmailToKey,
  BOOTSTRAP_OWNER_EMAILS,
  BOOTSTRAP_SUPER_ADMIN_EMAILS,
  isAdminRole,
  isOwnerOrSuperAdmin,
  normalizeAdminEmail,
  type ActiveAdminProfile,
  type AdminAllowlistEntry,
  type AdminAuditLogEntry,
  type AdminRole,
} from '../types/adminRbac';

function tsToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

export function isBootstrapSuperAdminEmail(email?: string | null): boolean {
  const norm = normalizeAdminEmail(email || '');
  return BOOTSTRAP_SUPER_ADMIN_EMAILS.includes(norm);
}

export function isBootstrapOwnerEmail(email?: string | null): boolean {
  const norm = normalizeAdminEmail(email || '');
  return BOOTSTRAP_OWNER_EMAILS.includes(norm);
}

/**
 * Resolves the signed-in user's live Admin profile directly from Firestore RBAC:
 * 1. Bootstrap super admin email -> `super_admin` (exclusive Admin Passcode change/reset rights)
 * 2. Bootstrap owner email -> `owner` (full store operations except Admin Passcode change/reset)
 * 3. Otherwise checks `/adminAllowlist/{emailKey}` (MUST be active: true)
 * 4. Ensures `/admins/{uid}` is synced with the exact role so rules match live!
 */
export async function resolveAndActivateAdminProfile(
  user: User | null
): Promise<ActiveAdminProfile | null> {
  if (!user || !user.emailVerified || !user.email) return null;
  const email = normalizeAdminEmail(user.email);
  const emailKey = adminEmailToKey(email);

  // Fast path: bootstrap super admin & owner emails
  if (isBootstrapSuperAdminEmail(email) || isBootstrapOwnerEmail(email)) {
    const resolvedRole: AdminRole = isBootstrapSuperAdminEmail(email) ? 'super_admin' : 'owner';
    const profile: ActiveAdminProfile = {
      uid: user.uid,
      email,
      displayName:
        user.displayName || (resolvedRole === 'super_admin' ? 'HJN Super Admin' : 'HJN Owner'),
      role: resolvedRole,
      active: true,
    };
    // Best-effort sync of /admins/{uid} doc for role-aware queries
    try {
      await setDoc(
        doc(db, 'admins', user.uid),
        {
          uid: user.uid,
          email,
          displayName: profile.displayName.slice(0, 80),
          role: resolvedRole,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Authorized by verified email in rules even if doc write is skipped
    }
    return profile;
  }

  // Staff Gmail Allowlist check
  try {
    const allowSnap = await getDoc(doc(db, 'adminAllowlist', emailKey));
    if (!allowSnap.exists()) return null;
    const data = allowSnap.data();
    if (data?.active !== true) return null;
    const role: AdminRole = isAdminRole(data?.role) ? data.role : 'order_staff';
    const displayName =
      typeof data?.displayName === 'string' && data.displayName.trim()
        ? data.displayName.trim().slice(0, 80)
        : user.displayName || email.split('@')[0];

    // Self-activate / sync /admins/{uid} — strictly enforced by firestore.rules against allowlist!
    const adminRef = doc(db, 'admins', user.uid);
    const adminSnap = await getDoc(adminRef);
    if (!adminSnap.exists()) {
      await setDoc(adminRef, {
        uid: user.uid,
        email,
        displayName,
        role,
        active: true,
        addedByEmail: typeof data?.addedByEmail === 'string' ? data.addedByEmail : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = adminSnap.data();
      if (existing?.role !== role || existing?.active !== true || existing?.displayName !== displayName) {
        await updateDoc(adminRef, {
          role,
          active: true,
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }

    return {
      uid: user.uid,
      email,
      displayName,
      role,
      active: true,
    };
  } catch {
    return null;
  }
}

export function subscribeAdminAllowlist(
  onUpdate: (entries: AdminAllowlistEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'adminAllowlist'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: AdminAllowlistEntry[] = snap.docs
        .map((d) => {
          const data = d.data();
          const email = normalizeAdminEmail(String(data.email || ''));
          const role: AdminRole = isAdminRole(data.role) ? data.role : 'order_staff';
          return {
            emailKey: d.id,
            email,
            displayName: String(data.displayName || email.split('@')[0] || 'Staff'),
            role,
            active: data.active === true,
            addedByEmail: typeof data.addedByEmail === 'string' ? data.addedByEmail : '',
            addedByUid: typeof data.addedByUid === 'string' ? data.addedByUid : '',
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        })
        .sort((a, b) => a.email.localeCompare(b.email));
      onUpdate(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribeActiveAdminsRoster(
  onUpdate: (admins: ActiveAdminProfile[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'admins'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: ActiveAdminProfile[] = snap.docs
        .map((d) => {
          const data = d.data();
          const role: AdminRole = isAdminRole(data.role) ? data.role : 'order_staff';
          return {
            uid: d.id,
            email: normalizeAdminEmail(String(data.email || '')),
            displayName: String(data.displayName || data.email || 'Admin'),
            role,
            active: data.active !== false,
          };
        })
        .sort((a, b) => a.email.localeCompare(b.email));
      onUpdate(list);
    },
    (err) => onError?.(err)
  );
}

export async function saveAdminAllowlistEntry(params: {
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  actor: ActiveAdminProfile;
}): Promise<AdminAllowlistEntry> {
  const cleanEmail = normalizeAdminEmail(params.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('မှန်ကန်သော Gmail လိပ်စာကို ထည့်သွင်းပါ။');
  }
  const emailKey = adminEmailToKey(cleanEmail);
  const cleanName = (params.displayName.trim() || cleanEmail.split('@')[0]).slice(0, 80);
  const ref = doc(db, 'adminAllowlist', emailKey);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: cleanName,
        role: params.role,
        active: params.active,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        emailKey,
        email: cleanEmail,
        displayName: cleanName,
        role: params.role,
        active: params.active,
        addedByEmail: params.actor.email,
        addedByUid: params.actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adminAllowlist/${emailKey}`);
  }

  return {
    emailKey,
    email: cleanEmail,
    displayName: cleanName,
    role: params.role,
    active: params.active,
    addedByEmail: params.actor.email,
    addedByUid: params.actor.uid,
    updatedAt: new Date().toISOString(),
  };
}

export async function deleteAdminAllowlistEntry(emailKey: string, linkedUid?: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'adminAllowlist', emailKey));
    if (linkedUid) {
      await deleteDoc(doc(db, 'admins', linkedUid)).catch(() => undefined);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `adminAllowlist/${emailKey}`);
  }
}

export async function syncAdminMemberRoleInFirestore(params: {
  uid: string;
  role: AdminRole;
  active: boolean;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'admins', params.uid), {
      role: params.role,
      active: params.active,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Member may not have signed in yet
  }
}

export async function writeAdminAuditLog(params: {
  actor: ActiveAdminProfile | null;
  action: string;
  targetType: AdminAuditLogEntry['targetType'];
  targetId: string;
  summary: string;
  source?: 'dashboard' | 'telegram';
}): Promise<void> {
  if (!params.actor) return;
  const logId = `AUD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const ref = doc(db, 'adminAuditLogs', logId);
  const safeTargetId = (params.targetId || 'system')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64) || 'system';
  try {
    await setDoc(ref, {
      id: logId,
      actorUid: params.actor.uid,
      actorEmail: normalizeAdminEmail(params.actor.email).slice(0, 120),
      actorRole: params.actor.role,
      action: params.action.slice(0, 64),
      targetType: params.targetType,
      targetId: safeTargetId,
      summary: params.summary.slice(0, 300),
      source: params.source ?? 'dashboard',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Never break a completed business operation if audit logging encounters a transient network blip
  }
}

export function subscribeAdminAuditLogs(
  actor: ActiveAdminProfile,
  onUpdate: (logs: AdminAuditLogEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = isOwnerOrSuperAdmin(actor.role)
    ? query(collection(db, 'adminAuditLogs'), orderBy('createdAt', 'desc'), limit(200))
      : query(
          collection(db, 'adminAuditLogs'),
          where('actorUid', '==', actor.uid),
          orderBy('createdAt', 'desc'),
          limit(100)
        );
  return onSnapshot(
    q,
    (snap) => {
      const logs: AdminAuditLogEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          actorUid: String(data.actorUid || ''),
          actorEmail: String(data.actorEmail || ''),
          actorRole: isAdminRole(data.actorRole) ? data.actorRole : 'order_staff',
          action: String(data.action || ''),
          targetType: (data.targetType as AdminAuditLogEntry['targetType']) || 'system',
          targetId: String(data.targetId || ''),
          summary: String(data.summary || ''),
          source: data.source === 'telegram' ? 'telegram' : 'dashboard',
          createdAt: tsToIso(data.createdAt),
        };
      });
      onUpdate(logs);
    },
    (err) => onError?.(err)
  );
}
