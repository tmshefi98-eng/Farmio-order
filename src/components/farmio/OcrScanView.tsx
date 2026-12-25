import {
  AlertTriangle,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  MessageCircle,
  Plus,
  ScanText,
  Trash2,
} from 'lucide-react';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AttachedPhoto,
  DayRecord,
  ORDER_UNITS,
  OcrDraftItem,
  OrderUnit,
  PHOTO_SOURCE_LABELS,
  PhotoSource,
  ShopName,
  VegetableItem,
} from '../../types/farmio';
import { formatTimeShort } from '../../utils/date';
import { createId } from '../../utils/format';
import {
  compressImageForDualUse,
  computeImageFingerprint,
  estimateDataUrlBytes,
} from '../../utils/image';
import { matchVegetableToCatalog } from '../../utils/vegMatcher';

interface OcrScanViewProps {
  selectedDate: string;
  day: DayRecord;
  shops: readonly string[];
  defaultShop: ShopName;
  vegetables: VegetableItem[];
  onAddPhoto: (photo: Omit<AttachedPhoto, 'id' | 'createdAt'>) => AttachedPhoto;
  onUpdatePhoto: (id: string, patch: Partial<AttachedPhoto>) => void;
  onDeletePhoto: (id: string) => void;
  onConfirmOcrItems: (
    shop: ShopName,
    photoId: string,
    items: OcrDraftItem[],
    addNewToCatalog: boolean
  ) => void;
}

interface OcrApiItem {
  vegetable?: string;
  malayalamName?: string;
  quantity?: number | null;
  unit?: OrderUnit | null;
  confidence?: 'high' | 'medium' | 'low';
  originalText?: string;
  matchedFromCatalog?: boolean;
  matchType?: 'exact' | 'alias' | 'fuzzy' | 'none';
  nameUnclear?: boolean;
  quantityUnclear?: boolean;
  unitUnclear?: boolean;
  needsReview?: boolean;
  reviewReason?: string;
}

interface OcrServerMetrics {
  model?: string;
  aiMs?: number;
  serverMs?: number;
  imageBytes?: number;
  cached?: boolean;
  deduplicated?: boolean;
}

interface OcrTimingMetrics {
  prepMs: number;
  uploadMs: number;
  aiMs: number;
  serverMs: number;
  totalMs: number;
  imageBytes: number;
  model?: string;
  cached: boolean;
  deduplicated: boolean;
}

interface CachedOcrPayload {
  items: OcrApiItem[];
  detectedLanguage: 'ml' | 'en' | 'mixed';
  rawText: string;
  model?: string;
  imageBytes: number;
}

const CLIENT_OCR_TIMEOUT_MS = 25_000;

function formatDuration(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  if (safe < 1000) return `${safe}ms`;
  return `${(safe / 1000).toFixed(1)}s`;
}

