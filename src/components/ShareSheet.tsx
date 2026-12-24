import { Check, Copy, Download, Printer, Share2, X } from 'lucide-react';
import { useState } from 'react';
import { CurrencyCode, DailyOrder } from '../types/veg';
import { exportOrderCsv, formatOrderAsText } from '../utils/format';

interface ShareSheetProps {
  open: boolean;
  order: DailyOrder;
  currency: CurrencyCode;
  onClose: () => void;
}

export function ShareSheet({ open, order, currency, onClose }: ShareSheetProps) {
  const [includeChecked, setIncludeChecked] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const text = formatOrderAsText(order, currency, includeChecked);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Daily Veg Order — ${order.date}`,
          text,
        });
      } catch {
        // User cancelled native share sheet
      }
    } else {
      await handleCopy();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#172119]/45 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-lg rounded-t-3xl md:rounded-2xl bg-white shadow-xl animate-sheet-up max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#CBD3C7] md:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between border-b border-[#E0E5DD] px-5 py-4">
          <h2 id="share-sheet-title" className="font-display text-lg font-semibold text-[#172119]">
            Share & export order
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#566157] hover:bg-[#EFF2ED] hover:text-[#172119]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-[#566157]">Include already bought items</span>
            <button
              type="button"
              role="switch"
              aria-checked={includeChecked}
              onClick={() => setIncludeChecked((v) => !v)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                includeChecked ? 'bg-[#1F6E43]' : 'bg-[#CBD3C7]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  includeChecked ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <pre className="whitespace-pre-wrap break-words rounded-xl border border-[#E0E5DD] bg-[#F7F8F6] p-4 font-mono text-xs leading-relaxed text-[#172119] max-h-64 overflow-y-auto">
            {text}
          </pre>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => exportOrderCsv(order, currency)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#E0E5DD] bg-white px-3 py-2 text-sm font-medium text-[#172119] hover:bg-[#EFF2ED]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                setTimeout(() => window.print(), 100);
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#E0E5DD] bg-white px-3 py-2 text-sm font-medium text-[#172119] hover:bg-[#EFF2ED]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print list</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 border-t border-[#E0E5DD] px-5 py-4 pb-safe">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#1F6E43] px-4 text-sm font-medium text-white hover:bg-[#185735]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Copied text</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy text</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#CBD3C7] bg-white px-4 text-sm font-medium text-[#172119] hover:bg-[#EFF2ED]"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Share</span>
          </button>
        </div>
      </div>
    </div>
  );
}
