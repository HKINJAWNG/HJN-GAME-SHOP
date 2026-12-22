/**
 * Fast client-side image compression before uploading banners, payment logos,
 * or product icons so mobile camera photos never exceed server size limits.
 */
export async function compressImageFileToDataUrl(
  file: File,
  options: { maxWidth?: number; maxHeight?: number; quality?: number; preferPng?: boolean } = {}
): Promise<string> {
  const { maxWidth = 1280, maxHeight = 1280, quality = 0.84, preferPng = false } = options;

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ပုံဖိုင် ဖတ်ယူ၍ မရပါ။'));
    reader.readAsDataURL(file);
  });

  // Skip compression if already compact and small
  if (file.size <= 220_000 && !file.type.includes('bmp')) {
    return rawDataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = img;
      if (!width || !height) {
        resolve(rawDataUrl);
        return;
      }

      const scale = Math.min(1, maxWidth / width, maxHeight / height);
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const outMime = preferPng || file.type === 'image/png' ? 'image/png' : 'image/webp';
      let encoded = canvas.toDataURL(outMime, quality);

      // If PNG is still oversized (> 1.4MB data URL), convert to WebP/JPEG for fast upload
      if (encoded.length > 1_400_000) {
        encoded = canvas.toDataURL('image/webp', 0.82);
      }
      if (encoded.length > 1_700_000) {
        encoded = canvas.toDataURL('image/jpeg', 0.8);
      }

      resolve(encoded.length < rawDataUrl.length || file.size > 1_500_000 ? encoded : rawDataUrl);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

/**
 * Guarantees a base64 image Data URL fits safely inside a Firestore mediaAssets
 * document (<= maxBytes, default 420,000 bytes) for instant cross-browser sync.
 */
export async function compressDataUrlForFirestore(
  dataUrl: string,
  maxBytes = 420_000
): Promise<{ dataUrl: string; mimeType: 'image/webp' | 'image/jpeg' | 'image/png' }> {
  const clean = (dataUrl || '').trim();
  const mimeMatch = clean.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,/i);
  const originalMime = mimeMatch?.[1]?.toLowerCase() === 'image/png' ? 'image/png' : 'image/jpeg';

  if (clean.length <= maxBytes && mimeMatch) {
    return {
      dataUrl: clean,
      mimeType:
        mimeMatch[1].toLowerCase() === 'image/webp'
          ? 'image/webp'
          : mimeMatch[1].toLowerCase() === 'image/png'
          ? 'image/png'
          : 'image/jpeg',
    };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const origW = img.width || 800;
      const origH = img.height || 800;
      const steps: Array<{ maxDim: number; quality: number; mime: 'image/webp' | 'image/jpeg' }> = [
        { maxDim: 1200, quality: 0.82, mime: 'image/webp' },
        { maxDim: 960, quality: 0.76, mime: 'image/webp' },
        { maxDim: 760, quality: 0.72, mime: 'image/webp' },
        { maxDim: 640, quality: 0.68, mime: 'image/jpeg' },
        { maxDim: 480, quality: 0.62, mime: 'image/jpeg' },
      ];

      let lastCandidate = clean;
      let lastMime: 'image/webp' | 'image/jpeg' = 'image/jpeg';

      for (const step of steps) {
        const scale = Math.min(1, step.maxDim / Math.max(origW, origH));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(origW * scale));
        canvas.height = Math.max(1, Math.round(origH * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const encoded = canvas.toDataURL(step.mime, step.quality);
        if (encoded.startsWith('data:image/')) {
          lastCandidate = encoded;
          lastMime = encoded.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
          if (encoded.length <= maxBytes) {
            resolve({ dataUrl: encoded, mimeType: lastMime });
            return;
          }
        }
      }

      if (lastCandidate.length <= maxBytes) {
        resolve({ dataUrl: lastCandidate, mimeType: originalMime === 'image/png' ? 'image/jpeg' : lastMime });
      } else {
        reject(new Error('ပုံဖိုင်အရွယ်အစား အလွန်ကြီးနေပါသည်။ ပိုသေးသော ပုံတစ်ပုံ ရွေးချယ်တင်ပေးပါ။'));
      }
    };
    img.onerror = () => reject(new Error('ပုံဖိုင်အား စစ်ဆေးဖတ်ယူ၍ မရပါ။'));
    img.src = clean;
  });
}

