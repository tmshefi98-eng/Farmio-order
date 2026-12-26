export const DEFAULT_SHOPS = [
  'Alavikuty',
  'AKR',
  'New',
  'Madeena',
  'GPAS',
  'Rotty',
  'Bonza',
  'Retails',
] as const;

export const MAX_CUSTOMER_NAME_LENGTH = 32;

export function normalizeCustomerName(raw: string): string {
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().replace(/\s+/g, ' ');
}

/**
 * Returns the deduplicated list of custom customer names (excluding defaults
 * and case-insensitive duplicates) while preserving original order.
 */
export function sanitizeCustomShops(
  rawCustomShops: unknown,
  defaultShops: readonly string[] = DEFAULT_SHOPS
): string[] {
  if (!Array.isArray(rawCustomShops)) return [];
  const seen = new Set(defaultShops.map((s) => s.toLowerCase()));
  const result: string[] = [];
  for (const entry of rawCustomShops) {
    if (typeof entry !== 'string') continue;
    const clean = normalizeCustomerName(entry);
    if (!clean || clean.length > MAX_CUSTOMER_NAME_LENGTH) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

/**
 * Merges the built-in 8 customers with any saved custom customers.
 */
export function getAllShops(
  customShops?: readonly string[],
  defaultShops: readonly string[] = DEFAULT_SHOPS
): string[] {
  const cleanCustom = sanitizeCustomShops(customShops, defaultShops);
  return [...defaultShops, ...cleanCustom];
}

/**
 * Validates a new customer name and prevents empty, overly long, or duplicate names.
 */
export function validateNewCustomerName(
  raw: string,
  existingShops: readonly string[]
): { ok: true; name: string } | { ok: false; error: string } {
  const name = normalizeCustomerName(raw);
  if (!name) {
    return { ok: false, error: 'Please enter a customer name.' };
  }
  if (name.length > MAX_CUSTOMER_NAME_LENGTH) {
    return {
      ok: false,
      error: `Customer name must be ${MAX_CUSTOMER_NAME_LENGTH} characters or fewer.`,
    };
  }
  const key = name.toLowerCase();
  if (existingShops.some((s) => normalizeCustomerName(s).toLowerCase() === key)) {
    return { ok: false, error: `"${name}" already exists in the customer list.` };
  }
  return { ok: true, name };
}

/**
 * Returns true if an order line is an unfinished draft that can be cleared by Clear Order.
 * Confirmed lines (explicitly confirmed or saved from OCR confirmation) are protected.
 */
export function isUnfinishedOrderLine(line: {
  source: 'manual' | 'ocr';
  confirmed?: boolean;
}): boolean {
  return line.source === 'manual' && !line.confirmed;
}

/**
 * Clears only the target customer's unfinished lines, leaving confirmed orders
 * and all other customers' orders untouched.
 */
export function clearCustomerUnfinishedLines<
  T extends { shop: string; source: 'manual' | 'ocr'; confirmed?: boolean },
>(lines: readonly T[], targetShop: string): { nextLines: T[]; cleared: number } {
  const nextLines: T[] = [];
  let cleared = 0;
  for (const line of lines) {
    if (line.shop === targetShop && isUnfinishedOrderLine(line)) {
      cleared += 1;
      continue;
    }
    nextLines.push(line);
  }
  return { nextLines, cleared };
}

export function isDefaultShop(
  name: string,
  defaultShops: readonly string[] = DEFAULT_SHOPS
): boolean {
  const key = normalizeCustomerName(name).toLowerCase();
  return defaultShops.some((s) => s.toLowerCase() === key);
}

export function validateRenameCustomerName(
  currentName: string,
  rawNewName: string,
  existingShops: readonly string[],
  defaultShops: readonly string[] = DEFAULT_SHOPS
): { ok: true; name: string } | { ok: false; error: string } {
  if (isDefaultShop(currentName, defaultShops)) {
    return { ok: false, error: 'Existing built-in customer names cannot be renamed.' };
  }
  const clean = normalizeCustomerName(rawNewName);
  if (!clean) {
    return { ok: false, error: 'Please enter a customer name.' };
  }
  if (clean.length > MAX_CUSTOMER_NAME_LENGTH) {
    return {
      ok: false,
      error: `Customer name must be ${MAX_CUSTOMER_NAME_LENGTH} characters or fewer.`,
    };
  }
  if (clean === currentName) {
    return { ok: false, error: 'Enter a different customer name to rename.' };
  }
  const newKey = clean.toLowerCase();
  const currentKey = normalizeCustomerName(currentName).toLowerCase();
  const duplicate = existingShops.some((s) => {
    const k = normalizeCustomerName(s).toLowerCase();
    return k === newKey && k !== currentKey;
  });
  if (duplicate) {
    return { ok: false, error: `"${clean}" already exists in the customer list.` };
  }
  return { ok: true, name: clean };
}

export function renameCustomCustomerInDays<
  TDay extends {
    lines: Array<{ shop: string }>;
    photos: Array<{ shop: string }>;
    updatedAt?: number;
  },
>(
  days: Record<string, TDay>,
  currentName: string,
  newName: string
): Record<string, TDay> {
  const nextDays: Record<string, TDay> = {};
  for (const [dateKey, day] of Object.entries(days)) {
    let changed = false;
    const nextLines = day.lines.map((line) => {
      if (line.shop === currentName) {
        changed = true;
        return { ...line, shop: newName };
      }
      return line;
    });
    const nextPhotos = day.photos.map((photo) => {
      if (photo.shop === currentName) {
        changed = true;
        return { ...photo, shop: newName };
      }
      return photo;
    });
    nextDays[dateKey] = changed
      ? { ...day, lines: nextLines, photos: nextPhotos, updatedAt: Date.now() }
      : day;
  }
  return nextDays;
}

export function deleteCustomCustomer(
  customShops: readonly string[] | undefined,
  targetName: string,
  defaultShops: readonly string[] = DEFAULT_SHOPS
): string[] {
  const cleanCustom = sanitizeCustomShops(customShops, defaultShops);
  if (isDefaultShop(targetName, defaultShops)) {
    return cleanCustom;
  }
  return cleanCustom.filter((s) => s !== targetName);
}

