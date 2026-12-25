export interface CompressOptions {
  maxDimension?: number;
  quality?: number;
  /** Light contrast boost to make faint pen/pencil handwriting clearer for OCR */
  enhanceContrast?: boolean;
}

function renderCompressed(img: HTMLImageElement, options: CompressOptions): string {
  const maxDimension = options.maxDimension ?? 1024;
  const quality = options.quality ?? 0.74;
  const enhanceContrast = options.enhanceContrast ?? false;

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width <= 0 || height <= 0) {
    throw new Error('Selected image has invalid dimensions.');
  }

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.max(1, Math.round((height / width) * maxDimension));
      width = maxDimension;
    } else {
      width = Math.max(1, Math.round((width / height) * maxDimension));
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image compressor on this browser.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  if (enhanceContrast) {
    ctx.filter = 'contrast(1.12) brightness(1.02)';
  }
  ctx.drawImage(img, 0, 0, width, height);
  ctx.filter = 'none';
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Estimates the raw decoded byte size of a base64 data URL without allocating a buffer.
 */
export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.max(0, Math.floor((base64.length * 3) / 4));
}

/**
 * Computes a fast deterministic fingerprint (SHA-256 when Web Crypto is available)
 * so duplicate photos never trigger redundant OCR API requests.
 */
export async function computeImageFingerprint(dataUrl: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(dataUrl);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below for restricted contexts
  }
  // Fast FNV-1a style fallback combined with length
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const step = Math.max(1, Math.floor(dataUrl.length / 4096));
  for (let i = 0; i < dataUrl.length; i += step) {
    const c = dataUrl.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `fnv-${dataUrl.length}-${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`;
}

function decodeImageFile(file: File): Promise<{ img: HTMLImageElement; rawDataUrl: string }> {
  return new Promise((resolve, reject) => {
    if (file.type && !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPEG, PNG, or WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => {
        const isHeic =
          /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name || '');
        reject(
          new Error(
            isHeic
              ? 'HEIC/HEIF photos are not supported by this browser. Please convert to JPEG/PNG or retake using Camera.'
              : 'The selected file could not be loaded as an image.'
          )
        );
      };
      img.onload = () => resolve({ img, rawDataUrl });
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function compressImageFile(
  file: File,
  options: CompressOptions = {}
): Promise<string> {
  const { img, rawDataUrl } = await decodeImageFile(file);
  try {
    return renderCompressed(img, options);
  } catch {
    return rawDataUrl;
  }
}

/**
 * Decodes a camera/gallery photo once and outputs both a compact stored thumbnail
 * and a fast, contrast-enhanced 1024px JPEG copy tuned for Malayalam & English OCR.
 */
export async function compressImageForDualUse(file: File): Promise<{
  storedDataUrl: string;
  ocrDataUrl: string;
  prepMs: number;
  imageBytes: number;
}> {
  const t0 = performance.now();
  const { img, rawDataUrl } = await decodeImageFile(file);
  try {
    const storedDataUrl = renderCompressed(img, { maxDimension: 800, quality: 0.68 });
    const ocrDataUrl = renderCompressed(img, {
      maxDimension: 1024,
      quality: 0.72,
      enhanceContrast: true,
    });
    return {
      storedDataUrl,
      ocrDataUrl,
      prepMs: Math.round(performance.now() - t0),
      imageBytes: estimateDataUrlBytes(ocrDataUrl),
    };
  } catch {
    return {
      storedDataUrl: rawDataUrl,
      ocrDataUrl: rawDataUrl,
      prepMs: Math.round(performance.now() - t0),
      imageBytes: estimateDataUrlBytes(rawDataUrl),
    };
  }
}

