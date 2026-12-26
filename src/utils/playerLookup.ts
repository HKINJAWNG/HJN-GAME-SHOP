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
  liveLookupAvailable?: boolean;
  notice?: string;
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
  _savedGameIds: SavedGameId[] = []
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

  try {
    const apiRes = await lookupPlayerProfileFromServer({
      gameId,
      playerId: cleanId,
      zoneId: cleanZone || undefined,
      serverRegion,
    });

    // Return ONLY authoritative live server response — never substitute cached/saved names as live IGNs.
    return apiRes;
  } catch (err) {
    return {
      found: false,
      error:
        err instanceof Error
          ? err.message
          : 'Player ID စစ်ဆေးရာတွင် ချိတ်ဆက်မှု မအောင်မြင်ပါ။',
    };
  }
}
