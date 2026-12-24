import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  CURRENCY_META,
  CatalogItem,
  CurrencyCode,
  OrderUnit,
  UNIT_LABELS,
  UNITS,
  VegCategory,
} from '../types/veg';
import { formatFriendlyDate } from '../utils/date';
import { formatMoney, formatQty } from '../utils/format';

interface CatalogViewProps {
  catalog: CatalogItem[];
  selectedDate: string;
  currency: CurrencyCode;
  todayItemNames: Set<string>;
  onAddToOrder: (item: CatalogItem) => void;
  onSaveCatalogItem: (item: Omit<CatalogItem, 'id'> & { id?: string }) => void;
  onDeleteCatalogItem: (id: string) => void;
}

export function CatalogView({
  catalog,
  selectedDate,
  currency,
  todayItemNames,
  onAddToOrder,
  onSaveCatalogItem,
  onDeleteCatalogItem,
}: CatalogViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | VegCategory>('all');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogItem | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<VegCategory>('daily');
  const [defaultUnit, setDefaultUnit] = useState<OrderUnit>('kg');
  const [defaultQty, setDefaultQty] = useState(1);
  const [typicalPriceStr, setTypicalPriceStr] = useState('');
  const [note, setNote] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog
      .filter((item) => {
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (
          q &&
          !item.name.toLowerCase().includes(q) &&
          !(item.note ?? '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [catalog, search, categoryFilter]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setCategory('daily');
    setDefaultUnit('kg');
    setDefaultQty(1);
    setTypicalPriceStr('');
    setNote('');
    setFormOpen(true);
  };

  const openEdit = (item: CatalogItem) => {
    setEditing(item);
    setName(item.name);
    setCategory(item.category);
    setDefaultUnit(item.defaultUnit);
    setDefaultQty(item.defaultQty);
    setTypicalPriceStr(typeof item.typicalPrice === 'number' ? String(item.typicalPrice) : '');
    setNote(item.note ?? '');
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const price = typicalPriceStr.trim() === '' ? undefined : Number(typicalPriceStr);
    onSaveCatalogItem({
      id: editing?.id,
      name: trimmed,
      category,
      defaultUnit,
      defaultQty: Number.isFinite(defaultQty) && defaultQty > 0 ? defaultQty : 1,
      typicalPrice:
        typeof price === 'number' && Number.isFinite(price) && price >= 0 ? price : undefined,
      note: note.trim() || undefined,
    });
    setFormOpen(false);
  };

  const handleQuickAdd = (item: CatalogItem) => {
    onAddToOrder(item);
    setJustAddedId(item.id);
    setTimeout(() => {
      setJustAddedId((curr) => (curr === item.id ? null : curr));
    }, 1100);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#566157]">Quick-pick staples</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#172119]">
            Produce catalog
          </h1>
          <p className="mt-1 text-sm text-[#566157]">
            Tap any item to add its default quantity to {formatFriendlyDate(selectedDate)}.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#CBD3C7] bg-white px-3.5 text-sm font-medium text-[#172119] transition-colors hover:bg-[#EFF2ED] whitespace-nowrap"
        >
          <Plus className="h-4 w-4 text-[#1F6E43]" aria-hidden="true" />
          <span>New staple</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#788479]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vegetables or herbs..."
            className="min-h-[42px] w-full rounded-xl border border-[#E0E5DD] bg-white pl-9 pr-3 text-sm text-[#172119] placeholder:text-[#788479] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/15"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors ${
              categoryFilter === 'all'
                ? 'bg-[#172119] text-white'
                : 'bg-white border border-[#E0E5DD] text-[#566157] hover:text-[#172119]'
            }`}
          >
            All ({catalog.length})
          </button>
          {CATEGORY_ORDER.map((cat) => {
            const count = catalog.filter((c) => c.category === cat).length;
            if (count === 0) return null;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  categoryFilter === cat
                    ? 'bg-[#172119] text-white'
                    : 'bg-white border border-[#E0E5DD] text-[#566157] hover:text-[#172119]'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E0E5DD] bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#172119]">No staples found</p>
          <p className="mt-1 text-xs text-[#566157]">Try a different search or add a new item to your catalog.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((item) => {
            const inOrder = todayItemNames.has(item.name.toLowerCase());
            const flashed = justAddedId === item.id;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E0E5DD] bg-white p-4 transition-colors hover:border-[#CBD3C7]"
              >
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6E43] rounded-lg"
                >
                  <p className="font-display text-[15px] font-semibold text-[#172119] truncate">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#566157] tabular-nums truncate">
                    <span>{formatQty(item.defaultQty)} {item.defaultUnit}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{CATEGORY_LABELS[item.category]}</span>
                    {typeof item.typicalPrice === 'number' && item.typicalPrice > 0 && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{formatMoney(item.typicalPrice, currency)}/{item.defaultUnit}</span>
                      </>
                    )}
                  </p>
                  {item.note && (
                    <p className="mt-1 text-xs text-[#788479] truncate">{item.note}</p>
                  )}
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label={`Edit ${item.name}`}
                    className="hidden sm:flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#788479] hover:bg-[#EFF2ED] hover:text-[#172119]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickAdd(item)}
                    className={`inline-flex min-h-[40px] min-w-[74px] items-center justify-center gap-1 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      flashed || inOrder
                        ? 'bg-[#E9F3EC] text-[#1F6E43] hover:bg-[#dceddf]'
                        : 'bg-[#1F6E43] text-white hover:bg-[#185735]'
                    }`}
                  >
                    {flashed ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Added</span>
                      </>
                    ) : inOrder ? (
                      <>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>More</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#172119]/45 backdrop-blur-[2px] animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-form-title"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-white shadow-xl animate-sheet-up max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#CBD3C7] md:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between border-b border-[#E0E5DD] px-5 py-4">
              <h2 id="catalog-form-title" className="font-display text-lg font-semibold text-[#172119]">
                {editing ? 'Edit staple' : 'New catalog staple'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#566157] hover:bg-[#EFF2ED]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
              <div className="overflow-y-auto px-5 py-4 space-y-4">
                <div>
                  <label htmlFor="cat-name" className="block text-sm font-medium text-[#172119] mb-1.5">
                    Name
                  </label>
                  <input
                    id="cat-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Bottle Gourd"
                    className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] px-3.5 text-sm text-[#172119] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cat-qty" className="block text-sm font-medium text-[#172119] mb-1.5">
                      Default qty
                    </label>
                    <input
                      id="cat-qty"
                      type="number"
                      min="0.05"
                      step="any"
                      required
                      value={defaultQty}
                      onChange={(e) => setDefaultQty(Number(e.target.value))}
                      className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] px-3.5 font-mono text-sm tabular-nums text-[#172119] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="cat-unit" className="block text-sm font-medium text-[#172119] mb-1.5">
                      Unit
                    </label>
                    <select
                      id="cat-unit"
                      value={defaultUnit}
                      onChange={(e) => setDefaultUnit(e.target.value as OrderUnit)}
                      className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] bg-white px-3 text-sm text-[#172119] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {UNIT_LABELS[u]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cat-category" className="block text-sm font-medium text-[#172119] mb-1.5">
                      Category
                    </label>
                    <select
                      id="cat-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as VegCategory)}
                      className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] bg-white px-3 text-sm text-[#172119] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                    >
                      {CATEGORY_ORDER.map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_LABELS[c]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cat-price" className="block text-sm font-medium text-[#172119] mb-1.5">
                      Typical price ({CURRENCY_META[currency].symbol.trim()})
                    </label>
                    <input
                      id="cat-price"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={typicalPriceStr}
                      onChange={(e) => setTypicalPriceStr(e.target.value)}
                      placeholder="Optional"
                      className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] px-3.5 font-mono text-sm tabular-nums text-[#172119] placeholder:font-sans focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="cat-note" className="block text-sm font-medium text-[#172119] mb-1.5">
                    Default note
                  </label>
                  <input
                    id="cat-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional preference"
                    className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] px-3.5 text-sm text-[#172119] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2.5 border-t border-[#E0E5DD] px-5 py-4 pb-safe">
                {editing && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteCatalogItem(editing.id);
                      setFormOpen(false);
                    }}
                    aria-label="Delete staple"
                    className="flex min-h-[46px] min-w-[46px] items-center justify-center rounded-lg border border-[#E0E5DD] text-[#B4322B] hover:bg-[#FBECEB]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[46px] rounded-lg border border-[#CBD3C7] bg-white px-4 text-sm font-medium text-[#172119] hover:bg-[#EFF2ED]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[46px] flex-1 rounded-lg bg-[#1F6E43] px-4 text-sm font-medium text-white hover:bg-[#185735]"
                >
                  {editing ? 'Save staple' : 'Add to catalog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
