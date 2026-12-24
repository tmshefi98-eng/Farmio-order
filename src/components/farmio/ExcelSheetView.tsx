import { Check, Copy, Download, Printer, Share2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DayRecord, ORDER_UNITS, OrderUnit, SHOPS, ShopName } from '../../types/farmio';
import { formatFriendlyDate } from '../../utils/date';
import {
  ConsolidatedMatrix,
  formatConsolidatedWhatsApp,
  formatQtyNumber,
} from '../../utils/farmioMatrix';
import { createFarmioXlsxFile, downloadFarmioXlsx } from '../../utils/xlsx';

interface ExcelSheetViewProps {
  selectedDate: string;
  day: DayRecord;
  matrix: ConsolidatedMatrix;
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
  matrix,
  onUpdateDayNote,
  onSetCellQuantity,
  onToast,
}: ExcelSheetViewProps) {
  const [unitFilter, setUnitFilter] = useState<'ALL' | OrderUnit>('ALL');
  const [editingCell, setEditingCell] = useState<{
    key: string;
    shop: ShopName;
    value: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const visibleRows = useMemo(() => {
    if (unitFilter === 'ALL') return matrix.rows;
    return matrix.rows.filter((r) => r.unit === unitFilter);
  }, [matrix.rows, unitFilter]);

  const visibleUnits = useMemo<OrderUnit[]>(() => {
    if (unitFilter === 'ALL') return [...ORDER_UNITS];
    return [unitFilter];
  }, [unitFilter]);

  const handleExportXlsx = () => {
    downloadFarmioXlsx(day, matrix);
    onToast(`Downloaded FARMIO-ORDER-${selectedDate}.xlsx`);
  };

  const handleShareXlsx = async () => {
    try {
      const file = createFarmioXlsxFile(day, matrix);
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `FARMIO ORDER — ${selectedDate}`,
          text: `Consolidated vegetable order sheet for ${selectedDate} (8 shops)`,
          files: [file],
        });
        return;
      }
      if (navigator.share) {
        await navigator.share({
          title: `FARMIO ORDER — ${selectedDate}`,
          text: formatConsolidatedWhatsApp(day, matrix),
        });
        return;
      }
    } catch {
      // Fall back to direct download
    }
    downloadFarmioXlsx(day, matrix);
    onToast('Excel file downloaded — share it in WhatsApp, email, or Drive.');
  };

  const handleCopyText = async () => {
    const text = formatConsolidatedWhatsApp(day, matrix);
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
      <div className="flex flex-wrap items-end justify-between gap-3 no-print">
        <div>
          <p className="text-xs font-medium text-[#4B5E50]">
            {formatFriendlyDate(selectedDate)} · {matrix.activeShops}/{SHOPS.length} shops ·{' '}
            {matrix.manualLines} manual · {matrix.ocrLines} OCR confirmed
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#142319]">
            Daily master Excel sheet
          </h1>
          <p className="mt-1 text-sm text-[#4B5E50]">
            Combines all 8 shops’ manual and confirmed OCR orders. Box, KG, and PCS stay in separate rows and totals.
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
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#D7E3D9] bg-white px-3.5 text-sm font-medium text-[#142319] hover:bg-[#EAF2EC] whitespace-nowrap"
          >
            <Printer className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
            <span>Print A4</span>
          </button>
          <button
            type="button"
            onClick={handleExportXlsx}
            disabled={matrix.rows.length === 0}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#1B6B3A] px-4 text-sm font-semibold text-white hover:bg-[#14532D] disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download .xlsx</span>
          </button>
        </div>
      </div>

      {/* Dispatch notes + Unit filter controls */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 no-print">
        <input
          type="text"
          value={day.dayNote ?? ''}
          onChange={(e) => onUpdateDayNote(e.target.value)}
          placeholder="Dispatch notes included in Excel header & A4 print..."
          aria-label="Dispatch notes"
          className="min-h-[42px] flex-1 rounded-xl border border-[#D7E3D9] bg-white px-3.5 text-sm text-[#142319] placeholder:text-[#6E8273] focus:border-[#1B6B3A] focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/15"
        />
        <div className="flex items-center gap-1 rounded-xl bg-[#EAF2EC] p-1 self-start sm:self-auto" role="tablist" aria-label="Unit view filter">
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

      {/* Print-only A4 Landscape Header */}
      <div className="hidden print-only mb-3 pb-2 border-b-2 border-[#1B6B3A]">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#1B6B3A]">
              FARMIO ORDER — Daily Consolidated Master Vegetable Sheet
            </h1>
            <p className="text-xs text-[#4B5E50]">
              Date: {day.date} · Active shops: {matrix.activeShops}/{SHOPS.length} · Lines:{' '}
              {matrix.totalLines} ({matrix.manualLines} manual, {matrix.ocrLines} OCR)
            </p>
            {day.dayNote?.trim() && (
              <p className="mt-0.5 text-xs italic text-[#142319]">
                Dispatch notes: {day.dayNote.trim()}
              </p>
            )}
          </div>
          <p className="text-xs font-mono text-[#4B5E50] whitespace-nowrap">A4 Landscape</p>
        </div>
      </div>

      {matrix.rows.length === 0 ? (
        <div className="rounded-2xl border border-[#D7E3D9] bg-white p-8 text-center">
          <p className="font-display text-base font-semibold text-[#142319]">
            No confirmed orders for {selectedDate}
          </p>
          <p className="mt-1 text-sm text-[#4B5E50]">
            Add manual orders or confirm OCR-scanned slips to populate the 8-shop master Excel sheet.
          </p>
        </div>
      ) : (
        <div className="print-sheet rounded-2xl border border-[#D7E3D9] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="table-header-group">
                <tr className="bg-[#1B6B3A] text-white">
                  <th className="sticky left-0 z-10 bg-[#1B6B3A] border-r border-white/15 px-3 py-3 text-left font-display text-xs font-semibold whitespace-nowrap min-w-[175px]">
                    Vegetable
                  </th>
                  <th className="border-r border-white/15 px-2.5 py-3 text-center font-display text-xs font-semibold whitespace-nowrap">
                    Unit
                  </th>
                  {SHOPS.map((shop) => (
                    <th
                      key={shop}
                      className="border-r border-white/15 px-2.5 py-3 text-center font-display text-xs font-semibold whitespace-nowrap min-w-[82px]"
                    >
                      {shop}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center font-display text-xs font-bold whitespace-nowrap min-w-[82px] bg-[#14532D]">
                    Row Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D7E3D9]">
                {visibleRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={SHOPS.length + 3}
                      className="px-4 py-6 text-center text-sm text-[#4B5E50]"
                    >
                      No orders in {unitFilter} unit for {selectedDate}.
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row, idx) => (
                    <tr
                      key={row.key}
                      className={`${idx % 2 === 1 ? 'bg-[#F4F8F4]/70' : 'bg-white'} break-inside-avoid`}
                    >
                      <td
                        className={`sticky left-0 z-10 border-r border-[#D7E3D9] px-3 py-2.5 font-medium text-[#142319] ${
                          idx % 2 === 1 ? 'bg-[#F4F8F4]' : 'bg-white'
                        }`}
                      >
                        <span className="block leading-tight">{row.vegetable}</span>
                        <span className="block text-[11px] text-[#4B5E50] leading-tight mt-0.5">
                          {row.malayalamName ? row.malayalamName : ''}
                          {row.ocrLines > 0 && row.malayalamName ? ' · ' : ''}
                          {row.ocrLines > 0 ? 'OCR' : ''}
                        </span>
                      </td>
                      <td className="border-r border-[#D7E3D9] px-2 py-2.5 text-center font-mono text-xs font-semibold text-[#4B5E50]">
                        {row.unit}
                      </td>
                      {SHOPS.map((shop) => {
                        const val = row.quantities[shop];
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
                                className="min-h-[42px] w-full px-2 font-mono text-sm tabular-nums text-[#142319] transition-colors hover:bg-[#E6F4EB]/70"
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
                      <td className="bg-[#E6F4EB] px-3 py-2.5 text-center font-mono text-sm font-bold tabular-nums text-[#14532D]">
                        {formatQtyNumber(row.total)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="border-t-2 border-[#1B6B3A]">
                <tr className="bg-[#14532D] text-white">
                  <td
                    colSpan={SHOPS.length + 3}
                    className="px-3 py-1.5 font-display text-[11px] font-semibold tracking-wide"
                  >
                    Grand Total section (Box, KG, and PCS kept separate)
                  </td>
                </tr>
                {visibleUnits.map((unit) => (
                  <tr key={unit} className="bg-[#EAF2EC] break-inside-avoid">
                    <td className="sticky left-0 z-10 bg-[#EAF2EC] border-r border-[#D7E3D9] px-3 py-2 font-display text-xs font-bold text-[#142319]">
                      Grand Total — {unit}
                    </td>
                    <td className="border-r border-[#D7E3D9] px-2 py-2 text-center font-mono text-xs font-semibold text-[#4B5E50]">
                      {unit}
                    </td>
                    {SHOPS.map((shop) => (
                      <td
                        key={shop}
                        className="border-r border-[#D7E3D9] px-2 py-2 text-center font-mono text-xs font-bold tabular-nums text-[#142319]"
                      >
                        {matrix.unitTotals[unit].byShop[shop] > 0
                          ? formatQtyNumber(matrix.unitTotals[unit].byShop[shop])
                          : '—'}
                      </td>
                    ))}
                    <td className="bg-[#D5E9DC] px-3 py-2 text-center font-mono text-xs font-bold tabular-nums text-[#14532D]">
                      {matrix.unitTotals[unit].grand > 0
                        ? formatQtyNumber(matrix.unitTotals[unit].grand)
                        : '0'}
                    </td>
                  </tr>
                ))}
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Print-only footer signatures */}
      <div className="hidden print-only mt-8 grid grid-cols-3 gap-8 text-xs text-[#4B5E50]">
        <div className="border-t border-[#4B5E50] pt-1.5">Prepared by</div>
        <div className="border-t border-[#4B5E50] pt-1.5">Packed / Verified by</div>
        <div className="border-t border-[#4B5E50] pt-1.5">Dispatch Driver</div>
      </div>

      <p className="text-xs text-[#4B5E50] no-print">
        <strong>Download .xlsx</strong> always exports all 3 units (Box, KG, PCS) separately for all 8 shops, with live Excel <code>SUM</code> / <code>SUMIF</code> formulas, order date, dispatch notes, repeating print headers, and A4 landscape page setup.
      </p>
    </div>
  );
}
