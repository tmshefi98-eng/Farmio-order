import { Plus } from 'lucide-react';
import { AppTab } from '../../types/farmio';

interface FarmioHeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenAdd: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'orders', label: 'Orders' },
  { id: 'ocr', label: 'Scan OCR' },
  { id: 'excel', label: 'Excel' },
  { id: 'vegetables', label: 'Vegetables' },
  { id: 'backup', label: 'Backup' },
];

export function FarmioHeader({ activeTab, onSelectTab, onOpenAdd }: FarmioHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#D7E3D9] bg-white/95 backdrop-blur-md pt-safe no-print">
      <div className="mx-auto flex h-13 md:h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectTab('orders')}
          className="font-display text-lg font-extrabold tracking-tight text-[#1B6B3A] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A] rounded-md"
        >
          FARMIO ORDER
        </button>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A] rounded-sm ${
                  isActive ? 'text-[#142319]' : 'text-[#4B5E50] hover:text-[#142319]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span aria-hidden="true" className="absolute inset-x-0 -bottom-[21px] h-0.5 bg-[#1B6B3A]" />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onOpenAdd}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1B6B3A] px-3.5 sm:px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#14532D] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A] focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add order</span>
        </button>
      </div>
    </header>
  );
}
