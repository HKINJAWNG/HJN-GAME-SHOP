import { SavedGameId } from '../types/shop';
import { lookupPlayerProfileFromServer } from '../services/authResetService';

export interface DoubleDiamondOffer {
  label: string;
  available: boolean;
}

export interface PlayerLookupResult {
  found: boolean;
  playerName?: string;
  regionLabel?: string;
  error?: string;
  source?: string;
  formatOnly?: boolean;
  isFirstRecharge?: boolean;
  doubleDiamonds?: DoubleDiamondOffer[];
  weeklyPassAvailable?: boolean;
  weeklyPassLimitNote?: string;
}

export async function lookupPlayerProfileAsync(
  gameId: string,
  playerId: string,
  zoneId?: string,
  requiresZoneId?: boolean,
  serverRegion?: string,
  savedGameIds: SavedGameId[] = []
): Promise<PlayerLookupResult> {
  const cleanId = playerId.trim();
  const cleanZone = (zoneId ?? '').trim();
  const isSocialService = gameId.startsWith('social-');

  if (isSocialService) {
    if (cleanId.length < 3) {
      return {
        found: false,
        error: 'Link, @Username, Email သို့မဟုတ် ID ကို အနည်းဆုံး ၃ လုံး ထည့်သွင်းပါ။',
      };
    }
    return {
      found: true,
      regionLabel: serverRegion ?? 'Global',
      source: 'social-format-verified',
      formatOnly: true,
    };
  }

  if (cleanId.length < 4) {
    return {
      found: false,
      error: 'Player Name စစ်ဆေးရန် ID အနည်းဆုံး ၄ လုံး ထည့်သွင်းပါ။',
    };
  }

  if (requiresZoneId && cleanZone.length < 2) {
    return {
      found: false,
      error: 'Server / Zone ID ကိုပါ ဖြည့်သွင်းပြီးမှ စစ်ဆေးပါ။',
    };
  }

  const savedMatch = savedGameIds.find(
    (item) =>
      item.gameId === gameId &&
      item.playerId.toLowerCase() === cleanId.toLowerCase() &&
      (!requiresZoneId || (item.zoneId ?? '').toLowerCase() === cleanZone.toLowerCase())
  );

  // For MLBB: ALWAYS query live server API so IGN, 2x Double Diamond eligibility, and Weekly Pass limit are authoritative
  try {
    const apiRes = await lookupPlayerProfileFromServer({
      gameId,
      playerId: cleanId,
      zoneId: cleanZone || undefined,
      serverRegion,
    });

    if (gameId === 'mlbb') {
      return apiRes;
    }

    // For non-MLBB games, reuse user's previously saved playerName if present, otherwise return formatOnly verified
    return {
      ...apiRes,
      playerName: apiRes.playerName || savedMatch?.playerName,
    };
  } catch (err) {
    if (gameId !== 'mlbb' && savedMatch?.playerName) {
      return {
        found: true,
        playerName: savedMatch.playerName,
        regionLabel: serverRegion ?? 'Global',
        source: 'saved-id',
      };
    }
    return {
      found: false,
      error:
        err instanceof Error
          ? err.message
          : 'Player ID စစ်ဆေးရာတွင် ချိတ်ဆက်မှု မအောင်မြင်ပါ။',
    };
  }
}
