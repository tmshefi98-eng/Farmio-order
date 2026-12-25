import {
  DAILY_SHEET_SHOPS,
  DAILY_SHEET_VEGETABLES,
  DailySheetVegetableSpec,
} from '../data/dailyOrderSheet';
import { DayRecord, ORDER_UNITS, OrderUnit, ShopName } from '../types/farmio';

export interface DailyOrderSheetRow {
  key: string;
  rowNumber: number;
  vegetable: string;
  malayalamName?: string;
  unit: OrderUnit;
  quantities: Record<ShopName, number>;
  manualLines: number;
  ocrLines: number;
  total: number;
  isFixedRow: boolean;
}

export interface DailyOrderSheetData {
  shops: readonly string[];
  rows: DailyOrderSheetRow[];
  shopLineCounts: Record<ShopName, number>;
  unitTotals: Record<OrderUnit, { byShop: Record<ShopName, number>; grand: number }>;
  totalLines: number;
  manualLines: number;
  ocrLines: number;
  activeShops: number;
}

function emptyShopRecord(shops: readonly string[]): Record<ShopName, number> {
  const rec: Record<ShopName, number> = {};
  for (const s of shops) {
    rec[s] = 0;
  }
  return rec;
}

function normalizeLookupKey(raw: string): string {
  return raw.toLowerCase().trim().replace(/\s+/g, ' ');
}

const FIXED_SPEC_BY_KEY = new Map<string, DailySheetVegetableSpec>();
for (const spec of DAILY_SHEET_VEGETABLES) {
  FIXED_SPEC_BY_KEY.set(normalizeLookupKey(spec.name), spec);
  for (const alias of spec.aliases) {
    const k = normalizeLookupKey(alias);
    if (!FIXED_SPEC_BY_KEY.has(k)) {
      FIXED_SPEC_BY_KEY.set(k, spec);
    }
  }
}

/**
 * Resolves an order's vegetable name to its canonical Daily Order Sheet vegetable name
 * if it matches any of the 60 fixed rows (exact or known alias). Otherwise returns trimmed raw name.
 */
export function resolveDailySheetVegetableName(rawName: string): string {
  const trimmed = rawName.trim();
  if (!trimmed) return '';
  const match = FIXED_SPEC_BY_KEY.get(normalizeLookupKey(trimmed));
  return match ? match.name : trimmed;
}

/**
 * Returns true if two vegetable names refer to the same Daily Order Sheet row.
 */
export function isSameDailySheetVegetable(a: string, b: string): boolean {
  const ka = normalizeLookupKey(resolveDailySheetVegetableName(a));
  const kb = normalizeLookupKey(resolveDailySheetVegetableName(b));
  return ka.length > 0 && ka === kb;
}

/**
 * Builds the complete Daily Order Sheet matrix containing:
 * - Exactly the 8 shop columns (Alavikuty, AKR, New, Madeena, GPAS, Rotty, Bonza, Retails)
 * - All 60 fixed vegetable rows in exact spelling and order (even when quantity is 0)
 * - Any additional non-zero ordered vegetables preserved cleanly after the fixed rows
 * - Separate unit rows/totals (Box, KG, PCS never mixed)
 */
