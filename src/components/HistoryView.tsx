import { ChevronRight, Download, RotateCcw, Upload } from 'lucide-react';
import { ChangeEvent, useMemo, useState } from 'react';
import {
  AppSettings,
  AppStoreData,
  CURRENCY_META,
  CurrencyCode,
} from '../types/veg';
import { formatHistoryDate } from '../utils/date';
import { formatMoney, getOrderTotals } from '../utils/format';
import { downloadJsonBackup, estimateStorageBytes } from '../utils/storage';

interface HistoryViewProps {
  store: AppStoreData;
  selectedDate: string;
  onOpenDate: (date: string) => void;
  onCopyToDate: (fromDate: string, targetDate: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportStore: (imported: AppStoreData) => void;
}

export function HistoryView({
  store,
  selectedDate,
  onOpenDate,
  onCopyToDate,
  onUpdateSettings,
  onImportStore,
}: HistoryViewProps) {
  const [importMessage, setImportMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const sortedOrders = useMemo(() => {
    return Object.values(store.orders)
      .filter((o) => o.items.length > 0 || o.slips.length > 0)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [store.orders]);

  const aggregate = useMemo(() => {
    let totalItems = 0;
    let totalSlips = 0;
    let totalSpend = 0;
    for (const order of sortedOrders) {
      const t = getOrderTotals(order);
      totalItems += t.totalItems;
      totalSlips += order.slips.length;
      totalSpend += t.slipsSubtotal > 0 ? t.slipsSubtotal : t.itemsSubtotal;
    }
    return { days: sortedOrders.length, totalItems, totalSlips, totalSpend };
  }, [sortedOrders]);

  const storageKb = Math.round(estimateStorageBytes() / 1024);

  const handleImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<AppStoreData>;
        if (!parsed || typeof parsed !== 'object' || !parsed.orders || !Array.isArray(parsed.catalog)) {
          throw new Error('Invalid backup file format.');
        }
        onImportStore({
          version: 1,
          orders: parsed.orders,
          catalog: parsed.catalog,
          settings: {
            currency: parsed.settings?.currency ?? store.settings.currency,
            defaultVendor: parsed.settings?.defaultVendor ?? store.settings.defaultVendor,
          },
        });
        setImportMessage({ type: 'ok', text: 'Backup restored successfully.' });
      } catch (err) {
        setImportMessage({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not import backup.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#566157]">Saved records & preferences</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#172119]">
          Order history
        </h1>
      </div>

      {/* Overview metrics strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#E0E5DD] bg-white p-4">
          <p className="text-xs text-[#566157]">Order days</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#172119]">
            {aggregate.days}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E0E5DD] bg-white p-4">
          <p className="text-xs text-[#566157]">Items logged</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#172119]">
            {aggregate.totalItems}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E0E5DD] bg-white p-4">
          <p className="text-xs text-[#566157]">Attached slips</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#172119]">
            {aggregate.totalSlips}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E0E5DD] bg-white p-4">
          <p className="text-xs text-[#566157]">Total value</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#1F6E43] truncate">
            {formatMoney(aggregate.totalSpend, store.settings.currency)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-[#172119]">
            Daily logs
          </h2>
          {sortedOrders.length === 0 ? (
            <div className="rounded-2xl border border-[#E0E5DD] bg-white p-8 text-center">
              <p className="text-sm font-medium text-[#172119]">No past orders yet</p>
              <p className="mt-1 text-xs text-[#566157]">Orders you create will appear here automatically.</p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E0E5DD] bg-white divide-y divide-[#EFF2ED] overflow-hidden">
              {sortedOrders.map((order) => {
                const t = getOrderTotals(order);
                const spend = t.slipsSubtotal > 0 ? t.slipsSubtotal : t.itemsSubtotal;
                return (
                  <div
                    key={order.date}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5 hover:bg-[#F7F8F6]/70 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDate(order.date)}
                      className="flex flex-1 min-w-0 items-center justify-between gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6E43] rounded-lg"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-[15px] font-semibold text-[#172119] truncate">
                          {formatHistoryDate(order.date)}
                        </p>
                        <p className="mt-0.5 text-xs text-[#566157] tabular-nums">
                          <span>{t.checkedItems}/{t.totalItems} bought</span>
                          {order.slips.length > 0 && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{order.slips.length} slip{order.slips.length === 1 ? '' : 's'}</span>
                            </>
                          )}
                          {order.orderNote && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{order.orderNote}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#172119]">
                          {spend > 0 ? formatMoney(spend, store.settings.currency) : '—'}
                        </span>
                        <ChevronRight className="h-4 w-4 text-[#788479]" aria-hidden="true" />
                      </div>
                    </button>

                    {order.date !== selectedDate && order.items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onCopyToDate(order.date, selectedDate)}
                        className="inline-flex min-h-[36px] self-start sm:self-auto items-center gap-1.5 rounded-lg border border-[#E0E5DD] bg-white px-2.5 text-xs font-medium text-[#172119] hover:bg-[#EFF2ED] whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-[#1F6E43]" aria-hidden="true" />
                        <span>Copy to current</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Settings & Backup */}
        <aside className="rounded-2xl border border-[#E0E5DD] bg-white p-5 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#172119]">
              Preferences
            </h2>
            <p className="mt-0.5 text-xs text-[#566157]">
              Stored locally on this device ({storageKb} KB used).
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="setting-currency" className="block text-sm font-medium text-[#172119] mb-1.5">
                Currency
              </label>
              <select
                id="setting-currency"
                value={store.settings.currency}
                onChange={(e) => onUpdateSettings({ currency: e.target.value as CurrencyCode })}
                className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] bg-white px-3 text-sm text-[#172119] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
              >
                {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_META[code].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="setting-vendor" className="block text-sm font-medium text-[#172119] mb-1.5">
                Default vendor label
              </label>
              <input
                id="setting-vendor"
                type="text"
                value={store.settings.defaultVendor}
                onChange={(e) => onUpdateSettings({ defaultVendor: e.target.value })}
                placeholder="e.g. Morning Market"
                className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] px-3.5 text-sm text-[#172119] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
              />
            </div>
          </div>

          <div className="border-t border-[#EFF2ED] pt-4 space-y-2.5">
            <h3 className="font-display text-sm font-semibold text-[#172119]">
              Backup & restore
            </h3>
            <button
              type="button"
              onClick={() => downloadJsonBackup(store)}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[#CBD3C7] bg-white px-4 text-sm font-medium text-[#172119] hover:bg-[#EFF2ED]"
            >
              <Download className="h-4 w-4 text-[#1F6E43]" aria-hidden="true" />
              <span>Download JSON backup</span>
            </button>
            <label className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#CBD3C7] bg-[#F7F8F6] px-4 text-sm font-medium text-[#172119] hover:bg-[#EFF2ED]">
              <Upload className="h-4 w-4 text-[#1F6E43]" aria-hidden="true" />
              <span>Restore from backup</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImport}
                className="sr-only"
              />
            </label>
            {importMessage && (
              <p
                className={`text-xs font-medium ${
                  importMessage.type === 'ok' ? 'text-[#1F6E43]' : 'text-[#B4322B]'
                }`}
              >
                {importMessage.text}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
