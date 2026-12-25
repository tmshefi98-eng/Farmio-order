import { Check, Copy, Download, Printer, Search, Share2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DayRecord, ORDER_UNITS, OrderUnit, ShopName } from '../../types/farmio';
import {
  DailyOrderSheetData,
  formatDailySheetWhatsApp,
} from '../../utils/dailyOrderSheet';
import { formatFriendlyDate } from '../../utils/date';
import { formatQtyNumber } from '../../utils/farmioMatrix';
import { createFarmioXlsxFile, downloadFarmioXlsx } from '../../utils/xlsx';

interface ExcelSheetViewProps {
  selectedDate: string;
  day: DayRecord;
  sheet: DailyOrderSheetData;
  onUpdateDayNote: (note: string) => void;
  onSetCellQuantity: (
    vegetable: string,
    malayalamName: string | undefined,
    unit: OrderUnit,
    shop: ShopName,
    quantity: number
  ) => void;
  onToast: (msg: string) => void;
}

export function ExcelSheetView({
  selectedDate,
  day,
  sheet,
  onUpdateDayNote,
  onSetCellQuantity,
  onToast,
}: ExcelSheetViewProps) {
  const [unitFilter, setUnitFilter] = useState<'ALL' | OrderUnit>('ALL');
  const [search, setSearch] = useState('');
  const [orderedOnly, setOrderedOnly] = useState(false);
  const [editingCell, setEditingCell] = useState<{
    key: string;
    shop: ShopName;
    value: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sheet.rows.filter((r) => {
      if (unitFilter !== 'ALL' && r.unit !== unitFilter) return false;
      if (orderedOnly && r.total <= 0) return false;
      if (q) {
        const matchEn = r.vegetable.toLowerCase().includes(q);
        const matchMl = (r.malayalamName ?? '').toLowerCase().includes(q);
        if (!matchEn && !matchMl) return false;
      }
      return true;
    });
  }, [sheet.rows, unitFilter, orderedOnly, search]);

  const visibleUnits = useMemo<OrderUnit[]>(() => {
    if (unitFilter === 'ALL') return [...ORDER_UNITS];
    return [unitFilter];
  }, [unitFilter]);

  const handleExportXlsx = () => {
    downloadFarmioXlsx(day, sheet);
    onToast(`Downloaded FARMIO-ORDER-${selectedDate}.xlsx`);
  };

  const handlePrintPdf = () => {
    setEditingCell(null);
    window.print();
  };

  const handleShareXlsx = async () => {
    try {
      const file = createFarmioXlsxFile(day, sheet);
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `FARMIO ORDER — ${selectedDate}`,
          text: `Daily Order Sheet for ${selectedDate} (${sheet.shops.length} shops)`,
          files: [file],
        });
        return;
      }
      if (navigator.share) {
        await navigator.share({
          title: `FARMIO ORDER — ${selectedDate}`,
          text: formatDailySheetWhatsApp(day, sheet),
        });
        return;
      }
    } catch {
      // Fall back to direct download
    }
    downloadFarmioXlsx(day, sheet);
    onToast('Excel file downloaded — share it in WhatsApp, email, or Drive.');
  };

  const handleCopyText = async () => {
    const text = formatDailySheetWhatsApp(day, sheet);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopied(true);
    onToast('Copied consolidated summary');
    setTimeout(() => setCopied(false), 1600);
  };

  const commitCellEdit = (
    vegetable: string,
    malayalamName: string | undefined,
    unit: OrderUnit,
    shop: ShopName,
    raw: string
  ) => {
    const trimmed = raw.trim();
    const num = trimmed === '' ? 0 : Number(trimmed);
    if (Number.isFinite(num) && num >= 0) {
      onSetCellQuantity(vegetable, malayalamName, unit, shop, Number(num.toFixed(2)));
    }
    setEditingCell(null);
  };

  return (
    <div className="space-y-5">
      {/* Interactive Screen Header & Actions */}
      <div className="flex flex-wrap items-end justify-between gap-3 no-print">
        <div>
          <p className="text-xs font-medium text-[#4B5E50]">
            {formatFriendlyDate(selectedDate)} · {sheet.activeShops}/{sheet.shops.length} shops ·{' '}
            {sheet.rows.length} rows · {sheet.manualLines} manual · {sheet.ocrLines} OCR confirmed
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#142319]">
            Daily Order Sheet
          </h1>
          <p className="mt-1 text-sm text-[#4B5E50]">
            All {sheet.shops.length} shops and {sheet.rows.length} vegetable rows in one sheet. Formatted for single-page A4 Landscape black &amp; white Excel and PDF printing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#D7E3D9] bg-white px-3.5 text-sm font-medium text-[#142319] hover:bg-[#EAF2EC] whitespace-nowrap"
          >
            {copied ? (
              <Check className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleShareXlsx}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#D7E3D9] bg-white px-3.5 text-sm font-medium text-[#142319] hover:bg-[#EAF2EC] whitespace-nowrap"
          >
            <Share2 className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#142319] bg-white px-3.5 text-sm font-semibold text-[#142319] hover:bg-[#EAF2EC] whitespace-nowrap"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportXlsx}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#1B6B3A] px-4 text-sm font-semibold text-white hover:bg-[#14532D] whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download .xlsx</span>
          </button>
        </div>
      </div>

      {/* Screen Controls: Dispatch notes + Search + Unit filter (never hide rows from PDF/Excel) */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 no-print">
        <input
          type="text"
          value={day.dayNote ?? ''}
          onChange={(e) => onUpdateDayNote(e.target.value)}
          placeholder="Dispatch notes included in Excel header & A4 print..."
          aria-label="Dispatch notes"
          className="min-h-[42px] flex-1 rounded-xl border border-[#D7E3D9] bg-white px-3.5 text-sm text-[#142319] placeholder:text-[#6E8273] focus:border-[#1B6B3A] focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/15"
        />

        <div className="relative sm:w-56">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E8273]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter vegetables..."
            aria-label="Filter vegetables on sheet"
            className="min-h-[42px] w-full rounded-xl border border-[#D7E3D9] bg-white pl-9 pr-3 text-sm text-[#142319] placeholder:text-[#6E8273] focus:border-[#1B6B3A] focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOrderedOnly((v) => !v)}
            aria-pressed={orderedOnly}
            className={`min-h-[42px] rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
              orderedOnly
                ? 'border-[#1B6B3A] bg-[#E6F4EB] text-[#14532D]'
                : 'border-[#D7E3D9] bg-white text-[#4B5E50] hover:text-[#142319]'
            }`}
          >
            {orderedOnly ? 'Ordered only' : 'All 60+ rows'}
          </button>

          <div
            className="flex items-center gap-1 rounded-xl bg-[#EAF2EC] p-1"
            role="tablist"
            aria-label="Unit view filter"
          >
            {(['ALL', ...ORDER_UNITS] as const).map((u) => (
              <button
                key={u}
                type="button"
                role="tab"
                aria-selected={unitFilter === u}
                onClick={() => setUnitFilter(u)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  unitFilter === u
                    ? 'bg-white text-[#142319] shadow-xs'
                    : 'text-[#4B5E50] hover:text-[#142319]'
                }`}
              >
                {u === 'ALL' ? 'All units' : u}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Screen Table (No Print) */}
      <div className="no-print rounded-2xl border border-[#D7E3D9] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[#1B6B3A] text-white">
                <th className="border-r border-white/15 px-2.5 py-3 text-center font-mono text-xs font-semibold whitespace-nowrap w-10">
                  #
                </th>
                <th className="sticky left-0 z-10 bg-[#1B6B3A] border-r border-white/15 px-3 py-3 text-left font-display text-xs font-semibold whitespace-nowrap min-w-[165px]">
                  Vegetable
                </th>
                <th className="border-r border-white/15 px-2.5 py-3 text-center font-display text-xs font-semibold whitespace-nowrap w-14">
                  Unit
                </th>
                {sheet.shops.map((shop) => (
                  <th
                    key={shop}
                    className="border-r border-white/15 px-2.5 py-3 text-center font-display text-xs font-semibold whitespace-nowrap min-w-[84px]"
                  >
                    {shop}
                  </th>
                ))}
                <th className="px-3 py-3 text-center font-display text-xs font-bold whitespace-nowrap min-w-[82px] bg-[#14532D]">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D7E3D9]">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={sheet.shops.length + 4}
                    className="px-4 py-8 text-center text-sm text-[#4B5E50]"
                  >
                    No vegetable rows match the current filter.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, idx) => (
                  <tr
                    key={row.key}
                    className={idx % 2 === 1 ? 'bg-[#F4F8F4]/70' : 'bg-white'}
                  >
                    <td className="border-r border-[#D7E3D9] px-2 py-2 text-center font-mono text-xs text-[#6E8273] tabular-nums">
                      {row.rowNumber}
                    </td>
                    <td
                      className={`sticky left-0 z-10 border-r border-[#D7E3D9] px-3 py-2 font-medium text-[#142319] whitespace-nowrap ${
                        idx % 2 === 1 ? 'bg-[#F4F8F4]' : 'bg-white'
                      }`}
                    >
                      <span className="leading-tight">{row.vegetable}</span>
                      {row.ocrLines > 0 && (
                        <span className="ml-1.5 text-[10px] font-semibold text-[#1B6B3A]">
                          OCR
                        </span>
                      )}
                    </td>
                    <td className="border-r border-[#D7E3D9] px-2 py-2 text-center font-mono text-xs font-semibold text-[#4B5E50]">
                      {row.unit}
                    </td>
                    {sheet.shops.map((shop) => {
                      const val = row.quantities[shop] ?? 0;
                      const isEditing =
                        editingCell?.key === row.key && editingCell.shop === shop;
                      return (
                        <td
                          key={shop}
                          className="border-r border-[#D7E3D9] p-0 text-center"
                        >
                          {isEditing ? (
                            <input
                              type="number"
                              min="0"
                              step="any"
                              inputMode="decimal"
                              autoFocus
                              value={editingCell.value}
                              onChange={(e) =>
                                setEditingCell({ key: row.key, shop, value: e.target.value })
                              }
                              onBlur={() =>
                                commitCellEdit(
                                  row.vegetable,
                                  row.malayalamName,
                                  row.unit,
                                  shop,
                                  editingCell.value
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  commitCellEdit(
                                    row.vegetable,
                                    row.malayalamName,
                                    row.unit,
                                    shop,
                                    editingCell.value
                                  );
                                } else if (e.key === 'Escape') {
                                  setEditingCell(null);
                                }
                              }}
                              className="h-10 w-full bg-[#E6F4EB] px-1 text-center font-mono text-sm font-semibold tabular-nums text-[#142319] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#1B6B3A]"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingCell({
                                  key: row.key,
                                  shop,
                                  value: val > 0 ? String(val) : '',
                                })
                              }
                              aria-label={`${row.vegetable} for ${shop}: ${val || 0} ${row.unit}`}
                              className="min-h-[40px] w-full px-2 font-mono text-sm tabular-nums text-[#142319] transition-colors hover:bg-[#E6F4EB]/70"
                            >
                              {val > 0 ? (
                                formatQtyNumber(val)
                              ) : (
                                <span className="text-[#BCCDBD]">—</span>
                              )}
                            </button>
                          )}
                        </td>
                      );
                    })}
                    <td className="bg-[#E6F4EB] px-3 py-2 text-center font-mono text-sm font-bold tabular-nums text-[#14532D]">
                      {row.total > 0 ? formatQtyNumber(row.total) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="border-t-2 border-[#1B6B3A]">
              <tr className="bg-[#14532D] text-white">
                <td
                  colSpan={sheet.shops.length + 4}
                  className="px-3 py-1.5 font-display text-[11px] font-semibold tracking-wide"
                >
                  Grand Total section (Box, KG, and PCS kept separate)
                </td>
              </tr>
              {visibleUnits.map((unit) => (
                <tr key={unit} className="bg-[#EAF2EC]">
                  <td className="border-r border-[#D7E3D9] px-2 py-2 text-center font-mono text-xs text-[#4B5E50]" />
                  <td className="sticky left-0 z-10 bg-[#EAF2EC] border-r border-[#D7E3D9] px-3 py-2 font-display text-xs font-bold text-[#142319]">
                    Grand Total — {unit}
                  </td>
                  <td className="border-r border-[#D7E3D9] px-2 py-2 text-center font-mono text-xs font-semibold text-[#4B5E50]">
                    {unit}
                  </td>
                  {sheet.shops.map((shop) => (
                    <td
                      key={shop}
                      className="border-r border-[#D7E3D9] px-2 py-2 text-center font-mono text-xs font-bold tabular-nums text-[#142319]"
                    >
                      {(sheet.unitTotals[unit].byShop[shop] ?? 0) > 0
                        ? formatQtyNumber(sheet.unitTotals[unit].byShop[shop])
                        : '—'}
                    </td>
                  ))}
                  <td className="bg-[#D5E9DC] px-3 py-2 text-center font-mono text-xs font-bold tabular-nums text-[#14532D]">
                    {sheet.unitTotals[unit].grand > 0
                      ? formatQtyNumber(sheet.unitTotals[unit].grand)
                      : '0'}
                  </td>
                </tr>
              ))}
            </tfoot>
          </table>
        </div>
      </div>

      {/* Dedicated Single-Page Black & White A4 Landscape Print / PDF View */}
      <div className="hidden print-only daily-print-sheet" data-testid="daily-print-sheet">
        <div className="daily-print-header">
          <h1 className="daily-print-title">
            FARMIO ORDER — Daily Order Sheet ({day.date})
          </h1>
          <p className="daily-print-meta">
            {day.dayNote?.trim() ? `Note: ${day.dayNote.trim()} · ` : ''}
            Shops: {sheet.activeShops}/{sheet.shops.length} · Rows: {sheet.rows.length} · Units: Box / KG / PCS
          </p>
        </div>

        <table className="daily-print-table">
          <colgroup>
            <col style={{ width: '3%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '5%' }} />
            {sheet.shops.map((shop) => (
              <col key={shop} style={{ width: '8%' }} />
            ))}
            <col style={{ width: '10%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ textAlign: 'center' }}>#</th>
              <th style={{ textAlign: 'left' }}>Vegetable</th>
              <th style={{ textAlign: 'center' }}>Unit</th>
              {sheet.shops.map((shop) => (
                <th key={shop} style={{ textAlign: 'center' }}>
                  {shop}
                </th>
              ))}
              <th style={{ textAlign: 'center' }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((row) => (
              <tr key={row.key}>
                <td style={{ textAlign: 'center' }}>{row.rowNumber}</td>
                <td style={{ textAlign: 'left', fontWeight: row.total > 0 ? 700 : 400 }}>
                  {row.vegetable}
                </td>
                <td style={{ textAlign: 'center' }}>{row.unit}</td>
                {sheet.shops.map((shop) => {
                  const val = row.quantities[shop] ?? 0;
                  return (
                    <td key={shop} style={{ textAlign: 'center' }}>
                      {val > 0 ? formatQtyNumber(val) : ''}
                    </td>
                  );
                })}
                <td className="daily-print-total" style={{ textAlign: 'center' }}>
                  {row.total > 0 ? formatQtyNumber(row.total) : ''}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {ORDER_UNITS.map((unit, uIdx) => (
              <tr
                key={unit}
                className={`daily-print-gt-row ${uIdx === 0 ? 'daily-print-gt-first' : ''}`}
              >
                <td style={{ textAlign: 'center' }} />
                <td style={{ textAlign: 'left' }}>Grand Total — {unit}</td>
                <td style={{ textAlign: 'center' }}>{unit}</td>
                {sheet.shops.map((shop) => {
                  const v = sheet.unitTotals[unit].byShop[shop] ?? 0;
                  return (
                    <td key={shop} style={{ textAlign: 'center' }}>
                      {v > 0 ? formatQtyNumber(v) : ''}
                    </td>
                  );
                })}
                <td style={{ textAlign: 'center' }}>
                  {sheet.unitTotals[unit].grand > 0
                    ? formatQtyNumber(sheet.unitTotals[unit].grand)
                    : '0'}
                </td>
              </tr>
            ))}
          </tfoot>
        </table>

        <div className="daily-print-signatures">
          <div>Prepared by</div>
          <div>Packed / Checked by</div>
          <div>Dispatch Driver</div>
        </div>
      </div>

      <p className="text-xs text-[#4B5E50] no-print">
        <strong>Download .xlsx</strong> and <strong>Print / Save PDF</strong> always export all 8 shops and all vegetable rows on a single black &amp; white A4 Landscape page with live Excel <code>SUM</code> / <code>SUMIF</code> formulas, print area, narrow margins, and fit-to-one-page settings.
      </p>
    </div>
  );
}
