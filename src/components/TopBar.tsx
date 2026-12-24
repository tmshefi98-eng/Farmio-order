import { Plus } from 'lucide-react';
import { AppTab } from '../types/veg';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenAddItem: () => void;
}

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'slips', label: 'Slips' },
  { id: 'history', label: 'History' },
];

export function TopBar({ activeTab, onSelectTab, onOpenAddItem }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E0E5DD] bg-[#F7F8F6]/92 backdrop-blur-md pt-safe no-print">
      <div className="mx-auto flex h-13 md:h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectTab('today')}
          className="font-display text-lg font-bold tracking-tight text-[#172119] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6E43] rounded-md"
        >
          Daily Veg Orders
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6E43] rounded-sm ${
                  isActive
                    ? 'text-[#172119]'
                    : 'text-[#566157] hover:text-[#172119]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-0.5 bg-[#1F6E43]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenAddItem}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1F6E43] px-3.5 sm:px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#185735] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6E43] focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add item</span>
          </button>
        </div>
      </div>
    </header>
  );
}
