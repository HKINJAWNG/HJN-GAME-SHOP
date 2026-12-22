export type VipTierId = 'bronze' | 'silver' | 'gold' | 'diamond';

export interface VipTierConfig {
  id: VipTierId;
  label: string;
  labelMm: string;
  minSpentMmk: number;
  pointsMultiplier: number;
  badgeColorClass: string;
  progressBarClass: string;
  accentHex: string;
  perkText: string;
  weeklyBonusSpins: number;
  vipBadgeTag: string;
}

export const VIP_TIERS: VipTierConfig[] = [
  {
    id: 'bronze',
    label: 'Bronze',
    labelMm: 'Bronze Member',
    minSpentMmk: 0,
    pointsMultiplier: 1,
    badgeColorClass: 'bg-amber-900/35 text-amber-200 border-amber-500/30',
    progressBarClass: 'from-amber-600 to-amber-400',
    accentHex: '#D97706',
    perkText: 'Standard Member · Daily Free Spin',
    weeklyBonusSpins: 0,
    vipBadgeTag: 'Starter Badge',
  },
  {
    id: 'silver',
    label: 'Silver',
    labelMm: 'Silver VIP',
    minSpentMmk: 50_000,
    pointsMultiplier: 1.2,
    badgeColorClass: 'bg-slate-400/20 text-slate-100 border-slate-300/40',
    progressBarClass: 'from-slate-400 to-slate-200',
    accentHex: '#CBD5E1',
    perkText: '+1 Weekly Spin Ticket · Silver Badge',
    weeklyBonusSpins: 1,
    vipBadgeTag: 'Silver Verified',
  },
  {
    id: 'gold',
    label: 'Gold',
    labelMm: 'Gold VIP',
    minSpentMmk: 200_000,
    pointsMultiplier: 1.5,
    badgeColorClass: 'bg-gold/20 text-gold border-gold/45',
    progressBarClass: 'from-amber-400 to-gold',
    accentHex: '#FACC15',
    perkText: '+2 Weekly Spin Tickets · Gold Badge',
    weeklyBonusSpins: 2,
    vipBadgeTag: 'Gold Priority',
  },
  {
    id: 'diamond',
    label: 'Diamond',
    labelMm: 'Diamond VIP',
    minSpentMmk: 500_000,
    pointsMultiplier: 2,
    badgeColorClass: 'bg-cyan-400/20 text-cyan-200 border-cyan-400/45',
    progressBarClass: 'from-cyan-400 via-sky-300 to-gold',
    accentHex: '#38BDF8',
    perkText: '+3 Weekly Spin Tickets · Priority Support',
    weeklyBonusSpins: 3,
    vipBadgeTag: 'Diamond Elite',
  },
];

export interface VipTierStatus {
  current: VipTierConfig;
  next: VipTierConfig | null;
  totalSpentMmk: number;
  remainingToNextMmk: number;
  progressPct: number;
}

export function getVipTierInfo(rawTotalSpentMmk?: number): VipTierStatus {
  const totalSpentMmk = Math.max(0, Math.round(Number(rawTotalSpentMmk) || 0));
  let currentIdx = 0;
  for (let i = 0; i < VIP_TIERS.length; i += 1) {
    if (totalSpentMmk >= VIP_TIERS[i].minSpentMmk) {
      currentIdx = i;
    }
  }
  const current = VIP_TIERS[currentIdx];
  const next = currentIdx < VIP_TIERS.length - 1 ? VIP_TIERS[currentIdx + 1] : null;
  if (!next) {
    return {
      current,
      next: null,
      totalSpentMmk,
      remainingToNextMmk: 0,
      progressPct: 100,
    };
  }
  const span = Math.max(1, next.minSpentMmk - current.minSpentMmk);
  const progressInsideTier = Math.max(0, totalSpentMmk - current.minSpentMmk);
  const progressPct = Math.min(100, Math.max(0, Math.round((progressInsideTier / span) * 100)));
  return {
    current,
    next,
    totalSpentMmk,
    remainingToNextMmk: Math.max(0, next.minSpentMmk - totalSpentMmk),
    progressPct,
  };
}
