export type GameCategory =
  | 'all'
  | 'moba'
  | 'battle-royale'
  | 'rpg'
  | 'fps'
  | 'sports-voucher'
  | 'social-app';

export type GameKind = 'game' | 'social';

export type SocialAppGroup = 'social' | 'live' | 'vpn-app';

export type GameSvgMotif =
  | 'ff'
  | 'hok'
  | 'efootball'
  | 'roblox'
  | 'steam'
  | 'arena';

export type ItemArtType =
  | 'weekly-pass'
  | 'twilight-pass'
  | 'diamond-small'
  | 'diamond-bag'
  | 'diamond-chest'
  | 'ff-diamond'
  | 'ff-membership'
  | 'uc-card'
  | 'uc-stack'
  | 'uc-crate'
  | 'royale-pass'
  | 'crystal'
  | 'welkin'
  | 'vp-pack'
  | 'cp-pack'
  | 'token-pack'
  | 'wildcore-pack'
  | 'ef-coin'
  | 'coin-pack'
  | 'robux-pack'
  | 'bond-pack'
  | 'voucher-pack';

export interface ItemPackage {
  id: string;
  section: string;
  label: string;
  subLabel: string;
  priceMmk: number;
  costMmk?: number;
  serverPrices?: Record<string, number>;
  artType: ItemArtType;
  iconUrl?: string;
  tag?: string;
}

export interface CatalogGameOverride {
  gameId: string;
  title: string;
  bannerSubtitle?: string;
  categoryLabel?: string;
  category?: Exclude<GameCategory, 'all'>;
  kind?: GameKind;
  imageUrl?: string;
  mmkSlug?: string;
  autoSyncMmk?: boolean;
  packages: ItemPackage[];
  updatedAt?: string;
}

export interface ServerOption {
  name: string;
  flag?: string;
}

export interface GameProduct {
  id: string;
  title: string;
  bannerSubtitle: string;
  category: Exclude<GameCategory, 'all'>;
  categoryLabel: string;
  kind?: GameKind;
  socialGroup?: SocialAppGroup;
  currencyName: string;
  deliveryNote: string;
  requiresZoneId: boolean;
  idLabel: string;
  zoneLabel?: string;
  idPlaceholder: string;
  zonePlaceholder?: string;
  serverOptions?: ServerOption[];
  imageUrl?: string;
  svgMotif?: GameSvgMotif;
  mmkSlug?: string;
  autoSyncMmk?: boolean;
  packages: ItemPackage[];
}

export interface PaymentProviderConfig {
  id: string;
  name: string;
  shortCode: string;
  logoUrl: string;
  accountName: string;
  accountNumber: string;
  etaText: string;
  available: boolean;
  sortOrder: number;
}

export interface HeroBannerConfig {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
  targetView?: 'games' | 'wallet' | 'platforms' | 'home';
  sortOrder: number;
}

export type SupportChannelIconType =
  | 'telegram'
  | 'channel'
  | 'viber'
  | 'phone'
  | 'facebook'
  | 'messenger'
  | 'website';

export interface SupportChannelConfig {
  id: string;
  name: string;
  handle: string;
  url: string;
  availability: string;
  iconType: SupportChannelIconType;
  actionText: string;
  visible: boolean;
  sortOrder: number;
}

export interface AndroidApkConfig {
  id: string;
  apkUrl: string;
  versionName: string;
  releaseNote?: string;
  fileName?: string;
  fileSizeMb?: number;
  iosDomain: string;
  updatedAt?: string;
  updatedByUid?: string;
}

export interface ShopSettings {
  id: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  pausedGameIds: string[];
  updatedAt?: string;
  updatedByUid?: string;
}

export interface SavedGameId {
  id: string;
  gameId: string;
  playerId: string;
  zoneId?: string;
  playerName?: string;
  label: string;
}

