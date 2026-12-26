import { Pencil, Settings2, Trash2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { ShopName } from '../../types/farmio';

interface ShopStripProps {
  shops: readonly string[];
  customShops?: readonly string[];
  selected: 'ALL' | ShopName;
  shopCounts: Record<ShopName, number>;
  totalLines: number;
  allowAll?: boolean;
  onSelect: (shop: 'ALL' | ShopName) => void;
  onAddCustomer?: () => void;
  onRenameCustomer?: (shop: string) => void;
  onDeleteCustomer?: (shop: string) => void;
  onManageCustomers?: () => void;
}

export function ShopStrip({
  shops,
  customShops = [],
  selected,
  shopCounts,
  totalLines,
  allowAll = true,
  onSelect,
  onAddCustomer,
  onRenameCustomer,
  onDeleteCustomer,
  onManageCustomers,
}: ShopStripProps) {
  const isSelectedCustom = selected !== 'ALL' && customShops.includes(selected);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const el = tabRefs.current[selected];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [selected, shops.length]);

  return (
    <div className="space-y-2 no-print">
      <div className="flex flex-col sm:flex-row sm:items-start gap-2">
        <div
          className="flex flex-1 min-w-0 items-center sm:flex-wrap gap-1.5 overflow-x-auto sm:overflow-visible no-scrollbar py-0.5"
          role="tablist"
          aria-label="Shop selector"
        >
          {allowAll && (
            <button
              ref={(el) => {
                tabRefs.current['ALL'] = el;
              }}
              type="button"
              role="tab"
              aria-selected={selected === 'ALL'}
              onClick={() => onSelect('ALL')}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A] ${
                selected === 'ALL'
                  ? 'bg-[#1B6B3A] text-white'
                  : 'border border-[#D7E3D9] bg-white text-[#142319] hover:bg-[#EAF2EC]'
              }`}
            >
              <span>All {shops.length} shops</span>
              <span
                className={`font-mono text-xs tabular-nums ${selected === 'ALL' ? 'text-white/80' : 'text-[#4B5E50]'}`}
              >
                {totalLines}
              </span>
            </button>
          )}
          {shops.map((shop) => {
            const isActive = selected === shop;
            const count = shopCounts[shop] ?? 0;
            return (
              <button
                key={shop}
                ref={(el) => {
                  tabRefs.current[shop] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelect(shop)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A] ${
                  isActive
                    ? 'bg-[#1B6B3A] text-white'
                    : 'border border-[#D7E3D9] bg-white text-[#142319] hover:bg-[#EAF2EC]'
                }`}
              >
                <span>{shop}</span>
                {count > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${isActive ? 'text-white/85' : 'text-[#1B6B3A]'}`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onAddCustomer && (
            <button
              type="button"
              onClick={onAddCustomer}
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#1B6B3A]/40 bg-[#E6F4EB] px-3.5 text-sm font-semibold text-[#1B6B3A] whitespace-nowrap transition-colors hover:bg-[#d5ebd9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A]"
            >
              + Add Customer
            </button>
          )}
          {onManageCustomers && customShops.length > 0 && (
            <button
              type="button"
              onClick={onManageCustomers}
              aria-label={`Manage custom customers (${customShops.length})`}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D7E3D9] bg-white px-3 text-xs font-semibold text-[#142319] whitespace-nowrap transition-colors hover:bg-[#EAF2EC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A]"
            >
              <Settings2 className="h-3.5 w-3.5 text-[#1B6B3A]" aria-hidden="true" />
              <span>Customers ({customShops.length})</span>
            </button>
          )}
        </div>
      </div>

      {isSelectedCustom && (onRenameCustomer || onDeleteCustomer) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D7E3D9] bg-white px-3.5 py-2">
          <p className="text-xs text-[#4B5E50]">
            Custom customer: <strong className="text-[#142319]">{selected}</strong>
          </p>
          <div className="flex items-center gap-2">
            {onRenameCustomer && (
              <button
                type="button"
                onClick={() => onRenameCustomer(selected)}
                aria-label={`Rename ${selected}`}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#BCCDBD] bg-[#F4F8F4] px-2.5 text-xs font-semibold text-[#142319] hover:bg-[#EAF2EC]"
              >
                <Pencil className="h-3.5 w-3.5 text-[#1B6B3A]" aria-hidden="true" />
                <span>Rename</span>
              </button>
            )}
            {onDeleteCustomer && (
              <button
                type="button"
                onClick={() => onDeleteCustomer(selected)}
                aria-label={`Delete ${selected}`}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#B4322B]/35 bg-white px-2.5 text-xs font-semibold text-[#B4322B] hover:bg-[#FBECEB]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
