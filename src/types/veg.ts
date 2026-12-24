export type VegCategory =
  | 'leafy'
  | 'roots'
  | 'daily'
  | 'gourds'
  | 'aromatics'
  | 'fruits';

export type OrderUnit = 'kg' | 'g' | 'bunch' | 'pcs' | 'pack' | 'box' | 'dozen';

export type SlipKind = 'handwritten' | 'bill' | 'produce';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';

export type AppTab = 'today' | 'catalog' | 'slips' | 'history';

export interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  unit: OrderUnit;
  category: VegCategory;
  unitPrice?: number;
  note?: string;
  vendor?: string;
  checked: boolean;
  photoDataUrl?: string;
  createdAt: number;
}

export interface SlipPhoto {
  id: string;
  dataUrl: string;
  caption: string;
  kind: SlipKind;
  billAmount?: number;
  createdAt: number;
}

export interface DailyOrder {
  date: string; // YYYY-MM-DD
  items: OrderItem[];
  slips: SlipPhoto[];
  orderNote?: string;
  updatedAt: number;
}

export interface CatalogItem {
  id: string;
  name: string;
  category: VegCategory;
  defaultUnit: OrderUnit;
  defaultQty: number;
  typicalPrice?: number;
  note?: string;
}

export interface AppSettings {
  currency: CurrencyCode;
  defaultVendor: string;
}

export interface AppStoreData {
  version: 1;
  orders: Record<string, DailyOrder>;
  catalog: CatalogItem[];
  settings: AppSettings;
}

export const CATEGORY_LABELS: Record<VegCategory, string> = {
  daily: 'Daily Staples',
  leafy: 'Leafy & Herbs',
  roots: 'Roots & Tubers',
  gourds: 'Gourds & Pods',
  aromatics: 'Aromatics',
  fruits: 'Market Fruits',
};

export const CATEGORY_ORDER: VegCategory[] = [
  'daily',
  'leafy',
  'roots',
  'gourds',
  'aromatics',
  'fruits',
];

export const UNITS: OrderUnit[] = ['kg', 'g', 'bunch', 'pcs', 'pack', 'box', 'dozen'];

export const UNIT_LABELS: Record<OrderUnit, string> = {
  kg: 'kg',
  g: 'g',
  bunch: 'bunch',
  pcs: 'pcs',
  pack: 'pack',
  box: 'box',
  dozen: 'dozen',
};

export const UNIT_STEPS: Record<OrderUnit, number> = {
  kg: 0.5,
  g: 100,
  bunch: 1,
  pcs: 1,
  pack: 1,
  box: 1,
  dozen: 1,
};

export const SLIP_KIND_LABELS: Record<SlipKind, string> = {
  handwritten: 'Handwritten list',
  bill: 'Vendor bill',
  produce: 'Produce check',
};

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string }> = {
  INR: { symbol: '₹', label: 'INR (₹)' },
  USD: { symbol: '$', label: 'USD ($)' },
  EUR: { symbol: '€', label: 'EUR (€)' },
  GBP: { symbol: '£', label: 'GBP (£)' },
  AED: { symbol: 'AED ', label: 'AED' },
};
