import { Camera, ClipboardList, HardDriveDownload, Leaf, Sheet } from 'lucide-react';
import { AppTab } from '../../types/farmio';

interface FarmioBottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  totalLines: number;
  photoCount: number;
}

export function FarmioBottomNav({
  activeTab,
  onSelectTab,
  totalLines,
  photoCount,
}: FarmioBottomNavProps) {
  const items: Array<{ id: AppTab; label: string; icon: typeof ClipboardList; count?: number }> = [
    { id: 'orders', label: 'Orders', icon: ClipboardList, count: totalLines },
    { id: 'ocr', label: 'OCR', icon: Camera, count: photoCount },
    { id: 'excel', label: 'Excel', icon: Sheet },
    { id: 'vegetables', label: 'Items', icon: Leaf },
    { id: 'backup', label: 'Backup', icon: HardDriveDownload },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#D7E3D9] bg-white/95 backdrop-blur-md md:hidden pb-safe no-print"
    >
      <div className="grid h-14 grid-cols-5 items-center">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1B6B3A] ${
                isActive ? 'text-[#1B6B3A]' : 'text-[#4B5E50]'
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" />
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="absolute -right-2.5 -top-1 text-[10px] font-semibold tabular-nums leading-none">
                    {item.count}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium leading-none tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
