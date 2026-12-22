import { doc, getDoc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { db } from '../firebase';

export const MEDIA_ASSET_PREFIX = 'media://asset/';

const mediaMemoryCache = new Map<string, string>();
const mediaInFlight = new Map<string, Promise<string | null>>();

export function isMediaAssetRef(url?: string | null): boolean {
  return Boolean(url && typeof url === 'string' && url.startsWith(MEDIA_ASSET_PREFIX));
}

export function extractMediaAssetId(url?: string | null): string | null {
  if (!isMediaAssetRef(url) || !url) return null;
  const raw = url.slice(MEDIA_ASSET_PREFIX.length).trim();
  return /^[a-zA-Z0-9_-]{2,128}$/.test(raw) ? raw : null;
}

export function primeMediaAssetCache(assetId: string, dataUrl: string): void {
  if (assetId && dataUrl) {
    mediaMemoryCache.set(assetId, dataUrl);
  }
}

export function getCachedMediaAssetUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const assetId = extractMediaAssetId(url);
  if (!assetId) return url;
  return mediaMemoryCache.get(assetId);
}

export async function fetchMediaAssetDataUrl(assetId: string): Promise<string | null> {
  const cached = mediaMemoryCache.get(assetId);
  if (cached) return cached;

  const existing = mediaInFlight.get(assetId);
  if (existing) return existing;

  const task = (async () => {
    try {
      const snap = await getDoc(doc(db, 'mediaAssets', assetId));
      if (!snap.exists()) return null;
      const dataUrl = String(snap.data()?.dataUrl || '');
      if (dataUrl.startsWith('data:image/')) {
        mediaMemoryCache.set(assetId, dataUrl);
        return dataUrl;
      }
      return null;
    } catch {
      return null;
    } finally {
      mediaInFlight.delete(assetId);
    }
  })();

  mediaInFlight.set(assetId, task);
  return task;
}

export function subscribeMediaAssetUrl(
  url: string,
  onResolve: (resolvedUrl: string | null) => void
): Unsubscribe {
  const assetId = extractMediaAssetId(url);
  if (!assetId) {
    onResolve(url || null);
    return () => undefined;
  }

  const cached = mediaMemoryCache.get(assetId);
  if (cached) {
    onResolve(cached);
  } else {
    void fetchMediaAssetDataUrl(assetId).then((found) => {
      if (found) onResolve(found);
    });
  }

  return onSnapshot(
    doc(db, 'mediaAssets', assetId),
    (snap) => {
      if (!snap.exists()) {
        onResolve(mediaMemoryCache.get(assetId) ?? null);
        return;
      }
      const dataUrl = String(snap.data()?.dataUrl || '');
      if (dataUrl.startsWith('data:image/')) {
        mediaMemoryCache.set(assetId, dataUrl);
        onResolve(dataUrl);
      }
    },
    () => {
      onResolve(mediaMemoryCache.get(assetId) ?? null);
    }
  );
}
