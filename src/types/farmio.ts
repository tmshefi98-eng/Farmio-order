export const SHOPS = [
  'Alavikuty',
  'AKR',
  'New',
  'Madeena',
  'GPAS',
  'Rotty',
  'Bonza',
  'Retails',
] as const;

export type DefaultShopName = (typeof SHOPS)[number];
export type ShopName = string;

export const ORDER_UNITS = ['Box', 'KG', 'PCS'] as const;

export type OrderUnit = (typeof ORDER_UNITS)[number];

export type PhotoSource = 'camera' | 'gallery' | 'whatsapp';

export type AppTab = 'orders' | 'ocr' | 'excel' | 'vegetables' | 'backup';

export interface VegetableItem {
  id: string;
  name: string;
  malayalamName?: string;
  defaultUnit: OrderUnit;
  defaultQty: number;
}

export interface OrderLine {
  id: string;
  shop: ShopName;
  vegetable: string;
  malayalamName?: string;
  quantity: number;
  unit: OrderUnit;
  note?: string;
  source: 'manual' | 'ocr';
  /** True for confirmed orders (including OCR-confirmed lines); protected from Clear Order */
  confirmed?: boolean;
  sourcePhotoId?: string;
  createdAt: number;
}

export interface AttachedPhoto {
  id: string;
  shop: ShopName;
  dataUrl: string;
  source: PhotoSource;
  fileName?: string;
  ocrStatus: 'pending' | 'processing' | 'reviewed' | 'saved' | 'error';
  ocrLanguage?: 'ml' | 'en' | 'mixed';
  ocrRawText?: string;
  ocrError?: string;
  createdAt: number;
}

export interface OcrDraftItem {
  id: string;
  selected: boolean;
  vegetable: string;
  malayalamName?: string;
  /** null when OCR could not read the quantity clearly (never guessed) */
  quantity: number | null;
  /** null when OCR could not read the unit clearly (must be picked before confirm) */
  unit: OrderUnit | null;
  confidence: 'high' | 'medium' | 'low';
  originalText?: string;
  matchedFromCatalog?: boolean;
  matchType?: 'exact' | 'alias' | 'fuzzy' | 'none';
  nameUnclear?: boolean;
  quantityUnclear?: boolean;
  unitUnclear?: boolean;
  needsReview?: boolean;
  reviewReason?: string;
}

export interface DayRecord {
  date: string; // YYYY-MM-DD
  lines: OrderLine[];
  photos: AttachedPhoto[];
  dayNote?: string;
  updatedAt: number;
}

export interface FarmioStore {
  version: 2;
  days: Record<string, DayRecord>;
  vegetables: VegetableItem[];
  /** User-added custom customer names persisted permanently alongside SHOPS */
  customShops?: string[];
  lastBackupAt?: number;
}

export const UNIT_STEPS: Record<OrderUnit, number> = {
  Box: 1,
  KG: 0.5,
  PCS: 1,
};

export const PHOTO_SOURCE_LABELS: Record<PhotoSource, string> = {
  camera: 'Camera',
  gallery: 'Gallery',
  whatsapp: 'WhatsApp',
};
