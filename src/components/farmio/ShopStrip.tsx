import { SHOPS, ShopName } from '../../types/farmio';

interface ShopStripProps {
  selected: 'ALL' | ShopName;
  shopCounts: Record<ShopName, number>;
  totalLines: number;
  allowAll?: boolean;
  onSelect: (shop: 'ALL' | ShopName) => void;
}

export function ShopStrip({
  selected,
  shopCounts,
  totalLines,
  allowAll = true,
  onSelect,
}: ShopStripProps) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 no-print" role="tablist" aria-label="Shop selector">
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
          <span>All 8 shops</span>
          <span className={`font-mono text-xs tabular-nums ${selected === 'ALL' ? 'text-white/80' : 'text-[#4B5E50]'}`}>
            {totalLines}
          </span>
        </button>
      )}
      {SHOPS.map((shop) => {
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
              <span className={`font-mono text-xs tabular-nums ${isActive ? 'text-white/85' : 'text-[#1B6B3A]'}`}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