export interface UserAccount {
  name: string;
  phoneOrHandle: string;
  email: string;
  accountId: string;
  points: number;
  totalSpentMmk?: number;
  checkInStreak?: number;
  lastCheckInDayKey?: string;
  spinTickets?: number;
  lastLuckySpinDayKey?: string;
  passwordResetCode?: string;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  gameId: string;
  gameTitle: string;
  packageLabel: string;
  quantity: number;
  priceMmk: number;
  originalPriceMmk?: number;
  discountMmk?: number;
  promoCode?: string;
  voucherId?: string;
  voucherCode?: string;
  flashSaleId?: string;
  costMmk?: number;
  playerId: string;
  zoneId?: string;
  playerName?: string;
  serverRegion?: string;
  status: 'Delivered' | 'Processing' | 'Cancelled';
  cancelReason?: string;
  createdAt: string;
}

export interface WalletTransaction {
  id: string;
  accountId?: string;
  userName?: string;
  type: 'topup' | 'purchase';
  method: string;
  amountMmk: number;
  originalAmountMmk?: number;
  referenceCode: string;
  receiptName?: string;
  receiptPreviewUrl?: string;
  status: 'Pending' | 'Processing' | 'Completed' | 'Rejected' | 'Cancelled';
  rejectReason?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface AppNotificationMessage {
  id: string;
  kind:
    | 'wallet_pending'
    | 'wallet_approved'
    | 'order_processing'
    | 'order_completed'
    | 'points_redeemed'
    | 'ticket_replied'
    | 'daily_checkin'
    | 'lucky_spin';
  text: string;
  metaText?: string;
  relatedTxId?: string;
  createdAt: string;
}

export interface UpdateAnnouncement {
  id: string;
  type: 'news' | 'price_up' | 'price_down' | 'promotion';
  typeLabel: string;
  title: string;
  body: string;
  dateLabel: string;
}

export interface SupportTicket {
  id: string;
  uid?: string;
  orderId: string;
  category: string;
  contactInfo: string;
  message: string;
  status?: 'Open' | 'Replied' | 'Resolved';
  adminReply?: string;
  repliedByEmail?: string;
  repliedAt?: string;
  createdAt: string;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  weeklySpendMmk: number;
  monthlySpendMmk: number;
  updatedAt: string;
}

export interface InvitedFriendRecord {
  id: string;
  referrerUid: string;
  friendUid: string;
  friendName: string;
  status: 'Qualified' | 'In Progress' | 'Registered';
  totalPurchaseMmk: number;
  createdAt: string;
}

export interface PromoCodeRecord {
  code: string;
  discountType: 'fixed_mmk' | 'percent';
  discountValue: number;
  minOrderMmk: number;
  maxUses: number;
  usedCount: number;
  expiresAt?: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface VoucherRecord {
  id: string;
  uid: string;
  code: string;
  discountMmk: number;
  minOrderMmk: number;
  source: 'lucky_spin' | 'vip' | 'admin';
  spinId?: string;
  status: 'Active' | 'Used';
  usedOrderId?: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface LuckySpinFeedItem {
  spinId: string;
  maskedName: string;
  prizeId: LuckySpinPrizeId;
  prizeLabel: string;
  prizeType: LuckySpinPrizeType;
  prizeAmount: number;
  createdAt: string;
}

export interface FlashSaleRecord {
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
  createdAt?: string;
  updatedAt?: string;
}

export type LuckySpinPrizeId =
  | 'mmk_10'
  | 'mmk_50'
  | 'mmk_100'
  | 'mmk_300'
  | 'mmk_500'
  | 'mmk_1000'
  | 'ticket_3'
  // Legacy IDs preserved for historical spin logs
  | 'mmk_5000'
  | 'discount_500';

export type LuckySpinPrizeType = 'points' | 'wallet_mmk' | 'ticket' | 'voucher';

export interface LuckySpinPrize {
  id: LuckySpinPrizeId;
  label: string;
  shortLabel: string;
  subLabel: string;
  dotColor: string;
  prizeType: LuckySpinPrizeType;
  amount: number;
  weight: number;
  color: string;
  textColor: string;
  isTopPrize?: boolean;
  isRare?: boolean;
}

export const LUCKY_SPIN_PRIZES: readonly LuckySpinPrize[] = [
  {
    id: 'mmk_10',
    label: '10 Ks',
    shortLabel: '10',
    subLabel: '10 Ks Wallet',
    dotColor: '#FFFFFF',
    prizeType: 'wallet_mmk',
    amount: 10,
    weight: 320,
    color: '#141414',
    textColor: '#FFFFFF',
  },
  {
    id: 'mmk_50',
    label: '50 Ks',
    shortLabel: '50',
    subLabel: '50 Ks Wallet',
    dotColor: '#FDE047',
    prizeType: 'wallet_mmk',
    amount: 50,
    weight: 320,
    color: '#FACC15',
    textColor: '#050609',
  },
  {
    id: 'mmk_100',
    label: '100 Ks',
    shortLabel: '100',
    subLabel: '100 Ks Wallet',
    dotColor: '#CBD5E1',
    prizeType: 'wallet_mmk',
    amount: 100,
    weight: 300,
    color: '#1E1E24',
    textColor: '#F8FAFC',
  },
  {
    id: 'mmk_300',
    label: '300 Ks',
    shortLabel: '300',
    subLabel: '300 Ks Wallet (Rare)',
    dotColor: '#EAB308',
    prizeType: 'wallet_mmk',
    amount: 300,
    weight: 35,
    color: '#D4A017',
    textColor: '#050609',
    isRare: true,
  },
  {
    id: 'mmk_500',
    label: '500 Ks',
    shortLabel: '500',
    subLabel: '500 Ks Wallet (Rare)',
    dotColor: '#FACC15',
    prizeType: 'wallet_mmk',
    amount: 500,
    weight: 7,
    color: '#0D0E12',
    textColor: '#FACC15',
    isRare: true,
  },
  {
    id: 'mmk_1000',
    label: '1,000 Ks',
    shortLabel: '1000',
    subLabel: '1,000 Ks Wallet (Jackpot)',
    dotColor: '#FFF500',
    prizeType: 'wallet_mmk',
    amount: 1000,
    weight: 3,
    color: '#FFF500',
    textColor: '#050609',
    isTopPrize: true,
    isRare: true,
  },
  {
    id: 'ticket_3',
    label: '+3 Lucky Spin',
    shortLabel: '+3',
    subLabel: '3 Lucky Spin Tickets (Rare)',
    dotColor: '#FEF08A',
    prizeType: 'ticket',
    amount: 3,
    weight: 15,
    color: '#23232A',
    textColor: '#FDE047',
    isRare: true,
  },
] as const;

export interface LuckySpinRecord {
  uid: string;
  spinId: string;
  dayKey: string;
  mode: 'daily' | 'ticket';
  prizeId: LuckySpinPrizeId;
  prizeLabel: string;
  prizeType: LuckySpinPrizeType;
  prizeAmount: number;
  spunAt: string;
}

export type GuideCategoryKey = 'account' | 'wallet' | 'purchase';

export interface GuideStepItem {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  sortOrder: number;
}

export interface UserGuideConfig {
  id: 'main';
  welcomeImageUrl: string;
  welcomeTitle?: string;
  welcomeSubtitle?: string;
  guides: Record<GuideCategoryKey, GuideStepItem[]>;
  updatedAt?: string;
  updatedByUid?: string;
}

export type ChatSenderRole = 'user' | 'admin' | 'ai' | 'system';

export interface ChatMessageRecord {
  id: string;
  uid: string;
  senderRole: ChatSenderRole;
  senderName: string;
  text: string;
  imageUrl?: string;
  createdAt: string;
}

export interface ChatThreadRecord {
  uid: string;
  accountId: string;
  userName: string;
  lastMessageText: string;
  lastMessageType: 'text' | 'image';
  lastSenderRole: ChatSenderRole;
  unreadForAdmin: number;
  unreadForUser: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminChatPresence {
  online: boolean;
  statusText?: string;
  updatedByEmail?: string;
  updatedAt?: string;
}

