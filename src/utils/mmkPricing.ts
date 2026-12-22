export interface MmkMarkupTier {
  minMmk: number;
  maxMmk: number;
  markupMmk: number;
  label: string;
}

export const MMK_MARKUP_TIERS: MmkMarkupTier[] = [
  { minMmk: 0, maxMmk: 10_000, markupMmk: 250, label: '1,000 – 10,000 Ks → +250 Ks' },
  { minMmk: 10_001, maxMmk: 20_000, markupMmk: 500, label: '10,001 – 20,000 Ks → +500 Ks' },
  { minMmk: 20_001, maxMmk: 40_000, markupMmk: 800, label: '20,001 – 40,000 Ks → +800 Ks' },
  { minMmk: 40_001, maxMmk: 80_000, markupMmk: 1_000, label: '40,001 – 80,000 Ks → +1,000 Ks' },
  { minMmk: 80_001, maxMmk: 100_000, markupMmk: 1_500, label: '80,001 – 100,000 Ks → +1,500 Ks' },
  { minMmk: 100_001, maxMmk: 150_000, markupMmk: 1_500, label: '100,001 – 150,000 Ks → +1,500 Ks' },
  { minMmk: 150_001, maxMmk: 200_000, markupMmk: 2_000, label: '150,001 – 200,000 Ks → +2,000 Ks' },
  { minMmk: 200_001, maxMmk: 300_000, markupMmk: 2_500, label: '200,001 – 300,000 Ks → +2,500 Ks' },
  { minMmk: 300_001, maxMmk: 400_000, markupMmk: 4_000, label: '300,001 – 400,000 Ks → +4,000 Ks' },
  { minMmk: 400_001, maxMmk: 500_000, markupMmk: 7_000, label: '400,001 – 500,000 Ks → +7,000 Ks' },
  { minMmk: 500_001, maxMmk: 800_000, markupMmk: 9_000, label: '500,001 – 800,000 Ks → +9,000 Ks' },
  { minMmk: 800_001, maxMmk: 1_000_000, markupMmk: 15_000, label: '800,001 – 1,000,000 Ks → +15,000 Ks' },
  { minMmk: 1_000_001, maxMmk: Infinity, markupMmk: 25_000, label: '1,000,001 – 1,500,000+ Ks → +25,000 Ks' },
];

export function getMmkTierMarkup(mmkPrice: number): number {
  const clean = Math.max(0, Math.round(Number(mmkPrice) || 0));
  if (clean <= 10_000) return 250;
  if (clean <= 20_000) return 500;
  if (clean <= 40_000) return 800;
  if (clean <= 80_000) return 1_000;
  if (clean <= 100_000) return 1_500;
  if (clean <= 150_000) return 1_500;
  if (clean <= 200_000) return 2_000;
  if (clean <= 300_000) return 2_500;
  if (clean <= 400_000) return 4_000;
  if (clean <= 500_000) return 7_000;
  if (clean <= 800_000) return 9_000;
  if (clean <= 1_000_000) return 15_000;
  return 25_000;
}

export function calculateHjnPriceFromMmk(mmkPrice: number): number {
  const clean = Math.max(0, Math.round(Number(mmkPrice) || 0));
  if (clean <= 0) return 0;
  return Math.max(100, clean + getMmkTierMarkup(clean));
}

const KNOWN_SLUG_BY_GAME_ID: Record<string, string> = {
  mlbb: 'mlbb',
  pubg: 'pubg',
  hok: 'hok',
  freefire: 'freefire',
  roblox: 'roblox',
  mcgg: 'mcgg',
  mla: 'mla',
  pubg_new_state: 'pubg_new_state',
  htp: 'htp',
};

export function resolveMmkSlug(gameId: string, mmkSlug?: string): string {
  if (mmkSlug && mmkSlug.trim()) return mmkSlug.trim();
  if (KNOWN_SLUG_BY_GAME_ID[gameId]) return KNOWN_SLUG_BY_GAME_ID[gameId];
  return gameId.trim();
}

/**
 * Supplier URLs are kept strictly server-side (returned only by authenticated Admin APIs).
 * This helper returns an internal authenticated redirect endpoint so no supplier domain
 * appears in the public frontend JavaScript bundle.
 */
export function getMmkShopUrlForGame(gameId: string, mmkSlug?: string): string {
  const slug = resolveMmkSlug(gameId, mmkSlug);
  return `/api/admin/supplier-redirect?slug=${encodeURIComponent(slug)}`;
}
