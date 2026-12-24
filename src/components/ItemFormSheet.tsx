import { Camera, ImagePlus, Minus, Plus, Trash2, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  CURRENCY_META,
  CatalogItem,
  CurrencyCode,
  OrderItem,
  OrderUnit,
  UNIT_LABELS,
  UNIT_STEPS,
  UNITS,
  VegCategory,
} from '../types/veg';
import { formatMoney, formatQty } from '../utils/format';
import { compressImageFile } from '../utils/image';

interface ItemFormSheetProps {
  open: boolean;
  editingItem: OrderItem | null;
  catalog: CatalogItem[];
  currency: CurrencyCode;
  defaultVendor: string;
  onClose: () => void;
  onSave: (
    itemData: Omit<OrderItem, 'id' | 'createdAt' | 'checked'> & { id?: string },
    saveToCatalog: boolean
  ) => void;
  onDelete?: (id: string) => void;
}

export function ItemFormSheet({
  open,
  editingItem,
  catalog,
  currency,
  defaultVendor,
  onClose,
  onSave,
  onDelete,
}: ItemFormSheetProps) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState<OrderUnit>('kg');
  const [category, setCategory] = useState<VegCategory>('daily');
  const [unitPriceStr, setUnitPriceStr] = useState('');
  const [note, setNote] = useState('');
  const [vendor, setVendor] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [saveToCatalog, setSaveToCatalog] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [compressing, setCompressing] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setName(editingItem.name);
      setQuantity(editingItem.quantity);
      setUnit(editingItem.unit);
      setCategory(editingItem.category);
      setUnitPriceStr(
        typeof editingItem.unitPrice === 'number' ? String(editingItem.unitPrice) : ''
      );
      setNote(editingItem.note ?? '');
      setVendor(editingItem.vendor ?? '');
      setPhotoDataUrl(editingItem.photoDataUrl);
      setSaveToCatalog(false);
    } else {
      setName('');
      setQuantity(1);
      setUnit('kg');
      setCategory('daily');
      setUnitPriceStr('');
      setNote('');
      setVendor(defaultVendor);
      setPhotoDataUrl(undefined);
      setSaveToCatalog(true);
    }
    setPhotoError('');
    setCompressing(false);
    setTimeout(() => {
      if (!editingItem && nameInputRef.current) {
        nameInputRef.current.focus();
      }
    }, 80);
  }, [open, editingItem, defaultVendor]);

  const suggestions = useMemo(() => {
    if (editingItem) return [];
    const query = name.trim().toLowerCase();
    if (!query) return catalog.slice(0, 8);
    return catalog
      .filter((c) => c.name.toLowerCase().includes(query))
      .slice(0, 8);
  }, [catalog, editingItem, name]);

  if (!open) return null;

  const step = UNIT_STEPS[unit];
  const parsedPrice = unitPriceStr.trim() === '' ? undefined : Number(unitPriceStr);
  const lineTotal =
    typeof parsedPrice === 'number' && !Number.isNaN(parsedPrice) && parsedPrice > 0
      ? parsedPrice * quantity
      : 0;

  const applyCatalogItem = (cat: CatalogItem) => {
    setName(cat.name);
    setCategory(cat.category);
    setUnit(cat.defaultUnit);
    setQuantity(cat.defaultQty);
    setUnitPriceStr(typeof cat.typicalPrice === 'number' ? String(cat.typicalPrice) : '');
    setNote(cat.note ?? '');
    setSaveToCatalog(false);
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setCompressing(true);
    try {
      const dataUrl = await compressImageFile(file, { maxDimension: 900, quality: 0.7 });
      setPhotoDataUrl(dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not attach image.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
    const safePrice =
      typeof parsedPrice === 'number' && Number.isFinite(parsedPrice) && parsedPrice >= 0
        ? parsedPrice
        : undefined;

    onSave(
      {
        id: editingItem?.id,
        name: trimmed,
        quantity: safeQty,
        unit,
        category,
        unitPrice: safePrice,
        note: note.trim() || undefined,
        vendor: vendor.trim() || undefined,
        photoDataUrl,
      },
      !editingItem && saveToCatalog && !catalog.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#172119]/45 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-form-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-lg rounded-t-3xl md:rounded-2xl bg-white shadow-xl animate-sheet-up max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#CBD3C7] md:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between border-b border-[#E0E5DD] px-5 py-4">
          <h2 id="item-form-title" className="font-display text-lg font-semibold text-[#172119]">
            {editingItem ? 'Edit item' : 'Add vegetable'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#566157] hover:bg-[#EFF2ED] hover:text-[#172119]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          <div className="overflow-y-auto px-5 py-4 space-y-4">
            <div>
              <label htmlFor="veg-name" className="block text-sm font-medium text-[#172119] mb-1.5">
                Item name
              </label>
              <input
                ref={nameInputRef}
                id="veg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Tomato, Spinach, Green Chili"
                className="w-full min-h-[44px] rounded-lg border border-[#CBD3C7] bg-white px-3.5 text-sm text-[#172119] placeholder:text-[#788479] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
              />
              {!editingItem && suggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {suggestions.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => applyCatalogItem(cat)}
                      className="min-h-[34px] rounded-lg border border-[#E0E5DD] bg-[#F7F8F6] px-2.5 text-xs font-medium text-[#172119] transition-colors hover:border-[#1F6E43] hover:bg-[#E9F3EC] whitespace-nowrap"
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="veg-qty" className="block text-sm font-medium text-[#172119] mb-1.5">
                  Quantity
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(step, Number((q - step).toFixed(2))))}
                    aria-label="Decrease quantity"
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#CBD3C7] bg-[#F7F8F6] text-[#172119] hover:bg-[#EFF2ED]"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <input
                    id="veg-qty"
                    type="number"
                    min="0.05"
                    step="any"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] bg-white px-2 text-center font-mono text-sm font-medium tabular-nums text-[#172119] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Number((q + step).toFixed(2)))}
                    aria-label="Increase quantity"
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#CBD3C7] bg-[#F7F8F6] text-[#172119] hover:bg-[#EFF2ED]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="veg-unit" className="block text-sm font-medium text-[#172119] mb-1.5">
                  Unit
                </label>
                <select
                  id="veg-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as OrderUnit)}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="veg-category" className="block text-sm font-medium text-[#172119] mb-1.5">
                  Category
                </label>
                <select
                  id="veg-category"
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
                <label htmlFor="veg-price" className="block text-sm font-medium text-[#172119] mb-1.5">
                  Price per {unit} ({CURRENCY_META[currency].symbol.trim()})
                </label>
                <input
                  id="veg-price"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={unitPriceStr}
                  onChange={(e) => setUnitPriceStr(e.target.value)}
                  placeholder="Optional"
                  className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] bg-white px-3.5 font-mono text-sm tabular-nums text-[#172119] placeholder:font-sans placeholder:text-[#788479] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                />
                {lineTotal > 0 && (
                  <p className="mt-1 text-xs text-[#566157] tabular-nums">
                    Line estimate: {formatQty(quantity)} {unit} ={' '}
                    <span className="font-semibold text-[#172119]">
                      {formatMoney(lineTotal, currency)}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="veg-note" className="block text-sm font-medium text-[#172119] mb-1.5">
                  Quality note
                </label>
                <input
                  id="veg-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Tender pods, medium size"
                  className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] bg-white px-3.5 text-sm text-[#172119] placeholder:text-[#788479] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                />
              </div>

              <div>
                <label htmlFor="veg-vendor" className="block text-sm font-medium text-[#172119] mb-1.5">
                  Vendor
                </label>
                <input
                  id="veg-vendor"
                  type="text"
                  value={vendor}
                  onChange={(e) => setVendor(e.target.value)}
                  placeholder="Optional"
                  className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] bg-white px-3.5 text-sm text-[#172119] placeholder:text-[#788479] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#172119] mb-1.5">
                Item photo (optional)
              </span>
              {photoDataUrl ? (
                <div className="flex items-center gap-3 rounded-xl border border-[#E0E5DD] bg-[#F7F8F6] p-2.5">
                  <img
                    src={photoDataUrl}
                    alt={`${name || 'Item'} attachment`}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 rounded-lg object-cover border border-[#E0E5DD]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#172119]">Photo attached</p>
                    <p className="text-xs text-[#566157]">Saved locally for this order</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl(undefined)}
                    className="min-h-[40px] rounded-lg px-3 text-xs font-medium text-[#B4322B] hover:bg-[#FBECEB]"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="relative flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#CBD3C7] bg-[#F7F8F6] px-3 text-sm font-medium text-[#172119] transition-colors hover:bg-[#EFF2ED]">
                    <Camera className="h-4 w-4 text-[#1F6E43]" aria-hidden="true" />
                    <span>{compressing ? 'Saving...' : 'Take photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoChange}
                      className="sr-only"
                      disabled={compressing}
                    />
                  </label>
                  <label className="relative flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#CBD3C7] bg-[#F7F8F6] px-3 text-sm font-medium text-[#172119] transition-colors hover:bg-[#EFF2ED]">
                    <ImagePlus className="h-4 w-4 text-[#1F6E43]" aria-hidden="true" />
                    <span>Gallery</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="sr-only"
                      disabled={compressing}
                    />
                  </label>
                </div>
              )}
              {photoError && (
                <p className="mt-1.5 text-xs text-[#B4322B]">{photoError}</p>
              )}
            </div>

            {!editingItem && name.trim() && !catalog.some((c) => c.name.toLowerCase() === name.trim().toLowerCase()) && (
              <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm text-[#566157]">
                <input
                  type="checkbox"
                  checked={saveToCatalog}
                  onChange={(e) => setSaveToCatalog(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD3C7] text-[#1F6E43] accent-[#1F6E43]"
                />
                <span>Save &ldquo;{name.trim()}&rdquo; to Catalog for quick reuse</span>
              </label>
            )}
          </div>

          <div className="flex items-center gap-2.5 border-t border-[#E0E5DD] px-5 py-4 pb-safe">
            {editingItem && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingItem.id);
                  onClose();
                }}
                aria-label="Delete item"
                className="flex min-h-[46px] min-w-[46px] items-center justify-center rounded-lg border border-[#E0E5DD] text-[#B4322B] hover:bg-[#FBECEB]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-lg border border-[#CBD3C7] bg-white px-4 text-sm font-medium text-[#172119] hover:bg-[#EFF2ED]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[46px] flex-1 rounded-lg bg-[#1F6E43] px-4 text-sm font-medium text-white hover:bg-[#185735] active:scale-[0.99] transition-transform"
            >
              {editingItem ? 'Save changes' : 'Add to order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
