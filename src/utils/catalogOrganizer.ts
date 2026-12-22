export interface OrganizablePackage {
  id: string;
  section: string;
  label: string;
  priceMmk: number;
  costMmk?: number;
  iconUrl?: string;
  subLabel?: string;
  tag?: string;
  artType?: string;
  serverPrices?: Record<string, number>;
}

const SECTION_ORDER_BY_GAME: Record<string, string[]> = {
  mlbb: ['Pass များ', '2x Diamond', 'Diamond ပမာဏ'],
  pubg: ['UC ပမာဏ', 'WOW Coin', 'Pass များ'],
  hok: ['Card များ', 'Tokens'],
  freefire: ['Membership', 'Diamonds'],
  roblox: ['Robux'],
  mcgg: ['Pass များ', 'Diamonds'],
};

const MLBB_PASS_ORDER: Record<string, number> = {
  'pass:weekly': 1,
  'pass:weekly-elite': 2,
  'pass:monthly-epic': 3,
  'pass:twilight': 4,
};

function cleanBasicText(raw: string): string {
  return String(raw || '')
    .replace(/\u1025\u103a/g, 'ဉ်') // unify Myanmar ဥ် -> ဉ်
    .replace(/အပတ်စဥ်/g, 'Weekly')
    .replace(/အပတ်စဉ်/g, 'Weekly')
    .replace(/လစဥ်/g, 'Monthly')
    .replace(/လစဉ်/g, 'Monthly')
    .replace(/💎/g, ' diamond ')
    .replace(/,/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns a strict canonical match key for a package label so duplicates like
 * "600 Diamond" & "600 💎", "50 + 50 Diamond" & "FRC- 50*2",
 * "Weekly Elite" & "အပတ်စဥ် Elite" map to the exact same key, while
 * "14 💎" and "1412 Diamond" NEVER collide.
 */
export function canonicalPackageKey(gameId: string, rawLabel: string): string {
  const cleaned = cleanBasicText(rawLabel).toLowerCase();

  if (gameId === 'mlbb') {
    if (/weekly\s*pass/i.test(cleaned)) return 'pass:weekly';
    if (/weekly\s*elite/i.test(cleaned)) return 'pass:weekly-elite';
    if (/monthly\s*epic/i.test(cleaned)) return 'pass:monthly-epic';
    if (/twilight\s*pass/i.test(cleaned)) return 'pass:twilight';
    if (/starlight/i.test(cleaned)) return 'pass:starlight';

    // Double diamond / First recharge: "50 + 50 Diamond", "FRC- 50*2", "50x2"
    const frcMatch = cleaned.match(/(?:frc[\s-]*|double[\s-]*)?(\d+)\s*(?:\*|x)\s*2\b/i);
    if (frcMatch) return `2x:${Number(frcMatch[1])}`;
    const plusMatch = cleaned.match(/\b(\d+)\s*\+\s*(\d+)\b/);
    if (plusMatch && Number(plusMatch[1]) === Number(plusMatch[2])) {
      return `2x:${Number(plusMatch[1])}`;
    }

    // Standard diamond pack: strictly match single number + diamond (optional)
    const dmMatch = cleaned.match(/^(\d+)\s*(?:diamonds?|dm|dia)?$/i);
    if (dmMatch) return `num:${Number(dmMatch[1])}`;
  }

  if (gameId === 'pubg') {
    if (/elite\s*plus/i.test(cleaned)) return 'pass:elite-plus-100';
    if (/elite\s*pass.*100/i.test(cleaned)) return 'pass:elite-100';
    if (/elite\s*pass.*50/i.test(cleaned)) return 'pass:elite-50';
    if (/mythic\s*emblem/i.test(cleaned)) return 'pass:mythic-emblem';
    if (/material/i.test(cleaned)) return 'pass:materials';

    const wowMatch = cleaned.match(/^(\d+)\s*wow/i);
    if (wowMatch) return `wow:${Number(wowMatch[1])}`;
    const ucMatch = cleaned.match(/^(\d+)\s*uc$/i);
    if (ucMatch) return `uc:${Number(ucMatch[1])}`;
  }

  if (gameId === 'hok') {
    if (/weekly\s*card\s*plus/i.test(cleaned)) return 'pass:weekly-card-plus';
    if (/weekly\s*card/i.test(cleaned)) return 'pass:weekly-card';
    const tokMatch = cleaned.match(/^(\d+)\s*tokens?$/i);
    if (tokMatch) return `token:${Number(tokMatch[1])}`;
  }

  if (gameId === 'freefire') {
    if (/weekly\s*membership/i.test(cleaned)) return 'pass:weekly-membership';
    if (/monthly\s*membership/i.test(cleaned)) return 'pass:monthly-membership';
    const ffMatch = cleaned.match(/^(\d+)\s*(?:diamonds?|dm)?$/i);
    if (ffMatch) return `num:${Number(ffMatch[1])}`;
  }

  if (gameId === 'roblox') {
    const rbxMatch = cleaned.match(/^(\d+)\s*robux$/i);
    if (rbxMatch) return `robux:${Number(rbxMatch[1])}`;
  }

  return cleaned.replace(/[^a-z0-9]+/g, '');
}

/**
 * Checks whether two package labels strictly refer to the same product
 * (no naive substring `includes()` that lets "14" falsely match "1412").
 */
export function labelsStrictlyMatch(gameId: string, a: string, b: string): boolean {
  const keyA = canonicalPackageKey(gameId, a);
  const keyB = canonicalPackageKey(gameId, b);
  return Boolean(keyA && keyB && keyA === keyB);
}

export function classifyPackageSection(
  gameId: string,
  label: string,
  fallbackSection: string
): string {
  const key = canonicalPackageKey(gameId, label);
  if (gameId === 'mlbb') {
    if (key.startsWith('pass:')) return 'Pass များ';
    if (key.startsWith('2x:')) return '2x Diamond';
    if (key.startsWith('num:')) return 'Diamond ပမာဏ';
  }
  if (gameId === 'pubg') {
    if (key.startsWith('pass:')) return 'Pass များ';
    if (key.startsWith('wow:')) return 'WOW Coin';
    if (key.startsWith('uc:')) return 'UC ပမာဏ';
  }
  if (gameId === 'hok') {
    if (key.startsWith('pass:')) return 'Card များ';
    if (key.startsWith('token:')) return 'Tokens';
  }
  if (gameId === 'freefire') {
    if (key.startsWith('pass:')) return 'Membership';
    if (key.startsWith('num:')) return 'Diamonds';
  }
  return fallbackSection || 'Packages';
}

export function normalizeDisplayLabel(gameId: string, rawLabel: string): string {
  const trimmed = String(rawLabel || '').trim();
  const key = canonicalPackageKey(gameId, trimmed);
  if (gameId === 'mlbb') {
    if (key === 'pass:weekly') return 'Weekly Pass';
    if (key === 'pass:weekly-elite') return 'Weekly Elite';
    if (key === 'pass:monthly-epic') return 'Monthly Epic';
    if (key === 'pass:twilight') return 'Twilight Pass';
    if (key.startsWith('2x:')) {
      const n = Number(key.slice(3));
      return `${n} + ${n} Diamond`;
    }
    if (key.startsWith('num:')) {
      return `${Number(key.slice(4))} Diamond`;
    }
  }
  return trimmed;
}

function isCorruptedScrapedPrice(gameId: string, pkg: OrganizablePackage): boolean {
  if (gameId === 'mlbb') {
    const key = canonicalPackageKey(gameId, pkg.label);
    if (key.startsWith('num:')) {
      const dmCount = Number(key.slice(4));
      const checkPrice = pkg.costMmk && pkg.costMmk > 0 ? pkg.costMmk : pkg.priceMmk;
      // Normal MLBB diamond cost is ~70–130 Ks per diamond. Anything > 350 Ks/diamond on >= 10 diamonds
      // is a bogus match from the old substring bug (e.g. "14 💎" matching "1412 Diamond").
      if (dmCount >= 10 && dmCount <= 100 && checkPrice / dmCount > 350) {
        return true;
      }
    }
  }
  return false;
}

function packageSortWeight(gameId: string, pkg: OrganizablePackage): [number, number, number] {
  const sectionOrder = SECTION_ORDER_BY_GAME[gameId] ?? [];
  const secIdx = sectionOrder.indexOf(pkg.section);
  const groupRank = secIdx >= 0 ? secIdx : sectionOrder.length + 1;

  const key = canonicalPackageKey(gameId, pkg.label);
  if (gameId === 'mlbb' && key.startsWith('pass:')) {
    return [groupRank, MLBB_PASS_ORDER[key] ?? 99, pkg.priceMmk];
  }
  if (key.startsWith('2x:')) {
    return [groupRank, Number(key.slice(3)) || 0, pkg.priceMmk];
  }
  if (key.startsWith('num:')) {
    return [groupRank, Number(key.slice(4)) || 0, pkg.priceMmk];
  }
  if (key.startsWith('uc:')) {
    return [groupRank, Number(key.slice(3)) || 0, pkg.priceMmk];
  }
  if (key.startsWith('wow:')) {
    return [groupRank, Number(key.slice(4)) || 0, pkg.priceMmk];
  }
  if (key.startsWith('token:')) {
    return [groupRank, Number(key.slice(6)) || 0, pkg.priceMmk];
  }
  if (key.startsWith('robux:')) {
    return [groupRank, Number(key.slice(6)) || 0, pkg.priceMmk];
  }
  return [groupRank, 0, pkg.priceMmk];
}

export function ensureUniquePackageIds<T extends { id: string }>(
  gameId: string,
  packages: T[]
): { packages: T[]; changed: boolean } {
  const usedIds = new Set<string>();
  let changed = false;
  let seq = 1;
  const deduped = packages.map((pkg) => {
    const rawId = typeof pkg.id === 'string' ? pkg.id.trim().slice(0, 52) : '';
    if (rawId && !usedIds.has(rawId)) {
      usedIds.add(rawId);
      if (rawId !== pkg.id) {
        changed = true;
        return { ...pkg, id: rawId };
      }
      return pkg;
    }
    const prefix = rawId ? rawId.slice(0, 48) : `${gameId}-pkg`;
    while (usedIds.has(`${prefix}-${seq}`)) {
      seq += 1;
    }
    const uniqueId = `${prefix}-${seq}`.slice(0, 60);
    seq += 1;
    usedIds.add(uniqueId);
    changed = true;
    return { ...pkg, id: uniqueId };
  });
  return { packages: deduped, changed };
}

export interface OrganizePackagesOptions {
  preserveOrder?: boolean;
  preserveLabels?: boolean;
}

/**
 * Deduplicates duplicate scraped items, drops corrupted substring-matched rows,
 * classifies every item into the exact MMK Game Shop section structure,
 * normalizes display labels, sorts sections & amounts ascending,
 * and guarantees strictly unique IDs.
 *
 * Pass `{ preserveOrder: true, preserveLabels: true }` for Admin-saved overrides
 * so manual drag-and-drop ordering and custom section/label edits stick reliably.
 */
export function sanitizeAndOrganizePackages<T extends OrganizablePackage>(
  gameId: string,
  packages: T[],
  options: OrganizePackagesOptions = {}
): { packages: T[]; changed: boolean } {
  const preserveOrder = Boolean(options.preserveOrder);
  const preserveLabels = Boolean(options.preserveLabels);
  let changed = false;

  if (preserveOrder && preserveLabels) {
    // Keep exact Admin order, custom sections, and custom labels — only enforce unique IDs.
    const { packages: uniquePkgs, changed: idsChanged } = ensureUniquePackageIds(gameId, packages);
    return { packages: uniquePkgs, changed: idsChanged };
  }

  const byKey = new Map<string, T>();
  const orderedKeys: string[] = [];

  for (const pkg of packages) {
    if (!preserveLabels && isCorruptedScrapedPrice(gameId, pkg)) {
      changed = true;
      continue;
    }
    const key = preserveLabels
      ? pkg.id || canonicalPackageKey(gameId, pkg.label)
      : canonicalPackageKey(gameId, pkg.label) || pkg.id;
    const cleanSection = preserveLabels
      ? pkg.section || 'Packages'
      : classifyPackageSection(gameId, pkg.label, pkg.section);
    const cleanLabel = preserveLabels
      ? pkg.label
      : normalizeDisplayLabel(gameId, pkg.label);
    const nextPkg: T =
      cleanSection !== pkg.section || cleanLabel !== pkg.label
        ? { ...pkg, section: cleanSection, label: cleanLabel }
        : pkg;

    if (cleanSection !== pkg.section || cleanLabel !== pkg.label) {
      changed = true;
    }

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, nextPkg);
      orderedKeys.push(key);
    } else {
      changed = true;
      // Prefer the original curated HJN item over auto-appended "-mmk-" duplicate,
      // while preserving any missing iconUrl or fresher non-zero costMmk.
      const existingIsAuto = existing.id.includes('-mmk-');
      const nextIsAuto = nextPkg.id.includes('-mmk-');
      const primary = existingIsAuto && !nextIsAuto ? nextPkg : existing;
      const secondary = primary === existing ? nextPkg : existing;
      byKey.set(key, {
        ...primary,
        ...(!primary.iconUrl && secondary.iconUrl ? { iconUrl: secondary.iconUrl } : {}),
        ...(primary.costMmk === undefined && secondary.costMmk !== undefined
          ? { costMmk: secondary.costMmk }
          : {}),
      });
    }
  }

  const dedupedList = orderedKeys.map((k) => byKey.get(k)!);
  if (!preserveOrder) {
    const beforeOrder = dedupedList.map((p) => p.id).join('|');
    dedupedList.sort((a, b) => {
      const [ga, na, pa] = packageSortWeight(gameId, a);
      const [gb, nb, pb] = packageSortWeight(gameId, b);
      if (ga !== gb) return ga - gb;
      if (na !== nb) return na - nb;
      return pa - pb;
    });
    if (dedupedList.map((p) => p.id).join('|') !== beforeOrder) {
      changed = true;
    }
  }

  const { packages: uniquePkgs, changed: idsChanged } = ensureUniquePackageIds(gameId, dedupedList);
  return { packages: uniquePkgs, changed: changed || idsChanged };
}
