import { createInitialFarmioStore } from '../data/farmioSeed';
import { DayRecord, FarmioStore } from '../types/farmio';

const STORAGE_KEY = 'farmio_order_store_v2';

export function loadFarmioStore(): FarmioStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialFarmioStore();
      saveFarmioStore(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<FarmioStore>;
    if (!parsed || typeof parsed !== 'object' || !parsed.days || !Array.isArray(parsed.vegetables)) {
      return createInitialFarmioStore();
    }
    return {
      version: 2,
      days: parsed.days,
      vegetables: parsed.vegetables,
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
  return (
    days[date] ?? {
      date,
      lines: [],
      photos: [],
      dayNote: '',
      updatedAt: Date.now(),
    }
  );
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
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
