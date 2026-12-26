import {
  Camera,
  Check,
  Copy,
  Minus,
  Pencil,
  Plus,
  Search,
  Sheet,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  AppTab,
  DayRecord,
  ORDER_UNITS,
  OrderLine,
  ShopName,
  UNIT_STEPS,
} from '../../types/farmio';
import { formatFriendlyDate } from '../../utils/date';
import {
  ConsolidatedMatrix,
  formatConsolidatedWhatsApp,
  formatQtyNumber,
  formatShopWhatsApp,
} from '../../utils/farmioMatrix';
import { isUnfinishedOrderLine } from '../../utils/farmioShops';
import { DateScroller } from '../DateScroller';
import { ShopStrip } from './ShopStrip';

interface OrdersViewProps {
  shops: readonly string[];
  customShops?: readonly string[];
  selectedDate: string;
  day: DayRecord;
  days: Record<string, DayRecord>;
  matrix: ConsolidatedMatrix;
  selectedShop: 'ALL' | ShopName;
  onSelectDate: (date: string) => void;
  onSelectShop: (shop: 'ALL' | ShopName) => void;
  onOpenAdd: (shop?: ShopName) => void;
  onAddCustomer: () => void;
  onRenameCustomer?: (shop: string) => void;
  onDeleteCustomer?: (shop: string) => void;
  onManageCustomers?: () => void;
  onClearOrder: (shop: ShopName) => void;
  onEditLine: (line: OrderLine) => void;
  onAdjustQty: (id: string, delta: number) => void;
  onDeleteLine: (id: string) => void;
  onUpdateDayNote: (note: string) => void;
  onNavigateTab: (tab: AppTab) => void;
  onCopySuccess: (msg: string) => void;
}

