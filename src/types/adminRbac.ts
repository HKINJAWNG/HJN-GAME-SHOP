export type AdminRole =
  | 'super_admin'
  | 'owner'
  | 'wallet_admin'
  | 'order_staff'
  | 'price_manager';

export type AdminTabId =
  | 'topups'
  | 'orders'
  | 'catalog'
  | 'flash'
  | 'promo'
  | 'payments'
  | 'banners'
  | 'contacts'
  | 'sheets'
  | 'compare'
  | 'users'
  | 'updates'
  | 'guides'
  | 'tickets'
  | 'team'
  | 'audit';

export interface AdminRoleMeta {
  id: AdminRole;
  label: string;
  labelMm: string;
  descriptionMm: string;
  badgeColor: string;
  tabs: AdminTabId[];
  defaultTab: AdminTabId;
  allowedTelegramKinds: Array<'topup' | 'order' | 'support'>;
}

export const ALL_ADMIN_ROLES: AdminRole[] = [
  'super_admin',
  'owner',
  'wallet_admin',
  'order_staff',
  'price_manager',
];

const FULL_ADMIN_TABS: AdminTabId[] = [
  'topups',
  'orders',
  'catalog',
  'flash',
  'promo',
  'payments',
  'banners',
  'contacts',
  'sheets',
  'compare',
  'users',
  'updates',
  'guides',
  'tickets',
  'team',
  'audit',
];

export const ADMIN_ROLE_META: Record<AdminRole, AdminRoleMeta> = {
  super_admin: {
    id: 'super_admin',
    label: 'Super Admin',
    labelMm: 'Super Admin',
    descriptionMm:
      'အမြင့်ဆုံး ခွင့်ပြုချက် — Admin Passcode ပြောင်းလဲ/Reset လုပ်ခွင့် အပါအဝင် စနစ်တစ်ခုလုံး စီမံခန့်ခွဲခွင့်။',
    badgeColor: 'text-amber-200 border-amber-300/60 bg-amber-400/20',
    tabs: FULL_ADMIN_TABS,
    defaultTab: 'topups',
    allowedTelegramKinds: ['topup', 'order', 'support'],
  },
  owner: {
    id: 'owner',
    label: 'Owner Admin',
    labelMm: 'Owner Admin',
    descriptionMm:
      'Admin Passcode ပြောင်းလဲခြင်းမှလွဲ၍ ကျန်သည့် စနစ်အားလုံး (Orders, Wallet, Catalog, Staff, Audit) စီမံခန့်ခွဲခွင့်။',
    badgeColor: 'text-[#FACC15] border-[#FACC15]/45 bg-[#FACC15]/12',
    tabs: FULL_ADMIN_TABS,
    defaultTab: 'topups',
    allowedTelegramKinds: ['topup', 'order', 'support'],
  },
  wallet_admin: {
    id: 'wallet_admin',
    label: 'Wallet Admin',
    labelMm: 'Wallet ငွေဖြည့် Admin',
    descriptionMm: 'Wallet ငွေလွှဲပြေစာ စစ်ဆေးခြင်း (Processing / Approve / Reject) နှင့် ငွေဖြည့်ဆိုင်ရာ Support ဖြေကြားခွင့်သာ။',
    badgeColor: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/12',
    tabs: ['topups', 'tickets', 'audit'],
    defaultTab: 'topups',
    allowedTelegramKinds: ['topup', 'support'],
  },
  order_staff: {
    id: 'order_staff',
    label: 'Order Staff',
    labelMm: 'Game & Social Order Staff',
    descriptionMm: 'Game နှင့် Social Order များကို Processing / Completed / Refund ပြောင်းခွင့်နှင့် Support ဖြေကြားခွင့်သာ။',
    badgeColor: 'text-sky-300 border-sky-400/40 bg-sky-500/12',
    tabs: ['orders', 'tickets', 'audit'],
    defaultTab: 'orders',
    allowedTelegramKinds: ['order', 'support'],
  },
  price_manager: {
    id: 'price_manager',
    label: 'Price Manager',
    labelMm: 'ဈေးနှုန်း & Catalog Manager',
    descriptionMm: 'Game Item ဈေးနှုန်း၊ ပုံ၊ Banner၊ Flash Deal၊ Promo Code နှင့် Update သတင်းများ စီမံခွင့်သာ။',
    badgeColor: 'text-violet-300 border-violet-400/40 bg-violet-500/12',
    tabs: ['catalog', 'flash', 'promo', 'banners', 'updates', 'guides', 'compare', 'audit'],
    defaultTab: 'catalog',
    allowedTelegramKinds: [],
  },
};

export const BOOTSTRAP_SUPER_ADMIN_EMAILS: readonly string[] = [
  'evankumreng1965@gmail.com',
  'hjngameshop@gmail.com',
];

export const BOOTSTRAP_OWNER_EMAILS: readonly string[] = [
  'windking.kdev@gmail.com',
];

export function normalizeAdminEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function adminEmailToKey(email: string): string {
  return normalizeAdminEmail(email)
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 110);
}

export function isAdminRole(value: unknown): value is AdminRole {
  return (
    value === 'super_admin' ||
    value === 'owner' ||
    value === 'wallet_admin' ||
    value === 'order_staff' ||
    value === 'price_manager'
  );
}

export function isSuperAdminRole(role?: AdminRole | null): boolean {
  return role === 'super_admin';
}

export function isOwnerOrSuperAdmin(role?: AdminRole | null): boolean {
  return role === 'super_admin' || role === 'owner';
}

export function getAllowedTabsForRole(role: AdminRole): AdminTabId[] {
  return ADMIN_ROLE_META[role]?.tabs ?? ADMIN_ROLE_META.order_staff.tabs;
}

export function canRoleAccessTab(role: AdminRole, tab: AdminTabId): boolean {
  return getAllowedTabsForRole(role).includes(tab);
}

export function canRoleHandleTelegramKind(
  role: AdminRole,
  kind: 'topup' | 'order' | 'support'
): boolean {
  return ADMIN_ROLE_META[role].allowedTelegramKinds.includes(kind);
}

export interface AdminAllowlistEntry {
  emailKey: string;
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  addedByEmail?: string;
  addedByUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminAuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  targetType:
    | 'topup'
    | 'order'
    | 'catalog'
    | 'team'
    | 'ticket'
    | 'announcement'
    | 'payment'
    | 'banner'
    | 'promo'
    | 'flash'
    | 'user'
    | 'guide'
    | 'system';
  targetId: string;
  summary: string;
  source: 'dashboard' | 'telegram';
  createdAt: string;
}

export interface ActiveAdminProfile {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
}
