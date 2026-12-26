import { useEffect, useMemo, useState } from 'react';
import { AddCustomerModal } from './components/farmio/AddCustomerModal';
import { BackupAndApkView } from './components/farmio/BackupAndApkView';
import {
  DeleteCustomerConfirmModal,
  ManageCustomersModal,
  RenameCustomerModal,
} from './components/farmio/CustomerManageModals';
import { ExcelSheetView } from './components/farmio/ExcelSheetView';
import { FarmioBottomNav } from './components/farmio/FarmioBottomNav';
import { FarmioHeader } from './components/farmio/FarmioHeader';
import { OcrScanView } from './components/farmio/OcrScanView';
import { OrderLineSheet } from './components/farmio/OrderLineSheet';
import { OrdersView } from './components/farmio/OrdersView';
import { VegetablesView } from './components/farmio/VegetablesView';
import {
  AppTab,
  AttachedPhoto,
  DayRecord,
  FarmioStore,
  OcrDraftItem,
  OrderLine,
  OrderUnit,
  SHOPS,
  ShopName,
  VegetableItem,
} from './types/farmio';
import { getTodayKey } from './utils/date';
import {
  buildDailyOrderSheet,
  isSameDailySheetVegetable,
} from './utils/dailyOrderSheet';
import { buildConsolidatedMatrix } from './utils/farmioMatrix';
import {
  clearCustomerUnfinishedLines,
  deleteCustomCustomer,
  getAllShops,
  isDefaultShop,
  renameCustomCustomerInDays,
  validateNewCustomerName,
  validateRenameCustomerName,
} from './utils/farmioShops';
import { ensureDayRecord, loadFarmioStore, saveFarmioStore } from './utils/farmioStorage';
import { createId } from './utils/format';