function formatKb(bytes: number): string {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb} KB`;
}

function buildDraftItems(
  apiItems: OcrApiItem[],
  vegetables: VegetableItem[],
  rematchCatalog: boolean
): OcrDraftItem[] {
  return apiItems.map((item: OcrApiItem) => {
    const rawVeg = String(item.vegetable ?? '').trim();
    const rawMl = item.malayalamName ? String(item.malayalamName) : undefined;
    const match = rematchCatalog
      ? matchVegetableToCatalog(rawVeg || item.originalText || '', rawMl, vegetables)
      : null;

    const finalVeg = match?.matched ? match.matched.name : rawVeg;
    const finalMl = match?.matched?.malayalamName || rawMl;
    const matchedFromCatalog = rematchCatalog
      ? Boolean(match?.matched)
      : Boolean(item.matchedFromCatalog);
    const matchType = rematchCatalog ? (match?.matchType ?? 'none') : (item.matchType ?? 'none');

    const parsedQty =
      typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity > 0
        ? Number(item.quantity.toFixed(2))
        : null;
    const parsedUnit = item.unit && ORDER_UNITS.includes(item.unit) ? item.unit : null;
    const nameUnclear = Boolean(item.nameUnclear) || !finalVeg;
    const quantityUnclear = Boolean(item.quantityUnclear) || parsedQty === null;
    const unitUnclear = Boolean(item.unitUnclear) || parsedUnit === null;
    return {
      id: createId('ocr'),
      selected: true,
      vegetable: finalVeg,
      malayalamName: finalMl,
      quantity: parsedQty,
      unit: parsedUnit,
      confidence: item.confidence ?? 'medium',
      originalText: item.originalText,
      matchedFromCatalog,
      matchType,
      nameUnclear,
      quantityUnclear,
      unitUnclear,
      needsReview: Boolean(item.needsReview) || nameUnclear || quantityUnclear || unitUnclear,
      reviewReason: item.reviewReason,
    };
  });
}

function isRowComplete(row: OcrDraftItem): boolean {
  return (
    row.vegetable.trim().length > 0 &&
    typeof row.quantity === 'number' &&
    Number.isFinite(row.quantity) &&
    row.quantity > 0 &&
    row.unit !== null &&
    ORDER_UNITS.includes(row.unit)
  );
}

export function OcrScanView({
  selectedDate,
  day,
  shops,
  defaultShop,
  vegetables,
  onAddPhoto,
  onUpdatePhoto,
  onDeletePhoto,
  onConfirmOcrItems,
}: OcrScanViewProps) {
  const [targetShop, setTargetShop] = useState<ShopName>(defaultShop);
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const [draftItems, setDraftItems] = useState<OcrDraftItem[]>([]);
  const [rawText, setRawText] = useState('');
  const [detectedLang, setDetectedLang] = useState<'ml' | 'en' | 'mixed' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [addNewToCatalog, setAddNewToCatalog] = useState(true);
  const [ocrConfigured, setOcrConfigured] = useState<boolean | null>(null);
  const [timingByPhoto, setTimingByPhoto] = useState<Record<string, OcrTimingMetrics>>({});

  const inFlightRef = useRef<Set<string>>(new Set());
  const clientCacheRef = useRef<Map<string, CachedOcrPayload>>(new Map());
  const photoHashRef = useRef<Map<string, string>>(new Map());
  const activeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setOcrConfigured(Boolean(d?.ocrConfigured)))
      .catch(() => setOcrConfigured(null));
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const activePhoto = day.photos.find((p) => p.id === activePhotoId) ?? null;

  const catalogOptions = useMemo(
    () =>
      [...vegetables].sort((a, b) => a.name.localeCompare(b.name)),
    [vegetables]
  );

  const activeTiming = activePhoto ? timingByPhoto[activePhoto.id] ?? null : null;

  const runOcrForPhoto = async (
    photo: AttachedPhoto,
    ocrImageDataUrl?: string,
    prepMs = 0,
    precomputedHash?: string
  ) => {
    if (inFlightRef.current.has(photo.id)) return;
    inFlightRef.current.add(photo.id);

    const imageToSend = ocrImageDataUrl || photo.dataUrl;
    let imageHash = '';
    let acquiredHashLock = false;

    try {
      imageHash =
        precomputedHash ||
        photoHashRef.current.get(photo.id) ||
        (await computeImageFingerprint(imageToSend));

      if (inFlightRef.current.has(imageHash)) return;
      photoHashRef.current.set(photo.id, imageHash);

      setActivePhotoId(photo.id);
      setTargetShop(photo.shop);
      setError('');

      // Reuse already-scanned result immediately without sending a duplicate API call.
      const cached = clientCacheRef.current.get(imageHash);
      if (cached) {
        const items = buildDraftItems(cached.items, vegetables, true);
        setDraftItems(items);
        setRawText(cached.rawText);
        setDetectedLang(cached.detectedLanguage);
        setTimingByPhoto((prev) => ({
          ...prev,
          [photo.id]: {
            prepMs,
            uploadMs: 0,
            aiMs: 0,
            serverMs: 0,
            totalMs: prepMs,
            imageBytes: cached.imageBytes,
            model: cached.model,
            cached: true,
            deduplicated: false,
          },
        }));
        onUpdatePhoto(photo.id, {
          ocrStatus: 'reviewed',
          ocrLanguage: cached.detectedLanguage,
          ocrRawText: cached.rawText,
          ocrError: undefined,
        });
        return;
      }

      inFlightRef.current.add(imageHash);
      acquiredHashLock = true;
      setBusy(true);
      setDraftItems([]);
      setRawText('');
      setDetectedLang(null);
      onUpdatePhoto(photo.id, { ocrStatus: 'processing', ocrError: undefined });

      const controller = new AbortController();
      activeAbortRef.current = controller;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, CLIENT_OCR_TIMEOUT_MS);

      const tFetchStart = performance.now();
      let response: Response;
      let rawBody: string;
      try {
        response = await fetch('/api/ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            imageBase64: imageToSend,
            shopName: photo.shop,
            imageHash,
            knownVegetables: vegetables.map((v) => ({
              id: v.id,
              name: v.name,
              malayalamName: v.malayalamName,
              defaultUnit: v.defaultUnit,
            })),
          }),
        });
        rawBody = await response.text();
      } catch (fetchErr) {
        if (timedOut) {
          throw new Error(
            'OCR timed out after 25 seconds. Check your internet signal and retry with a clearer photo.'
          );
        }
        if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
          throw new Error('OCR scan was cancelled. Tap Run OCR to try again.');
        }
        throw new Error(
          'Network error while uploading the order photo. Check your connection and try again.'
        );
      } finally {
        window.clearTimeout(timeoutId);
        if (activeAbortRef.current === controller) activeAbortRef.current = null;
      }

      const roundTripMs = Math.round(performance.now() - tFetchStart);

      let data: {
        error?: string;
        items?: OcrApiItem[];
        detectedLanguage?: string;
        rawText?: string;
        metrics?: OcrServerMetrics;
      } = {};
      if (rawBody) {
        try {
          data = JSON.parse(rawBody);
        } catch {
          throw new Error(
            response.ok
              ? 'OCR returned an unreadable response. Please retry.'
              : `OCR server returned HTTP ${response.status}. Please retry in a moment.`
          );
        }
      }
      if (!response.ok) {
        const message = typeof data?.error === 'string' ? data.error : 'Handwriting OCR failed.';
        throw new Error(message);
      }

      const apiItems = Array.isArray(data?.items) ? data.items : [];
      const items = buildDraftItems(apiItems, vegetables, false);

      const lang: 'ml' | 'en' | 'mixed' =
        data?.detectedLanguage === 'ml' ||
        data?.detectedLanguage === 'en' ||
        data?.detectedLanguage === 'mixed'
          ? data.detectedLanguage
          : 'mixed';
      const extractedRawText = typeof data?.rawText === 'string' ? data.rawText : '';

      const serverMetrics = data?.metrics;
      const serverMs = typeof serverMetrics?.serverMs === 'number' ? serverMetrics.serverMs : 0;
      const aiMs = typeof serverMetrics?.aiMs === 'number' ? serverMetrics.aiMs : 0;
      const uploadMs = serverMs > 0 ? Math.max(0, roundTripMs - serverMs) : roundTripMs;
      const imageBytes =
        typeof serverMetrics?.imageBytes === 'number' && serverMetrics.imageBytes > 0
          ? serverMetrics.imageBytes
          : estimateDataUrlBytes(imageToSend);

      clientCacheRef.current.set(imageHash, {
        items: apiItems,
        detectedLanguage: lang,
        rawText: extractedRawText,
        model: serverMetrics?.model,
        imageBytes,
      });

      setTimingByPhoto((prev) => ({
        ...prev,
        [photo.id]: {
          prepMs,
          uploadMs,
          aiMs,
          serverMs,
          totalMs: prepMs + roundTripMs,
          imageBytes,
          model: serverMetrics?.model,
          cached: Boolean(serverMetrics?.cached),
          deduplicated: Boolean(serverMetrics?.deduplicated),
        },
      }));

      setDraftItems(items);
      setRawText(extractedRawText);
      setDetectedLang(lang);
      onUpdatePhoto(photo.id, {
        ocrStatus: 'reviewed',
        ocrLanguage: lang,
        ocrRawText: extractedRawText,
        ocrError: undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to scan this photo.';
      setError(msg);
      onUpdatePhoto(photo.id, { ocrStatus: 'error', ocrError: msg });
    } finally {
      inFlightRef.current.delete(photo.id);
      if (acquiredHashLock && imageHash) {
        inFlightRef.current.delete(imageHash);
        setBusy(false);
      }
    }
  };

  const handleAttach = async (e: ChangeEvent<HTMLInputElement>, source: PhotoSource) => {
    const file = e.target.files?.[0];
    if (!file || busy) {
      e.target.value = '';
      return;
    }
    setError('');
    try {
      // Decode the photo once to keep peak memory usage low on Android phones
      const { storedDataUrl, ocrDataUrl, prepMs } = await compressImageForDualUse(file);
      const imageHash = await computeImageFingerprint(ocrDataUrl);

      // Avoid attaching and re-scanning the exact same photo twice on the same day.
      const existingDuplicate = day.photos.find((p) => photoHashRef.current.get(p.id) === imageHash);
      if (existingDuplicate) {
        await runOcrForPhoto(existingDuplicate, ocrDataUrl, prepMs, imageHash);
        return;
      }

      const created = onAddPhoto({
        shop: targetShop,
        dataUrl: storedDataUrl,
        source,
        fileName: file.name,
        ocrStatus: 'pending',
      });
      photoHashRef.current.set(created.id, imageHash);
      await runOcrForPhoto(created, ocrDataUrl, prepMs, imageHash);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read image file.');
    } finally {
      e.target.value = '';
    }
  };

  const updateDraft = (id: string, patch: Partial<OcrDraftItem>) => {
    setDraftItems((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next: OcrDraftItem = { ...row, ...patch };
        if ('vegetable' in patch || 'malayalamName' in patch) {
          const match = matchVegetableToCatalog(
            next.vegetable,
            next.malayalamName,
            vegetables
          );
          next.matchedFromCatalog = Boolean(match.matched);
          next.matchType = match.matchType;
          next.nameUnclear = !next.vegetable.trim();
        }
        if ('quantity' in patch) {
          next.quantityUnclear =
            next.quantity === null || !Number.isFinite(next.quantity) || next.quantity <= 0;
        }
        if ('unit' in patch) {
          next.unitUnclear = next.unit === null || !ORDER_UNITS.includes(next.unit);
        }
        next.needsReview = Boolean(
          next.nameUnclear || next.quantityUnclear || next.unitUnclear
        );
        if (!next.needsReview) {
          next.confidence = 'high';
          next.reviewReason = undefined;
        }
        return next;
      })
    );
  };

  const applyCatalogMatchToRow = (rowId: string, veg: VegetableItem) => {
    setDraftItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const nextQty = row.quantity;
        const nextUnit = row.unit;
        const qtyUnclear = nextQty === null || nextQty <= 0;
        const unitUnclear = nextUnit === null;
        return {
          ...row,
          vegetable: veg.name,
          malayalamName: veg.malayalamName ?? row.malayalamName,
          matchedFromCatalog: true,
          matchType: 'exact',
          nameUnclear: false,
          needsReview: qtyUnclear || unitUnclear,
          reviewReason:
            qtyUnclear && unitUnclear
              ? 'Quantity and unit still needed'
              : qtyUnclear
                ? 'Quantity unclear — enter manually'
                : unitUnclear
                  ? 'Unit missing — select Box, KG, or PCS'
                  : undefined,
        };
      })
    );
  };

  const addEmptyDraftRow = () => {
    setDraftItems((prev) => [
      ...prev,
      {
        id: createId('ocr'),
        selected: true,
        vegetable: '',
        quantity: null,
        unit: null,
        confidence: 'medium',
        matchedFromCatalog: false,
        matchType: 'none',
        nameUnclear: true,
        quantityUnclear: true,
        unitUnclear: true,
        needsReview: true,
        reviewReason: 'Fill vegetable, quantity, and unit',
      },
    ]);
  };

  const removeDraftRow = (id: string) => {
    setDraftItems((prev) => prev.filter((row) => row.id !== id));
  };

  const selectedRows = draftItems.filter((r) => r.selected);
  const incompleteSelectedCount = selectedRows.filter((r) => !isRowComplete(r)).length;
  const readyCount = selectedRows.filter((r) => isRowComplete(r)).length;
  const canConfirm = activePhoto !== null && selectedRows.length > 0 && incompleteSelectedCount === 0;

  const handleConfirmOrder = () => {
    if (!canConfirm || !activePhoto) return;
    onConfirmOcrItems(targetShop, activePhoto.id, selectedRows, addNewToCatalog);
    onUpdatePhoto(activePhoto.id, { shop: targetShop, ocrStatus: 'saved' });
    setDraftItems([]);
    setRawText('');
    setDetectedLang(null);
    setActivePhotoId(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#4B5E50]">Malayalam & English handwriting OCR</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#142319]">
          Scan order photo
        </h1>
        <p className="mt-1 text-sm text-[#4B5E50]">
          Attach a handwritten slip for {selectedDate} from Camera, Gallery, or WhatsApp images. Unclear names, quantities, or units are flagged for manual correction and never guessed.
        </p>
      </div>

      {/* Live API readiness banner when key is missing */}
      {ocrConfigured === false && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#9A5810]/35 bg-[#FDF3E7] px-4 py-3 text-sm text-[#9A5810]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>OCR API key not configured:</strong> Set <code>GEMINI_API_KEY</code> in{' '}
            <strong>Settings → Secrets</strong> to run live Malayalam and English handwriting recognition. Photo capture, manual review, order saving, and Excel consolidation continue to work normally.
          </p>
        </div>
      )}

      {/* Upload / Capture card */}
      <div className="rounded-2xl border border-[#D7E3D9] bg-white p-5 space-y-4">
        <div>
          <span className="block text-sm font-medium text-[#142319] mb-2">
            1. Select shop for this order photo
          </span>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {shops.map((shop) => (
              <button
                key={shop}
                type="button"
                onClick={() => setTargetShop(shop)}
                className={`min-h-[42px] rounded-lg px-2 text-xs font-semibold truncate transition-colors ${
                  targetShop === shop
                    ? 'bg-[#1B6B3A] text-white'
                    : 'border border-[#D7E3D9] bg-[#F4F8F4] text-[#142319] hover:bg-[#EAF2EC]'
                }`}
              >
                {shop}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium text-[#142319] mb-2">
            2. Attach handwritten slip
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex min-h-[54px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1B6B3A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#14532D] active:scale-[0.99]">
              <Camera className="h-5 w-5" aria-hidden="true" />
              <span>Camera</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => handleAttach(e, 'camera')}
                className="sr-only"
                disabled={busy}
              />
            </label>

            <label className="flex min-h-[54px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#BCCDBD] bg-white px-4 text-sm font-semibold text-[#142319] transition-colors hover:bg-[#EAF2EC] active:scale-[0.99]">
              <ImagePlus className="h-5 w-5 text-[#1B6B3A]" aria-hidden="true" />
              <span>Gallery</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleAttach(e, 'gallery')}
                className="sr-only"
                disabled={busy}
              />
            </label>

            <label className="flex min-h-[54px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#BCCDBD] bg-[#E6F4EB] px-4 text-sm font-semibold text-[#14532D] transition-colors hover:bg-[#d5ebd9] active:scale-[0.99]">
              <MessageCircle className="h-5 w-5 text-[#1B6B3A]" aria-hidden="true" />
              <span>WhatsApp Image</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleAttach(e, 'whatsapp')}
                className="sr-only"
                disabled={busy}
              />
            </label>
          </div>
          <p className="mt-2 text-xs text-[#4B5E50]">
            On Android, tap <strong>WhatsApp Image</strong> and select from{' '}
            <em>Internal storage → Android → media → com.whatsapp → WhatsApp → Media → WhatsApp Images</em> (or Recent).
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-[#B4322B]/30 bg-[#FBECEB] px-4 py-3 text-sm text-[#B4322B]">
            {error}
          </div>
        )}
      </div>

      {/* Shared catalog datalist for quick vegetable picking */}
      <datalist id="farmio-veg-catalog">
        {catalogOptions.map((v) => (
          <option key={v.id} value={v.name}>
            {v.malayalamName ?? ''}
          </option>
        ))}
      </datalist>

      {/* Editable Order Review screen */}
      {activePhoto && (
        <div className="rounded-2xl border border-[#D7E3D9] bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D7E3D9] bg-[#F4F8F4] px-5 py-3.5">
            <div>
              <h2 className="font-display text-base font-bold text-[#142319]">
                Order Review — {targetShop}
              </h2>
              <p className="text-xs text-[#4B5E50]">
                {detectedLang === 'ml'
                  ? 'Detected Malayalam handwriting'
                  : detectedLang === 'en'
                    ? 'Detected English handwriting'
                    : detectedLang === 'mixed'
                      ? 'Detected Malayalam & English'
                      : busy
                        ? 'Scanning photo...'
                        : 'Edit items and confirm before saving'}
                {incompleteSelectedCount > 0 && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="font-semibold text-[#9A5810]">
                      {incompleteSelectedCount} item{incompleteSelectedCount === 1 ? '' : 's'} need manual correction
                    </span>
                  </>
                )}
              </p>
              {activeTiming && !busy && (
                <p
                  data-testid="ocr-timing-summary"
                  className="mt-0.5 font-mono text-[11px] text-[#4B5E50] tabular-nums"
                >
                  {activeTiming.cached
                    ? `Cached · Total ${formatDuration(activeTiming.totalMs)} · AI 0ms · ${formatKb(activeTiming.imageBytes)} (no duplicate API call)`
                    : `Total ${formatDuration(activeTiming.totalMs)} · Prep ${formatDuration(activeTiming.prepMs)} · Upload ${formatDuration(activeTiming.uploadMs)} · AI ${formatDuration(activeTiming.aiMs)} · ${formatKb(activeTiming.imageBytes)}${activeTiming.deduplicated ? ' · Deduplicated' : ''}`}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Target shop for confirmed order"
                value={targetShop}
                onChange={(e) => setTargetShop(e.target.value as ShopName)}
                className="min-h-[38px] rounded-lg border border-[#BCCDBD] bg-white px-2.5 text-xs font-semibold text-[#142319] focus:border-[#1B6B3A] focus:outline-none"
              >
                {shops.map((shop) => (
                  <option key={shop} value={shop}>
                    {shop}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={busy}
                onClick={() => runOcrForPhoto(activePhoto)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#BCCDBD] bg-white px-3 text-xs font-semibold text-[#142319] hover:bg-[#EAF2EC] disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ScanText className="h-3.5 w-3.5 text-[#1B6B3A]" aria-hidden="true" />
                )}
                <span>Re-scan</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] divide-y lg:divide-y-0 lg:divide-x divide-[#D7E3D9]">
            <div className="p-4 space-y-3 bg-[#F4F8F4]/50">
              <div className="overflow-hidden rounded-xl border border-[#D7E3D9] bg-white">
                <img
                  src={activePhoto.dataUrl}
                  alt={`Handwritten order for ${activePhoto.shop}`}
                  referrerPolicy="no-referrer"
                  className="max-h-96 w-full object-contain"
                />
              </div>
              {rawText && (
                <div>
                  <p className="text-xs font-medium text-[#4B5E50] mb-1">Raw OCR transcription</p>
                  <pre className="whitespace-pre-wrap break-words rounded-lg border border-[#D7E3D9] bg-white p-3 font-sans text-xs text-[#142319] max-h-44 overflow-y-auto">
                    {rawText}
                  </pre>
                </div>
              )}
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {busy ? (
                <div className="flex flex-col items-center justify-center py-12 text-center gap-2">
                  <Loader2 className="h-7 w-7 animate-spin text-[#1B6B3A]" aria-hidden="true" />
                  <p className="font-display text-sm font-semibold text-[#142319]">
                    Reading Malayalam & English handwriting...
                  </p>
                  <p className="text-xs text-[#4B5E50]">
                    Matching vegetable names with your FARMIO list and flagging unclear lines.
                  </p>
                </div>
              ) : draftItems.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm font-medium text-[#142319]">
                    {error
                      ? 'Automatic OCR did not finish. Enter items from the photo manually below.'
                      : 'No vegetable order lines were extracted from this image.'}
                  </p>
                  <button
                    type="button"
                    onClick={addEmptyDraftRow}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#BCCDBD] bg-white px-4 text-sm font-semibold text-[#142319] hover:bg-[#EAF2EC]"
                  >
                    <Plus className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
                    <span>Add item from photo</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {draftItems.map((row) => {
                      const complete = isRowComplete(row);
                      const needsFix = row.selected && (!complete || row.needsReview);
                      return (
                        <div
                          key={row.id}
                          className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                            !row.selected
                              ? 'border-[#D7E3D9] bg-[#F4F8F4] opacity-60'
                              : needsFix
                                ? 'border-[#9A5810]/55 bg-[#FDF3E7]/55'
                                : 'border-[#D7E3D9] bg-white'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={(e) => updateDraft(row.id, { selected: e.target.checked })}
                              aria-label={`Include ${row.vegetable || 'extracted item'}`}
                              className="mt-2.5 h-5 w-5 accent-[#1B6B3A] shrink-0"
                            />
                            <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                list="farmio-veg-catalog"
                                value={row.vegetable}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const exactCat = vegetables.find(
                                    (v) => v.name.toLowerCase() === val.trim().toLowerCase()
                                  );
                                  if (exactCat) {
                                    applyCatalogMatchToRow(row.id, exactCat);
                                  } else {
                                    updateDraft(row.id, { vegetable: val });
                                  }
                                }}
                                placeholder="Vegetable name (required)"
                                className={`min-h-[40px] w-full rounded-lg border bg-white px-3 text-sm font-medium text-[#142319] focus:border-[#1B6B3A] focus:outline-none ${
                                  row.selected && !row.vegetable.trim()
                                    ? 'border-[#9A5810]'
                                    : 'border-[#BCCDBD]'
                                }`}
                              />
                              <input
                                type="text"
                                value={row.malayalamName ?? ''}
                                onChange={(e) => updateDraft(row.id, { malayalamName: e.target.value })}
                                placeholder="മലയാളം പേര് (optional)"
                                className="min-h-[40px] w-full rounded-lg border border-[#BCCDBD] bg-white px-3 text-sm text-[#142319] focus:border-[#1B6B3A] focus:outline-none"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => removeDraftRow(row.id)}
                              aria-label="Delete extracted item"
                              className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-[#6E8273] hover:bg-[#FBECEB] hover:text-[#B4322B]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pl-7">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="number"
                                min="0.05"
                                step="any"
                                inputMode="decimal"
                                value={row.quantity === null ? '' : row.quantity}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateDraft(row.id, {
                                    quantity: val === '' ? null : Number(val),
                                  });
                                }}
                                placeholder="Qty?"
                                aria-label="Quantity"
                                className={`min-h-[40px] w-24 rounded-lg border bg-white px-2.5 text-center font-mono text-sm font-semibold tabular-nums text-[#142319] focus:border-[#1B6B3A] focus:outline-none ${
                                  row.selected && (row.quantity === null || row.quantity <= 0)
                                    ? 'border-[#9A5810] placeholder:text-[#9A5810]'
                                    : 'border-[#BCCDBD]'
                                }`}
                              />
                              <select
                                value={row.unit ?? ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateDraft(row.id, {
                                    unit: val === '' ? null : (val as OrderUnit),
                                  });
                                }}
                                aria-label="Unit"
                                className={`min-h-[40px] rounded-lg border bg-white px-3 text-sm font-semibold text-[#142319] focus:border-[#1B6B3A] focus:outline-none ${
                                  row.selected && row.unit === null
                                    ? 'border-[#9A5810] text-[#9A5810]'
                                    : 'border-[#BCCDBD]'
                                }`}
                              >
                                <option value="">Select unit...</option>
                                {ORDER_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="text-xs leading-snug">
                              <span
                                className={
                                  needsFix ? 'font-semibold text-[#9A5810]' : 'text-[#1B6B3A]'
                                }
                              >
                                {needsFix
                                  ? 'Manual correction needed'
                                  : row.matchedFromCatalog
                                    ? `Matched FARMIO list${row.matchType === 'alias' ? ' (alias)' : row.matchType === 'fuzzy' ? ' (similar)' : ''}`
                                    : 'New vegetable'}
                              </span>
                              {row.originalText && (
                                <span className="text-[#4B5E50]"> · “{row.originalText}”</span>
                              )}
                            </div>
                          </div>

                          {needsFix && row.reviewReason && (
                            <p className="pl-7 text-xs font-medium text-[#9A5810]">
                              {row.reviewReason}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EAF2EC]">
                    <button
                      type="button"
                      onClick={addEmptyDraftRow}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#BCCDBD] bg-white px-3 text-xs font-semibold text-[#142319] hover:bg-[#EAF2EC]"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#1B6B3A]" aria-hidden="true" />
                      <span>Add missing item</span>
                    </button>

                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[#4B5E50]">
                      <input
                        type="checkbox"
                        checked={addNewToCatalog}
                        onChange={(e) => setAddNewToCatalog(e.target.checked)}
                        className="h-4 w-4 accent-[#1B6B3A]"
                      />
                      <span>Save new vegetables to list</span>
                    </label>
                  </div>

                  {incompleteSelectedCount > 0 && (
                    <p className="text-xs font-medium text-[#9A5810]">
                      Fill or uncheck the {incompleteSelectedCount} highlighted row
                      {incompleteSelectedCount === 1 ? '' : 's'} (vegetable name, positive quantity, and Box/KG/PCS unit) to enable Confirm Order.
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={!canConfirm}
                    onClick={handleConfirmOrder}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B3A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#14532D] disabled:opacity-45"
                  >
                    <Check className="h-5 w-5" aria-hidden="true" />
                    <span>
                      Confirm Order ({readyCount} item{readyCount === 1 ? '' : 's'} → {targetShop})
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Attached photos for this date */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[#142319]">
          Attached order photos ({day.photos.length})
        </h2>
        {day.photos.length === 0 ? (
          <div className="rounded-2xl border border-[#D7E3D9] bg-white p-6 text-center text-sm text-[#4B5E50]">
            No handwritten slips attached for {selectedDate} yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {day.photos.map((photo) => (
              <div
                key={photo.id}
                className="overflow-hidden rounded-2xl border border-[#D7E3D9] bg-white flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#EAF2EC] overflow-hidden">
                  <img
                    src={photo.dataUrl}
                    alt={`Order slip for ${photo.shop}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-3.5 space-y-2.5">
                  <div>
                    <p className="font-display text-sm font-semibold text-[#142319]">
                      {photo.shop}
                    </p>
                    <p className="text-xs text-[#4B5E50]">
                      {PHOTO_SOURCE_LABELS[photo.source]} · {formatTimeShort(photo.createdAt)} ·{' '}
                      {photo.ocrStatus === 'saved'
                        ? 'Confirmed & saved'
                        : photo.ocrStatus === 'reviewed'
                          ? 'Ready for review'
                          : photo.ocrStatus === 'error'
                            ? 'OCR error'
                            : photo.ocrStatus === 'processing'
                              ? 'Scanning...'
                              : 'Pending OCR'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runOcrForPhoto(photo)}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#1B6B3A]/40 bg-[#E6F4EB] px-3 text-xs font-semibold text-[#14532D] hover:bg-[#d5ebd9] disabled:opacity-50"
                    >
                      <ScanText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{photo.ocrStatus === 'saved' ? 'Re-scan' : 'Run OCR'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePhoto(photo.id)}
                      aria-label="Delete photo"
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#D7E3D9] text-[#B4322B] hover:bg-[#FBECEB]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
