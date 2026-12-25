import { DayRecord, ORDER_UNITS, OrderUnit, SHOPS, ShopName } from '../types/farmio';

export interface MatrixRow {
  key: string;
  vegetable: string;
  malayalamName?: string;
  unit: OrderUnit;
  quantities: Record<ShopName, number>;
  manualLines: number;
  ocrLines: number;
  total: number;
}

export interface ConsolidatedMatrix {
  rows: MatrixRow[];
  shopLineCounts: Record<ShopName, number>;
  unitTotals: Record<OrderUnit, { byShop: Record<ShopName, number>; grand: number }>;
  totalLines: number;
  manualLines: number;
  ocrLines: number;
  activeShops: number;
}

function emptyShopRecord(shops: readonly string[] = SHOPS): Record<ShopName, number> {
  const rec: Record<ShopName, number> = {};
  for (const s of shops) {
    rec[s] = 0;
  }
  return rec;
}

/**
 * Consolidates all customers' orders (both manual and OCR-confirmed)
 * into a daily matrix. Quantities are grouped by (vegetable, unit) so Box, KG,
 * and PCS values are NEVER mixed together.
 */
export function buildConsolidatedMatrix(
  day: DayRecord,
  shops: readonly string[] = SHOPS
): ConsolidatedMatrix {
  const shopList = shops.length > 0 ? shops : SHOPS;
  const shopSet = new Set<string>(shopList);
  const rowMap = new Map<string, MatrixRow>();
  const shopLineCounts = emptyShopRecord(shopList);
  const unitTotals: Record<OrderUnit, { byShop: Record<ShopName, number>; grand: number }> = {
    Box: { byShop: emptyShopRecord(shopList), grand: 0 },
    KG: { byShop: emptyShopRecord(shopList), grand: 0 },
    PCS: { byShop: emptyShopRecord(shopList), grand: 0 },
  };
  let manualLines = 0;
  let ocrLines = 0;

  const lines = Array.isArray(day?.lines) ? day.lines : [];
  for (const line of lines) {
    if (!line || typeof line !== 'object' || typeof line.vegetable !== 'string') continue;
    if (!shopSet.has(line.shop) || !ORDER_UNITS.includes(line.unit)) continue;
    const cleanName = line.vegetable.trim();
    if (!cleanName) continue;
    const qty = Number(line.quantity) || 0;
    if (qty <= 0) continue;

    if (line.source === 'ocr') ocrLines += 1;
    else manualLines += 1;

    const key = `${cleanName.toLowerCase()}__${line.unit}`;
    let row = rowMap.get(key);
    if (!row) {
      row = {
        key,
        vegetable: cleanName,
        malayalamName: line.malayalamName,
        unit: line.unit,
        quantities: emptyShopRecord(shopList),
        manualLines: 0,
        ocrLines: 0,
        total: 0,
      };
      rowMap.set(key, row);
    } else if (!row.malayalamName && line.malayalamName) {
      row.malayalamName = line.malayalamName;
    }

    if (line.source === 'ocr') row.ocrLines += 1;
    else row.manualLines += 1;

    row.quantities[line.shop] = Number((row.quantities[line.shop] + qty).toFixed(2));
    row.total = Number((row.total + qty).toFixed(2));

    shopLineCounts[line.shop] += 1;
    unitTotals[line.unit].byShop[line.shop] = Number(
      (unitTotals[line.unit].byShop[line.shop] + qty).toFixed(2)
    );
    unitTotals[line.unit].grand = Number((unitTotals[line.unit].grand + qty).toFixed(2));
  }

  const unitRank: Record<OrderUnit, number> = { Box: 0, KG: 1, PCS: 2 };
  const rows = Array.from(rowMap.values()).sort((a, b) => {
    const nameCmp = a.vegetable.localeCompare(b.vegetable);
    if (nameCmp !== 0) return nameCmp;
    return unitRank[a.unit] - unitRank[b.unit];
  });

  const activeShops = shopList.filter((s) => shopLineCounts[s] > 0).length;

  return {
    rows,
    shopLineCounts,
    unitTotals,
    totalLines: manualLines + ocrLines,
    manualLines,
    ocrLines,
    activeShops,
  };
}

export function formatQtyNumber(value: number): string {
  if (!value) return '';
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/\.?0+$/, '');
}

export function formatConsolidatedWhatsApp(
  day: DayRecord,
  matrix: ConsolidatedMatrix,
  shops: readonly string[] = SHOPS
): string {
  const shopList = shops.length > 0 ? shops : SHOPS;
  const lines: string[] = [];
  lines.push(`*FARMIO ORDER — ${day.date}*`);
  if (day.dayNote?.trim()) lines.push(`Dispatch note: ${day.dayNote.trim()}`);
  lines.push(
    `Orders: ${matrix.manualLines} manual, ${matrix.ocrLines} OCR · ${matrix.activeShops}/${shopList.length} shops`
  );
  lines.push('');

  for (const row of matrix.rows) {
    const shopParts = shopList
      .filter((s) => (row.quantities[s] ?? 0) > 0)
      .map((s) => `${s}:${formatQtyNumber(row.quantities[s])}`);
    const ml = row.malayalamName ? ` (${row.malayalamName})` : '';
    lines.push(
      `• ${row.vegetable}${ml} — *${formatQtyNumber(row.total)} ${row.unit}*  [${shopParts.join(', ')}]`
    );
  }

  lines.push('');
  lines.push('*Grand Total (by unit)*');
  for (const u of ORDER_UNITS) {
    lines.push(`- ${u}: ${formatQtyNumber(matrix.unitTotals[u].grand) || '0'} ${u}`);
  }
  return lines.join('\n');
}

export function formatShopWhatsApp(day: DayRecord, shop: ShopName): string {
  const shopLines = day.lines.filter((l) => l.shop === shop);
  const out: string[] = [];
  out.push(`*FARMIO ORDER — ${shop}* (${day.date})`);
  if (day.dayNote?.trim()) out.push(`Dispatch note: ${day.dayNote.trim()}`);
  out.push('');
  if (shopLines.length === 0) {
    out.push('No items ordered.');
    return out.join('\n');
  }
  for (const line of shopLines) {
    const ml = line.malayalamName ? ` (${line.malayalamName})` : '';
    const note = line.note ? ` — ${line.note}` : '';
    out.push(`• ${line.vegetable}${ml}: *${formatQtyNumber(line.quantity)} ${line.unit}*${note}`);
  }
  return out.join('\n');
}
