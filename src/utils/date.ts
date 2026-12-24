export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function getRelativeDateKey(offsetDays: number, baseKey?: string): string {
  const base = baseKey ? parseDateKey(baseKey) : new Date();
  base.setDate(base.getDate() + offsetDays);
  return toDateKey(base);
}

export function getDateStripKeys(centerKey: string, daysBefore = 4, daysAfter = 3): string[] {
  const keys: string[] = [];
  for (let i = -daysBefore; i <= daysAfter; i++) {
    keys.push(getRelativeDateKey(i, centerKey));
  }
  return keys;
}

export function formatShortWeekday(key: string): string {
  const date = parseDateKey(key);
  return date.toLocaleDateString(undefined, { weekday: 'short' });
}

export function formatDayNumber(key: string): string {
  return String(parseDateKey(key).getDate());
}

export function formatFriendlyDate(key: string): string {
  const today = getTodayKey();
  const yesterday = getRelativeDateKey(-1, today);
  const tomorrow = getRelativeDateKey(1, today);
  const date = parseDateKey(key);
  const long = date.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  if (key === today) return `Today · ${long}`;
  if (key === yesterday) return `Yesterday · ${long}`;
  if (key === tomorrow) return `Tomorrow · ${long}`;
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatHistoryDate(key: string): string {
  const today = getTodayKey();
  const yesterday = getRelativeDateKey(-1, today);
  const date = parseDateKey(key);
  const full = date.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  if (key === today) return `Today · ${full}`;
  if (key === yesterday) return `Yesterday · ${full}`;
  return full;
}

export function formatTimeShort(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}