export function OrdersView({
  shops,
  customShops = [],
  selectedDate,
  day,
  days,
  matrix,
  selectedShop,
  onSelectDate,
  onSelectShop,
  onOpenAdd,
  onAddCustomer,
  onRenameCustomer,
  onDeleteCustomer,
  onManageCustomers,
  onClearOrder,
  onEditLine,
  onAdjustQty,
  onDeleteLine,
  onUpdateDayNote,
  onNavigateTab,
  onCopySuccess,
}: OrdersViewProps) {
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  useEffect(() => {
    setClearConfirmOpen(false);
  }, [selectedShop, selectedDate]);

  useEffect(() => {
    if (!clearConfirmOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setClearConfirmOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clearConfirmOpen]);

  // Adapt day map to DateScroller shape
  const scrollerOrders = useMemo(() => {
    const map: Record<string, { date: string; items: unknown[]; slips: unknown[]; updatedAt: number }> = {};
    for (const [k, v] of Object.entries(days)) {
      map[k] = { date: k, items: v.lines, slips: v.photos, updatedAt: v.updatedAt };
    }
    return map;
  }, [days]);

  const filteredLines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return day.lines
      .filter((line) => {
        if (selectedShop !== 'ALL' && line.shop !== selectedShop) return false;
        if (
          q &&
          !line.vegetable.toLowerCase().includes(q) &&
          !(line.malayalamName ?? '').toLowerCase().includes(q) &&
          !line.shop.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (selectedShop === 'ALL') {
          const shopCmp = shops.indexOf(a.shop) - shops.indexOf(b.shop);
          if (shopCmp !== 0) return shopCmp;
        }
        return a.vegetable.localeCompare(b.vegetable);
      });
  }, [day.lines, selectedShop, search, shops]);

  const selectedUnfinishedCount = useMemo(() => {
    if (selectedShop === 'ALL') return 0;
    return day.lines.filter((l) => l.shop === selectedShop && isUnfinishedOrderLine(l)).length;
  }, [day.lines, selectedShop]);

  const handleClearClick = () => {
    if (selectedShop === 'ALL') {
      onCopySuccess('Select a customer first to clear their unfinished order.');
      return;
    }
    if (selectedUnfinishedCount === 0) {
      onCopySuccess(`No unfinished order to clear for ${selectedShop}.`);
      return;
    }
    setClearConfirmOpen(true);
  };

  const handleCopyWhatsApp = async () => {
    const text =
      selectedShop === 'ALL'
        ? formatConsolidatedWhatsApp(day, matrix, shops)
        : formatShopWhatsApp(day, selectedShop);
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
    onCopySuccess(
      selectedShop === 'ALL'
        ? `Copied ${shops.length}-shop summary`
        : `Copied ${selectedShop} order`
    );
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#4B5E50]">{shops.length}-shop daily dispatch</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#142319]">
            {formatFriendlyDate(selectedDate)}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={handleClearClick}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#B4322B]/35 bg-white px-3.5 text-sm font-semibold text-[#B4322B] transition-colors hover:bg-[#FBECEB] whitespace-nowrap"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Clear Order</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('ocr')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#1B6B3A]/35 bg-[#E6F4EB] px-3.5 text-sm font-semibold text-[#1B6B3A] transition-colors hover:bg-[#d5ebd9] whitespace-nowrap"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Scan photo OCR</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('excel')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#D7E3D9] bg-white px-3.5 text-sm font-medium text-[#142319] transition-colors hover:bg-[#EAF2EC] whitespace-nowrap"
          >
            <Sheet className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
            <span>Excel sheet</span>
          </button>
        </div>
      </div>

      <DateScroller
        selectedDate={selectedDate}
        orders={scrollerOrders as never}
        onSelectDate={onSelectDate}
      />

      {/* Fresh summary metrics row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#D7E3D9] bg-white p-4">
          <p className="text-xs text-[#4B5E50]">Active shops</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#142319]">
            {matrix.activeShops} / {shops.length}
          </p>
        </div>
        {ORDER_UNITS.map((unit) => (
          <div key={unit} className="rounded-2xl border border-[#D7E3D9] bg-white p-4">
            <p className="text-xs text-[#4B5E50]">Total {unit}</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#1B6B3A]">
              {matrix.unitTotals[unit].grand > 0
                ? formatQtyNumber(matrix.unitTotals[unit].grand)
                : '0'}
            </p>
          </div>
        ))}
      </div>

      {/* Customer selector with + Add Customer, Rename, Delete */}
      <ShopStrip
        shops={shops}
        customShops={customShops}
        selected={selectedShop}
        shopCounts={matrix.shopLineCounts}
        totalLines={matrix.totalLines}
        onSelect={onSelectShop}
        onAddCustomer={onAddCustomer}
        onRenameCustomer={onRenameCustomer}
        onDeleteCustomer={onDeleteCustomer}
        onManageCustomers={onManageCustomers}
      />

      {/* Day note & filter bar */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5 no-print">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E8273]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter vegetable (English/Malayalam)..."
            className="min-h-[42px] w-full rounded-xl border border-[#D7E3D9] bg-white pl-9 pr-3 text-sm text-[#142319] placeholder:text-[#6E8273] focus:border-[#1B6B3A] focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/15"
          />
        </div>
        <input
          type="text"
          value={day.dayNote ?? ''}
          onChange={(e) => onUpdateDayNote(e.target.value)}
          placeholder="Dispatch or market note for this day..."
          aria-label="Daily dispatch note"
          className="min-h-[42px] w-full rounded-xl border border-[#D7E3D9] bg-white px-3.5 text-sm text-[#142319] placeholder:text-[#6E8273] focus:border-[#1B6B3A] focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/15"
        />
        <button
          type="button"
          onClick={handleCopyWhatsApp}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D7E3D9] bg-white px-4 text-sm font-medium text-[#142319] hover:bg-[#EAF2EC] whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
              <span>Copy text</span>
            </>
          )}
        </button>
      </div>

      {/* Order list */}
      {filteredLines.length === 0 ? (
        <div className="rounded-2xl border border-[#D7E3D9] bg-white p-8 text-center">
          <h2 className="font-display text-lg font-semibold text-[#142319]">
            No orders for {selectedShop === 'ALL' ? 'this date' : selectedShop}
          </h2>
          <p className="mt-1 text-sm text-[#4B5E50]">
            Add vegetables manually or scan a handwritten Malayalam/English order slip from Camera, Gallery, or WhatsApp.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenAdd(selectedShop === 'ALL' ? undefined : selectedShop)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#1B6B3A] px-4 text-sm font-semibold text-white hover:bg-[#14532D]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add order manually</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('ocr')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#BCCDBD] bg-white px-4 text-sm font-medium text-[#142319] hover:bg-[#EAF2EC]"
            >
              <Camera className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
              <span>Scan order photo</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#D7E3D9] bg-white divide-y divide-[#EAF2EC] overflow-hidden">
          {filteredLines.map((line) => {
            const step = UNIT_STEPS[line.unit];
            return (
              <div
                key={line.id}
                className="flex items-center gap-2.5 sm:gap-4 px-3.5 sm:px-5 py-3 min-h-[64px] hover:bg-[#F4F8F4]/60 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onEditLine(line)}
                  className="flex-1 min-w-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A] rounded-lg py-0.5"
                >
                  <p className="font-display text-[15px] font-semibold text-[#142319] truncate">
                    {line.vegetable}
                    {line.malayalamName && (
                      <span className="ml-2 font-sans font-normal text-sm text-[#4B5E50]">
                        {line.malayalamName}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-[#4B5E50] truncate">
                    <span className="font-semibold text-[#1B6B3A]">{line.shop}</span>
                    {line.source === 'ocr' && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>Scanned OCR</span>
                      </>
                    )}
                    {line.note && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{line.note}</span>
                      </>
                    )}
                  </p>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAdjustQty(line.id, -step)}
                    disabled={line.quantity <= step}
                    aria-label={`Decrease ${line.vegetable}`}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#D7E3D9] bg-[#F4F8F4] text-[#142319] hover:bg-[#EAF2EC] disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="min-w-[68px] text-center font-mono text-sm font-semibold tabular-nums text-[#142319]">
                    {formatQtyNumber(line.quantity)} {line.unit}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAdjustQty(line.id, step)}
                    aria-label={`Increase ${line.vegetable}`}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#D7E3D9] bg-[#F4F8F4] text-[#142319] hover:bg-[#EAF2EC]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="hidden sm:flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditLine(line)}
                    aria-label={`Edit ${line.vegetable}`}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#6E8273] hover:bg-[#EAF2EC] hover:text-[#142319]"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteLine(line.id)}
                    aria-label={`Remove ${line.vegetable}`}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#6E8273] hover:bg-[#FBECEB] hover:text-[#B4322B]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {clearConfirmOpen && selectedShop !== 'ALL' && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#142319]/45 backdrop-blur-[2px] animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-order-title"
          onClick={() => setClearConfirmOpen(false)}
        >
          <div
            className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-white shadow-xl animate-sheet-up p-5 space-y-4 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="mx-auto -mt-2 h-1 w-10 rounded-full bg-[#BCCDBD] md:hidden"
              aria-hidden="true"
            />
            <div>
              <h2
                id="clear-order-title"
                className="font-display text-lg font-bold text-[#142319]"
              >
                Are you sure you want to clear this order?
              </h2>
              <p className="mt-1.5 text-sm text-[#4B5E50]">
                This will clear {selectedUnfinishedCount} unfinished item
                {selectedUnfinishedCount === 1 ? '' : 's'} for{' '}
                <strong className="text-[#142319]">{selectedShop}</strong> on {selectedDate}.
                Confirmed orders, previous order history, and other customers’ orders will not be
                affected.
              </p>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setClearConfirmOpen(false)}
                className="min-h-[46px] flex-1 rounded-lg border border-[#BCCDBD] bg-white px-4 text-sm font-medium text-[#142319] hover:bg-[#EAF2EC]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearOrder(selectedShop);
                  setClearConfirmOpen(false);
                }}
                className="min-h-[46px] flex-1 rounded-lg bg-[#B4322B] px-4 text-sm font-semibold text-white hover:bg-[#962822]"
              >
                Clear Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
