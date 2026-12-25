import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { DailyOrder } from '../types/veg';
import {
  formatDayNumber,
  formatShortWeekday,
  getDateStripKeys,
  getRelativeDateKey,
  getTodayKey,
} from '../utils/date';

interface DateScrollerProps {
  selectedDate: string;
  orders: Record<string, DailyOrder>;
  onSelectDate: (date: string) => void;
}

export function DateScroller({ selectedDate, orders, onSelectDate }: DateScrollerProps) {
  const today = getTodayKey();
  const stripKeys = getDateStripKeys(selectedDate, 3, 3);

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 no-print">
      <button
        type="button"
        onClick={() => onSelectDate(getRelativeDateKey(-1, selectedDate))}
        aria-label="Previous day"
        className="flex min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-[#4B5E50] transition-colors hover:bg-[#EAF2EC] hover:text-[#142319] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A]"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="flex flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {stripKeys.map((key) => {
          const isSelected = key === selectedDate;
          const isToday = key === today;
          const itemCount = orders[key]?.items?.length ?? 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDate(key)}
              aria-pressed={isSelected}
              className={`flex min-h-[54px] min-w-[48px] flex-1 flex-col items-center justify-center rounded-xl px-2 py-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A] ${
                isSelected
                  ? 'bg-[#1B6B3A] text-white'
                  : isToday
                    ? 'bg-[#E6F4EB] text-[#142319] hover:bg-[#d5ebd9]'
                    : 'bg-white text-[#4B5E50] border border-[#D7E3D9] hover:border-[#BCCDBD] hover:text-[#142319]'
              }`}
            >
              <span
                className={`text-[11px] font-medium leading-none ${
                  isSelected ? 'text-white/80' : 'text-[#4B5E50]'
                }`}
              >
                {formatShortWeekday(key)}
              </span>
              <span className="mt-1 text-sm font-semibold tabular-nums leading-none">
                {formatDayNumber(key)}
              </span>
              <span
                className={`mt-1 text-[10px] tabular-nums leading-none ${
                  itemCount === 0
                    ? 'opacity-0'
                    : isSelected
                      ? 'text-white/85'
                      : 'text-[#1B6B3A]'
                }`}
                aria-hidden={itemCount === 0}
              >
                {itemCount > 0 ? `${itemCount}` : '0'}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onSelectDate(getRelativeDateKey(1, selectedDate))}
        aria-label="Next day"
        className="flex min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-[#4B5E50] transition-colors hover:bg-[#EAF2EC] hover:text-[#142319] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6B3A]"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>

      <label
        title="Jump to date"
        className="relative flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#D7E3D9] bg-white text-[#4B5E50] transition-colors hover:border-[#BCCDBD] hover:text-[#142319] focus-within:ring-2 focus-within:ring-[#1B6B3A]"
      >
        <Calendar className="h-4 w-4" aria-hidden="true" />
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => {
            if (e.target.value) onSelectDate(e.target.value);
          }}
          aria-label="Choose date"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}
