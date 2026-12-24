import { Camera, ImagePlus, Trash2, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useState } from 'react';
import {
  CURRENCY_META,
  CurrencyCode,
  DailyOrder,
  SLIP_KIND_LABELS,
  SlipKind,
  SlipPhoto,
} from '../types/veg';
import { formatFriendlyDate, formatTimeShort } from '../utils/date';
import { formatMoney } from '../utils/format';
import { compressImageFile } from '../utils/image';
import { DateScroller } from './DateScroller';

interface SlipsViewProps {
  selectedDate: string;
  order: DailyOrder;
  orders: Record<string, DailyOrder>;
  currency: CurrencyCode;
  onSelectDate: (date: string) => void;
  onAddSlip: (slip: Omit<SlipPhoto, 'id' | 'createdAt'>) => void;
  onUpdateSlip: (id: string, patch: Partial<Pick<SlipPhoto, 'caption' | 'kind' | 'billAmount'>>) => void;
  onDeleteSlip: (id: string) => void;
}

export function SlipsView({
  selectedDate,
  order,
  orders,
  currency,
  onSelectDate,
  onAddSlip,
  onUpdateSlip,
  onDeleteSlip,
}: SlipsViewProps) {
  const [selectedKind, setSelectedKind] = useState<SlipKind>('handwritten');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [viewingSlip, setViewingSlip] = useState<SlipPhoto | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [editKind, setEditKind] = useState<SlipKind>('handwritten');
  const [editAmountStr, setEditAmountStr] = useState('');

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setError('');
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const dataUrl = await compressImageFile(file, { maxDimension: 1100, quality: 0.72 });
        onAddSlip({
          dataUrl,
          caption: SLIP_KIND_LABELS[selectedKind],
          kind: selectedKind,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const openViewer = (slip: SlipPhoto) => {
    setViewingSlip(slip);
    setEditCaption(slip.caption);
    setEditKind(slip.kind);
    setEditAmountStr(typeof slip.billAmount === 'number' ? String(slip.billAmount) : '');
  };

  const handleSaveMeta = (e: FormEvent) => {
    e.preventDefault();
    if (!viewingSlip) return;
    const amt = editAmountStr.trim() === '' ? undefined : Number(editAmountStr);
    onUpdateSlip(viewingSlip.id, {
      caption: editCaption.trim() || SLIP_KIND_LABELS[editKind],
      kind: editKind,
      billAmount: typeof amt === 'number' && Number.isFinite(amt) && amt >= 0 ? amt : undefined,
    });
    setViewingSlip(null);
  };

  const totalBills = order.slips.reduce(
    (sum, s) => sum + (typeof s.billAmount === 'number' ? s.billAmount : 0),
    0
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#566157]">Camera & receipts</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#172119]">
            Order slips & bills
          </h1>
          <p className="mt-1 text-sm text-[#566157]">
            Capture handwritten kitchen lists, market bills, or produce quality checks for {formatFriendlyDate(selectedDate)}.
          </p>
        </div>
        {totalBills > 0 && (
          <div className="text-left sm:text-right">
            <p className="text-xs text-[#566157]">Recorded bill total</p>
            <p className="font-display text-xl font-bold tabular-nums text-[#1F6E43]">
              {formatMoney(totalBills, currency)}
            </p>
          </div>
        )}
      </div>

      <DateScroller
        selectedDate={selectedDate}
        orders={orders}
        onSelectDate={onSelectDate}
      />

      {/* Capture panel */}
      <div className="rounded-2xl border border-[#E0E5DD] bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#172119]">
              Attach a photo
            </h2>
            <p className="text-xs text-[#566157] mt-0.5">
              Opens your device camera or photo library and compresses images for offline storage.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-[#EFF2ED] p-1 self-start sm:self-auto">
            {(['handwritten', 'bill', 'produce'] as SlipKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setSelectedKind(kind)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedKind === kind
                    ? 'bg-white text-[#172119] shadow-xs'
                    : 'text-[#566157] hover:text-[#172119]'
                }`}
              >
                {SLIP_KIND_LABELS[kind].split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1F6E43] px-4 text-sm font-medium text-white transition-colors hover:bg-[#185735] active:scale-[0.99]">
            <Camera className="h-5 w-5" aria-hidden="true" />
            <span>{uploading ? 'Processing photo...' : 'Take photo with camera'}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="sr-only"
              disabled={uploading}
            />
          </label>

          <label className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#CBD3C7] bg-[#F7F8F6] px-4 text-sm font-medium text-[#172119] transition-colors hover:bg-[#EFF2ED] active:scale-[0.99]">
            <ImagePlus className="h-5 w-5 text-[#1F6E43]" aria-hidden="true" />
            <span>Choose from gallery</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="sr-only"
              disabled={uploading}
            />
          </label>
        </div>

        {error && (
          <p className="text-xs font-medium text-[#B4322B]">{error}</p>
        )}
      </div>

      {/* Gallery */}
      {order.slips.length === 0 ? (
        <div className="rounded-2xl border border-[#E0E5DD] bg-white p-8 text-center">
          <p className="font-display text-base font-semibold text-[#172119]">
            No slips attached yet
          </p>
          <p className="mt-1 text-sm text-[#566157]">
            Snap a photo of your morning market bill or handwritten veg list to keep it alongside this order.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {order.slips.map((slip) => (
            <button
              key={slip.id}
              type="button"
              onClick={() => openViewer(slip)}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#E0E5DD] bg-white text-left transition-colors hover:border-[#CBD3C7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6E43]"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFF2ED]">
                <img
                  src={slip.dataUrl}
                  alt={slip.caption}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                />
              </div>
              <div className="flex items-start justify-between gap-2 p-3.5">
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-[#172119] truncate">
                    {slip.caption}
                  </p>
                  <p className="mt-0.5 text-xs text-[#566157]">
                    {SLIP_KIND_LABELS[slip.kind]} · {formatTimeShort(slip.createdAt)}
                  </p>
                </div>
                {typeof slip.billAmount === 'number' && slip.billAmount > 0 && (
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#1F6E43] shrink-0">
                    {formatMoney(slip.billAmount, currency)}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Lightbox & Metadata Editor */}
      {viewingSlip && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#172119]/75 backdrop-blur-xs animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="slip-detail-title"
          onClick={() => setViewingSlip(null)}
        >
          <div
            className="w-full md:max-w-2xl rounded-t-3xl md:rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E0E5DD] px-5 py-3.5">
              <h2 id="slip-detail-title" className="font-display text-base font-semibold text-[#172119] truncate">
                {viewingSlip.caption}
              </h2>
              <button
                type="button"
                onClick={() => setViewingSlip(null)}
                aria-label="Close viewer"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#566157] hover:bg-[#EFF2ED]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              <div className="bg-[#172119] flex items-center justify-center max-h-[48vh] overflow-hidden">
                <img
                  src={viewingSlip.dataUrl}
                  alt={viewingSlip.caption}
                  referrerPolicy="no-referrer"
                  className="max-h-[48vh] w-auto object-contain"
                />
              </div>

              <form onSubmit={handleSaveMeta} className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="slip-caption" className="block text-sm font-medium text-[#172119] mb-1.5">
                      Label
                    </label>
                    <input
                      id="slip-caption"
                      type="text"
                      value={editCaption}
                      onChange={(e) => setEditCaption(e.target.value)}
                      className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] px-3.5 text-sm text-[#172119] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="slip-kind" className="block text-sm font-medium text-[#172119] mb-1.5">
                      Photo type
                    </label>
                    <select
                      id="slip-kind"
                      value={editKind}
                      onChange={(e) => setEditKind(e.target.value as SlipKind)}
                      className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] bg-white px-3 text-sm text-[#172119] focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                    >
                      {(['handwritten', 'bill', 'produce'] as SlipKind[]).map((k) => (
                        <option key={k} value={k}>
                          {SLIP_KIND_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="slip-amount" className="block text-sm font-medium text-[#172119] mb-1.5">
                    Bill amount ({CURRENCY_META[currency].symbol.trim()}, optional)
                  </label>
                  <input
                    id="slip-amount"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={editAmountStr}
                    onChange={(e) => setEditAmountStr(e.target.value)}
                    placeholder="Enter total shown on bill"
                    className="min-h-[44px] w-full rounded-lg border border-[#CBD3C7] px-3.5 font-mono text-sm tabular-nums text-[#172119] placeholder:font-sans focus:border-[#1F6E43] focus:outline-none focus:ring-2 focus:ring-[#1F6E43]/20"
                  />
                </div>

                <div className="flex items-center gap-2.5 pt-2 pb-safe">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteSlip(viewingSlip.id);
                      setViewingSlip(null);
                    }}
                    aria-label="Delete photo"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E0E5DD] px-3.5 text-sm font-medium text-[#B4322B] hover:bg-[#FBECEB]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] flex-1 rounded-lg bg-[#1F6E43] px-4 text-sm font-medium text-white hover:bg-[#185735]"
                  >
                    Save details
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
