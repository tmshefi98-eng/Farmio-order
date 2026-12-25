import { Minus, Plus, Trash2, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ORDER_UNITS,
  OrderLine,
  OrderUnit,
  ShopName,
  UNIT_STEPS,
  VegetableItem,
} from '../../types/farmio';

interface OrderLineSheetProps {
  open: boolean;
  shops: readonly string[];
  editingLine: OrderLine | null;
  defaultShop: ShopName;
  vegetables: VegetableItem[];
  onClose: () => void;
  onSave: (
    data: {
      id?: string;
      shop: ShopName;
      vegetable: string;
      malayalamName?: string;
      quantity: number;
      unit: OrderUnit;
      note?: string;
    },
    addNewVegetable: boolean
  ) => void;
  onDelete?: (id: string) => void;
}

export function OrderLineSheet({
  open,
  shops,
  editingLine,
  defaultShop,
  vegetables,
  onClose,
  onSave,
  onDelete,
}: OrderLineSheetProps) {
  const [shop, setShop] = useState<ShopName>(defaultShop);
  const [vegetable, setVegetable] = useState('');
  const [malayalamName, setMalayalamName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<OrderUnit>('KG');
  const [note, setNote] = useState('');
  const [saveToList, setSaveToList] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (editingLine) {
      setShop(editingLine.shop);
      setVegetable(editingLine.vegetable);
      setMalayalamName(editingLine.malayalamName ?? '');
      setQuantity(String(editingLine.quantity));
      setUnit(editingLine.unit);
      setNote(editingLine.note ?? '');
      setSaveToList(false);
    } else {
      setShop(defaultShop);
      setVegetable('');
      setMalayalamName('');
      setQuantity('1');
      setUnit('KG');
      setNote('');
      setSaveToList(true);
    }
    setTimeout(() => {
      if (!editingLine && inputRef.current) inputRef.current.focus();
    }, 60);
  }, [open, editingLine, defaultShop]);

  const suggestions = useMemo(() => {
    const q = vegetable.trim().toLowerCase();
    if (!q) return vegetables.slice(0, 10);
    return vegetables
      .filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          (v.malayalamName ?? '').toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [vegetables, vegetable]);

  if (!open) return null;

  const step = UNIT_STEPS[unit];
  const vegTrim = vegetable.trim();
  const isNewVeg =
    Boolean(vegTrim) &&
    !vegetables.some((v) => v.name.toLowerCase() === vegTrim.toLowerCase());

  const applySuggestion = (v: VegetableItem) => {
    setVegetable(v.name);
    setMalayalamName(v.malayalamName ?? '');
    setUnit(v.defaultUnit);
    setQuantity(String(v.defaultQty));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!vegTrim) return;
    const parsedQty = Number(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) return;
    const safeQty = Number(parsedQty.toFixed(2));
    onSave(
      {
        id: editingLine?.id,
        shop,
        vegetable: vegTrim,
        malayalamName: malayalamName.trim() || undefined,
        quantity: safeQty,
        unit,
        note: note.trim() || undefined,
      },
      !editingLine && saveToList && isNewVeg
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#142319]/45 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-line-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-lg rounded-t-3xl md:rounded-2xl bg-white shadow-xl max-h-[92vh] flex flex-col animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#BCCDBD] md:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between border-b border-[#D7E3D9] px-5 py-4">
          <h2 id="order-line-title" className="font-display text-lg font-bold text-[#142319]">
            {editingLine ? 'Edit order item' : 'Add manual order'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#4B5E50] hover:bg-[#EAF2EC]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          <div className="overflow-y-auto px-5 py-4 space-y-4">
            <div>
              <span className="block text-sm font-medium text-[#142319] mb-1.5">Shop</span>
              <div className="grid grid-cols-4 gap-1.5">
                {shops.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setShop(s)}
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors truncate ${
                      shop === s
                        ? 'bg-[#1B6B3A] text-white'
                        : 'border border-[#D7E3D9] bg-[#F4F8F4] text-[#142319] hover:bg-[#EAF2EC]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="ord-veg" className="block text-sm font-medium text-[#142319] mb-1.5">
                Vegetable (English or Malayalam)
              </label>
              <input
                ref={inputRef}
                id="ord-veg"
                type="text"
                required
                value={vegetable}
                onChange={(e) => setVegetable(e.target.value)}
                placeholder="e.g. Tomato or തക്കാളി"
                className="min-h-[44px] w-full rounded-lg border border-[#BCCDBD] bg-white px-3.5 text-sm text-[#142319] placeholder:text-[#6E8273] focus:border-[#1B6B3A] focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/20"
              />
              {!editingLine && suggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {suggestions.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => applySuggestion(v)}
                      className="min-h-[34px] rounded-lg border border-[#D7E3D9] bg-[#F4F8F4] px-2.5 text-xs font-medium text-[#142319] hover:border-[#1B6B3A] hover:bg-[#E6F4EB] whitespace-nowrap"
                    >
                      {v.name}
                      {v.malayalamName ? ` · ${v.malayalamName}` : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="ord-ml" className="block text-sm font-medium text-[#142319] mb-1.5">
                Malayalam name (optional)
              </label>
              <input
                id="ord-ml"
                type="text"
                value={malayalamName}
                onChange={(e) => setMalayalamName(e.target.value)}
                placeholder="e.g. തക്കാളി"
                className="min-h-[44px] w-full rounded-lg border border-[#BCCDBD] bg-white px-3.5 text-sm text-[#142319] placeholder:text-[#6E8273] focus:border-[#1B6B3A] focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="ord-qty" className="block text-sm font-medium text-[#142319] mb-1.5">
                  Quantity
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => {
                        const curr = Number(q);
                        const base = Number.isFinite(curr) && curr > 0 ? curr : step;
                        return String(Math.max(step, Number((base - step).toFixed(2))));
                      })
                    }
                    aria-label="Decrease quantity"
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#BCCDBD] bg-[#F4F8F4] text-[#142319] hover:bg-[#EAF2EC]"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <input
                    id="ord-qty"
                    type="number"
                    min="0.1"
                    step="any"
                    inputMode="decimal"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-[#BCCDBD] bg-white px-2 text-center font-mono text-sm font-semibold tabular-nums text-[#142319] focus:border-[#1B6B3A] focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/20"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => {
                        const curr = Number(q);
                        const base = Number.isFinite(curr) && curr >= 0 ? curr : 0;
                        return String(Number((base + step).toFixed(2)));
                      })
                    }
                    aria-label="Increase quantity"
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#BCCDBD] bg-[#F4F8F4] text-[#142319] hover:bg-[#EAF2EC]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-[#142319] mb-1.5">Unit</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {ORDER_UNITS.map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                        unit === u
                          ? 'bg-[#142319] text-white'
                          : 'border border-[#BCCDBD] bg-white text-[#142319] hover:bg-[#EAF2EC]'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="ord-note" className="block text-sm font-medium text-[#142319] mb-1.5">
                Note (optional)
              </label>
              <input
                id="ord-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Ripe red, fresh lot"
                className="min-h-[44px] w-full rounded-lg border border-[#BCCDBD] bg-white px-3.5 text-sm text-[#142319] placeholder:text-[#6E8273] focus:border-[#1B6B3A] focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/20"
              />
            </div>

            {!editingLine && isNewVeg && (
              <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm text-[#4B5E50]">
                <input
                  type="checkbox"
                  checked={saveToList}
                  onChange={(e) => setSaveToList(e.target.checked)}
                  className="h-4 w-4 accent-[#1B6B3A]"
                />
                <span>Also save &ldquo;{vegTrim}&rdquo; to Vegetables master list</span>
              </label>
            )}
          </div>

          <div className="flex items-center gap-2.5 border-t border-[#D7E3D9] px-5 py-4 pb-safe">
            {editingLine && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingLine.id);
                  onClose();
                }}
                aria-label="Delete order item"
                className="flex min-h-[46px] min-w-[46px] items-center justify-center rounded-lg border border-[#D7E3D9] text-[#B4322B] hover:bg-[#FBECEB]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-lg border border-[#BCCDBD] bg-white px-4 text-sm font-medium text-[#142319] hover:bg-[#EAF2EC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[46px] flex-1 rounded-lg bg-[#1B6B3A] px-4 text-sm font-semibold text-white hover:bg-[#14532D]"
            >
              {editingLine ? 'Save changes' : `Save to ${shop}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
