import { createInitialFarmioStore } from '../data/farmioSeed';
import {
  AttachedPhoto,
  DayRecord,
  FarmioStore,
  ORDER_UNITS,
  OrderLine,
  OrderUnit,
  SHOPS,
  ShopName,
  VegetableItem,
} from '../types/farmio';
import { getAllShops, sanitizeCustomShops } from './farmioShops';

const STORAGE_KEY = 'farmio_order_store_v2';
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const UNIT_SET = new Set<string>(ORDER_UNITS);
const PHOTO_SOURCES = new Set(['camera', 'gallery', 'whatsapp']);
const OCR_STATUSES = new Set(['pending', 'processing', 'reviewed', 'saved', 'error']);

export function validateAndNormalizeBackup(raw: unknown): FarmioStore {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid FARMIO backup JSON file.');
  }
  const parsed = raw as Record<string, unknown>;
  if (!parsed.days || typeof parsed.days !== 'object' || Array.isArray(parsed.days)) {
    throw new Error('Invalid FARMIO backup JSON file: missing daily records.');
  }
  if (!Array.isArray(parsed.vegetables)) {
    throw new Error('Invalid FARMIO backup JSON file: missing vegetables list.');
  }

  const customShops = sanitizeCustomShops(parsed.customShops, SHOPS);
  const shopSet = new Set<string>(getAllShops(customShops, SHOPS));

  const normalizedDays: Record<string, DayRecord> = {};
  for (const [dateKey, dayVal] of Object.entries(parsed.days as Record<string, unknown>)) {
    if (!DATE_KEY_RE.test(dateKey) || !dayVal || typeof dayVal !== 'object' || Array.isArray(dayVal)) {
      continue;
    }
    const d = dayVal as Record<string, unknown>;
    const lines: OrderLine[] = [];
    if (Array.isArray(d.lines)) {
      d.lines.forEach((entry, idx) => {
        if (!entry || typeof entry !== 'object') return;
        const l = entry as Record<string, unknown>;
        const shop = typeof l.shop === 'string' && shopSet.has(l.shop) ? (l.shop as ShopName) : null;
        const unit = typeof l.unit === 'string' && UNIT_SET.has(l.unit) ? (l.unit as OrderUnit) : null;
        const vegetable = typeof l.vegetable === 'string' ? l.vegetable.trim() : '';
        const quantity = Number(l.quantity);
        if (!shop || !unit || !vegetable || !Number.isFinite(quantity) || quantity <= 0) return;
        const item: OrderLine = {
          id: typeof l.id === 'string' && l.id ? l.id : `restored-line-${dateKey}-${idx}`,
          shop,
          vegetable,
          quantity: Number(quantity.toFixed(2)),
          unit,
          source: l.source === 'ocr' ? 'ocr' : 'manual',
          createdAt:
            typeof l.createdAt === 'number' && Number.isFinite(l.createdAt)
              ? l.createdAt
              : Date.now(),
        };
        if (typeof l.confirmed === 'boolean') {
          item.confirmed = l.confirmed;
        }
        if (typeof l.malayalamName === 'string' && l.malayalamName.trim()) {
          item.malayalamName = l.malayalamName.trim();
        }
        if (typeof l.note === 'string' && l.note.trim()) {
          item.note = l.note.trim();
        }
        if (typeof l.sourcePhotoId === 'string') {
          item.sourcePhotoId = l.sourcePhotoId;
        }
        lines.push(item);
      });
    }

    const photos: AttachedPhoto[] = [];
    if (Array.isArray(d.photos)) {
      d.photos.forEach((entry, idx) => {
        if (!entry || typeof entry !== 'object') return;
        const p = entry as Record<string, unknown>;
        const shop = typeof p.shop === 'string' && shopSet.has(p.shop) ? (p.shop as ShopName) : null;
        const dataUrl = typeof p.dataUrl === 'string' ? p.dataUrl.trim() : '';
        if (!shop || !/^data:image\/(jpeg|jpg|png|webp|gif|heic|heif);base64,/i.test(dataUrl)) return;
        const source =
          typeof p.source === 'string' && PHOTO_SOURCES.has(p.source)
            ? (p.source as AttachedPhoto['source'])
            : 'gallery';
        const ocrStatus =
          typeof p.ocrStatus === 'string' && OCR_STATUSES.has(p.ocrStatus)
            ? (p.ocrStatus as AttachedPhoto['ocrStatus'])
            : 'pending';
        const photo: AttachedPhoto = {
          id: typeof p.id === 'string' && p.id ? p.id : `restored-ph-${dateKey}-${idx}`,
          shop,
          dataUrl,
          source,
          ocrStatus,
          createdAt:
            typeof p.createdAt === 'number' && Number.isFinite(p.createdAt)
              ? p.createdAt
              : Date.now(),
        };
        if (typeof p.fileName === 'string') photo.fileName = p.fileName;
        if (p.ocrLanguage === 'ml' || p.ocrLanguage === 'en' || p.ocrLanguage === 'mixed') {
          photo.ocrLanguage = p.ocrLanguage;
        }
        if (typeof p.ocrRawText === 'string') photo.ocrRawText = p.ocrRawText;
        if (typeof p.ocrError === 'string') photo.ocrError = p.ocrError;
        photos.push(photo);
      });
    }

    normalizedDays[dateKey] = {
      date: dateKey,
      lines,
      photos,
      dayNote: typeof d.dayNote === 'string' ? d.dayNote : '',
      updatedAt:
        typeof d.updatedAt === 'number' && Number.isFinite(d.updatedAt) ? d.updatedAt : Date.now(),
    };
  }

  const normalizedVegetables: VegetableItem[] = [];
  parsed.vegetables.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const v = entry as Record<string, unknown>;
    const name = typeof v.name === 'string' ? v.name.trim() : '';
    if (!name) return;
    const defaultUnit =
      typeof v.defaultUnit === 'string' && UNIT_SET.has(v.defaultUnit)
        ? (v.defaultUnit as OrderUnit)
        : 'KG';
    const defaultQty = Number(v.defaultQty);
    const veg: VegetableItem = {
      id: typeof v.id === 'string' && v.id ? v.id : `restored-veg-${idx}`,
      name,
      defaultUnit,
      defaultQty: Number.isFinite(defaultQty) && defaultQty > 0 ? Number(defaultQty.toFixed(2)) : 1,
    };
    if (typeof v.malayalamName === 'string' && v.malayalamName.trim()) {
      veg.malayalamName = v.malayalamName.trim();
    }
    normalizedVegetables.push(veg);
  });

  if (normalizedVegetables.length === 0) {
    throw new Error('Invalid FARMIO backup JSON file: no valid vegetables found.');
  }

  return {
    version: 2,
    days: normalizedDays,
    vegetables: normalizedVegetables,
    customShops: customShops.length > 0 ? customShops : undefined,
    lastBackupAt: Date.now(),
  };
}

