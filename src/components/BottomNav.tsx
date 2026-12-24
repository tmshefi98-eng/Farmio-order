import { BookOpen, Camera, ClipboardList, History } from 'lucide-react';
import { AppTab } from '../types/veg';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  pendingCount: number;
  slipCount: number;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  pendingCount,
  slipCount,
}: BottomNavProps) {
  const tabs: {
    id: AppTab;
    label: string;
    icon: typeof ClipboardList;
    hint?: number;
  }[] = [
    { id: 'today', label: 'Today', icon: ClipboardList, hint: pendingCount },
    { id: 'catalog', label: 'Catalog', icon: BookOpen },
    { id: 'slips', label: 'Slips', icon: Camera, hint: slipCount },
    { id: 'history', label: 'History', icon: History },
  ];

  return (
    <nav
      aria-label="Bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E0E5DD] bg-white/95 backdrop-blur-md md:hidden pb-safe no-print"
    >
      <div className="grid h-14 grid-cols-4 items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F6E43] ${
                isActive ? 'text-[#1F6E43]' : 'text-[#566157] hover:text-[#172119]'
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon
                  className="h-5 w-5"
                  strokeWidth={isActive ? 2.25 : 1.75}
                  aria-hidden="true"
                />
                {typeof tab.hint === 'number' && tab.hint > 0 && (
                  <span
                    className={`absolute -right-2.5 -top-1 text-[10px] font-semibold tabular-nums leading-none ${
                      isActive ? 'text-[#1F6E43]' : 'text-[#566157]'
                    }`}
                  >
                    {tab.hint}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium leading-none tracking-tight whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
