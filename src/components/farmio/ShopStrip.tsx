import { UserPlus } from 'lucide-react';
import { ShopName } from '../../types/farmio';

interface ShopStripProps {
  shops: readonly string[];
  selected: 'ALL' | ShopName;
  shopCounts: Record<ShopName, number>;
  totalLines: number;
  allowAll?: boolean;
  onSelect: (shop: 'ALL' | ShopName) => void;
  onAddCustomer?: () => void;
}

export function ShopStrip({
  shops,
  selected,
  shopCounts,
  totalLines,
  allowAll = true,
  onSelect,
  onAddCustomer,
}: ShopStripProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 no-print">
      <div
        className="flex flex-1 min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
        role="tablist"
        aria-label="Shop selector"
      >
        {allowAll && (
          <button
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

      {onAddCustomer && (
        <button
          type="button"
          onClick={onAddCustomer}
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 self-start sm:self-auto rounded-xl border border-[#1B6B3A]/40 bg-[#E6F4EB] px-3.5 text-sm font-semibold text-[#1B6B3A] whitespace-nowrap transition-colors hover:bg-[#d5ebd9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A]"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Add New Customer</span>
        </button>
      )}
    </div>
  );
}