export function buildDailyOrderSheet(day: DayRecord): DailyOrderSheetData {
  const shops = DAILY_SHEET_SHOPS;
  const shopSet = new Set<string>(shops);
  const shopLineCounts = emptyShopRecord(shops);
  const unitTotals: Record<OrderUnit, { byShop: Record<ShopName, number>; grand: number }> = {
    Box: { byShop: emptyShopRecord(shops), grand: 0 },
    KG: { byShop: emptyShopRecord(shops), grand: 0 },
    PCS: { byShop: emptyShopRecord(shops), grand: 0 },
  };

  let manualLines = 0;
  let ocrLines = 0;

  type UnitBucket = {
    unit: OrderUnit;
    malayalamName?: string;
    quantities: Record<ShopName, number>;
    manualLines: number;
    ocrLines: number;
    total: number;
  };

  // Fixed buckets indexed by canonical lowercase name
  const fixedBuckets = new Map<string, Map<OrderUnit, UnitBucket>>();
  for (const spec of DAILY_SHEET_VEGETABLES) {
    fixedBuckets.set(normalizeLookupKey(spec.name), new Map());
  }

  // Extra unmapped vegetables indexed by lowercase name
  const extraBuckets = new Map<
    string,
    { displayName: string; units: Map<OrderUnit, UnitBucket> }
  >();

  const lines = Array.isArray(day?.lines) ? day.lines : [];
  for (const line of lines) {
    if (!line || typeof line !== 'object' || typeof line.vegetable !== 'string') continue;
    if (!shopSet.has(line.shop) || !ORDER_UNITS.includes(line.unit)) continue;
    const rawVeg = line.vegetable.trim();
    if (!rawVeg) continue;
    const qty = Number(line.quantity) || 0;
    if (qty <= 0) continue;

    if (line.source === 'ocr') ocrLines += 1;
    else manualLines += 1;

    const fixedSpec = FIXED_SPEC_BY_KEY.get(normalizeLookupKey(rawVeg));
    let unitMap: Map<OrderUnit, UnitBucket>;
    if (fixedSpec) {
      unitMap = fixedBuckets.get(normalizeLookupKey(fixedSpec.name))!;
    } else {
      const extraKey = normalizeLookupKey(rawVeg);
      let extra = extraBuckets.get(extraKey);
      if (!extra) {
        extra = { displayName: rawVeg, units: new Map() };
        extraBuckets.set(extraKey, extra);
      }
      unitMap = extra.units;
    }

    let bucket = unitMap.get(line.unit);
    if (!bucket) {
      bucket = {
        unit: line.unit,
        malayalamName: line.malayalamName,
        quantities: emptyShopRecord(shops),
        manualLines: 0,
        ocrLines: 0,
        total: 0,
      };
      unitMap.set(line.unit, bucket);
    } else if (!bucket.malayalamName && line.malayalamName) {
      bucket.malayalamName = line.malayalamName;
    }

    if (line.source === 'ocr') bucket.ocrLines += 1;
    else bucket.manualLines += 1;

    bucket.quantities[line.shop] = Number((bucket.quantities[line.shop] + qty).toFixed(2));
    bucket.total = Number((bucket.total + qty).toFixed(2));

    shopLineCounts[line.shop] += 1;
    unitTotals[line.unit].byShop[line.shop] = Number(
      (unitTotals[line.unit].byShop[line.shop] + qty).toFixed(2)
    );
    unitTotals[line.unit].grand = Number((unitTotals[line.unit].grand + qty).toFixed(2));
  }

  const unitRank: Record<OrderUnit, number> = { Box: 0, KG: 1, PCS: 2 };
  const rows: DailyOrderSheetRow[] = [];
  let rowNumber = 1;

  for (const spec of DAILY_SHEET_VEGETABLES) {
    const unitMap = fixedBuckets.get(normalizeLookupKey(spec.name))!;
    if (unitMap.size === 0) {
      rows.push({
        key: `${normalizeLookupKey(spec.name)}__${spec.defaultUnit}`,
        rowNumber: rowNumber++,
        vegetable: spec.name,
        unit: spec.defaultUnit,
        quantities: emptyShopRecord(shops),
        manualLines: 0,
        ocrLines: 0,
        total: 0,
        isFixedRow: true,
      });
    } else {
      const sortedUnits = Array.from(unitMap.values()).sort(
        (a, b) => unitRank[a.unit] - unitRank[b.unit]
      );
      for (const bucket of sortedUnits) {
        rows.push({
          key: `${normalizeLookupKey(spec.name)}__${bucket.unit}`,
          rowNumber: rowNumber++,
          vegetable: spec.name,
          malayalamName: bucket.malayalamName,
          unit: bucket.unit,
          quantities: bucket.quantities,
          manualLines: bucket.manualLines,
          ocrLines: bucket.ocrLines,
          total: bucket.total,
          isFixedRow: true,
        });
      }
    }
  }

  const extraSorted = Array.from(extraBuckets.values()).sort((a, b) =>
    a.displayName.localeCompare(b.displayName)
  );
  for (const extra of extraSorted) {
    const sortedUnits = Array.from(extra.units.values()).sort(
      (a, b) => unitRank[a.unit] - unitRank[b.unit]
    );
    for (const bucket of sortedUnits) {
      rows.push({
        key: `extra__${normalizeLookupKey(extra.displayName)}__${bucket.unit}`,
        rowNumber: rowNumber++,
        vegetable: extra.displayName,
        malayalamName: bucket.malayalamName,
        unit: bucket.unit,
        quantities: bucket.quantities,
        manualLines: bucket.manualLines,
        ocrLines: bucket.ocrLines,
        total: bucket.total,
        isFixedRow: false,
      });
    }
  }

  const activeShops = shops.filter((s) => shopLineCounts[s] > 0).length;

  return {
    shops,
    rows,
    shopLineCounts,
    unitTotals,
    totalLines: manualLines + ocrLines,
    manualLines,
    ocrLines,
    activeShops,
  };
}

export function formatDailySheetWhatsApp(
  day: DayRecord,
  sheet: DailyOrderSheetData
): string {
  const lines: string[] = [];
  lines.push(`*FARMIO ORDER — ${day.date}*`);
  if (day.dayNote?.trim()) lines.push(`Dispatch note: ${day.dayNote.trim()}`);
  lines.push(
    `Orders: ${sheet.manualLines} manual, ${sheet.ocrLines} OCR · ${sheet.activeShops}/${sheet.shops.length} shops`
  );
  lines.push('');

  for (const row of sheet.rows) {
    if (row.total <= 0) continue;
    const shopParts = sheet.shops
      .filter((s) => (row.quantities[s] ?? 0) > 0)
      .map((s) => `${s}:${row.quantities[s]}`);
    lines.push(`• ${row.vegetable} — *${row.total} ${row.unit}*  [${shopParts.join(', ')}]`);
  }

  lines.push('');
  lines.push('*Grand Total (by unit)*');
  for (const u of ORDER_UNITS) {
    lines.push(`- ${u}: ${sheet.unitTotals[u].grand || 0} ${u}`);
  }
  return lines.join('\n');
}