export function loadFarmioStore(): FarmioStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialFarmioStore();
      saveFarmioStore(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<FarmioStore>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.days ||
      typeof parsed.days !== 'object' ||
      Array.isArray(parsed.days) ||
      !Array.isArray(parsed.vegetables)
    ) {
      return createInitialFarmioStore();
    }
    const safeDays: Record<string, DayRecord> = {};
    for (const [dateKey, dayVal] of Object.entries(parsed.days as Record<string, unknown>)) {
      if (!dayVal || typeof dayVal !== 'object' || Array.isArray(dayVal)) continue;
      const d = dayVal as Partial<DayRecord>;
      safeDays[dateKey] = {
        date: typeof d.date === 'string' && d.date ? d.date : dateKey,
        lines: Array.isArray(d.lines) ? d.lines : [],
        photos: Array.isArray(d.photos) ? d.photos : [],
        dayNote: typeof d.dayNote === 'string' ? d.dayNote : '',
        updatedAt:
          typeof d.updatedAt === 'number' && Number.isFinite(d.updatedAt) ? d.updatedAt : Date.now(),
      };
    }
    const customShops = sanitizeCustomShops(parsed.customShops, SHOPS);
    return {
      version: 2,
      days: safeDays,
      vegetables: parsed.vegetables,
      customShops: customShops.length > 0 ? customShops : undefined,
      lastBackupAt: parsed.lastBackupAt,
    };
  } catch {
    return createInitialFarmioStore();
  }
}

export function saveFarmioStore(store: FarmioStore): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof DOMException && err.name === 'QuotaExceededError'
        ? 'Local storage is full. Export a backup and delete old handwritten photos to free space.'
        : 'Unable to save orders locally on this device.';
    return { ok: false, error: message };
  }
}

export function ensureDayRecord(days: Record<string, DayRecord>, date: string): DayRecord {
  const existing = days?.[date];
  if (!existing || typeof existing !== 'object') {
    return {
      date,
      lines: [],
      photos: [],
      dayNote: '',
      updatedAt: Date.now(),
    };
  }
  if (Array.isArray(existing.lines) && Array.isArray(existing.photos)) {
    return existing;
  }
  return {
    ...existing,
    date: typeof existing.date === 'string' && existing.date ? existing.date : date,
    lines: Array.isArray(existing.lines) ? existing.lines : [],
    photos: Array.isArray(existing.photos) ? existing.photos : [],
    dayNote: typeof existing.dayNote === 'string' ? existing.dayNote : '',
    updatedAt:
      typeof existing.updatedAt === 'number' && Number.isFinite(existing.updatedAt)
        ? existing.updatedAt
        : Date.now(),
  };
}

export function getFarmioStorageBytes(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || '';
    return new Blob([raw]).size;
  } catch {
    return 0;
  }
}

export function downloadFarmioBackup(store: FarmioStore): void {
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `FARMIO-ORDER-backup-${stamp}.json`;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Delay revocation so Android Chrome finishes reading the blob download.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
