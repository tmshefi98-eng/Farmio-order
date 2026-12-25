import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { ORDER_UNITS, OrderUnit, ShopName, VegetableItem } from '../../types/farmio';

interface VegetablesViewProps {
  shops: readonly string[];
  vegetables: VegetableItem[];
  defaultShop: ShopName;
  onSaveVegetable: (veg: Omit<VegetableItem, 'id'> & { id?: string }) => void;
  onDeleteVegetable: (id: string) => void;
  onQuickAddToOrder: (veg: VegetableItem, shop: ShopName) => void;
}

export function VegetablesView({
  shops,
  vegetables,
  defaultShop,
  onSaveVegetable,
  onDeleteVegetable,
  onQuickAddToOrder,
}: VegetablesViewProps) {
  const [search, setSearch] = useState('');
  const [targetShop, setTargetShop] = useState<ShopName>(defaultShop);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<VegetableItem | null>(null);

  const [name, setName] = useState('');
  const [malayalamName, setMalayalamName] = useState('');
  const [defaultUnit, setDefaultUnit] = useState<OrderUnit>('KG');
  const [defaultQty, setDefaultQty] = useState('1');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vegetables
      .filter((v) => {
        if (!q) return true;
        return (
          v.name.toLowerCase().includes(q) ||
          (v.malayalamName ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [vegetables, search]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setMalayalamName('');
    setDefaultUnit('KG');
    setDefaultQty('1');
    setFormOpen(true);
  };

  const openEdit = (v: VegetableItem) => {
    setEditing(v);
    setName(v.name);
    setMalayalamName(v.malayalamName ?? '');
    setDefaultUnit(v.defaultUnit);
    setDefaultQty(String(v.defaultQty));
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const parsedQty = Number(defaultQty);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) return;
    onSaveVegetable({
      id: editing?.id,
      name: trimmed,
      malayalamName: malayalamName.trim() || undefined,
      defaultUnit,
      defaultQty: Number(parsedQty.toFixed(2)),
    });
    setFormOpen(false);
  };

  const handleQuickAdd = (v: VegetableItem) => {
    onQuickAddToOrder(v, targetShop);
    setAddedId(v.id);
    setTimeout(() => setAddedId((curr) => (curr === v.id ? null : curr)), 1000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#4B5E50]">English & Malayalam master list</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#142319]">
            Vegetables ({vegetables.length})
          </h1>
          <p className="mt-1 text-sm text-[#4B5E50]">
            Add or remove vegetables used for manual ordering, OCR matching, and Excel exports.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#1B6B3A] px-4 text-sm font-semibold text-white hover:bg-[#14532D] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add vegetable</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E8273]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search English or മലയാളം..."
            className="min-h-[42px] w-full rounded-xl border border-[#D7E3D9] bg-white pl-9 pr-3 text-sm text-[#142319] placeholder:text-[#6E8273] focus:border-[#1B6B3A] focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/15"
          />
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="quick-shop" className="text-xs font-medium text-[#4B5E50] whitespace-nowrap">
            Quick-add to:
          </label>
          <select
            id="quick-shop"
            value={targetShop}
            onChange={(e) => setTargetShop(e.target.value as ShopName)}
            className="min-h-[42px] rounded-xl border border-[#D7E3D9] bg-white px-3 text-sm font-medium text-[#142319] focus:border-[#1B6B3A] focus:outline-none"
          >
            {shops.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#D7E3D9] bg-white p-8 text-center text-sm text-[#4B5E50]">
          No vegetables match your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((veg) => {
            const flashed = addedId === veg.id;
            return (
              <div
                key={veg.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#D7E3D9] bg-white p-4 hover:border-[#BCCDBD] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => openEdit(veg)}
                  className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A] rounded-lg"
                >
                  <p className="font-display text-[15px] font-semibold text-[#142319] truncate">
                    {veg.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#4B5E50] truncate">
                    {veg.malayalamName && (
                      <>
                        <span>{veg.malayalamName}</span>
                        <span aria-hidden="true"> · </span>
                      </>
                    )}
                    <span className="tabular-nums">
                      Default: {veg.defaultQty} {veg.defaultUnit}
                    </span>
                  </p>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(veg)}
                    aria-label={`Edit ${veg.name}`}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#6E8273] hover:bg-[#EAF2EC] hover:text-[#142319]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickAdd(veg)}
                    className={`inline-flex min-h-[38px] min-w-[70px] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      flashed
                        ? 'bg-[#E6F4EB] text-[#1B6B3A]'
                        : 'bg-[#1B6B3A] text-white hover:bg-[#14532D]'
                    }`}
                  >
                    {flashed ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Added</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Order</span>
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
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#142319]/45 backdrop-blur-[2px] animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="veg-modal-title"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-white shadow-xl animate-sheet-up flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#BCCDBD] md:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between border-b border-[#D7E3D9] px-5 py-4">
              <h2 id="veg-modal-title" className="font-display text-lg font-bold text-[#142319]">
                {editing ? 'Edit vegetable' : 'Add new vegetable'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#4B5E50] hover:bg-[#EAF2EC]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 pb-safe">
              <div>
                <label htmlFor="mv-name" className="block text-sm font-medium text-[#142319] mb-1.5">
                  English name
                </label>
                <input
                  id="mv-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Bottle Gourd"
                  className="min-h-[44px] w-full rounded-lg border border-[#BCCDBD] px-3.5 text-sm text-[#142319] focus:border-[#1B6B3A] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="mv-ml" className="block text-sm font-medium text-[#142319] mb-1.5">
                  Malayalam name (optional)
                </label>
                <input
                  id="mv-ml"
                  type="text"
                  value={malayalamName}
                  onChange={(e) => setMalayalamName(e.target.value)}
                  placeholder="e.g. ചുരയ്ക്ക"
                  className="min-h-[44px] w-full rounded-lg border border-[#BCCDBD] px-3.5 text-sm text-[#142319] focus:border-[#1B6B3A] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mv-qty" className="block text-sm font-medium text-[#142319] mb-1.5">
                    Default qty
                  </label>
                  <input
                    id="mv-qty"
                    type="number"
                    min="0.1"
                    step="any"
                    inputMode="decimal"
                    required
                    value={defaultQty}
                    onChange={(e) => setDefaultQty(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-[#BCCDBD] px-3.5 font-mono text-sm tabular-nums text-[#142319] focus:border-[#1B6B3A] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="mv-unit" className="block text-sm font-medium text-[#142319] mb-1.5">
                    Default unit
                  </label>
                  <select
                    id="mv-unit"
                    value={defaultUnit}
                    onChange={(e) => setDefaultUnit(e.target.value as OrderUnit)}
                    className="min-h-[44px] w-full rounded-lg border border-[#BCCDBD] bg-white px-3 text-sm font-semibold text-[#142319] focus:border-[#1B6B3A] focus:outline-none"
                  >
                    {ORDER_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                {editing && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteVegetable(editing.id);
                      setFormOpen(false);
                    }}
                    aria-label="Remove vegetable"
                    className="flex min-h-[46px] min-w-[46px] items-center justify-center rounded-lg border border-[#D7E3D9] text-[#B4322B] hover:bg-[#FBECEB]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[46px] rounded-lg border border-[#BCCDBD] bg-white px-4 text-sm font-medium text-[#142319] hover:bg-[#EAF2EC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[46px] flex-1 rounded-lg bg-[#1B6B3A] px-4 text-sm font-semibold text-white hover:bg-[#14532D]"
                >
                  {editing ? 'Save changes' : 'Add vegetable'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