export default function App() {
  const [store, setStore] = useState<FarmioStore>(() => loadFarmioStore());
  const [activeTab, setActiveTab] = useState<AppTab>('orders');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());
  const [selectedShop, setSelectedShop] = useState<'ALL' | ShopName>('ALL');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [manageCustomersOpen, setManageCustomersOpen] = useState(false);
  const [renameCustomerTarget, setRenameCustomerTarget] = useState<string | null>(null);
  const [deleteCustomerTarget, setDeleteCustomerTarget] = useState<string | null>(null);
  const [sheetDefaultShop, setSheetDefaultShop] = useState<ShopName>(SHOPS[0]);
  const [editingLine, setEditingLine] = useState<OrderLine | null>(null);
  const [toast, setToast] = useState<{ msg: string; error?: boolean } | null>(null);

  const allShops = useMemo(() => getAllShops(store.customShops, SHOPS), [store.customShops]);

  const showToast = (msg: string, error = false) => setToast({ msg, error });

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const res = saveFarmioStore(store);
    if (!res.ok && res.error) showToast(res.error, true);
  }, [store]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSheetOpen(false);
        setAddCustomerOpen(false);
        setManageCustomersOpen(false);
        setRenameCustomerTarget(null);
        setDeleteCustomerTarget(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const currentDay = useMemo(
    () => ensureDayRecord(store.days, selectedDate),
    [store.days, selectedDate]
  );

  const matrix = useMemo(
    () => buildConsolidatedMatrix(currentDay, allShops),
    [currentDay, allShops]
  );

  const dailySheet = useMemo(
    () => buildDailyOrderSheet(currentDay),
    [currentDay]
  );

  const updateDay = (date: string, updater: (day: DayRecord) => DayRecord) => {
    setStore((prev) => {
      const existing = ensureDayRecord(prev.days, date);
      return {
        ...prev,
        days: {
          ...prev.days,
          [date]: {
            ...updater(existing),
            date,
            updatedAt: Date.now(),
          },
        },
      };
    });
  };

  const openAddSheet = (shop?: ShopName) => {
    setEditingLine(null);
    setSheetDefaultShop(shop ?? (selectedShop === 'ALL' ? SHOPS[0] : selectedShop));
    setSheetOpen(true);
  };

  const handleSaveOrderLine = (
    data: {
      id?: string;
      shop: ShopName;
      vegetable: string;
      malayalamName?: string;
      quantity: number;
      unit: OrderUnit;
      note?: string;
    },
    addNewVeg: boolean
  ) => {
    setStore((prev) => {
      const day = ensureDayRecord(prev.days, selectedDate);
      let nextLines: OrderLine[];

      if (data.id) {
        nextLines = day.lines.map((l) =>
          l.id === data.id
            ? {
                ...l,
                shop: data.shop,
                vegetable: data.vegetable,
                malayalamName: data.malayalamName,
                quantity: data.quantity,
                unit: data.unit,
                note: data.note,
              }
            : l
        );
      } else {
        // Merge only into a matching unfinished manual line (never alter confirmed orders)
        const existing = day.lines.find(
          (l) =>
            l.shop === data.shop &&
            l.vegetable.toLowerCase() === data.vegetable.toLowerCase() &&
            l.unit === data.unit &&
            l.source === 'manual' &&
            !l.confirmed &&
            !l.note &&
            !data.note
        );
        if (existing) {
          nextLines = day.lines.map((l) =>
            l.id === existing.id
              ? {
                  ...l,
                  quantity: Number((l.quantity + data.quantity).toFixed(2)),
                  malayalamName: l.malayalamName || data.malayalamName,
                }
              : l
          );
        } else {
          nextLines = [
            ...day.lines,
            {
              id: createId('line'),
              shop: data.shop,
              vegetable: data.vegetable,
              malayalamName: data.malayalamName,
              quantity: data.quantity,
              unit: data.unit,
              note: data.note,
              source: 'manual',
              createdAt: Date.now(),
            },
          ];
        }
      }

      const nextVegetables = addNewVeg
        ? [
            ...prev.vegetables,
            {
              id: createId('veg'),
              name: data.vegetable,
              malayalamName: data.malayalamName,
              defaultUnit: data.unit,
              defaultQty: data.quantity,
            },
          ]
        : prev.vegetables;

      return {
        ...prev,
        vegetables: nextVegetables,
        days: {
          ...prev.days,
          [selectedDate]: {
            ...day,
            lines: nextLines,
            updatedAt: Date.now(),
          },
        },
      };
    });
    showToast(data.id ? `Updated ${data.vegetable}` : `Saved ${data.vegetable} for ${data.shop}`);
  };

  const handleAdjustQty = (id: string, delta: number) => {
    updateDay(selectedDate, (day) => ({
      ...day,
      lines: day.lines.map((l) =>
        l.id === id
          ? { ...l, quantity: Math.max(0.1, Number((l.quantity + delta).toFixed(2))) }
          : l
      ),
    }));
  };

  const handleDeleteLine = (id: string) => {
    updateDay(selectedDate, (day) => ({
      ...day,
      lines: day.lines.filter((l) => l.id !== id),
    }));
    showToast('Order line removed');
  };

  const handleClearCustomerOrder = (shop: ShopName) => {
    let clearedCount = 0;
    setStore((prev) => {
      const existing = ensureDayRecord(prev.days, selectedDate);
      const { nextLines, cleared } = clearCustomerUnfinishedLines(existing.lines, shop);
      clearedCount = cleared;
      if (cleared === 0) return prev;
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDate]: {
            ...existing,
            lines: nextLines,
            updatedAt: Date.now(),
          },
        },
      };
    });
    if (clearedCount > 0) {
      showToast(
        `Cleared ${clearedCount} unfinished item${clearedCount === 1 ? '' : 's'} for ${shop}`
      );
    } else {
      showToast(`No unfinished order to clear for ${shop}`);
    }
  };

  const handleAddCustomer = (rawName: string): { ok: true } | { ok: false; error: string } => {
    const check = validateNewCustomerName(rawName, allShops);
    if (!check.ok) return check;
    setStore((prev) => {
      const currentCustom = prev.customShops ?? [];
      return {
        ...prev,
        customShops: [...currentCustom, check.name],
      };
    });
    setSelectedShop(check.name);
    showToast(`Added customer "${check.name}"`);
    return { ok: true };
  };

  const handleRenameCustomer = (
    currentName: string,
    rawNewName: string
  ): { ok: true } | { ok: false; error: string } => {
    const check = validateRenameCustomerName(currentName, rawNewName, allShops, SHOPS);
    if (!check.ok) return check;
    setStore((prev) => {
      const currentCustom = prev.customShops ?? [];
      const nextCustom = currentCustom.map((s) => (s === currentName ? check.name : s));
      return {
        ...prev,
        customShops: nextCustom,
        days: renameCustomCustomerInDays(prev.days, currentName, check.name),
      };
    });
    setSelectedShop((prev) => (prev === currentName ? check.name : prev));
    setSheetDefaultShop((prev) => (prev === currentName ? check.name : prev));
    showToast(`Renamed "${currentName}" to "${check.name}"`);
    return { ok: true };
  };

  const handleDeleteCustomer = (targetName: string) => {
    if (isDefaultShop(targetName, SHOPS)) {
      showToast('Existing built-in customer names cannot be deleted.', true);
      return;
    }
    setStore((prev) => {
      const nextCustom = deleteCustomCustomer(prev.customShops, targetName, SHOPS);
      return {
        ...prev,
        customShops: nextCustom.length > 0 ? nextCustom : undefined,
      };
    });
    setSelectedShop((prev) => (prev === targetName ? 'ALL' : prev));
    setSheetDefaultShop((prev) => (prev === targetName ? SHOPS[0] : prev));
    showToast(`Deleted customer "${targetName}"`);
  };

  const handleSetCellQuantity = (
    vegetable: string,
    malayalamName: string | undefined,
    unit: OrderUnit,
    shop: ShopName,
    quantity: number
  ) => {
    updateDay(selectedDate, (day) => {
      const others = day.lines.filter(
        (l) =>
          !(
            l.shop === shop &&
            isSameDailySheetVegetable(l.vegetable, vegetable) &&
            l.unit === unit
          )
      );
      if (quantity <= 0) {
        return { ...day, lines: others };
      }
      return {
        ...day,
        lines: [
          ...others,
          {
            id: createId('cell'),
            shop,
            vegetable,
            malayalamName,
            quantity,
            unit,
            source: 'manual',
            createdAt: Date.now(),
          },
        ],
      };
    });
  };

  const handleAddPhoto = (photo: Omit<AttachedPhoto, 'id' | 'createdAt'>): AttachedPhoto => {
    const created: AttachedPhoto = {
      ...photo,
      id: createId('ph'),
      createdAt: Date.now(),
    };
    updateDay(selectedDate, (day) => ({
      ...day,
      photos: [created, ...day.photos],
    }));
    return created;
  };

  const handleUpdatePhoto = (id: string, patch: Partial<AttachedPhoto>) => {
    updateDay(selectedDate, (day) => ({
      ...day,
      photos: day.photos.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const handleDeletePhoto = (id: string) => {
    updateDay(selectedDate, (day) => ({
      ...day,
      photos: day.photos.filter((p) => p.id !== id),
    }));
    showToast('Photo removed');
  };

  const handleConfirmOcrItems = (
    shop: ShopName,
    photoId: string,
    items: OcrDraftItem[],
    addNewToCatalog: boolean
  ) => {
    setStore((prev) => {
      const day = ensureDayRecord(prev.days, selectedDate);
      const nextLines = [...day.lines];
      const nextVegetables = [...prev.vegetables];

      let savedCount = 0;
      items.forEach((item, idx) => {
        const cleanVeg = item.vegetable.trim();
        if (!cleanVeg || item.quantity === null || !Number.isFinite(item.quantity) || item.quantity <= 0 || item.unit === null) {
          return;
        }
        const safeQty = Number(item.quantity.toFixed(2));
        const safeUnit = item.unit;
        savedCount += 1;

        const matchIdx = nextLines.findIndex(
          (l) =>
            l.shop === shop &&
            l.vegetable.toLowerCase() === cleanVeg.toLowerCase() &&
            l.unit === safeUnit
        );
        if (matchIdx >= 0) {
          nextLines[matchIdx] = {
            ...nextLines[matchIdx],
            quantity: Number((nextLines[matchIdx].quantity + safeQty).toFixed(2)),
            malayalamName: nextLines[matchIdx].malayalamName || item.malayalamName,
            source: 'ocr',
            confirmed: true,
            sourcePhotoId: photoId,
          };
        } else {
          nextLines.push({
            id: createId(`ocr${idx}`),
            shop,
            vegetable: cleanVeg,
            malayalamName: item.malayalamName?.trim() || undefined,
            quantity: safeQty,
            unit: safeUnit,
            source: 'ocr',
            confirmed: true,
            sourcePhotoId: photoId,
            createdAt: Date.now() + idx,
          });
        }

        if (
          addNewToCatalog &&
          !nextVegetables.some((v) => v.name.toLowerCase() === cleanVeg.toLowerCase())
        ) {
          nextVegetables.push({
            id: createId(`vc${idx}`),
            name: cleanVeg,
            malayalamName: item.malayalamName?.trim() || undefined,
            defaultUnit: safeUnit,
            defaultQty: safeQty,
          });
        }
      });

      if (savedCount === 0) return prev;

      return {
        ...prev,
        vegetables: nextVegetables,
        days: {
          ...prev.days,
          [selectedDate]: {
            ...day,
            lines: nextLines,
            updatedAt: Date.now(),
          },
        },
      };
    });

    setSelectedShop(shop);
    setActiveTab('orders');
    showToast(`Confirmed ${items.length} OCR item${items.length === 1 ? '' : 's'} for ${shop}`);
  };

  const handleSaveVegetable = (veg: Omit<VegetableItem, 'id'> & { id?: string }) => {
    setStore((prev) => {
      if (veg.id) {
        return {
          ...prev,
          vegetables: prev.vegetables.map((v) =>
            v.id === veg.id ? { ...v, ...veg, id: v.id } : v
          ),
        };
      }
      return {
        ...prev,
        vegetables: [...prev.vegetables, { ...veg, id: createId('veg') }],
      };
    });
    showToast(veg.id ? `Updated ${veg.name}` : `Added ${veg.name}`);
  };

  const handleDeleteVegetable = (id: string) => {
    setStore((prev) => ({
      ...prev,
      vegetables: prev.vegetables.filter((v) => v.id !== id),
    }));
    showToast('Vegetable removed from list');
  };

  return (
    <div className="min-h-screen bg-[#F4F8F4] text-[#142319] flex flex-col">
      <FarmioHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAdd={() => openAddSheet()}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-24 md:pb-12">
        {activeTab === 'orders' && (
          <OrdersView
            shops={allShops}
            customShops={store.customShops ?? []}
            selectedDate={selectedDate}
            day={currentDay}
            days={store.days}
            matrix={matrix}
            selectedShop={selectedShop}
            onSelectDate={setSelectedDate}
            onSelectShop={setSelectedShop}
            onOpenAdd={openAddSheet}
            onAddCustomer={() => setAddCustomerOpen(true)}
            onRenameCustomer={(shop) => setRenameCustomerTarget(shop)}
            onDeleteCustomer={(shop) => setDeleteCustomerTarget(shop)}
            onManageCustomers={() => setManageCustomersOpen(true)}
            onClearOrder={handleClearCustomerOrder}
            onEditLine={(line) => {
              setEditingLine(line);
              setSheetDefaultShop(line.shop);
              setSheetOpen(true);
            }}
            onAdjustQty={handleAdjustQty}
            onDeleteLine={handleDeleteLine}
            onUpdateDayNote={(dayNote) => updateDay(selectedDate, (d) => ({ ...d, dayNote }))}
            onNavigateTab={setActiveTab}
            onCopySuccess={(msg) => showToast(msg)}
          />
        )}

        {activeTab === 'ocr' && (
          <OcrScanView
            shops={allShops}
            selectedDate={selectedDate}
            day={currentDay}
            defaultShop={selectedShop === 'ALL' ? SHOPS[0] : selectedShop}
            vegetables={store.vegetables}
            onAddPhoto={handleAddPhoto}
            onUpdatePhoto={handleUpdatePhoto}
            onDeletePhoto={handleDeletePhoto}
            onConfirmOcrItems={handleConfirmOcrItems}
          />
        )}

        {activeTab === 'excel' && (
          <ExcelSheetView
            selectedDate={selectedDate}
            day={currentDay}
            sheet={dailySheet}
            onUpdateDayNote={(dayNote) => updateDay(selectedDate, (d) => ({ ...d, dayNote }))}
            onSetCellQuantity={handleSetCellQuantity}
            onToast={(msg) => showToast(msg)}
          />
        )}

        {activeTab === 'vegetables' && (
          <VegetablesView
            shops={allShops}
            vegetables={store.vegetables}
            defaultShop={selectedShop === 'ALL' ? SHOPS[0] : selectedShop}
            onSaveVegetable={handleSaveVegetable}
            onDeleteVegetable={handleDeleteVegetable}
            onQuickAddToOrder={(veg, shop) => {
              handleSaveOrderLine(
                {
                  shop,
                  vegetable: veg.name,
                  malayalamName: veg.malayalamName,
                  quantity: veg.defaultQty,
                  unit: veg.defaultUnit,
                },
                false
              );
            }}
          />
        )}

        {activeTab === 'backup' && (
          <BackupAndApkView
            shops={allShops}
            store={store}
            onOpenDate={(date) => {
              setSelectedDate(date);
              setActiveTab('orders');
            }}
            onImportBackup={(imported) => {
              setStore(imported);
              showToast('Backup restored');
            }}
            onMarkBackupDone={() =>
              setStore((prev) => ({ ...prev, lastBackupAt: Date.now() }))
            }
          />
        )}
      </main>

      <FarmioBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        totalLines={currentDay.lines.length}
        photoCount={currentDay.photos.length}
      />

      <OrderLineSheet
        open={sheetOpen}
        shops={allShops}
        editingLine={editingLine}
        defaultShop={sheetDefaultShop}
        vegetables={store.vegetables}
        onClose={() => setSheetOpen(false)}
        onSave={handleSaveOrderLine}
        onDelete={handleDeleteLine}
      />

      <AddCustomerModal
        open={addCustomerOpen}
        existingShops={allShops}
        onClose={() => setAddCustomerOpen(false)}
        onAddCustomer={handleAddCustomer}
      />

      <RenameCustomerModal
        targetName={renameCustomerTarget}
        existingShops={allShops}
        onClose={() => setRenameCustomerTarget(null)}
        onRename={handleRenameCustomer}
      />

      <DeleteCustomerConfirmModal
        targetName={deleteCustomerTarget}
        onClose={() => setDeleteCustomerTarget(null)}
        onConfirmDelete={handleDeleteCustomer}
      />

      <ManageCustomersModal
        open={manageCustomersOpen}
        customShops={store.customShops ?? []}
        onClose={() => setManageCustomersOpen(false)}
        onAddCustomer={() => setAddCustomerOpen(true)}
        onRequestRename={(shop) => setRenameCustomerTarget(shop)}
        onRequestDelete={(shop) => setDeleteCustomerTarget(shop)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-18 md:bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg px-4 py-2.5 text-sm font-medium shadow-lg whitespace-nowrap animate-fade-in no-print ${
            toast.error ? 'bg-[#B4322B] text-white' : 'bg-[#142319] text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
