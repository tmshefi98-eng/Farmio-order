import { createInitialStore } from '../data/seedCatalog';
import { AppStoreData, DailyOrder } from '../types/veg';

const STORAGE_KEY = 'daily_veg_orders_store_v1';

export function loadStore(): AppStoreData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialStore();
      saveStore(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppStoreData>;
    if (!parsed || typeof parsed !== 'object' || !parsed.orders || !parsed.catalog) {
      return createInitialStore();
    }
    return {
      version: 1,
      orders: parsed.orders,
      catalog: Array.isArray(parsed.catalog) ? parsed.catalog : [],
      settings: {
        currency: parsed.settings?.currency ?? 'INR',
        defaultVendor: parsed.settings?.defaultVendor ?? 'Morning Market',
      },
    };
  } catch {
    return createInitialStore();
  }
}

export function saveStore(data: AppStoreData): { ok: boolean; error?: string } {
  try {
    const serialized = JSON.stringify(data);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof DOMException && err.name === 'QuotaExceededError'
        ? 'Storage is full. Delete old slip photos to free space.'
        : 'Unable to save data locally on this device.';
    return { ok: false, error: message };
  }
}

export function estimateStorageBytes(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || '';
    return new Blob([raw]).size;
  } catch {
    return 0;
  }
}

export function ensureOrder(orders: Record<string, DailyOrder>, date: string): DailyOrder {
  return (
    orders[date] ?? {
      date,
      items: [],
      slips: [],
      orderNote: '',
      updatedAt: Date.now(),
    }
  );
}

export function downloadJsonBackup(data: AppStoreData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `daily-veg-orders-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
