import { AppStoreData, CatalogItem, DailyOrder } from '../types/veg';
import { getRelativeDateKey, getTodayKey } from '../utils/date';

export const SEED_CATALOG: CatalogItem[] = [
  { id: 'cat-tomato', name: 'Tomato', category: 'daily', defaultUnit: 'kg', defaultQty: 2, typicalPrice: 40, note: 'Firm, ripe red' },
  { id: 'cat-onion', name: 'Red Onion', category: 'daily', defaultUnit: 'kg', defaultQty: 3, typicalPrice: 35, note: 'Medium, dry skin' },
  { id: 'cat-potato', name: 'Potato', category: 'roots', defaultUnit: 'kg', defaultQty: 3, typicalPrice: 30 },
  { id: 'cat-spinach', name: 'Spinach', category: 'leafy', defaultUnit: 'bunch', defaultQty: 2, typicalPrice: 20, note: 'Fresh green leaves' },
  { id: 'cat-coriander', name: 'Coriander', category: 'leafy', defaultUnit: 'bunch', defaultQty: 2, typicalPrice: 10 },
  { id: 'cat-chili', name: 'Green Chili', category: 'aromatics', defaultUnit: 'g', defaultQty: 200, typicalPrice: 0.1 },
  { id: 'cat-garlic', name: 'Garlic', category: 'aromatics', defaultUnit: 'g', defaultQty: 250, typicalPrice: 0.2 },
  { id: 'cat-ginger', name: 'Ginger', category: 'aromatics', defaultUnit: 'g', defaultQty: 250, typicalPrice: 0.16 },
  { id: 'cat-carrot', name: 'Carrot', category: 'roots', defaultUnit: 'kg', defaultQty: 1, typicalPrice: 50 },
  { id: 'cat-cauliflower', name: 'Cauliflower', category: 'daily', defaultUnit: 'pcs', defaultQty: 1, typicalPrice: 45, note: 'Tight white florets' },
  { id: 'cat-cabbage', name: 'Cabbage', category: 'daily', defaultUnit: 'pcs', defaultQty: 1, typicalPrice: 30 },
  { id: 'cat-cucumber', name: 'Cucumber', category: 'gourds', defaultUnit: 'kg', defaultQty: 1, typicalPrice: 40 },
  { id: 'cat-okra', name: 'Okra (Bhindi)', category: 'gourds', defaultUnit: 'g', defaultQty: 500, typicalPrice: 0.08, note: 'Tender pods' },
  { id: 'cat-brinjal', name: 'Brinjal', category: 'gourds', defaultUnit: 'kg', defaultQty: 1, typicalPrice: 45 },
  { id: 'cat-capsicum', name: 'Bell Pepper', category: 'daily', defaultUnit: 'g', defaultQty: 500, typicalPrice: 0.12 },
  { id: 'cat-mint', name: 'Mint', category: 'leafy', defaultUnit: 'bunch', defaultQty: 1, typicalPrice: 10 },
  { id: 'cat-lemon', name: 'Lemon', category: 'fruits', defaultUnit: 'pcs', defaultQty: 6, typicalPrice: 5 },
  { id: 'cat-spring-onion', name: 'Spring Onion', category: 'leafy', defaultUnit: 'bunch', defaultQty: 2, typicalPrice: 20 },
];

export function createInitialStore(): AppStoreData {
  const today = getTodayKey();
  const yesterday = getRelativeDateKey(-1);
  const now = Date.now();

  const todayOrder: DailyOrder = {
    date: today,
    orderNote: 'Morning pickup before 8:00 AM',
    updatedAt: now,
    slips: [],
    items: [
      {
        id: 'seed-t1',
        name: 'Tomato',
        quantity: 2.5,
        unit: 'kg',
        category: 'daily',
        unitPrice: 40,
        note: 'Firm, ripe red',
        checked: true,
        createdAt: now - 3600_000,
      },
      {
        id: 'seed-t2',
        name: 'Red Onion',
        quantity: 3,
        unit: 'kg',
        category: 'daily',
        unitPrice: 35,
        checked: true,
        createdAt: now - 3200_000,
      },
      {
        id: 'seed-t3',
        name: 'Spinach',
        quantity: 2,
        unit: 'bunch',
        category: 'leafy',
        unitPrice: 20,
        note: 'No yellow stems',
        checked: false,
        createdAt: now - 2800_000,
      },
      {
        id: 'seed-t4',
        name: 'Coriander',
        quantity: 2,
        unit: 'bunch',
        category: 'leafy',
        unitPrice: 10,
        checked: false,
        createdAt: now - 2400_000,
      },
      {
        id: 'seed-t5',
        name: 'Green Chili',
        quantity: 200,
        unit: 'g',
        category: 'aromatics',
        unitPrice: 0.1,
        checked: false,
        createdAt: now - 2000_000,
      },
      {
        id: 'seed-t6',
        name: 'Potato',
        quantity: 2,
        unit: 'kg',
        category: 'roots',
        unitPrice: 30,
        checked: false,
        createdAt: now - 1600_000,
      },
    ],
  };

  const yesterdayOrder: DailyOrder = {
    date: yesterday,
    orderNote: 'Regular kitchen restock',
    updatedAt: now - 86400_000,
    slips: [],
    items: [
      { id: 'seed-y1', name: 'Tomato', quantity: 2, unit: 'kg', category: 'daily', unitPrice: 38, checked: true, createdAt: now - 86400_000 },
      { id: 'seed-y2', name: 'Carrot', quantity: 1, unit: 'kg', category: 'roots', unitPrice: 50, checked: true, createdAt: now - 86000_000 },
      { id: 'seed-y3', name: 'Cauliflower', quantity: 1, unit: 'pcs', category: 'daily', unitPrice: 45, checked: true, createdAt: now - 85600_000 },
      { id: 'seed-y4', name: 'Lemon', quantity: 6, unit: 'pcs', category: 'fruits', unitPrice: 5, checked: true, createdAt: now - 85200_000 },
      { id: 'seed-y5', name: 'Garlic', quantity: 250, unit: 'g', category: 'aromatics', unitPrice: 0.2, checked: true, createdAt: now - 84800_000 },
    ],
  };

  return {
    version: 1,
    orders: {
      [today]: todayOrder,
      [yesterday]: yesterdayOrder,
    },
    catalog: SEED_CATALOG,
    settings: {
      currency: 'INR',
      defaultVendor: 'Morning Market',
    },
  };
}
