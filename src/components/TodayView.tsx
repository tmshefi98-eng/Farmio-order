import {
  Camera,
  Check,
  Copy,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import emptyMarketBasket from '../assets/images/empty_market_basket.jpg';
import freshMarketBanner from '../assets/images/fresh_market_banner.jpg';
import {
  AppTab,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  CurrencyCode,
  DailyOrder,
  OrderItem,
  UNIT_STEPS,
  VegCategory,
} from '../types/veg';
import { formatFriendlyDate } from '../utils/date';
import { formatMoney, formatQty, getLineTotal, getOrderTotals } from '../utils/format';
import { DateScroller } from './DateScroller';
import { ProgressRing } from './ProgressRing';

type StatusFilter = 'all' | 'pending' | 'bought';

interface TodayViewProps {
  selectedDate: string;
  order: DailyOrder;
  orders: Record<string, DailyOrder>;
  currency: CurrencyCode;
  previousOrderDate: string | null;
  onSelectDate: (date: string) => void;
  onToggleItem: (id: string) => void;
  onAdjustQty: (id: string, delta: number) => void;
  onEditItem: (item: OrderItem) => void;
  onOpenAddItem: () => void;
  onUpdateOrderNote: (note: string) => void;
  onClearChecked: () => void;
  onRepeatPrevious: (fromDate: string) => void;
  onOpenShare: () => void;
  onNavigateTab: (tab: AppTab) => void;
}

export function TodayView({
  selectedDate,
  order,
  orders,
  currency,
  previousOrderDate,
  onSelectDate,
  onToggleItem,
  onAdjustQty,
  onEditItem,
  onOpenAddItem,
  onUpdateOrderNote,
  onClearChecked,
  onRepeatPrevious,
  onOpenShare,
  onNavigateTab,
}: TodayViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | VegCategory>('all');
  const [search, setSearch] = useState('');
  const [bannerFailed, setBannerFailed] = useState(false);
  const [emptyImgFailed, setEmptyImgFailed] = useState(false);
  const [copiedQuick, setCopiedQuick] = useState(false);

  const totals = useMemo(() => getOrderTotals(order), [order]);

  const activeCategories = useMemo(() => {
    const present = new Set(order.items.map((i) => i.category));
    return CATEGORY_ORDER.filter((c) => present.has(c));
  }, [order.items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return order.items
      .filter((item) => {
        if (statusFilter === 'pending' && item.checked) return false;
        if (statusFilter === 'bought' && !item.checked) return false;
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (
          q &&
          !item.name.toLowerCase().includes(q) &&
          !(item.note ?? '').toLowerCase().includes(q) &&
          !(item.vendor ?? '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.checked !== b.checked) return a.checked ? 1 : -1;
        return a.createdAt - b.createdAt;
      });
  }, [order.items, statusFilter, categoryFilter, search]);

  const handleQuickCopy = async () => {
    const lines = order.items
      .filter((i) => !i.checked)
      .map((i) => `- ${i.name}: ${formatQty(i.quantity)} ${i.unit}${i.note ? ` (${i.note})` : ''}`);
    const payload =
      lines.length > 0
        ? `Veg Order (${formatFriendlyDate(selectedDate)})\n${lines.join('\n')}`
        : `Veg Order (${formatFriendlyDate(selectedDate)}) — All items bought`;
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedQuick(true);
      setTimeout(() => setCopiedQuick(false), 1600);
    } catch {
      onOpenShare();
    }
  };

  return (
    <div className="space-y-5 lg:space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 lg:gap-8 items-start">
        <section className="min-w-0 space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#566157]">Daily order list</p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#172119]">
                  {formatFriendlyDate(selectedDate)}
                </h1>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={onOpenShare}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E0E5DD] bg-white px-3 text-sm font-medium text-[#172119] transition-colors hover:bg-[#EFF2ED] whitespace-nowrap"
                >
                  <Share2 className="h-4 w-4 text-[#566157]" aria-hidden="true" />
                  <span>Share</span>
                </button>
                {previousOrderDate && (
                  <button
                    type="button"
                    onClick={() => onRepeatPrevious(previousOrderDate)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E0E5DD] bg-white px-3 text-sm font-medium text-[#172119] transition-colors hover:bg-[#EFF2ED] whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4 text-[#566157]" aria-hidden="true" />
                    <span className="hidden sm:inline">Repeat previous</span>
                    <span className="sm:hidden">Repeat</span>
                  </button>
                )}
              </div>
            </div>

            <DateScroller
              selectedDate={selectedDate}
              orders={orders}
              onSelectDate={onSelectDate}
            />
          </div>

          {/* Mobile compact summary strip */}
          <div className="grid grid-cols-2 gap-3 lg:hidden">
            <div className="flex items-center gap-3 rounded-2xl border border-[#E0E5DD] bg-white p-3.5">
              <ProgressRing completed={totals.checkedItems} total={totals.totalItems} size={48} strokeWidth={4.5} />
              <div className="min-w-0">
                <p className="text-xs text-[#566157]">Bought</p>
                <p className="font-display text-lg font-bold tabular-nums text-[#172119] leading-tight">
                  {totals.checkedItems} / {totals.totalItems}
                </p>
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-2xl border border-[#E0E5DD] bg-white p-3.5">
              <p className="text-xs text-[#566157]">Est. total</p>
              <p className="font-display text-lg font-bold tabular-nums text-[#172119] leading-tight mt-0.5 truncate">
                {formatMoney(totals.itemsSubtotal, currency)}
              </p>
              {totals.slipsSubtotal > 0 && (
                <p className="text-[11px] text-[#566157] tabular-nums mt-0.5 truncate">
                  Bills: {formatMoney(totals.slipsSubtotal, currency)}
                </p>
              )}
            </div>
          </div>

          {/* Order note */}
          <div className="no-print">
            <input
              type="text"
              value={order.orderNote ?? ''}
              onChange={(e) => onUpdateOrderNote(e.target.value)}
              placeholder="Add pickup time or vendor note for this day..."
              aria-label="Order note"
              className="w-full min-h-[42px] rounded-xl border border-[#E0E5DD] bg-white px-3.5 text-sm text-[#172119] placeholder:text-[#788479] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/15"
            />
          </div>

          {/* Filter & Search bar */}
          {order.items.length > 0 && (
            <div className="space-y-3 no-print">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#788479]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter items or notes..."
                    className="min-h-[42px] w-full rounded-xl border border-[#E0E5DD] bg-white pl-9 pr-3 text-sm text-[#172119] placeholder:text-[#788479] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/15"
                  />
                </div>
                <div className="flex items-center gap-1 rounded-xl bg-[#EFF2ED] p-1 self-start sm:self-auto">
                  {(
                    [
                      ['all', `All (${totals.totalItems})`],
                      ['pending', `To buy (${totals.pendingItems})`],
                      ['bought', `Bought (${totals.checkedItems})`],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setStatusFilter(id)}
                      className={`min-h-[34px] rounded-lg px-3 text-xs font-medium tabular-nums whitespace-nowrap transition-colors ${
                        statusFilter === id
                          ? 'bg-white text-[#172119] shadow-xs'
                          : 'text-[#566157] hover:text-[#172119]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {activeCategories.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`min-h-[34px] shrink-0 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      categoryFilter === 'all'
                        ? 'bg-[#172119] text-white'
                        : 'bg-white border border-[#E0E5DD] text-[#566157] hover:text-[#172119]'
                    }`}
                  >
                    All categories
                  </button>
                  {activeCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`min-h-[34px] shrink-0 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        categoryFilter === cat
                          ? 'bg-[#172119] text-white'
                          : 'bg-white border border-[#E0E5DD] text-[#566157] hover:text-[#172119]'
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Items list or Empty state */}
          {order.items.length === 0 ? (
            <div className="rounded-2xl border border-[#E0E5DD] bg-white overflow-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] items-stretch">
                {!emptyImgFailed ? (
                  <img
                    src={emptyMarketBasket}
                    alt="Empty woven vegetable market basket"
                    referrerPolicy="no-referrer"
                    onError={() => setEmptyImgFailed(true)}
                    className="h-44 sm:h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-36 sm:h-full w-full bg-[#EFF2ED] flex items-center justify-center text-[#566157] text-sm">
                    Empty basket
                  </div>
                )}
                <div className="p-6 flex flex-col justify-center">
                  <h2 className="font-display text-xl font-semibold text-[#172119]">
                    No vegetables listed for this day
                  </h2>
                  <p className="mt-1.5 text-sm text-[#566157] max-w-md">
                    Add items manually, pick staples from your saved Catalog, or copy your previous order list in one tap.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={onOpenAddItem}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#1F6E43] px-4 text-sm font-medium text-white hover:bg-[#185735]"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add first item</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('catalog')}
                      className="inline-flex min-h-[42px] items-center rounded-lg border border-[#CBD3C7] bg-white px-4 text-sm font-medium text-[#172119] hover:bg-[#EFF2ED]"
                    >
                      Browse catalog
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-[#E0E5DD] bg-white p-8 text-center">
              <p className="text-sm font-medium text-[#172119]">No matching items</p>
              <p className="mt-1 text-xs text-[#566157]">Try clearing your search or status filter.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setCategoryFilter('all');
                }}
                className="mt-3 min-h-[38px] rounded-lg border border-[#CBD3C7] bg-white px-3.5 text-xs font-medium text-[#172119] hover:bg-[#EFF2ED]"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E0E5DD] bg-white divide-y divide-[#EFF2ED] overflow-hidden">
              {filteredItems.map((item) => {
                const lineTotal = getLineTotal(item);
                const step = UNIT_STEPS[item.unit];
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2 sm:gap-3 px-2.5 sm:px-4 py-2.5 min-h-[64px] transition-colors ${
                      item.checked ? 'bg-[#F7F8F6]/70' : 'bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleItem(item.id)}
                      aria-label={item.checked ? `Mark ${item.name} as to buy` : `Mark ${item.name} as bought`}
                      aria-pressed={item.checked}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6E43]"
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors ${
                          item.checked
                            ? 'border-[#1F6E43] bg-[#1F6E43] text-white'
                            : 'border-[#CBD3C7] bg-white text-transparent hover:border-[#1F6E43]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="flex flex-1 min-w-0 items-center gap-3 text-left py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6E43] rounded-lg"
                    >
                      {item.photoDataUrl && (
                        <img
                          src={item.photoDataUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 shrink-0 rounded-lg object-cover border border-[#E0E5DD]"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-[15px] font-semibold truncate ${
                            item.checked
                              ? 'text-[#788479] line-through decoration-[#788479]/60'
                              : 'text-[#172119]'
                          }`}
                        >
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#566157] truncate">
                          <span>{CATEGORY_LABELS[item.category]}</span>
                          {item.note && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{item.note}</span>
                            </>
                          )}
                          {item.vendor && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{item.vendor}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </button>

                    {/* Quantity stepper */}
                    <div className="flex items-center gap-1 shrink-0 no-print">
                      <button
                        type="button"
                        onClick={() => onAdjustQty(item.id, -step)}
                        disabled={item.quantity <= step}
                        aria-label={`Decrease ${item.name} quantity`}
                        className="hidden sm:flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E0E5DD] bg-[#F7F8F6] text-[#172119] hover:bg-[#EFF2ED] disabled:opacity-35"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="min-w-[54px] text-center font-mono text-xs sm:text-sm font-semibold tabular-nums text-[#172119]">
                        {formatQty(item.quantity)} {item.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAdjustQty(item.id, step)}
                        aria-label={`Increase ${item.name} quantity`}
                        className="hidden sm:flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E0E5DD] bg-[#F7F8F6] text-[#172119] hover:bg-[#EFF2ED]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="text-right shrink-0 min-w-[54px] sm:min-w-[68px]">
                      {lineTotal > 0 ? (
                        <p
                          className={`font-mono text-xs sm:text-sm font-semibold tabular-nums ${
                            item.checked ? 'text-[#788479]' : 'text-[#172119]'
                          }`}
                        >
                          {formatMoney(lineTotal, currency)}
                        </p>
                      ) : (
                        <p className="text-xs text-[#788479]">—</p>
                      )}
                      <p className="text-[11px] text-[#788479] tabular-nums">
                        {item.checked ? 'Bought' : 'To buy'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      aria-label={`Edit ${item.name}`}
                      className="hidden sm:flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-[#788479] hover:bg-[#EFF2ED] hover:text-[#172119] no-print"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}

              {totals.checkedItems > 0 && (
                <div className="flex items-center justify-between bg-[#F7F8F6] px-4 py-2.5 text-xs text-[#566157] no-print">
                  <span className="tabular-nums">
                    {totals.checkedItems} of {totals.totalItems} items checked off
                  </span>
                  <button
                    type="button"
                    onClick={onClearChecked}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 font-medium text-[#B4322B] hover:bg-[#FBECEB]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear bought</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Print summary footer */}
          <div className="hidden print:block pt-4 border-t border-black/20 text-sm">
            Total items: {totals.totalItems} · Estimated total: {formatMoney(totals.itemsSubtotal, currency)}
          </div>
        </section>

        {/* Right overview sidebar (desktop) */}
        <aside className="hidden lg:flex flex-col gap-5 sticky top-24 no-print">
          <div className="rounded-2xl border border-[#E0E5DD] bg-white overflow-hidden">
            {!bannerFailed ? (
              <div className="relative h-36 w-full overflow-hidden">
                <img
                  src={freshMarketBanner}
                  alt="Fresh morning market vegetables arranged on linen"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerFailed(true)}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#172119]/65 via-[#172119]/15 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <p className="font-display text-sm font-semibold">Order summary</p>
                  <p className="text-xs text-white/85">{formatFriendlyDate(selectedDate)}</p>
                </div>
              </div>
            ) : (
              <div className="border-b border-[#E0E5DD] bg-[#EFF2ED] px-5 py-4">
                <p className="font-display text-sm font-semibold text-[#172119]">Order summary</p>
                <p className="text-xs text-[#566157]">{formatFriendlyDate(selectedDate)}</p>
              </div>
            )}

            <div className="p-5 space-y-5">
              <div className="flex items-center gap-4">
                <ProgressRing completed={totals.checkedItems} total={totals.totalItems} size={62} strokeWidth={5.5} />
                <div>
                  <p className="text-xs text-[#566157]">Items packed</p>
                  <p className="font-display text-2xl font-bold tabular-nums text-[#172119]">
                    {totals.checkedItems} / {totals.totalItems}
                  </p>
                  <p className="text-xs text-[#566157] tabular-nums">
                    {totals.pendingItems} remaining
                  </p>
                </div>
              </div>

              <div className="border-t border-[#EFF2ED] pt-4 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[#566157]">Estimated total</span>
                  <span className="font-mono font-semibold tabular-nums text-[#172119]">
                    {formatMoney(totals.itemsSubtotal, currency)}
                  </span>
                </div>
                {totals.slipsSubtotal > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#566157]">Recorded bill slips</span>
                    <span className="font-mono font-semibold tabular-nums text-[#1F6E43]">
                      {formatMoney(totals.slipsSubtotal, currency)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[#566157]">Attached photos</span>
                  <span className="font-mono tabular-nums text-[#172119]">{order.slips.length}</span>
                </div>
              </div>

              <div className="border-t border-[#EFF2ED] pt-4 space-y-2">
                <button
                  type="button"
                  onClick={handleQuickCopy}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#172119] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2a382d]"
                >
                  {copiedQuick ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Copied pending list</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copy pending list</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('slips')}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[#CBD3C7] bg-white px-4 text-sm font-medium text-[#172119] transition-colors hover:bg-[#EFF2ED]"
                >
                  <Camera className="h-4 w-4 text-[#1F6E43]" aria-hidden="true" />
                  <span>Add slip or bill photo</span>
                </button>
              </div>
            </div>
          </div>

          {order.slips.length > 0 && (
            <div className="rounded-2xl border border-[#E0E5DD] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#172119]">
                  Slips for this day
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('slips')}
                  className="text-xs font-medium text-[#1F6E43] hover:underline"
                >
                  View all
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {order.slips.slice(0, 3).map((slip) => (
                  <button
                    key={slip.id}
                    type="button"
                    onClick={() => onNavigateTab('slips')}
                    className="aspect-square overflow-hidden rounded-lg border border-[#E0E5DD] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6E43]"
                  >
                    <img
                      src={slip.dataUrl}
                      alt={slip.caption}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
